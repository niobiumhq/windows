//! Semantic event journal for human actions.
//!
//! Instead of storing full file copies in `projects/<hash>.json` or snapshotting
//! screenshots to a visible Git branch, every human action appends a small JSON
//! event to `events.jsonl` and mirrors that single file to the hidden Git ref
//! `refs/niobium/journal`. When Git resets a note back to its pre-answer state,
//! `reconcile` restores only the affected frontmatter fields while preserving
//! any new prose an agent wrote.
use super::*;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Event {
    pub at: String,
    pub path: String,
    /// `"set"` (frontmatter fields), `"create"` (new file), `"rules"`, `"delete"`, or `"clear"`.
    pub op: String,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub fields: BTreeMap<String, String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub before_fields: BTreeMap<String, Option<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub proof: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub before_proof: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub before_text: Option<String>,
}

fn plain(s: &str) -> String {
    s.replace("\r\n", "\n")
}

pub(super) fn file(data: &Path, root: &Path) -> PathBuf {
    data.join("projects").join(format!("{}.events.jsonl", crate::trust::key(root)))
}

fn load_events(data: &Path, root: &Path) -> Vec<Event> {
    let Ok(raw) = std::fs::read_to_string(file(data, root)) else { return vec![] };
    raw.lines().filter_map(|l| serde_json::from_str::<Event>(l).ok()).collect()
}

fn save_events(data: &Path, root: &Path, events: &[Event]) -> Result<Vec<u8>> {
    let mut buf = String::new();
    for e in events {
        if let Ok(line) = serde_json::to_string(e) {
            buf.push_str(&line);
            buf.push('\n');
        }
    }
    let bytes = buf.into_bytes();
    fsx::write_atomic(&file(data, root), &bytes)?;
    Ok(bytes)
}

fn mirror_to_git(root: &Path, bytes: &[u8]) {
    if let Ok(Some(git)) = Git::open(root) {
        let _ = git.keep_journal(bytes);
    }
}

fn diff_event(path: &str, before: &Option<String>, after: &Option<String>) -> Option<Event> {
    let at = now_stamp();
    match (before, after) {
        (_, None) => {
            Some(Event { at, path: path.into(), op: "delete".into(), fields: BTreeMap::new(), before_fields: BTreeMap::new(), proof: None, before_proof: None, text: None, before_text: None })
        }
        (None, Some(a)) => Some(Event {
            at,
            path: path.into(),
            op: "create".into(),
            fields: BTreeMap::new(),
            before_fields: BTreeMap::new(),
            proof: None,
            before_proof: None,
            text: Some(a.clone()),
            before_text: None,
        }),
        (Some(b), Some(a)) if path == "niobium/RULES.md" => Some(Event {
            at,
            path: path.into(),
            op: "rules".into(),
            fields: BTreeMap::new(),
            before_fields: BTreeMap::new(),
            proof: None,
            before_proof: None,
            text: Some(a.clone()),
            before_text: Some(b.clone()),
        }),
        (Some(b), Some(a)) => {
            let db = Doc::parse(b);
            let da = Doc::parse(a);
            let mut fields = BTreeMap::new();
            let mut before_fields = BTreeMap::new();
            for (k, _) in da.fields() {
                if k == "proof" {
                    continue;
                }
                let nv = da.text(k).unwrap_or_default();
                let ov = db.text(k);
                if ov.as_deref() != Some(nv.as_str()) {
                    fields.insert(k.to_string(), nv);
                    before_fields.insert(k.to_string(), ov);
                }
            }
            let bp = db.list("proof");
            let ap = da.list("proof");
            let (proof, before_proof) = if ap != bp { (Some(ap), Some(bp)) } else { (None, None) };
            if fields.is_empty() && proof.is_none() {
                return None;
            }
            Some(Event { at, path: path.into(), op: "set".into(), fields, before_fields, proof, before_proof, text: None, before_text: None })
        }
    }
}

/// Records semantic events for a completed human action and mirrors the journal to Git.
pub(super) fn record(data: &Path, root: &Path, edits: &[Edit]) {
    let mut events = load_events(data, root);
    let mut added = false;
    for (path, before, after) in edits {
        if !path.starts_with("niobium/") {
            continue;
        }
        if let Some(ev) = diff_event(path, before, after) {
            events.push(ev);
            added = true;
        }
    }
    if added {
        // Keep the journal bounded while preserving the latest state per path.
        if events.len() > 2000 {
            let mut latest: BTreeMap<String, Event> = BTreeMap::new();
            for e in events {
                latest.insert(e.path.clone(), e);
            }
            events = latest.into_values().collect();
        }
        if let Ok(bytes) = save_events(data, root, &events) {
            mirror_to_git(root, &bytes);
        }
    }
}

/// Clears active journal tracking for paths intentionally updated outside `finish()`
/// (such as `undo`, `take_back`, or `resolve_guard`).
pub(super) fn clear_paths(data: &Path, root: &Path, paths: &[String]) {
    let mut events = load_events(data, root);
    let at = now_stamp();
    let mut changed = false;
    for p in paths {
        if p.starts_with("niobium/") {
            events.push(Event {
                at: at.clone(),
                path: p.clone(),
                op: "clear".into(),
                fields: BTreeMap::new(),
                before_fields: BTreeMap::new(),
                proof: None,
                before_proof: None,
                text: None,
                before_text: None,
            });
            changed = true;
        }
    }
    if changed {
        if let Ok(bytes) = save_events(data, root, &events) {
            mirror_to_git(root, &bytes);
        }
    }
}

pub(super) fn forget(data: &Path, root: &Path) {
    let _ = std::fs::remove_file(file(data, root));
}

fn head_blob_text(git: &Option<Git>, path: &str) -> Option<String> {
    let g = git.as_ref()?;
    let head = g.head().ok()??;
    let tree = head.tree().ok()?;
    let rp = format!("{}{path}", g.prefix);
    let entry = tree.get_path(Path::new(&rp)).ok()?;
    let blob = g.repo.find_blob(entry.id()).ok()?;
    Some(String::from_utf8_lossy(blob.content()).to_string())
}

fn event_committed_in_head(ev: &Event, head_text: Option<&str>) -> bool {
    match ev.op.as_str() {
        "set" => {
            let Some(t) = head_text else { return false };
            let d = Doc::parse(t);
            let fields_ok = ev.fields.iter().all(|(k, v)| d.text(k).as_deref() == Some(v.as_str()));
            let proof_ok = ev.proof.as_ref().is_none_or(|p| d.list("proof") == *p);
            fields_ok && proof_ok
        }
        "create" => head_text.is_some(),
        "rules" => head_text.is_some_and(|t| ev.text.as_deref().is_some_and(|want| plain(t) == plain(want))),
        _ => true,
    }
}

impl App {
    /// Reconciles human journal events against disk. Restores reverted fields without
    /// clobbering new prose written by an agent, and retires events already committed in HEAD.
    pub(super) fn put_back(&self, root: &Path) -> usize {
        let Ok(_g) = self.acting.try_lock() else { return 0 };
        let mut events = load_events(&self.data, root);
        if events.is_empty() {
            return 0;
        }
        let mut latest: BTreeMap<String, Event> = BTreeMap::new();
        for e in &events {
            latest.insert(e.path.clone(), e.clone());
        }
        let git = Git::open(root).ok().flatten();
        let mut restored = 0;
        let mut retire = vec![];

        for (path, ev) in &latest {
            if matches!(ev.op.as_str(), "clear" | "delete") {
                continue;
            }
            let head_text = head_blob_text(&git, path);
            if event_committed_in_head(ev, head_text.as_deref()) {
                retire.push(path.clone());
                continue;
            }
            let Ok(full) = fsx::safe_join(root, path) else { continue };
            let disk = match std::fs::read_to_string(&full) {
                Ok(t) => Some(t),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
                Err(_) => continue,
            };

            match ev.op.as_str() {
                "create" => {
                    if disk.is_none() {
                        if let Some(text) = &ev.text {
                            if fsx::write_atomic(&full, text.as_bytes()).is_ok() {
                                restored += 1;
                            }
                        }
                    }
                }
                "rules" => {
                    if let (Some(d), Some(want)) = (&disk, &ev.text) {
                        if plain(d) == plain(want) {
                            continue;
                        }
                        if ev.before_text.as_deref().is_some_and(|b| plain(b) == plain(d)) {
                            if fsx::replace_if_same(&full, d.as_bytes(), want.as_bytes()).is_ok() {
                                restored += 1;
                            }
                        } else {
                            retire.push(path.clone());
                        }
                    }
                }
                "set" => {
                    let Some(d) = disk else { continue };
                    let mut doc = Doc::parse(&d);
                    let mut all_match_now = true;
                    let mut all_match_before = true;
                    for (k, want) in &ev.fields {
                        let cur = doc.text(k);
                        if cur.as_deref() != Some(want.as_str()) {
                            all_match_now = false;
                        }
                        let expected_old = ev.before_fields.get(k).cloned().flatten();
                        if cur != expected_old {
                            all_match_before = false;
                        }
                    }
                    if let Some(want_proof) = &ev.proof {
                        let cur_proof = doc.list("proof");
                        if cur_proof != *want_proof {
                            all_match_now = false;
                        }
                        if !ev.before_proof.as_ref().is_some_and(|bp| *bp == cur_proof) {
                            all_match_before = false;
                        }
                    }
                    if all_match_now {
                        continue;
                    }
                    if all_match_before {
                        for (k, want) in &ev.fields {
                            doc.set(k, want);
                        }
                        if let Some(want_proof) = &ev.proof {
                            doc.set_list("proof", want_proof);
                        }
                        let rendered = doc.render();
                        if fsx::replace_if_same(&full, d.as_bytes(), rendered.as_bytes()).is_ok() {
                            restored += 1;
                        }
                    } else {
                        retire.push(path.clone());
                    }
                }
                _ => {}
            }
        }

        if !retire.is_empty() {
            let at = now_stamp();
            for p in retire {
                events.push(Event {
                    at: at.clone(),
                    path: p,
                    op: "clear".into(),
                    fields: BTreeMap::new(),
                    before_fields: BTreeMap::new(),
                    proof: None,
                    before_proof: None,
                    text: None,
                    before_text: None,
                });
            }
            if let Ok(bytes) = save_events(&self.data, root, &events) {
                mirror_to_git(root, &bytes);
            }
        } else if restored > 0 {
            if let Ok(bytes) = std::fs::read(file(&self.data, root)) {
                mirror_to_git(root, &bytes);
            }
        }
        restored
    }
}
