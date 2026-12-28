#![allow(dead_code)]
use niobium_core::{api, project::App};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::process::Command;

pub struct World {
    pub _tmp: tempfile::TempDir,
    pub root: PathBuf,
    pub app: App,
}

impl World {
    /// An empty folder and a fresh app.
    pub fn bare() -> World {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path().canonicalize().unwrap().join("my app");
        std::fs::create_dir_all(&root).unwrap();
        let app = App::new(tmp.path().join("data"));
        World { _tmp: tmp, root, app }
    }
    /// A Git project with one file.
    pub fn git() -> World {
        let w = World::bare();
        w.sh(&["init", "-q", "-b", "main"]);
        // The same on every computer. One test covers the line endings of Windows.
        w.sh(&["config", "core.autocrlf", "false"]);
        w.write("src/app.txt", "app\n");
        w.write("README.md", "# My app\n\nA small tool for tests. It does little.\n");
        w.agent_commit("base");
        w
    }
    /// A Git project with Niobium installed.
    pub fn ready() -> World {
        let w = World::git();
        w.install(json!({ "name": "My App", "about": "a test", "rules": ["Never touch `src/login/`"] }));
        w
    }
    pub fn call(&self, cmd: &str, mut a: Value) -> Result<Value, niobium_core::error::Error> {
        a["path"] = json!(self.root.to_string_lossy());
        api::handle(&self.app, cmd, &a)
    }
    pub fn ok(&self, cmd: &str, a: Value) -> Value {
        self.call(cmd, a).unwrap_or_else(|e| panic!("{cmd}: {e:?}"))
    }
    pub fn err(&self, cmd: &str, a: Value) -> niobium_core::error::Error {
        self.call(cmd, a).expect_err(cmd)
    }
    pub fn install(&self, o: Value) -> Value {
        let p = self.ok("install_plan", json!({ "options": o }));
        self.ok("install", json!({ "options": o, "fingerprint": p["fingerprint"] }))
    }
    pub fn write(&self, p: &str, t: &str) {
        let f = self.root.join(p);
        std::fs::create_dir_all(f.parent().unwrap()).unwrap();
        std::fs::write(f, t).unwrap();
    }
    pub fn read(&self, p: &str) -> String {
        std::fs::read_to_string(self.root.join(p)).unwrap_or_else(|_| panic!("{p} missing"))
    }
    pub fn has(&self, p: &str) -> bool {
        self.root.join(p).exists()
    }
    /// The real Git program, the way an agent uses it.
    pub fn try_sh(&self, args: &[&str]) -> (bool, String) {
        let o = Command::new("git")
            .args(["-c", "user.name=Agent", "-c", "user.email=agent@test", "-c", "commit.gpgsign=false"])
            .args(args)
            .current_dir(&self.root)
            .env("GIT_CONFIG_GLOBAL", if cfg!(windows) { "NUL" } else { "/dev/null" })
            .output()
            .unwrap();
        (o.status.success(), format!("{}{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr)))
    }
    pub fn sh(&self, args: &[&str]) -> String {
        let (ok, out) = self.try_sh(args);
        assert!(ok, "git {args:?}: {out}");
        // Git for Windows explains line endings here, which isn't an answer.
        out.lines().filter(|l| !l.starts_with("warning: in the working copy")).collect::<Vec<_>>().join("\n").trim().to_string()
    }
    pub fn agent_commit(&self, msg: &str) -> String {
        self.sh(&["add", "-A"]);
        self.sh(&["commit", "-q", "-m", msg]);
        self.sh(&["rev-parse", "HEAD"])
    }
    /// What the skill asks for: code, entry and STATE.md in one commit.
    pub fn agent_change(&self, id: &str, task: &str, files: &[(&str, &str)]) -> String {
        for (p, t) in files {
            self.write(p, t);
        }
        self.write(
            &format!("niobium/changes/{id}.md"),
            &format!("---\nniobium: 1\nid: {id}\ntitle: Change {id}\ntask: {task}\nagent: claude-code\nstatus: needs-check\n---\n## What changed\nThing {id}\n\n## How to check\n1. Look\n"),
        );
        self.write("niobium/STATE.md", &format!("---\nproject: My App\nabout: a test\nupdated: {id}\n---\n## Where we are\nAfter {id}\n"));
        self.agent_commit(&format!("Do {id}\n\nNiobium-ID: {id}"))
    }
    pub fn task(&self, id: &str, title: &str) {
        self.write(&format!("niobium/roadmap/{id}.md"), &format!("---\nid: {id}\ntitle: {title}\nsize: S\ntype: ui\nstatus: todo\norder: 10\n---\n## Done when\nIt works\n"));
    }
    pub fn snap(&self) -> Value {
        self.ok("snapshot", json!({}))
    }
    pub fn entry(&self, id: &str) -> Value {
        self.snap()["entries"].as_array().unwrap().iter().find(|e| e["id"] == id).unwrap_or_else(|| panic!("no entry {id}")).clone()
    }
    pub fn commits(&self) -> usize {
        self.sh(&["rev-list", "--count", "HEAD"]).parse().unwrap()
    }
    pub fn clean(&self) {
        // Notes wait for the agent's commit: the app adds none for them.
        let left: Vec<String> = self.sh(&["status", "--porcelain"]).lines().filter(|l| !l.contains("niobium/")).map(String::from).collect();
        assert_eq!(left, Vec::<String>::new(), "the project should have nothing unsaved");
    }
}

/// Every file and its bytes, without `.git`.
pub fn picture(root: &Path) -> std::collections::BTreeMap<String, Vec<u8>> {
    fn go(d: &Path, root: &Path, m: &mut std::collections::BTreeMap<String, Vec<u8>>) {
        for f in std::fs::read_dir(d).unwrap().flatten() {
            let p = f.path();
            if p.file_name().unwrap() == ".git" {
                continue;
            }
            if p.is_dir() {
                go(&p, root, m);
            } else {
                m.insert(p.strip_prefix(root).unwrap().to_string_lossy().replace('\\', "/"), std::fs::read(&p).unwrap());
            }
        }
    }
    let mut m = Default::default();
    go(root, root, &mut m);
    m
}
