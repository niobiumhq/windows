//! The desktop shell: one window, a few native dialogs and one command that
//! passes everything else to the core.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::Engine;
use niobium_core::{api, error::Error, project::App};
use serde_json::{json, Value};
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    window::Color,
    AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_opener::OpenerExt;

const QUICK: &str = "Ctrl+Alt+N";
static MINIMIZE_TO_TRAY: AtomicBool = AtomicBool::new(true);

/// The only thing the interface can ask for.
#[tauri::command]
async fn call(app: AppHandle, cmd: String, args: Value) -> Result<Value, Error> {
    tauri::async_runtime::spawn_blocking(move || match cmd.as_str() {
        "pick_folder" => Ok(json!(app.dialog().file().set_title("Choose your project folder").blocking_pick_folder().and_then(|p| p.into_path().ok()))),
        "save_file" => save_file(&app, &args),
        "reveal" => {
            let root = api::opened(&app.state::<Arc<App>>(), args["path"].as_str().unwrap_or(""))?;
            app.opener().open_path(root.to_string_lossy(), None::<&str>).map_err(plain)?;
            Ok(json!(true))
        }
        "open_url" => {
            let url = args["url"].as_str().and_then(|u| Url::parse(u).ok()).filter(|u| u.scheme() == "https");
            let url = url.ok_or_else(|| Error::new("link", "Only secure web links can be opened."))?;
            app.opener().open_url(url.as_str(), None::<&str>).map_err(plain)?;
            Ok(json!(true))
        }
        "launch_agent" => launch_agent(&app, &args),
        "notify" => send_notification(&args),
        "shell_settings" => shell_settings(&app, &args["settings"]),
        "hide_quick" => {
            if let Some(w) = app.get_webview_window("quick") {
                let _ = w.hide();
            }
            Ok(json!(true))
        }
        "ready" => ready(&app, &args),
        _ => api::handle(&app.state::<Arc<App>>(), &cmd, &args),
    })
    .await
    .unwrap_or_else(|_| Err(Error::new("crash", "Something unexpected happened. Nothing else was changed. Please try again.")))
}

fn plain(e: impl std::fmt::Display) -> Error {
    Error::new("system", format!("Windows couldn't do that: {e}"))
}

fn launch_agent(app: &AppHandle, args: &Value) -> Result<Value, Error> {
    let root = api::opened(&app.state::<Arc<App>>(), args["path"].as_str().unwrap_or(""))?;
    let tool = args["tool"].as_str().unwrap_or("").trim();
    if tool.is_empty() {
        return Err(Error::new("tool", "Choose your AI tool in Settings first."));
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let dir = root.to_string_lossy().to_string();
        let spawn_cmd = |program: &str, cmd_args: &[&str]| {
            std::process::Command::new(program)
                .args(cmd_args)
                .current_dir(&root)
                .creation_flags(0x0800_0000)
                .spawn()
        };
        let res = match tool {
            "VS Code" => spawn_cmd("cmd", &["/C", "code", &dir]),
            "Cursor" => spawn_cmd("cmd", &["/C", "cursor", &dir]),
            "Antigravity" => spawn_cmd("cmd", &["/C", "antigravity", &dir]),
            "Claude Code" => std::process::Command::new("cmd").args(["/C", "start", "Claude Code", "powershell", "-NoExit", "-Command", "claude"]).current_dir(&root).spawn(),
            "Codex" => std::process::Command::new("cmd").args(["/C", "start", "Codex", "powershell", "-NoExit", "-Command", "codex"]).current_dir(&root).spawn(),
            "Terminal" => std::process::Command::new("cmd").args(["/C", "start", "powershell", "-NoExit"]).current_dir(&root).spawn(),
            _ => return Err(Error::new("tool", format!("Unknown tool: {tool}."))),
        };
        res.map_err(|_| Error::new("tool", format!("Couldn't open {tool}. Check that it is installed on this computer.")))?;
    }
    #[cfg(not(windows))]
    {
        let _ = (root, tool);
    }
    Ok(json!(true))
}

fn send_notification(args: &Value) -> Result<Value, Error> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let title = args["title"].as_str().unwrap_or("Niobium").replace('\'', "''").replace('\n', " ");
        let body = args["body"].as_str().unwrap_or("New work is waiting for your check.").replace('\'', "''").replace('\n', " ");
        let script = format!(
            "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; \
             [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; \
             $xml = New-Object Windows.Data.Xml.Dom.XmlDocument; \
             $xml.LoadXml('<toast><visual><binding template=\"ToastText02\"><text id=\"1\">{title}</text><text id=\"2\">{body}</text></binding></visual></toast>'); \
             $toast = [Windows.UI.Notifications.ToastNotification]::new($xml); \
             [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Niobium').Show($toast)"
        );
        let _ = std::process::Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
            .creation_flags(0x0800_0000)
            .spawn();
    }
    #[cfg(not(windows))]
    {
        let _ = args;
    }
    Ok(json!(true))
}

fn save_file(app: &AppHandle, args: &Value) -> Result<Value, Error> {
    let name = args["name"].as_str().unwrap_or("file");
    let ext = name.rsplit('.').next().unwrap_or("");
    let picked = app.dialog().file().set_title("Save").set_file_name(name).add_filter(ext.to_uppercase(), &[ext]).blocking_save_file();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else { return Ok(Value::Null) };
    let data = base64::engine::general_purpose::STANDARD.decode(args["data"].as_str().unwrap_or("")).map_err(plain)?;
    std::fs::write(&path, data).map_err(plain)?;
    Ok(json!(path))
}

fn shell_settings(app: &AppHandle, s: &Value) -> Result<Value, Error> {
    let theme = match s["theme"].as_str() {
        Some("light") => Some(Theme::Light),
        Some("dark") => Some(Theme::Dark),
        _ => None,
    };
    let bg = match theme {
        Some(Theme::Dark) => Some(Color(17, 17, 20, 255)),
        Some(Theme::Light) => Some(Color(245, 245, 247, 255)),
        _ => None,
    };
    for w in app.webview_windows().values() {
        let _ = w.set_theme(theme);
        if let Some(c) = bg {
            let _ = w.set_background_color(Some(c));
        }
    }
    if let Some(tray) = s["minimizeToTray"].as_bool() {
        MINIMIZE_TO_TRAY.store(tray, Ordering::Relaxed);
    }
    let keys = app.global_shortcut();
    let on = s["quick"].as_bool().unwrap_or(false);
    if on && !keys.is_registered(QUICK) {
        let set = keys.on_shortcut(QUICK, |app, _, e| {
            if e.state == ShortcutState::Pressed {
                show_quick(app);
            }
        });
        if set.is_err() {
            return Err(Error::new("shortcut", "Another program already uses Ctrl+Alt+N, so the shortcut can't be turned on."));
        }
    } else if !on && keys.is_registered(QUICK) {
        let _ = keys.unregister(QUICK);
    }
    Ok(json!(true))
}

fn show_quick(app: &AppHandle) {
    let w = app.get_webview_window("quick").or_else(|| {
        let b = WebviewWindowBuilder::new(app, "quick", WebviewUrl::App("index.html#quick".into()))
            .title("A thought")
            .inner_size(470.0, 230.0)
            .resizable(false)
            .maximizable(false)
            .minimizable(false)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .center();
        let w = guarded(b).build().ok()?;
        let me = w.clone();
        w.on_window_event(move |e| {
            if let WindowEvent::Focused(false) = e {
                let _ = me.hide();
            }
        });
        Some(w)
    });
    if let Some(w) = w {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// The first picture is on screen. Shown only now, so nothing flashes white.
fn ready(app: &AppHandle, args: &Value) -> Result<Value, Error> {
    if let Some(w) = app.get_webview_window("main") {
        reveal(&w);
    }
    if let Some(out) = smoke_test() {
        let _ = std::fs::write(out, json!({ "ready_ms": args["ms"], "version": env!("CARGO_PKG_VERSION") }).to_string());
        app.exit(0);
    }
    Ok(json!(true))
}

fn reveal(w: &WebviewWindow) {
    if !w.is_visible().unwrap_or(false) {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// `--smoke-test <file>`: used by the release check. Starts, reports, quits.
fn smoke_test() -> Option<PathBuf> {
    let mut a = std::env::args().skip_while(|a| a != "--smoke-test");
    a.next()?;
    a.next().map(PathBuf::from)
}

#[cfg(windows)]
fn has_mica() -> bool {
    windows_version::OsVersion::current().build >= 22000
}
#[cfg(not(windows))]
fn has_mica() -> bool {
    false
}

/// A window can never leave the app: no other page gets near the core.
fn guarded<'a, M: Manager<tauri::Wry>>(b: WebviewWindowBuilder<'a, tauri::Wry, M>) -> WebviewWindowBuilder<'a, tauri::Wry, M> {
    b.on_navigation(|u| u.scheme() == "tauri" || u.host_str() == Some("tauri.localhost") || (cfg!(debug_assertions) && u.host_str() == Some("localhost")))
        // Pictures are dropped onto the page itself.
        .disable_drag_drop_handler()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_denylist(&["quick"])
                .with_state_flags(tauri_plugin_window_state::StateFlags::all() - tauri_plugin_window_state::StateFlags::VISIBLE - tauri_plugin_window_state::StateFlags::DECORATIONS)
                .build(),
        )
        .setup(|app| {
            app.manage(Arc::new(App::new(app.path().app_data_dir()?)));
            let mut b = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Niobium")
                .inner_size(1240.0, 820.0)
                .min_inner_size(640.0, 480.0)
                .center()
                .visible(false);
            if has_mica() {
                use tauri::window::{Effect, EffectsBuilder};
                b = b.transparent(true).effects(EffectsBuilder::new().effect(Effect::Mica).build()).initialization_script("window.__NIOBIUM_MICA__ = true");
            }
            let w = guarded(b).build()?;
            // System tray icon so closing the window can keep Niobium quietly available.
            let open_i = MenuItem::with_id(app, "open", "Open Niobium", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Niobium", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_i, &quit_i])?;
            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Niobium")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.unminimize();
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        if let Some(win) = tray.app_handle().get_webview_window("main") {
                            let _ = win.unminimize();
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            let _ = tray.build(app);
            // If the page never reports back, an empty window still beats none.
            tauri::async_runtime::spawn(async move {
                tokio_sleep(Duration::from_secs(4)).await;
                reveal(&w);
            });
            Ok(())
        })
        .on_window_event(|w, e| {
            if w.label() == "main" {
                match e {
                    WindowEvent::CloseRequested { api, .. } if MINIMIZE_TO_TRAY.load(Ordering::Relaxed) => {
                        api.prevent_close();
                        let _ = w.hide();
                    }
                    WindowEvent::Destroyed => w.app_handle().exit(0),
                    _ => {}
                }
            }
        })
        .invoke_handler(tauri::generate_handler![call])
        .run(tauri::generate_context!())
        .expect("Niobium could not start");
}

async fn tokio_sleep(d: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(d)).await;
}
