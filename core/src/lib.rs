//! Everything Niobium does, without any user interface.
pub mod doc;
pub mod entry;
pub mod error;
pub mod fsx;
pub mod git;
pub mod secrets;
pub mod installer;
pub mod trust;
pub mod undo;
pub mod project;
pub mod api;
#[cfg(windows)]
pub mod desktop;
pub mod share;
