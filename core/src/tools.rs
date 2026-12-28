//! Which AI coding tools are on this computer. Only looks whether files exist,
//! never starts anything and never looks inside the project folder.
use serde::Serialize;
use std::path::{Path, PathBuf};

/// One tool, however it was installed: its app and its command line count as one.
#[derive(Debug, Serialize, PartialEq)]
pub struct Installed {
    pub id: &'static str,
    pub app: bool,
    pub cli: bool,
}

/// The folders to look in. Tests point these at a made-up computer.
#[derive(Debug, Default)]
pub struct Machine {
    pub path: Vec<PathBuf>,
    pub home: PathBuf,
    pub local: PathBuf,
    pub roaming: PathBuf,
    pub programs: PathBuf,
}

impl Machine {
    pub fn this() -> Self {
        let var = |name: &str| std::env::var_os(name).map(PathBuf::from).unwrap_or_default();
        // A relative entry in PATH would mean "inside whatever folder is current".
        let path = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).filter(|d| d.is_absolute()).collect()).unwrap_or_default();
        Machine { path, home: var("USERPROFILE"), local: var("LOCALAPPDATA"), roaming: var("APPDATA"), programs: var("ProgramFiles") }
    }

    fn command(&self, name: &str) -> bool {
        let mut folders = self.path.clone();
        // Where installers put commands, also when PATH wasn't refreshed yet.
        folders.extend([self.home.join(".local/bin"), self.roaming.join("npm"), self.local.join("agy/bin")]);
        folders.iter().filter(|f| f.is_absolute()).any(|f| ["exe", "cmd", "bat"].iter().any(|x| f.join(format!("{name}.{x}")).is_file()))
    }

    fn file(&self, base: &Path, rest: &str) -> bool {
        base.is_absolute() && base.join(rest).exists()
    }

    /// A folder whose name begins like this, as Microsoft Store apps and extensions do.
    fn starts(&self, base: PathBuf, prefix: &str) -> bool {
        base.is_absolute() && std::fs::read_dir(base).is_ok_and(|d| d.flatten().any(|e| e.file_name().to_string_lossy().to_lowercase().starts_with(prefix)))
    }
}

pub fn installed(m: &Machine) -> Vec<Installed> {
    let store = || m.local.join("Packages");
    [
        ("claude", m.starts(store(), "claude_") || m.file(&m.local, "AnthropicClaude"), m.command("claude")),
        ("codex", m.starts(store(), "openai.codex_") || m.file(&m.local, "Programs/Codex/Codex.exe"), m.command("codex")),
        ("antigravity", m.file(&m.local, "Programs/antigravity/Antigravity.exe") || m.file(&m.programs, "Antigravity/Antigravity.exe"), m.command("agy")),
        ("cursor", m.file(&m.local, "Programs/cursor/Cursor.exe") || m.file(&m.programs, "cursor/Cursor.exe"), m.command("cursor-agent")),
        ("copilot", m.starts(m.home.join(".vscode/extensions"), "github.copilot"), m.command("copilot")),
        ("gemini", false, m.command("gemini")),
    ]
    .into_iter()
    .filter(|(_, app, cli)| *app || *cli)
    .map(|(id, app, cli)| Installed { id, app, cli })
    .collect()
}
