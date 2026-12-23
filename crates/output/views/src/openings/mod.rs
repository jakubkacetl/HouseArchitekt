use architecture::openings::resize::Snapshot;
use architecture::openings::resize::{self, Selection};
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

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
pub struct PlanScene {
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
