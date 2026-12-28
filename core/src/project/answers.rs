//! What the person answered must not disappear because of something an agent did
//! with Git. The app remembers each answer outside the project and puts it back,
//! and keeps a copy of the notes on a branch of their own.
use super::*;
use crate::trust::Answer;

/// Line endings change on the way through Git, so they don't count.
fn plain(text: &Option<String>) -> Option<String> {
    text.as_ref().map(|t| t.replace("\r\n", "\n"))
}

/// Notes what an action wrote, so it can be put back.
pub(super) fn remember(rec: &mut Record, edits: &[Edit]) {
    for (path, before, after) in edits {
        if !path.starts_with("niobium/") {
            continue;
        }
        let Some(after) = after else {
            rec.answers.remove(path);
            continue;
        };
        let mut was = rec.answers.remove(path).map(|a| [a.was, vec![Some(a.now)]].concat()).unwrap_or_default();
        was.push(before.clone());
        // Only the last few earlier forms are needed to recognise an older copy.
        was.drain(..was.len().saturating_sub(4));
        rec.answers.insert(path.clone(), Answer { was, now: after.clone() });
    }
}

impl App {
    /// Puts back answers whose file has returned to how it was before them.
    /// A file that says something else was changed on purpose and is left alone.
    pub(super) fn put_back(&self, root: &Path) -> usize {
        // An action in progress is writing these very files.
        let Ok(_g) = self.acting.try_lock() else { return 0 };
        let mut rec = self.record(root);
        let mut restored = 0;
        let mut changed_on_purpose = vec![];
        for (path, answer) in &rec.answers {
            let Ok(file) = fsx::safe_join(root, path) else { continue };
            let disk = match std::fs::read_to_string(&file) {
                Ok(t) => Some(t),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
                Err(_) => continue,
            };
            let seen = plain(&disk);
            if seen == plain(&Some(answer.now.clone())) {
                continue;
            }
            if !answer.was.iter().any(|w| plain(w) == seen) {
                changed_on_purpose.push(path.clone());
                continue;
            }
            let written = match &disk {
                Some(old) => fsx::replace_if_same(&file, old.as_bytes(), answer.now.as_bytes()),
                None => fsx::write_atomic(&file, answer.now.as_bytes()),
            };
            restored += usize::from(written.is_ok());
        }
        if !changed_on_purpose.is_empty() {
            rec.answers.retain(|p, _| !changed_on_purpose.contains(p));
            let _ = self.save_record(root, &rec);
        }
        if restored > 0 {
            keep_copy(root);
        }
        restored
    }
}

/// A copy of the notes on their own branch. A nicety: it never stops an action.
pub(super) fn keep_copy(root: &Path) {
    if let Ok(Some(git)) = Git::open(root) {
        let _ = git.keep_notes();
    }
}
