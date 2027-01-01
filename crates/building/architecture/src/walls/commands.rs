//! Jediný návrh pro všechny konce sdílející tažený konec vybrané zdi.
use super::{contact, end_for_length, snapshot, Contact, Error, Selection, Wall};
use primitives::Mm;
use serialization::v1::{
    decode::{DecodeError, ValidationError, WorkingProject},
    mapping::{self, EditError},
    to_meters,
};
use std::{collections::HashMap, fmt};

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::WallTooShort(id) => return write!(f, "Zeď {id} by byla kratší než 50 mm."),
            Self::OpeningOutside(id) => return write!(f, "Otvor {id} by přesáhl konec zdi."),
            Self::LintelOutside(id) => return write!(f, "Překlad {id} by přesáhl konec zdi."),
            Self::FloorNotFound => "Vybrané podlaží už neexistuje.",
            Self::WallNotFound => "Vybraná zeď už na podlaží neexistuje.",
            Self::InvalidThickness => "Zadejte tloušťku zdi od 30 do 5 000 mm.",
            Self::InvalidMaterial => "Neznámý materiál zdi.",
            Self::LintelTooWide(id) => return write!(f, "Překlad {id} by přesáhl líc zdi."),
            Self::InvalidLength => "Zadejte délku zdi od 50 do 2 829 000 mm.",
            Self::OutsidePlan => "Nový konec zdi je mimo rozsah ±1 000 000 mm.",
            Self::InteriorContact => "Úprava zasahuje do styku s vnitřním bodem průběžné zdi.",
            Self::AmbiguousCorner => "Nelze jednoznačně zachovat všechny spojené konce zdí.",
        })
    }
}

impl std::error::Error for Error {}

/// Vrátí úplný ověřený návrh, při stejné délce žádnou změnu.
/// Výchozí projekt zůstane vždy beze změny. Otvory si ponechají vzdálenosti od A.
pub fn propose_length(
    project: &WorkingProject,
    selection: &Selection,
    length: Mm,
) -> Result<Option<WorkingProject>, EditError<Error>> {
    propose(
        project,
        selection,
        Change {
            length: Some(length),
            ..Change::default()
        },
    )
}

/// Úplné zadání jednoho náhledu vůči potvrzenému projektu.
/// Nezadané údaje se nepřepisují, ani když v původním JSON chybějí.
#[derive(Clone, Copy, Debug, Default)]
pub struct Change<'a> {
    pub length: Option<Mm>,
    /// Posun A po původní ose AB v mm; B zůstává pevné.
    pub a_shift: Option<Mm>,
    pub thickness: Option<Mm>,
    pub material: Option<&'a str>,
}

pub fn propose(
    project: &WorkingProject,
    selection: &Selection,
    change: Change<'_>,
) -> Result<Option<WorkingProject>, EditError<Error>> {
    let selected = snapshot(project, selection).map_err(EditError::Tool)?;
    if change.length.is_some() && change.a_shift.is_some() {
        return Err(EditError::Tool(Error::InvalidLength));
    }
    if change
        .thickness
        .is_some_and(|mm| !(30.0..=5000.0).contains(&mm.value()))
    {
        return Err(EditError::Tool(Error::InvalidThickness));
    }
    if let Some(material) = change.material {
        if !matches!(material, "" | "brick" | "aac" | "drywall") {
            return Err(EditError::Tool(Error::InvalidMaterial));
        }
    }
    let moving_end = if change.a_shift.is_some() {
        Contact::A
    } else {
        Contact::B
    };
    let target = if change.a_shift.is_some_and(|shift| shift.value() == 0.0) {
        selected.a
    } else if let Some(shift) = change.a_shift {
        let length = Mm::new(selected.length.value() - shift.value())
            .ok_or(EditError::Tool(Error::InvalidLength))?;
        end_for_length(selected.b, selected.a, length).map_err(EditError::Tool)?
    } else {
        match change.length {
            Some(length) if length != selected.length => {
                end_for_length(selected.a, selected.b, length).map_err(EditError::Tool)?
            }
            _ => selected.b,
        }
    };
    let original = if moving_end == Contact::A {
        selected.a
    } else {
        selected.b
    };
    let mut moving = HashMap::new();
    if target != original {
        moving.insert(selection.wall_id.as_str(), moving_end);
        let neighbors = if moving_end == Contact::A {
            &selected.at_a
        } else {
            &selected.at_b
        };
        for neighbor in neighbors {
            if neighbor.contact == Contact::Interior {
                return Err(EditError::Tool(Error::InteriorContact));
            }
            moving.insert(neighbor.wall_id.as_str(), neighbor.contact);
        }
        check_contacts(project, selection, &moving).map_err(EditError::Tool)?;
    }

    // mapping::edit ověřuje geometrii všech zdí, otvorů i překladů a návrat přes JSON v1.
    let candidate = mapping::edit(project, |source| {
        let floor = source
            .floors
            .iter_mut()
            .find(|f| f.id == selection.floor_id)
            .ok_or(Error::FloorNotFound)?;
        for wall in &mut floor.walls {
            if wall.id == selection.wall_id {
                if let Some(mm) = change.thickness.filter(|mm| *mm != selected.thickness) {
                    wall.thickness = to_meters(mm);
                }
                if let Some(material) = change.material {
                    wall.material = super::Field::Value(material.into());
                }
                if moving_end == Contact::A && target != original {
                    // Stejný desetinný posun jako úchyt; souřadnice konce jsou
                    // samostatně zaokrouhlené na 1e-6 mm v end_for_length.
                    let delta = to_meters(change.a_shift.expect("pohyb A má posun"));
                    for opening in &mut wall.openings {
                        opening.offset -= delta;
                        if let super::Field::Value(parts) = &mut opening.lintels {
                            for lintel in parts {
                                // Historická samostatná poloha je od A, nikoli od otvoru.
                                if let super::Field::Value(position) = &mut lintel.position {
                                    position.start -= delta;
                                }
                            }
                        }
                    }
                }
            }
            let point = match moving.get(wall.id.as_str()) {
                Some(Contact::A) => &mut wall.a,
                Some(Contact::B) => &mut wall.b,
                Some(Contact::Interior) => return Err(Error::InteriorContact),
                None => continue,
            };
            // Ponechat rozšíření bodu i veškerý obsah zdi.
            point.x = to_meters(target.x);
            point.y = to_meters(target.y);
        }
        Ok(())
    })
    .map_err(|err| geometry_error(project, selection, err))?;

    if let Some(after) = candidate.as_ref().filter(|_| !moving.is_empty()) {
        check_contacts(after, selection, &moving).map_err(EditError::Tool)?;
    }
    Ok(candidate)
}

// U změny délky je jedinou proměnnou mezí geometrie délka dotčené osy.
fn geometry_error(
    project: &WorkingProject,
    selection: &Selection,
    err: EditError<Error>,
) -> EditError<Error> {
    if let EditError::Decode(DecodeError::Validation(ValidationError::InvalidField {
        object,
        field: "transverse",
    })) = &err
    {
        return EditError::Tool(Error::LintelTooWide(object.clone()));
    }
    let EditError::Decode(DecodeError::Validation(ValidationError::InvalidField {
        object,
        field: "geometry",
    })) = &err
    else {
        return err;
    };
    let Some(floor) = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == selection.floor_id)
    else {
        return err;
    };
    for wall in &floor.walls {
        if wall.id == *object {
            return EditError::Tool(Error::WallTooShort(object.clone()));
        }
        for opening in &wall.openings {
            if opening.id == *object {
                return EditError::Tool(Error::OpeningOutside(object.clone()));
            }
            if let super::Field::Value(parts) = &opening.lintels {
                if parts.iter().any(|part| part.id == *object) {
                    return EditError::Tool(Error::LintelOutside(object.clone()));
                }
            }
        }
    }
    err
}

// Před přesunem i po něm prověřit oba směry T-styku. Také konec jiné zdi
// může ležet uvnitř upravované osy, aniž by patřil do seznamu u B.
fn check_contacts(
    project: &WorkingProject,
    selection: &Selection,
    moving: &HashMap<&str, Contact>,
) -> Result<(), Error> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == selection.floor_id)
        .ok_or(Error::FloorNotFound)?;
    for wall in &floor.walls {
        let Some(&end) = moving.get(wall.id.as_str()) else {
            continue;
        };
        let node = if end == Contact::A { wall.a } else { wall.b };
        for other in floor.walls.iter().filter(|w| w.id != wall.id) {
            if touches_interior(other, wall) {
                return Err(Error::InteriorContact);
            }
            match contact(node, other) {
                Some(Contact::Interior) => return Err(Error::InteriorContact),
                Some(at) if moving.get(other.id.as_str()) != Some(&at) => {
                    return Err(Error::AmbiguousCorner);
                }
                _ => {}
            }
        }
    }
    Ok(())
}

fn touches_interior(other: &Wall, wall: &Wall) -> bool {
    [other.a, other.b]
        .into_iter()
        .any(|p| contact(p, wall) == Some(Contact::Interior))
}
