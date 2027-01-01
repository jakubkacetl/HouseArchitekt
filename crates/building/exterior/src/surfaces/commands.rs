//! Přidání, úprava a odstranění v1 venkovní plochy; platnost ověří Editor.

use super::style;
use serialization::v1::schema::{self, Field};

pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    create: bool,
    input: Option<&schema::Outdoor>,
) -> Result<(), String> {
    let floor = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    if !matches!(floor.outdoor, Field::Value(_)) {
        floor.outdoor = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.outdoor else {
        unreachable!()
    };
    let existing = items.iter().position(|item| item.id == id);
    if create && (existing.is_some() || id.is_empty() || input.is_none()) {
        return Err("Plocha už existuje nebo chybí její návrh/ID.".into());
    }
    if !create && existing.is_none() {
        return Err("Plocha už neexistuje.".into());
    }
    if let Some(input) = input {
        if input.id != id || style(&input.kind).is_none() {
            return Err("Neplatné ID nebo typ venkovní plochy.".into());
        }
        if let Some(position) = existing {
            let current = &mut items[position];
            current.kind = input.kind.clone();
            current.width = input.width.clone();
            current.points = input
                .points
                .iter()
                .enumerate()
                .map(|(index, point)| {
                    if let Some(old) = current.points.get(index) {
                        let mut saved = old.clone();
                        saved.x = point.x;
                        saved.y = point.y;
                        saved
                    } else {
                        point.clone()
                    }
                })
                .collect();
        } else {
            items.push(input.clone());
        }
    } else {
        items.remove(existing.expect("ověřená plocha"));
    }
    Ok(())
}
