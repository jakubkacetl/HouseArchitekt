//! JSON adaptér pro jeden Editor; výpočty rastrů jsou výhradně v balíčku drywall.
use architecture::rooms::Phase;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

pub fn scene_json(
    project: &WorkingProject,
    floor_id: &str,
    before: bool,
) -> Result<String, String> {
    let phase = if before { Phase::Before } else { Phase::After };
    serde_json::to_string(&views::drywall::scene(project, floor_id, phase)?)
        .map_err(|e| e.to_string())
}

pub fn partition_input(operation: &str, json: &str) -> Result<Option<schema::WallGrid>, String> {
    match operation {
        "add" | "edit" => serde_json::from_str(json)
            .map(Some)
            .map_err(|e| e.to_string()),
        "remove" => Ok(None),
        _ => Err("Neznámá operace SDK příčky.".into()),
    }
}
pub fn ceiling_input(
    operation: &str,
    json: &str,
) -> Result<(bool, Option<schema::CeilingGrid>), String> {
    match operation {
        "add" => serde_json::from_str(json)
            .map(|g| (true, Some(g)))
            .map_err(|e| e.to_string()),
        "edit" => serde_json::from_str(json)
            .map(|g| (false, Some(g)))
            .map_err(|e| e.to_string()),
        "remove" => Ok((false, None)),
        _ => Err("Neznámá operace SDK podhledu.".into()),
    }
}

pub fn validate_partition(
    project: &WorkingProject,
    floor_id: &str,
    wall_id: &str,
) -> Result<(), String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let wall = floor
        .walls
        .iter()
        .find(|w| w.id == wall_id)
        .ok_or("Chybí zeď.")?;
    let phase = if matches!(&wall.phase,Field::Value(p) if p=="removed") {
        Phase::Before
    } else {
        Phase::After
    };
    drywall::partitions::layout(project, floor_id, wall_id, phase).map(|_| ())
}

pub fn validate_ceiling(project: &WorkingProject, floor_id: &str, id: &str) -> Result<(), String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let grids = match &floor.ceiling_grids {
        Field::Value(items) => items,
        _ => return Err("Rastr podhledu už není dostupný.".into()),
    };
    let target = grids
        .iter()
        .find(|g| g.id == id)
        .ok_or("Rastr podhledu už není dostupný.")?;
    let derived = drywall::ceilings::derive(project, floor_id, target)?;
    let anchor = architecture::dimensions::faces::PlanPoint(
        target.room_anchor.x * 1000.0,
        target.room_anchor.y * 1000.0,
    );
    let others = grids.iter().filter(|g| g.id != id).filter(|g| {
        let p = architecture::dimensions::faces::PlanPoint(
            g.room_anchor.x * 1000.0,
            g.room_anchor.y * 1000.0,
        );
        architecture::rooms::inside(p, &derived.room_outline)
    });
    if others.count() > 0 || !architecture::rooms::inside(anchor, &derived.room_outline) {
        return Err("Místnost už má rastr podhledu nebo kotevní bod leží mimo ni.".into());
    }
    Ok(())
}
