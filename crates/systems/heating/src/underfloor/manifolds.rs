//! Poloha a výška napojeného rozdělovače v jediném seznamu v1 instalací.
use super::loops::PointMm;
use architecture::rooms::Phase;
use serialization::v1::schema::{self, Field};

pub struct Manifold {
    pub point: PointMm,
    pub z_mm: f64,
}

pub fn resolve(
    floor: &schema::Floor,
    zone: &schema::Installation,
) -> Result<Option<Manifold>, String> {
    let Field::Value(id) = &zone.manifold_id else {
        return Ok(None);
    };
    let Field::Value(items) = &floor.installations else {
        return Err("Rozdělovač už neexistuje.".into());
    };
    let phase = if matches!(&zone.phase, Field::Value(value) if value == "removed") {
        Phase::Before
    } else {
        Phase::After
    };
    let item = items
        .iter()
        .find(|item| {
            item.id == *id
                && item.system == "underfloor"
                && item.kind == "manifold"
                && phase.includes(&item.phase)
        })
        .ok_or("Rozdělovač neexistuje nebo není v této fázi.")?;
    let Field::Value(p) = &item.p else {
        return Err("Rozdělovač nemá polohu.".into());
    };
    let z = match item.mount_height {
        Field::Value(z) => z,
        _ => 0.5,
    };
    if ![p.x, p.y, z].iter().all(|v| v.is_finite()) {
        return Err("Rozdělovač má neplatnou polohu nebo výšku.".into());
    }
    Ok(Some(Manifold {
        point: PointMm {
            x_mm: p.x * 1000.0,
            y_mm: p.y * 1000.0,
        },
        z_mm: z * 1000.0,
    }))
}

pub fn lead_length(from: PointMm, z_mm: f64, manifold: &Manifold) -> f64 {
    (from.x_mm - manifold.point.x_mm).abs()
        + (from.y_mm - manifold.point.y_mm).abs()
        + (z_mm - manifold.z_mm).abs()
}

pub fn lead_path(from: PointMm, manifold: &Manifold) -> Vec<PointMm> {
    vec![
        from,
        PointMm {
            x_mm: manifold.point.x_mm,
            y_mm: from.y_mm,
        },
        manifold.point,
    ]
}
