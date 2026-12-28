//! Text for other AI chats and agents, and the data behind the build film.
use crate::entry::{Entry, Kind};
use crate::error::{Error, Result};
use crate::project::{App, Snapshot};
use crate::secrets;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::Path;

#[derive(Debug, Clone, Deserialize)]
#[serde(default)]
pub struct Parts {
    pub done: bool,
    pub decisions: bool,
    pub rules: bool,
    pub attempts: bool,
    pub next: bool,
}
impl Default for Parts {
    fn default() -> Self {
        Parts { done: true, decisions: true, rules: true, attempts: true, next: true }
    }
}

fn guard(text: String, snap: &Snapshot) -> Result<String> {
    let f = secrets::scan(&text);
    if f.is_empty() {
        return Ok(text);
    }
    let mut places: Vec<String> = snap.entries.iter().filter(|e| !e.secrets.is_empty()).map(|e| e.title.clone()).collect();
    places.dedup();
    Err(Error::new("secret", format!("This text would contain a password or key ({}). Hide it first, then share.", f[0].masked)).with(places))
}

fn approved(snap: &Snapshot) -> Result<()> {
    if snap.approved {
        return Ok(());
    }
    Err(Error::new("not-approved", "Look at this project's rules and approve them first."))
}

fn sentence(s: &str) -> String {
    let t = s.trim().trim_end_matches('.');
    format!("{t}.")
}

fn first_sentence(s: &str) -> String {
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    match s.find(". ") {
        Some(i) => s[..=i].to_string(),
        None => s,
    }
}

fn names<'a>(it: impl Iterator<Item = &'a Entry>, max: usize) -> String {
    let v: Vec<&str> = it.map(|e| e.title.as_str()).collect();
    let more = v.len().saturating_sub(max);
    let mut s = v.iter().take(max).copied().collect::<Vec<_>>().join(", ");
    if more > 0 {
        s.push_str(&format!(", and {more} more"));
    }
    s
}

/// The task an agent should do next: the one named in STATE.md, else the first in the plan.
pub fn next_task(snap: &Snapshot) -> Option<&Entry> {
    let todo = |e: &&Entry| e.kind == Kind::Task && e.status == "todo";
    // Something the human sent back always goes first.
    let first = snap.entries.iter().filter(todo).min_by(|a, b| a.order.cmp(&b.order).then_with(|| a.created.cmp(&b.created)));
    if first.is_some_and(|t| t.section(&["what went wrong"]).is_some()) {
        return first;
    }
    snap.entries.iter().filter(todo).find(|e| !snap.state.next.is_empty() && e.id == snap.state.next).or(first)
}

pub fn passport(snap: &Snapshot, p: &Parts) -> Result<String> {
    approved(snap)?;
    let e = &snap.entries;
    let changes = |s: &'static str| e.iter().filter(move |e| e.kind == Kind::Change && e.status == s);
    let mut out = vec![if snap.state.about.is_empty() { format!("Project: {}.", snap.name) } else { format!("Project: {}, {}", snap.name, sentence(&snap.state.about)) }];
    if let Some(s) = snap.state.sections.iter().find(|s| s.title.eq_ignore_ascii_case("where we are")) {
        out.push(format!("Now: {}", s.body.split_whitespace().collect::<Vec<_>>().join(" ")));
    }
    if p.done {
        let ok = names(changes("works").filter(|e| !e.claimed), 12);
        if !ok.is_empty() {
            out.push(format!("Working: {ok}."));
        }
        let wait = names(changes("needs-check"), 8);
        if !wait.is_empty() {
            out.push(format!("Needs check: {wait}."));
        }
    }
    if p.decisions {
        let d: Vec<String> = e
            .iter()
            .filter(|e| e.kind == Kind::Decision && e.status == "decided")
            .take(12)
            .map(|d| {
                let choice = d.fields.get("choice").cloned().unwrap_or_default();
                let why = d.section(&["why this one", "why", "why it matters"]).map(first_sentence).unwrap_or_default();
                match (choice.is_empty(), why.is_empty()) {
                    (true, _) => format!("- {}", d.title),
                    (false, true) => format!("- {} {choice}", d.title),
                    (false, false) => format!("- {} {}. {why}", d.title, choice.trim_end_matches('.')),
                }
            })
            .collect();
        if !d.is_empty() {
            out.push(format!("Decided:\n{}", d.join("\n")));
        }
    }
    if p.rules && !snap.rules.is_empty() {
        out.push(format!("Red lines:\n{}", snap.rules.iter().map(|r| format!("- {}", r.text)).collect::<Vec<_>>().join("\n")));
    }
    if p.attempts {
        let a: Vec<String> = e
            .iter()
            .filter(|e| e.kind == Kind::Attempt)
            .take(8)
            .map(|a| match a.section(&["why it failed"]) {
                Some(w) => format!("- {}: {}", a.title, first_sentence(w)),
                None => format!("- {}", a.title),
            })
            .collect();
        if !a.is_empty() {
            out.push(format!("Tried, didn't work:\n{}", a.join("\n")));
        }
    }
    if p.next {
        if let Some(t) = next_task(snap) {
            out.push(format!("Next: {}", sentence(&t.title)));
        }
    }
    guard(out.join("\n\n"), snap)
}

const STOP: [&str; 24] =
    ["the", "and", "for", "with", "that", "this", "from", "into", "your", "you", "when", "what", "have", "are", "should", "app", "add", "make", "new", "fix", "can", "not", "should", "one"];

fn words(s: &str) -> HashSet<String> {
    s.to_lowercase().split(|c: char| !c.is_alphanumeric()).filter(|w| w.chars().count() > 2 && !STOP.contains(w)).map(|w| w.trim_end_matches('s').to_string()).collect()
}

fn text_of(e: &Entry) -> String {
    format!("{} {}", e.title, e.sections.iter().map(|s| s.body.as_str()).collect::<Vec<_>>().join(" "))
}

/// Entries that share the most words with a task.
fn related<'a>(snap: &'a Snapshot, task: &Entry, kind: Kind, max: usize) -> Vec<&'a Entry> {
    let want = words(&text_of(task));
    let mut v: Vec<(usize, &Entry)> = snap
        .entries
        .iter()
        .filter(|e| e.kind == kind && (kind != Kind::Decision || e.status == "decided"))
        .map(|e| {
            let direct = if !e.task.is_empty() && e.task == task.id { 100 } else { 0 };
            (direct + words(&text_of(e)).intersection(&want).count() + 2 * words(&e.title).intersection(&words(&task.title)).count(), e)
        })
        .filter(|(n, _)| *n >= 2)
        .collect();
    v.sort_by_key(|x| std::cmp::Reverse(x.0));
    v.into_iter().take(max).map(|x| x.1).collect()
}

pub fn start_prompt(snap: &Snapshot, id: &str) -> Result<String> {
    approved(snap)?;
    let t = snap.entries.iter().find(|e| e.id == id && e.kind == Kind::Task).ok_or_else(|| Error::new("gone", "This task no longer exists."))?;
    let about = if snap.state.about.is_empty() { String::new() } else { format!(", {}", snap.state.about.trim_end_matches('.')) };
    let mut out = vec![
        format!("Continue my project {}{about}.", snap.name),
        format!(
            "Your task: {}\n(roadmap/{}, size {}, {})",
            t.title,
            t.path.rsplit('/').next().unwrap(),
            if t.size.is_empty() { "M" } else { &t.size },
            if t.kind_of_work.is_empty() { "logic" } else { &t.kind_of_work }
        ),
    ];
    for s in &t.sections {
        out.push(if s.title.is_empty() { s.body.clone() } else { format!("{}:\n{}", s.title, s.body) });
    }
    if !snap.rules.is_empty() {
        out.push(format!("Red lines, never cross these:\n{}", snap.rules.iter().map(|r| format!("- {}", r.text)).collect::<Vec<_>>().join("\n")));
    }
    let d = related(snap, t, Kind::Decision, 3);
    if !d.is_empty() {
        out.push(format!(
            "Already decided:\n{}",
            d.iter().map(|d| format!("- {} {}", d.title, d.fields.get("choice").cloned().unwrap_or_default()).trim_end().to_string()).collect::<Vec<_>>().join("\n")
        ));
    }
    let a = related(snap, t, Kind::Attempt, 3);
    if !a.is_empty() {
        out.push(format!(
            "Already tried, don't repeat:\n{}",
            a.iter().map(|a| format!("- {}{}", a.title, a.section(&["why it failed"]).map(|w| format!(": {}", first_sentence(w))).unwrap_or_default())).collect::<Vec<_>>().join("\n")
        ));
    }
    let n: Vec<String> = snap.entries.iter().filter(|e| e.kind == Kind::Note && e.status == "new").take(5).map(|e| format!("- {}", e.title)).collect();
    if !n.is_empty() {
        out.push(format!("My other notes. Ask me whether to do them as well:\n{}", n.join("\n")));
    }
    out.push("Use the niobium-context skill. Read niobium/STATE.md and niobium/RULES.md first. When you finish, write a change entry with steps I can follow and proof, leave it as needs-check, and end the commit with its Niobium-ID. Write entries in the language named in niobium/LANGUAGE.md, if that file exists.".into());
    guard(out.join("\n\n"), snap)
}

/// Ready-made requests for an agent.
pub fn helper_prompt(kind: &str, detail: &str) -> Result<String> {
    Ok(match kind {
        "first" => "Use the niobium-context skill. This project just started using it.\n\n1. Read the project. Describe it in niobium/STATE.md in plain words, for someone who doesn't code.\n2. Record the three to five most important decisions you can recognise in the code, with the reason if you can find it. Say so when you are guessing.\n3. Propose three to five next tasks in niobium/roadmap/.\n\nDon't change any code yet. Commit only these notes, then tell me in three sentences where we are.".into(),
        "missing" => format!("Some work in this project has no Niobium entry. Use the niobium-context skill and write one change entry for each of these commits, in plain words, with steps I can follow to check it. Use status needs-check.\n\n{detail}\n\nDon't change the old commits. Save the new entries in a new commit, with one Niobium-ID line for each entry."),
        "explain" => format!("Add a section \"## In plain words\" to {detail}. Explain in two or three short sentences what this means for someone who doesn't code. Use an everyday comparison if it helps. Don't change anything else in the file."),
        "conflict" => format!("I want to undo this change, but newer work builds on it: {detail}\n\nPlease remove its effect by hand and keep the newer work. Don't rewrite history. Use the niobium-context skill and log it as a new change with steps to check it."),
        "leak" => format!("A password or key was saved in this project's history: {detail}\n\nHelp me replace it with a new one at the service it belongs to, step by step. Then move the new one to a file that is not part of the history. Never print the key itself."),
        _ => return Err(Error::new("unknown", "I don't know that request.")),
    })
}

#[derive(Debug, Clone, Serialize)]
pub struct Beat {
    pub id: String,
    pub kind: Kind,
    pub title: String,
    pub status: String,
    pub size: String,
    #[serde(rename = "type")]
    pub kind_of_work: String,
    pub agent: String,
    pub at: String,
    pub task: String,
}

pub fn film(snap: &Snapshot) -> Result<Vec<Beat>> {
    approved(snap)?;
    let mut v: Vec<Beat> = snap
        .entries
        .iter()
        .filter(|e| matches!(e.kind, Kind::Change | Kind::Decision | Kind::Attempt))
        .map(|e| Beat {
            id: e.id.clone(),
            kind: e.kind,
            title: e.title.clone(),
            status: e.status.clone(),
            size: e.size.clone(),
            kind_of_work: e.kind_of_work.clone(),
            agent: e.agent.clone(),
            at: e.created.clone(),
            task: e.task.clone(),
        })
        .collect();
    v.reverse();
    guard(v.iter().map(|b| b.title.as_str()).chain([snap.name.as_str(), snap.state.about.as_str()]).collect::<Vec<_>>().join("\n"), snap)?;
    Ok(v)
}

/// A first guess for "What is this project?", so the human only has to correct it.
pub fn guess_about(root: &Path) -> String {
    if let Ok(t) = std::fs::read_to_string(root.join("package.json")) {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&t) {
            if let Some(d) = v["description"].as_str().filter(|d| !d.trim().is_empty()) {
                return d.trim().to_string();
            }
        }
    }
    let Ok(t) = std::fs::read_to_string(root.join("README.md")) else { return String::new() };
    let line = t.lines().map(str::trim).find(|l| l.len() > 12 && !l.starts_with(['#', '!', '[', '<', '-', '|', '`', '=', '>']));
    let s = first_sentence(line.unwrap_or(""));
    if s.chars().count() > 140 {
        s.chars().take(138).collect::<String>() + "…"
    } else {
        s
    }
}

impl App {
    pub fn passport(&self, root: &Path, p: &Parts) -> Result<String> {
        passport(&self.snapshot(root)?, p)
    }
}
