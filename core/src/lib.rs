//! Everything Niobium does, without any user interface.
pub mod api;
#[cfg(windows)]
pub mod desktop;
pub mod doc;
pub mod entry;
pub mod error;
pub mod fsx;
pub mod git;
pub mod icon;
pub mod installer;
pub mod project;
pub mod secrets;
pub mod share;
pub mod tools;
pub mod trust;
pub mod undo;
