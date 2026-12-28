use niobium_core::tools::{installed, Installed, Machine};

fn put(root: &std::path::Path, file: &str) {
    let p = root.join(file);
    std::fs::create_dir_all(p.parent().unwrap()).unwrap();
    std::fs::write(p, "").unwrap();
}

#[test]
fn app_and_command_line_count_as_one_tool() {
    let d = tempfile::tempdir().unwrap();
    let r = d.path();
    let m = Machine { path: vec![r.join("bin")], home: r.join("home"), local: r.join("local"), roaming: r.join("roaming"), programs: r.join("programs") };
    assert!(installed(&m).is_empty());
    put(r, "local/Programs/antigravity/Antigravity.exe");
    put(r, "bin/agy.exe");
    put(r, "local/Packages/OpenAI.Codex_abc/x");
    put(r, "roaming/npm/codex.cmd");
    put(r, "home/.local/bin/claude.exe");
    put(r, "home/.vscode/extensions/github.copilot-chat-1.0/package.json");
    let got = installed(&m);
    let one = |id, app, cli| Installed { id, app, cli };
    assert_eq!(got, vec![one("claude", false, true), one("codex", true, true), one("antigravity", true, true), one("copilot", true, false)]);
}

#[test]
fn a_computer_with_nothing_set_finds_nothing() {
    assert!(installed(&Machine::default()).is_empty());
}
