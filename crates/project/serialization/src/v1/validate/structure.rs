use super::{
    distance, finite, phase, point, schema, text_len, trim, value, Ids, Object, ValidationError,
};

pub(in crate::v1) const TOLERANCE: f64 = 0.00001;
const MAX_LINTELS: usize = 12;

pub(super) fn floor<'a>(
    floor: &'a schema::Floor,
    ids: &mut Ids<'a>,
) -> Result<(), ValidationError> {
    let object = Object(&floor.id);
    for beam in object.items("beams", &floor.beams, 300)? {
        ids.add("beam", &beam.id)?;
        let object = Object(&beam.id);
        object.check(
            "geometry",
            finite(beam.width, 0.01, 5.0)
                && finite(beam.height, 0.01, 5.0)
                && finite(beam.level, -10.0, 10.0),
        )?;
        object.check("phase", phase(&beam.phase))?;
        if let Some(reference) = object.defined("verticalReference", &beam.vertical_reference)? {
            object.check(
                "verticalReference",
                matches!(reference.as_str(), "ceiling" | "upperFloor"),
            )?;
        }
        if let Some(anchor) = value(&beam.room_anchor) {
            object.check("roomAnchor", point(anchor))?;
            object.check(
                "angle",
                finite(*object.required("angle", &beam.angle)?, 0.0, 180.0),
            )?;
            object.check(
                "spacing",
                finite(
                    *object.required("spacing", &beam.spacing)?,
                    beam.width,
                    20.0,
                ),
            )?;
        } else {
            let a = object.required("a", &beam.a)?;
            let b = object.required("b", &beam.b)?;
            object.check(
                "geometry",
                point(a) && point(b) && distance(a, b) >= 0.09999,
            )?;
        }
    }

    for chimney in object.items("chimneys", &floor.chimneys, 100)? {
        ids.add("chimney", &chimney.id)?;
        let object = Object(&chimney.id);
        object.check(
            "geometry",
            point(&chimney.a)
                && point(&chimney.b)
                && finite((chimney.a.x - chimney.b.x).abs(), 0.1 - 1e-9, 20.0 + 1e-9)
                && finite((chimney.a.y - chimney.b.y).abs(), 0.1 - 1e-9, 20.0 + 1e-9)
                && (1..=4).contains(&chimney.flues),
        )?;
        if let Some(height) = value(&chimney.height) {
            object.check("height", finite(*height, 0.1, 50.0))?;
        }
    }

    for grid in object.items("ceilingGrids", &floor.ceiling_grids, 100)? {
        ids.add("ceilingGrid", &grid.id)?;
        ceiling_grid(grid)?;
    }
    Ok(())
}

fn ceiling_grid(grid: &schema::CeilingGrid) -> Result<(), ValidationError> {
    let object = Object(&grid.id);
    object.check("roomAnchor", point(&grid.room_anchor))?;
    object.check("direction", matches!(grid.direction.as_str(), "x" | "y"))?;
    if let Some(system) = object.defined("system", &grid.system)? {
        object.check("system", system == "d112")?;
        let layers = *object.required("layers", &grid.layers)?;
        object.check("layers", (1..=2).contains(&layers))?;
        if let Some(board) = object.defined("board", &grid.board)? {
            object.check("board", matches!(board.as_str(), "white" | "red" | "blue"))?;
            object.check(
                "extraMass",
                finite(*object.required("extraMass", &grid.extra_mass)?, 0.0, 50.0),
            )?;
        } else {
            object.check(
                "mass",
                finite(
                    *object.required("mass", &grid.mass)?,
                    f64::from(layers) * 8.5,
                    50.0,
                ),
            )?;
        }
        let drop = *object.required("drop", &grid.drop)?;
        object.check(
            "drop",
            drop <= 30_000 && f64::from(drop) >= 69.0 + f64::from(layers) * 12.5,
        )?;
        object.check("reserve", *object.required("reserve", &grid.reserve)? <= 30)?;
        object.check(
            "substrate",
            matches!(
                object.required("substrate", &grid.substrate)?.as_str(),
                "concrete" | "other"
            ),
        )?;
    } else {
        for (field, spacing, min, max) in [
            ("mount", &grid.mount, 100, 500),
            ("main", &grid.main, 100, 1000),
            ("hanger", &grid.hanger, 100, 900),
        ] {
            object.check(
                field,
                (min..=max).contains(object.required(field, spacing)?),
            )?;
        }
    }
    Ok(())
}

pub(super) fn lintels<'a>(
    opening: &'a schema::Opening,
    wall_height: f64,
    wall_length: f64,
    wall_thickness: f64,
    ids: &mut Ids<'a>,
) -> Result<(), ValidationError> {
    let object = Object(&opening.id);
    let mut groups = [0; MAX_LINTELS / 2 + 1];
    for lintel in object.items("lintels", &opening.lintels, MAX_LINTELS)? {
        ids.add("lintel", &lintel.id)?;
        let object = Object(&lintel.id);
        object.check(
            "material",
            matches!(lintel.material.as_str(), "concrete" | "steel"),
        )?;
        object.check("phase", phase(&lintel.phase))?;
        object.check("width", finite(lintel.width, 0.01, 5.0))?;
        object.check("height", finite(lintel.height, 0.01, 5.0))?;
        object.check(
            "transverse",
            lintel.transverse.abs() + lintel.width / 2.0 <= wall_thickness / 2.0 + TOLERANCE,
        )?;
        if lintel.material == "steel" {
            let profile = object.required("profile", &lintel.profile)?;
            object.check(
                "profile",
                !trim(profile).is_empty() && text_len(profile) <= 40,
            )?;
        }
        if let Some(point_value) = object.defined("labelOffset", &lintel.label_offset)? {
            object.check("labelOffset", point(point_value))?;
        }
        object.defined("labelHidden", &lintel.label_hidden)?;
        if let Some(&group) = object.defined("coupling", &lintel.coupling)? {
            let count = groups
                .get_mut(group as usize)
                .ok_or_else(|| object.invalid("coupling"))?;
            *count += 1;
        }
        let bottom_offset = object
            .defined("bottomOffset", &lintel.bottom_offset)?
            .copied()
            .unwrap_or(0.0);
        object.check("bottomOffset", valid_lintel_bottom_offset(bottom_offset))?;
        let (start, end, bottom) =
            if let Some(position) = object.defined("position", &lintel.position)? {
                object.check(
                    "position",
                    finite(position.start, -TOLERANCE, 3000.0)
                        && finite(position.length, 0.05, 50.0 + TOLERANCE)
                        && finite(position.bottom, 0.0, 30.0),
                )?;
                (
                    position.start,
                    position.start + position.length,
                    position.bottom,
                )
            } else {
                let start = *object.required("bearingStart", &lintel.bearing_start)?;
                let end = *object.required("bearingEnd", &lintel.bearing_end)?;
                object.check("bearingStart", finite(start, 0.0, 10.0))?;
                object.check("bearingEnd", finite(end, 0.0, 10.0))?;
                let (start, end) = linked_lintel_span(opening.offset, opening.width, start, end);
                (start, end, opening.sill + opening.height + bottom_offset)
            };
        object.check(
            "geometry",
            lintel_span_fits((start, end), wall_length)
                && lintel_bottom_fits(bottom, lintel.height, wall_height),
        )?;
    }
    object.check("coupling", groups[1..].iter().all(|count| *count != 1))?;
    let group_exists =
        |key: &str| (1..groups.len()).any(|index| groups[index] >= 2 && index.to_string() == key);
    if let Some(notes) = object.defined("lintelCouplingNotes", &opening.lintel_coupling_notes)? {
        object.check(
            "lintelCouplingNotes",
            notes
                .iter()
                .all(|(key, note)| group_exists(key) && text_len(note) <= 240),
        )?;
    }
    if let Some(counts) = object.defined("lintelRodCounts", &opening.lintel_rod_counts)? {
        object.check(
            "lintelRodCounts",
            counts
                .iter()
                .all(|(key, count)| group_exists(key) && (1..=100).contains(count)),
        )?;
    }
    if let Some(point_value) = object.defined("lintelLabelOffset", &opening.lintel_label_offset)? {
        object.check("lintelLabelOffset", point(point_value))?;
    }
    object.defined("lintelLabelHidden", &opening.lintel_label_hidden)?;
    Ok(())
}

pub(in crate::v1) fn linked_lintel_span(
    offset: f64,
    width: f64,
    bearing_start: f64,
    bearing_end: f64,
) -> (f64, f64) {
    let start = offset - width / 2.0 - bearing_start;
    let length = width + bearing_start + bearing_end;
    (start, start + length)
}

pub(in crate::v1) fn lintel_span_fits((start, end): (f64, f64), wall_length: f64) -> bool {
    start >= -TOLERANCE && end <= wall_length + TOLERANCE
}

pub(in crate::v1) fn lintel_bottom_fits(bottom: f64, height: f64, wall_height: f64) -> bool {
    bottom >= -TOLERANCE && bottom + height <= wall_height + TOLERANCE
}

pub(in crate::v1) fn valid_lintel_bottom_offset(offset: f64) -> bool {
    finite(offset, -30.0, 0.0)
}
