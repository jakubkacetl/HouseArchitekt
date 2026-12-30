//! Společná geometrie tras pro všechny druhy instalací.

pub mod edit;
pub mod links;
mod path;

pub use path::{floor_link, path_length, route_path, Point3};
