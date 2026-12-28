//! Careful file writing.
use crate::error::{Error, Result};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};

pub fn hash(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

pub fn random_hex(n: usize) -> String {
    let mut b = vec![0u8; n];
    getrandom::fill(&mut b).expect("the system random source works");
    b.iter().map(|b| format!("{b:02x}")).collect()
}

/// Four letters or digits, about 1.7 million possibilities.
pub fn random_tail() -> String {
    const SET: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    let mut b = [0u8; 8];
    getrandom::fill(&mut b).expect("the system random source works");
    let mut n = u64::from_le_bytes(b);
    (0..4)
        .map(|_| {
            let c = SET[(n % 36) as usize] as char;
            n /= 36;
            c
        })
        .collect()
}

/// Writes next to the target, then swaps it in, so a crash never leaves half a file.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<()> {
    let dir = path.parent().ok_or_else(|| Error::new("io", "That path has no folder."))?;
    fs::create_dir_all(dir)?;
    let tmp = dir.join(format!(".niobium-{}.tmp", random_hex(6)));
    let write = || -> std::io::Result<()> {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()
    };
    if let Err(e) = write() {
        let _ = fs::remove_file(&tmp);
        return Err(e.into());
    }
    // Virus scanners on Windows hold new files for a moment.
    let mut last = None;
    for i in 0..6 {
        match fs::rename(&tmp, path) {
            Ok(()) => return Ok(()),
            Err(e) => last = Some(e),
        }
        std::thread::sleep(std::time::Duration::from_millis(15 << i));
    }
    let _ = fs::remove_file(&tmp);
    Err(last.unwrap().into())
}

/// Writes only if the file is still the one we read.
pub fn replace_if_same(path: &Path, expected: &[u8], bytes: &[u8]) -> Result<()> {
    let now = fs::read(path)?;
    if now != expected {
        return Err(Error::new(
            "changed-meanwhile",
            "An agent changed this at the same moment. Nothing was overwritten. Please try again.",
        ));
    }
    write_atomic(path, bytes)
}

/// Joins a path from a project file onto the root, refusing to leave it.
pub fn safe_join(root: &Path, rel: &str) -> Result<PathBuf> {
    let rel = rel.replace('\\', "/");
    let p = Path::new(&rel);
    let ok = !rel.is_empty()
        && !rel.contains(':')
        && p.components().all(|c| matches!(c, Component::Normal(_) | Component::CurDir));
    if !ok {
        return Err(Error::new("unsafe-path", "That file is outside the project, so I won't open it."));
    }
    let full = root.join(p);
    // A link inside the project may still point outside it.
    let mut probe = full.as_path();
    while !probe.exists() {
        match probe.parent() {
            Some(x) => probe = x,
            None => break,
        }
    }
    if let (Ok(a), Ok(b)) = (probe.canonicalize(), root.canonicalize()) {
        if !a.starts_with(&b) {
            return Err(Error::new("unsafe-path", "That file is outside the project, so I won't open it."));
        }
    }
    Ok(full)
}

pub fn rel(root: &Path, p: &Path) -> String {
    p.strip_prefix(root).unwrap_or(p).to_string_lossy().replace('\\', "/")
}

/// Reads text, saying clearly when a file is in an encoding we must not touch.
pub fn read_text(path: &Path) -> Result<String> {
    String::from_utf8(fs::read(path)?).map_err(|_| {
        Error::new(
            "encoding",
            format!(
                "{} isn't saved as UTF-8 text, so I left it alone.",
                path.file_name().unwrap_or_default().to_string_lossy()
            ),
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn refuses_to_leave_the_project() {
        let d = tempfile::tempdir().unwrap();
        for bad in ["../x", "/etc/passwd", "a/../../x", "C:\\Windows\\x", "..\\x", ""] {
            assert!(safe_join(d.path(), bad).is_err(), "{bad}");
        }
        assert!(safe_join(d.path(), "niobium/proof/a.png").is_ok());
    }
    #[cfg(unix)]
    #[test]
    fn refuses_links_out_of_the_project() {
        let d = tempfile::tempdir().unwrap();
        std::os::unix::fs::symlink("/etc", d.path().join("out")).unwrap();
        assert!(safe_join(d.path(), "out/passwd").is_err());
    }
    #[test]
    fn does_not_overwrite_a_newer_file() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("a.md");
        fs::write(&p, "agent was here").unwrap();
        assert_eq!(replace_if_same(&p, b"old", b"mine").unwrap_err().code, "changed-meanwhile");
        assert_eq!(fs::read(&p).unwrap(), b"agent was here");
    }
}
