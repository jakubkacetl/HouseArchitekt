//! Seskupení překladů nad jedním otvorem. Podélný vzorec `lintel_span` se nemění.
use crate::lintel_span;
use primitives::Mm;
use serialization::v1::schema::{self, Field};
use std::collections::BTreeMap;

#[derive(Clone, Debug)]
pub struct Part {
    pub id: String,
    pub coupling: Option<u32>,
    pub start_mm: f64,
    pub end_mm: f64,
    pub transverse_mm: f64,
    pub width_mm: f64,
}
#[derive(Clone, Debug)]
pub struct Group {
    pub number: u32,
    pub member_ids: Vec<String>,
    pub common_start_mm: f64,
    pub common_end_mm: f64,
    pub note: String,
    pub rod_count: Option<u32>,
    pub rod_offsets_mm: Vec<f64>,
}
#[derive(Clone, Debug)]
pub struct Layout {
    pub parts: Vec<Part>,
    pub groups: Vec<Group>,
    pub unconnected: usize,
    pub unrecorded: usize,
}

fn span(opening: &schema::Opening, part: &schema::Lintel) -> Option<(f64, f64)> {
    if let Field::Value(position) = &part.position {
        return Some((
            position.start * 1000.0,
            (position.start + position.length) * 1000.0,
        ));
    }
    let (Field::Value(start), Field::Value(end)) = (&part.bearing_start, &part.bearing_end) else {
        return None;
    };
    let span = lintel_span(
        Mm::new(opening.offset * 1000.0)?,
        Mm::new(opening.width * 1000.0)?,
        Mm::new(start * 1000.0)?,
        Mm::new(end * 1000.0)?,
    )
    .ok()?;
    Some((span.start().value(), span.end().value()))
}

pub fn layout(opening: &schema::Opening) -> Layout {
    let parts = match &opening.lintels {
        Field::Value(items) => items
            .iter()
            .filter_map(|part| {
                let (start_mm, end_mm) = span(opening, part)?;
                Some(Part {
                    id: part.id.clone(),
                    coupling: match &part.coupling {
                        Field::Value(group) => Some(*group),
                        _ => None,
                    },
                    start_mm,
                    end_mm,
                    transverse_mm: part.transverse * 1000.0,
                    width_mm: part.width * 1000.0,
                })
            })
            .collect::<Vec<_>>(),
        _ => Vec::new(),
    };
    let notes = match &opening.lintel_coupling_notes {
        Field::Value(notes) => Some(notes),
        _ => None,
    };
    let rods = match &opening.lintel_rod_counts {
        Field::Value(rods) => Some(rods),
        _ => None,
    };
    let groups = (1..=6)
        .filter_map(|number| {
            let members: Vec<_> = parts
                .iter()
                .filter(|part| part.coupling == Some(number))
                .collect();
            if members.len() < 2 {
                return None;
            }
            let common_start_mm = members
                .iter()
                .map(|part| part.start_mm)
                .fold(f64::NEG_INFINITY, f64::max);
            let common_end_mm = members
                .iter()
                .map(|part| part.end_mm)
                .fold(f64::INFINITY, f64::min);
            let rod_count = rods.and_then(|map| map.get(&number.to_string()).copied());
            let rod_offsets_mm = match rod_count {
                Some(count) if common_end_mm - common_start_mm > 0.01 => (1..=count)
                    .map(|index| {
                        common_start_mm
                            + (common_end_mm - common_start_mm) * f64::from(index)
                                / f64::from(count + 1)
                    })
                    .collect(),
                _ => Vec::new(),
            };
            Some(Group {
                number,
                member_ids: members.iter().map(|part| part.id.clone()).collect(),
                common_start_mm,
                common_end_mm,
                note: notes
                    .and_then(|map| map.get(&number.to_string()))
                    .cloned()
                    .unwrap_or_default(),
                rod_count,
                rod_offsets_mm,
            })
        })
        .collect();
    Layout {
        unconnected: parts.iter().filter(|part| part.coupling == Some(0)).count(),
        unrecorded: parts.iter().filter(|part| part.coupling.is_none()).count(),
        parts,
        groups,
    }
}

/// Přenastaví jen skupiny a jejich metadata. Ostatní pole otvoru a překladů zůstanou.
pub fn apply(
    opening: &mut schema::Opening,
    groups: &[Option<u32>],
    notes: &BTreeMap<String, String>,
    rods: &BTreeMap<String, u32>,
) -> Result<(), String> {
    let Field::Value(parts) = &mut opening.lintels else {
        return Err("Otvor nemá překlady.".into());
    };
    if groups.len() != parts.len() {
        return Err("Počet překladů se změnil.".into());
    }
    let mut counts = [0usize; 7];
    for group in groups.iter().flatten() {
        if *group > 6 {
            return Err("Neznámá skupina spřažení.".into());
        }
        if *group > 0 {
            counts[*group as usize] += 1;
        }
    }
    if counts[1..].contains(&1) {
        return Err("Skupina musí mít alespoň dva překlady.".into());
    }
    let valid_key = |key: &str| {
        key.parse::<usize>().ok().is_some_and(|number| {
            number > 0 && number <= 6 && counts[number] >= 2 && key == number.to_string()
        })
    };
    if notes
        .iter()
        .any(|(key, note)| !valid_key(key) || note.encode_utf16().count() > 240)
        || rods
            .iter()
            .any(|(key, count)| !valid_key(key) || !(1..=100).contains(count))
    {
        return Err("Neplatná poznámka nebo počet tyčí spřažení.".into());
    }
    for (part, group) in parts.iter_mut().zip(groups) {
        part.coupling = group.map_or(Field::Missing, Field::Value);
    }
    opening.lintel_coupling_notes = if notes.is_empty() {
        Field::Missing
    } else {
        Field::Value(notes.clone())
    };
    opening.lintel_rod_counts = if rods.is_empty() {
        Field::Missing
    } else {
        Field::Value(rods.clone())
    };
    Ok(())
}
