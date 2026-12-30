//! Místní a explicitní délky T23. Neplatný odkaz ponechá místní délku,
//! ale celkový soupis označí jako neúplný.

mod review;
pub use review::Finding;

use std::collections::BTreeSet;

use architecture::rooms::Phase;
use routes::links::{self, LinkStatus};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};
use views::routes::route_codes;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteLength {
    pub floor_id: String,
    pub id: String,
    pub code: String,
    pub system: String,
    pub kind: String,
    pub material: String,
    pub size_mm: Option<u32>,
    pub local_mm: Option<f64>,
    /// Jen pokud je celá explicitně propojená skupina úplná.
    pub connected_mm: Option<f64>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionLength {
    pub source_floor_id: String,
    pub source_id: String,
    pub target_floor_id: String,
    pub target_id: String,
    pub length_mm: f64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Issue {
    pub floor_id: String,
    pub route_id: String,
    pub target_id: Option<String>,
    pub reason: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    pub routes: Vec<RouteLength>,
    pub connections: Vec<ConnectionLength>,
    pub issues: Vec<Issue>,
    pub findings: Vec<Finding>,
    pub complete: bool,
}

/// Fázový filtr je stejný jako v pohledech; čísla tras zahrnují i skryté fáze.
/// Pro běžný výkaz použij `Phase::After` (bez odstraněných prvků).
pub fn inspect(project: &WorkingProject, phase: Phase) -> Overview {
    inspect_filtered(project, phase, None)
}

pub fn inspect_filtered(
    project: &WorkingProject,
    phase: Phase,
    systems: Option<&[String]>,
) -> Overview {
    let source = project.source();
    let resolved = links::resolve(source);
    let mut routes = Vec::new();
    let mut included = BTreeSet::new();
    let mut issues = Vec::new();
    for floor in &source.floors {
        let codes = route_codes(floor);
        if let Field::Value(items) = &floor.installations {
            for item in items.iter().filter(|item| {
                matches!(item.points, Field::Value(_))
                    && phase.includes(&item.phase)
                    && systems
                        .is_none_or(|systems| systems.iter().any(|system| system == &item.system))
            }) {
                let key = (floor.id.clone(), item.id.clone());
                included.insert(key.clone());
                let length = resolved
                    .routes
                    .iter()
                    .find(|r| r.floor_id == floor.id && r.id == item.id);
                let local_mm = length.and_then(|r| r.local_length_mm);
                if local_mm.is_none() {
                    issues.push(Issue {
                        floor_id: floor.id.clone(),
                        route_id: item.id.clone(),
                        target_id: None,
                        reason: "invalidPath".into(),
                    });
                }
                routes.push(RouteLength {
                    floor_id: floor.id.clone(),
                    id: item.id.clone(),
                    code: codes
                        .get(item.id.as_str())
                        .cloned()
                        .unwrap_or_else(|| item.id.clone()),
                    system: item.system.clone(),
                    kind: item.kind.clone(),
                    material: match &item.material_type {
                        Field::Value(value) if !value.trim().is_empty() => value.trim().into(),
                        _ => item.kind.clone(),
                    },
                    size_mm: match item.size {
                        Field::Value(value) => Some(value),
                        _ => None,
                    },
                    local_mm,
                    connected_mm: length.and_then(|r| r.connected_length_mm),
                });
            }
        }
    }
    let mut connections = Vec::new();
    let mut seen = BTreeSet::new();
    for link in &resolved.links {
        if !included.contains(&(link.source_floor_id.clone(), link.source_id.clone())) {
            continue;
        }
        let target_visible = link
            .target_floor_id
            .as_ref()
            .is_some_and(|floor| included.contains(&(floor.clone(), link.target_id.clone())));
        if link.status != LinkStatus::Connected || !target_visible {
            issues.push(Issue {
                floor_id: link.source_floor_id.clone(),
                route_id: link.source_id.clone(),
                target_id: Some(link.target_id.clone()),
                reason: if !target_visible && link.status == LinkStatus::Connected {
                    "targetOutsidePhase".into()
                } else {
                    link.status.as_str().into()
                },
            });
            continue;
        }
        let target_floor_id = link.target_floor_id.clone().expect("resolved target");
        let mut endpoints = [
            (
                link.source_floor_id.clone(),
                link.source_id.clone(),
                link.source_end.clone(),
            ),
            (
                target_floor_id.clone(),
                link.target_id.clone(),
                link.target_end.clone(),
            ),
        ];
        endpoints.sort();
        if seen.insert(endpoints) {
            if let Some(length_mm) = link.length_mm {
                connections.push(ConnectionLength {
                    source_floor_id: link.source_floor_id.clone(),
                    source_id: link.source_id.clone(),
                    target_floor_id,
                    target_id: link.target_id.clone(),
                    length_mm,
                });
            } else {
                issues.push(Issue {
                    floor_id: link.source_floor_id.clone(),
                    route_id: link.source_id.clone(),
                    target_id: Some(link.target_id.clone()),
                    reason: "invalidPath".into(),
                });
            }
        }
    }
    let findings = review::inspect(project, phase, &resolved, &included);
    let complete = issues.is_empty();
    if !complete {
        for route in &mut routes {
            route.connected_mm = None;
        }
    }
    Overview {
        routes,
        connections,
        issues,
        findings,
        complete,
    }
}
