use super::{
    distance, finite, name, networks, phase, point, schema, structure, value, Field, Ids, Object,
    ValidationError,
};
use std::collections::HashMap;

const TOLERANCE: f64 = 0.00001;

pub(super) fn floor<'a>(
    floor: &'a schema::Floor,
    levels: &HashMap<&str, f64>,
    ids: &mut Ids<'a>,
) -> Result<(), ValidationError> {
    let object = Object(&floor.id);
    for (field, layers) in [
        ("ceiling", &floor.ceiling),
        ("floorBase", &floor.floor_base),
    ] {
        for layer in object.items(field, layers, 16)? {
            object.check(field, name(&layer.name) && (1..=2000).contains(&layer.mm))?;
        }
    }
    for stair in object.items("stairs", &floor.stairs, 100)? {
        ids.add("stair", &stair.id)?;
        let object = Object(&stair.id);
        object.check(
            "geometry",
            point(&stair.a)
                && point(&stair.b)
                && distance(&stair.a, &stair.b) >= 0.09999
                && finite(stair.width, 0.1, 20.0)
                && (2..=200).contains(&stair.rises),
        )?;
        object.check(
            "toFloorId",
            levels
                .get(stair.to_floor_id.as_str())
                .is_some_and(|z| *z > floor.z),
        )?;
    }
    for label in object.items("roomLabels", &floor.room_labels, 300)? {
        ids.add("roomLabel", &label.id)?;
        let object = Object(&label.id);
        object.check("name", name(&label.name))?;
        object.check("p", point(&label.p))?;
    }
    object.size("dimensions", floor.dimensions.len(), 0, 600)?;
    for dimension in &floor.dimensions {
        ids.add("dimension", &dimension.id)?;
        let object = Object(&dimension.id);
        object.check(
            "geometry",
            point(&dimension.a)
                && point(&dimension.b)
                && distance(&dimension.a, &dimension.b) >= 0.01 - TOLERANCE
                && finite(dimension.offset, -50.0, 50.0),
        )?;
        if let Some(system) = object.defined("system", &dimension.system)? {
            object.check("system", networks::is_system(system))?;
        }
    }
    object.size("walls", floor.walls.len(), 0, 600)?;
    for wall in &floor.walls {
        validate_wall(wall, floor.height, ids)?;
    }
    Ok(())
}

fn validate_wall<'a>(
    wall: &'a schema::Wall,
    floor_height: f64,
    ids: &mut Ids<'a>,
) -> Result<(), ValidationError> {
    ids.add("wall", &wall.id)?;
    let object = Object(&wall.id);
    let wall_length = distance(&wall.a, &wall.b);
    object.check(
        "geometry",
        point(&wall.a) && point(&wall.b) && wall_length >= 0.04999,
    )?;
    object.check("phase", phase(&wall.phase))?;
    object.check("thickness", finite(wall.thickness, 0.03, 5.0))?;
    if let Some(height) = value(&wall.height) {
        object.check("height", finite(*height, 0.05, 30.0))?;
    }
    if let Some(material) = object.defined("material", &wall.material)? {
        object.check(
            "material",
            matches!(material.as_str(), "" | "brick" | "aac" | "drywall"),
        )?;
    }
    if let Some(grid) = object.defined("sdkGrid", &wall.sdk_grid)? {
        object.check(
            "sdkGrid",
            (100..=625).contains(&grid.spacing) && matches!(grid.jambs.as_str(), "cw" | "ua"),
        )?;
    }
    let wall_height = value(&wall.height).copied().unwrap_or(floor_height);
    object.size("openings", wall.openings.len(), 0, 30)?;
    let mut occupied = Vec::new();
    for opening in &wall.openings {
        ids.add("opening", &opening.id)?;
        let object = Object(&opening.id);
        object.check("phase", phase(&opening.phase))?;
        object.check(
            "geometry",
            finite(opening.offset, 0.0, 3000.0)
                && finite(opening.width, 0.05, 30.0)
                && finite(opening.height, 0.05, 30.0)
                && finite(opening.sill, 0.0, 30.0)
                && opening.offset - opening.width / 2.0 >= -TOLERANCE
                && opening.offset + opening.width / 2.0 <= wall_length + TOLERANCE
                && opening.sill + opening.height <= wall_height + TOLERANCE,
        )?;
        let parts = opening_parts(opening, PartsFor::Occupancy)?;
        object.check(
            "overlap",
            !parts.iter().any(|a| occupied.iter().any(|b| a.overlaps(b))),
        )?;
        occupied.extend(parts);
        structure::lintels(opening, wall_height, wall_length, wall.thickness, ids)?;
    }
    Ok(())
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OpeningRole {
    Door,
    Window,
    Balcony,
    Pocket,
    Sliding,
}

pub(in crate::v1) enum PartsFor {
    Occupancy,
    Drawing,
}

#[derive(Clone, Copy)]
pub(in crate::v1) struct Part {
    pub role: OpeningRole,
    pub left: f64,
    pub right: f64,
    pub low: f64,
    pub top: f64,
}

impl Part {
    fn overlaps(&self, other: &Self) -> bool {
        self.left < other.right - TOLERANCE
            && other.left < self.right - TOLERANCE
            && self.low < other.top - TOLERANCE
            && other.low < self.top - TOLERANCE
    }
}

pub(in crate::v1) fn opening_parts(
    opening: &schema::Opening,
    purpose: PartsFor,
) -> Result<Vec<Part>, ValidationError> {
    let object = Object(&opening.id);
    let is_door = opening.kind == "door";
    object.check("type", is_door || opening.kind == "window")?;
    let variant = value(&opening.variant).map_or("double", String::as_str);
    let balcony = matches!(
        variant,
        "balcony" | "balconyDouble" | "balconyLeft" | "balconyRight"
    );
    let category = object.defined("doorCategory", &opening.door_category)?;
    if let Some(category) = category {
        object.check(
            "doorCategory",
            is_door && matches!(category.as_str(), "interior" | "exterior" | "pocket"),
        )?;
    }
    if category.is_some_and(|category| category == "pocket") {
        let pocket = object.required("pocket", &opening.pocket)?;
        object.check("pocket", valid_pocket(opening, pocket))?;
    } else {
        object.check("pocket", opening.pocket.is_missing())?;
    }
    if let Some(swing) = object.defined("swing", &opening.swing)? {
        object.check(
            "swing",
            opening.pocket.is_missing()
                && (is_door || balcony)
                && matches!(
                    swing.as_str(),
                    "startLeft" | "endLeft" | "endRight" | "startRight"
                ),
        )?;
    }
    if is_door {
        object.check("variant", opening.variant.is_missing())?;
    } else {
        object.check(
            "variant",
            balcony || matches!(variant, "fixed" | "single" | "double" | "triple"),
        )?;
    }
    object.check("sill", !(is_door || balcony) || opening.sill == 0.0)?;

    let part = Part {
        role: if is_door {
            OpeningRole::Door
        } else if balcony {
            OpeningRole::Balcony
        } else {
            OpeningRole::Window
        },
        left: opening.offset - opening.width / 2.0,
        right: opening.offset + opening.width / 2.0,
        low: opening.sill,
        top: opening.sill + opening.height,
    };
    // Kolize posuzujeme nad celým pouzdrem. Kresba potřebuje i hranici průchodu.
    if let (PartsFor::Drawing, Field::Value(pocket)) = (purpose, &opening.pocket) {
        let passage = f64::from(pocket.clear_width + if is_jap(pocket) { 60 } else { 70 }) / 1000.0;
        let (split, first, second) = if pocket.side == "start" {
            (
                part.right - passage,
                OpeningRole::Pocket,
                OpeningRole::Sliding,
            )
        } else {
            (
                part.left + passage,
                OpeningRole::Sliding,
                OpeningRole::Pocket,
            )
        };
        return Ok(vec![
            Part {
                role: first,
                right: split,
                ..part
            },
            Part {
                role: second,
                left: split,
                ..part
            },
        ]);
    }
    if !matches!(variant, "balconyLeft" | "balconyRight") {
        return Ok(vec![part]);
    }
    let width = *object.required("doorWidth", &opening.door_width)?;
    let sill = *object.required("windowSill", &opening.window_sill)?;
    object.check("doorWidth", finite(width, 0.1, opening.width - 0.1 + 1e-9))?;
    object.check(
        "windowSill",
        finite(sill, 0.0, opening.height - 0.05 + 1e-9),
    )?;
    if variant == "balconyLeft" {
        let split = part.left + width;
        Ok(vec![
            Part {
                right: split,
                ..part
            },
            Part {
                left: split,
                role: OpeningRole::Window,
                low: sill,
                ..part
            },
        ])
    } else {
        let split = part.right - width;
        Ok(vec![
            Part {
                right: split,
                role: OpeningRole::Window,
                low: sill,
                ..part
            },
            Part {
                left: split,
                ..part
            },
        ])
    }
}

fn is_jap(pocket: &schema::Pocket) -> bool {
    matches!(pocket.system.as_str(), "japMasonry" | "japSdk")
}

fn valid_pocket(opening: &schema::Opening, pocket: &schema::Pocket) -> bool {
    let (width_allowance, height_allowance, low_height, max_width) = match pocket.system.as_str() {
        "masonry" => (195, 20, 2065, 1100),
        "sdk" => (152, 0, 2065, 1100),
        "japMasonry" => (185, 20, 2060, 1200),
        "japSdk" => (145, 0, 2060, 1200),
        _ => return false,
    };
    let jap = is_jap(pocket);
    if !matches!(pocket.side.as_str(), "start" | "end")
        || !(600..=max_width).contains(&pocket.clear_width)
        || pocket.clear_width % 100 != 0
        || !matches!(pocket.clear_height, 1970 | 2100)
        || if jap {
            !matches!(pocket.wall_thickness, Field::Value(100 | 125))
        } else {
            !pocket.wall_thickness.is_missing()
        }
    {
        return false;
    }
    let width = 2 * pocket.clear_width + width_allowance;
    let height = if pocket.clear_height == 2100 {
        2190
    } else {
        low_height
    } + height_allowance;
    (opening.width - f64::from(width) / 1000.0).abs() < 1e-7
        && (opening.height - f64::from(height) / 1000.0).abs() < 1e-7
}
