//! Whatever the interface or a broken project sends, the core answers. It never crashes.
mod common;
use common::World;
use serde_json::{json, Value};

/// The commands `api::handle` knows, read from its source so a new one can't be forgotten.
fn commands() -> Vec<&'static str> {
    include_str!("../src/api.rs")
        .lines()
        .filter_map(|l| l.strip_prefix("        \"")?.split_once("\" =>"))
        .map(|(name, _)| name)
        .filter(|n| n.chars().all(|c| c.is_ascii_lowercase() || c == '_'))
        .collect()
}

fn junk() -> Vec<Value> {
    let long = "x".repeat(20_000);
    vec![
        json!({}),
        json!({ "id": "", "text": "", "title": "", "name": "", "status": "", "file": "" }),
        json!({ "id": 7, "text": true, "options": [], "ids": "no", "order": {}, "settings": 1 }),
        json!({ "id": "../../outside", "file": "..\\..\\outside", "kind": "nonsense", "status": "nonsense" }),
        json!({ "id": long, "text": long, "title": long, "note": long }),
        json!({ "id": "zażółć 🌱\u{0}", "text": "\r\n---\r\n", "title": "---" }),
    ]
}

#[test]
fn every_command_survives_junk() {
    let names = commands();
    assert!(names.len() > 40, "the list of commands was read: {names:?}");
    let w = World::ready();
    for cmd in names {
        for args in junk() {
            // An error is a fine answer. A panic is not, and it fails this test.
            let _ = w.call(cmd, args);
        }
    }
    w.ok("snapshot", json!({}));
}

#[test]
fn broken_entries_do_not_stop_the_project_from_opening() {
    let w = World::ready();
    let broken: [&[u8]; 6] = [b"", b"---", b"---\nid:\n---\n", b"\xff\xfe\x00rubbish", b"---\nid: a\nstatus: ???\n---\n## How to check\n", b"# no header at all\n"];
    for folder in ["changes", "roadmap", "decisions", "attempts", "inbox"] {
        for (i, bytes) in broken.iter().enumerate() {
            let file = w.root.join(format!("niobium/{folder}/20260101-000{i}-broken-{i}.md"));
            std::fs::create_dir_all(file.parent().unwrap()).unwrap();
            std::fs::write(file, bytes).unwrap();
        }
    }
    std::fs::write(w.root.join("niobium/STATE.md"), b"\xff\xfe").unwrap();
    std::fs::write(w.root.join("niobium/RULES.md"), b"").unwrap();
    w.ok("snapshot", json!({}));
    w.ok("audit", json!({}));
}

#[test]
fn check_updates_detects_behind_without_merging() {
    let w = World::ready();
    let remote_dir = tempfile::tempdir().unwrap();
    let other_dir = tempfile::tempdir().unwrap();
    let git = |dir: &std::path::Path, args: &[&str]| {
        let out = std::process::Command::new("git").args(args).current_dir(dir).output().unwrap();
        assert!(out.status.success(), "git {args:?} failed: {}", String::from_utf8_lossy(&out.stderr));
    };
    git(remote_dir.path(), &["init", "--bare", "-b", "main"]);
    git(&w.root, &["remote", "add", "origin", remote_dir.path().to_str().unwrap()]);
    git(&w.root, &["push", "-u", "origin", "HEAD:main"]);

    git(other_dir.path(), &["clone", remote_dir.path().to_str().unwrap(), "."]);
    git(other_dir.path(), &["config", "user.name", "Other"]);
    git(other_dir.path(), &["config", "user.email", "other@example.com"]);
    std::fs::write(other_dir.path().join("remote-file.txt"), "hello from server\n").unwrap();
    git(other_dir.path(), &["add", "remote-file.txt"]);
    git(other_dir.path(), &["commit", "-m", "Remote update"]);
    git(other_dir.path(), &["push"]);

    let checked = w.ok("check_updates", json!({}));
    assert_eq!(checked["behind"], 1, "check_updates should report 1 commit behind");
    assert!(!w.root.join("remote-file.txt").exists(), "check_updates must never merge automatically");
    let snap = w.ok("snapshot", json!({}));
    assert_eq!(snap["git"]["behind"], 1);

    let pulled = w.ok("get_newest", json!({}));
    assert_eq!(pulled["updated"], true);
    assert!(w.root.join("remote-file.txt").exists(), "get_newest pulls after explicit action");
    let snap2 = w.ok("snapshot", json!({}));
    assert_eq!(snap2["git"]["behind"], 0);
}
