//! Změny plotu a bran v jediném kandidátu Editoru. Uložená v1 pole mimo změnu zůstávají.

use super::{propose_reposition, Point};
use serialization::v1::schema::{self, Field};

fn floor_index(source: &schema::Project, id: &str) -> Result<usize, String> {
    source
        .floors
        .iter()
        .position(|floor| floor.id == id)
        .ok_or("Chybí podlaží.".into())
}

fn fences(floor: &schema::Floor) -> &[schema::Fence] {
    match &floor.fences {
        Field::Value(items) => items,
        _ => &[],
    }
}

fn fences_mut(floor: &mut schema::Floor) -> &mut Vec<schema::Fence> {
    if !matches!(floor.fences, Field::Value(_)) {
        floor.fences = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.fences else {
        unreachable!()
    };
    items
}

/// `input=None` odstraňuje. Nový prvek vyžaduje vlastní ID, editace ho nemění.
pub fn fence(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    create: bool,
    input: Option<&schema::Fence>,
) -> Result<(), String> {
    let index = floor_index(source, floor_id)?;
    let old = fences(&source.floors[index])
        .iter()
        .find(|item| item.id == id)
        .cloned();
    if create && (old.is_some() || id.is_empty() || input.is_none()) {
        return Err("Plot už existuje nebo chybí jeho návrh/ID.".into());
    }
    if !create && old.is_none() {
        return Err("Plot už neexistuje.".into());
    }
    if let Some(input) = input {
        if input.id != id {
            return Err("ID plotu se nesmí změnit.".into());
        }
        if create {
            let proposal = propose_reposition(
                &source.floors[index],
                input,
                Point::from(&input.a),
                Point::from(&input.b),
            )
            .map_err(|e| format!("Neplatný plot: {e:?}"))?;
            debug_assert!(proposal.devices.is_empty());
            fences_mut(&mut source.floors[index]).push(input.clone());
        } else {
            let old = old.expect("ověřený plot");
            let mut candidate = old.clone();
            candidate.thickness = input.thickness;
            candidate.height = input.height;
            let proposal = propose_reposition(
                &source.floors[index],
                &candidate,
                Point::from(&input.a),
                Point::from(&input.b),
            )
            .map_err(|e| format!("Posun plotu odmítnut: {e:?}"))?;
            let floor = &mut source.floors[index];
            let current = fences_mut(floor)
                .iter_mut()
                .find(|item| item.id == id)
                .expect("ověřený plot");
            current.a.x = input.a.x;
            current.a.y = input.a.y;
            current.b.x = input.b.x;
            current.b.y = input.b.y;
            current.thickness = input.thickness;
            current.height = input.height;
            if let Field::Value(installations) = &mut floor.installations {
                for pose in proposal.devices {
                    if let Some(device) = installations.iter_mut().find(|item| item.id == pose.id) {
                        if let Field::Value(point) = &mut device.p {
                            point.x = pose.attached.x;
                            point.y = pose.attached.y;
                        }
                    }
                }
            }
        }
    } else {
        let floor = &mut source.floors[index];
        fences_mut(floor).retain(|item| item.id != id);
        if let Field::Value(installations) = &mut floor.installations {
            for device in installations {
                if matches!(&device.fence_id, Field::Value(target) if target == id) {
                    device.fence_id = Field::Missing; // původní JS odstraní jen vazbu, polohu ponechá
                }
            }
        }
    }
    Ok(())
}

pub fn gate(
    source: &mut schema::Project,
    floor_id: &str,
    fence_id: &str,
    id: &str,
    create: bool,
    input: Option<&schema::Gate>,
) -> Result<(), String> {
    let index = floor_index(source, floor_id)?;
    let old = fences(&source.floors[index])
        .iter()
        .find(|item| item.id == fence_id)
        .ok_or("Plot už neexistuje.")?;
    let mut candidate = old.clone();
    let existing = candidate.gates.iter().position(|item| item.id == id);
    if create && (existing.is_some() || id.is_empty() || input.is_none()) {
        return Err("Brána už existuje nebo chybí její návrh/ID.".into());
    }
    if !create && existing.is_none() {
        return Err("Brána už neexistuje.".into());
    }
    if let Some(input) = input {
        if input.id != id {
            return Err("ID brány se nesmí změnit.".into());
        }
        if let Some(position) = existing {
            let gate = &mut candidate.gates[position];
            gate.kind = input.kind.clone();
            gate.offset = input.offset;
            gate.width = input.width;
            gate.height = input.height;
            gate.outward = input.outward;
        } else {
            candidate.gates.push(input.clone());
        }
    } else {
        candidate.gates.remove(existing.expect("ověřená brána"));
    }
    // Beze změny osy: stejná validace otvorů a navázaných zařízení jako při posunu plotu.
    propose_reposition(
        &source.floors[index],
        &candidate,
        Point::from(&candidate.a),
        Point::from(&candidate.b),
    )
    .map_err(|e| format!("Brána odmítnuta: {e:?}"))?;
    let current = fences_mut(&mut source.floors[index])
        .iter_mut()
        .find(|item| item.id == fence_id)
        .expect("ověřený plot");
    current.gates = candidate.gates;
    Ok(())
}
