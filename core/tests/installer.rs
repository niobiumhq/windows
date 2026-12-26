mod common;
use common::*;
use serde_json::{json, Value};

fn remove_all(w: &World) {
    let p = w.ok("uninstall_plan", json!({}));
    w.ok("uninstall", json!({ "fingerprint": p["fingerprint"], "keep": [] }));
}

#[test]
fn install_and_uninstall_restore_every_byte() {
    let originals: Vec<(&str, Vec<u8>)> = vec![
        ("plain", b"# Mine\n\nHello\n".to_vec()),
        ("no final newline", b"# Mine\n\nHello".to_vec()),
        ("windows", b"# Mine\r\n\r\nHello\r\n".to_vec()),
        ("windows, no final newline", b"# Mine\r\nHello".to_vec()),
        ("blank lines at the end", b"Hello\n\n\n".to_vec()),
        ("bom", b"\xEF\xBB\xBFHello\n".to_vec()),
        ("only a newline", b"\n".to_vec()),
        ("mentions the marker", b"Use <!-- niobium:start --> in text\n".to_vec()),
    ];
    for (name, bytes) in originals {
        for file in ["CLAUDE.md", "AGENTS.md", ".claude/CLAUDE.md"] {
            let w = World::bare();
            std::fs::create_dir_all(w.root.join(file).parent().unwrap()).unwrap();
            std::fs::write(w.root.join(file), &bytes).unwrap();
            w.write(".claude/skills/other/SKILL.md", "keep me");
            let before = picture(&w.root);
            w.install(json!({}));
            assert!(w.read(file).contains("niobium-context"), "{name} {file}");
            remove_all(&w);
            std::fs::remove_dir_all(w.root.join("niobium")).unwrap();
            assert_eq!(picture(&w.root), before, "{name} in {file}");
        }
    }
}

#[test]
fn never_creates_claude_md() {
    let w = World::bare();
    w.write("AGENTS.md", "mine\n");
    w.install(json!({}));
    assert!(!w.has("CLAUDE.md"));
    assert!(w.read("AGENTS.md").starts_with("mine\n"));
}

#[test]
fn skips_claude_md_that_imports_agents_md() {
    let w = World::bare();
    w.write("CLAUDE.md", "@AGENTS.md\n");
    w.write("AGENTS.md", "mine\n");
    let p = w.ok("install_plan", json!({ "options": {} }));
    assert!(!p["files"].as_array().unwrap().iter().any(|f| f["path"] == "CLAUDE.md"));
    assert_eq!(p["notes"].as_array().unwrap().len(), 1);
}

#[cfg(unix)]
#[test]
fn a_linked_instruction_file_gets_one_block_and_stays_a_link() {
    let w = World::bare();
    w.write("AGENTS.md", "mine\n");
    std::os::unix::fs::symlink("AGENTS.md", w.root.join("CLAUDE.md")).unwrap();
    w.install(json!({}));
    assert!(w.root.join("CLAUDE.md").is_symlink());
    assert_eq!(w.read("AGENTS.md").matches("niobium:start").count(), 1);
    remove_all(&w);
    assert_eq!(w.read("AGENTS.md"), "mine\n");
    assert!(w.root.join("CLAUDE.md").is_symlink());
}

#[test]
fn a_second_install_changes_nothing() {
    let w = World::ready();
    let a = picture(&w.root);
    let p = w.ok("install_plan", json!({ "options": {} }));
    assert_eq!(p["files"].as_array().unwrap().len(), 0, "{p}");
    w.install(json!({}));
    assert_eq!(picture(&w.root), a);
}

#[test]
fn removed_lines_are_not_installed() {
    let w = World::bare();
    let p = w.ok("install_plan", json!({ "options": {} }));
    let find = |path: &str| -> Value { p["files"].as_array().unwrap().iter().find(|f| f["path"] == path).unwrap().clone() };
    let gone = find("AGENTS.md")["lines"][2]["text"].as_str().unwrap().to_string();
    let skill = ".claude/skills/niobium-context/SKILL.md";
    assert_eq!(find(skill)["lines"][1]["removable"], false);
    assert_eq!(find("niobium/STATE.md")["lines"][1]["removable"], false);
    let rules = find("niobium/RULES.md")["lines"][2]["text"].as_str().unwrap().to_string();
    w.install(json!({ "removed": { "AGENTS.md": [2], skill: [0, 1, 2, 3, 6], "niobium/RULES.md": [2], "niobium/STATE.md": [0, 1] } }));
    assert!(!w.read("niobium/RULES.md").contains(&rules));
    assert!(w.read("niobium/STATE.md").starts_with("---\nniobium: 1\n"));
    assert!(!w.read("AGENTS.md").contains(&gone));
    assert!(w.read(skill).starts_with("---\nname: niobium-context\n"), "the header stays");
}

#[test]
fn a_stale_preview_is_refused() {
    let w = World::bare();
    w.write("AGENTS.md", "one\n");
    let p = w.ok("install_plan", json!({ "options": {} }));
    w.write("AGENTS.md", "two\n");
    assert_eq!(w.err("install", json!({ "options": {}, "fingerprint": p["fingerprint"] })).code, "changed-meanwhile");
    assert_eq!(w.read("AGENTS.md"), "two\n");
    assert!(!w.has("niobium"));
}

#[test]
fn keeps_a_backup() {
    let w = World::bare();
    w.write("AGENTS.md", "precious\n");
    let r = w.install(json!({}));
    let b = std::path::PathBuf::from(r["backup"].as_str().unwrap());
    assert_eq!(std::fs::read_to_string(b.join("AGENTS.md")).unwrap(), "precious\n");
}

#[test]
fn edited_parts_are_flagged_and_can_stay() {
    let w = World::ready();
    let t = w.read("AGENTS.md").replace("<!-- niobium:end -->", "My own line\n<!-- niobium:end -->");
    w.write("AGENTS.md", &t);
    let p = w.ok("uninstall_plan", json!({}));
    let f = p["files"].as_array().unwrap().iter().find(|f| f["path"] == "AGENTS.md").unwrap().clone();
    assert_eq!(f["edited"], true);
    w.ok("uninstall", json!({ "fingerprint": p["fingerprint"], "keep": ["AGENTS.md"] }));
    assert_eq!(w.read("AGENTS.md"), t);
    assert!(!w.has(".claude"));
}

#[test]
fn damaged_markers_and_foreign_encodings_are_left_alone() {
    let w = World::bare();
    w.write("AGENTS.md", "a\n<!-- niobium:start -->\nno end\n");
    assert_eq!(w.err("install_plan", json!({ "options": {} })).code, "markers");
    std::fs::write(w.root.join("AGENTS.md"), [0xFF, 0xFE, b'a', 0]).unwrap();
    assert_eq!(w.err("install_plan", json!({ "options": {} })).code, "encoding");
}

#[test]
fn does_not_commit_the_users_half_finished_edits() {
    let w = World::git();
    w.write("AGENTS.md", "v1\n");
    w.agent_commit("agents");
    w.write("AGENTS.md", "v1\nhalf finished\n");
    w.install(json!({}));
    assert!(w.sh(&["status", "--porcelain"]).contains("AGENTS.md"));
    assert_eq!(w.sh(&["show", "HEAD:AGENTS.md"]), "v1");
    assert!(w.sh(&["show", "--stat", "HEAD"]).contains("niobium/STATE.md"));
}

#[test]
fn private_notes_stay_out_of_history() {
    let w = World::git();
    w.install(json!({ "private": true }));
    w.clean();
    assert!(!w.sh(&["ls-files"]).contains("niobium/STATE.md"));
    let r = w.ok("add_note", json!({ "text": "hello" }));
    assert_eq!(r["in_history"], false);
    w.clean();
}

#[test]
fn the_key_guard_stops_a_leaking_commit() {
    let w = World::git();
    w.install(json!({ "key_guard": true }));
    w.write("config.txt", &format!("key = sk-{}-api03-Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z\n", "ant"));
    w.sh(&["add", "-A"]);
    let (ok, out) = w.try_sh(&["commit", "-m", "oops"]);
    assert!(!ok && out.contains("Stopped by Niobium"), "{out}");
    w.write("config.txt", "key comes from .env\n");
    w.agent_commit("fine");
    remove_all(&w);
    assert!(!w.root.join(".git/hooks/pre-commit").exists());
}

#[test]
fn leaves_an_existing_commit_check_alone() {
    let w = World::git();
    w.write(".git/hooks/pre-commit", "#!/bin/sh\nexit 0\n");
    let p = w.ok("install_plan", json!({ "options": { "key_guard": true } }));
    assert_eq!(p["guard_available"], false);
    w.install(json!({ "key_guard": true }));
    assert_eq!(w.read(".git/hooks/pre-commit"), "#!/bin/sh\nexit 0\n");
}

#[test]
fn deleting_the_data_needs_the_name_and_never_touches_code() {
    let w = World::ready();
    w.agent_change("20260101-1000-a-aaaa", "", &[("src/a.txt", "a\n")]);
    assert_eq!(w.err("delete_data", json!({ "confirm": "nope" })).code, "confirm");
    let b = w.ok("delete_data", json!({ "confirm": "My App" }));
    assert!(!w.has("niobium"));
    assert_eq!(w.read("src/a.txt"), "a\n");
    assert!(std::path::Path::new(b.as_str().unwrap()).join("niobium/changes/20260101-1000-a-aaaa.md").is_file());
    assert_eq!(w.sh(&["status", "--porcelain"]), "");
}

#[test]
fn starting_a_history_leaves_secrets_and_junk_out() {
    let w = World::bare();
    w.write("index.html", "<h1>hi</h1>");
    w.write(".env", "TOKEN=1");
    w.write("node_modules/x/index.js", "1");
    w.write("config.js", &format!("const k = 'gh{}_Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3d'", "p"));
    let r = w.ok("start_history", json!({}));
    let files = w.sh(&["ls-files"]);
    assert!(files.contains("index.html"));
    for bad in [".env", "node_modules", "config.js"] {
        assert!(!files.lines().any(|l| l.starts_with(bad)), "{bad} in {files}");
    }
    assert_eq!(r["left_out"][0]["file"], "config.js");
    assert_eq!(w.err("start_history", json!({})).code, "already");
}

#[test]
fn secret_in_first_task_leaves_project_untouched() {
    let w = World::git();
    let key = format!("gh{}_Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3d", "p");
    let opts = json!({ "first_task": format!("Use {key}") });
    let p = w.ok("install_plan", json!({ "options": opts }));
    assert_eq!(w.err("install", json!({ "options": opts, "fingerprint": p["fingerprint"] })).code, "secret");
    assert!(!w.has("niobium"));
    assert!(!w.has("AGENTS.md"));
}

#[test]
fn removed_line_with_secret_does_not_block_install() {
    let w = World::bare();
    let key = format!("gh{}_Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3d", "p");
    let opts = json!({ "rules": [format!("Never leak {key}"), "Stay offline"] });
    let p = w.ok("install_plan", json!({ "options": opts }));
    let rules = p["files"].as_array().unwrap().iter().find(|f| f["path"] == "niobium/RULES.md").unwrap();
    let secret_line = rules["lines"].as_array().unwrap().iter().position(|l| l["text"].as_str().unwrap().contains(&key)).unwrap();
    let opts = json!({ "rules": [format!("Never leak {key}"), "Stay offline"], "removed": { "niobium/RULES.md": [secret_line] } });
    w.install(opts);
    assert!(!w.read("niobium/RULES.md").contains(&key));
    assert!(w.read("niobium/RULES.md").contains("Stay offline"));
}

#[test]
fn leaves_non_utf8_commit_check_alone() {
    let w = World::git();
    let bytes = [0xffu8, 0xfe, 0x00, 0x01];
    std::fs::write(w.root.join(".git/hooks/pre-commit"), bytes).unwrap();
    let p = w.ok("install_plan", json!({ "options": { "key_guard": true } }));
    assert_eq!(p["guard_available"], false);
    w.install(json!({ "key_guard": true }));
    assert_eq!(std::fs::read(w.root.join(".git/hooks/pre-commit")).unwrap(), bytes);
}

#[cfg(unix)]
#[test]
fn uninstall_refuses_symlinks_outside_project() {
    let w = World::ready();
    let outside = tempfile::NamedTempFile::new().unwrap();
    std::fs::write(outside.path(), "top-secret-outside-content\n").unwrap();
    let skill = w.root.join(".claude/skills/niobium-context/SKILL.md");
    std::fs::remove_file(&skill).unwrap();
    std::os::unix::fs::symlink(outside.path(), &skill).unwrap();
    assert_eq!(w.err("uninstall_plan", json!({})).code, "unsafe-path");
}

#[test]
fn repair_install_keeps_earlier_audit_warnings() {
    let w = World::ready();
    w.write("src/unlogged.txt", "hi\n");
    w.agent_commit("Sneaky commit without note");
    assert_eq!(w.ok("audit", json!({}))["missing"].as_array().unwrap().len(), 1);
    // Repairing agent instructions must not silence earlier audit items.
    std::fs::remove_file(w.root.join(".claude/skills/niobium-context/SKILL.md")).unwrap();
    w.install(json!({}));
    assert_eq!(w.ok("audit", json!({}))["missing"].as_array().unwrap().len(), 1);
}

#[test]
fn delete_data_clears_pending_receipts_and_already_deleted_notes() {
    let w = World::ready();
    let r = w.ok("add_note", json!({ "text": "A thought" }));
    let id = r["id"].as_str().unwrap();
    // Simulate a tracked note deleted on disk before delete_data runs.
    std::fs::remove_file(w.root.join(format!("niobium/inbox/{id}.md"))).unwrap();
    w.ok("delete_data", json!({ "confirm": "My App" }));
    assert!(!w.has("niobium"));
    assert_eq!(w.sh(&["status", "--porcelain"]), "");
    // Taking back the earlier receipt must not recreate deleted notes.
    assert_eq!(w.err("take_back", json!({ "token": r["token"] })).code, "gone");
    assert!(!w.has("niobium"));
}


#[test]
fn detects_and_installs_extra_ai_tools() {
    let w = World::git();
    w.write(".cursor/rules/existing.mdc", "keep\n");
    w.write(".github/copilot-instructions.md", "Existing copilot note.\n");
    w.write("GEMINI.md", "Existing gemini note.\n");
    let info = w.ok("inspect", json!({}));
    let tools: Vec<&str> = info["detected_tools"].as_array().unwrap().iter().filter_map(|v| v.as_str()).collect();
    assert!(tools.contains(&"cursor") && tools.contains(&"copilot") && tools.contains(&"gemini"), "{tools:?}");
    w.install(json!({ "cursor": true, "copilot": true, "gemini": true }));
    assert!(w.read(".cursor/rules/niobium.mdc").contains("niobium:start"));
    assert!(w.read(".github/copilot-instructions.md").contains("Existing copilot note."));
    assert!(w.read(".github/copilot-instructions.md").contains("niobium:start"));
    assert!(w.read("GEMINI.md").contains("Existing gemini note."));
    assert!(w.read("GEMINI.md").contains("niobium:start"));
}
