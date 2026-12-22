//! Rozhraní HouseArchitektu pro WebAssembly.

mod pilot;
mod storage;

pub use pilot::{
    calculate_lintels, initial_opening_width_mm, initial_second_width_mm, PilotError,
    PilotErrorKind, PilotSpans,
};

pub use storage::projects::VariantProject;
