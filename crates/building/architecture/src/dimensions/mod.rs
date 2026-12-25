//! Geometrie kóty v pracovních milimetrech, bez znalosti měřítka výkresu.
pub mod faces;
use serialization::v1::decode::building::{Dimension, Wall};

pub struct Geometry {
    pub length_mm: f64,
    pub shift_mm: [f64; 2],
}

pub fn geometry(d: &Dimension) -> Geometry {
    let dx = d.b.x.value() - d.a.x.value();
    let dy = d.b.y.value() - d.a.y.value();
    let length_mm = dx.hypot(dy);
    // Dekodér v1 připustí jen kóty s nenulovou délkou.
    let scale = d.offset.value() / length_mm;
    Geometry {
        length_mm,
        shift_mm: [-dy * scale, dx * scale],
    }
}

/// Popisek tloušťky sleduje osu zdi jen při měření napříč oběma líci.
pub fn measures_thickness(d: &Dimension, wall: &Wall) -> bool {
    const TOLERANCE: f64 = 1.5;
    let dx = wall.b.x.value() - wall.a.x.value();
    let dy = wall.b.y.value() - wall.a.y.value();
    let length = dx.hypot(dy);
    let local = |x: f64, y: f64| {
        let x = x - wall.a.x.value();
        let y = y - wall.a.y.value();
        ((x * dx + y * dy) / length, (y * dx - x * dy) / length)
    };
    let (a, u) = local(d.a.x.value(), d.a.y.value());
    let (b, v) = local(d.b.x.value(), d.b.y.value());
    let half = wall.thickness.value() / 2.0;
    (a - b).abs() <= TOLERANCE
        && a.min(b) >= -TOLERANCE
        && a.max(b) <= length + TOLERANCE
        && (u.min(v) + half).abs() <= TOLERANCE
        && (u.max(v) - half).abs() <= TOLERANCE
}
