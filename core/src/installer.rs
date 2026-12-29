//! Adds Niobium to a project and takes it out again, line by line in the open.
use crate::error::{Error, Result};
use crate::fsx;
use crate::git::Git;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

pub const START: &str = "<!-- niobium:start -->";
pub const END: &str = "<!-- niobium:end -->";
pub const SKILL: &str = include_str!("../../skill/SKILL.md");
pub const BLOCK: &str = include_str!("../../skill/BLOCK.md");
const FOLDER: &str = include_str!("../../skill/FOLDER.md");
pub const SKILL_PATHS: [&str; 2] = [".claude/skills/niobium-context/SKILL.md", ".agents/skills/niobium-context/SKILL.md"];
const CURSOR_PATH: &str = ".cursor/rules/niobium.mdc";
/// What Cursor needs above our block. Niobium writes it, so Niobium takes it out again.
const CURSOR_HEAD: &str = "---\ndescription: Niobium project memory\nalwaysApply: true\n---\n\n";
/// Every file that can hold our lines. All are watched, and all are cleaned on removal.
pub const INSTRUCTION_FILES: [&str; 7] = ["AGENTS.md", "CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md", CURSOR_PATH, ".github/copilot-instructions.md", "GEMINI.md"];
pub const RULES_HEAD: &str = "# Red lines\n\nLimits for every AI agent in this project. Only the human edits this file.\n";

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(default)]
pub struct Options {
    pub name: String,
    pub about: String,
    pub first_task: String,
    pub rules: Vec<String>,
    pub claude: bool,
    pub codex: bool,
    pub antigravity: bool,
    pub cursor: bool,
    pub copilot: bool,
    pub gemini: bool,
    pub instructions: bool,
    /// Optional check that stops commits containing keys.
    pub key_guard: bool,
    /// Keep `niobium/` out of the project's history.
    pub private: bool,
    /// Lines the user removed, by file and line number (from 0).
    pub removed: BTreeMap<String, Vec<usize>>,
}

impl Default for Options {
    fn default() -> Self {
        Options {
            name: String::new(),
            about: String::new(),
            first_task: String::new(),
            rules: vec![],
            claude: true,
            codex: true,
            antigravity: true,
            cursor: false,
            copilot: false,
            gemini: false,
            instructions: true,
            key_guard: false,
            private: false,
            removed: BTreeMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct LineView {
    pub text: String,
    pub kept: bool,
    pub removable: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct FilePlan {
    pub path: String,
    /// `project`, `skill`, `instructions` or `guard`.
    pub group: &'static str,
    /// `create`, `add`, `update`, `remove-lines`, `delete` or `same`.
    pub action: &'static str,
    pub why: String,
    /// Exactly what is added, or taken away when uninstalling.
    pub lines: Vec<LineView>,
    /// The user changed the text inside our markers.
    pub edited: bool,
    #[serde(skip)]
    pub before: Option<String>,
    #[serde(skip)]
    pub after: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Plan {
    pub files: Vec<FilePlan>,
    pub notes: Vec<String>,
    pub remote: Option<String>,
    pub has_git: bool,
    pub git_program: bool,
    pub guard_available: bool,
    /// Changes when any file involved changes, so a preview can't go stale.
    pub fingerprint: String,
}

fn eol(text: &str) -> &'static str {
    if text.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    }
}

/// Byte range of our block, markers included.
fn find_block(text: &str) -> Result<Option<(usize, usize)>> {
    let damaged = || Error::new("markers", "The Niobium markers in this file are damaged. Please check it by hand.");
    let line_at = |needle: &str, from: usize| -> Option<usize> {
        let mut i = from;
        while let Some(p) = text[i..].find(needle).map(|p| p + i) {
            let starts = p == 0 || text.as_bytes()[p - 1] == b'\n' || text[..p].ends_with('\u{feff}');
            let end = p + needle.len();
            if starts && (end == text.len() || matches!(text.as_bytes()[end], b'\r' | b'\n')) {
                return Some(p);
            }
            i = end;
        }
        None
    };
    match (line_at(START, 0), line_at(END, 0)) {
        (None, None) => Ok(None),
        (Some(s), _) => match line_at(END, s) {
            Some(e) if line_at(START, s + START.len()).is_none_or(|n| n > e) => Ok(Some((s, e + END.len()))),
            _ => Err(damaged()),
        },
        _ => Err(damaged()),
    }
}

pub fn block_of(text: &str) -> Option<String> {
    let (a, b) = find_block(text).ok()??;
    Some(text[a..b].replace("\r\n", "\n"))
}

/// Puts a block back into a file that may be gone by now.
pub fn restore_block(path: &str, now: Option<&str>, block: &str) -> Result<String> {
    let inner = block.trim_start_matches(START).trim_end_matches(END).trim();
    let text = with_block(now, inner)?;
    Ok(if path == CURSOR_PATH && now.is_none() { format!("{CURSOR_HEAD}{text}") } else { text })
}

/// Adds or refreshes the block. The original's missing final line break is
/// mirrored after our end marker, which lets `without_block` restore every byte.
pub fn with_block(before: Option<&str>, inner: &str) -> Result<String> {
    let block = format!("{START}\n{}\n{END}", inner.trim_end());
    let Some(b) = before.filter(|b| !b.is_empty()) else { return Ok(format!("{block}\n")) };
    let nl = eol(b);
    let block = block.replace('\n', nl);
    if let Some((s, e)) = find_block(b)? {
        return Ok(format!("{}{block}{}", &b[..s], &b[e..]));
    }
    Ok(if b.ends_with('\n') { format!("{b}{nl}{block}{nl}") } else { format!("{b}{nl}{nl}{block}") })
}

/// Takes the block out. None means the file held nothing else.
pub fn without_block(text: &str) -> Result<Option<String>> {
    let Some((s, e)) = find_block(text)? else { return Ok(Some(text.into())) };
    let nl = eol(text);
    let (head, tail) = (&text[..s], &text[e..]);
    let (head, tail) = if tail.is_empty() {
        let h = head.strip_suffix(nl).unwrap_or(head);
        (h.strip_suffix(nl).unwrap_or(h), tail)
    } else {
        (head.strip_suffix(nl).unwrap_or(head), tail.strip_prefix(nl).unwrap_or(tail))
    };
    let out = format!("{head}{tail}");
    Ok(if out.trim_start_matches('\u{feff}').is_empty() { None } else { Some(out) })
}

fn cut(template: &str, removed: &[usize]) -> (String, Vec<LineView>) {
    let lines: Vec<LineView> = template.trim_end().lines().enumerate().map(|(i, l)| LineView { text: l.into(), kept: !removed.contains(&i), removable: true }).collect();
    let text = lines.iter().filter(|l| l.kept).map(|l| l.text.as_str()).collect::<Vec<_>>().join("\n");
    (text + "\n", lines)
}

/// The header of a file has to stay, or agents and the app can't recognise it.
fn cut_below_header(template: &str, removed: &[usize]) -> (String, Vec<LineView>) {
    let head = if template.starts_with("---\n") { template.lines().skip(1).position(|l| l == "---").map_or(0, |i| i + 2) } else { 0 };
    let ok: Vec<usize> = removed.iter().copied().filter(|i| *i >= head).collect();
    let (t, mut l) = cut(template, &ok);
    for x in l.iter_mut().take(head) {
        x.removable = false;
    }
    (t, l)
}

/// Finds a file whatever its capitals, because Windows doesn't care.
fn actual(root: &Path, rel: &str) -> Option<PathBuf> {
    let p = root.join(rel);
    if p.is_file() {
        return Some(p);
    }
    let name = p.file_name()?.to_string_lossy().to_lowercase();
    std::fs::read_dir(p.parent()?).ok()?.flatten().find(|e| e.file_name().to_string_lossy().to_lowercase() == name).map(|e| e.path()).filter(|p| p.is_file())
}

/// The real file behind a link, as long as it stays inside the project.
fn resolve(root: &Path, p: &Path) -> Result<PathBuf> {
    fsx::safe_join(root, &fsx::rel(root, p))?;
    if p.is_symlink() {
        Ok(p.canonicalize()?)
    } else {
        Ok(p.to_path_buf())
    }
}

/// Which instruction files get a block. Never creates CLAUDE.md: its presence
/// makes Claude Code stop reading AGENTS.md.
fn instruction_files(root: &Path, notes: &mut Vec<String>) -> Vec<(String, String)> {
    let mut out = vec![];
    let agents = actual(root, "AGENTS.md");
    out.push((agents.as_ref().map(|p| fsx::rel(root, p)).unwrap_or("AGENTS.md".into()), "Read by Codex, Antigravity and, when there is no CLAUDE.md, Claude Code.".to_string()));
    for c in ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"] {
        let Some(p) = actual(root, c) else { continue };
        if agents.as_ref().is_some_and(|a| a.canonicalize().ok() == p.canonicalize().ok()) {
            continue;
        }
        let text = std::fs::read_to_string(&p).unwrap_or_default();
        if text.lines().any(|l| l.contains("@AGENTS.md") || l.contains("@./AGENTS.md") || l.contains("@../AGENTS.md")) {
            notes.push(format!("{c} already includes AGENTS.md, so it stays untouched."));
            return out;
        }
        out.push((fsx::rel(root, &p), "Claude Code reads this file instead of AGENTS.md.".into()));
        return out;
    }
    let mut up = root.parent();
    while let Some(d) = up {
        if actual(d, "CLAUDE.md").is_some() {
            notes.push(format!("There is a CLAUDE.md in {}. Claude Code may then skip this project's AGENTS.md. The skill still works.", d.display()));
            break;
        }
        up = d.parent();
    }
    out
}

const GUARD_PATTERN: &str = "sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-|svcacct-)[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[A-Za-z0-9-]{10,}|(sk|rk)_live_[A-Za-z0-9]{16,}|npm_[A-Za-z0-9]{36}|BEGIN ([A-Z]+ )*PRIVATE KEY";

fn guard_script() -> String {
    format!(
        "#!/bin/sh\n# niobium:start\n# Stops a commit that seems to contain a password or key.\nif git diff --cached -U0 --no-color --diff-filter=ACMR | grep '^+' | grep -qE -e '{GUARD_PATTERN}'; then\n  echo \"Stopped by Niobium: this commit seems to contain a password or key.\" >&2\n  echo \"Move it to a file that is not part of the project's history, such as .env, and commit again.\" >&2\n  exit 1\nfi\n# niobium:end\n"
    )
}

/// None when the project manages its own checks. We never mix with those.
fn guard_path(root: &Path) -> Option<PathBuf> {
    let g = Git::open(root).ok()??;
    if g.repo.config().ok()?.get_string("core.hooksPath").is_ok() {
        return None;
    }
    let p = g.repo.commondir().join("hooks").join("pre-commit");
    match std::fs::read_to_string(&p) {
        Ok(t) if t.contains("# niobium:start") => Some(p),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Some(p),
        _ => None,
    }
}

/// Detects which AI coding tools already have config files or folders in this project.
pub fn detect_tools(root: &Path) -> Vec<&'static str> {
    let mut found = vec![];
    if root.join(".claude").exists() || actual(root, "CLAUDE.md").is_some() {
        found.push("claude");
    }
    if root.join(".agents").exists() {
        found.extend(["codex", "antigravity"]);
    }
    if root.join(".cursor").exists() || root.join(".cursorrules").exists() {
        found.push("cursor");
    }
    if root.join(".github/copilot-instructions.md").exists() {
        found.push("copilot");
    }
    if root.join(".gemini").exists() || actual(root, "GEMINI.md").is_some() {
        found.push("gemini");
    }
    found
}

pub fn git_program() -> bool {
    let mut c = std::process::Command::new("git");
    c.arg("--version");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // No console window.
    }
    c.output().is_ok_and(|o| o.status.success())
}

fn header_safe(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn plan(root: &Path, o: &Options) -> Result<Plan> {
    let mut files = vec![];
    let mut notes = vec![];
    let none = vec![];
    let removed = |p: &str| o.removed.get(p).unwrap_or(&none).as_slice();

    let mut add = |path: &str, group, why: &str, after: String, lines: Vec<LineView>, before: Option<String>| {
        let action = match &before {
            None => "create",
            Some(b) if *b == after => "same",
            Some(_) if group == "instructions" && block_of(before.as_ref().unwrap()).is_none() => "add",
            Some(_) => "update",
        };
        files.push(FilePlan { path: path.into(), group, action, why: why.into(), lines, edited: false, before, after: Some(after) });
    };

    // The project's own memory. Existing entries are never replaced.
    let name = if o.name.trim().is_empty() { root.file_name().unwrap_or_default().to_string_lossy().to_string() } else { header_safe(&o.name) };
    let mut state = crate::doc::Doc::parse("");
    state.set("niobium", "1");
    state.set("project", &name);
    if !o.about.trim().is_empty() {
        state.set("about", &o.about);
    }
    state.set("updated", &crate::entry::now_stamp()[..10]);
    state.body = "## Where we are\nNiobium was just added. No agent has described the project yet.\n\n## What is next\nRead the project and describe it here in plain words.\n".into();
    let mut rules = RULES_HEAD.to_string();
    for (i, r) in o.rules.iter().map(|r| header_safe(r)).filter(|r| !r.is_empty()).enumerate() {
        if i == 0 {
            rules.push('\n');
        }
        rules.push_str(&format!("- {r}\n"));
    }
    for (p, why, text) in [
        ("niobium/STATE.md", "Where the project is. Agents keep it up to date.", state.render()),
        ("niobium/RULES.md", "Your red lines. Only you change this file.", rules),
        ("niobium/README.md", "Explains the folder to anyone who finds it.", FOLDER.to_string()),
    ] {
        if !root.join(p).exists() {
            let (text, lines) = cut_below_header(&text, removed(p));
            if lines.iter().all(|l| !l.kept) {
                continue;
            }
            add(p, "project", why, text, lines, None);
        }
    }

    for (on, path, why) in [(o.claude, SKILL_PATHS[0], "Teaches Claude Code how to use the project's memory."), (o.codex || o.antigravity, SKILL_PATHS[1], "Teaches Codex and Antigravity the same.")] {
        if on {
            let (text, lines) = cut_below_header(SKILL, removed(path));
            let p = root.join(path);
            let before = if p.is_file() { Some(fsx::read_text(&resolve(root, &p)?)?) } else { None };
            add(path, "skill", why, text, lines, before);
        }
    }

    if o.instructions {
        for (path, why) in instruction_files(root, &mut notes) {
            let (text, lines) = cut(BLOCK, removed(&path));
            if lines.iter().all(|l| !l.kept) {
                continue;
            }
            let p = root.join(&path);
            let before = if p.is_file() { Some(fsx::read_text(&resolve(root, &p)?)?) } else { None };
            let after = with_block(before.as_deref(), &text).map_err(|e| e.with(vec![path.clone()]))?;
            add(&path, "instructions", &why, after, lines, before);
        }
    }

    for (on, path, why, prefix) in [
        (o.cursor, CURSOR_PATH, "Teaches Cursor how to use the project's memory.", Some(CURSOR_HEAD)),
        (o.copilot, ".github/copilot-instructions.md", "Teaches GitHub Copilot how to use the project's memory.", None),
        (o.gemini, "GEMINI.md", "Teaches Gemini CLI how to use the project's memory.", None),
    ] {
        // A file that already has our lines is kept up to date, chosen again or not.
        if on || std::fs::read_to_string(root.join(path)).is_ok_and(|t| block_of(&t).is_some()) {
            let (text, lines) = cut(BLOCK, removed(path));
            if lines.iter().all(|l| !l.kept) {
                continue;
            }
            let p = root.join(path);
            let before = if p.is_file() { Some(fsx::read_text(&resolve(root, &p)?)?) } else { None };
            let after = match (before.as_deref(), prefix) {
                (None, Some(hdr)) => format!("{hdr}{START}\n{}\n{END}\n", text.trim_end()),
                _ => with_block(before.as_deref(), &text).map_err(|e| e.with(vec![path.into()]))?,
            };
            add(path, "instructions", why, after, lines, before);
        }
    }

    let g = Git::open(root)?;
    let guard = guard_path(root);
    if o.key_guard {
        if let Some(p) = &guard {
            let text = guard_script();
            let lines = text.trim_end().lines().map(|l| LineView { text: l.into(), kept: true, removable: false }).collect();
            add(&fsx::rel(root, p), "guard", "Runs before each commit on this computer and stops it if it finds a key.", text, lines, std::fs::read_to_string(p).ok());
        }
    }

    files.retain(|f| f.action != "same");
    let remote = g.as_ref().and_then(|g| {
        let r = g.repo.find_remote("origin").ok()?;
        let u = r.url().ok()?.to_string();
        // Never show a login that may be part of the address.
        Some(match u.split_once("://") {
            Some((s, rest)) => format!("{s}://{}", rest.rsplit_once('@').map(|x| x.1).unwrap_or(rest)),
            None => u,
        })
    });
    let mut fp = String::new();
    for f in &files {
        fp.push_str(&format!("{}\0{}\0{}\0", f.path, f.before.as_deref().unwrap_or("\u{1}"), f.after.as_deref().unwrap_or("\u{1}")));
    }
    Ok(Plan { files, notes, remote, has_git: g.is_some(), git_program: git_program(), guard_available: guard.is_some(), fingerprint: fsx::hash(fp.as_bytes()) })
}

/// Copies files aside before anything is changed. Returns the backup folder.
pub fn backup(data: &Path, root: &Path, paths: &[String]) -> Result<Option<PathBuf>> {
    let dir = data.join("backups").join(format!("{}-{}", crate::entry::slug(&root.file_name().unwrap_or_default().to_string_lossy()), &crate::trust::key(root)[..6])).join(format!(
        "{}-{}",
        chrono::Local::now().format("%Y%m%d-%H%M%S"),
        fsx::random_hex(2)
    ));
    let mut any = false;
    for p in paths {
        let from = root.join(p);
        if !from.is_file() {
            continue;
        }
        // Files outside the project folder (the commit check) get a flat name.
        let to = if Path::new(p).is_absolute() || p.contains("..") { dir.join(from.file_name().unwrap_or_default()) } else { dir.join(p) };
        std::fs::create_dir_all(to.parent().unwrap())?;
        std::fs::copy(&from, &to)?;
        any = true;
    }
    Ok(any.then_some(dir))
}

pub struct Applied {
    pub changed: Vec<String>,
    pub backup: Option<PathBuf>,
    pub guards: BTreeMap<String, String>,
}

fn commit_plan(data: &Path, root: &Path, p: &Plan) -> Result<Applied> {
    let paths: Vec<String> = p.files.iter().map(|f| f.path.clone()).collect();
    let backup = backup(data, root, &paths)?;
    let mut done: Vec<&FilePlan> = vec![];
    for f in &p.files {
        let full = root.join(&f.path);
        let target = if full.exists() && f.group != "guard" { resolve(root, &full)? } else { full.clone() };
        let r = match (&f.before, &f.after) {
            (Some(b), Some(a)) => fsx::replace_if_same(&target, b.as_bytes(), a.as_bytes()),
            (None, Some(a)) => fsx::write_atomic(&target, a.as_bytes()),
            (_, None) => std::fs::remove_file(&target).map_err(Error::from),
        };
        if let Err(e) = r {
            // All or nothing: put back what we already changed.
            for d in done {
                let full = root.join(&d.path);
                match &d.before {
                    Some(b) => {
                        let _ = fsx::write_atomic(&full, b.as_bytes());
                    }
                    None => {
                        let _ = std::fs::remove_file(&full);
                    }
                }
            }
            return Err(e);
        }
        #[cfg(unix)]
        if f.group == "guard" && f.after.is_some() {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&full, std::fs::Permissions::from_mode(0o755));
        }
        done.push(f);
    }
    let mut guards = BTreeMap::new();
    for f in &p.files {
        match (f.group, &f.after) {
            ("skill", Some(a)) => {
                guards.insert(f.path.clone(), a.clone());
            }
            ("instructions", Some(a)) => {
                if let Some(b) = block_of(a) {
                    guards.insert(f.path.clone(), b);
                }
            }
            _ => {}
        }
    }
    Ok(Applied { changed: paths, backup, guards })
}

pub fn install(data: &Path, root: &Path, o: &Options, fingerprint: &str) -> Result<Applied> {
    let p = plan(root, o)?;
    if p.fingerprint != fingerprint {
        return Err(Error::new("changed-meanwhile", "A file changed since the preview. Please look at the new preview first."));
    }
    if let Some(x) = crate::secrets::scan(&o.first_task).first() {
        return Err(Error::new("secret", format!("The first task seems to contain a password or key ({}).", x.masked)));
    }
    for f in &p.files {
        let kept: String = f.lines.iter().filter(|l| l.kept).map(|l| l.text.as_str()).collect::<Vec<_>>().join("\n");
        let s = crate::secrets::scan(&kept);
        if let Some(x) = s.first() {
            return Err(Error::new("secret", format!("{} seems to contain a password or key ({}).", f.path, x.masked)));
        }
    }
    let a = commit_plan(data, root, &p)?;
    if o.private {
        set_private(root, true)?;
    }
    Ok(a)
}

/// Hides `niobium/` from Git on this computer only, without a trace in the project.
pub fn set_private(root: &Path, on: bool) -> Result<()> {
    let Some(g) = Git::open(root)? else { return Ok(()) };
    let p = g.repo.commondir().join("info").join("exclude");
    let line = format!("/{}", g.notes());
    let t = std::fs::read_to_string(&p).unwrap_or_default();
    let has = t.lines().any(|l| l.trim() == line);
    if on && !has {
        let sep = if t.is_empty() || t.ends_with('\n') { "" } else { "\n" };
        fsx::write_atomic(&p, format!("{t}{sep}{line}\n").as_bytes())?;
    } else if !on && has {
        fsx::write_atomic(&p, t.split_inclusive('\n').filter(|l| l.trim() != line).collect::<String>().as_bytes())?;
    }
    Ok(())
}

/// What leaves the project when the agent instructions are removed. `niobium/` stays.
pub fn uninstall_plan(root: &Path, guards: &BTreeMap<String, String>) -> Result<Plan> {
    let mut files: Vec<FilePlan> = vec![];
    let mut notes = vec![];
    let view = |t: &str| t.trim_end().lines().map(|l| LineView { text: l.into(), kept: false, removable: false }).collect::<Vec<_>>();
    for p in SKILL_PATHS {
        let full = root.join(p);
        if full.is_file() {
            let target = resolve(root, &full)?;
            let t = fsx::read_text(&target)?;
            let known = guards.get(p).map(String::as_str).unwrap_or(SKILL);
            let edited = t.replace("\r\n", "\n") != known;
            files.push(FilePlan { path: p.into(), group: "skill", action: "delete", why: "The skill file added by Niobium.".into(), lines: view(&t), edited, before: Some(t), after: None });
        }
    }
    let mut seen = vec![];
    for p in INSTRUCTION_FILES {
        let Some(full) = actual(root, p) else { continue };
        let Ok(target) = resolve(root, &full) else { continue };
        let real = target.canonicalize()?;
        if seen.contains(&real) {
            continue;
        }
        seen.push(real);
        let Ok(t) = fsx::read_text(&target) else { continue };
        let rel = fsx::rel(root, &full);
        let after = match without_block(&t) {
            Ok(a) => a,
            Err(_) => {
                notes.push(format!("The markers in {rel} are damaged. Please remove the Niobium lines there by hand."));
                continue;
            }
        };
        if after.as_deref() == Some(t.as_str()) {
            continue;
        }
        let after = after.filter(|a| !(p == CURSOR_PATH && a.replace("\r\n", "\n").trim() == CURSOR_HEAD.trim()));
        let block = block_of(&t).unwrap_or_default();
        let known = guards.get(&rel).cloned().unwrap_or(format!("{START}\n{}\n{END}", BLOCK.trim_end()));
        files.push(FilePlan {
            path: rel,
            group: "instructions",
            action: if after.is_none() { "delete" } else { "remove-lines" },
            why: if after.is_none() { "This file holds nothing but the Niobium lines.".into() } else { "Only these lines go. The rest of your file stays exactly as it is.".to_string() },
            edited: block != known,
            lines: view(&block),
            before: Some(t),
            after,
        });
    }
    if let Some(p) = guard_path(root) {
        if let Ok(t) = std::fs::read_to_string(&p) {
            files.push(FilePlan {
                path: fsx::rel(root, &p),
                group: "guard",
                action: "delete",
                why: "The check that looks for keys before a commit.".into(),
                edited: t != guard_script(),
                lines: view(&t),
                before: Some(t),
                after: None,
            });
        }
    }
    let mut fp = String::new();
    for f in &files {
        fp.push_str(&format!("{}\0{}\0", f.path, f.before.as_deref().unwrap_or("")));
    }
    Ok(Plan { files, notes, remote: None, has_git: Git::open(root)?.is_some(), git_program: true, guard_available: false, fingerprint: fsx::hash(fp.as_bytes()) })
}

pub fn uninstall(data: &Path, root: &Path, guards: &BTreeMap<String, String>, fingerprint: &str, keep: &[String]) -> Result<Applied> {
    let mut p = uninstall_plan(root, guards)?;
    if p.fingerprint != fingerprint {
        return Err(Error::new("changed-meanwhile", "A file changed since the preview. Please look at the new preview first."));
    }
    p.files.retain(|f| !keep.contains(&f.path));
    let a = commit_plan(data, root, &p)?;
    for d in [".claude/skills/niobium-context", ".claude/skills", ".claude", ".agents/skills/niobium-context", ".agents/skills", ".agents", ".cursor/rules", ".cursor", ".github"] {
        let _ = std::fs::remove_dir(root.join(d)); // Only succeeds when empty.
    }
    Ok(a)
}
