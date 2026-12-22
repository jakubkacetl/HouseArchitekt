use super::{
    distance, embedded_image, exterior, finite, phase, point, schema, text_len, valid_id, value,
    Object, ValidationError,
};
use crate::v1::fields::Owner;
use std::collections::HashMap;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum LinkEnd {
    Start,
    End,
}

impl LinkEnd {
    fn parse(value: &str) -> Option<Self> {
        match value {
            "start" => Some(Self::Start),
            "end" => Some(Self::End),
            _ => None,
        }
    }

    fn field(self) -> &'static str {
        match self {
            Self::Start => "startLink",
            Self::End => "endLink",
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum UnresolvedLinkReason {
    MissingTarget,
    TargetIsNotRoute,
    DifferentSystem,
    TargetIsNotHigher,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Warning {
    UnresolvedRouteLink {
        floor_id: schema::Id,
        route_id: schema::Id,
        end: LinkEnd,
        target_id: schema::Id,
        target_end: LinkEnd,
        reason: UnresolvedLinkReason,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(in crate::v1) enum InstallationShape {
    Device(Owner),
    Route(Owner),
    HeatingArea,
}

pub(in crate::v1) fn installation_shape(
    source: &schema::Installation,
) -> Option<InstallationShape> {
    use InstallationShape::*;
    Some(match (source.system.as_str(), source.kind.as_str()) {
        ("underfloor", "zone") => HeatingArea,
        ("drain", "sewer") => Route(Owner::DrainRoute),
        ("electricity", "cable" | "dataCable" | "ledStrip")
        | ("water", "cold" | "hot" | "circulation")
        | ("gas", "gasPipe")
        | ("radiator", "supply" | "return")
        | ("underfloor", "feed" | "return") => Route(Owner::Route),
        ("radiator", "radiator") => Device(Owner::Radiator),
        ("electricity", "socketGroup") => Device(Owner::SocketGroup),
        (
            "electricity",
            "panel" | "junction" | "socket" | "socketUsb" | "socketThreePhase" | "wallbox"
            | "meterCabinet" | "hds" | "switch" | "switchSeries" | "switchTwoWay" | "switchCross"
            | "switchTwoWayDouble" | "pushButton" | "dimmer" | "blindSwitch" | "light" | "data"
            | "dataDouble" | "tv" | "wifi" | "camera" | "intercom" | "motion" | "smoke"
            | "thermostat" | "smartPanel",
        )
        | ("water", "outlet" | "valve" | "riser")
        | ("drain", "fixture" | "drain" | "riser" | "cleanout")
        | ("gas", "mainValve" | "meter" | "valve" | "appliance" | "riser")
        | ("radiator" | "underfloor", "manifold") => Device(Owner::Device),
        _ => return None,
    })
}

pub(super) fn is_system(system: &str) -> bool {
    matches!(
        system,
        "electricity" | "water" | "drain" | "gas" | "radiator" | "underfloor"
    )
}

pub(super) fn installation(
    source: &schema::Installation,
    floor: &schema::Floor,
) -> Result<(), ValidationError> {
    use InstallationShape::*;
    let object = Object(&source.id);
    let shape = installation_shape(source).ok_or_else(|| object.invalid("type"))?;
    object.check("name", text_len(&source.name) <= 80)?;
    object.check("phase", phase(&source.phase))?;
    if let Some(position) = value(&source.label_position) {
        object.check(
            "labelPosition",
            matches!(shape, Route(_)) && point(position),
        )?;
    }
    if !matches!(shape, Route(Owner::DrainRoute)) {
        if let Some(&height) = value(&source.mount_height) {
            let (min, max) = if source.system == "electricity" {
                (0.0, 20.0)
            } else {
                (-500.0, 500.0)
            };
            object.check("mountHeight", finite(height, min, max))?;
        }
    }
    if source.system == "electricity" {
        if let Some(circuit) = value(&source.circuit) {
            object.check("circuit", text_len(circuit) <= 40)?;
        }
        if let Some(mount) = value(&source.mount) {
            object.check("mount", matches!(mount.as_str(), "recessed" | "surface"))?;
        }
    }
    if !matches!(shape, Device(_)) {
        if let Some(size) = value(&source.size) {
            object.check("size", (1..=2000).contains(size))?;
        }
    }
    if let Some(fence_id) = value(&source.fence_id) {
        let width = match (source.system.as_str(), source.kind.as_str()) {
            ("electricity", "meterCabinet") => 0.55,
            ("electricity", "hds") => 0.38,
            ("gas", "mainValve") => 0.12,
            ("gas", "meter") => 0.22,
            ("gas", "valve") => 0.08,
            _ => return Err(object.invalid("fenceId")),
        };
        let fence = value(&floor.fences)
            .and_then(|fences| fences.iter().find(|fence| fence.id == *fence_id))
            .ok_or_else(|| object.invalid("fenceId"))?;
        let p = object.required("p", &source.p)?;
        object.check(
            "fenceId",
            valid_id(fence_id) && point(p) && exterior::mount_fits(p, fence, width),
        )?;
    }

    match shape {
        Route(owner) => route(source, owner),
        HeatingArea => area(source),
        Device(owner) => device(source, owner),
    }
}

fn route(source: &schema::Installation, owner: Owner) -> Result<(), ValidationError> {
    let object = Object(&source.id);
    let points = object.required("points", &source.points)?;
    object.size("points", points.len(), 2, 40)?;
    object.check(
        "points",
        points.iter().all(point)
            && points
                .windows(2)
                .all(|pair| distance(&pair[0], &pair[1]) >= 0.01999),
    )?;
    if let Some(heights) = value(&source.point_heights) {
        object.check(
            "pointHeights",
            heights.len() == points.len()
                && heights
                    .iter()
                    .flatten()
                    .all(|height| finite(*height, -500.0, 500.0)),
        )?;
    }
    if let Some(material) = value(&source.material_type) {
        object.check("materialType", text_len(material) <= 80)?;
    }
    for (end, link) in [
        (LinkEnd::Start, &source.start_link),
        (LinkEnd::End, &source.end_link),
    ] {
        if let Some(link) = value(link) {
            object.check(
                end.field(),
                valid_id(&link.id) && LinkEnd::parse(&link.end).is_some(),
            )?;
        }
    }
    if let Some(record) = value(&source.record) {
        object.check(
            "record",
            text_len(&record.note) <= 1000
                && value(&record.photo).is_none_or(|photo| embedded_image(photo))
                && value(&record.corner_distance)
                    .is_none_or(|distance| finite(*distance, 0.0, 2000.0))
                && value(&record.floor_height).is_none_or(|height| finite(*height, -500.0, 500.0)),
        )?;
    }
    if owner == Owner::DrainRoute {
        object.check(
            "slope",
            finite(*object.required("slope", &source.slope)?, 0.0, 100.0),
        )?;
        object.check(
            "invert",
            value(&source.invert).is_none_or(|invert| finite(*invert, -500.0, 500.0)),
        )?;
    }
    Ok(())
}

fn valid_area(a: &schema::Point, b: &schema::Point) -> bool {
    point(a)
        && point(b)
        && finite((a.x - b.x).abs(), 0.09999, 80.00001)
        && finite((a.y - b.y).abs(), 0.09999, 80.00001)
}

fn area(source: &schema::Installation) -> Result<(), ValidationError> {
    let object = Object(&source.id);
    object.check(
        "area",
        valid_area(
            object.required("a", &source.a)?,
            object.required("b", &source.b)?,
        ),
    )?;
    if let Some(anchor) = value(&source.room_anchor) {
        object.check("roomAnchor", point(anchor))?;
    }
    if let Some(exclusions) = value(&source.exclusions) {
        object.size("exclusions", exclusions.len(), 0, 30)?;
        object.check(
            "exclusions",
            value(&source.room_anchor).is_some()
                && exclusions.iter().all(|item| valid_area(&item.a, &item.b)),
        )?;
    }
    object.check(
        "spacing",
        (50..=500).contains(object.required("spacing", &source.spacing)?),
    )?;
    object.check(
        "limit",
        finite(*object.required("limit", &source.limit)?, 1.0, 1000.0),
    )?;
    object.check(
        "leads",
        finite(*object.required("leads", &source.leads)?, 0.0, 1000.0),
    )?;
    object.check(
        "direction",
        matches!(
            object.required("direction", &source.direction)?.as_str(),
            "x" | "y"
        ),
    )?;
    object.check(
        "manifoldId",
        value(&source.manifold_id).is_none_or(|id| valid_id(id)),
    )?;
    Ok(())
}

fn device(source: &schema::Installation, owner: Owner) -> Result<(), ValidationError> {
    let object = Object(&source.id);
    object.check("p", point(object.required("p", &source.p)?))?;
    if let Some(angle) = value(&source.angle) {
        object.check("angle", finite(*angle, 0.0, 360.0))?;
    }
    if owner == Owner::SocketGroup {
        object.check(
            "count",
            (2..=5).contains(object.required("count", &source.count)?),
        )?;
    }
    if owner == Owner::Radiator {
        object.check(
            "length",
            finite(*object.required("length", &source.length)?, 0.05, 20.0),
        )?;
        object.check(
            "depth",
            finite(*object.required("depth", &source.depth)?, 0.03, 5.0),
        )?;
        object.required("angle", &source.angle)?;
        object.check(
            "watts",
            value(&source.watts).is_none_or(|watts| (1..=100_000).contains(watts)),
        )?;
    }
    Ok(())
}

pub(super) fn warnings(floors: &[schema::Floor]) -> Vec<Warning> {
    let installations = floors.iter().flat_map(|floor| {
        value(&floor.installations)
            .into_iter()
            .flatten()
            .map(move |item| (floor, item))
    });
    let by_id: HashMap<_, _> = installations
        .clone()
        .map(|(floor, item)| (item.id.as_str(), (floor, item)))
        .collect();
    let mut warnings = Vec::new();
    for (floor, item) in installations.filter(|(_, item)| is_route(item)) {
        for (end, link) in [
            (LinkEnd::Start, &item.start_link),
            (LinkEnd::End, &item.end_link),
        ] {
            let Some(link) = value(link) else { continue };
            let Some(target_end) = LinkEnd::parse(&link.end) else {
                continue;
            };
            let reason = match by_id.get(link.id.as_str()) {
                None => UnresolvedLinkReason::MissingTarget,
                Some((_, target)) if !is_route(target) => UnresolvedLinkReason::TargetIsNotRoute,
                Some((_, target)) if target.system != item.system => {
                    UnresolvedLinkReason::DifferentSystem
                }
                Some((target_floor, _)) if target_floor.z <= floor.z => {
                    UnresolvedLinkReason::TargetIsNotHigher
                }
                Some(_) => continue,
            };
            warnings.push(Warning::UnresolvedRouteLink {
                floor_id: floor.id.clone(),
                route_id: item.id.clone(),
                end,
                target_id: link.id.clone(),
                target_end,
                reason,
            });
        }
    }
    warnings
}

fn is_route(item: &schema::Installation) -> bool {
    matches!(installation_shape(item), Some(InstallationShape::Route(_)))
}
