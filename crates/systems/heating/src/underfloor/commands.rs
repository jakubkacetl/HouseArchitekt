//! Atomické změny topných ploch a rozdělovačů nad jediným v1 seznamem instalací.

use super::loops::{self, rooms};
use serialization::v1::decode;
use serialization::v1::schema::{self, Field};

#[derive(Default)]
pub struct Change {
    pub name: Option<String>,
    pub phase: Option<Field<String>>,
    pub a: Option<schema::Point>,
    pub b: Option<schema::Point>,
    pub spacing: Option<u32>,
    pub limit: Option<f64>,
    pub leads: Option<f64>,
    pub direction: Option<String>,
    pub room_anchor: Option<Field<schema::Point>>,
    pub exclusions: Option<Field<Vec<schema::Exclusion>>>,
    pub manifold_id: Option<Field<String>>,
    pub mount_height: Option<Field<f64>>,
}

pub enum Operation {
    Create(schema::Installation),
    Edit {
        id: String,
        change: Change,
    },
    Remove {
        id: String,
    },
    CreateManifold(schema::Installation),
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

fn installations(floor: &schema::Floor) -> &[schema::Installation] {
    match &floor.installations {
        Field::Value(items) => items,
        _ => &[],
    }
}

fn installations_mut(floor: &mut schema::Floor) -> &mut Vec<schema::Installation> {
    if !matches!(floor.installations, Field::Value(_)) {
        floor.installations = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.installations else {
        unreachable!()
    };
    items
}

fn zone(item: &schema::Installation) -> bool {
    item.system == "underfloor" && item.kind == "zone"
}

fn derive(
    source: &schema::Project,
    floor_id: &str,
    item: &schema::Installation,
) -> Result<(), String> {
    if matches!(item.room_anchor, Field::Value(_)) {
        let json = serde_json::to_string(source).map_err(|error| error.to_string())?;
        let project = decode::from_json(&json).map_err(|error| error.to_string())?;
        rooms::derive(&project, floor_id, item).map(|_| ())
    } else {
        loops::manual_rectangle(item)
            .map(|_| ())
            .map_err(str::to_owned)
    }
}

/// Kandidát se zapisuje do zdroje až po úspěšném odvození. Editor následně
/// validuje celý v1 projekt a vlastní jeden preview/commit/Undo krok.
pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    operation: Operation,
) -> Result<(), String> {
    let mut candidate = source.clone();
    let floor_index = candidate
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    match operation {
        Operation::Create(item) => {
            if !zone(&item) {
                return Err("Očekává se podlahová topná plocha.".into());
            }
            if item.id.is_empty()
                || candidate
                    .floors
                    .iter()
                    .flat_map(installations)
                    .any(|other| other.id == item.id)
            {
                return Err("Instalační ID chybí nebo už existuje.".into());
            }
            if installations(&candidate.floors[floor_index]).len() >= 500 {
                return Err("Podlaží už má 500 instalačních prvků.".into());
            }
            installations_mut(&mut candidate.floors[floor_index]).push(item.clone());
            derive(&candidate, floor_id, &item)?;
        }
        Operation::Edit { id, change } => {
            let item = installations_mut(&mut candidate.floors[floor_index])
                .iter_mut()
                .find(|item| item.id == id && zone(item))
                .ok_or("Ruční topná plocha neexistuje.")?;
            if let Some(value) = change.name {
                item.name = value;
            }
            if let Some(value) = change.phase {
                item.phase = value;
            }
            if let Some(value) = change.a {
                item.a = Field::Value(value);
            }
            if let Some(value) = change.b {
                item.b = Field::Value(value);
            }
            if let Some(value) = change.spacing {
                item.spacing = Field::Value(value);
            }
            if let Some(value) = change.limit {
                item.limit = Field::Value(value);
            }
            if let Some(value) = change.leads {
                item.leads = Field::Value(value);
            }
            if let Some(value) = change.direction {
                item.direction = Field::Value(value);
            }
            if let Some(value) = change.room_anchor {
                item.room_anchor = value;
            }
            if let Some(value) = change.exclusions {
                item.exclusions = value;
            }
            if let Some(value) = change.manifold_id {
                item.manifold_id = value;
            }
            if let Some(value) = change.mount_height {
                item.mount_height = value;
            }
            let derived = item.clone();
            derive(&candidate, floor_id, &derived)?;
        }
        Operation::CreateManifold(item) => {
            if item.system != "underfloor"
                || item.kind != "manifold"
                || !matches!(item.p, Field::Value(_))
            {
                return Err("Očekává se podlahový rozdělovač s polohou.".into());
            }
            if item.id.is_empty()
                || candidate
                    .floors
                    .iter()
                    .flat_map(installations)
                    .any(|other| other.id == item.id)
            {
                return Err("Instalační ID chybí nebo už existuje.".into());
            }
            if installations(&candidate.floors[floor_index]).len() >= 500 {
                return Err("Podlaží už má 500 instalačních prvků.".into());
            }
            installations_mut(&mut candidate.floors[floor_index]).push(item);
        }
        Operation::EditManifold {
            id,
            p,
            mount_height,
            phase,
            name,
        } => {
            let item = installations_mut(&mut candidate.floors[floor_index])
                .iter_mut()
                .find(|item| {
                    item.id == id && item.system == "underfloor" && item.kind == "manifold"
                })
                .ok_or("Podlahový rozdělovač neexistuje.")?;
            item.p = Field::Value(p);
            item.mount_height = mount_height;
            item.phase = phase;
            item.name = name;
        }
        Operation::RemoveManifold { id } => {
            let items = installations_mut(&mut candidate.floors[floor_index]);
            let index = items
                .iter()
                .position(|item| {
                    item.id == id && item.system == "underfloor" && item.kind == "manifold"
                })
                .ok_or("Podlahový rozdělovač neexistuje.")?;
            items.remove(index);
        }
        Operation::Remove { id } => {
            let items = installations_mut(&mut candidate.floors[floor_index]);
            let index = items
                .iter()
                .position(|item| item.id == id && zone(item))
                .ok_or("Ruční topná plocha neexistuje.")?;
            items.remove(index);
        }
    }
    *source = candidate;
    Ok(())
}
