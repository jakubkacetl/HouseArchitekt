//! Přenosová reprezentace projektu v1. Rozměry zůstávají v jednotkách souboru.
//!
//! `serde_json::from_str::<Project>` a `serde_json::to_string` čtou a zapisují
//! původní klíče JSON. Pořadí prvků zůstává v polích zachované. Neznámé klíče
//! patří do mapy `extra` svého objektu.

mod building;
mod exterior;
mod field;
mod installations;
mod project;
mod structure;

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub use building::{CeilingGrid, Dimension, Opening, Pocket, RoomLabel, Stair, Wall, WallGrid};
pub use exterior::{Fence, Gate, Outdoor};
pub use field::Field;
pub use installations::{Exclusion, Installation, RouteLink, RouteRecord};
pub use project::{Floor, Foundation, Layer, Project, Underlay};
pub use structure::{Beam, Chimney, Lintel, LintelPosition};

/// Identifikátor nebo odkaz na objekt v souboru v1.
pub type Id = String;

/// Klíče a hodnoty, které původní schéma nepředepisuje.
pub type ExtraFields = BTreeMap<String, serde_json::Value>;

/// Souřadnice v metrech.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Point {
    pub x: f64,
    pub y: f64,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
