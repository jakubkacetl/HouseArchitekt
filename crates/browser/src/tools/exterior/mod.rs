//! Úzký JSON adaptér nad jediným Editorem. V1 zůstává jediným uloženým modelem.

use serde::{de::DeserializeOwned, Serialize};
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

pub fn change<T: DeserializeOwned>(
    operation: &str,
    json: &str,
) -> Result<(bool, Option<T>), String> {
    match operation {
        "add" => Ok((
            true,
            Some(serde_json::from_str(json).map_err(|e| e.to_string())?),
        )),
        "edit" => Ok((
            false,
            Some(serde_json::from_str(json).map_err(|e| e.to_string())?),
        )),
        "remove" => Ok((false, None)),
        _ => Err("Neznámá operace exteriéru.".into()),
    }
}

#[derive(Serialize)]
struct Snapshot<'a> {
    fences: &'a [schema::Fence],
    outdoor: &'a [schema::Outdoor],
    devices: Vec<&'a schema::Installation>,
}

pub fn snapshot_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let fences = match &floor.fences {
        Field::Value(items) => items.as_slice(),
        _ => &[],
    };
    let outdoor = match &floor.outdoor {
        Field::Value(items) => items.as_slice(),
        _ => &[],
    };
    let devices = match &floor.installations {
        Field::Value(items) => items
            .iter()
            .filter(|item| matches!(&item.fence_id, Field::Value(_)))
            .collect(),
        _ => Vec::new(),
    };
    serde_json::to_string(&Snapshot {
        fences,
        outdoor,
        devices,
    })
    .map_err(|e| e.to_string())
}

pub fn scene_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    serde_json::to_string(&views::exterior::scene(project, floor_id)?)
        .map_err(|error| error.to_string())
}
