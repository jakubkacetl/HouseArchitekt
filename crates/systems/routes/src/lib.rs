//! Společná geometrie tras pro všechny druhy instalací.

pub mod edit;
mod path;

pub use path::{floor_link, path_length, route_path, Point3};
