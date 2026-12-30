//! JSON hranice ruční podlahové plochy, bez druhého Editoru či modelu.

use heating::underfloor::commands::{Change, Operation};
use serde::Deserialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Input {
    Create { item: schema::Installation },
    Edit { id: String, change: ChangeInput },
    Remove { id: String },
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
            },
        }),
        Input::Remove { id } => Ok(Operation::Remove { id }),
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
            .filter(|item| {
                item.system == "underfloor"
                    && item.kind == "zone"
                    && !matches!(item.room_anchor, Field::Value(_))
                    && !matches!(item.exclusions, Field::Value(_))
                    && !matches!(item.manifold_id, Field::Value(_))
            })
            .collect(),
        _ => Vec::new(),
    };
    serde_json::to_string(&items).map_err(|error| error.to_string())
}
