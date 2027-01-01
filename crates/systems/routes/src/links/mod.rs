//! Explicitní v1 vazby tras mezi podlažími a jejich úplná délka.
//! Neplatná vazba nikdy nenahrazuje místní trasu domnělou spojnicí podle XY.

use std::collections::{BTreeMap, BTreeSet};

use serialization::v1::schema::{self, Field};

use crate::{floor_link, path_length, route_path, Point3};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LinkStatus {
    Connected,
    MissingTarget,
    AmbiguousTarget,
    InvalidEnd,
    WrongSystem,
    WrongDirection,
    Cycle,
    InvalidPath,
}

impl LinkStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Connected => "connected",
            Self::MissingTarget => "missingTarget",
            Self::AmbiguousTarget => "ambiguousTarget",
            Self::InvalidEnd => "invalidEnd",
            Self::WrongSystem => "wrongSystem",
            Self::WrongDirection => "wrongDirection",
            Self::Cycle => "cycle",
            Self::InvalidPath => "invalidPath",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Link {
    pub source_id: String,
    pub source_floor_id: String,
    pub source_end: String,
    pub target_id: String,
    pub target_floor_id: Option<String>,
    pub target_end: String,
    pub status: LinkStatus,
    pub length_mm: Option<f64>,
    pub path: Option<[Point3; 3]>,
}

#[derive(Clone, Debug)]
pub struct Route {
    pub id: String,
    pub floor_id: String,
    pub local_length_mm: Option<f64>,
    /// Délka celé souvislé explicitně propojené skupiny, jen pokud je úplná.
    pub connected_length_mm: Option<f64>,
}

#[derive(Clone, Debug)]
pub struct Network {
    pub routes: Vec<Route>,
    pub links: Vec<Link>,
}

struct Entry<'a> {
    floor: &'a schema::Floor,
    item: &'a schema::Installation,
    path: Option<Vec<Point3>>,
    length: Option<f64>,
}

fn endpoint(path: &[Point3], end: &str) -> Option<Point3> {
    match end {
        "start" => path.first().copied(),
        "end" => path.last().copied(),
        _ => None,
    }
}

fn references(
    item: &schema::Installation,
) -> impl Iterator<Item = (&'static str, &schema::RouteLink)> {
    [("start", &item.start_link), ("end", &item.end_link)]
        .into_iter()
        .filter_map(|(end, value)| match value {
            Field::Value(link) => Some((end, link)),
            _ => None,
        })
}

fn reaches(
    entries: &[Entry<'_>],
    by_id: &BTreeMap<&str, Vec<usize>>,
    at: usize,
    source: usize,
    seen: &mut BTreeSet<usize>,
) -> bool {
    if at == source {
        return true;
    }
    if !seen.insert(at) {
        return false;
    }
    references(entries[at].item).any(|(_, link)| {
        by_id.get(link.id.as_str()).is_some_and(|targets| {
            targets
                .iter()
                .any(|&target| reaches(entries, by_id, target, source, seen))
        })
    })
}

/// Vrací místní délku i při neplatném cíli; úplný součet pak zůstane `None`.
/// Cíl určuje výhradně `startLink`/`endLink`, nikoli shoda půdorysných bodů.
pub fn resolve(project: &schema::Project) -> Network {
    let entries: Vec<_> = project
        .floors
        .iter()
        .flat_map(|floor| {
            let items = match &floor.installations {
                Field::Value(items) => items.as_slice(),
                _ => &[],
            };
            items
                .iter()
                .filter(|item| matches!(item.points, Field::Value(_)))
                .map(move |item| {
                    let path = route_path(item, floor.z).filter(|path| path.len() >= 2);
                    let length = path
                        .as_deref()
                        .and_then(path_length)
                        .map(|value| value.value());
                    Entry {
                        floor,
                        item,
                        path,
                        length,
                    }
                })
        })
        .collect();
    let mut by_id: BTreeMap<&str, Vec<usize>> = BTreeMap::new();
    for (index, entry) in entries.iter().enumerate() {
        by_id.entry(&entry.item.id).or_default().push(index);
    }
    let mut links = Vec::new();
    let mut edges = Vec::new();
    for (source_index, source) in entries.iter().enumerate() {
        for (source_end, reference) in references(source.item) {
            let candidates = by_id.get(reference.id.as_str());
            let target_index = candidates.and_then(|items| (items.len() == 1).then_some(items[0]));
            let target = target_index.map(|index| &entries[index]);
            let mut result = Link {
                source_id: source.item.id.clone(),
                source_floor_id: source.floor.id.clone(),
                source_end: source_end.into(),
                target_id: reference.id.clone(),
                target_floor_id: target.map(|entry| entry.floor.id.clone()),
                target_end: reference.end.clone(),
                status: LinkStatus::MissingTarget,
                length_mm: None,
                path: None,
            };
            result.status = if candidates.is_some_and(|items| items.len() > 1) {
                LinkStatus::AmbiguousTarget
            } else if let Some(index) = target_index {
                let target = &entries[index];
                if reaches(&entries, &by_id, index, source_index, &mut BTreeSet::new()) {
                    LinkStatus::Cycle
                } else if !matches!(reference.end.as_str(), "start" | "end") {
                    LinkStatus::InvalidEnd
                } else if source.item.system != target.item.system {
                    LinkStatus::WrongSystem
                } else if target.floor.z <= source.floor.z {
                    LinkStatus::WrongDirection
                } else if let (Some(from), Some(to)) = (
                    source
                        .path
                        .as_deref()
                        .and_then(|path| endpoint(path, source_end)),
                    target
                        .path
                        .as_deref()
                        .and_then(|path| endpoint(path, &reference.end)),
                ) {
                    if to.z.value() <= from.z.value() {
                        LinkStatus::WrongDirection
                    } else {
                        let path = floor_link(from, to);
                        if let Some(length) = path_length(&path) {
                            result.path = Some(path);
                            result.length_mm = Some(length.value());
                            edges.push((source_index, index, length.value()));
                            LinkStatus::Connected
                        } else {
                            LinkStatus::InvalidPath
                        }
                    }
                } else {
                    LinkStatus::InvalidPath
                }
            } else {
                LinkStatus::MissingTarget
            };
            links.push(result);
        }
    }
    let mut routes = entries
        .iter()
        .map(|entry| Route {
            id: entry.item.id.clone(),
            floor_id: entry.floor.id.clone(),
            local_length_mm: entry.length,
            connected_length_mm: None,
        })
        .collect::<Vec<_>>();
    for index in 0..entries.len() {
        let mut component = BTreeSet::from([index]);
        loop {
            let size = component.len();
            for &(a, b, _) in &edges {
                if component.contains(&a) {
                    component.insert(b);
                }
                if component.contains(&b) {
                    component.insert(a);
                }
            }
            if component.len() == size {
                break;
            }
        }
        let complete = component
            .iter()
            .all(|&member| entries[member].length.is_some())
            && !links.iter().any(|link| {
                link.status != LinkStatus::Connected
                    && component.iter().any(|&member| {
                        entries[member].item.id == link.source_id
                            && entries[member].floor.id == link.source_floor_id
                    })
            });
        if complete {
            let local: f64 = component
                .iter()
                .filter_map(|&member| entries[member].length)
                .sum();
            let connections: f64 = edges
                .iter()
                .filter(|(a, b, _)| component.contains(a) && component.contains(b))
                .map(|(_, _, length)| length)
                .sum();
            routes[index].connected_length_mm = Some(local + connections);
        }
    }
    Network { routes, links }
}
