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
fn a_copy_of_the_journal_is_kept_under_a_hidden_git_ref() {
    let w = World::ready();
    w.agent_change(A, "t1", &[("src/a.txt", "a\n")]);
    let head = w.sh(&["rev-parse", "HEAD"]);
    let branch = w.sh(&["branch", "--show-current"]);
    w.ok("verdict", json!({ "id": A, "works": true }));
    let kept = w.sh(&["show", "refs/niobium/journal:events.jsonl"]);
    assert!(kept.contains("\"status\":\"works\""), "{kept}");
    assert_eq!(w.sh(&["rev-parse", "HEAD"]), head);
    assert_eq!(w.sh(&["branch", "--show-current"]), branch);
    // Must not pollute visible branches!
    assert!(!w.sh(&["branch"]).contains("niobium-memory"));
}

#[test]
fn semantic_restore_keeps_agents_new_section_while_restoring_verdict() {
    let w = answered();
    let file = format!("niobium/changes/{A}.md");
    // Agent resets status back to needs-check while also appending a new section to the body.
    let agent_edit = w.read(&file).replace("status: works", "status: needs-check").replace("## What changed", "## Extra note\nAdded by agent\n\n## What changed");
    // Remove checked line so it matches pre-verdict frontmatter.
    let agent_edit: String = agent_edit.lines().filter(|l| !l.starts_with("checked:")).collect::<Vec<_>>().join("\n") + "\n";
    w.write(&file, &agent_edit);
    let s = w.snap();
    assert_eq!(s["restored"], 1);
    let after = w.read(&file);
    assert!(after.contains("status: works"), "verdict must be restored: {after}");
    assert!(after.contains("Added by agent"), "agent prose must survive: {after}");
}

#[test]
fn undo_is_never_reverted_by_journal_reconcile() {
    let w = answered();
    w.ok("undo", json!({ "id": A }));
    assert_eq!(w.snap()["restored"], 0);
    assert_eq!(w.entry(A)["status"], "undone");
    assert_eq!(w.entry("t1")["status"], "todo");
}
