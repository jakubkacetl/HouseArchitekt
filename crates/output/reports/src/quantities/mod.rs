//! Orientační množství. Trasy se sčítají místně jednou, platný prostup jednou.

use std::collections::BTreeMap;

use architecture::rooms::Phase;
use heating::underfloor::loops::{self, rooms};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

use crate::networks::{self, Issue, Overview};

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Row {
    pub system: String,
    pub item: String,
    pub unit: &'static str,
    pub quantity: f64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub rows: Vec<Row>,
    pub routes: Overview,
    /// `false` znamená, že uvedené hodnoty jsou jen známý místní součet.
    pub complete: bool,
}

fn add(
    rows: &mut BTreeMap<(String, String, &'static str), f64>,
    system: &str,
    item: String,
    unit: &'static str,
    amount: f64,
) {
    *rows.entry((system.into(), item, unit)).or_default() += amount;
}

fn material(name: &str, size_mm: Option<u32>) -> String {
    match size_mm {
        Some(size) => format!("{name} · {size} mm"),
        None => name.into(),
    }
}

/// Výkaz používá jednu v1 variantu, společný fázový filtr a rozlišení profesí.
/// Chybný link, cesta nebo podlahová smyčka ponechá dosažitelný místní součet.
pub fn summarize(project: &WorkingProject, phase: Phase) -> Summary {
    summarize_with_filter(project, phase, None)
}

fn summarize_with_filter(
    project: &WorkingProject,
    phase: Phase,
    systems: Option<&[String]>,
) -> Summary {
    let mut routes = networks::inspect_filtered(project, phase, systems);
    let mut rows = BTreeMap::new();
    let by_route: BTreeMap<_, _> = routes
        .routes
        .iter()
        .map(|r| ((r.floor_id.as_str(), r.id.as_str()), r))
        .collect();
    for route in &routes.routes {
        if let Some(length) = route.local_mm {
            add(
                &mut rows,
                &route.system,
                material(&route.material, route.size_mm),
                "mm",
                length,
            );
        }
    }
    for link in &routes.connections {
        if let Some(route) = by_route.get(&(link.source_floor_id.as_str(), link.source_id.as_str()))
        {
            add(
                &mut rows,
                &route.system,
                material(&route.material, route.size_mm),
                "mm",
                link.length_mm,
            );
        }
    }
    for floor in &project.source().floors {
        if let Field::Value(items) = &floor.installations {
            for item in items.iter().filter(|item| {
                !matches!(item.points, Field::Value(_))
                    && phase.includes(&item.phase)
                    && systems
                        .is_none_or(|systems| systems.iter().any(|system| system == &item.system))
            }) {
                if item.system == "underfloor" && item.kind == "zone" {
                    let layout = if matches!(item.room_anchor, Field::Value(_)) {
                        rooms::derive(project, &floor.id, item)
                            .map(|layout| layout.circuits.iter().map(|c| c.total_mm).sum::<f64>())
                    } else {
                        loops::manual_rectangle(item)
                            .map(|layout| layout.loops.iter().map(|l| l.total_mm).sum::<f64>())
                            .map_err(str::to_owned)
                    };
                    match layout {
                        Ok(length_mm) => add(
                            &mut rows,
                            &item.system,
                            material(
                                "Potrubí smyček",
                                match item.size {
                                    Field::Value(size) => Some(size),
                                    _ => None,
                                },
                            ),
                            "mm",
                            length_mm,
                        ),
                        Err(error) => routes.issues.push(Issue {
                            floor_id: floor.id.clone(),
                            route_id: item.id.clone(),
                            target_id: None,
                            reason: format!("invalidHeatingArea: {error}"),
                        }),
                    }
                } else {
                    let count = if item.kind == "socketGroup" {
                        match item.count {
                            Field::Value(count) => count,
                            _ => 1,
                        }
                    } else {
                        1
                    };
                    add(
                        &mut rows,
                        &item.system,
                        if item.kind == "socketGroup" {
                            "socket".into()
                        } else {
                            item.kind.clone()
                        },
                        "ks",
                        f64::from(count),
                    );
                }
            }
        }
    }
    routes.complete = routes.issues.is_empty();
    let complete = routes.complete;
    Summary {
        rows: rows
            .into_iter()
            .map(|((system, item, unit), quantity)| Row {
                system,
                item,
                unit,
                quantity,
            })
            .collect(),
        routes,
        complete,
    }
}

/// Jeden filtr profesí nad stejným soupisem; číslování a vazby vznikly před filtrem.
pub fn summarize_filtered(project: &WorkingProject, phase: Phase, systems: &[String]) -> Summary {
    summarize_with_filter(project, phase, Some(systems))
}
