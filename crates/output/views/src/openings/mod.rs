use architecture::openings::resize::Snapshot;
use architecture::openings::resize::{self, Selection};
use serde::Serialize;
use serialization::v1::decode::{building::OpeningRole, WorkingProject};

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanPart {
    pub id: String,
    pub opening_id: String,
    pub start_mm: f64,
    pub end_mm: f64,
    pub transverse_mm: f64,
    pub width_mm: f64,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanOpening {
    pub opening_id: String,
    pub center_mm: f64,
    pub width_mm: f64,
    /// Díly překladů nad otvorem.
    pub parts: Vec<PlanPart>,
    pub labels: Vec<PlanLabel>,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanLabel {
    pub group: u32,
    pub text: String,
    pub part_ids: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanWall {
    pub id: String,
    pub ax_mm: f64,
    pub ay_mm: f64,
    pub bx_mm: f64,
    pub by_mm: f64,
    pub thickness_mm: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct OpeningInterval {
    pub left_mm: f64,
    pub right_mm: f64,
    pub is_pocket: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanScene {
    /// Části vybraného otvoru podél osy zdi od A k B.
    pub opening_intervals: Vec<OpeningInterval>,
    pub floor_id: String,
    pub selected_wall_id: String,
    pub walls: Vec<PlanWall>,
    pub opening: PlanOpening,
    pub legacy_position: bool,
}

/// Celý půdorys podlaží s vybraným otvorem z jediné předané revize.
pub fn scene(project: &WorkingProject, selected: &Selection) -> Result<PlanScene, resize::Error> {
    let snapshot = resize::snapshot(project, selected)?;
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == selected.floor_id)
        .ok_or(resize::Error::Missing)?;
    let opening_intervals = floor
        .walls
        .iter()
        .find(|wall| wall.id == selected.wall_id)
        .and_then(|wall| {
            wall.openings
                .iter()
                .find(|opening| opening.id == selected.opening_id)
        })
        .ok_or(resize::Error::Missing)?
        .parts
        .iter()
        .map(|part| OpeningInterval {
            left_mm: part.left.value(),
            right_mm: part.right.value(),
            is_pocket: part.role == OpeningRole::Pocket,
        })
        .collect();
    let walls = floor
        .walls
        .iter()
        .map(|wall| PlanWall {
            id: wall.id.clone(),
            ax_mm: wall.a.x.value(),
            ay_mm: wall.a.y.value(),
            bx_mm: wall.b.x.value(),
            by_mm: wall.b.y.value(),
            thickness_mm: wall.thickness.value(),
        })
        .collect();
    Ok(PlanScene {
        opening_intervals,
        floor_id: selected.floor_id.clone(),
        selected_wall_id: selected.wall_id.clone(),
        walls,
        opening: plan(&snapshot),
        legacy_position: snapshot.legacy_position,
    })
}

/// Projekce pouze z předaného snímku; potvrzení či gesto určuje volající.
pub fn plan(snapshot: &Snapshot) -> PlanOpening {
    let parts = snapshot
        .parts
        .iter()
        .map(|part| PlanPart {
            id: part.id.clone(),
            opening_id: part.opening_id.clone(),
            start_mm: part.start_mm,
            end_mm: part.end_mm,
            transverse_mm: part.transverse_mm,
            width_mm: part.width_mm,
        })
        .collect();
    let mut groups = std::collections::BTreeMap::<u32, Vec<String>>::new();
    for part in &snapshot.parts {
        if let Some(group) = part.coupling {
            groups.entry(group).or_default().push(part.id.clone());
        }
    }
    let labels = groups
        .into_iter()
        .filter(|(_, ids)| ids.len() >= 2)
        .map(|(group, part_ids)| {
            let note = snapshot
                .coupling_notes
                .get(&group.to_string())
                .map(String::as_str)
                .unwrap_or("");
            let rods = snapshot
                .rod_counts
                .get(&group.to_string())
                .copied()
                .unwrap_or(0);
            let text = if note.is_empty() {
                format!("S{group} · {rods} tyče")
            } else {
                format!("S{group} · {rods} tyče · {note}")
            };
            PlanLabel {
                group,
                text,
                part_ids,
            }
        })
        .collect();
    PlanOpening {
        opening_id: snapshot.selection.opening_id.clone(),
        center_mm: snapshot.center_mm,
        width_mm: snapshot.width_mm,
        parts,
        labels,
    }
}

/// Místní souřadnice: X podél stěny, Y napříč stěnou, Z od podlahy podlaží.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct LocalBox {
    pub id: String,
    pub x_min_mm: f64,
    pub x_max_mm: f64,
    pub y_min_mm: f64,
    pub y_max_mm: f64,
    pub z_min_mm: f64,
    pub z_max_mm: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct LocalFrame {
    pub origin_x_mm: f64,
    pub origin_y_mm: f64,
    pub along_x: f64,
    pub along_y: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct LocalScene {
    pub frame: LocalFrame,
    pub opening: PlanOpening,
    pub boxes: Vec<LocalBox>,
    pub legacy_position: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct SectionScene {
    pub cut_x_mm: f64,
    pub boxes: Vec<LocalBox>,
    pub labels: Vec<PlanLabel>,
    pub legacy_position: bool,
}

/// Stejný snímek poskytuje 3D díly i řez středem dveří.
pub fn local_scene(
    project: &WorkingProject,
    selected: &Selection,
) -> Result<(LocalScene, SectionScene), resize::Error> {
    let snapshot = resize::snapshot(project, selected)?;
    let floor = project
        .building()
        .floors
        .iter()
        .find(|floor| floor.id == selected.floor_id)
        .ok_or(resize::Error::Missing)?;
    let wall = floor
        .walls
        .iter()
        .find(|wall| wall.id == selected.wall_id)
        .ok_or(resize::Error::Missing)?;
    let dx = wall.b.x.value() - wall.a.x.value();
    let dy = wall.b.y.value() - wall.a.y.value();
    let length = dx.hypot(dy);
    if length <= 0.0 || !length.is_finite() {
        return Err(resize::Error::InvalidGeometry);
    }
    let frame = LocalFrame {
        origin_x_mm: wall.a.x.value(),
        origin_y_mm: wall.a.y.value(),
        along_x: dx / length,
        along_y: dy / length,
    };
    let boxes: Vec<_> = snapshot
        .parts
        .iter()
        .map(|part| LocalBox {
            id: part.id.clone(),
            x_min_mm: part.start_mm,
            x_max_mm: part.end_mm,
            y_min_mm: part.transverse_mm - part.width_mm / 2.0,
            y_max_mm: part.transverse_mm + part.width_mm / 2.0,
            z_min_mm: part.bottom_mm,
            z_max_mm: part.bottom_mm + part.height_mm,
        })
        .collect();
    let opening = plan(&snapshot);
    let cut_x_mm = snapshot.center_mm;
    let section = SectionScene {
        cut_x_mm,
        boxes: boxes
            .iter()
            .filter(|part| part.x_min_mm <= cut_x_mm && cut_x_mm <= part.x_max_mm)
            .cloned()
            .collect(),
        labels: opening.labels.clone(),
        legacy_position: snapshot.legacy_position,
    };
    let local = LocalScene {
        frame,
        opening,
        boxes,
        legacy_position: snapshot.legacy_position,
    };
    Ok((local, section))
}
