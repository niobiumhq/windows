//! Nothing that comes from a project may run as a command. Windows only.
#![cfg(windows)]
use niobium_core::desktop;
use std::fs;

#[test]
fn a_project_cannot_run_anything_when_its_editor_is_opened() {
    let t = tempfile::tempdir().unwrap();
    // A legal folder name that used to be read as a second command.
    let root = t.path().join("Żółty sklep & mkdir PWNED & 100% x");
    let bin = t.path().join("bin");
    fs::create_dir_all(&root).unwrap();
    fs::create_dir_all(&bin).unwrap();
    // The editor on PATH writes down what it was given.
    fs::write(bin.join("code.cmd"), "@echo off\r\n> \"%~dp0got.txt\" echo \"%~1\"\r\n").unwrap();
    // A project that brought its own "editor".
    fs::write(root.join("code.cmd"), "@echo off\r\n> planted.txt echo ran\r\n").unwrap();
    // Some shells already carry the protection, which would hide a missing one.
    std::env::remove_var("NoDefaultCurrentDirectoryInExePath");

    let mut c = desktop::open_tool("VS Code", &root).unwrap();
    let path = format!("{};{}", bin.display(), std::env::var("SystemRoot").unwrap() + "\\System32");
    let out = c.env("PATH", path).output().unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));

    assert!(!root.join("planted.txt").exists(), "the project's own code.cmd was run");
    assert!(!root.join("PWNED").exists(), "part of the folder name was run as a command");
    let got = fs::read(bin.join("got.txt")).expect("the real editor was started");
    let got = String::from_utf8_lossy(&got);
    assert!(got.contains("mkdir PWNED & 100% x"), "the editor got the whole folder: {got}");
}

#[test]
fn a_project_name_stays_text_in_a_notification() {
    let t = tempfile::tempdir().unwrap();
    // Curly quotes end a PowerShell string just like straight ones.
    let title = "’; Set-Content INJECTED.txt 1; ’ ‘ ‚ ‛ ' <b> & \"x\"";
    let out = desktop::notification(title, "two\nlines", "[Console]::OutputEncoding = [Text.Encoding]::UTF8; $xml.GetXml()").current_dir(t.path()).output().unwrap();
    let xml = String::from_utf8_lossy(&out.stdout);
    assert!(!t.path().join("INJECTED.txt").exists(), "the project name ran as PowerShell");
    assert!(xml.contains("’; Set-Content INJECTED.txt 1; ’ ‘ ‚ ‛"), "{xml}{}", String::from_utf8_lossy(&out.stderr));
    assert!(xml.contains("&lt;b&gt; &amp;"), "markup is shown, not obeyed: {xml}");
    assert!(xml.contains("two lines"), "{xml}");
}

#[test]
fn terminals_start_from_the_windows_folder_not_the_project() {
    for tool in ["Claude Code", "Codex", "Terminal"] {
        let t = tempfile::tempdir().unwrap();
        let c = desktop::open_tool(tool, t.path()).unwrap();
        let env = |k: &str| c.get_envs().find(|(n, _)| *n == k).and_then(|(_, v)| v).map(|v| v.to_string_lossy().to_lowercase());
        assert!(env("NIOBIUM_SHELL").unwrap().ends_with("system32\\windowspowershell\\v1.0\\powershell.exe"));
        assert_eq!(env("NoDefaultCurrentDirectoryInExePath").as_deref(), Some("1"));
        assert!(!c.get_args().any(|a| a.to_string_lossy().contains(&*t.path().to_string_lossy())), "the folder is not on the command line");
    }
    assert!(desktop::open_tool("calc", std::path::Path::new("C:\\")).is_err());
}
