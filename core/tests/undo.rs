mod common;
use common::*;
use serde_json::json;

const A: &str = "20260101-1000-a-aaaa";
const B: &str = "20260101-1100-b-bbbb";
const C: &str = "20260101-1200-c-cccc";

fn three() -> World {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.agent_change(B, "", &[("src/b.txt", "b\n"), ("src/app.txt", "app with b\n")]);
    w.agent_change(C, "", &[("src/c.txt", "c\n")]);
    w
}

#[test]
fn undoes_an_older_change_and_keeps_the_story() {
    let w = three();
    let n = w.commits();
    let head = w.sh(&["rev-parse", "HEAD"]);
    let p = w.ok("undo_plan", json!({ "id": B }));
    assert_eq!(p["possible"], true, "{p}");
    assert_eq!(p["files"].as_array().unwrap().len(), 2);
    w.ok("undo", json!({ "id": B }));
    assert!(!w.has("src/b.txt"));
    assert_eq!(w.read("src/app.txt"), "app\n");
    assert_eq!(w.read("src/c.txt"), "c\n");
    for id in [A, B, C] {
        assert!(w.has(&format!("niobium/changes/{id}.md")), "{id} is still told");
    }
    assert!(w.read("niobium/STATE.md").contains(C), "STATE.md stays current");
    assert_eq!(w.entry(B)["status"], "undone");
    assert_eq!(w.commits(), n + 1, "one new commit");
    assert_eq!(w.sh(&["rev-parse", "HEAD~1"]), head, "history is only added to");
    w.clean();
}

#[test]
fn brings_it_back_and_undoes_it_again() {
    let w = three();
    let before = picture(&w.root);
    w.ok("undo", json!({ "id": B }));
    assert_eq!(w.err("undo", json!({ "id": B })).code, "already");
    w.ok("undo", json!({ "id": B, "redo": true }));
    assert_eq!(w.read("src/b.txt"), "b\n");
    assert_eq!(w.entry(B)["status"], "needs-check");
    let after = picture(&w.root);
    for (f, b) in &before {
        if !f.starts_with("niobium/changes/") {
            assert_eq!(after.get(f), Some(b), "{f}");
        }
    }
    w.ok("undo", json!({ "id": B }));
    assert!(!w.has("src/b.txt"));
    w.ok("undo", json!({ "id": B, "redo": true }));
    assert!(w.has("src/b.txt"));
    assert_eq!(w.err("undo", json!({ "id": B, "redo": true })).code, "not-undone");
    w.clean();
}

#[test]
fn a_change_made_of_several_commits_goes_in_one_step() {
    let w = three();
    w.write("src/a.txt", "a2\n");
    w.agent_commit(&format!("More\n\nNiobium-ID: {A}"));
    w.write("src/a.txt", "a3\n");
    w.agent_commit(&format!("Even more\n\nNiobium-ID: {A}"));
    let n = w.commits();
    w.ok("undo", json!({ "id": A }));
    assert!(!w.has("src/a.txt"));
    assert_eq!(w.commits(), n + 1);
}

#[test]
fn stops_when_newer_work_overlaps() {
    let w = three();
    w.write("src/b.txt", "b, improved\n");
    w.agent_commit("Improve b");
    let before = picture(&w.root);
    let head = w.sh(&["rev-parse", "HEAD"]);
    let e = w.err("undo", json!({ "id": B }));
    assert_eq!((e.code.as_str(), e.details), ("overlap", vec!["src/b.txt".to_string()]));
    assert_eq!(picture(&w.root), before);
    assert_eq!(w.sh(&["rev-parse", "HEAD"]), head);
    w.clean();
}

#[test]
fn stops_with_unsaved_work_and_can_save_it() {
    let w = three();
    w.write("src/c.txt", "c, half done\n");
    let e = w.err("undo", json!({ "id": B }));
    assert_eq!((e.code.as_str(), e.details), ("unsaved", vec!["src/c.txt".to_string()]));
    assert!(w.has("src/b.txt"));
    w.ok("save_work", json!({ "title": "Half done" }));
    w.ok("undo", json!({ "id": B }));
    assert_eq!(w.read("src/c.txt"), "c, half done\n");
}

#[test]
fn never_overwrites_a_file_git_does_not_know() {
    let w = three();
    w.sh(&["rm", "-q", "src/a.txt"]);
    w.agent_commit(&format!("Remove a\n\nNiobium-ID: {C}"));
    w.write("src/a.txt", "my private draft\n");
    let e = w.err("undo", json!({ "id": C }));
    assert_eq!(e.code, "unsaved");
    assert_eq!(w.read("src/a.txt"), "my private draft\n");
    assert!(w.has("src/c.txt"));
}

#[test]
fn explains_what_it_cannot_undo() {
    let w = World::ready();
    // Never committed.
    w.write(&format!("niobium/changes/{A}.md"), &format!("---\nid: {A}\ntitle: x\n---\n"));
    assert_eq!(w.err("undo", json!({ "id": A })).code, "no-commit");
    // A merge.
    w.agent_commit("note");
    w.sh(&["checkout", "-q", "-b", "side"]);
    w.write("src/side.txt", "1");
    w.agent_commit("side");
    w.sh(&["checkout", "-q", "main"]);
    w.write("src/main.txt", "1");
    w.agent_commit("main");
    w.sh(&["merge", "-q", "--no-ff", "side", "-m", &format!("Join\n\nNiobium-ID: {A}")]);
    assert_eq!(w.err("undo", json!({ "id": A })).code, "merge");
    // Large files stored elsewhere.
    w.write(".gitattributes", "*.bin filter=lfs\n");
    w.write("x.bin", "pointer");
    w.write(&format!("niobium/changes/{B}.md"), &format!("---\nid: {B}\ntitle: x\n---\n"));
    w.agent_commit(&format!("Big\n\nNiobium-ID: {B}"));
    assert_eq!(w.err("undo", json!({ "id": B })).code, "lfs");
    // In the middle of something.
    w.agent_change(C, "", &[("src/c.txt", "c\n")]);
    w.write(".git/MERGE_HEAD", &w.sh(&["rev-parse", "HEAD"]));
    assert_eq!(w.err("undo", json!({ "id": C })).code, "busy");
}

#[test]
fn works_for_a_project_inside_a_bigger_repository() {
    let w = World::git();
    let sub = w.root.join("apps/web");
    std::fs::create_dir_all(&sub).unwrap();
    std::fs::write(sub.join("page.txt"), "1\n").unwrap();
    w.agent_commit("web");
    let w2 = World { root: sub.clone(), app: niobium_core::project::App::new(w._tmp.path().join("d2")), _tmp: tempfile::tempdir().unwrap() };
    w2.install(json!({}));
    w2.agent_change(A, "", &[("page.txt", "2\n")]);
    w2.agent_change(B, "", &[("other.txt", "x\n")]);
    w2.ok("undo", json!({ "id": A }));
    assert_eq!(w2.read("page.txt"), "1\n");
    assert!(w2.has("other.txt"));
    assert_eq!(w2.entry(A)["status"], "undone");
    w.clean();
}

#[test]
fn undo_sends_the_task_back_to_the_plan() {
    let w = World::ready();
    w.task("t1", "Do it");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    assert_eq!(w.entry("t1")["status"], "done");
    w.ok("undo", json!({ "id": A }));
    assert_eq!(w.entry("t1")["status"], "todo");
    assert_eq!(w.entry(A)["status"], "undone");
    w.clean();
}

/// Git for Windows turns LF into CRLF in the folder and back in history.
#[test]
fn windows_line_endings_never_look_like_changes() {
    let w = World::git();
    w.sh(&["config", "core.autocrlf", "true"]);
    w.write("AGENTS.md", "Be kind.\r\nBe brief.\r\n");
    w.agent_commit("instructions");
    w.install(json!({ "name": "My App", "about": "a test", "rules": ["Never touch `src/login/`"] }));
    w.clean();
    w.task("t1", "Save button");
    w.agent_change(A, "t1", &[("src/a.txt", "a\r\n")]);
    w.agent_change(B, "", &[("src/app.txt", "app\r\nwith b\r\n")]);
    // A fresh checkout: from here on every file has CRLF.
    w.sh(&["rm", "-rq", "--cached", "."]);
    w.sh(&["reset", "-q", "--hard"]);
    assert!(w.read(&format!("niobium/changes/{A}.md")).contains("\r\n"));
    assert_eq!(w.entry(B)["title"], format!("Change {B}"));
    w.ok("verdict", json!({ "id": A, "works": false, "reason": "One line\nand another" }));
    w.clean();
    assert_eq!(w.ok("undo_plan", json!({ "id": B }))["possible"], true);
    w.ok("undo", json!({ "id": B }));
    assert_eq!(w.read("src/app.txt"), "app\r\n");
    w.clean();
    w.ok("undo", json!({ "id": B, "redo": true }));
    assert_eq!(w.read("src/app.txt"), "app\r\nwith b\r\n");
    w.clean();
    for f in [format!("niobium/changes/{B}.md"), "niobium/STATE.md".into(), "AGENTS.md".into()] {
        assert!(!w.sh(&["show", &format!("HEAD:{f}")]).contains('\r'), "{f} is stored with LF");
        assert!(!w.read(&f).replace("\r\n", "").contains('\n'), "{f} mixes line endings");
    }
    // Only the lines that say something new are different.
    let stat = w.sh(&["show", "--numstat", "--format=", "HEAD", "--", "niobium"]);
    assert!(stat.starts_with("2\t2\t") || stat.starts_with("1\t1\t") || stat.starts_with("1\t2\t"), "{stat}");
    let p = w.ok("uninstall_plan", json!({}));
    w.ok("uninstall", json!({ "fingerprint": p["fingerprint"], "keep": [] }));
    w.clean();
    assert_eq!(w.read("AGENTS.md"), "Be kind.\r\nBe brief.\r\n");
}

#[test]
fn undo_clears_task_verdict_so_agent_cannot_self_confirm() {
    let w = World::ready();
    w.task("t1", "Do it");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    assert_eq!(w.entry("t1")["claimed"], false);
    w.ok("undo", json!({ "id": A }));
    assert_eq!(w.entry("t1")["status"], "todo");
    // If an agent edits the task back to done on its own, it must show as claimed.
    w.write("niobium/roadmap/t1.md", &w.read("niobium/roadmap/t1.md").replace("status: todo", "status: done"));
    assert_eq!(w.entry("t1")["claimed"], true);
}

#[test]
fn undo_preserves_proof_files_with_brackets_in_name() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.write(&format!("niobium/proof/{A}/shot[1].txt"), "ok\n");
    w.agent_commit(&format!("Add proof\n\nNiobium-ID: {A}"));
    w.agent_change(B, "", &[("src/b.txt", "b\n")]);
    w.ok("undo", json!({ "id": A }));
    assert!(!w.has("src/a.txt"));
    assert_eq!(w.read(&format!("niobium/proof/{A}/shot[1].txt")), "ok\n");
    w.clean();
}

#[test]
fn save_work_refuses_unsaved_files_outside_subdir_project() {
    let w = World::git();
    let sub = w.root.join("apps/web");
    std::fs::create_dir_all(&sub).unwrap();
    std::fs::write(w.root.join("README.md"), "root v1\n").unwrap();
    std::fs::write(sub.join("README.md"), "web v1\n").unwrap();
    w.agent_commit("init");
    let w2 = World { root: sub.clone(), app: niobium_core::project::App::new(w._tmp.path().join("d2")), _tmp: tempfile::tempdir().unwrap() };
    w2.install(json!({}));
    // Modify the outer README.md without touching apps/web/README.md.
    std::fs::write(w.root.join("README.md"), "root dirty\n").unwrap();
    let e = w2.err("save_work", json!({ "title": "Save" }));
    assert_eq!((e.code.as_str(), e.details), ("outside", vec!["README.md".to_string()]));
    assert_eq!(w2.read("README.md"), "web v1\n");
}
