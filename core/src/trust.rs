//! What this person approved and clicked, kept outside the project.
//!
//! Anyone, including an agent, can write "works" into a file. Only the app
//! writes here, so the app can tell a real click from a claim.
use crate::error::Result;
use crate::fsx;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Verdict {
    pub status: String,
    pub at: String,
    /// The project's latest commit when the human clicked.
    #[serde(default)]
    pub head: Option<String>,
    /// The graveyard entry this verdict created.
    #[serde(default)]
    pub attempt: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Answer {
    /// Earlier forms of the file. Seeing one again means the answer was undone.
    pub was: Vec<Option<String>>,
    pub now: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Record {
    pub root: String,
    #[serde(default)]
    pub approved: bool,
    /// Commits after this one are expected to have an entry.
    #[serde(default)]
    pub since: Option<String>,
    /// Approved text of the rules and the agent instructions, by path.
    #[serde(default)]
    pub guards: BTreeMap<String, String>,
    #[serde(default)]
    pub verdicts: BTreeMap<String, Verdict>,
    #[serde(default)]
    pub dismissed: BTreeSet<String>,
    /// What the person wrote into the notes, by path.
    #[serde(default)]
    pub answers: BTreeMap<String, Answer>,
    #[serde(default)]
    pub last_seen: Option<String>,
}

pub fn key(root: &Path) -> String {
    let p = root.canonicalize().unwrap_or_else(|_| root.to_path_buf()).to_string_lossy().to_string();
    let p = if cfg!(windows) { p.to_lowercase() } else { p };
    fsx::hash(p.as_bytes())[..20].to_string()
}

fn file(data: &Path, root: &Path) -> PathBuf {
    data.join("projects").join(format!("{}.json", key(root)))
}

pub fn load(data: &Path, root: &Path) -> Record {
    std::fs::read(file(data, root)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_else(|| Record { root: root.to_string_lossy().into(), ..Default::default() })
}

pub fn save(data: &Path, root: &Path, r: &Record) -> Result<()> {
    fsx::write_atomic(&file(data, root), &serde_json::to_vec_pretty(r).unwrap())
}

pub fn forget(data: &Path, root: &Path) {
    let _ = std::fs::remove_file(file(data, root));
}
