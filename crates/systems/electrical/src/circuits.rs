//! Označení a barvy okruhů čtou jediný v1 projekt, bez vlastní databáze.
use serialization::v1::schema::{self, Field};

pub const PALETTE: [&str; 11] = [
    "#b52a3a", "#a44d11", "#806200", "#377526", "#007978", "#1466ae", "#4d53b0", "#893c91",
    "#ad326b", "#79503b", "#4b5b68",
];

pub fn key(name: &str) -> String {
    name.trim().to_lowercase()
}

pub fn color<'a>(project: &'a schema::Project, name: &str) -> Option<&'a str> {
    let key = key(name);
    match &project.circuit_colors {
        Field::Value(colors) => colors.get(&key).map(String::as_str),
        _ => None,
    }
}

pub fn names(project: &schema::Project) -> Vec<String> {
    let mut names = Vec::new();
    let mut seen = std::collections::BTreeSet::new();
    for floor in &project.floors {
        if let Field::Value(items) = &floor.installations {
            for item in items.iter().filter(|item| item.system == "electricity") {
                if let Field::Value(name) = &item.circuit {
                    let normalized = key(name);
                    if !normalized.is_empty() && seen.insert(normalized) {
                        names.push(name.trim().into());
                    }
                }
            }
        }
    }
    names
}

/// Celý E1 přebírá z T23; nevzniká druhý výpočet tras.
pub fn connected_route_length_mm(project: &schema::Project, route_id: &str) -> Option<f64> {
    routes::links::resolve(project)
        .routes
        .into_iter()
        .find(|route| route.id == route_id)
        .and_then(|route| route.connected_length_mm)
}

pub fn set_color(
    project: &mut schema::Project,
    name: &str,
    selected: Option<&str>,
) -> Result<(), String> {
    let key = key(name);
    if key.is_empty() || key.len() > 80 {
        return Err("Chybí platné označení okruhu.".into());
    }
    if let Some(value) = selected {
        if !PALETTE.contains(&value) {
            return Err("Barva není v původní paletě okruhů.".into());
        }
    }
    if !matches!(project.circuit_colors, Field::Value(_)) {
        project.circuit_colors = Field::Value(Default::default());
    }
    let Field::Value(colors) = &mut project.circuit_colors else {
        unreachable!()
    };
    if let Some(value) = selected {
        colors.insert(key, value.into());
    } else {
        colors.remove(&key);
    }
    Ok(())
}
