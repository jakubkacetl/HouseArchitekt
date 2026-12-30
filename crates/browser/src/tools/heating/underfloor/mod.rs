//! JSON hranice ruční podlahové plochy, bez druhého Editoru či modelu.

use architecture::rooms::Phase;
use heating::underfloor::commands::{Change, Operation};
use serde::Deserialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Input {
    Create {
        item: schema::Installation,
    },
    Edit {
        id: String,
        change: ChangeInput,
    },
    Remove {
        id: String,
    },
    CreateManifold {
        item: schema::Installation,
    },
    EditManifold {
        id: String,
        p: schema::Point,
        mount_height: Field<f64>,
        phase: Field<String>,
        name: String,
    },
    RemoveManifold {
        id: String,
    },
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChangeInput {
    #[serde(default)]
    name: Field<String>,
    #[serde(default)]
    phase: Field<String>,
    #[serde(default)]
    a: Field<schema::Point>,
    #[serde(default)]
    b: Field<schema::Point>,
    #[serde(default)]
    spacing: Field<u32>,
    #[serde(default)]
    limit: Field<f64>,
    #[serde(default)]
    leads: Field<f64>,
    #[serde(default)]
    direction: Field<String>,
    #[serde(default)]
    room_anchor: Field<schema::Point>,
    #[serde(default)]
    exclusions: Field<Vec<schema::Exclusion>>,
    #[serde(default)]
    manifold_id: Field<String>,
    #[serde(default)]
    mount_height: Field<f64>,
}

fn value<T>(field: Field<T>) -> Result<Option<T>, String> {
    match field {
        Field::Missing => Ok(None),
        Field::Value(value) => Ok(Some(value)),
        Field::Null => Err("Povinný parametr topné plochy nesmí být null.".into()),
    }
}

pub fn operation(json: &str) -> Result<Operation, String> {
    match serde_json::from_str::<Input>(json).map_err(|error| error.to_string())? {
        Input::Create { item } => Ok(Operation::Create(item)),
        Input::Edit { id, change } => Ok(Operation::Edit {
            id,
            change: Change {
                name: value(change.name)?,
                phase: (!change.phase.is_missing()).then_some(change.phase),
                a: value(change.a)?,
                b: value(change.b)?,
                spacing: value(change.spacing)?,
                limit: value(change.limit)?,
                leads: value(change.leads)?,
                direction: value(change.direction)?,
                room_anchor: (!change.room_anchor.is_missing()).then_some(change.room_anchor),
                exclusions: (!change.exclusions.is_missing()).then_some(change.exclusions),
                manifold_id: (!change.manifold_id.is_missing()).then_some(change.manifold_id),
                mount_height: (!change.mount_height.is_missing()).then_some(change.mount_height),
            },
        }),
        Input::Remove { id } => Ok(Operation::Remove { id }),
        Input::CreateManifold { item } => Ok(Operation::CreateManifold(item)),
        Input::EditManifold {
            id,
            p,
            mount_height,
            phase,
            name,
        } => Ok(Operation::EditManifold {
            id,
            p,
            mount_height,
            phase,
            name,
        }),
        Input::RemoveManifold { id } => Ok(Operation::RemoveManifold { id }),
    }
}

pub fn snapshot_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let items: Vec<_> = match &floor.installations {
        Field::Value(items) => items
            .iter()
            .filter(|item| item.system == "underfloor" && item.kind == "zone")
            .collect(),
        _ => Vec::new(),
    };
    serde_json::to_string(&items).map_err(|error| error.to_string())
}

pub fn scene_json(project: &WorkingProject, floor_id: &str, phase: &str) -> Result<String, String> {
    let phase = match phase {
        "all" => Phase::All,
        "before" => Phase::Before,
        "after" => Phase::After,
        "existing" => Phase::Existing,
        "removed" => Phase::Removed,
        "new" => Phase::New,
        _ => return Err("Neznámý filtr fáze podlahového topení.".into()),
    };
    serde_json::to_string(&views::heating::underfloor::scene(
        project, floor_id, phase,
    )?)
    .map_err(|error| error.to_string())
}
