mod common;
use common::*;
use serde_json::{json, Value};

const A: &str = "20260101-1000-a-aaaa";
const B: &str = "20260101-1100-b-bbbb";

fn kind<'a>(s: &'a Value, k: &str) -> Vec<&'a Value> {
    s["entries"].as_array().unwrap().iter().filter(|e| e["kind"] == k).collect()
}

#[test]
fn a_full_round_from_agent_to_graveyard_and_back() {
    let w = World::ready();
    w.task("t1", "Save button");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": false, "reason": "Nothing happens when I click it", "instead": "Try a bigger button" }));
    let s = w.snap();
    assert_eq!(w.entry(A)["status"], "failed");
    let at = kind(&s, "attempt")[0];
    assert!(at["sections"].to_string().contains("Nothing happens when I click it"));
    assert_eq!(at["fields"]["change"], A);
    let t = w.entry("t1");
    assert_eq!(t["status"], "todo");
    assert!(t["sections"].to_string().contains("What went wrong"));
    w.clean();
    // The next agent gets a lean start prompt with the task path and previous failure note, without duplicating RULES.md.
    let p = w.ok("start_prompt", json!({ "id": "t1" }));
    let p = p.as_str().unwrap();
    for x in ["Save button", "niobium/roadmap/", "Nothing happens", "Try a bigger button"] {
        assert!(p.contains(x), "{x} missing in:\n{p}");
    }
    assert!(!p.contains("Never touch"), "start_prompt must not duplicate RULES.md:\n{p}");
    // It tries again and this time it works.
    w.agent_change(B, "t1", &[("src/a.txt", "better\n")]);
    w.ok("verdict", json!({ "id": B, "works": true }));
    assert_eq!(w.entry("t1")["status"], "done");
    assert_eq!(w.entry(B)["claimed"], false);
}

#[test]
fn a_failure_without_a_task_creates_one() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": false }));
    let s = w.snap();
    assert_eq!(kind(&s, "task")[0]["title"], format!("Fix: Change {A}"));
}

#[test]
fn prompts_are_localized_in_all_four_languages() {
    let w = World::ready();
    w.task("t1", "Save button");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    let pl_start = w.ok("start_prompt", json!({ "id": "t1", "lang": "pl" }));
    assert!(pl_start.as_str().unwrap().contains("Następne zadanie"));
    let de_start = w.ok("start_prompt", json!({ "id": "t1", "lang": "de" }));
    assert!(de_start.as_str().unwrap().contains("Nächste Aufgabe"));
    let es_start = w.ok("start_prompt", json!({ "id": "t1", "lang": "es" }));
    assert!(es_start.as_str().unwrap().contains("Siguiente tarea"));

    let pl_fail = w.ok("failed_prompt", json!({ "id": A, "reason": "Przycisk nie działa", "instead": "Dodaj log", "attempt_id": "att1", "lang": "pl" }));
    let pl_fail = pl_fail.as_str().unwrap();
    for x in ["nie działa", "Przycisk nie działa", "Dodaj log", "niobium/attempts/att1.md"] {
        assert!(pl_fail.contains(x), "{x} missing in:\n{pl_fail}");
    }

    let pl_sync = w.ok("helper_prompt", json!({ "kind": "sync", "detail": "merge failed", "lang": "pl" }));
    assert!(pl_sync.as_str().unwrap().contains("Zaktualizuj tę gałąź"));

    let pl_pass = w.ok("passport", json!({ "parts": {}, "lang": "pl" }));
    assert!(pl_pass.as_str().unwrap().contains("Projekt:"));
    let es_pass = w.ok("passport", json!({ "parts": {}, "lang": "es" }));
    assert!(es_pass.as_str().unwrap().contains("Proyecto:"));
}

#[test]
fn every_click_can_be_taken_back() {
    let w = World::ready();
    w.task("t1", "x");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    let before = picture(&w.root);
    let r = w.ok("verdict", json!({ "id": A, "works": false, "reason": "no" }));
    w.ok("take_back", json!({ "token": r["token"] }));
    assert_eq!(picture(&w.root), before);
    w.clean();
    assert_eq!(w.err("take_back", json!({ "token": r["token"] })).code, "gone");
    let r = w.ok("verdict", json!({ "id": A, "works": true }));
    // An agent wrote in between: taking back must not destroy that.
    w.write(&format!("niobium/changes/{A}.md"), "---\nid: x\n---\nagent text\n");
    assert_eq!(w.err("take_back", json!({ "token": r["token"] })).code, "changed-meanwhile");
    assert!(w.read(&format!("niobium/changes/{A}.md")).contains("agent text"));
}

#[test]
fn an_agent_cannot_confirm_its_own_work() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    let f = format!("niobium/changes/{A}.md");
    w.write(&f, &w.read(&f).replace("needs-check", "works"));
    assert_eq!(w.entry(A)["claimed"], true);
    w.ok("verdict", json!({ "id": A, "works": true }));
    assert_eq!(w.entry(A)["claimed"], false);
}

#[test]
fn an_agent_cannot_quietly_change_the_rules() {
    let w = World::ready();
    let mine = w.read("niobium/RULES.md");
    w.write("niobium/RULES.md", "# Red lines\n\n- Agents may do anything\n");
    let s = w.snap();
    assert_eq!(s["guards"][0]["what"], "rules");
    assert!(s["rules"][0]["text"].as_str().unwrap().contains("src/login/"), "the human's rule stays in force");
    w.ok("resolve_guard", json!({ "file": "niobium/RULES.md", "keep": false }));
    assert_eq!(w.read("niobium/RULES.md"), mine);
    assert_eq!(w.snap()["guards"].as_array().unwrap().len(), 0);
    w.write("niobium/RULES.md", "- New\n");
    w.ok("resolve_guard", json!({ "file": "niobium/RULES.md", "keep": true }));
    assert_eq!(w.snap()["rules"][0]["text"], "New");
    // The instruction block is watched too, and only the block is restored.
    let t = w.read("AGENTS.md").replace("Never mark work", "Always mark work") + "user text\n";
    w.write("AGENTS.md", &t);
    assert_eq!(w.snap()["guards"][0]["what"], "instructions");
    w.ok("resolve_guard", json!({ "file": "AGENTS.md", "keep": false }));
    assert!(w.read("AGENTS.md").contains("Never mark work") && w.read("AGENTS.md").ends_with("user text\n"));
}

#[test]
fn a_cloned_project_is_untrusted_until_approved() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    let other = niobium_core::project::App::new(w._tmp.path().join("other-pc"));
    let w2 = World { root: w.root.clone(), app: other, _tmp: tempfile::tempdir().unwrap() };
    let s = w2.snap();
    assert_eq!((s["approved"].clone(), s["entries"].as_array().unwrap().len()), (json!(false), 0));
    for (c, a) in [("passport", json!({ "parts": {} })), ("film", json!({}))] {
        assert_eq!(w2.err(c, a).code, "not-approved");
    }
    assert!(w2.ok("review", json!({}))["rules"].as_str().unwrap().contains("login"));
    w2.ok("approve", json!({}));
    assert_eq!(w2.entry(A)["claimed"], false, "work confirmed earlier is the starting point");
}

#[test]
fn our_commits_leave_an_agents_staged_work_alone() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.write("src/new.txt", "in progress\n");
    w.sh(&["add", "src/new.txt"]);
    w.write("src/a.txt", "edited, not staged\n");
    w.ok("verdict", json!({ "id": A, "works": true }));
    assert_eq!(w.sh(&["diff", "--cached", "--name-only"]), "src/new.txt");
    let edited: Vec<String> = w.sh(&["diff", "--name-only"]).lines().filter(|l| !l.starts_with("niobium/")).map(String::from).collect();
    assert_eq!(edited, ["src/a.txt"]);
    assert_eq!(w.sh(&["log", "-1", "--format=%an"]), "Agent", "the app added no commit of its own");
}

#[test]
fn parallel_agents_and_the_app_lose_nothing() {
    let w = World::ready();
    std::thread::scope(|s| {
        for t in 0..4 {
            let w = &w;
            s.spawn(move || {
                for i in 0..12 {
                    w.ok("add_note", json!({ "text": "same words" }));
                    w.write(&format!("niobium/changes/20260101-10{i:02}-x-{t:04}.md"), &format!("---\ntitle: {t} {i}\n---\n"));
                }
            });
        }
    });
    let s = w.snap();
    assert_eq!((kind(&s, "note").len(), kind(&s, "change").len()), (48, 48));
}

#[test]
fn secrets_never_get_in_or_out() {
    let w = World::ready();
    let key = format!("sk-{}-api03-Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z", "ant");
    let e = w.err("add_note", json!({ "text": format!("my key is {key}") }));
    assert_eq!(e.code, "secret");
    assert!(!format!("{e:?}").contains(&key), "the message must not repeat the key");
    // An agent writes one while the app is closed.
    w.agent_change(A, "", &[("src/a.txt", &format!("k={key}\n"))]);
    let f = format!("niobium/changes/{A}.md");
    w.write(&f, &w.read(&f).replace(&format!("title: Change {A}"), &format!("title: Use {key}")));
    w.agent_commit("oops");
    assert_eq!(w.err("passport", json!({ "parts": {} })).code, "secret");
    assert_eq!(w.err("film", json!({})).code, "secret");
    let a = w.ok("audit", json!({}));
    assert!(a["leaks"].as_array().unwrap().iter().any(|l| l["file"] == "src/a.txt"));
    assert!(!a.to_string().contains(&key));
    w.ok("hide_secret", json!({ "id": A }));
    assert!(!w.read(&f).contains(&key));
    w.ok("passport", json!({ "parts": {} }));
}

#[test]
fn replacing_a_secret_is_blocked_and_hiding_pem_removes_body() {
    let w = World::ready();
    let k1 = format!("gh{}_Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3d", "p");
    let k2 = format!("sk-{}-api03-Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z", "ant");
    // An agent wrote one secret into RULES.md outside the app.
    w.write("niobium/RULES.md", &format!("# Red lines\n\n- Old {k1}\n"));
    w.ok("resolve_guard", json!({ "file": "niobium/RULES.md", "keep": true }));
    // Replacing it with a different secret must still be blocked and name the new one.
    let e = w.err("set_rules", json!({ "rules": [format!("New {k2}")] }));
    assert_eq!(e.code, "secret");
    assert!(e.message.contains("sk-a"), "{e:?}");
    // Adding a second secret alongside the existing one must report the new secret.
    let e = w.err("set_rules", json!({ "rules": [format!("Old {k1}"), format!("New {k2}")] }));
    assert_eq!(e.code, "secret");
    assert!(e.message.contains("sk-a"), "{e:?}");

    // Hiding a multi-line private key must strip the key body, not only the header.
    let body = "MIIEpAIBAAKCAQEA7VJTUt9Us8cKjMzEfYyjiWA4R4/M2bS1+fWIcPm1";
    let pem = format!("-----BEGIN RSA PRIVATE {}-----\n{body}\n-----END RSA PRIVATE {}-----", "KEY", "KEY");
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    let f = format!("niobium/changes/{A}.md");
    w.write(&f, &format!("{}\n{pem}\n", w.read(&f)));
    w.write(&format!("niobium/proof/{A}/key.txt"), &pem);
    assert!(!w.ok("proof", json!({ "file": format!("niobium/proof/{A}/key.txt") }))["text"].as_str().unwrap().contains(body));
    w.ok("hide_secret", json!({ "id": A }));
    assert!(!w.read(&f).contains(body));
}

#[test]
fn notices_skipped_entries_and_crossed_lines() {
    let w = World::ready();
    w.write("src/login/form.txt", "x\n");
    let h = w.agent_commit("Change the login");
    let a = w.ok("audit", json!({}));
    assert_eq!(a["missing"][0]["title"], "Change the login");
    assert_eq!(a["crossings"][0]["files"][0], "src/login/form.txt");
    w.ok("dismiss", json!({ "key": h }));
    w.ok("dismiss", json!({ "key": a["crossings"][0]["key"] }));
    let a = w.ok("audit", json!({}));
    assert_eq!((a["missing"].as_array().unwrap().len(), a["crossings"].as_array().unwrap().len()), (0, 0));
}

#[test]
fn notices_when_tested_work_changes_later() {
    let w = World::ready();
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    assert_eq!(w.ok("audit", json!({}))["stale"].as_array().unwrap().len(), 0);
    w.agent_change(B, "", &[("src/a.txt", "changed\n")]);
    assert_eq!(w.ok("audit", json!({}))["stale"][0]["id"], A);
    w.ok("still_works", json!({ "id": A }));
    assert_eq!(w.ok("audit", json!({}))["stale"].as_array().unwrap().len(), 0);
}

#[test]
fn decisions_rules_tasks_and_order() {
    let w = World::ready();
    w.write("niobium/decisions/d1.md", "---\ntitle: Where?\nstatus: open\nfiles: src/a.txt\n---\n## Options\n### Here\nGood: x\n");
    w.ok("decide", json!({ "id": "d1", "choice": "Here", "why": "## tricky\nBecause" }));
    let d = w.entry("d1");
    assert_eq!((d["status"].as_str(), d["fields"]["choice"].as_str()), (Some("decided"), Some("Here")));
    assert_eq!(d["sections"].as_array().unwrap().len(), 2, "typed headings stay text");
    assert_eq!(w.err("decide", json!({ "id": "d1", "choice": " " })).code, "empty");

    w.write("niobium/RULES.md", "# Mine\n\nIntro text\n\n- One\n- Two\n\nOutro\n");
    w.ok("resolve_guard", json!({ "file": "niobium/RULES.md", "keep": true }));
    w.ok("set_rules", json!({ "rules": ["Two", "Three: `a/b`"] }));
    assert_eq!(w.read("niobium/RULES.md"), "# Mine\n\nIntro text\n\n- Two\n- Three: `a/b`\n\nOutro\n");
    assert_eq!(w.snap()["guards"].as_array().unwrap().len(), 0, "my own edit is no alarm");

    let ids: Vec<String> = ["a", "b", "c"].iter().map(|t| w.ok("add_task", json!({ "title": t, "size": "S", "type": "ui" }))["id"].as_str().unwrap().to_string()).collect();
    w.ok("reorder", json!({ "ids": [ids[2], ids[0], ids[1]] }));
    assert!(w.entry(&ids[2])["order"].as_i64() < w.entry(&ids[0])["order"].as_i64());
    w.ok("edit_task", json!({ "id": ids[0], "title": "A!", "size": "L" }));
    assert_eq!(w.entry(&ids[0])["title"], "A!");
    let r = w.ok("delete_entry", json!({ "id": ids[1] }));
    assert_eq!(kind(&w.snap(), "task").len(), 2);
    w.ok("take_back", json!({ "token": r["token"] }));
    assert_eq!(kind(&w.snap(), "task").len(), 3);
}

#[test]
fn proof_stays_in_its_folder() {
    let w = World::ready();
    w.write(".env", "SECRET=1");
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    let f = format!("niobium/changes/{A}.md");
    w.write(&f, &w.read(&f).replace("status:", "proof: [.env, ../../etc/passwd, proof/x/]\nstatus:"));
    w.write("niobium/proof/x/out.txt", "3 passed");
    assert_eq!(w.ok("proof_files", json!({ "id": A })), json!(["niobium/proof/x/out.txt"]));
    assert_eq!(w.ok("proof", json!({ "file": "niobium/proof/x/out.txt" }))["text"], "3 passed");
    for bad in [".env", "niobium/proof/../../.env", "niobium/proof/../STATE.md"] {
        assert!(w.call("proof", json!({ "file": bad })).is_err(), "{bad}");
    }
    // Minimal 1x1 PNG image bytes for proof attachment test.
    const ONE_PX_PNG: &[u8] = &[
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
        0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
        0x42, 0x60, 0x82,
    ];
    let png = base64::Engine::encode(&base64::engine::general_purpose::STANDARD, ONE_PX_PNG);
    w.ok("attach_proof", json!({ "id": A, "name": "My shot.png", "data": png }));
    assert_eq!(w.ok("proof_files", json!({ "id": A })).as_array().unwrap().len(), 2);
    assert_eq!(w.err("attach_proof", json!({ "id": A, "name": "x.exe", "data": png })).code, "image");
}

#[test]
fn messy_files_never_hide_the_rest() {
    let w = World::ready();
    w.write("niobium/changes/a.md", "");
    w.write("niobium/changes/b.md", "---\nid: same\ntitle: 1");
    w.write("niobium/changes/c.md", "---\nid: same\ntitle: 2\n---\n");
    std::fs::write(w.root.join("niobium/changes/d.md"), [0xff, 0xfe, 0x00, 0x41]).unwrap();
    w.write("niobium/changes/e.md", "<<<<<<< HEAD\na\n=======\nb\n>>>>>>> x\n");
    w.write("niobium/changes/f.md", "---\ntitle: fine\n---\n");
    std::fs::create_dir_all(w.root.join("niobium/changes/folder.md")).unwrap();
    let s = w.snap();
    let c = kind(&s, "change");
    assert_eq!(c.len(), 6);
    let ids: std::collections::HashSet<_> = c.iter().map(|e| e["id"].as_str().unwrap()).collect();
    assert_eq!(ids.len(), 6);
    assert!(c.iter().filter(|e| e.get("problem").is_some()).count() >= 5);
}

#[test]
fn works_without_git() {
    let w = World::bare();
    w.write("index.html", "x");
    w.install(json!({ "first_task": "Make it pretty" }));
    let s = w.snap();
    assert_eq!(s["git"]["available"], false);
    assert_eq!(kind(&s, "task")[0]["title"], "Make it pretty");
    w.ok("add_note", json!({ "text": "hi" }));
    assert_eq!(w.err("undo", json!({ "id": s["entries"][0]["id"] })).code, "no-history");
}

#[test]
fn explains_a_file() {
    let w = World::ready();
    w.write("niobium/decisions/d1.md", "---\ntitle: Why a?\nfiles: [src/a.txt]\nstatus: decided\n---\n");
    w.agent_change(A, "", &[("src/a.txt", "a\n")]);
    w.agent_change(B, "", &[("src/b.txt", "b\n")]);
    let s = w.ok("file_story", json!({ "file": "src/a.txt" }));
    assert_eq!((s["changes"].clone(), s["decisions"].clone()), (json!([A]), json!(["d1"])));
    let f = w.ok("files", json!({}));
    assert!(f.as_array().unwrap().contains(&json!(["src/a.txt", 2])), "{f}");
    let s = w.ok("file_story", json!({ "file": "src/app.txt" }));
    assert_eq!(s["unknown"], 1);
}

#[test]
fn a_thousand_entries_load_quickly() {
    let w = World::ready();
    for i in 0..1000 {
        let (d, f) = [("changes", "needs-check"), ("roadmap", "todo"), ("decisions", "decided"), ("attempts", "")][i % 4];
        w.write(
            &format!("niobium/{d}/2026{:02}{:02}-10{:02}-entry-{i:04}.md", i % 12 + 1, i % 28 + 1, i % 60),
            &format!("---\ntitle: Entry {i}\nstatus: {f}\nagent: codex\n---\n## What changed\n{}\n\n## How to check\n1. Look\n", "Words about it. ".repeat(40)),
        );
    }
    w.agent_commit("many");
    let t = std::time::Instant::now();
    assert_eq!(w.snap()["entries"].as_array().unwrap().len(), 1000);
    let cold = t.elapsed();
    let t = std::time::Instant::now();
    w.snap();
    println!("cold {cold:?}, warm {:?}", t.elapsed());
    // A generous limit for slow, unoptimised test machines.
    assert!(cold.as_secs_f32() < 4.0, "{cold:?}");
}

#[test]
fn prune_done_removes_only_old_confirmed_done_tasks() {
    let w = World::ready();
    w.task("old-done", "Old finished task");
    w.ok("edit_task", json!({ "id": "old-done", "status": "done" }));
    // Backdate its completed field to 40 days ago.
    let old_text = w.read("niobium/roadmap/old-done.md").replace("completed: ", "completed: 2020-01-01 # ");
    w.write("niobium/roadmap/old-done.md", &old_text);
    w.task("new-done", "Fresh finished task");
    w.ok("edit_task", json!({ "id": "new-done", "status": "done" }));
    w.task("still-todo", "Still pending");
    // Unconfirmed agent-claimed done task must NOT be pruned.
    w.write("niobium/roadmap/20200101-1000-claimed-xxxx.md", "---\nniobium: 1\nid: 20200101-1000-claimed-xxxx\ntitle: Agent claimed done\nstatus: done\ncompleted: 2020-01-01\n---\n");

    let pruned = w.ok("prune_done", json!({ "days": 14 }));
    assert_eq!(pruned, 1);
    assert!(!w.has("niobium/roadmap/old-done.md"));
    assert!(w.has("niobium/roadmap/new-done.md"));
    assert!(w.has("niobium/roadmap/still-todo.md"));
    assert!(w.has("niobium/roadmap/20200101-1000-claimed-xxxx.md"));
    // Git status exposes current branch offline.
    let s = w.snap();
    assert_eq!(s["git"]["branch"], "main");
}

#[test]
fn the_app_adds_no_commit_for_a_click() {
    let w = World::ready();
    let before = w.commits();
    w.ok("add_note", json!({ "text": "hi" }));
    w.task("t1", "One");
    w.ok("edit_task", json!({ "id": "t1", "status": "done" }));
    assert_eq!(w.commits(), before);
}

#[test]
fn agents_learn_the_language_the_person_reads() {
    let w = World::ready();
    let file = "niobium/LANGUAGE.md";
    // English is what agents write anyway, so nothing is added for it.
    w.ok("set_language", json!({ "language": "English", "chosen": false }));
    assert!(!w.has(file));
    w.ok("set_language", json!({ "language": "Polski", "chosen": false }));
    assert_eq!(w.read(file), "Polski\n");
    // Another computer in another language does not overwrite it by itself.
    w.ok("set_language", json!({ "language": "Deutsch", "chosen": false }));
    assert_eq!(w.read(file), "Polski\n");
    w.ok("set_language", json!({ "language": "Deutsch", "chosen": true }));
    assert_eq!(w.read(file), "Deutsch\n");
    assert_eq!(w.err("set_language", json!({ "language": "x\ny", "chosen": true })).code, "bad-request");
}
