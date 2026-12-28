//! One door for the user interface. The desktop app and the development
//! bridge both call `handle`, so tests exercise exactly what ships.
use crate::error::{Error, Result};
use crate::project::App;
use crate::{fsx, git::Git, installer, secrets, share};
use base64::Engine;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Known {
    root: String,
    name: String,
    opened: String,
}

fn known_file(app: &App) -> PathBuf {
    app.data.join("projects.json")
}
fn known(app: &App) -> Vec<Known> {
    std::fs::read(known_file(app)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}
/// The folder of a project the person has opened before. Nothing else.
pub fn opened(app: &App, path: &str) -> Result<PathBuf> {
    known(app).into_iter().map(|k| PathBuf::from(k.root)).find(|r| r == Path::new(path) && r.is_dir()).ok_or_else(|| Error::new("gone", "This project folder has moved or was deleted."))
}
fn remember(app: &App, root: &Path, name: &str) -> Result<()> {
    let r = root.to_string_lossy().to_string();
    let mut k = known(app);
    k.retain(|p| p.root != r);
    k.insert(0, Known { root: r, name: name.into(), opened: crate::entry::now_stamp() });
    k.truncate(30);
    fsx::write_atomic(&known_file(app), &serde_json::to_vec_pretty(&k).unwrap())
}

struct Args<'a>(&'a Value);
impl Args<'_> {
    fn s(&self, k: &str) -> String {
        self.0[k].as_str().unwrap_or_default().to_string()
    }
    fn opt(&self, k: &str) -> Option<&str> {
        self.0[k].as_str()
    }
    fn b(&self, k: &str) -> bool {
        self.0[k].as_bool().unwrap_or(false)
    }
    fn get<T: DeserializeOwned>(&self, k: &str) -> Result<T> {
        serde_json::from_value(self.0[k].clone()).map_err(|e| Error::new("bad-request", format!("The app sent an unexpected {k}: {e}")))
    }
    fn root(&self) -> Result<PathBuf> {
        let p = PathBuf::from(self.s("path"));
        if !p.is_absolute() {
            return Err(Error::new("bad-request", "Choose a folder first."));
        }
        if !p.is_dir() {
            return Err(Error::new("gone", "This project folder has moved or was deleted."));
        }
        Ok(p)
    }
}

fn ok<T: Serialize>(v: T) -> Result<Value> {
    serde_json::to_value(v).map_err(|e| Error::new("internal", e.to_string()))
}

const IGNORE: &str = "# Files that don't belong in the project's history\nnode_modules/\n.venv/\nvenv/\n__pycache__/\ntarget/\ndist/\nbuild/\n.next/\n.env\n.env.*\n!.env.example\n*.log\n.DS_Store\nThumbs.db\n";

/// Starts a history for a project that has none. Only called after the human said yes.
fn start_history(root: &Path) -> Result<Value> {
    if Git::open(root)?.is_some() {
        return Err(Error::new("already", "This project already has a history."));
    }
    let wrote_ignore = !root.join(".gitignore").exists();
    if wrote_ignore {
        fsx::write_atomic(&root.join(".gitignore"), IGNORE.as_bytes())?;
    }
    let mut o = git2::RepositoryInitOptions::new();
    o.initial_head("main")?;
    git2::Repository::init_opts(root, &o)?;
    let g = Git::open(root)?.unwrap();
    let mut left_out = vec![];
    let files: Vec<String> = g
        .unsaved(true)?
        .into_iter()
        .filter(|f| {
            let p = root.join(f);
            let big = std::fs::metadata(&p).map(|m| m.len() > crate::git::TOO_LARGE).unwrap_or(true);
            let secret = !big && std::fs::read(&p).map(|b| !secrets::scan_bytes(&b).is_empty()).unwrap_or(false);
            if big || secret {
                left_out.push(json!({ "file": f, "why": if big { "very large" } else { "seems to contain a password or key" } }));
            }
            !(big || secret)
        })
        .collect();
    g.commit_only(&files, "First snapshot\n\nNiobium-App: history\n")?;
    Ok(json!({ "files": files.len(), "left_out": left_out, "wrote_ignore": wrote_ignore }))
}

pub fn handle(app: &App, cmd: &str, args: &Value) -> Result<Value> {
    let a = Args(args);
    match cmd {
        "boot" => {
            // Remove any legacy Habit Garden sample entries and folder.
            let samples_dir = app.data.join("samples");
            if samples_dir.is_dir() {
                let _ = std::fs::remove_dir_all(&samples_dir);
            }
            let mut k = known(app);
            let before = k.len();
            k.retain(|p| {
                let low = p.root.to_lowercase().replace('\\', "/");
                !(low.contains("/samples/habit garden") || p.name.starts_with("Habit Garden"))
            });
            if k.len() != before {
                let _ = fsx::write_atomic(&known_file(app), &serde_json::to_vec_pretty(&k).unwrap());
            }
            let projects: Vec<Value> = k.iter().map(|p| json!({ "root": p.root, "name": p.name, "opened": p.opened, "exists": Path::new(&p.root).is_dir() })).collect();
            let settings: Value = std::fs::read(app.data.join("settings.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(json!({}));
            ok(json!({ "projects": projects, "settings": settings, "version": env!("CARGO_PKG_VERSION"), "os": std::env::consts::OS }))
        }
        "save_settings" => {
            if !args["settings"].is_object() {
                return Err(Error::new("bad-request", "Settings were not readable."));
            }
            fsx::write_atomic(&app.data.join("settings.json"), &serde_json::to_vec_pretty(&args["settings"]).unwrap())?;
            ok(true)
        }
        "forget" => {
            let r = a.s("path");
            let mut k = known(app);
            k.retain(|p| p.root != r);
            fsx::write_atomic(&known_file(app), &serde_json::to_vec_pretty(&k).unwrap())?;
            ok(true)
        }

        // Onboarding
        "inspect" => {
            let r = a.root()?;
            let g = Git::open(&r)?;
            let s = app.snapshot(&r)?;
            ok(json!({
                "root": r.to_string_lossy(),
                "name": r.file_name().unwrap_or_default().to_string_lossy(),
                "tracked": s.tracked, "approved": s.approved,
                "has_git": g.is_some(), "git": s.git,
                "git_program": installer::git_program(),
                "about": share::guess_about(&r),
                "detected_tools": installer::detect_tools(&r),
            }))
        }
        "start_history" => start_history(&a.root()?),
        "install_plan" => ok(installer::plan(&a.root()?, &a.get("options")?)?),
        "install" => {
            let r = a.root()?;
            let o: installer::Options = a.get("options")?;
            let before_rec = app.record(&r);
            let was_approved = before_rec.approved && before_rec.since.is_some();
            // Files the user was already editing are not committed for them.
            let dirty = Git::open(&r)?.map(|g| g.unsaved(true)).transpose()?.unwrap_or_default();
            let x = installer::install(&app.data, &r, &o, &a.s("fingerprint"))?;
            app.approve(&r)?;
            if !o.first_task.trim().is_empty() && !app.entries(&r)?.iter().any(|e| e.title == o.first_task.trim()) {
                app.add_task(&r, &o.first_task, "", "M", "logic", false)?;
            }
            let commit: Vec<String> = x.changed.iter().filter(|p| !dirty.contains(p) && !Path::new(p).is_absolute() && !p.contains(".git/")).cloned().collect();
            if let Some(g) = Git::open(&r)? {
                g.commit_only(&commit, "Start using Niobium\n\nNiobium-App: setup\n")?;
                if !was_approved {
                    let since = g.head()?.map(|h| h.id().to_string());
                    app.change_record(&r, |rec| rec.since = since)?;
                }
            }
            ok(json!({ "changed": x.changed, "backup": x.backup }))
        }
        "review" => ok(app.review(&a.root()?)?),
        "approve" => {
            app.approve(&a.root()?)?;
            ok(true)
        }
        "uninstall_plan" => {
            let r = a.root()?;
            ok(installer::uninstall_plan(&r, &app.record(&r).guards)?)
        }
        "uninstall" => {
            let r = a.root()?;
            // Files the person never saved stay out of history, also ones Git has never seen.
            let dirty = Git::open(&r)?.map(|g| g.unsaved(true)).transpose()?.unwrap_or_default();
            let guards = app.record(&r).guards;
            let keep: Vec<String> = a.get("keep")?;
            let x = installer::uninstall(&app.data, &r, &guards, &a.s("fingerprint"), &keep)?;
            app.change_record(&r, |rec| rec.guards.retain(|p, _| !x.changed.contains(p)))?;
            let commit: Vec<String> = x.changed.iter().filter(|p| !dirty.contains(p) && !Path::new(p).is_absolute() && !p.contains(".git/")).cloned().collect();
            if let Some(g) = Git::open(&r)? {
                g.commit_only(&commit, "Remove the Niobium agent instructions\n\nNiobium-App: setup\n")?;
            }
            ok(json!({ "changed": x.changed, "backup": x.backup }))
        }
        "delete_data" => ok(app.delete_data(&a.root()?, &a.s("confirm"))?),

        // Reading
        "open" => {
            let r = a.root()?;
            let s = app.snapshot(&r)?;
            if s.tracked && s.approved {
                remember(app, &r, &s.name)?;
                let away = app.away(&r)?;
                return ok(json!({ "snapshot": s, "away": away }));
            }
            ok(json!({ "snapshot": s, "away": [] }))
        }
        "snapshot" => ok(app.snapshot(&a.root()?)?),
        "revision" => ok(app.revision(&a.root()?)),
        "audit" => ok(app.audit(&a.root()?)?),
        "files" => ok(app.files(&a.root()?)?),
        "file_story" => ok(app.file_story(&a.root()?, &a.s("file"))?),
        "proof_files" => ok(app.proof_files(&a.root()?, &a.s("id"))?),
        "proof" => {
            let rel = a.s("file");
            if !rel.starts_with("niobium/proof/") {
                return Err(Error::new("unsafe-path", "Only files in the proof folder can be shown."));
            }
            let p = fsx::safe_join(&a.root()?, &rel)?;
            let b = std::fs::read(&p)?;
            let ext = rel.rsplit('.').next().unwrap_or("").to_lowercase();
            let mime = match ext.as_str() {
                "png" => "image/png",
                "jpg" | "jpeg" => "image/jpeg",
                "webp" => "image/webp",
                "gif" => "image/gif",
                _ => "",
            };
            if mime.is_empty() {
                let binary = b.iter().take(4000).any(|x| *x == 0);
                let t: String = String::from_utf8_lossy(&b).chars().take(200_000).collect();
                return ok(json!({ "kind": if binary { "other" } else { "text" }, "text": if binary { String::new() } else { secrets::redact(&t) } }));
            }
            ok(json!({ "kind": "image", "url": format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(b)) }))
        }

        // The loop
        "verdict" => ok(app.verdict(&a.root()?, &a.s("id"), a.b("works"), &a.s("reason"), &a.s("instead"))?),
        "recheck" => ok(app.recheck(&a.root()?, &a.s("id"))?),
        "still_works" => {
            app.still_works(&a.root()?, &a.s("id"))?;
            ok(true)
        }
        "decide" => ok(app.decide(&a.root()?, &a.s("id"), &a.s("choice"), &a.s("why"))?),
        "reopen_decision" => ok(app.reopen_decision(&a.root()?, &a.s("id"))?),
        "add_note" => ok(app.add_note(&a.root()?, &a.s("text"), &a.s("about"))?),
        "add_task" => ok(app.add_task(&a.root()?, &a.s("title"), &a.s("detail"), &a.s("size"), &a.s("type"), a.b("first"))?),
        "edit_task" => ok(app.edit_task(&a.root()?, &a.s("id"), a.opt("title"), a.opt("size"), a.opt("type"), a.opt("status"))?),
        "reorder" => ok(app.reorder(&a.root()?, &a.get::<Vec<String>>("ids")?)?),
        "delete_entry" => ok(app.delete_entry(&a.root()?, &a.s("id"))?),
        "prune_done" => ok(app.prune_done(&a.root()?, args["days"].as_i64().unwrap_or(14))?),
        "set_rules" => ok(app.set_rules(&a.root()?, &a.get::<Vec<String>>("rules")?)?),
        "attach_proof" => {
            let b = base64::engine::general_purpose::STANDARD.decode(a.s("data")).map_err(|_| Error::new("bad-request", "That file didn't arrive in one piece."))?;
            ok(app.attach_proof(&a.root()?, &a.s("id"), &a.s("name"), &b)?)
        }
        "take_back" => {
            app.take_back(&a.s("token"))?;
            ok(true)
        }

        // Safety
        "undo_plan" => ok(app.undo_plan(&a.root()?, &a.s("id"), a.b("redo"))?),
        "undo" => {
            app.undo(&a.root()?, &a.s("id"), a.b("redo"))?;
            ok(true)
        }
        "save_work" => {
            app.save_work(&a.root()?, &a.s("title"), &a.s("id"))?;
            ok(true)
        }
        "resolve_guard" => {
            app.resolve_guard(&a.root()?, &a.s("file"), a.b("keep"))?;
            ok(true)
        }
        "dismiss" => {
            app.dismiss(&a.root()?, &a.s("key"))?;
            ok(true)
        }
        "hide_secret" => ok(app.hide_secret(&a.root()?, &a.s("id"))?),
        "git_sync" => {
            let r = a.root()?;
            let mut pull = std::process::Command::new("git");
            pull.args(["pull", "--no-rebase", "--no-edit"]).current_dir(&r);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                pull.creation_flags(0x0800_0000);
            }
            let out = pull.output().map_err(|e| Error::new("git", format!("Couldn't run Git: {e}")))?;
            if !out.status.success() {
                let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
                return Err(Error::new("git", if msg.is_empty() { "Couldn't pull updates from Git.".into() } else { msg }));
            }
            let mut push = std::process::Command::new("git");
            push.args(["push"]).current_dir(&r);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                push.creation_flags(0x0800_0000);
            }
            let out2 = push.output().map_err(|e| Error::new("git", format!("Couldn't run Git: {e}")))?;
            if !out2.status.success() {
                let msg = String::from_utf8_lossy(&out2.stderr).trim().to_string();
                return Err(Error::new("git", if msg.is_empty() { "Couldn't send your notes with Git.".into() } else { msg }));
            }
            ok(true)
        }

        // Sharing
        "passport" => ok(app.passport(&a.root()?, &a.get("parts")?)?),
        "start_prompt" => ok(share::start_prompt(&app.snapshot(&a.root()?)?, &a.s("id"))?),
        "helper_prompt" => ok(share::helper_prompt(&a.s("kind"), &a.s("detail"))?),
        "film" => ok(share::film(&app.snapshot(&a.root()?)?)?),
        _ => Err(Error::new("unknown", format!("Unknown command {cmd}."))),
    }
}
