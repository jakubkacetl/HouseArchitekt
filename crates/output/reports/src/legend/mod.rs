//! Čtecí legenda nad T29 soupisem; stav chybných odkazů se nepřepočítává.
use architecture::rooms::Phase;
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};
use views::routes::{code_prefix, route_codes};

use crate::{circuits, quantities::Summary};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Route {
    pub floor_id: String,
    pub id: String,
    pub code: String,
    pub name: String,
    pub system: String,
    pub kind: String,
    pub circuit: Option<String>,
    pub color: Option<String>,
    pub local_mm: Option<f64>,
    pub connected_mm: Option<f64>,
    pub label_position: Option<[f64; 2]>,
    pub issues: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Floor {
    pub id: String,
    pub name: String,
    pub active: bool,
    pub routes: Vec<Route>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Legend {
    pub floors: Vec<Floor>,
    pub circuits: Vec<circuits::Circuit>,
}

pub fn derive(project: &WorkingProject, phase: Phase, summary: &Summary) -> Legend {
    let source = project.source();
    let mut floors = Vec::new();
    for floor in &source.floors {
        let codes = route_codes(floor);
        let items = match &floor.installations {
            Field::Value(items) => items.as_slice(),
            _ => &[],
        };
        let routes = summary
            .routes
            .routes
            .iter()
            .filter(|route| route.floor_id == floor.id)
            .filter_map(|route| {
                let item = items.iter().find(|item| item.id == route.id)?;
                let circuit = match &item.circuit {
                    Field::Value(name) if !name.trim().is_empty() => Some(name.trim().to_owned()),
                    _ => None,
                };
                let color = if matches!(&item.phase, Field::Value(value) if value == "removed") {
                    Some("#9e3b3b".into())
                } else {
                    circuit
                        .as_deref()
                        .and_then(|name| electrical::circuits::color(source, name))
                        .map(str::to_owned)
                };
                let label_position = match &item.label_position {
                    Field::Value(p) => Some([p.x * 1000.0, p.y * 1000.0]),
                    _ => None,
                };
                Some(Route {
                    floor_id: floor.id.clone(),
                    id: route.id.clone(),
                    code: codes
                        .get(route.id.as_str())
                        .cloned()
                        .unwrap_or_else(|| format!("{}?", code_prefix(&item.system))),
                    name: item.name.clone(),
                    system: route.system.clone(),
                    kind: route.kind.clone(),
                    circuit,
                    color,
                    local_mm: route.local_mm,
                    connected_mm: route.connected_mm,
                    label_position,
                    issues: summary
                        .routes
                        .issues
                        .iter()
                        .filter(|issue| issue.floor_id == floor.id && issue.route_id == route.id)
                        .map(|issue| issue.reason.clone())
                        .collect(),
                })
            })
            .collect();
        floors.push(Floor {
            id: floor.id.clone(),
            name: floor.name.clone(),
            active: matches!(&source.active, Field::Value(id) if id == &floor.id),
            routes,
        });
    }
    floors.sort_by(|a, b| {
        let z = |id: &str| {
            source
                .floors
                .iter()
                .find(|f| f.id == id)
                .map_or(0.0, |f| f.z)
        };
        z(&a.id).total_cmp(&z(&b.id))
    });
    Legend {
        floors,
        circuits: circuits::overview(project, phase),
    }
}
