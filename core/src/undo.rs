//! Undo that keeps the story.
//!
//! A plain `git revert` of an agent's commit also reverts its entry in
//! `niobium/` and trips over `STATE.md`, which every commit touches. This does
//! the same calculation in memory, puts `niobium/` back as it is today, and
//! only then touches the project, with one new commit.
use crate::error::{Error, Result};
use crate::fsx;
use crate::git::{CommitInfo, Git};
use git2::{build::CheckoutBuilder, Oid};
use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct FileEffect {
    pub path: String,
    /// `back` (older version returns), `gone` (file disappears) or `returns` (deleted file is back).
    pub effect: &'static str,
}

#[derive(Debug, Clone, Serialize)]
pub struct Plan {
    pub possible: bool,
    pub already_undone: bool,
    pub files: Vec<FileEffect>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub blocked: Option<Error>,
    pub commits: usize,
}

struct Computed {
    tree: Oid,
    files: Vec<FileEffect>,
}

/// Finds which commits an undo or a "bring it back" has to turn around.
/// `log` is newest first.
fn targets(log: &[CommitInfo], id: &str, redo: bool) -> (Vec<Oid>, bool) {
    let mut out = vec![];
    for c in log {
        let is_undo = c.undo.as_deref() == Some(id);
        if is_undo {
            return if redo && out.is_empty() { (vec![c.oid.unwrap()], true) } else { (out, true) };
        }
        if c.redo.as_deref() == Some(id) {
            out.push(c.oid.unwrap());
            return (out, false);
        }
        if c.ids.iter().any(|i| i == id) {
            out.push(c.oid.unwrap());
        }
    }
    (out, false)
}

fn compute(git: &Git, commits: &[Oid]) -> Result<Computed> {
    let head = git.head()?.ok_or_else(|| Error::new("no-history", "This project has no saved history yet, so there is nothing to undo."))?;
    let head_tree = head.tree()?;
    let sig = git.signature()?;
    let mut cur = head.clone();
    for oid in commits {
        let c = git.repo.find_commit(*oid)?;
        if c.parent_count() > 1 {
            return Err(Error::new("merge", "This change joined two versions of the project. Undoing that automatically isn't safe. Ask your agent to do it."));
        }
        if c.parent_count() == 0 {
            return Err(Error::new("first", "This is the very first snapshot of the project. Undoing it would remove everything."));
        }
        let mut ix = git.repo.revert_commit(&c, &cur, 0, None)?;
        let mut clash = vec![];
        for x in ix.conflicts()? {
            let x = x?;
            if let Some(e) = x.our.or(x.their).or(x.ancestor) {
                let p = String::from_utf8_lossy(&e.path).to_string();
                if !git.is_note(&p) {
                    clash.push(git.to_project(&p).unwrap_or(p));
                }
            }
        }
        clash.sort();
        clash.dedup();
        if !clash.is_empty() {
            return Err(Error::new(
                "overlap",
                "Newer work was built on top of this change, so it can't be removed cleanly. Nothing was touched.",
            )
            .with(clash));
        }
        // `niobium/` stays exactly as it is today.
        let notes = git.notes();
        let mine: Vec<Vec<u8>> = ix.iter().filter(|e| e.path.starts_with(notes.as_bytes())).map(|e| e.path.clone()).collect();
        for p in mine {
            let p = String::from_utf8_lossy(&p).to_string();
            ix.remove_path(std::path::Path::new(&p)).ok();
            ix.conflict_remove(std::path::Path::new(&p)).ok();
        }
        let mut keep = vec![];
        git.walk_files(&head_tree, |p, id, mode| {
            if p.starts_with(&notes) {
                keep.push(Git::index_entry(&p, id, mode as u32));
            }
        })?;
        for e in &keep {
            ix.add(e)?;
        }
        let tree = git.repo.find_tree(ix.write_tree_to(&git.repo)?)?;
        // A loose object that nothing points to. Git cleans it up by itself.
        let step = git.repo.commit(None, &sig, &sig, "step", &tree, &[&cur])?;
        cur = git.repo.find_commit(step)?;
    }
    let tree = cur.tree()?;
    let diff = git.repo.diff_tree_to_tree(Some(&head_tree), Some(&tree), None)?;
    let mut files = vec![];
    for d in diff.deltas() {
        let p = d.new_file().path().or(d.old_file().path()).map(|p| p.to_string_lossy().replace('\\', "/")).unwrap_or_default();
        if d.new_file().mode() == git2::FileMode::Commit || d.old_file().mode() == git2::FileMode::Commit {
            return Err(Error::new("submodule", "This change touches another project linked inside this one. Ask your agent to undo it.").with(vec![p]));
        }
        let lfs = git.repo.get_attr(std::path::Path::new(&p), "filter", git2::AttrCheckFlags::default()).ok().flatten().is_some_and(|v| v == "lfs");
        if lfs {
            return Err(Error::new("lfs", "This change touches a large file that is stored outside the project. Ask your agent to undo it.").with(vec![p]));
        }
        files.push(FileEffect {
            path: git.to_project(&p).unwrap_or(p),
            effect: match d.status() {
                git2::Delta::Added => "returns",
                git2::Delta::Deleted => "gone",
                _ => "back",
            },
        });
    }
    Ok(Computed { tree: tree.id(), files })
}

fn check_ready(git: &Git) -> Result<()> {
    if let Some(b) = git.busy() {
        return Err(Error::new("busy", b));
    }
    let unsaved = git.unsaved(false)?;
    if !unsaved.is_empty() {
        return Err(Error::new("unsaved", "There is work that isn't saved in the project's history yet. Undo could mix with it, so nothing was touched.").with(unsaved));
    }
    Ok(())
}

pub fn plan(git: &Git, log: &[CommitInfo], id: &str, redo: bool) -> Plan {
    let (commits, undone) = targets(log, id, redo);
    let mut p = Plan { possible: false, already_undone: undone, files: vec![], blocked: None, commits: commits.len() };
    if commits.is_empty() || (undone && !redo) || (!undone && redo) {
        p.blocked = Some(if undone {
            Error::new("already", "This change is already undone.")
        } else if redo {
            Error::new("not-undone", "This change isn't undone, so there is nothing to bring back.")
        } else {
            Error::new("no-commit", "This change was never saved to the project's history, so there is nothing to go back to.")
        });
        return p;
    }
    match compute(git, &commits) {
        Ok(c) if c.files.is_empty() => {
            p.blocked = Some(Error::new("no-effect", "Later work already replaced this change, so undoing it would do nothing."))
        }
        Ok(c) => {
            p.files = c.files;
            match check_ready(git) {
                Ok(()) => p.possible = true,
                Err(e) => p.blocked = Some(e),
            }
        }
        Err(e) => p.blocked = Some(e),
    }
    p
}

/// Turns the change around. `notes` are Niobium files (project path, new text)
/// that belong in the same commit.
pub fn run(git: &Git, log: &[CommitInfo], id: &str, title: &str, redo: bool, notes: &[(String, String)]) -> Result<Oid> {
    let p = plan(git, log, id, redo);
    if let Some(b) = p.blocked {
        return Err(b);
    }
    let (commits, _) = targets(log, id, redo);
    let c = compute(git, &commits)?;
    let head = git.head()?.unwrap();

    let code = git.repo.find_tree(c.tree)?;
    let mut full = git2::Index::new()?;
    full.read_tree(&code)?;
    let mut added = vec![];
    for (path, text) in notes {
        let rp = format!("{}{}", git.prefix, path);
        // Private notes are not in history and must not sneak into it.
        let Some(old) = full.get_path(std::path::Path::new(&rp), 0) else { continue };
        // Git on Windows shows files with CRLF and stores them with LF. Keep to
        // what is stored, or the whole file would look changed.
        let stored_crlf = git.repo.find_blob(old.id).is_ok_and(|b| b.content().windows(2).any(|w| w == b"\r\n"));
        let stored = if stored_crlf { text.clone() } else { text.replace("\r\n", "\n") };
        let e = Git::index_entry(&rp, git.repo.blob(stored.as_bytes())?, 0o100644);
        full.add(&e)?;
        added.push(e);
    }
    let tree = git.repo.find_tree(full.write_tree_to(&git.repo)?)?;

    // Safe mode refuses before changing anything if a file would be lost.
    let mut co = CheckoutBuilder::new();
    co.safe();
    git.repo.checkout_tree(code.as_object(), Some(&mut co)).map_err(|_| {
        Error::new("unsaved", "A file that isn't saved in history is in the way. Nothing was touched.")
    })?;

    let sig = git.signature()?;
    let msg = if redo {
        format!("Bring back: {title}\n\nNiobium-Redo: {id}\n")
    } else {
        format!("Undo: {title}\n\nNiobium-Undo: {id}\n")
    };
    let oid = match git.repo.commit(Some("HEAD"), &sig, &sig, &msg, &tree, &[&head]) {
        Ok(o) => o,
        Err(_) => {
            // An agent committed in this very moment. Put the files back.
            let now = git.head()?.unwrap();
            git.repo.checkout_tree(now.as_object(), Some(CheckoutBuilder::new().safe()))?;
            return Err(Error::new("busy", "An agent saved its work at the same moment. Nothing was changed. Please try again."));
        }
    };
    let mut real = git.repo.index()?;
    real.read(true)?;
    for e in &added {
        real.add(e)?;
    }
    real.write()?;
    for (path, text) in notes {
        fsx::write_atomic(&git.root.join(path), text.as_bytes())?;
    }
    Ok(oid)
}
