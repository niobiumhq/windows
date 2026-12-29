//! What the human answers: checks and choices.
use super::*;

impl App {
    /// The human tested a change.
    pub fn verdict(&self, root: &Path, id: &str, works: bool, reason: &str, instead: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        if e.kind != Kind::Change {
            return Err(Error::new("kind", "Only a change can be checked."));
        }
        let mut tx = Tx::new();
        let mut d = Doc::parse(&text);
        d.set("status", if works { "works" } else { "failed" });
        d.set("checked", &now_stamp());
        tx.write(&e.path, Some(text), d.render());

        let all = self.entries(root)?;
        let mut linked_ids: Vec<String> = vec![];
        if !e.task.is_empty() {
            linked_ids.push(e.task.clone());
        }
        for tid in d.list("tasks") {
            if !tid.is_empty() && !linked_ids.contains(&tid) {
                linked_ids.push(tid);
            }
        }
        let linked: Vec<&Entry> = linked_ids.iter().filter_map(|id| all.iter().find(|t| t.kind == Kind::Task && t.id == *id)).collect();
        let mut verdicts = vec![];
        let mut attempt = None;
        let reason = if reason.trim().is_empty() { "It didn't work when tested. No details were given." } else { reason.trim() };

        if works {
            let rec = self.record(root);
            for t in &linked {
                if !all.iter().any(|c| c.id != e.id && waits_for_check(c, &rec) && tasks_of(c).contains(&t.id)) {
                    let tt = fsx::read_text(&fsx::safe_join(root, &t.path)?)?;
                    let mut td = Doc::parse(&tt);
                    td.set("status", "done");
                    td.set("completed", &now_stamp());
                    tx.write(&t.path, Some(tt), td.render());
                    verdicts.push((t.id.clone(), Some(Verdict { status: "done".into(), at: now_stamp(), ..Default::default() })));
                }
            }
        } else {
            let aid = free_id(root, Kind::Attempt, &e.title);
            let mut a = Doc::parse("");
            a.set("niobium", "1");
            a.set("id", &aid);
            a.set("title", &e.title);
            a.set("change", &e.id);
            if !e.task.is_empty() {
                a.set("task", &e.task);
            }
            if !e.agent.is_empty() {
                a.set("agent", &e.agent);
            }
            a.set("found_by", "human");
            a.append_section("What was tried", e.section(&["what changed"]).unwrap_or(&e.title));
            a.append_section("Why it failed", reason);
            if !instead.trim().is_empty() {
                a.append_section("Try instead", instead);
            }
            tx.write(&format!("niobium/attempts/{aid}.md"), None, a.render());

            let first = all.iter().filter(|t| t.kind == Kind::Task && t.status == "todo").map(|t| t.order).min().unwrap_or(10).min(1_000_000);
            let mut note = format!("{reason}\n\nTested by the human on {}.", &now_stamp()[..10]);
            if !instead.trim().is_empty() {
                note.push_str(&format!("\n\nTry instead: {}", instead.trim()));
            }
            note.push_str(&format!("\n\nSee `niobium/attempts/{aid}.md`."));
            for t in &linked {
                let tt = fsx::read_text(&fsx::safe_join(root, &t.path)?)?;
                let mut d = Doc::parse(&tt);
                d.set("status", "todo");
                d.set("order", &(first - 1).to_string());
                d.append_section("What went wrong", &note);
                tx.write(&t.path, Some(tt), d.render());
                verdicts.push((t.id.clone(), None));
            }
            if linked.is_empty() {
                let tid = free_id(root, Kind::Task, &format!("fix {}", e.title));
                let mut d = Doc::parse("");
                d.set("niobium", "1");
                d.set("id", &tid);
                d.set("title", &format!("Fix: {}", e.title));
                d.set("size", if e.size.is_empty() { "S" } else { &e.size });
                d.set("type", if e.kind_of_work.is_empty() { "logic" } else { &e.kind_of_work });
                d.set("status", "todo");
                d.set("order", &(first - 1).to_string());
                d.append_section("What went wrong", &note);
                tx.write(&format!("niobium/roadmap/{tid}.md"), None, d.render());
            }
            attempt = Some(aid);
        }
        verdicts.push((e.id.clone(), Some(Verdict { status: if works { "works" } else { "failed" }.into(), at: now_stamp(), head: self.head_hash(root), attempt: attempt.clone() })));
        self.finish(root, tx, verdicts, attempt.or(Some(e.id)))
    }

    /// Back to "needs check", for example after later work touched it.
    pub fn recheck(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        let mut tx = Tx::new();
        let mut d = Doc::parse(&text);
        d.set("status", "needs-check");
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, vec![(e.id.clone(), None)], Some(e.id))
    }

    /// "It still works" for something that later work touched.
    pub fn still_works(&self, root: &Path, id: &str) -> Result<()> {
        let head = self.head_hash(root);
        self.change_record(root, |r| {
            if let Some(v) = r.verdicts.get_mut(id) {
                v.head = head;
                v.at = now_stamp();
            }
        })
    }

    pub fn decide(&self, root: &Path, id: &str, choice: &str, why: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let choice = one_line(choice);
        if choice.is_empty() {
            return Err(Error::new("empty", "Choose an option or write your own answer."));
        }
        let (e, text) = self.need(root, id)?;
        let mut d = Doc::parse(&text);
        d.set("status", "decided");
        d.set("choice", &choice);
        d.set("decided_by", "human");
        d.set("decided", &now_stamp()[..10]);
        if !why.trim().is_empty() {
            d.append_section("Why this one", why);
        }
        let mut tx = Tx::new();
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, vec![], Some(e.id))
    }

    pub fn reopen_decision(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        let mut d = Doc::parse(&text);
        d.set("status", "open");
        let mut tx = Tx::new();
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, vec![], Some(e.id))
    }
}
