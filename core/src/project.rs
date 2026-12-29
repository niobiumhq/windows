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

mod cleanup;
mod journal;
mod plan;
mod proof;
mod verdicts;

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

#[derive(Debug, Clone, Serialize, serde::Deserialize)]
pub struct Removed {
    pub key: String,
    pub path: String,
    pub title: String,
    pub at: String,
    pub text: String,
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
    /// Answers that had been undone and were just put back.
    pub restored: usize,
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
    let paths = r.split('`').skip(1).step_by(2).map(|p| p.trim().replace('\\', "/").trim_start_matches("./").to_string()).filter(|p| p.len() >= 2 && !p.contains(' ')).collect();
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
    if l.chars().count() > 80 {
        format!("{}…", l.chars().take(78).collect::<String>().trim_end())
    } else {
        l
    }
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
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let mut r = self.record(root);
        let out = change(&mut r);
        self.save_record(root, &r)?;
        Ok(out)
    }

    // ---------------------------------------------------------------- reading

    pub fn entries(&self, root: &Path) -> Result<Vec<Entry>> {
        let mut all = self.sessions.lock().unwrap_or_else(|e| e.into_inner());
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
        let mut all = self.sessions.lock().unwrap_or_else(|e| e.into_inner());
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
        let mut all = self.sessions.lock().unwrap_or_else(|e| e.into_inner());
        let s = all.entry(root.to_path_buf()).or_default();
        s.touched.entry(oid).or_insert_with(|| git.touched(oid).unwrap_or_default()).clone()
    }

    fn state(&self, root: &Path) -> State {
        let text = std::fs::read(root.join("niobium/STATE.md")).map(|b| String::from_utf8_lossy(&b).to_string()).unwrap_or_default();
        // A huge or half-merged summary is described, not shown.
        let trouble = if text.len() > 200_000 {
            Some("The summary in niobium/STATE.md is too long to show. Ask your agent to shorten it.")
        } else if text.contains("<<<<<<<") && text.contains(">>>>>>>") {
            Some("Two versions of niobium/STATE.md collided. Ask your agent to combine them.")
        } else {
            None
        };
        let d = Doc::parse(&text[..text.floor_char_boundary(200_000)]);
        State {
            project: d.text("project").unwrap_or_else(|| root.file_name().unwrap_or_default().to_string_lossy().to_string()),
            about: d.text("about").unwrap_or_default(),
            updated: d.text("updated").unwrap_or_default(),
            agent: d.text("agent").unwrap_or_default(),
            next: d.text("next").unwrap_or_default(),
            sections: match trouble {
                Some(t) => vec![crate::entry::Section { title: "Where we are".into(), body: t.into() }],
                None => d.sections().into_iter().map(|(title, body)| crate::entry::Section { title, body }).collect(),
            },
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
        let tracked = root.join("niobium").is_dir();
        let rec = self.record(root);
        let restored = if rec.approved && tracked { self.put_back(root) } else { 0 };
        let revision = self.revision(root);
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
            restored,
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
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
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
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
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
            match text {
                Some(t) => fsx::write_atomic(&p, t.as_bytes())?,
                None => std::fs::remove_file(&p)?,
            }
        }
        self.save_record(root, &r)?;
        journal::clear_paths(&self.data, root, &[path.to_string()]);
        Ok(())
    }

    pub fn dismiss(&self, root: &Path, key: &str) -> Result<()> {
        self.change_record(root, |r| {
            r.dismissed.insert(key.into());
        })
    }

    // ----------------------------------------------------------------- acting

    fn finish(&self, root: &Path, tx: Tx, verdicts: Vec<(String, Option<Verdict>)>, id: Option<String>) -> Result<Receipt> {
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
        journal::record(&self.data, root, &tx.edits);
        let token = fsx::random_hex(8);
        self.receipts.lock().unwrap_or_else(|e| e.into_inner()).insert(token.clone(), Taken { root: root.into(), edits: tx.edits, verdicts: old });
        Ok(Receipt { token, id })
    }

    pub fn take_back(&self, token: &str) -> Result<()> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let t = self.receipts.lock().unwrap_or_else(|e| e.into_inner()).remove(token).ok_or_else(|| Error::new("gone", "That can't be taken back any more."))?;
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
        let cleared: Vec<String> = back.iter().map(|e| e.0.clone()).collect();
        journal::clear_paths(&self.data, &t.root, &cleared);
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

    /// Replaces the list of rules and leaves the human's other text alone.
    pub fn set_rules(&self, root: &Path, rules: &[String]) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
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
        self.finish(root, tx, vec![], None)
    }

    /// Replaces a key inside an entry with `[hidden]`.
    pub fn hide_secret(&self, root: &Path, id: &str) -> Result<Receipt> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
        let (e, text) = self.need(root, id)?;
        let mut tx = Tx::new();
        // Not kept in a receipt: taking this back would restore the key.
        tx.write(&e.path, Some(text.clone()), secrets::redact(&text));
        let r = self.finish(root, tx, vec![], Some(e.id))?;
        self.receipts.lock().unwrap_or_else(|e| e.into_inner()).remove(&r.token);
        Ok(Receipt { token: String::new(), ..r })
    }

    // ------------------------------------------------------------------- undo

    pub fn undo_plan(&self, root: &Path, id: &str, redo: bool) -> Result<undo::Plan> {
        let g = Git::open(root)?.ok_or_else(|| Error::new("no-history", "This project has no saved history, so nothing can be undone yet."))?;
        Ok(undo::plan(&g, &self.log(root, &g)?, id, redo))
    }

    pub fn undo(&self, root: &Path, id: &str, redo: bool) -> Result<()> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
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
        self.save_record(root, &r)?;
        let cleared: Vec<String> = notes.iter().map(|(p, _)| p.clone()).collect();
        journal::clear_paths(&self.data, root, &cleared);
        Ok(())
    }

    /// Saves everything that is lying around, so undo becomes possible.
    pub fn save_work(&self, root: &Path, title: &str, id: &str) -> Result<()> {
        let _g = self.acting.lock().unwrap_or_else(|e| e.into_inner());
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
            return Err(Error::new(
                "large",
                "These files are over 50 MB, too large for the project's history, so I didn't save anything. Move them out of the project or ask your agent to leave them out of history.",
            )
            .with(large));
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
                let have = self.sessions.lock().unwrap_or_else(|e| e.into_inner()).get(root).and_then(|s| s.leaks.get(&oid).cloned());
                match have {
                    Some(l) => l,
                    None => {
                        let mut v = vec![];
                        for (f, t) in g.added_text(oid).unwrap_or_default() {
                            let file = g.to_project(&f).unwrap_or(f);
                            for (idx, x) in secrets::scan(&t).into_iter().enumerate() {
                                let key = if idx == 0 { format!("leak:{}:{file}", c.hash) } else { format!("leak:{}:{file}:{idx}", c.hash) };
                                v.push(Leak { key, file: file.clone(), label: x.label, masked: x.masked, title: c.title.clone() });
                            }
                        }
                        v.sort_by(|a, b| a.file.cmp(&b.file).then_with(|| a.key.cmp(&b.key)));
                        self.sessions.lock().unwrap_or_else(|e| e.into_inner()).entry(root.into()).or_default().leaks.insert(oid, v.clone());
                        v
                    }
                }
            };
            a.leaks.extend(leaks.into_iter().filter(|l| !rec.dismissed.contains(&l.key)));
        }

        // Tested, then changed: later work touched most of what a confirmed change is made of.
        let pos: HashMap<&str, usize> = log.iter().enumerate().map(|(i, c)| (c.hash.as_str(), i)).collect();
        for e in entries.iter().filter(|e| e.kind == Kind::Change && e.status == "works").take(40) {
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
        let attempts: Vec<&str> = entries.iter().filter(|e| e.kind == Kind::Attempt && (linked(e) || e.fields.get("change").is_some_and(|c| changes.contains(c)))).map(|e| e.id.as_str()).collect();
        let rules: Vec<String> = parse_rules(&self.rules_text(root)).into_iter().filter(|r| r.paths.iter().any(|p| path_matches(p, file))).map(|r| r.text).collect();
        Ok(serde_json::json!({
            "file": file, "changes": changes, "decisions": decisions, "attempts": attempts, "rules": rules,
            "unknown": unknown, "first": first.map(|c| serde_json::json!({"title": c.title, "time": c.time})),
        }))
    }
}
