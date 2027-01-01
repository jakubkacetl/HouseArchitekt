//! Přehled názvů okruhů v jedné variantě, nezávislý na číslech tras.
use std::collections::BTreeMap;

use architecture::rooms::Phase;
use electrical::circuits;
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Circuit {
    pub name: String,
    pub color: Option<String>,
    pub route_count: usize,
    pub device_count: usize,
    pub floors: Vec<String>,
}

pub fn overview(project: &WorkingProject, phase: Phase) -> Vec<Circuit> {
    let mut groups: BTreeMap<String, Circuit> = BTreeMap::new();
    for floor in &project.source().floors {
        let Field::Value(items) = &floor.installations else {
            continue;
        };
        for item in items
            .iter()
            .filter(|item| item.system == "electricity" && phase.includes(&item.phase))
        {
            let Field::Value(name) = &item.circuit else {
                continue;
            };
            let key = circuits::key(name);
            if key.is_empty() {
                continue;
            }
            let entry = groups.entry(key).or_insert_with(|| Circuit {
                name: name.trim().into(),
                color: circuits::color(project.source(), name).map(str::to_owned),
                route_count: 0,
                device_count: 0,
                floors: Vec::new(),
            });
            if matches!(item.points, Field::Value(_)) {
                entry.route_count += 1;
            } else {
                entry.device_count += 1;
            }
            if !entry.floors.contains(&floor.id) {
                entry.floors.push(floor.id.clone());
            }
        }
    }
    groups.into_values().collect()
}
