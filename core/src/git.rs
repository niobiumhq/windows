//! Reading history and saving Niobium's own files, without a Git installation.
use crate::error::{Error, Result};
use git2::{Commit, ErrorCode, IndexEntry, IndexTime, ObjectType, Oid, Repository, RepositoryState, Signature, Sort, Status, StatusOptions, Tree};
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// History keeps every version for good, so bigger files stay out of it.
pub const TOO_LARGE: u64 = 50_000_000;

pub struct Git {
    pub repo: Repository,
    /// Where the project sits inside the repository: `""` or `"apps/web/"`.
    pub prefix: String,
    pub root: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
pub struct CommitInfo {
    #[serde(skip)]
    pub oid: Option<Oid>,
    pub hash: String,
    pub time: i64,
    pub title: String,
    pub author: String,
    /// `Niobium-ID` lines: the entries this commit belongs to.
    pub ids: Vec<String>,
    pub undo: Option<String>,
    pub redo: Option<String>,
    /// Made by this app (setup, checks, notes, undo).
    pub by_app: bool,
    pub parents: usize,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct GitStatus {
    pub available: bool,
    pub has_commits: bool,
    /// Files with work that is not saved in history, outside `niobium/`.
    pub unsaved: Vec<String>,
    pub busy: Option<String>,
    pub notes_private: bool,
    /// Current local branch name, if on a branch.
    pub branch: Option<String>,
    /// Local commits not yet pushed to upstream (offline ref check).
    pub ahead: usize,
    /// The branch follows one on a server, so there is something to get.
    pub upstream: bool,
    /// The project knows a server at all.
    pub remote: bool,
}

fn trailer(msg: &str, key: &str) -> Vec<String> {
    msg.lines()
        .filter_map(|l| {
            let (k, v) = l.trim().split_once(':')?;
            k.trim().eq_ignore_ascii_case(key).then(|| v.trim().to_string())
        })
        .filter(|v| !v.is_empty())
        .collect()
}

impl Git {
    pub fn open(root: &Path) -> Result<Option<Git>> {
        let repo = match Repository::discover(root) {
            Ok(r) => r,
            Err(e) if e.code() == ErrorCode::NotFound => return Ok(None),
            Err(e) if e.code() == ErrorCode::Owner => return Err(Error::new("owner", "This folder belongs to another Windows user, so its history can't be read safely.")),
            Err(e) => return Err(e.into()),
        };
        let Some(wd) = repo.workdir().map(|p| p.to_path_buf()) else { return Ok(None) };
        let (a, b) = (root.canonicalize()?, wd.canonicalize()?);
        let mut prefix = a.strip_prefix(&b).map(|p| p.to_string_lossy().replace('\\', "/")).unwrap_or_default();
        if !prefix.is_empty() {
            prefix.push('/');
        }
        Ok(Some(Git { repo, prefix, root: root.to_path_buf() }))
    }

    pub fn notes(&self) -> String {
        format!("{}niobium/", self.prefix)
    }
    pub fn is_note(&self, repo_path: &str) -> bool {
        repo_path.starts_with(&self.notes())
    }
    /// Repository path to project path. None when it is outside the project.
    pub fn to_project(&self, repo_path: &str) -> Option<String> {
        repo_path.strip_prefix(&self.prefix).map(String::from)
    }

    pub fn head(&self) -> Result<Option<Commit<'_>>> {
        match self.repo.head() {
            Ok(h) => Ok(Some(h.peel_to_commit()?)),
            Err(e) if matches!(e.code(), ErrorCode::UnbornBranch | ErrorCode::NotFound) => Ok(None),
            Err(e) => Err(e.into()),
        }
    }

    pub fn signature(&self) -> Result<Signature<'static>> {
        match self.repo.signature() {
            Ok(s) => Ok(s.to_owned()),
            // A beginner may never have told Git their name. That must not block a check.
            Err(_) => Ok(Signature::now("Me (Niobium)", "me@niobium.local")?),
        }
    }

    pub fn busy(&self) -> Option<String> {
        let what = match self.repo.state() {
            RepositoryState::Clean => {
                if self.repo.path().join("index.lock").exists() {
                    return Some("An agent is saving its work right now. Try again in a moment.".to_string());
                }
                // A commit made here belongs to no branch, and is lost on the way back to one.
                return self.repo.head_detached().unwrap_or(false).then(|| {
                    "The project is showing an older point in its history instead of a branch, so anything saved now could get lost. Ask your agent to switch back to a branch first.".to_string()
                });
            }
            RepositoryState::Merge => "joining two versions",
            RepositoryState::Rebase | RepositoryState::RebaseInteractive | RepositoryState::RebaseMerge => "rearranging history",
            RepositoryState::Revert | RepositoryState::RevertSequence => "undoing something",
            _ => "a history operation",
        };
        Some(format!("The project is in the middle of {what}. Ask your agent to finish that first."))
    }

    pub fn status(&self) -> Result<GitStatus> {
        let (branch, ahead) = self.local_sync_status();
        let upstream = branch.as_deref().and_then(|n| self.repo.find_branch(n, git2::BranchType::Local).ok()).is_some_and(|b| b.upstream().is_ok());
        Ok(GitStatus {
            available: true,
            has_commits: self.head()?.is_some(),
            unsaved: self.unsaved(false)?,
            busy: self.busy(),
            notes_private: self.notes_ignored(),
            branch,
            ahead,
            upstream,
            remote: self.repo.remotes().is_ok_and(|r| !r.is_empty()),
        })
    }

    /// Reads local Git refs only (never touches the network).
    fn local_sync_status(&self) -> (Option<String>, usize) {
        let Ok(head) = self.repo.head() else { return (None, 0) };
        if !head.is_branch() {
            return (None, 0);
        }
        let name: Option<String> = head.shorthand().ok().map(String::from);
        let ahead = name
            .as_deref()
            .and_then(|n| self.repo.find_branch(n, git2::BranchType::Local).ok())
            .and_then(|b| b.upstream().ok())
            .and_then(|up| {
                let local_oid = head.target()?;
                let up_oid = up.get().target()?;
                self.repo.graph_ahead_behind(local_oid, up_oid).ok().map(|(a, _)| a)
            })
            .unwrap_or(0);
        (name, ahead)
    }

    pub fn notes_ignored(&self) -> bool {
        self.repo.is_path_ignored(format!("{}STATE.md", self.notes())).unwrap_or(false)
    }

    /// Project paths with changes outside `niobium/`.
    pub fn unsaved(&self, untracked: bool) -> Result<Vec<String>> {
        let (mut inside, outside) = self.unsaved_split(untracked)?;
        inside.extend(outside);
        inside.sort();
        Ok(inside)
    }

    /// Unsaved files split into `(inside this project, outside this project)`.
    pub fn unsaved_split(&self, untracked: bool) -> Result<(Vec<String>, Vec<String>)> {
        let mut o = StatusOptions::new();
        o.include_untracked(untracked).recurse_untracked_dirs(untracked).include_ignored(false).exclude_submodules(true);
        let st = self.repo.statuses(Some(&mut o))?;
        let (mut inside, mut outside) = (vec![], vec![]);
        for p in st.iter().filter(|s| s.status() != Status::CURRENT && !s.status().contains(Status::IGNORED)).filter_map(|s| s.path().ok().map(String::from)).filter(|p| !self.is_note(p)) {
            match self.to_project(&p) {
                Some(rel) => inside.push(rel),
                None => outside.push(p),
            }
        }
        inside.sort();
        outside.sort();
        Ok((inside, outside))
    }

    pub fn log(&self, limit: usize) -> Result<Vec<CommitInfo>> {
        if self.head()?.is_none() {
            return Ok(vec![]);
        }
        let mut w = self.repo.revwalk()?;
        w.set_sorting(Sort::TOPOLOGICAL | Sort::TIME)?;
        w.push_head()?;
        let mut out = vec![];
        for oid in w.take(limit) {
            // A shallow clone ends early. Show what exists.
            let Ok(oid) = oid else { break };
            let Ok(c) = self.repo.find_commit(oid) else { break };
            out.push(info(&c));
        }
        Ok(out)
    }

    /// Commits reachable from HEAD but not from `start`.
    pub fn since(&self, start: &str) -> Result<std::collections::HashSet<Oid>> {
        let mut w = self.repo.revwalk()?;
        if self.head()?.is_none() {
            return Ok(Default::default());
        }
        w.push_head()?;
        if let Ok(o) = Oid::from_str(start) {
            // After a history rewrite the start may be gone.
            let _ = w.hide(o);
        }
        Ok(w.take(5000).filter_map(|x| x.ok()).collect())
    }

    /// Repository paths changed by a commit, compared with its first parent.
    pub fn touched(&self, oid: Oid) -> Result<Vec<String>> {
        let c = self.repo.find_commit(oid)?;
        let new = c.tree()?;
        let old = match c.parent(0) {
            Ok(p) => Some(p.tree()?),
            Err(_) => None,
        };
        let d = self.repo.diff_tree_to_tree(old.as_ref(), Some(&new), None)?;
        let mut v = vec![];
        for x in d.deltas() {
            for f in [x.new_file(), x.old_file()] {
                if let Some(p) = f.path() {
                    let p = p.to_string_lossy().replace('\\', "/");
                    if !v.contains(&p) {
                        v.push(p);
                    }
                }
            }
        }
        Ok(v)
    }

    /// Lines a commit added, per file, for the secret scan.
    pub fn added_text(&self, oid: Oid) -> Result<HashMap<String, String>> {
        let c = self.repo.find_commit(oid)?;
        let new = c.tree()?;
        let old = c.parent(0).ok().map(|p| p.tree()).transpose()?;
        let mut o = git2::DiffOptions::new();
        o.context_lines(0).max_size(2_000_000);
        let d = self.repo.diff_tree_to_tree(old.as_ref(), Some(&new), Some(&mut o))?;
        let mut m: HashMap<String, String> = HashMap::new();
        d.print(git2::DiffFormat::Patch, |delta, _, line| {
            if line.origin() == '+' {
                if let Some(p) = delta.new_file().path() {
                    let e = m.entry(p.to_string_lossy().replace('\\', "/")).or_default();
                    if e.len() < 2_000_000 {
                        e.push_str(&String::from_utf8_lossy(line.content()));
                    }
                }
            }
            true
        })?;
        Ok(m)
    }

    pub fn index_entry(path: &str, id: Oid, mode: u32) -> IndexEntry {
        let t = IndexTime::new(0, 0);
        IndexEntry { ctime: t, mtime: t, dev: 0, ino: 0, mode, uid: 0, gid: 0, file_size: 0, id, flags: 0, flags_extended: 0, path: path.as_bytes().to_vec() }
    }

    /// Commits exactly these project files and nothing else. Whatever an agent
    /// has staged stays staged and stays out of the commit.
    pub fn commit_only(&self, paths: &[String], message: &str) -> Result<Option<Oid>> {
        if self.busy().is_some() {
            return Ok(None);
        }
        let mut paths = paths.to_vec();
        paths.sort();
        paths.dedup();
        for attempt in 0..4 {
            let head = self.head()?;
            let mut ix = git2::Index::new()?;
            if let Some(h) = &head {
                ix.read_tree(&h.tree()?)?;
            }
            let mut real = self.repo.index()?;
            real.read(true)?;
            for p in &paths {
                let rp = format!("{}{}", self.prefix, p);
                let full = self.root.join(p);
                let rpp = Path::new(&rp);
                if full.is_file() {
                    if self.repo.is_path_ignored(rpp).unwrap_or(false) && ix.get_path(rpp, 0).is_none() {
                        continue;
                    }
                    let id = self.repo.blob_path(&self.repo.workdir().unwrap_or(&self.root).join(&rp))?;
                    let mode = ix.get_path(rpp, 0).map(|e| e.mode).unwrap_or(0o100644);
                    let e = Self::index_entry(&rp, id, mode);
                    ix.add(&e)?;
                    real.add(&e)?;
                } else {
                    let _ = ix.remove_path(rpp);
                    let _ = real.remove_path(rpp);
                }
            }
            let tree = self.repo.find_tree(ix.write_tree_to(&self.repo)?)?;
            if let Some(h) = &head {
                if h.tree_id() == tree.id() {
                    return Ok(None);
                }
            }
            let s = self.signature()?;
            let parents: Vec<&Commit> = head.iter().collect();
            // Fails when an agent committed in between. Then we simply start over.
            match self.repo.commit(Some("HEAD"), &s, &s, message, &tree, &parents) {
                Ok(o) => {
                    real.write()?;
                    return Ok(Some(o));
                }
                Err(e) if attempt == 3 => return Err(e.into()),
                Err(_) => std::thread::sleep(std::time::Duration::from_millis(40)),
            }
        }
        Ok(None)
    }

    /// Saves `niobium/` as it is now on a branch of its own, without touching
    /// what is checked out or staged. A private project keeps no such copy.
    pub fn keep_notes(&self) -> Result<()> {
        const BRANCH: &str = "refs/heads/niobium-memory";
        if self.busy().is_some() || self.notes_ignored() {
            return Ok(());
        }
        let mut ix = git2::Index::new()?;
        let mut folders = vec![self.root.join("niobium")];
        while let Some(folder) = folders.pop() {
            for entry in std::fs::read_dir(folder)?.flatten() {
                let kind = entry.file_type()?;
                if kind.is_dir() {
                    folders.push(entry.path());
                } else if kind.is_file() {
                    let path = entry.path().strip_prefix(&self.root).map(|p| p.to_string_lossy().replace('\\', "/")).unwrap_or_default();
                    let id = self.repo.blob(&std::fs::read(entry.path())?)?;
                    ix.add(&Self::index_entry(&format!("{}{path}", self.prefix), id, 0o100644))?;
                }
            }
        }
        let tree = self.repo.find_tree(ix.write_tree_to(&self.repo)?)?;
        let tip = self.repo.find_reference(BRANCH).ok().and_then(|r| r.peel_to_commit().ok());
        if tip.as_ref().is_some_and(|t| t.tree_id() == tree.id()) {
            return Ok(());
        }
        let who = self.signature()?;
        self.repo.commit(Some(BRANCH), &who, &who, "Notes as the person left them\n\nNiobium-App: answers\n", &tree, &tip.iter().collect::<Vec<_>>())?;
        Ok(())
    }

    pub fn walk_files(&self, tree: &Tree, mut f: impl FnMut(String, Oid, i32)) -> Result<()> {
        tree.walk(git2::TreeWalkMode::PreOrder, |d, e| {
            if e.kind() != Some(ObjectType::Tree) {
                f(format!("{}{}", d, e.name().unwrap_or_default()), e.id(), e.filemode());
            }
            git2::TreeWalkResult::Ok
        })?;
        Ok(())
    }

    /// Files of the project in the latest snapshot, without `niobium/`.
    pub fn files(&self) -> Result<Vec<String>> {
        let Some(h) = self.head()? else { return Ok(vec![]) };
        let mut v = vec![];
        self.walk_files(&h.tree()?, |p, _, _| {
            if !self.is_note(&p) {
                if let Some(p) = self.to_project(&p) {
                    v.push(p);
                }
            }
        })?;
        Ok(v)
    }
}

pub fn info(c: &Commit) -> CommitInfo {
    let msg = String::from_utf8_lossy(c.message_bytes()).to_string();
    let undo = trailer(&msg, "Niobium-Undo").pop();
    let redo = trailer(&msg, "Niobium-Redo").pop();
    CommitInfo {
        oid: Some(c.id()),
        hash: c.id().to_string(),
        time: c.time().seconds(),
        title: msg.lines().next().unwrap_or("").trim().to_string(),
        author: String::from_utf8_lossy(c.author().name_bytes()).to_string(),
        ids: trailer(&msg, "Niobium-ID"),
        by_app: undo.is_some() || redo.is_some() || !trailer(&msg, "Niobium-App").is_empty(),
        undo,
        redo,
        parents: c.parent_count(),
    }
}
