mod common;
use common::*;
use serde_json::json;

const A: &str = "20260101-1000-a-aaaa";

fn answered() -> World {
    let w = World::ready();
    w.task("t1", "Save button");
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    w
}

#[test]
fn an_answer_an_agent_undid_with_git_comes_back() {
    let w = answered();
    // What an agent's tidying does to work that isn't saved yet.
    w.sh(&["stash", "--include-untracked"]);
    let s = w.snap();
    assert_eq!(s["restored"], 2, "the change and its task");
    assert_eq!(w.entry(A)["status"], "works");
    assert_eq!(w.entry("t1")["status"], "done");
    assert_eq!(w.snap()["restored"], 0);
}

#[test]
fn something_changed_on_purpose_is_left_alone() {
    let w = answered();
    let file = format!("niobium/changes/{A}.md");
    let again = w.read(&file).replace("status: works", "status: needs-check").replace("## ", "## New: ");
    w.write(&file, &again);
    assert_eq!(w.snap()["restored"], 0);
    assert_eq!(w.read(&file), again);
}

#[test]
fn an_answer_that_was_taken_back_stays_taken_back() {
    let w = World::ready();
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    let r = w.ok("verdict", json!({ "id": A, "works": true }));
    w.ok("take_back", json!({ "token": r["token"] }));
    assert_eq!(w.snap()["restored"], 0);
    assert_eq!(w.entry(A)["status"], "needs-check");
}

#[test]
fn a_copy_of_the_notes_is_kept_on_its_own_branch() {
    let w = World::ready();
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    let head = w.sh(&["rev-parse", "HEAD"]);
    let branch = w.sh(&["branch", "--show-current"]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    let kept = w.sh(&["show", &format!("niobium-memory:niobium/changes/{A}.md")]);
    assert!(kept.contains("status: works"), "{kept}");
    assert_eq!(w.sh(&["rev-parse", "HEAD"]), head);
    assert_eq!(w.sh(&["branch", "--show-current"]), branch);
    assert!(w.sh(&["ls-tree", "-r", "--name-only", "niobium-memory"]).lines().all(|p| p.starts_with("niobium/")));
}
