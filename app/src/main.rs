//! The desktop shell: one window, a few native dialogs and one command that
//! passes everything else to the core.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::Engine;
use niobium_core::{api, error::Error, project::App};
use notify_debouncer_mini::{new_debouncer, notify::RecursiveMode, DebounceEventResult, Debouncer};
use serde_json::{json, Value};
use std::{
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU32, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    window::Color,
    AppHandle, Emitter, Manager, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_opener::OpenerExt;

const QUICK: &str = "Ctrl+Alt+N";
static MINIMIZE_TO_TRAY: AtomicBool = AtomicBool::new(true);
/// The size chosen in Settings, in percent. 0 means it follows the window.
static SCALE: AtomicU32 = AtomicU32::new(0);

struct WatcherInner {
    root: Option<PathBuf>,
    notify: bool,
    lang: String,
    last_waiting: usize,
    debouncer: Option<Debouncer<notify_debouncer_mini::notify::RecommendedWatcher>>,
}

struct WatcherState(Mutex<WatcherInner>);

impl WatcherState {
    fn new(notify: bool, lang: String) -> Self {
        Self(Mutex::new(WatcherInner { root: None, notify, lang, last_waiting: 0, debouncer: None }))
    }
}

fn count_waiting(core: &App, root: &Path) -> Option<(String, usize)> {
    use niobium_core::entry::Kind;
    let snap = core.snapshot(root).ok()?;
    let n = snap.entries.iter().filter(|e| (e.kind == Kind::Change && (e.status == "needs-check" || e.claimed)) || (e.kind == Kind::Decision && e.status == "open")).count();
    Some((snap.name, n))
}

#[cfg(windows)]
fn waiting_body(diff: usize, lang: &str) -> String {
    match lang {
        "pl" => match diff {
            1 => "1 nowa rzecz czeka na Twoje sprawdzenie w Niobium.".into(),
            2..=4 => format!("{diff} nowe rzeczy czekają na Twoje sprawdzenie w Niobium."),
            _ => format!("{diff} nowych rzeczy czeka na Twoje sprawdzenie w Niobium."),
        },
        "de" => {
            if diff == 1 {
                "1 neuer Punkt wartet in Niobium auf deine Prüfung.".into()
            } else {
                format!("{diff} neue Punkte warten in Niobium auf deine Prüfung.")
            }
        }
        "es" => {
            if diff == 1 {
                "1 elemento nuevo está listo para revisar en Niobium.".into()
            } else {
                format!("{diff} elementos nuevos están listos para revisar en Niobium.")
            }
        }
        _ => {
            if diff == 1 {
                "1 new item is ready for your check in Niobium.".into()
            } else {
                format!("{diff} new items are ready for your check in Niobium.")
            }
        }
    }
}

fn watch_project(app: &AppHandle, root: Option<PathBuf>) {
    let state = app.state::<WatcherState>();
    let mut inner = state.0.lock().unwrap();
    if inner.root == root && (root.is_none() || inner.debouncer.is_some()) {
        return;
    }
    inner.debouncer = None;
    inner.root = root.clone();
    let Some(root) = root else {
        inner.last_waiting = 0;
        return;
    };
    let core = app.state::<Arc<App>>().inner().clone();
    inner.last_waiting = count_waiting(&core, &root).map(|(_, n)| n).unwrap_or(0);
    let handle = app.clone();
    let watched = root.clone();
    let Ok(mut debouncer) = new_debouncer(Duration::from_millis(400), move |res: DebounceEventResult| {
        if res.is_err() {
            return;
        }
        let _ = handle.emit("niobium:changed", watched.to_string_lossy().to_string());
        let core = handle.state::<Arc<App>>().inner().clone();
        let Some((name, now)) = count_waiting(&core, &watched) else { return };
        let st = handle.state::<WatcherState>();
        let mut guard = st.0.lock().unwrap();
        if guard.root.as_deref() != Some(watched.as_path()) {
            return;
        }
        let prev = guard.last_waiting;
        guard.last_waiting = now;
        let should_notify = guard.notify && now > prev;
        let lang = guard.lang.clone();
        drop(guard);
        if should_notify {
            let diff = now - prev;
            #[cfg(windows)]
            {
                use niobium_core::desktop;
                let body = waiting_body(diff, &lang);
                let _ = desktop::notification(&name, &body, desktop::SHOW).spawn();
            }
            #[cfg(not(windows))]
            let _ = (name, diff, lang);
        }
    }) else {
        return;
    };
    let niobium = root.join("niobium");
    if niobium.is_dir() {
        let _ = debouncer.watcher().watch(&niobium, RecursiveMode::Recursive);
    }
    let git = root.join(".git");
    if git.is_dir() {
        let _ = debouncer.watcher().watch(&git, RecursiveMode::NonRecursive);
        let heads = git.join("refs").join("heads");
        if heads.is_dir() {
            let _ = debouncer.watcher().watch(&heads, RecursiveMode::Recursive);
        }
    }
    inner.debouncer = Some(debouncer);
}

fn initial_tray_words(lang: &str) -> (&'static str, &'static str) {
    match lang {
        "pl" => ("Otwórz Niobium", "Zamknij Niobium"),
        "de" => ("Niobium öffnen", "Niobium beenden"),
        "es" => ("Abrir Niobium", "Salir de Niobium"),
        _ => ("Open Niobium", "Quit Niobium"),
    }
}

fn fit(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    let (Ok(size), Ok(factor)) = (w.inner_size(), w.scale_factor()) else { return };
    // A minimised window has no size.
    if size.width == 0 || size.height == 0 {
        return;
    }
    let size = size.to_logical::<f64>(factor);
    let chosen = Some(SCALE.load(Ordering::Relaxed)).filter(|p| *p > 0).map(|p| f64::from(p) / 100.0);
    #[cfg(windows)]
    let _ = w.set_zoom(niobium_core::desktop::zoom(size.width, size.height, chosen));
}

/// The only thing the interface can ask for.
#[tauri::command]
async fn call(app: AppHandle, cmd: String, args: Value) -> Result<Value, Error> {
    tauri::async_runtime::spawn_blocking(move || match cmd.as_str() {
        "pick_image" => {
            Ok(json!(app.dialog().file().set_title(args["title"].as_str().unwrap_or("Choose a picture")).add_filter("SVG, PNG", &["svg", "png"]).blocking_pick_file().and_then(|p| p.into_path().ok())))
        }
        "pick_folder" => Ok(json!(app.dialog().file().set_title(args["title"].as_str().unwrap_or("Choose your project folder")).blocking_pick_folder().and_then(|p| p.into_path().ok()))),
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
        "shell_settings" => shell_settings(&app, &args["settings"], &args["words"]),
        "unwatch" => {
            watch_project(&app, None);
            Ok(json!(true))
        }
        "hide_quick" => {
            if let Some(w) = app.get_webview_window("quick") {
                let _ = w.hide();
            }
            Ok(json!(true))
        }
        "ready" => ready(&app, &args),
        "open" => {
            let res = api::handle(&app.state::<Arc<App>>(), &cmd, &args)?;
            if res["snapshot"]["tracked"].as_bool() == Some(true) && res["snapshot"]["approved"].as_bool() == Some(true) {
                if let Some(p) = args["path"].as_str() {
                    watch_project(&app, Some(PathBuf::from(p)));
                }
            }
            Ok(res)
        }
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
        let mut c = niobium_core::desktop::open_tool(tool, &root)?;
        c.spawn().map_err(|_| Error::new("tool", format!("Couldn't open {tool}. Check that it is installed on this computer.")))?;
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
        use niobium_core::desktop;
        let title = args["title"].as_str().unwrap_or("Niobium");
        let body = args["body"].as_str().unwrap_or("New work is waiting for your check.");
        let _ = desktop::notification(title, body, desktop::SHOW).spawn();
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
    let picked = app.dialog().file().set_title(args["title"].as_str().unwrap_or("Save")).set_file_name(name).add_filter(ext.to_uppercase(), &[ext]).blocking_save_file();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else { return Ok(Value::Null) };
    let data = base64::engine::general_purpose::STANDARD.decode(args["data"].as_str().unwrap_or("")).map_err(plain)?;
    std::fs::write(&path, data).map_err(plain)?;
    Ok(json!(path))
}

/// The tray menu, in the language the interface speaks.
fn tray_menu(app: &AppHandle, open: &str, quit: &str) -> tauri::Result<Menu<tauri::Wry>> {
    let open = MenuItem::with_id(app, "open", open, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", quit, true, None::<&str>)?;
    Menu::with_items(app, &[&open, &quit])
}

fn shell_settings(app: &AppHandle, s: &Value, words: &Value) -> Result<Value, Error> {
    if let (Some(tray), Some(open), Some(quit)) = (app.tray_by_id("main"), words["open"].as_str(), words["quit"].as_str()) {
        let _ = tray.set_menu(tray_menu(app, open, quit).ok());
    }
    let theme = match s["theme"].as_str() {
        Some("light") => Some(Theme::Light),
        Some("dark") => Some(Theme::Dark),
        _ => None,
    };
    // The same as --bg in ui/src/styles/tokens.css, so the window never flashes.
    let bg = match theme {
        Some(Theme::Dark) => Some(Color(12, 15, 18, 255)),
        Some(Theme::Light) => Some(Color(245, 246, 247, 255)),
        _ => None,
    };
    for w in app.webview_windows().values() {
        let _ = w.set_theme(theme);
        let _ = w.set_background_color(bg);
    }
    if let Some(tray) = s["minimizeToTray"].as_bool() {
        MINIMIZE_TO_TRAY.store(tray, Ordering::Relaxed);
    }
    {
        let st = app.state::<WatcherState>();
        let mut inner = st.0.lock().unwrap();
        if let Some(notify) = s["notify"].as_bool() {
            inner.notify = notify;
        }
        if let Some(lang) = words["lang"].as_str() {
            inner.lang = lang.to_string();
        }
    }
    SCALE.store(s["scale"].as_str().and_then(|p| p.parse().ok()).unwrap_or(0), Ordering::Relaxed);
    fit(app);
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

/// A window can never leave the app: no other page gets near the core.
fn guarded<'a, M: Manager<tauri::Wry>>(b: WebviewWindowBuilder<'a, tauri::Wry, M>) -> WebviewWindowBuilder<'a, tauri::Wry, M> {
    b.on_navigation(|u| u.scheme() == "tauri" || u.host_str() == Some("tauri.localhost") || (cfg!(debug_assertions) && u.host_str() == Some("localhost")))
        // Pictures are dropped onto the page itself.
        .disable_drag_drop_handler()
}

fn main() {
    let mut builder = tauri::Builder::default();
    // A test copy with its own data runs beside the person's app.
    if std::env::var_os("NIOBIUM_DATA").is_none() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }));
    }
    builder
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
            // NIOBIUM_DATA gives a test its own copy of the app's data, away from the person's.
            let data = match std::env::var_os("NIOBIUM_DATA") {
                Some(folder) => PathBuf::from(folder),
                None => {
                    let dir = app.path().app_data_dir()?;
                    migrate_legacy_data(&dir);
                    dir
                }
            };
            let saved: Value = std::fs::read(data.join("settings.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(json!({}));
            let init_lang = saved["language"].as_str().unwrap_or("en").to_string();
            let init_notify = saved["notify"].as_bool().unwrap_or(false);
            if let Some(tray) = saved["minimizeToTray"].as_bool() {
                MINIMIZE_TO_TRAY.store(tray, Ordering::Relaxed);
            }
            app.manage(WatcherState::new(init_notify, init_lang.clone()));
            app.manage(Arc::new(App::new(data)));
            let b = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into())).title("Niobium").inner_size(1240.0, 820.0).min_inner_size(640.0, 480.0).center().visible(false);
            let w = guarded(b).build()?;
            // System tray icon so closing the window can keep Niobium quietly available.
            let (open_lbl, quit_lbl) = initial_tray_words(&init_lang);
            let menu = tray_menu(app.handle(), open_lbl, quit_lbl)?;
            let mut tray = TrayIconBuilder::with_id("main")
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
                    WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => fit(w.app_handle()),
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

/// One-time migration from the previous app identifier so existing users keep their settings,
/// known projects, verdicts, and semantic journals seamlessly.
fn migrate_legacy_data(new_dir: &Path) {
    if new_dir.exists() {
        return;
    }
    let Some(parent) = new_dir.parent() else { return };
    let old_dir = parent.join("io.github.natekk8.niobium-context");
    if !old_dir.is_dir() {
        return;
    }
    fn copy_tree(src: &Path, dst: &Path) {
        let _ = std::fs::create_dir_all(dst);
        let Ok(entries) = std::fs::read_dir(src) else { return };
        for entry in entries.flatten() {
            let from = entry.path();
            let to = dst.join(entry.file_name());
            if from.is_dir() {
                copy_tree(&from, &to);
            } else if from.is_file() {
                let _ = std::fs::copy(&from, &to);
            }
        }
    }
    copy_tree(&old_dir, new_dir);
}
