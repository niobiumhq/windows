//! Development only. Serves the built UI in a normal browser and forwards its
//! calls to the real core. Listens on this computer only.
//!
//! niobium-bridge <ui folder> <data folder> [port]
//! niobium-bridge sample <data folder>    builds a practice project for the tests
use niobium_core::{api, project::App};
mod sample;

use std::{path::PathBuf, sync::Arc};
use tiny_http::{Header, Response, Server};

fn main() {
    let a: Vec<String> = std::env::args().collect();
    if a.get(1).map(String::as_str) == Some("sample") {
        let made = sample::create(&App::new(PathBuf::from(&a[2]))).expect("the practice project was built");
        println!("{}", made.display());
        return;
    }
    let (ui, data) = (PathBuf::from(&a[1]), PathBuf::from(&a[2]));
    let port = a.get(3).map(String::as_str).unwrap_or("4317").to_string();
    let app = Arc::new(App::new(data.clone()));
    let server = Arc::new(Server::http(format!("127.0.0.1:{port}")).expect("port is free"));
    println!("http://127.0.0.1:{port}");
    let threads: Vec<_> = (0..4)
        .map(|_| {
            let (server, app, ui, data) = (server.clone(), app.clone(), ui.clone(), data.clone());
            std::thread::spawn(move || {
                while let Ok(mut rq) = server.recv() {
                    let url = rq.url().split('?').next().unwrap().to_string();
                    if let Some(cmd) = url.strip_prefix("/api/") {
                        let mut body = String::new();
                        let _ = rq.as_reader().read_to_string(&mut body);
                        let args: serde_json::Value = serde_json::from_str(&body).unwrap_or_default();
                        let r = match cmd {
                            // What the desktop shell does with native dialogs.
                            "pick_folder" => Ok(serde_json::json!(std::env::var("NIOBIUM_PICK").ok())),
                            "pick_image" => Ok(serde_json::json!(std::env::var("NIOBIUM_PICK_IMAGE").ok())),
                            "save_file" => {
                                let p = data.join("exports").join(args["name"].as_str().unwrap_or("file"));
                                std::fs::create_dir_all(p.parent().unwrap()).unwrap();
                                std::fs::write(&p, args["data"].as_str().unwrap_or("")).unwrap();
                                Ok(serde_json::json!(p.to_string_lossy()))
                            }
                            "reveal" | "open_url" | "shell_settings" | "ready" => Ok(serde_json::json!(true)),
                            _ => api::handle(&app, cmd, &args),
                        };
                        let (code, v) = match r {
                            Ok(v) => (200, v),
                            Err(e) => (400, serde_json::to_value(e).unwrap()),
                        };
                        let _ = rq.respond(Response::from_string(v.to_string()).with_status_code(code).with_header("Content-Type: application/json".parse::<Header>().unwrap()));
                        continue;
                    }
                    let rel = url.trim_start_matches('/');
                    let f = if rel.is_empty() || rel.contains("..") { ui.join("index.html") } else { ui.join(rel) };
                    let f = if f.is_file() { f } else { ui.join("index.html") };
                    let mime = match f.extension().and_then(|e| e.to_str()).unwrap_or("") {
                        "js" => "text/javascript",
                        "css" => "text/css",
                        "svg" => "image/svg+xml",
                        "woff2" => "font/woff2",
                        "png" => "image/png",
                        _ => "text/html; charset=utf-8",
                    };
                    let _ = match std::fs::read(&f) {
                        Ok(b) => rq.respond(Response::from_data(b).with_header(format!("Content-Type: {mime}").parse::<Header>().unwrap())),
                        Err(_) => rq.respond(Response::from_string("not built").with_status_code(404)),
                    };
                }
            })
        })
        .collect();
    for t in threads {
        let _ = t.join();
    }
}
