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
