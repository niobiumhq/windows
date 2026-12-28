#![cfg(windows)]
use niobium_core::desktop::zoom;

#[test]
fn big_screens_get_a_bigger_picture_and_small_windows_are_left_alone() {
    assert_eq!(zoom(1280.0, 720.0, None), 1.0);
    assert_eq!(zoom(1920.0, 1040.0, None), 1.0);
    assert_eq!(zoom(2560.0, 1390.0, None), 1.25);
    assert_eq!(zoom(3840.0, 2100.0, None), 1.75);
    assert_eq!(zoom(3840.0, 2160.0, None), 2.0);
    assert_eq!(zoom(7680.0, 4320.0, None), 2.0);
    assert_eq!(zoom(1920.0, 1080.0, Some(1.5)), 1.5);
    assert_eq!(zoom(960.0, 720.0, Some(2.0)), 1.5);
}
