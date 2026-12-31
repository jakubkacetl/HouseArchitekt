//! Rozhraní HouseArchitektu pro WebAssembly.

mod assets;
mod gestures;
mod layers;
mod network_overview;
mod pilot;
mod preview;
mod printing;
mod route_draft;
mod storage;
mod tools;
mod webgl;

// Jediný datový kontrakt T11 pro obsluhu formuláře a půdorys.
pub use architecture::openings::resize::{
    apply as apply_opening_change, snapshot as opening_snapshot, Change as OpeningChange,
    Selection as OpeningSelection,
};
pub use views::openings::plan as opening_plan;

pub use pilot::{
    calculate_lintels, initial_opening_width_mm, initial_second_width_mm, PilotError,
    PilotErrorKind, PilotSpans,
};

pub use gestures::WallGesture;
pub use route_draft::RouteDraft;
pub use storage::projects::VariantProject;
pub use tools::dimensions::DimensionTool;
