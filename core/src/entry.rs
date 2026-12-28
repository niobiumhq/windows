//! One record in `niobium/`: a change, task, decision, attempt or note.
use crate::doc::{Doc, Value};
use crate::secrets::{self, Finding};
use chrono::{DateTime, Local, NaiveDateTime};
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Change,
    Task,
    Decision,
    Attempt,
    Note,
}

impl Kind {
    pub const ALL: [Kind; 5] = [Kind::Change, Kind::Task, Kind::Decision, Kind::Attempt, Kind::Note];
    pub fn folder(self) -> &'static str {
        match self {
            Kind::Change => "changes",
            Kind::Task => "roadmap",
            Kind::Decision => "decisions",
            Kind::Attempt => "attempts",
            Kind::Note => "inbox",
        }
    }
    fn default_status(self) -> &'static str {
        match self {
            Kind::Change => "needs-check",
            Kind::Task => "todo",
            Kind::Decision => "decided",
            Kind::Attempt => "failed",
            Kind::Note => "new",
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct Section {
    pub title: String,
    pub body: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Entry {
    pub kind: Kind,
    pub id: String,
    pub title: String,
    pub status: String,
    /// True when the file says "works" or "done" but this person never clicked it.
    pub claimed: bool,
    /// Local time, `2026-12-26T14:30`.
    pub created: String,
    pub agent: String,
    pub size: String,
    #[serde(rename = "type")]
    pub kind_of_work: String,
    pub task: String,
    pub order: i64,
    pub proof: Vec<String>,
    pub files: Vec<String>,
    pub fields: BTreeMap<String, String>,
    pub sections: Vec<Section>,
    /// Path inside the project, with forward slashes.
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub problem: Option<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub secrets: Vec<Finding>,
}

/// Agents write "Needs check", "needs_check" or "NEEDS-CHECK". All mean the same.
pub fn norm_status(kind: Kind, s: &str) -> String {
    let s = s.trim().to_lowercase().replace([' ', '_'], "-");
    let r = match (kind, s.as_str()) {
        (_, "") => kind.default_status(),
        (Kind::Change, "needs-review" | "pending" | "check" | "to-check" | "unchecked" | "needscheck") => "needs-check",
        (Kind::Change, "done" | "ok" | "working" | "verified" | "passed" | "checked") => "works",
        (Kind::Change, "broken" | "doesnt-work" | "doesn't-work" | "fails") => "failed",
        (Kind::Change, "reverted") => "undone",
        (Kind::Task, "in-progress" | "started" | "wip" | "active") => "doing",
        (Kind::Task, "to-do" | "open" | "planned" | "next" | "backlog") => "todo",
        (Kind::Task, "complete" | "completed" | "finished") => "done",
        (Kind::Decision, "undecided" | "pending" | "needs-decision" | "proposed") => "open",
        (Kind::Decision, "accepted" | "made" | "done") => "decided",
        (Kind::Decision, "superseded" | "deprecated") => "replaced",
        (Kind::Note, "open" | "unread") => "new",
        (Kind::Note, "read") => "seen",
        (Kind::Note, "done" | "answered" | "resolved") => "handled",
        _ => return s,
    };
    r.to_string()
}

pub fn time_from_id(id: &str) -> Option<String> {
    let b = id.get(..13)?;
    NaiveDateTime::parse_from_str(b, "%Y%m%d-%H%M").ok().map(|t| t.format("%Y-%m-%dT%H:%M").to_string())
}

fn parse_time(s: &str) -> Option<String> {
    if let Ok(t) = DateTime::parse_from_rfc3339(s) {
        return Some(t.with_timezone(&Local).format("%Y-%m-%dT%H:%M").to_string());
    }
    for f in ["%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"] {
        if let Ok(t) = NaiveDateTime::parse_from_str(s, f) {
            return Some(t.format("%Y-%m-%dT%H:%M").to_string());
        }
    }
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").ok().map(|d| d.format("%Y-%m-%dT00:00").to_string())
}

pub fn now_stamp() -> String {
    Local::now().format("%Y-%m-%dT%H:%M").to_string()
}

pub fn slug(s: &str) -> String {
    let mut out = String::new();
    for c in s.to_lowercase().chars() {
        let c = match c {
            'ą' | 'á' | 'à' | 'ä' | 'â' | 'ã' | 'å' => 'a',
            'ć' | 'ç' | 'č' => 'c',
            'ę' | 'é' | 'è' | 'ë' | 'ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' => 'i',
            'ł' => 'l',
            'ń' | 'ñ' => 'n',
            'ó' | 'ò' | 'ö' | 'ô' | 'õ' => 'o',
            'ś' | 'š' => 's',
            'ú' | 'ù' | 'ü' | 'û' => 'u',
            'ź' | 'ż' | 'ž' => 'z',
            c => c,
        };
        if c.is_ascii_alphanumeric() {
            out.push(c);
        } else if !out.ends_with('-') && !out.is_empty() {
            out.push('-');
        }
        if out.len() >= 36 {
            break;
        }
    }
    let out = out.trim_matches('-').to_string();
    if out.is_empty() {
        "entry".into()
    } else {
        out
    }
}

/// `20261226-1430-google-login-k7f2`. The tail keeps parallel agents apart.
pub fn new_id(title: &str) -> String {
    format!("{}-{}-{}", Local::now().format("%Y%m%d-%H%M"), slug(title), crate::fsx::random_tail())
}

/// An ID that no entry in this project has. The app's own actions run one at a
/// time, so nothing can take the name between this look and the write.
pub fn free_id(root: &std::path::Path, kind: Kind, title: &str) -> String {
    loop {
        let id = new_id(title);
        if !root.join("niobium").join(kind.folder()).join(format!("{id}.md")).exists() {
            return id;
        }
    }
}

impl Entry {
    pub fn parse(kind: Kind, path: &str, text: &str, modified: std::time::SystemTime) -> Entry {
        let doc = Doc::parse(text);
        let stem = path.rsplit('/').next().unwrap_or(path).trim_end_matches(".md").to_string();
        let sections: Vec<Section> = doc.sections().into_iter().map(|(title, body)| Section { title, body }).collect();

        let first_line = || -> Option<String> {
            let l = doc.body.lines().map(|l| l.trim_start_matches('#').trim()).find(|l| !l.is_empty())?;
            Some(if l.chars().count() > 90 { format!("{}…", l.chars().take(88).collect::<String>().trim_end()) } else { l.into() })
        };
        let title = doc.text("title").or_else(first_line).unwrap_or_else(|| {
            let bare = if time_from_id(&stem).is_some() { stem.get(14..).unwrap_or(&stem) } else { &stem };
            let mut c = bare.replace('-', " ");
            if let Some(f) = c.get_mut(0..1) {
                f.make_ascii_uppercase();
            }
            c
        });
        let id = doc.text("id").filter(|i| !i.contains(['/', '\\', ' '])).unwrap_or_else(|| stem.clone());
        let created = doc
            .text("created")
            .or_else(|| doc.text("date"))
            .and_then(|s| parse_time(&s))
            .or_else(|| time_from_id(&id))
            .or_else(|| time_from_id(&stem))
            .unwrap_or_else(|| DateTime::<Local>::from(modified).format("%Y-%m-%dT%H:%M").to_string());

        let mut problem = doc.problem.clone();
        if text.trim().is_empty() {
            problem = Some("This file is empty.".into());
        } else if text.contains("<<<<<<<") && text.contains(">>>>>>>") {
            problem = Some("Two versions of this file collided. An agent needs to choose one.".into());
        }

        let size = doc.text("size").unwrap_or_default().trim().to_uppercase();
        let size = match size.as_str() {
            "SMALL" | "XS" => "S".into(),
            "MEDIUM" => "M".into(),
            "LARGE" | "XL" => "L".into(),
            _ => size.chars().take(1).collect::<String>(),
        };
        Entry {
            kind,
            status: norm_status(kind, &doc.text("status").unwrap_or_default()),
            claimed: false,
            created,
            agent: doc.text("agent").unwrap_or_default(),
            size: if ["S", "M", "L"].contains(&size.as_str()) { size } else { String::new() },
            kind_of_work: doc.text("type").unwrap_or_default().to_lowercase(),
            task: doc.text("task").unwrap_or_default(),
            order: doc.text("order").and_then(|o| o.parse().ok()).unwrap_or(i64::MAX / 2),
            proof: doc.list("proof"),
            files: doc.list("files").into_iter().map(|f| f.replace('\\', "/").trim_start_matches("./").to_string()).collect(),
            fields: doc
                .fields()
                .map(|(k, v)| {
                    (
                        k.to_string(),
                        match v {
                            Value::Text(t) => t.clone(),
                            Value::List(l) => l.join(", "),
                        },
                    )
                })
                .collect(),
            sections,
            path: path.into(),
            problem,
            secrets: secrets::scan(text),
            id,
            title,
        }
    }

    /// Finds a section by any of its likely names.
    pub fn section(&self, names: &[&str]) -> Option<&str> {
        // The first name that has something to say wins, not the first section.
        names.iter().find_map(|n| self.sections.iter().find(|s| s.title.to_lowercase() == *n && !s.body.is_empty()).map(|s| s.body.as_str()))
    }
    pub fn plain(&self) -> Option<&str> {
        self.section(&["in plain words", "plain words", "explain me", "in simple words", "for humans"])
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::SystemTime;

    fn e(kind: Kind, t: &str) -> Entry {
        Entry::parse(kind, "niobium/changes/20261226-1430-google-login-k7f2.md", t, SystemTime::now())
    }

    #[test]
    fn reads_the_brief_example() {
        let x = e(Kind::Change, "---\nid: 20261226-1430-google-login\ntitle: Sign in with Google\nagent: claude-code\nsize: M\ntype: logic\nstatus: needs-check\nproof: proof/20261226-1430-google-login/\n---\n## What changed\nYou can now sign in.\n\n## How to check\n1. Start\n2. See\n\n## In plain words\nGoogle checks.\n");
        assert_eq!((x.title.as_str(), x.size.as_str(), x.status.as_str()), ("Sign in with Google", "M", "needs-check"));
        assert_eq!(x.created, "2026-12-26T14:30");
        assert_eq!(x.plain(), Some("Google checks."));
        assert_eq!(x.sections.len(), 3);
    }

    #[test]
    fn copes_with_almost_nothing() {
        let x = e(Kind::Change, "Made the button blue");
        assert_eq!(x.title, "Made the button blue");
        assert_eq!(x.status, "needs-check");
        let x = e(Kind::Change, "");
        assert!(x.problem.is_some());
        assert_eq!(x.title, "Google login k7f2");
    }

    #[test]
    fn understands_status_synonyms() {
        assert_eq!(norm_status(Kind::Change, "Needs Check"), "needs-check");
        assert_eq!(norm_status(Kind::Change, "DONE"), "works");
        assert_eq!(norm_status(Kind::Task, "in progress"), "doing");
        assert_eq!(norm_status(Kind::Decision, "pending"), "open");
    }

    #[test]
    fn ids_are_unique_and_readable() {
        let a = new_id("Zażółć gęślą jaźń!");
        assert!(a.contains("zazolc-gesla-jazn"), "{a}");
        assert_ne!(new_id("x"), new_id("x"));
        assert!(time_from_id(&a).is_some());
        assert_eq!(slug("!!!"), "entry");
    }
}
