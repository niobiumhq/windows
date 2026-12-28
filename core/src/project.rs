//! Loading a project and everything the human can do to it.
use crate::doc::Doc;
use crate::entry::{free_id, now_stamp, Entry, Kind};
use crate::error::{Error, Result};
use crate::fsx;
use crate::git::{CommitInfo, Git, GitStatus};
use crate::installer;
use crate::secrets;
use crate::trust::{self, Record, Verdict};
use crate::undo;
use git2::Oid;
use serde::Serialize;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::SystemTime;

#[derive(Debug, Clone, Serialize)]
pub struct Rule {
    pub text: String,
    /// Files named in backticks. The app watches these.
    pub paths: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Guard {
    pub path: String,
    /// `rules` or `instructions`.
    pub what: &'static str,
    pub before: String,
    pub after: String,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct State {
    pub project: String,
    pub about: String,
    pub updated: String,
    pub agent: String,
    pub next: String,
    pub sections: Vec<crate::entry::Section>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Snapshot {
    pub root: String,
    pub name: String,
    pub revision: String,
    pub tracked: bool,
    pub approved: bool,
    pub state: State,
    pub rules: Vec<Rule>,
    pub guards: Vec<Guard>,
    pub entries: Vec<Entry>,
    pub git: GitStatus,
    /// How many commits carry each entry's ID.
    pub commits: HashMap<String, usize>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Review {
    pub rules: String,
    pub instructions: Vec<(String, String)>,
    pub entries: usize,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct Audit {
    pub missing: Vec<Missing>,
    pub crossings: Vec<Crossing>,
    pub leaks: Vec<Leak>,
    pub stale: Vec<Stale>,
}
#[derive(Debug, Clone, Serialize)]
pub struct Missing {
    pub hash: String,
    pub title: String,
    pub time: i64,
    pub author: String,
    pub files: Vec<String>,
}
#[derive(Debug, Clone, Serialize)]
pub struct Crossing {
    pub key: String,
    pub rule: String,
    pub title: String,
    pub hash: String,
    pub time: i64,
    pub id: Option<String>,
    pub files: Vec<String>,
}
#[derive(Debug, Clone, Serialize)]
pub struct Leak {
    pub key: String,
    pub file: String,
    pub label: String,
    pub masked: String,
    pub title: String,
}
#[derive(Debug, Clone, Serialize)]
pub struct Stale {
    pub id: String,
    pub by: Vec<String>,
    pub files: Vec<String>,
}

/// Returned by every action, so the UI can offer to take it back.
#[derive(Debug, Clone, Serialize)]
pub struct Receipt {
    pub token: String,
    /// False when the change is on disk but not in the project's history.
    pub in_history: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
}

type Edit = (String, Option<String>, Option<String>);
struct Taken {
    root: PathBuf,
    edits: Vec<Edit>,
    verdicts: Vec<(String, Option<Verdict>)>,
}

#[derive(Default)]
struct Session {
    entries: HashMap<String, (SystemTime, u64, Entry)>,
    log: Option<(String, Vec<CommitInfo>)>,
    touched: HashMap<Oid, Vec<String>>,
    leaks: HashMap<Oid, Vec<Leak>>,
}

pub struct App {
    pub data: PathBuf,
    sessions: Mutex<HashMap<PathBuf, Session>>,
    receipts: Mutex<HashMap<String, Taken>>,
    /// One action at a time keeps two quick clicks from racing.
    acting: Mutex<()>,
}

struct Tx {
    edits: Vec<Edit>,
}

impl Tx {
    fn new() -> Tx {
        Tx { edits: vec![] }
    }
    fn write(&mut self, path: &str, before: Option<String>, after: String) {
        // Two edits to one file in the same action become one.
        if let Some(e) = self.edits.iter_mut().find(|e| e.0 == path) {
            e.2 = Some(after);
        } else {
            self.edits.push((path.into(), before, Some(after)));
        }
    }
    fn delete(&mut self, path: &str, before: String) {
        self.edits.push((path.into(), Some(before), None));
    }
}

fn apply(root: &Path, edits: &[Edit]) -> Result<()> {
    let one = |path: &str, before: &Option<String>, after: &Option<String>| -> Result<()> {
        let p = fsx::safe_join(root, path)?;
        match (before, after) {
            (Some(b), Some(a)) => fsx::replace_if_same(&p, b.as_bytes(), a.as_bytes()),
            (None, Some(_)) if p.exists() => Err(Error::new("changed-meanwhile", "That file already exists. Please try again.")),
            (None, Some(a)) => fsx::write_atomic(&p, a.as_bytes()),
            (Some(b), None) => {
                if std::fs::read(&p)? != b.as_bytes() {
                    return Err(Error::new("changed-meanwhile", "An agent changed this at the same moment. Nothing was removed."));
                }
                Ok(std::fs::remove_file(&p)?)
            }
            (None, None) => Ok(()),
        }
    };
    for (i, (path, before, after)) in edits.iter().enumerate() {
        if let Err(e) = one(path, before, after) {
            for (p, b, a) in edits[..i].iter().rev() {
                let _ = one(p, a, b);
            }
            return Err(e);
        }
    }
    Ok(())
}

/// Each line, and whether it is part of a `<!-- comment -->`.
fn with_comments(text: &str) -> Vec<(&str, bool)> {
    let mut open = false;
    text.lines()
        .map(|l| {
            let t = l.trim();
            let hidden = open || t.starts_with("<!--");
            if hidden {
                open = !t.contains("-->");
            }
            (l, hidden)
        })
        .collect()
}

/// The rule a line holds, when it is a list item.
fn rule_of(line: &str) -> Option<Rule> {
    let t = line.trim();
    let r = t.strip_prefix("- ").or_else(|| t.strip_prefix("* "))?.trim();
    if r.is_empty() {
        return None;
    }
    let paths = r
        .split('`')
        .skip(1)
        .step_by(2)
        .map(|p| p.trim().replace('\\', "/").trim_start_matches("./").to_string())
        .filter(|p| !p.is_empty() && !p.contains(' ') && (p.contains('/') || p.contains('.')))
        .collect();
    Some(Rule { text: r.to_string(), paths })
}

/// The tasks a change belongs to.
fn tasks_of(c: &Entry) -> Vec<String> {
    let more = c.fields.get("tasks").map(String::as_str).unwrap_or("").split(',');
    std::iter::once(c.task.as_str()).chain(more).map(str::trim).filter(|t| !t.is_empty()).map(String::from).collect()
}

/// A change the human still has to try, also one an agent marked as working.
fn waits_for_check(c: &Entry, rec: &Record) -> bool {
    c.kind == Kind::Change && (c.status == "needs-check" || (c.status == "works" && rec.verdicts.get(&c.id).is_none_or(|v| v.status != "works")))
}

pub fn parse_rules(text: &str) -> Vec<Rule> {
    with_comments(text).into_iter().filter(|(_, hidden)| !hidden).filter_map(|(l, _)| rule_of(l)).collect()
}

/// `src/login/`, `src/login`, `package.json` and `*.sql` all do what they look like.
pub fn path_matches(pattern: &str, path: &str) -> bool {
    let (pat, path) = (pattern.to_lowercase(), path.to_lowercase());
    if let Some((a, b)) = pat.split_once('*') {
        let b = b.trim_start_matches('*');
        let hay = if pat.contains('/') { path.as_str() } else { path.rsplit('/').next().unwrap_or(&path) };
        return hay.len() >= a.len() + b.len() && hay.starts_with(a) && hay.ends_with(b);
    }
    let p = pat.trim_end_matches('/');
    path == p || path.starts_with(&format!("{p}/")) || (!p.contains('/') && !pat.ends_with('/') && path.rsplit('/').next() == Some(p))
}

fn one_line(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn title_from(text: &str) -> String {
    let l = one_line(text.lines().find(|l| !l.trim().is_empty()).unwrap_or(""));
    if l.chars().count() > 80 { format!("{}…", l.chars().take(78).collect::<String>().trim_end()) } else { l }
}

impl App {
    pub fn new(data: PathBuf) -> App {
        App { data, sessions: Default::default(), receipts: Default::default(), acting: Default::default() }
    }

    pub fn record(&self, root: &Path) -> Record {
        trust::load(&self.data, root)
    }
    fn save_record(&self, root: &Path, r: &Record) -> Result<()> {
        trust::save(&self.data, root, r)
    }

    /// Reads, changes and writes the approvals file while nothing else can.
    pub fn change_record<T>(&self, root: &Path, change: impl FnOnce(&mut Record) -> T) -> Result<T> {
        let _g = self.acting.lock().unwrap();
        let mut r = self.record(root);
        let out = change(&mut r);
        self.save_record(root, &r)?;
        Ok(out)
    }

    // ---------------------------------------------------------------- reading

    pub fn entries(&self, root: &Path) -> Result<Vec<Entry>> {
        let mut all = self.sessions.lock().unwrap();
        let s = all.entry(root.to_path_buf()).or_default();
        let mut seen: HashSet<String> = HashSet::new();
        let mut out: Vec<Entry> = vec![];
        for kind in Kind::ALL {
            let Ok(dir) = std::fs::read_dir(root.join("niobium").join(kind.folder())) else { continue };
            for f in dir.flatten() {
                let name = f.file_name().to_string_lossy().to_string();
                if !name.to_lowercase().ends_with(".md") || name.starts_with('.') || name.eq_ignore_ascii_case("readme.md") {
                    continue;
                }
                let Ok(m) = f.metadata() else { continue };
                if !m.is_file() {
                    continue;
                }
                let rel = format!("niobium/{}/{name}", kind.folder());
                let stamp = (m.modified().unwrap_or(SystemTime::UNIX_EPOCH), m.len());
                let cached = s.entries.get(&rel).filter(|c| (c.0, c.1) == stamp).map(|c| c.2.clone());
                let e = match cached {
                    Some(e) => e,
                    None => {
                        let mut problem = None;
                        let text = if m.len() > 1_000_000 {
                            problem = Some("This file is too large to be an entry.".to_string());
                            String::new()
                        } else {
                            match std::fs::read(f.path()) {
                                Ok(b) => String::from_utf8(b).unwrap_or_else(|e| {
                                    problem = Some("This file isn't saved as UTF-8 text, so some characters may look wrong.".into());
                                    String::from_utf8_lossy(e.as_bytes()).to_string()
                                }),
                                Err(_) => continue, // Being written right now. The next refresh gets it.
                            }
                        };
                        let mut e = Entry::parse(kind, &rel, &text, stamp.0);
                        if problem.is_some() {
                            e.problem = problem;
                        }
                        s.entries.insert(rel.clone(), (stamp.0, stamp.1, e.clone()));
                        e
                    }
                };
                seen.insert(rel);
                out.push(e);
            }
        }
        s.entries.retain(|k, _| seen.contains(k));
        out.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| b.id.cmp(&a.id)).then_with(|| a.path.cmp(&b.path)));
        // Two files claiming one ID: keep both visible, under different names.
        let mut ids = HashSet::new();
        for e in out.iter_mut() {
            if !ids.insert(e.id.clone()) {
                let stem = e.path.rsplit('/').next().unwrap().trim_end_matches(".md").to_string();
                e.id = if ids.contains(&stem) { format!("{stem}~{}", &fsx::hash(e.path.as_bytes())[..4]) } else { stem };
                ids.insert(e.id.clone());
                e.problem.get_or_insert("Another file uses the same ID.".into());
            }
        }
        Ok(out)
    }

    fn log(&self, root: &Path, git: &Git) -> Result<Vec<CommitInfo>> {
        let head = git.head()?.map(|h| h.id().to_string()).unwrap_or_default();
        let mut all = self.sessions.lock().unwrap();
        let s = all.entry(root.to_path_buf()).or_default();
        if let Some((h, l)) = &s.log {
            if *h == head {
                return Ok(l.clone());
            }
        }
        let l = git.log(5000)?;
        s.log = Some((head, l.clone()));
        Ok(l)
    }

    fn touched(&self, root: &Path, git: &Git, oid: Oid) -> Vec<String> {
        let mut all = self.sessions.lock().unwrap();
        let s = all.entry(root.to_path_buf()).or_default();
        s.touched.entry(oid).or_insert_with(|| git.touched(oid).unwrap_or_default()).clone()
    }

    fn state(&self, root: &Path) -> State {
        let text = std::fs::read(root.join("niobium/STATE.md")).map(|b| String::from_utf8_lossy(&b).to_string()).unwrap_or_default();
        let d = Doc::parse(&text);
        State {
            project: d.text("project").unwrap_or_else(|| root.file_name().unwrap_or_default().to_string_lossy().to_string()),
            about: d.text("about").unwrap_or_default(),
            updated: d.text("updated").unwrap_or_default(),
            agent: d.text("agent").unwrap_or_default(),
            next: d.text("next").unwrap_or_default(),
            sections: d.sections().into_iter().map(|(title, body)| crate::entry::Section { title, body }).collect(),
        }
    }

    fn rules_text(&self, root: &Path) -> String {
        std::fs::read(root.join("niobium/RULES.md")).map(|b| String::from_utf8_lossy(&b).to_string()).unwrap_or_default()
    }

    /// Current text of everything that steers agents.
    fn guard_texts(&self, root: &Path) -> BTreeMap<String, String> {
        let mut m = BTreeMap::new();
        m.insert("niobium/RULES.md".to_string(), self.rules_text(root));
        for p in installer::SKILL_PATHS {
            if let Ok(t) = std::fs::read_to_string(root.join(p)) {
                m.insert(p.to_string(), t);
            }
        }
        for p in installer::INSTRUCTION_FILES {
            if let Some(b) = std::fs::read_to_string(root.join(p)).ok().and_then(|t| installer::block_of(&t)) {
                m.insert(p.to_string(), b);
            }
        }
        m
    }

    /// Cheap fingerprint of everything the app shows. Polled while visible.
    pub fn revision(&self, root: &Path) -> String {
        let mut h = String::new();
        let mut stat = |p: PathBuf| {
            if let Ok(m) = std::fs::metadata(&p) {
                let t = m.modified().ok().and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok()).unwrap_or_default();
                h.push_str(&format!("{}:{}:{};", p.display(), m.len(), t.as_nanos()));
            }
        };
        for p in ["niobium/STATE.md", "niobium/RULES.md"].iter().chain(&installer::SKILL_PATHS).chain(&installer::INSTRUCTION_FILES) {
            stat(root.join(p));
        }
        if let Ok(Some(g)) = Git::open(root) {
            stat(g.repo.path().join("HEAD"));
            stat(g.repo.path().join("logs/HEAD"));
            stat(g.repo.path().join("index"));
        }
        for k in Kind::ALL {
            if let Ok(d) = std::fs::read_dir(root.join("niobium").join(k.folder())) {
                let mut v: Vec<String> = d
                    .flatten()
                    .filter_map(|f| {
                        let m = f.metadata().ok()?;
                        let t = m.modified().ok()?.duration_since(SystemTime::UNIX_EPOCH).ok()?;
                        Some(format!("{}:{}:{}", f.file_name().to_string_lossy(), m.len(), t.as_nanos()))
                    })
                    .collect();
                v.sort();
                h.push_str(&v.join(";"));
            }
        }
        fsx::hash(h.as_bytes())[..16].to_string()
    }

    pub fn snapshot(&self, root: &Path) -> Result<Snapshot> {
        if !root.is_dir() {
            return Err(Error::new("gone", "This project folder has moved or was deleted."));
        }
        let revision = self.revision(root);
        let tracked = root.join("niobium").is_dir();
        let rec = self.record(root);
        let git = Git::open(root)?;
        let status = match &git {
            Some(g) => g.status()?,
            None => GitStatus::default(),
        };
        let mut snap = Snapshot {
            root: root.to_string_lossy().into(),
            name: root.file_name().unwrap_or_default().to_string_lossy().into(),
            revision,
            tracked,
            approved: rec.approved,
            state: State::default(),
            rules: vec![],
            guards: vec![],
            entries: vec![],
            git: status,
            commits: HashMap::new(),
        };
        // Nothing from an unknown project is shown as fact before approval.
        if !tracked || !rec.approved {
            return Ok(snap);
        }
        snap.state = self.state(root);
        snap.name = snap.state.project.clone();
        let now = self.guard_texts(root);
        // Instructions that appeared after approval are shown too: nobody has read them yet.
        let mut watched = rec.guards.clone();
        for path in now.keys() {
            watched.entry(path.clone()).or_default();
        }
        for (path, before) in &watched {
            let after = now.get(path).cloned().unwrap_or_default();
            if after.replace("\r\n", "\n") != before.replace("\r\n", "\n") {
                let what = if path == "niobium/RULES.md" { "rules" } else { "instructions" };
                snap.guards.push(Guard { path: path.clone(), what, before: before.clone(), after });
            }
        }
        // Until the human decides, their own rules stay in force on screen.
        snap.rules = parse_rules(rec.guards.get("niobium/RULES.md").unwrap_or(&self.rules_text(root)));
        snap.entries = self.entries(root)?;
        for e in snap.entries.iter_mut() {
            let v = rec.verdicts.get(&e.id).map(|v| v.status.as_str());
            e.claimed = match e.kind {
                Kind::Change => e.status == "works" && v != Some("works"),
                Kind::Task => e.status == "done" && v != Some("done"),
                _ => false,
            };
        }
        if let Some(g) = &git {
            for c in self.log(root, g)? {
                for i in c.ids {
                    *snap.commits.entry(i).or_default() += 1;
                }
            }
        }
        Ok(snap)
    }

    /// What happened since the human last opened the project, in plain words.
    pub fn away(&self, root: &Path) -> Result<Vec<String>> {
        let entries = self.entries(root)?;
        let since = self.change_record(root, |r| r.last_seen.replace(now_stamp()))?;
        let Some(since) = since else { return Ok(vec![]) };
        let new: Vec<&Entry> = entries.iter().filter(|e| e.created > since).collect();
        let names = |v: &[&&Entry]| -> String {
            let t: Vec<String> = v.iter().take(2).map(|e| format!("“{}”", e.title)).collect();
            match v.len() {
                0..=2 => t.join(" and "),
                n => format!("{} and {} more", t.join(", "), n - 2),
            }
        };
        let of = |k: Kind| new.iter().filter(move |e| e.kind == k).collect::<Vec<_>>();
        let mut out = vec![];
        let ch: Vec<_> = of(Kind::Change).into_iter().filter(|e| e.status != "undone").collect();
        if !ch.is_empty() {
            out.push(format!("{} new {}: {}.", ch.len(), if ch.len() == 1 { "change" } else { "changes" }, names(&ch)));
        }
        let open: Vec<_> = of(Kind::Decision).into_iter().filter(|e| e.status == "open").collect();
        if !open.is_empty() {
            out.push(format!("{} waiting for your decision: {}.", if open.len() == 1 { "One thing is" } else { "Some things are" }, names(&open)));
        }
        let at: Vec<_> = of(Kind::Attempt).into_iter().filter(|e| !e.fields.contains_key("change")).collect();
        if !at.is_empty() {
            out.push(format!("{} didn't work out: {}.", if at.len() == 1 { "One idea" } else { "Some ideas" }, names(&at)));
        }
        Ok(out)
    }

    // --------------------------------------------------------------- trusting

    pub fn review(&self, root: &Path) -> Result<Review> {
        let mut t = self.guard_texts(root);
        let rules = t.remove("niobium/RULES.md").unwrap_or_default();
        Ok(Review { rules, instructions: t.into_iter().collect(), entries: self.entries(root)?.len() })
    }

    /// Accepts the project as it is. `since` marks where entries become expected.
    pub fn approve(&self, root: &Path) -> Result<()> {
        let _g = self.acting.lock().unwrap();
        let mut r = self.record(root);
        r.root = root.to_string_lossy().into();
        r.approved = true;
        r.guards = self.guard_texts(root);
        if r.since.is_none() {
            r.since = Git::open(root)?.and_then(|g| g.head().ok().flatten().map(|h| h.id().to_string()));
        }
        // What teammates confirmed before today counts as the starting point.
        for e in self.entries(root)? {
            let done = matches!((e.kind, e.status.as_str()), (Kind::Change, "works") | (Kind::Task, "done"));
            if done && !r.verdicts.contains_key(&e.id) {
                r.verdicts.insert(e.id, Verdict { status: e.status, at: now_stamp(), ..Default::default() });
            }
        }
        self.save_record(root, &r)
    }

    pub fn resolve_guard(&self, root: &Path, path: &str, keep: bool) -> Result<()> {
        let _g = self.acting.lock().unwrap();
        let mut r = self.record(root);
        let now_watched = self.guard_texts(root);
        let gone = || Error::new("gone", "That was already settled.");
        let old = r.guards.get(path).cloned().or_else(|| now_watched.contains_key(path).then(String::new)).ok_or_else(gone)?;
        if keep {
            match now_watched.get(path) {
                Some(t) => r.guards.insert(path.into(), t.clone()),
                None => r.guards.remove(path),
            };
        } else {
            let p = fsx::safe_join(root, path)?;
            let now = fsx::read_text(&p).ok();
            // None means the file should not be there: it appeared after approval.
            let text = if old.is_empty() {
                match now.as_deref() {
                    Some(t) if installer::block_of(t).is_some() => installer::without_block(t)?,
                    _ => None,
                }
            } else if old.starts_with(installer::START) {
                Some(installer::restore_block(path, now.as_deref(), &old)?)
            } else {
                Some(old)
            };
            installer::backup(&self.data, root, &[path.to_string()])?;
            let git = Git::open(root)?;
            // A file with work the person never saved is restored, but left out of history.
            let dirty = git.as_ref().map(|g| g.unsaved(true)).transpose()?.unwrap_or_default();
            match text {
                Some(t) => fsx::write_atomic(&p, t.as_bytes())?,
                None => std::fs::remove_file(&p)?,
            }
            if let Some(g) = git {
                if !dirty.iter().any(|d| d == path) {
                    g.commit_only(&[path.into()], &format!("Restore {path}\n\nNiobium-App: restore\n"))?;
                }
            }
        }
        self.save_record(root, &r)
    }

    pub fn dismiss(&self, root: &Path, key: &str) -> Result<()> {
        self.change_record(root, |r| {
            r.dismissed.insert(key.into());
        })
    }

    // ----------------------------------------------------------------- acting

    fn finish(&self, root: &Path, tx: Tx, message: &str, verdicts: Vec<(String, Option<Verdict>)>, id: Option<String>) -> Result<Receipt> {
        for (path, before, after) in &tx.edits {
            // Only complain about secrets this action adds or replaces.
            let mut old: HashMap<(String, String), usize> = HashMap::new();
            for x in before.as_deref().map(secrets::scan).unwrap_or_default() {
                *old.entry((x.label, x.masked)).or_default() += 1;
            }
            for x in after.as_deref().map(secrets::scan).unwrap_or_default() {
                let key = (x.label, x.masked.clone());
                match old.get_mut(&key) {
                    Some(n) if *n > 0 => *n -= 1,
                    _ => {
                        return Err(Error::new("secret", format!("This text seems to contain a password or key ({}). I didn't save it.", x.masked)).with(vec![path.clone()]));
                    }
                }
            }
        }
        apply(root, &tx.edits)?;
        let mut rec = self.record(root);
        let mut old = vec![];
        for (id, v) in verdicts {
            old.push((id.clone(), rec.verdicts.get(&id).cloned()));
            match v {
                Some(v) => rec.verdicts.insert(id, v),
                None => rec.verdicts.remove(&id),
            };
        }
        if let Some((_, _, Some(t))) = tx.edits.iter().find(|e| e.0 == "niobium/RULES.md") {
            rec.guards.insert("niobium/RULES.md".into(), t.clone());
        }
        self.save_record(root, &rec)?;
        let paths: Vec<String> = tx.edits.iter().map(|e| e.0.clone()).collect();
        let in_history = self.commit(root, &paths, message);
        let token = fsx::random_hex(8);
        self.receipts.lock().unwrap().insert(token.clone(), Taken { root: root.into(), edits: tx.edits, verdicts: old });
        Ok(Receipt { token, in_history, id })
    }

    /// History is a bonus here: the files are already safe on disk.
    fn commit(&self, root: &Path, paths: &[String], message: &str) -> bool {
        match Git::open(root) {
            Ok(Some(g)) => matches!(g.commit_only(paths, &format!("{message}\n\nNiobium-App: note\n")), Ok(Some(_))),
            _ => false,
        }
    }

    pub fn take_back(&self, token: &str) -> Result<()> {
        let _g = self.acting.lock().unwrap();
        let t = self.receipts.lock().unwrap().remove(token).ok_or_else(|| Error::new("gone", "That can't be taken back any more."))?;
        let back: Vec<Edit> = t.edits.iter().map(|(p, b, a)| (p.clone(), a.clone(), b.clone())).collect();
        apply(&t.root, &back)?;
        let mut rec = self.record(&t.root);
        for (id, v) in t.verdicts {
            match v {
                Some(v) => rec.verdicts.insert(id, v),
                None => rec.verdicts.remove(&id),
            };
        }
        if let Some((_, _, Some(x))) = back.iter().find(|e| e.0 == "niobium/RULES.md") {
            rec.guards.insert("niobium/RULES.md".into(), x.clone());
        }
        self.save_record(&t.root, &rec)?;
        self.commit(&t.root, &back.iter().map(|e| e.0.clone()).collect::<Vec<_>>(), "Take back the last step");
        Ok(())
    }

    fn need(&self, root: &Path, id: &str) -> Result<(Entry, String)> {
        let e = self.entries(root)?.into_iter().find(|e| e.id == id).ok_or_else(|| Error::new("gone", "This entry no longer exists. An agent may have renamed it."))?;
        let t = fsx::read_text(&fsx::safe_join(root, &e.path)?)?;
        Ok((e, t))
    }

    fn head_hash(&self, root: &Path) -> Option<String> {
        Git::open(root).ok()??.head().ok()?.map(|h| h.id().to_string())
    }

    /// The human tested a change.
    pub fn verdict(&self, root: &Path, id: &str, works: bool, reason: &str, instead: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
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
        verdicts.push((
            e.id.clone(),
            Some(Verdict { status: if works { "works" } else { "failed" }.into(), at: now_stamp(), head: self.head_hash(root), attempt: attempt.clone() }),
        ));
        self.finish(root, tx, &format!("{}: {}", if works { "Checked, works" } else { "Checked, doesn't work" }, e.title), verdicts, attempt.or(Some(e.id)))
    }

    /// Back to "needs check", for example after later work touched it.
    pub fn recheck(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        let (e, text) = self.need(root, id)?;
        let mut tx = Tx::new();
        let mut d = Doc::parse(&text);
        d.set("status", "needs-check");
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, &format!("Check again: {}", e.title), vec![(e.id.clone(), None)], Some(e.id))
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
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, &format!("Decided: {} → {choice}", e.title.trim_end_matches('?')), vec![], Some(e.id))
    }

    pub fn reopen_decision(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        let (e, text) = self.need(root, id)?;
        let mut d = Doc::parse(&text);
        d.set("status", "open");
        let mut tx = Tx::new();
        tx.write(&e.path, Some(text), d.render());
        self.finish(root, tx, &format!("Reconsider: {}", e.title), vec![], Some(e.id))
    }

    pub fn add_note(&self, root: &Path, text: &str, about: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, &format!("Thought: {title}"), vec![], Some(id))
    }

    pub fn add_task(&self, root: &Path, title: &str, detail: &str, size: &str, kind: &str, first: bool) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, &format!("Plan: {title}"), vec![], Some(id))
    }

    pub fn edit_task(&self, root: &Path, id: &str, title: Option<&str>, size: Option<&str>, kind: Option<&str>, status: Option<&str>) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, &format!("Plan: {}", e.title), verdicts, Some(e.id))
    }

    pub fn reorder(&self, root: &Path, ids: &[String]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, "Plan: new order", vec![], None)
    }

    /// Removes one entry. A backup is kept on this computer.
    pub fn delete_entry(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        let (e, text) = self.need(root, id)?;
        installer::backup(&self.data, root, std::slice::from_ref(&e.path))?;
        let mut tx = Tx::new();
        tx.delete(&e.path, text);
        self.finish(root, tx, &format!("Remove note: {}", e.title), vec![], None)
    }

    /// Removes human-confirmed done tasks older than `days` days.
    pub fn prune_done(&self, root: &Path, days: i64) -> Result<usize> {
        if days <= 0 {
            return Ok(0);
        }
        let _g = self.acting.lock().unwrap();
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
        self.finish(root, tx, "Plan: clean up old done tasks", vec![], None)?;
        Ok(n)
    }

    /// Replaces the list of rules and leaves the human's other text alone.
    pub fn set_rules(&self, root: &Path, rules: &[String]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        let p = root.join("niobium/RULES.md");
        let before = if p.is_file() { Some(fsx::read_text(&p)?) } else { None };
        let text = before.clone().unwrap_or_else(|| installer::RULES_HEAD.into());
        let nl = if text.contains("\r\n") { "\r\n" } else { "\n" };
        let mut out: Vec<String> = vec![];
        let new: Vec<String> = rules.iter().map(|r| one_line(r)).filter(|r| !r.is_empty()).map(|r| format!("- {r}")).collect();
        let mut placed = false;
        let lines = with_comments(&text);
        for &(l, hidden) in &lines {
            if !hidden && rule_of(l).is_some() {
                if !placed {
                    out.extend(new.clone());
                    placed = true;
                }
            } else {
                out.push(l.into());
            }
        }
        if !placed {
            // A comment that is never closed would swallow anything written after it.
            let unclosed = lines.last().is_some_and(|(l, hidden)| *hidden && !l.contains("-->"));
            let mut at = if unclosed { lines.iter().rposition(|(_, hidden)| !hidden).map_or(0, |i| i + 1) } else { out.len() };
            if at > 0 && !out[at - 1].is_empty() {
                out.insert(at, String::new());
                at += 1;
            }
            out.splice(at..at, new);
        }
        let mut tx = Tx::new();
        tx.write("niobium/RULES.md", before, format!("{}{nl}", out.join(nl).trim_end()));
        self.finish(root, tx, "Update the red lines", vec![], None)
    }

    pub fn attach_proof(&self, root: &Path, id: &str, name: &str, bytes: &[u8]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        if bytes.len() > 25_000_000 {
            return Err(Error::new("large", "That file is larger than 25 MB. A smaller screenshot works better."));
        }
        let (e, text) = self.need(root, id)?;
        let (stem, ext) = name.rsplit_once('.').unwrap_or((name, ""));
        let ext = ext.to_lowercase();
        let (bytes, ext) = match ext.as_str() {
            "png" | "jpg" | "jpeg" | "webp" => {
                let img = image::load_from_memory(bytes).map_err(|_| Error::new("image", "This picture can't be read. Try a PNG or JPG."))?;
                if bytes.len() > 1_500_000 || img.width().max(img.height()) > 2560 {
                    let img = if img.width().max(img.height()) > 1920 { img.resize(1920, 1920, image::imageops::FilterType::Lanczos3) } else { img };
                    let mut b = std::io::Cursor::new(vec![]);
                    img.to_rgb8().write_to(&mut b, image::ImageFormat::Jpeg).map_err(|_| Error::new("image", "This picture can't be saved."))?;
                    (b.into_inner(), "jpg".to_string())
                } else {
                    (bytes.to_vec(), ext)
                }
            }
            "txt" | "log" | "md" => {
                if let Some(f) = secrets::scan_bytes(bytes).first() {
                    return Err(Error::new("secret", format!("This file seems to contain a password or key ({}, line {}). I didn't attach it.", f.masked, f.line)));
                }
                (bytes.to_vec(), "txt".into())
            }
            _ => return Err(Error::new("image", "Attach a picture (PNG, JPG, WebP) or a text file.")),
        };
        let rel = format!("niobium/proof/{}/{}-{}.{ext}", e.id, crate::entry::slug(stem), fsx::random_hex(2));
        let full = fsx::safe_join(root, &rel)?;
        fsx::write_atomic(&full, &bytes)?;
        let mut d = Doc::parse(&text);
        let mut proof = d.list("proof");
        proof.push(rel.clone());
        d.set_list("proof", &proof);
        if let Err(x) = apply(root, &[(e.path.clone(), Some(text), Some(d.render()))]) {
            let _ = std::fs::remove_file(&full);
            return Err(x);
        }
        let in_history = self.commit(root, &[rel, e.path.clone()], &format!("Add proof: {}", e.title));
        Ok(Receipt { token: String::new(), in_history, id: Some(e.id) })
    }

    /// Every proof file of an entry, folders expanded.
    pub fn proof_files(&self, root: &Path, id: &str) -> Result<Vec<String>> {
        let (e, _) = self.need(root, id)?;
        let mut want = e.proof.clone();
        want.push(format!("niobium/proof/{}", e.id));
        let mut out: Vec<String> = vec![];
        for w in want {
            let w = w.replace('\\', "/").trim_end_matches('/').trim_start_matches("./").to_string();
            let found = [w.clone(), format!("niobium/{w}")].into_iter().find_map(|c| fsx::safe_join(root, &c).ok().filter(|p| p.exists()).map(|p| (c, p)));
            let Some((rel, p)) = found else { continue };
            // Proof lives in the proof folder. Anything else would let an entry show private files.
            if !rel.starts_with("niobium/proof/") {
                continue;
            }
            if p.is_dir() {
                let mut v: Vec<String> = std::fs::read_dir(&p)?.flatten().filter(|f| f.path().is_file()).map(|f| format!("{rel}/{}", f.file_name().to_string_lossy())).collect();
                v.sort();
                out.extend(v);
            } else {
                out.push(rel);
            }
        }
        let mut seen = HashSet::new();
        out.retain(|x| seen.insert(x.clone()));
        Ok(out)
    }

    /// Replaces a key inside an entry with `[hidden]`.
    pub fn hide_secret(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap();
        let (e, text) = self.need(root, id)?;
        let mut tx = Tx::new();
        // Not kept in a receipt: taking this back would restore the key.
        tx.write(&e.path, Some(text.clone()), secrets::redact(&text));
        let r = self.finish(root, tx, "Hide a key in the notes", vec![], Some(e.id))?;
        self.receipts.lock().unwrap().remove(&r.token);
        Ok(Receipt { token: String::new(), ..r })
    }

    // ------------------------------------------------------------------- undo

    pub fn undo_plan(&self, root: &Path, id: &str, redo: bool) -> Result<undo::Plan> {
        let g = Git::open(root)?.ok_or_else(|| Error::new("no-history", "This project has no saved history, so nothing can be undone yet."))?;
        Ok(undo::plan(&g, &self.log(root, &g)?, id, redo))
    }

    pub fn undo(&self, root: &Path, id: &str, redo: bool) -> Result<()> {
        let _g = self.acting.lock().unwrap();
        let (e, text) = self.need(root, id)?;
        let g = Git::open(root)?.ok_or_else(|| Error::new("no-history", "This project has no saved history, so nothing can be undone yet."))?;
        let mut d = Doc::parse(&text);
        if redo {
            d.set("status", "needs-check");
        } else {
            if e.status != "undone" {
                d.set("before_undo", &e.status);
            }
            d.set("status", "undone");
        }
        let mut notes = vec![(e.path.clone(), d.render())];
        let mut reset_task = None;
        // The task goes back to the plan, unless the failed check already put it there.
        if let Some(t) = self.entries(root)?.into_iter().find(|t| t.kind == Kind::Task && !e.task.is_empty() && t.id == e.task) {
            let want = if redo { "needs-check" } else { "todo" };
            if t.status != want {
                let mut d = Doc::parse(&fsx::read_text(&fsx::safe_join(root, &t.path)?)?);
                d.set("status", want);
                notes.push((t.path, d.render()));
                reset_task = Some(t.id);
            }
        }
        undo::run(&g, &self.log(root, &g)?, id, &e.title, redo, &notes)?;
        for (p, t) in &notes {
            let f = root.join(p);
            if std::fs::read(&f).ok().as_deref() != Some(t.as_bytes()) {
                fsx::write_atomic(&f, t.as_bytes())?;
            }
        }
        let mut r = self.record(root);
        r.verdicts.remove(id);
        if let Some(tid) = reset_task {
            r.verdicts.remove(&tid);
        }
        self.save_record(root, &r)
    }

    /// Saves everything that is lying around, so undo becomes possible.
    pub fn save_work(&self, root: &Path, title: &str, id: &str) -> Result<()> {
        let _g = self.acting.lock().unwrap();
        let g = Git::open(root)?.ok_or_else(|| Error::new("no-history", "This project has no history yet."))?;
        if let Some(b) = g.busy() {
            return Err(Error::new("busy", b));
        }
        let (_, outside) = g.unsaved_split(false)?;
        if !outside.is_empty() {
            return Err(Error::new("outside", "There is unsaved work outside this project folder. Save it in the main repository first.").with(outside));
        }
        let (mut files, _) = g.unsaved_split(true)?;
        let large: Vec<String> = files.iter().filter(|f| std::fs::metadata(root.join(f)).is_ok_and(|m| m.len() > crate::git::TOO_LARGE)).cloned().collect();
        if !large.is_empty() {
            return Err(Error::new("large", "These files are over 50 MB, too large for the project's history, so I didn't save anything. Move them out of the project or ask your agent to leave them out of history.").with(large));
        }
        let bad: Vec<String> = files.iter().filter(|f| std::fs::read(root.join(f)).map(|b| !secrets::scan_bytes(&b).is_empty()).unwrap_or(false)).cloned().collect();
        if !bad.is_empty() {
            return Err(Error::new("secret", "These files seem to contain a password or key, so I didn't save anything.").with(bad));
        }
        if !id.is_empty() {
            let (e, _) = self.need(root, id)?;
            files.push(e.path);
        }
        let title = if title.trim().is_empty() { "Save current work" } else { title.trim() };
        let t = if id.is_empty() { format!("{title}\n\nNiobium-App: save\n") } else { format!("{title}\n\nNiobium-ID: {id}\n") };
        g.commit_only(&files, &t)?;
        Ok(())
    }

    // ---------------------------------------------------------- understanding

    pub fn audit(&self, root: &Path) -> Result<Audit> {
        let mut a = Audit::default();
        let Some(g) = Git::open(root)? else { return Ok(a) };
        let rec = self.record(root);
        let log = self.log(root, &g)?;
        let entries = self.entries(root)?;
        let ids: HashSet<&str> = entries.iter().map(|e| e.id.as_str()).collect();
        let recent = match &rec.since {
            Some(s) => g.since(s)?,
            None => log.iter().filter_map(|c| c.oid).collect(),
        };
        let rules = parse_rules(rec.guards.get("niobium/RULES.md").unwrap_or(&self.rules_text(root)));

        for c in log.iter().filter(|c| recent.contains(&c.oid.unwrap())).take(300) {
            let oid = c.oid.unwrap();
            if c.by_app || c.parents > 1 {
                continue;
            }
            let files: Vec<String> = self.touched(root, &g, oid).iter().filter(|p| !g.is_note(p)).filter_map(|p| g.to_project(p)).collect();
            let known = c.ids.iter().any(|i| ids.contains(i.as_str()));
            if !files.is_empty() && !known && !rec.dismissed.contains(&c.hash) {
                a.missing.push(Missing { hash: c.hash.clone(), title: c.title.clone(), time: c.time, author: c.author.clone(), files: files.clone() });
            }
            for r in &rules {
                let hit: Vec<String> = files.iter().filter(|f| r.paths.iter().any(|p| path_matches(p, f))).cloned().collect();
                let key = format!("line:{}:{}", c.hash, &fsx::hash(r.text.as_bytes())[..8]);
                if !hit.is_empty() && !rec.dismissed.contains(&key) {
                    a.crossings.push(Crossing { key, rule: r.text.clone(), title: c.title.clone(), hash: c.hash.clone(), time: c.time, id: c.ids.first().cloned(), files: hit });
                }
            }
            let leaks = {
                let have = self.sessions.lock().unwrap().get(root).and_then(|s| s.leaks.get(&oid).cloned());
                match have {
                    Some(l) => l,
                    None => {
                        let mut v = vec![];
                        for (f, t) in g.added_text(oid).unwrap_or_default() {
                            if let Some(x) = secrets::scan(&t).into_iter().next() {
                                let file = g.to_project(&f).unwrap_or(f);
                                v.push(Leak { key: format!("leak:{}:{file}", c.hash), file, label: x.label, masked: x.masked, title: c.title.clone() });
                            }
                        }
                        v.sort_by(|a, b| a.file.cmp(&b.file));
                        self.sessions.lock().unwrap().entry(root.into()).or_default().leaks.insert(oid, v.clone());
                        v
                    }
                }
            };
            a.leaks.extend(leaks.into_iter().filter(|l| !rec.dismissed.contains(&l.key)));
        }

        // Tested, then changed: later work touched most of what a confirmed change is made of.
        let pos: HashMap<&str, usize> = log.iter().enumerate().map(|(i, c)| (c.hash.as_str(), i)).collect();
        for e in entries.iter().filter(|e| e.kind == Kind::Change && e.status == "works").take(12) {
            let Some(at) = rec.verdicts.get(&e.id).and_then(|v| v.head.as_deref()).and_then(|h| pos.get(h)) else { continue };
            let code = |c: &CommitInfo| -> Vec<String> { self.touched(root, &g, c.oid.unwrap()).iter().filter(|p| !g.is_note(p)).filter_map(|p| g.to_project(p)).collect() };
            let own: HashSet<String> = log.iter().filter(|c| c.ids.contains(&e.id)).flat_map(code).collect();
            if own.is_empty() {
                continue;
            }
            let (mut by, mut hit) = (vec![], HashSet::new());
            // A change that came and went since the test left nothing behind.
            let undone = |id: &str| entries.iter().any(|x| x.id == id && x.status == "undone");
            let since = &log[..*at];
            let gone: HashSet<&str> = since.iter().flat_map(|c| &c.ids).map(String::as_str).filter(|i| undone(i)).collect();
            let cancelled = |c: &CommitInfo| c.ids.iter().chain(&c.undo).chain(&c.redo).any(|i| gone.contains(i.as_str()));
            for c in since.iter().filter(|c| c.parents < 2 && !c.ids.contains(&e.id) && !cancelled(c)) {
                let h: Vec<String> = code(c).into_iter().filter(|f| own.contains(f)).collect();
                if !h.is_empty() {
                    by.push(c.title.clone());
                    hit.extend(h);
                }
            }
            if hit.len() * 2 >= own.len() && !hit.is_empty() {
                let mut files: Vec<String> = hit.into_iter().collect();
                files.sort();
                a.stale.push(Stale { id: e.id.clone(), by, files });
            }
        }
        a.stale.truncate(3);
        Ok(a)
    }

    pub fn files(&self, root: &Path) -> Result<Vec<(String, usize)>> {
        let Some(g) = Git::open(root)? else { return Ok(vec![]) };
        let mut n: HashMap<String, usize> = HashMap::new();
        for c in self.log(root, &g)?.iter().filter(|c| !c.ids.is_empty()).take(2000) {
            for p in self.touched(root, &g, c.oid.unwrap()) {
                if let Some(p) = g.to_project(&p) {
                    *n.entry(p).or_default() += 1;
                }
            }
        }
        for e in self.entries(root)?.iter().filter(|e| e.kind == Kind::Decision) {
            for f in &e.files {
                *n.entry(f.clone()).or_default() += 1;
            }
        }
        let mut v: Vec<(String, usize)> = g.files()?.into_iter().map(|f| (f.clone(), n.get(&f).copied().unwrap_or(0))).collect();
        v.sort();
        Ok(v)
    }

    /// Entry IDs that shaped a file, decisions first, then newest changes.
    pub fn file_story(&self, root: &Path, file: &str) -> Result<serde_json::Value> {
        let entries = self.entries(root)?;
        let (mut changes, mut near): (Vec<String>, HashSet<String>) = (vec![], HashSet::new());
        let mut unknown = 0;
        let mut first: Option<CommitInfo> = None;
        if let Some(g) = Git::open(root)? {
            let full = format!("{}{file}", g.prefix);
            for c in self.log(root, &g)? {
                let t = self.touched(root, &g, c.oid.unwrap());
                if !t.contains(&full) {
                    continue;
                }
                for i in &c.ids {
                    if !changes.contains(i) {
                        changes.push(i.clone());
                    }
                }
                if c.ids.is_empty() && !c.by_app {
                    unknown += 1;
                }
                near.extend(t.iter().filter(|p| g.is_note(p)).filter_map(|p| g.to_project(p)));
                first = Some(c);
            }
        }
        changes.retain(|i| entries.iter().any(|e| e.id == *i));
        let tasks: HashSet<&str> = entries.iter().filter(|e| changes.contains(&e.id) && !e.task.is_empty()).map(|e| e.task.as_str()).collect();
        let linked = |e: &Entry| e.files.iter().any(|f| path_matches(f, file)) || near.contains(&e.path) || (!e.task.is_empty() && tasks.contains(e.task.as_str()));
        let decisions: Vec<&str> = entries.iter().filter(|e| e.kind == Kind::Decision && linked(e)).map(|e| e.id.as_str()).collect();
        let attempts: Vec<&str> = entries
            .iter()
            .filter(|e| e.kind == Kind::Attempt && (linked(e) || e.fields.get("change").is_some_and(|c| changes.contains(c))))
            .map(|e| e.id.as_str())
            .collect();
        let rules: Vec<String> = parse_rules(&self.rules_text(root)).into_iter().filter(|r| r.paths.iter().any(|p| path_matches(p, file))).map(|r| r.text).collect();
        Ok(serde_json::json!({
            "file": file, "changes": changes, "decisions": decisions, "attempts": attempts, "rules": rules,
            "unknown": unknown, "first": first.map(|c| serde_json::json!({"title": c.title, "time": c.time})),
        }))
    }

    // ---------------------------------------------------------------- leaving

    pub fn delete_data(&self, root: &Path, confirm: &str) -> Result<String> {
        let _g = self.acting.lock().unwrap();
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
        self.commit(root, &commit_files, "Remove the Niobium notes");
        trust::forget(&self.data, root);
        self.sessions.lock().unwrap().remove(root);
        self.receipts.lock().unwrap().retain(|_, t| t.root != root);
        Ok(b.map(|b| b.to_string_lossy().to_string()).unwrap_or_default())
    }
}
