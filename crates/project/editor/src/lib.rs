//! Potvrzený projekt, návrhy gest a historie editace.

pub mod changes;
mod history;
mod project;
mod revision;

pub use history::HistoryUsage;
pub use project::{Commit, Editor};
pub use revision::{Gesture, Revision};
