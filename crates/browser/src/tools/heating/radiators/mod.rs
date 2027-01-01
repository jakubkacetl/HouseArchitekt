//! JSON hranice radiátorů; potvrzený i vlastněný náhled drží VariantProject.

use architecture::rooms::Phase;
use heating::{
    commands::{Change, Operation},
    radiators,
};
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
    CreateAtDevice {
        item: schema::Installation,
        end: String,
        device_id: String,
    },
    Edit {
        id: String,
        change: ChangeInput,
    },
    RouteGeometry {
        id: String,
        change: serde_json::Value,
    },
    Connect {
        id: String,
        end: String,
        target_id: String,
        target_end: String,
    },
    Disconnect {
        id: String,
        end: String,
    },
    FinishAtDevice {
        id: String,
        end: String,
        device_id: String,
    },
    Remove {
        id: String,
    },
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChangeInput {
    #[serde(default)]
    kind: Field<String>,
    #[serde(default)]
    name: Field<String>,
    #[serde(default)]
    phase: Field<String>,
    #[serde(default)]
    position: Field<schema::Point>,
    #[serde(default)]
    mount_height: Field<f64>,
    #[serde(default)]
    angle: Field<f64>,
    #[serde(default)]
    length: Field<f64>,
    #[serde(default)]
    depth: Field<f64>,
    #[serde(default)]
    watts: Field<u32>,
    #[serde(default)]
    material_type: Field<String>,
    #[serde(default)]
    point_heights: Field<Vec<Option<f64>>>,
    #[serde(default)]
    size: Field<u32>,
}

fn optional<T>(field: Field<T>) -> Option<Field<T>> {
    (!field.is_missing()).then_some(field)
}

impl TryFrom<ChangeInput> for Change {
    type Error = String;
    fn try_from(input: ChangeInput) -> Result<Self, Self::Error> {
        let text = |field: Field<String>| -> Result<Option<String>, String> {
            match field {
                Field::Missing => Ok(None),
                Field::Value(value) => Ok(Some(value)),
                Field::Null => Err("Druh a název nesmějí být null.".into()),
            }
        };
        let position = match input.position {
            Field::Missing => None,
            Field::Value(value) => Some(value),
            Field::Null => return Err("Poloha zařízení nesmí být null.".into()),
        };
        Ok(Self {
            kind: text(input.kind)?,
            name: text(input.name)?,
            phase: optional(input.phase),
            position,
            mount_height: optional(input.mount_height),
            angle: optional(input.angle),
            length: optional(input.length),
            depth: optional(input.depth),
            watts: optional(input.watts),
            material_type: optional(input.material_type),
            point_heights: optional(input.point_heights),
            size: optional(input.size),
        })
    }
}

pub fn operation(json: &str) -> Result<Operation, String> {
    match serde_json::from_str::<Input>(json).map_err(|error| error.to_string())? {
        Input::Create { item } => Ok(Operation::Create(item)),
        Input::CreateAtDevice {
            item,
            end,
            device_id,
        } => Ok(Operation::CreateAtDevice {
            item,
            end,
            device_id,
        }),
        Input::Edit { id, change } => Ok(Operation::Edit {
            id,
            change: change.try_into()?,
        }),
        Input::RouteGeometry { id, change } => Ok(Operation::RouteGeometry {
            id,
            operation: crate::tools::routes::operation(&change.to_string())?,
        }),
        Input::Connect {
            id,
            end,
            target_id,
            target_end,
        } => Ok(Operation::Connect {
            id,
            end,
            target_id,
            target_end,
        }),
        Input::Disconnect { id, end } => Ok(Operation::Disconnect { id, end }),
        Input::FinishAtDevice { id, end, device_id } => {
            Ok(Operation::FinishAtDevice { id, end, device_id })
        }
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
            .filter(|item| radiators::kind(item).is_some())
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
        _ => return Err("Neznámý filtr fáze radiátorů.".into()),
    };
    serde_json::to_string(&views::heating::radiators::scene(project, floor_id, phase)?)
        .map_err(|error| error.to_string())
}

pub fn target_compatible(
    project: &WorkingProject,
    floor_id: &str,
    system: &str,
    device_id: &str,
) -> Result<bool, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let Field::Value(items) = &floor.installations else {
        return Ok(false);
    };
    Ok(items
        .iter()
        .find(|item| item.id == device_id)
        .is_some_and(|item| heating::compatible_target(item, system)))
}
