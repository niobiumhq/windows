//! Starting other Windows programs for the app.
//!
//! Nothing that comes from a project is ever read as part of a command. A folder
//! or a name travels as a value in the environment, never as text in a script or
//! on a command line.
use crate::error::{Error, Result};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

const NO_WINDOW: u32 = 0x0800_0000;

fn system32(file: &str) -> PathBuf {
    PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_else(|| "C:\\Windows".into())).join("System32").join(file)
}

/// What Settings offers under "Open agent in one click", started in the project folder.
pub fn open_tool(tool: &str, root: &Path) -> Result<Command> {
    let mut c = Command::new(system32("cmd.exe"));
    match tool {
        "VS Code" | "Cursor" | "Antigravity" => {
            let program = match tool {
                "VS Code" => "code",
                "Cursor" => "cursor",
                _ => "antigravity",
            };
            // A folder name cannot hold a quote mark, so it stays one value inside these.
            c.raw_arg(format!("/C {program} \"%NIOBIUM_DIR%\"")).env("NIOBIUM_DIR", root).creation_flags(NO_WINDOW);
        }
        "Claude Code" | "Codex" | "Gemini CLI" | "Terminal" => {
            let (title, run) = match tool {
                "Claude Code" => ("Claude Code", " -Command claude"),
                "Codex" => ("Codex", " -Command codex"),
                "Gemini CLI" => ("Gemini CLI", " -Command gemini"),
                _ => ("", ""),
            };
            c.raw_arg(format!("/C start \"{title}\" \"%NIOBIUM_SHELL%\" -NoExit{run}")).env("NIOBIUM_SHELL", system32("WindowsPowerShell\\v1.0\\powershell.exe"));
        }
        _ => return Err(Error::new("tool", format!("Unknown tool: {tool}."))),
    }
    // Windows looks for programs in the current folder first, and that folder is the
    // project. Without this, a `code.cmd` that came with a project would be run.
    c.current_dir(root).env("NoDefaultCurrentDirectoryInExePath", "1");
    Ok(c)
}

/// The script never changes. The title and text are read from the environment.
const TOAST: &str = "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; \
    [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; \
    $xml = New-Object Windows.Data.Xml.Dom.XmlDocument; \
    $xml.LoadXml('<toast><visual><binding template=\"ToastText02\"><text id=\"1\"></text><text id=\"2\"></text></binding></visual></toast>'); \
    $text = $xml.GetElementsByTagName('text'); \
    [void]$text.Item(0).AppendChild($xml.CreateTextNode($env:NIOBIUM_TITLE)); \
    [void]$text.Item(1).AppendChild($xml.CreateTextNode($env:NIOBIUM_BODY)); ";

/// The last line of a notification: put it on the screen. Windows only shows it
/// under the name the installer registered, the `identifier` in tauri.conf.json.
pub const SHOW: &str = "$toast = [Windows.UI.Notifications.ToastNotification]::new($xml); \
    [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('io.github.niobiumhq.windows').Show($toast)";

/// One line of ordinary text, short enough for the environment and legal in XML.
fn one_line(text: &str) -> String {
    text.chars().map(|c| if c == '\n' || c == '\r' || c == '\t' { ' ' } else { c }).filter(|c| !c.is_control() && !matches!(c, '\u{fffe}' | '\u{ffff}')).take(200).collect()
}

/// A Windows notification. `last` is what to do with the finished message, normally [`SHOW`].
pub fn notification(title: &str, body: &str, last: &str) -> Command {
    let mut c = Command::new(system32("WindowsPowerShell\\v1.0\\powershell.exe"));
    c.args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &format!("{TOAST}{last}")]).env("NIOBIUM_TITLE", one_line(title)).env("NIOBIUM_BODY", one_line(body)).creation_flags(NO_WINDOW);
    c
}

/// How much larger to draw the app, so it can be read on a television or a 4K
/// screen without Windows scaling. `width` and `height` are the window as Windows
/// counts it, after its own scaling. `chosen` is what the person picked, if anything.
pub fn zoom(width: f64, height: f64, chosen: Option<f64>) -> f64 {
    // The smallest page the layout is made for must still fit.
    let room = (width / 640.0).min(height / 480.0).max(1.0);
    let wanted = chosen.unwrap_or_else(|| ((width / 1920.0).min(height / 1080.0) * 4.0).floor() / 4.0);
    wanted.clamp(1.0, 2.0).min(room)
}
