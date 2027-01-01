//! Návrh jednoho v1 kandidáta. Volající Editor jej vlastní a potvrzuje historií.
use crate::{circuits, connections, geometry, model, validation};
use serialization::v1::schema::{self, Field};

#[derive(Clone, Debug, Default)]
pub struct Change {
    pub kind: Option<String>,
    pub name: Option<String>,
    pub phase: Option<Field<String>>,
    pub position: Option<schema::Point>,
    pub angle: Option<Field<f64>>,
    pub count: Option<Field<u32>>,
    pub mount: Option<Field<String>>,
    pub mount_height: Option<Field<f64>>,
    pub circuit: Option<Field<String>>,
    pub fence_id: Option<Field<String>>,
    /// `None` nemění barvu; `Some(None)` ji odstraňuje ze společné palety.
    pub circuit_color: Option<Option<String>>,
}

pub enum Operation {
    Create(schema::Installation),
    Edit { id: String, change: Change },
    Remove { id: String },
    CircuitColor { name: String, color: Option<String> },
}

fn items(floor: &schema::Floor) -> &[schema::Installation] {
    match &floor.installations {
        Field::Value(items) => items,
        _ => &[],
    }
}

fn items_mut(floor: &mut schema::Floor) -> &mut Vec<schema::Installation> {
    if !matches!(floor.installations, Field::Value(_)) {
        floor.installations = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.installations else {
        unreachable!()
    };
    items
}

fn ensure_device(item: &schema::Installation) -> Result<(), String> {
    if item.system != "electricity"
        || !model::kind(&item.kind).is_some_and(|kind| kind.shape == model::Shape::Device)
    {
        return Err("Očekává se elektro zařízení, nikoli trasa nebo jiná profese.".into());
    }
    if item.id.is_empty() || item.id.len() > 80 || item.name.len() > 80 {
        return Err("Neplatné ID nebo název zařízení.".into());
    }
    if let Field::Value(name) = &item.circuit {
        if name.len() > 40 {
            return Err("Označení okruhu je příliš dlouhé.".into());
        }
    }
    if let Field::Value(mount) = &item.mount {
        if !matches!(mount.as_str(), "recessed" | "surface") {
            return Err("Neplatný způsob montáže.".into());
        }
    }
    if let Field::Value(angle) = &item.angle {
        if !angle.is_finite() || !(0.0..=360.0).contains(angle) {
            return Err("Neplatné natočení.".into());
        }
    }
    if let Field::Value(height) = &item.mount_height {
        if !height.is_finite() || !(0.0..=20.0).contains(height) {
            return Err("Neplatná montážní výška.".into());
        }
    }
    if item.kind == "socketGroup" && !matches!(item.count, Field::Value(2..=5)) {
        return Err("Skupina vyžaduje 2 až 5 zásuvek.".into());
    }
    Ok(())
}

/// Změna se nejdřív skládá na klonu; chyba nevytvoří částečný zápis.
/// Úplnou strukturální validaci v1 následně provede `Editor.update_preview`.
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
        Operation::CircuitColor { name, color } => {
            circuits::set_color(&mut candidate, &name, color.as_deref())?
        }
        Operation::Create(device) => {
            ensure_device(&device)?;
            if source
                .floors
                .iter()
                .flat_map(items)
                .any(|item| item.id == device.id)
            {
                return Err("Elektro ID už existuje.".into());
            }
            if items(&candidate.floors[floor_index]).len() >= 500 {
                return Err("Podlaží už má 500 instalačních prvků.".into());
            }
            items_mut(&mut candidate.floors[floor_index]).push(device.clone());
            validation::placement(&device, &candidate.floors[floor_index])?;
        }
        Operation::Remove { id } => {
            let items = items_mut(&mut candidate.floors[floor_index]);
            let index = items
                .iter()
                .position(|item| {
                    item.id == id
                        && item.system == "electricity"
                        && model::kind(&item.kind)
                            .is_some_and(|kind| kind.shape == model::Shape::Device)
                })
                .ok_or("Elektro zařízení neexistuje.")?;
            items.remove(index);
        }
        Operation::Edit { id, change } => {
            let original_floor = &source.floors[floor_index];
            let index = items(original_floor)
                .iter()
                .position(|item| item.id == id && item.system == "electricity")
                .ok_or("Elektro zařízení neexistuje.")?;
            let old = &items(original_floor)[index];
            ensure_device(old)?;
            let mut next = old.clone();
            if let Some(kind) = change.kind {
                next.kind = kind;
            }
            if let Some(name) = change.name {
                next.name = name;
            }
            if let Some(phase) = change.phase {
                next.phase = phase;
            }
            if let Some(p) = change.position {
                let Field::Value(existing) = &old.p else {
                    return Err("Zařízení nemá původní polohu.".into());
                };
                let mut point = existing.clone();
                point.x = p.x;
                point.y = p.y;
                next.p = Field::Value(point);
            }
            if let Some(angle) = change.angle {
                next.angle = match angle {
                    Field::Value(value) => {
                        Field::Value(geometry::normal_angle(value).ok_or("Neplatný úhel.")?)
                    }
                    other => other,
                };
            }
            if let Some(count) = change.count {
                next.count = count;
            }
            if let Some(mount) = change.mount {
                next.mount = mount;
            }
            if let Some(height) = change.mount_height {
                next.mount_height = height;
            }
            if let Some(circuit) = change.circuit {
                next.circuit = circuit;
            }
            if let Some(fence_id) = change.fence_id {
                next.fence_id = fence_id;
            }
            ensure_device(&next)?;
            let moved = match (&old.p, &next.p) {
                (Field::Value(from), Field::Value(to))
                    if (from.x - to.x).hypot(from.y - to.y) > 1e-7 =>
                {
                    connections::moved_routes(original_floor, old, to)?
                }
                _ => Vec::new(),
            };
            let floor = &mut candidate.floors[floor_index];
            let items = items_mut(floor);
            items[index] = next.clone();
            for (route_index, route) in moved {
                items[route_index] = route;
            }
            validation::placement(&next, floor)?;
            if let Some(color) = change.circuit_color {
                let Field::Value(name) = &next.circuit else {
                    return Err("Barva vyžaduje pojmenovaný okruh.".into());
                };
                circuits::set_color(&mut candidate, name, color.as_deref())?;
            }
        }
    }
    *source = candidate;
    Ok(())
}
