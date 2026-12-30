//! Úzký JSON vstup elektro příkazů; v1 kandidát vlastní jediný Editor.
use architecture::rooms::Phase;
use electrical::{
    commands::{Change, Operation},
    model::{self, Shape},
};
use serde::Deserialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Input {
    Create { device: schema::Installation },
    Edit { id: String, change: ChangeInput },
    Remove { id: String },
    CircuitColor { name: String, color: Option<String> },
}

#[derive(Deserialize, Default)]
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
    angle: Field<f64>,
    #[serde(default)]
    count: Field<u32>,
    #[serde(default)]
    mount: Field<String>,
    #[serde(default)]
    mount_height: Field<f64>,
    #[serde(default)]
    circuit: Field<String>,
    #[serde(default)]
    fence_id: Field<String>,
    #[serde(default)]
    circuit_color: Field<String>,
}

fn optional<T>(field: Field<T>) -> Option<Field<T>> {
    if field.is_missing() {
        None
    } else {
        Some(field)
    }
}

impl TryFrom<ChangeInput> for Change {
    type Error = String;
    fn try_from(input: ChangeInput) -> Result<Self, Self::Error> {
        let text = |field: Field<String>| -> Result<Option<String>, String> {
            match field {
                Field::Missing => Ok(None),
                Field::Value(value) => Ok(Some(value)),
                Field::Null => Err("Typ a název zařízení nesmějí být null.".into()),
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
            angle: optional(input.angle),
            count: optional(input.count),
            mount: optional(input.mount),
            mount_height: optional(input.mount_height),
            circuit: optional(input.circuit),
            fence_id: optional(input.fence_id),
            circuit_color: match input.circuit_color {
                Field::Missing => None,
                Field::Null => Some(None),
                Field::Value(value) => Some(Some(value)),
            },
        })
    }
}

pub fn operation(json: &str) -> Result<Operation, String> {
    match serde_json::from_str::<Input>(json).map_err(|error| error.to_string())? {
        Input::Create { device } => Ok(Operation::Create(device)),
        Input::Edit { id, change } => Ok(Operation::Edit {
            id,
            change: change.try_into()?,
        }),
        Input::Remove { id } => Ok(Operation::Remove { id }),
        Input::CircuitColor { name, color } => Ok(Operation::CircuitColor { name, color }),
    }
}

/// Formulář dostává stávající v1 objekty včetně neznámých polí; výkres se
/// později napojí na odvozené `views::electrical`, nikoli na další JS pravidla.
pub fn snapshot_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let devices: Vec<_> = match &floor.installations {
        Field::Value(items) => items
            .iter()
            .filter(|item| {
                item.system == "electricity"
                    && model::kind(&item.kind).is_some_and(|kind| kind.shape == Shape::Device)
            })
            .collect(),
        _ => Vec::new(),
    };
    serde_json::to_string(&devices).map_err(|error| error.to_string())
}

pub fn scene_json(project: &WorkingProject, floor_id: &str, phase: &str) -> Result<String, String> {
    let phase = match phase {
        "all" => Phase::All,
        "before" => Phase::Before,
        "after" => Phase::After,
        "existing" => Phase::Existing,
        "removed" => Phase::Removed,
        "new" => Phase::New,
        _ => return Err("Neznámý filtr fáze elektro pohledu.".into()),
    };
    serde_json::to_string(&views::electrical::scene(project, floor_id, phase)?)
        .map_err(|error| error.to_string())
}

pub fn pointer_position_json(
    project: &WorkingProject,
    floor_id: &str,
    fence_id: &str,
    x_mm: f64,
    y_mm: f64,
) -> Result<String, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let point = electrical::geometry::pointer_position(floor, fence_id, x_mm, y_mm)?;
    serde_json::to_string(&point).map_err(|error| error.to_string())
}
