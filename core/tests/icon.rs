use niobium_core::icon::find;

#[test]
fn the_projects_own_icon_is_found_and_huge_files_are_left_alone() {
    let d = tempfile::tempdir().unwrap();
    let r = d.path();
    assert_eq!(find(r), None);
    std::fs::create_dir_all(r.join("public")).unwrap();
    std::fs::write(r.join("public/favicon.ico"), "ico").unwrap();
    assert!(find(r).unwrap().starts_with("data:image/x-icon;base64,"));
    std::fs::write(r.join("public/icon.svg"), "<svg/>").unwrap();
    assert!(find(r).unwrap().starts_with("data:image/svg+xml;base64,"));
    std::fs::write(r.join("public/icon.svg"), vec![b' '; 1_000_001]).unwrap();
    assert!(find(r).unwrap().starts_with("data:image/x-icon;"));
}

#[test]
fn a_chosen_picture_wins_and_can_be_taken_back() {
    let d = tempfile::tempdir().unwrap();
    let r = d.path();
    std::fs::create_dir_all(r.join("public")).unwrap();
    std::fs::write(r.join("public/icon.png"), "png").unwrap();
    std::fs::write(r.join("mine.svg"), "<svg/>").unwrap();
    std::fs::write(r.join("mine.exe"), "no").unwrap();
    assert!(niobium_core::icon::choose(r, Some(&r.join("mine.exe"))).is_err());
    niobium_core::icon::choose(r, Some(&r.join("mine.svg"))).unwrap();
    assert!(find(r).unwrap().starts_with("data:image/svg+xml"));
    niobium_core::icon::choose(r, None).unwrap();
    assert!(find(r).unwrap().starts_with("data:image/png"));
}

#[test]
fn an_icon_is_only_ever_handed_over_as_a_picture() {
    let d = tempfile::tempdir().unwrap();
    let r = d.path();
    std::fs::write(r.join("icon.svg"), "<svg><script>alert(1)</script></svg>").unwrap();
    // As data for an <img>, where nothing inside an SVG runs.
    assert!(find(r).unwrap().starts_with("data:image/svg+xml;base64,"));
}
