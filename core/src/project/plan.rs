//! Thoughts and tasks.
use super::*;

impl App {
    /// The language agents write their entries in, kept in the project so any
    /// agent can read it. An existing file changes only when the person chose a
    /// language themselves, so two computers never keep flipping it.
    pub fn set_language(&self, root: &Path, name: &str, chosen: bool) -> Result<bool> {
        if !["English", "Polski", "Deutsch", "Español"].contains(&name) {
            return Err(Error::new("bad-request", "I don't know that request."));
        }
        if !root.join("niobium/STATE.md").is_file() || !self.snapshot(root)?.approved {
            return Ok(false);
        }
        let p = fsx::safe_join(root, "niobium/LANGUAGE.md")?;
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let old = std::fs::read_to_string(&p).ok();
        let text = format!("{name}\n");
        let keep = match &old {
            Some(o) => !chosen || o.trim() == name,
            None => !chosen && name == "English",
        };
        if keep {
            return Ok(false);
        }
        fsx::write_atomic(&p, text.as_bytes())?;
        Ok(true)
    }

    pub fn add_note(&self, root: &Path, text: &str, about: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        if text.trim().is_empty() {
            return Err(Error::new("empty", "Write a thought first."));
        }
        let title = title_from(text);
        let id = free_id(root, Kind::Note, &title);
        let mut d = Doc::parse("");
        d.set("niobium", "1");
        d.set("id", &id);
        d.set("title", &title);
        d.set("from", "human");
        d.set("status", "new");
        if !about.is_empty() {
            d.set("about", about);
        }
        // A typed "---" or "## " stays plain text inside the body.
        d.body = format!("{}\n", text.trim());
        let mut tx = Tx::new();
        tx.write(&format!("niobium/inbox/{id}.md"), None, d.render());
        self.finish(root, tx, vec![], Some(id))
    }

    pub fn add_task(&self, root: &Path, title: &str, detail: &str, size: &str, kind: &str, first: bool) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let title = one_line(title);
        if title.is_empty() {
            return Err(Error::new("empty", "Give the task a short name first."));
        }
        let orders: Vec<i64> = self.entries(root)?.iter().filter(|t| t.kind == Kind::Task && t.order < 1_000_000).map(|t| t.order).collect();
        let order = if first { orders.iter().min().unwrap_or(&11) - 1 } else { orders.iter().max().unwrap_or(&0) + 10 };
        let id = free_id(root, Kind::Task, &title);
        let mut d = Doc::parse("");
        d.set("niobium", "1");
        d.set("id", &id);
        d.set("title", &title);
        d.set("size", if ["S", "M", "L"].contains(&size) { size } else { "M" });
        d.set("type", if kind.is_empty() { "logic" } else { kind });
        d.set("status", "todo");
        d.set("order", &order.to_string());
        d.set("from", "human");
        if !detail.trim().is_empty() {
            d.append_section("Done when", detail);
        }
        let mut tx = Tx::new();
        tx.write(&format!("niobium/roadmap/{id}.md"), None, d.render());
        self.finish(root, tx, vec![], Some(id))
    }

    pub fn edit_task(&self, root: &Path, id: &str, title: Option<&str>, size: Option<&str>, kind: Option<&str>, status: Option<&str>) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        if e.kind != Kind::Task {
            return Err(Error::new("kind", "That isn't a task."));
        }
        let mut d = Doc::parse(&text);
        let mut verdicts = vec![];
        if let Some(t) = title.map(one_line).filter(|t| !t.is_empty()) {
            d.set("title", &t);
        }
        if let Some(s) = size.filter(|s| ["S", "M", "L"].contains(s)) {
            d.set("size", s);
        }
        if let Some(k) = kind {
            d.set("type", k);
        }
        if let Some(s) = status.filter(|s| ["todo", "doing", "needs-check", "done"].contains(s)) {
            d.set("status", s);
            if s == "done" {
                d.set("completed", &now_stamp());
            }
            let v = (s == "done").then(|| Verdict { status: "done".into(), at: now_stamp(), ..Default::default() });
            verdicts.push((e.id.clone(), v));
        }
        let mut tx = Tx::new();
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, verdicts, Some(e.id))
    }

    pub fn reorder(&self, root: &Path, ids: &[String]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let mut tx = Tx::new();
        for (i, id) in ids.iter().enumerate() {
            let (e, text) = self.need(root, id)?;
            let order = (i as i64 + 1) * 10;
            if e.kind == Kind::Task && e.order != order {
                let mut d = Doc::parse(&text);
                d.set("order", &order.to_string());
                tx.write(&e.path, Some(text), d.render());
            }
        }
        self.finish(root, tx, vec![], None)
    }
}
