//! Odvozený rastr SDK příčky z dekódované zdi a částí otvorů v1.
pub mod commands;
use architecture::{levels, rooms::Phase};
use serialization::v1::{
    decode::{building::OpeningRole, WorkingProject},
    schema::Field,
};

use crate::exposed_intervals;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum StudKind {
    Cw,
    Ua,
}

#[derive(Clone, Copy, Debug)]
pub struct Opening {
    pub left_mm: f64,
    pub right_mm: f64,
    pub low_mm: f64,
    pub top_mm: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct Stud {
    pub x_mm: f64,
    pub low_mm: f64,
    pub top_mm: f64,
    pub kind: StudKind,
}

#[derive(Clone, Copy, Debug)]
pub struct Rail {
    pub left_mm: f64,
    pub right_mm: f64,
    pub z_mm: f64,
}

#[derive(Clone, Debug)]
pub struct Layout {
    pub floor_id: String,
    pub wall_id: String,
    pub length_mm: f64,
    pub height_mm: f64,
    pub openings: Vec<Opening>,
    pub studs: Vec<Stud>,
    pub rails: Vec<Rail>,
    pub cw_length_mm: f64,
    pub ua_length_mm: f64,
    pub uw_length_mm: f64,
}

fn add_cut(cuts: &mut Vec<(f64, StudKind)>, x: f64, kind: StudKind) {
    if let Some((_, old)) = cuts.iter_mut().find(|(at, _)| (at - x).abs() < 0.0001) {
        if kind == StudKind::Ua {
            *old = kind;
        }
    } else {
        cuts.push((x, kind));
    }
}

pub fn layout(
    project: &WorkingProject,
    floor_id: &str,
    wall_id: &str,
    phase: Phase,
) -> Result<Layout, String> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let source_floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí zdroj podlaží.")?;
    let wall = floor
        .walls
        .iter()
        .find(|wall| wall.id == wall_id)
        .ok_or("Chybí zeď.")?;
    let source_wall = source_floor
        .walls
        .iter()
        .find(|wall| wall.id == wall_id)
        .ok_or("Chybí zdroj zdi.")?;
    if !phase.includes(&source_wall.phase) {
        return Err("Zeď není v této fázi viditelná.".into());
    }
    let grid = match &source_wall.sdk_grid {
        Field::Value(grid) => grid,
        _ => return Err("Zeď nemá uložený rastr SDK.".into()),
    };
    let spacing = f64::from(grid.spacing);
    if !(100.0..=625.0).contains(&spacing) {
        return Err("Neplatná rozteč stojin.".into());
    }
    let jambs = match grid.jambs.as_str() {
        "ua" => StudKind::Ua,
        "cw" => StudKind::Cw,
        _ => return Err("Neznámý profil ostění.".into()),
    };
    let length = (wall.b.x.value() - wall.a.x.value()).hypot(wall.b.y.value() - wall.a.y.value());
    let height = levels::wall_height(floor, &wall.height).value();
    if (length / spacing).ceil() > 4500.0 {
        return Err("Pro tento počet stojin rozděl zeď na kratší úseky.".into());
    }

    let mut parts = Vec::new();
    let mut cuts = vec![(0.0, StudKind::Cw), (length, StudKind::Cw)];
    let mut active_openings = Vec::new();
    for (opening, source) in wall.openings.iter().zip(&source_wall.openings) {
        if matches!(&source.phase, Field::Value(value) if value == "removed") {
            continue;
        }
        let left = opening.offset.value() - opening.width.value() / 2.0;
        let right = opening.offset.value() + opening.width.value() / 2.0;
        let pocket = matches!(source.pocket, Field::Value(_));
        let is_door = !pocket
            && opening
                .parts
                .iter()
                .any(|part| matches!(part.role, OpeningRole::Door | OpeningRole::Balcony));
        let kind = if is_door { jambs } else { StudKind::Cw };
        for x in [left, right] {
            add_cut(&mut cuts, x.clamp(0.0, length), kind);
        }
        if pocket {
            parts.push(Opening {
                left_mm: left,
                right_mm: right,
                low_mm: 0.0,
                top_mm: opening.height.value(),
            });
        } else {
            parts.extend(opening.parts.iter().map(|part| Opening {
                left_mm: part.left.value(),
                right_mm: part.right.value(),
                low_mm: part.low.value(),
                top_mm: part.top.value(),
            }));
        }
        active_openings.push(opening);
    }

    for step in 1..=((length / spacing).ceil() as usize) {
        let x = step as f64 * spacing;
        if x < length - 0.0001 {
            add_cut(&mut cuts, x, StudKind::Cw);
        }
    }
    let mut studs = Vec::new();
    for (x, kind) in cuts {
        let gaps: Vec<_> = parts
            .iter()
            .filter(|part| part.left_mm + 0.0001 < x && x < part.right_mm - 0.0001)
            .map(|part| (part.low_mm, part.top_mm))
            .collect();
        for (low_mm, top_mm) in exposed_intervals(0.0, height, &gaps) {
            studs.push(Stud {
                x_mm: x,
                low_mm,
                top_mm,
                kind,
            });
        }
    }
    if studs.len() > 4500 {
        return Err("Pro tento počet stojin rozděl zeď na kratší úseky.".into());
    }
    let mut rails = vec![Rail {
        left_mm: 0.0,
        right_mm: length,
        z_mm: height,
    }];
    let base_gaps: Vec<_> = parts
        .iter()
        .filter(|part| part.low_mm < 0.0001)
        .map(|part| (part.left_mm, part.right_mm))
        .collect();
    for (left_mm, right_mm) in exposed_intervals(0.0, length, &base_gaps) {
        rails.push(Rail {
            left_mm,
            right_mm,
            z_mm: 0.0,
        });
    }
    for opening in active_openings {
        let left = opening.offset.value() - opening.width.value() / 2.0;
        let right = opening.offset.value() + opening.width.value() / 2.0;
        let top = opening.sill.value() + opening.height.value();
        if top < height - 0.0001 {
            rails.push(Rail {
                left_mm: left,
                right_mm: right,
                z_mm: top,
            });
        }
        for part in &opening.parts {
            if part.low.value() > 0.0001 {
                rails.push(Rail {
                    left_mm: part.left.value(),
                    right_mm: part.right.value(),
                    z_mm: part.low.value(),
                });
            }
        }
    }
    let sum_stud = |kind| {
        studs
            .iter()
            .filter(|stud| stud.kind == kind)
            .map(|stud| stud.top_mm - stud.low_mm)
            .sum()
    };
    let uw_length_mm = rails.iter().map(|rail| rail.right_mm - rail.left_mm).sum();
    Ok(Layout {
        floor_id: floor_id.into(),
        wall_id: wall_id.into(),
        length_mm: length,
        height_mm: height,
        openings: parts,
        cw_length_mm: sum_stud(StudKind::Cw),
        ua_length_mm: sum_stud(StudKind::Ua),
        uw_length_mm,
        studs,
        rails,
    })
}
