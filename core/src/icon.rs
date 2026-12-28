//! The project's own picture, for the corner of the window.
use crate::error::{Error, Result};
use crate::fsx;
use base64::Engine;
use std::path::Path;

/// Where projects usually keep it, best first.
const FOLDERS: [&str; 12] = ["niobium", "src-tauri/icons", "app/icons", "public", "ui/public", "web/public", "static", "assets", "src/assets", "src/app", "app", ""];
const NAMES: [(&str, &str); 8] = [
    ("icon.svg", "image/svg+xml"),
    ("icon.png", "image/png"),
    ("logo.svg", "image/svg+xml"),
    ("logo.png", "image/png"),
    ("app-icon.png", "image/png"),
    ("favicon.svg", "image/svg+xml"),
    ("favicon.png", "image/png"),
    ("favicon.ico", "image/x-icon"),
];
const LARGEST: u64 = 1_000_000;

/// A `data:` address of the first icon found. The page only ever shows it as a
/// picture, so nothing inside an SVG runs.
pub fn find(root: &Path) -> Option<String> {
    FOLDERS.iter().find_map(|folder| {
        NAMES.iter().find_map(|(name, mime)| {
            let rel = if folder.is_empty() { name.to_string() } else { format!("{folder}/{name}") };
            // `safe_join` refuses links that lead out of the project.
            let p = fsx::safe_join(root, &rel).ok()?;
            let m = std::fs::metadata(&p).ok()?;
            if !m.is_file() || m.len() == 0 || m.len() > LARGEST {
                return None;
            }
            let b = std::fs::read(p).ok()?;
            Some(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(b)))
        })
    })
}

/// Keeps the picture the person chose next to the notes, or forgets it when
/// `source` is `None`. Only small SVG and PNG files are taken.
pub fn choose(root: &Path, source: Option<&Path>) -> Result<()> {
    let taken = match source {
        None => None,
        Some(p) => {
            let kind = p.extension().and_then(|x| x.to_str()).unwrap_or("").to_lowercase();
            if kind != "svg" && kind != "png" {
                return Err(Error::new("icon", "Choose an SVG or PNG file."));
            }
            if std::fs::metadata(p)?.len() > LARGEST {
                return Err(Error::new("large", "That picture is larger than 1 MB."));
            }
            Some((kind, std::fs::read(p)?))
        }
    };
    for name in ["niobium/icon.svg", "niobium/icon.png"] {
        let old = fsx::safe_join(root, name)?;
        if old.is_file() {
            std::fs::remove_file(old)?;
        }
    }
    if let Some((kind, bytes)) = taken {
        fsx::write_atomic(&fsx::safe_join(root, &format!("niobium/icon.{kind}"))?, &bytes)?;
    }
    Ok(())
}
