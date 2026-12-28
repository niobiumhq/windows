//! Taking things out, and bringing them back.
use super::*;

impl App {
    /// Removes one entry. A backup is kept on this computer.
    pub fn delete_entry(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        installer::backup(&self.data, root, std::slice::from_ref(&e.path))?;
        let removed = Removed { key: fsx::random_hex(8), path: e.path.clone(), title: e.title.clone(), at: now_stamp(), text: text.clone() };
        fsx::write_atomic(&self.trash(root).join(format!("{}.json", removed.key)), serde_json::to_string(&removed).unwrap_or_default().as_bytes())?;
        let mut tx = Tx::new();
        tx.delete(&e.path, text);
        self.finish(root, tx, vec![], None)
    }

    pub(super) fn trash(&self, root: &Path) -> PathBuf {
        self.data.join("removed").join(crate::trust::key(root))
    }

    /// What the person took out of the notes and can still bring back. Newest first.
    pub fn removed(&self, root: &Path) -> Vec<Removed> {
        let files = std::fs::read_dir(self.trash(root)).into_iter().flatten().flatten();
        let mut out: Vec<Removed> = files.filter_map(|f| serde_json::from_str(&std::fs::read_to_string(f.path()).ok()?).ok()).filter(|r: &Removed| !root.join(&r.path).exists()).collect();
        out.sort_by(|a, b| b.at.cmp(&a.at));
        out
    }

    pub fn restore_removed(&self, root: &Path, key: &str) -> Result<()> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let r = self.removed(root).into_iter().find(|r| r.key == key).ok_or_else(|| Error::new("gone", "That is already back."))?;
        let p = fsx::safe_join(root, &r.path)?;
        if !r.path.starts_with("niobium/") {
            return Err(Error::new("unsafe-path", "Only notes can be brought back."));
        }
        fsx::write_atomic(&p, r.text.as_bytes())
    }

    /// Removes human-confirmed done tasks older than `days` days.
    pub fn prune_done(&self, root: &Path, days: i64) -> Result<usize> {
        if days <= 0 {
            return Ok(0);
        }
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let cutoff = chrono::Local::now().date_naive() - chrono::Duration::days(days);
        let rec = self.record(root);
        let all = self.entries(root)?;
        let mut paths = vec![];
        let mut tx = Tx::new();
        for e in &all {
            if e.kind != Kind::Task || e.status != "done" {
                continue;
            }
            // Only what the human confirmed, and only when nothing for it still waits.
            // ("from: human" says who asked for the task, not who checked it.)
            let confirmed = rec.verdicts.get(&e.id).is_some_and(|v| v.status == "done");
            if !confirmed || all.iter().any(|c| waits_for_check(c, &rec) && tasks_of(c).contains(&e.id)) {
                continue;
            }
            let stamp = e.fields.get("completed").or_else(|| rec.verdicts.get(&e.id).map(|v| &v.at)).map(String::as_str).unwrap_or(&e.created);
            let Some(day) = stamp.get(..10).and_then(|s| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").ok()) else {
                continue;
            };
            if day <= cutoff {
                if let Ok(text) = fsx::read_text(&fsx::safe_join(root, &e.path)?) {
                    paths.push(e.path.clone());
                    tx.delete(&e.path, text);
                }
            }
        }
        if paths.is_empty() {
            return Ok(0);
        }
        let n = paths.len();
        installer::backup(&self.data, root, &paths)?;
        self.finish(root, tx, vec![], None)?;
        Ok(n)
    }

    // ---------------------------------------------------------------- leaving

    pub fn delete_data(&self, root: &Path, confirm: &str) -> Result<String> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let name = self.state(root).project;
        if confirm.trim() != name.trim() {
            return Err(Error::new("confirm", format!("Type “{name}” to confirm.")));
        }
        let dir = fsx::safe_join(root, "niobium")?;
        if dir.is_symlink() {
            return Err(Error::new("unsafe-path", "The niobium folder is a link, so I won't delete it."));
        }
        if !dir.is_dir() {
            return Err(Error::new("gone", "There are no Niobium notes left to delete."));
        }
        let mut files = vec![];
        let mut stack = vec![dir.clone()];
        while let Some(d) = stack.pop() {
            for f in std::fs::read_dir(&d)?.flatten() {
                let t = f.file_type()?;
                if t.is_dir() {
                    stack.push(f.path());
                } else {
                    files.push(fsx::rel(root, &f.path()));
                }
            }
        }
        let b = installer::backup(&self.data, root, &files)?;
        for f in &files {
            let to = b.as_ref().map(|b| b.join(f));
            if !to.is_some_and(|t| t.is_file()) && root.join(f).is_file() {
                return Err(Error::new("backup", "The backup didn't finish, so nothing was deleted."));
            }
        }
        let mut commit_files = files.clone();
        if let Ok(Some(g)) = Git::open(root) {
            if let Ok(Some(h)) = g.head() {
                if let Ok(tree) = h.tree() {
                    let _ = g.walk_files(&tree, |p, _, _| {
                        if g.is_note(&p) {
                            if let Some(rel) = g.to_project(&p) {
                                commit_files.push(rel);
                            }
                        }
                    });
                }
            }
        }
        std::fs::remove_dir_all(&dir)?;
        installer::set_private(root, false)?;
        trust::forget(&self.data, root);
        self.sessions.lock().unwrap_or_else(|e| e.into_inner()).remove(root);
        self.receipts.lock().unwrap_or_else(|e| e.into_inner()).retain(|_, t| t.root != root);
        Ok(b.map(|b| b.to_string_lossy().to_string()).unwrap_or_default())
    }
}
