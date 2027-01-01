//! Odvozené nálezy konců a prostorových souběhů; žádný nález nevytváří
//! spoj ani délku. Jediným zdrojem meziúrovňové vazby zůstává T23 resolver.

use std::collections::BTreeSet;

use architecture::rooms::Phase;
use routes::{links, route_path, Point3};
use serde::Serialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Finding {
    pub floor_id: String,
    pub route_id: String,
    pub other_id: Option<String>,
    pub kind: &'static str,
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
}

struct Entry<'a> {
    floor_id: &'a str,
    item: &'a schema::Installation,
    points: Vec<[f64; 3]>,
}

struct Segment<'a> {
    owner: &'a Entry<'a>,
    a: [f64; 3],
    b: [f64; 3],
    radius: f64,
}

fn point(p: Point3) -> [f64; 3] {
    [p.x.value(), p.y.value(), p.z.value()]
}
fn sub(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn add(a: [f64; 3], b: [f64; 3], t: f64) -> [f64; 3] {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}
fn distance(a: [f64; 3], b: [f64; 3]) -> f64 {
    dot(sub(a, b), sub(a, b)).sqrt()
}
fn closest(p: [f64; 3], a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    let v = sub(b, a);
    let length = dot(v, v);
    if length == 0.0 {
        a
    } else {
        add(a, v, (dot(v, sub(p, a)) / length).clamp(0.0, 1.0))
    }
}
fn closest_segments(a: [f64; 3], b: [f64; 3], c: [f64; 3], d: [f64; 3]) -> ([f64; 3], [f64; 3]) {
    let u = sub(b, a);
    let v = sub(d, c);
    let w = sub(a, c);
    let uu = dot(u, u);
    let vv = dot(v, v);
    let uv = dot(u, v);
    let uw = dot(u, w);
    let vw = dot(v, w);
    let det = uu * vv - uv * uv;
    if det > uu * vv * 1e-10 {
        let t = (uv * vw - vv * uw) / det;
        let s = (uu * vw - uv * uw) / det;
        if (0.0..=1.0).contains(&t) && (0.0..=1.0).contains(&s) {
            return (add(a, u, t), add(c, v, s));
        }
    }
    let pairs = [
        (a, closest(a, c, d)),
        (b, closest(b, c, d)),
        (closest(c, a, b), c),
        (closest(d, a, b), d),
    ];
    pairs
        .into_iter()
        .min_by(|x, y| distance(x.0, x.1).total_cmp(&distance(y.0, y.1)))
        .expect("čtyři dvojice")
}
fn radius(item: &schema::Installation) -> f64 {
    match item.size {
        Field::Value(size) => f64::from(size) / 2.0,
        _ => match item.system.as_str() {
            "electricity" => 6.0,
            "water" | "radiator" => 10.0,
            "drain" => 55.0,
            "gas" => 12.5,
            "underfloor" => 8.0,
            _ => 6.0,
        },
    }
}
fn circuit(item: &schema::Installation) -> &str {
    match &item.circuit {
        Field::Value(value) => value.trim(),
        _ => "",
    }
}
fn compatible(a: &schema::Installation, b: &schema::Installation) -> bool {
    if a.system != b.system {
        return false;
    }
    if a.system != "electricity" {
        return true;
    }
    if b.kind == "panel" && circuit(b).is_empty() {
        return !circuit(a).is_empty();
    }
    if a.kind == "panel" && circuit(a).is_empty() {
        return !circuit(b).is_empty();
    }
    circuit(a).eq_ignore_ascii_case(circuit(b))
}
fn same_end(a: [f64; 3], b: [f64; 3]) -> bool {
    distance(a, b) < 0.001
}

fn overlap(a: &Segment<'_>, b: &Segment<'_>) -> Option<[f64; 3]> {
    let clearance = a.radius + b.radius;
    for axis in 0..3 {
        let (amin, amax) = (
            a.a[axis].min(a.b[axis]) - a.radius,
            a.a[axis].max(a.b[axis]) + a.radius,
        );
        let (bmin, bmax) = (
            b.a[axis].min(b.b[axis]) - b.radius,
            b.a[axis].max(b.b[axis]) + b.radius,
        );
        if amin > bmax || bmin > amax {
            return None;
        }
    }
    let (pa, pb) = closest_segments(a.a, a.b, b.a, b.b);
    if distance(pa, pb) >= clearance - 0.0001 {
        return None;
    }
    if compatible(a.owner.item, b.owner.item) {
        for joint in [a.a, a.b] {
            if !same_end(joint, b.a) && !same_end(joint, b.b) {
                continue;
            }
            let far_a = if same_end(joint, a.a) { a.b } else { a.a };
            let far_b = if same_end(joint, b.a) { b.b } else { b.a };
            let len_a = distance(joint, far_a);
            let len_b = distance(joint, far_b);
            if len_a <= clearance || len_b <= clearance {
                let u = sub(far_a, joint);
                let v = sub(far_b, joint);
                return (dot(u, v) > 0.0
                    && dot(u, v).powi(2) >= dot(u, u) * dot(v, v) * (1.0 - 1e-9))
                    .then_some(pa);
            }
            let trim_a = add(joint, sub(far_a, joint), clearance / len_a);
            let trim_b = add(joint, sub(far_b, joint), clearance / len_b);
            let (outside_a, outside_b) = closest_segments(trim_a, far_a, trim_b, far_b);
            return (distance(outside_a, outside_b) < clearance - 0.0001).then_some(outside_a);
        }
    }
    Some(pa)
}

struct Device<'a> {
    floor_id: &'a str,
    item: &'a schema::Installation,
    center: [f64; 3],
    half: [f64; 3],
    angle: f64,
}

fn device_size(item: &schema::Installation) -> [f64; 3] {
    if item.system == "radiator" && item.kind == "radiator" {
        let length = match item.length {
            Field::Value(v) => v * 1000.0,
            _ => 1000.0,
        };
        let depth = match item.depth {
            Field::Value(v) => v * 1000.0,
            _ => 150.0,
        };
        return [length, depth, 600.0];
    }
    let size = match (item.system.as_str(), item.kind.as_str()) {
        ("electricity", "meterCabinet") => [550.0, 200.0, 650.0],
        ("electricity", "hds") => [380.0, 190.0, 360.0],
        ("electricity", "panel") => [360.0, 120.0, 480.0],
        ("electricity", "junction") => [86.0, 55.0, 86.0],
        ("electricity", "wallbox") => [250.0, 150.0, 400.0],
        ("electricity", "light") => [240.0, 240.0, 80.0],
        ("water", "outlet") => [35.0, 60.0, 35.0],
        ("water", "valve") => [100.0, 60.0, 60.0],
        ("water", "riser") => [45.0, 45.0, 220.0],
        ("drain", "fixture") => [110.0, 110.0, 100.0],
        ("drain", "drain") => [150.0, 150.0, 60.0],
        ("drain", "riser") => [110.0, 110.0, 300.0],
        ("drain", "cleanout") => [125.0, 140.0, 160.0],
        ("gas", "mainValve") => [120.0, 80.0, 80.0],
        ("gas", "meter") => [220.0, 140.0, 220.0],
        ("gas", "valve") | ("gas", "appliance") => [80.0, 60.0, 60.0],
        ("gas", "riser") => [50.0, 50.0, 220.0],
        ("radiator", "manifold") => [450.0, 120.0, 350.0],
        ("underfloor", "manifold") => [550.0, 130.0, 450.0],
        _ => [86.0, 45.0, 86.0],
    };
    if item.kind == "socketGroup" {
        let count = match item.count {
            Field::Value(v) => v,
            _ => 1,
        };
        [
            size[0] + f64::from(count.saturating_sub(1)) * 71.0,
            size[1],
            size[2],
        ]
    } else {
        size
    }
}

fn default_device_z(item: &schema::Installation) -> f64 {
    if item.system == "radiator" && item.kind == "radiator" {
        return 420.0;
    }
    match item.kind.as_str() {
        "drain" => 0.0,
        "light" => 2400.0,
        "switch" | "switchSeries" | "switchTwoWay" | "switchCross" | "switchTwoWayDouble"
        | "pushButton" | "dimmer" | "blindSwitch" => 1100.0,
        "manifold" | "outlet" | "valve" => 500.0,
        _ => 300.0,
    }
}

fn device<'a>(floor: &'a schema::Floor, item: &'a schema::Installation) -> Option<Device<'a>> {
    let Field::Value(p) = &item.p else {
        return None;
    };
    let size = device_size(item);
    let half = [size[0] / 2.0, size[1] / 2.0, size[2] / 2.0];
    let z = match item.mount_height {
        Field::Value(v) => v * 1000.0,
        _ => default_device_z(item),
    };
    let angle = match item.angle {
        Field::Value(v) => v.to_radians(),
        _ => 0.0,
    };
    Some(Device {
        floor_id: &floor.id,
        item,
        center: [p.x * 1000.0, p.y * 1000.0, floor.z * 1000.0 + z],
        half,
        angle,
    })
}

fn segment_device_hit(seg: &Segment<'_>, dev: &Device<'_>) -> Option<[f64; 3]> {
    let (c, s) = (dev.angle.cos(), dev.angle.sin());
    let local = |p: [f64; 3]| {
        let d = sub(p, dev.center);
        [d[0] * c + d[1] * s, -d[0] * s + d[1] * c, d[2]]
    };
    let a = local(seg.a);
    let b = local(seg.b);
    let mut low: f64 = 0.0;
    let mut high: f64 = 1.0;
    for axis in 0..3 {
        let bound = dev.half[axis] + seg.radius;
        let delta = b[axis] - a[axis];
        if delta.abs() < 1e-9 {
            if a[axis].abs() >= bound {
                return None;
            }
            continue;
        }
        let one = (-bound - a[axis]) / delta;
        let two = (bound - a[axis]) / delta;
        low = low.max(one.min(two));
        high = high.min(one.max(two));
        if high <= low {
            return None;
        }
    }
    Some(add(seg.a, sub(seg.b, seg.a), (low + high) / 2.0))
}

fn devices_overlap(a: &Device<'_>, b: &Device<'_>) -> bool {
    if (a.center[2] - b.center[2]).abs() >= a.half[2] + b.half[2] {
        return false;
    }
    let axes = |angle: f64| {
        let (c, s) = (angle.cos(), angle.sin());
        [[c, s, 0.0], [-s, c, 0.0]]
    };
    let aa = axes(a.angle);
    let bb = axes(b.angle);
    let radius = |dev: &Device<'_>, own: [[f64; 3]; 2], axis: [f64; 3]| {
        dot(axis, own[0]).abs() * dev.half[0] + dot(axis, own[1]).abs() * dev.half[1]
    };
    let delta = sub(a.center, b.center);
    aa.into_iter()
        .chain(bb)
        .all(|axis| dot(axis, delta).abs() < radius(a, aa, axis) + radius(b, bb, axis) - 0.0001)
}

pub(super) fn inspect(
    project: &WorkingProject,
    phase: Phase,
    network: &links::Network,
    included: &BTreeSet<(String, String)>,
) -> Vec<Finding> {
    let mut entries = Vec::new();
    for floor in &project.source().floors {
        if let Field::Value(items) = &floor.installations {
            for item in items
                .iter()
                .filter(|i| matches!(i.points, Field::Value(_)) && phase.includes(&i.phase))
            {
                if let Some(path) = route_path(item, floor.z) {
                    if path.len() >= 2 {
                        entries.push(Entry {
                            floor_id: &floor.id,
                            item,
                            points: path.into_iter().map(point).collect(),
                        });
                    }
                }
            }
        }
    }
    let anchors: BTreeSet<_> = network
        .links
        .iter()
        .filter(|l| {
            l.status == links::LinkStatus::Connected
                && included.contains(&(l.source_floor_id.clone(), l.source_id.clone()))
                && l.target_floor_id
                    .as_ref()
                    .is_some_and(|f| included.contains(&(f.clone(), l.target_id.clone())))
        })
        .flat_map(|l| {
            [
                (
                    l.source_floor_id.as_str(),
                    l.source_id.as_str(),
                    l.source_end.as_str(),
                ),
                (
                    l.target_floor_id.as_deref().unwrap_or(""),
                    l.target_id.as_str(),
                    l.target_end.as_str(),
                ),
            ]
        })
        .collect();
    let mut findings = Vec::new();
    for entry in &entries {
        for (end, p) in [
            ("start", entry.points[0]),
            ("end", *entry.points.last().expect("dva body")),
        ] {
            if anchors.contains(&(entry.floor_id, entry.item.id.as_str(), end)) {
                continue;
            }
            let local = entries.iter().any(|other| {
                other.item.id != entry.item.id
                    && other.floor_id == entry.floor_id
                    && compatible(entry.item, other.item)
                    && other
                        .points
                        .windows(2)
                        .any(|pair| distance(p, closest(p, pair[0], pair[1])) < 12.0)
            });
            let device=project.source().floors.iter().find(|f| f.id==entry.floor_id).and_then(|f| match &f.installations { Field::Value(items)=>Some(items), _=>None }).is_some_and(|items|
                items.iter().any(|other| matches!(&other.p,Field::Value(q) if (q.x*1000.0-p[0]).hypot(q.y*1000.0-p[1])<0.001)
                    && phase.includes(&other.phase) && compatible(entry.item,other)));
            if local || device {
                continue;
            }
            let possible_riser = entries.iter().any(|other| {
                other.floor_id != entry.floor_id
                    && compatible(entry.item, other.item)
                    && [other.points[0], *other.points.last().expect("dva body")]
                        .iter()
                        .any(|q| (q[0] - p[0]).hypot(q[1] - p[1]) < 30.0)
            });
            findings.push(Finding {
                floor_id: entry.floor_id.into(),
                route_id: entry.item.id.clone(),
                other_id: None,
                kind: if possible_riser {
                    "possibleRiser"
                } else {
                    "freeEnd"
                },
                x_mm: p[0],
                y_mm: p[1],
                z_mm: p[2],
            });
        }
    }
    let mut segments = Vec::new();
    for entry in &entries {
        for pair in entry.points.windows(2) {
            if distance(pair[0], pair[1]) > 0.0001 {
                segments.push(Segment {
                    owner: entry,
                    a: pair[0],
                    b: pair[1],
                    radius: radius(entry.item),
                });
            }
        }
    }
    // Platný prostup se kontroluje geometricky, ale v soupisu se přičte pouze v `networks::inspect`.
    for link in &network.links {
        if link.status != links::LinkStatus::Connected
            || !included.contains(&(link.source_floor_id.clone(), link.source_id.clone()))
            || !link
                .target_floor_id
                .as_ref()
                .is_some_and(|f| included.contains(&(f.clone(), link.target_id.clone())))
        {
            continue;
        }
        if let (Some(owner), Some(path)) = (
            entries
                .iter()
                .find(|e| e.floor_id == link.source_floor_id && e.item.id == link.source_id),
            &link.path,
        ) {
            for pair in path.windows(2) {
                let (a, b) = (point(pair[0]), point(pair[1]));
                if distance(a, b) > 0.0001 {
                    segments.push(Segment {
                        owner,
                        a,
                        b,
                        radius: radius(owner.item),
                    });
                }
            }
        }
    }
    let mut reported = BTreeSet::new();
    for (index, a) in segments.iter().enumerate() {
        for b in segments.iter().skip(index + 1) {
            if a.owner.item.id == b.owner.item.id {
                continue;
            }
            let ids = if a.owner.item.id < b.owner.item.id {
                (a.owner.item.id.as_str(), b.owner.item.id.as_str())
            } else {
                (b.owner.item.id.as_str(), a.owner.item.id.as_str())
            };
            if reported.contains(&ids) {
                continue;
            }
            if let Some(p) = overlap(a, b) {
                reported.insert(ids);
                findings.push(Finding {
                    floor_id: a.owner.floor_id.into(),
                    route_id: a.owner.item.id.clone(),
                    other_id: Some(b.owner.item.id.clone()),
                    kind: "spatialOverlap",
                    x_mm: p[0],
                    y_mm: p[1],
                    z_mm: p[2],
                });
            }
        }
    }
    let devices: Vec<_> = project
        .source()
        .floors
        .iter()
        .flat_map(|floor| {
            let items = match &floor.installations {
                Field::Value(items) => items.as_slice(),
                _ => &[],
            };
            items
                .iter()
                .filter(|item| phase.includes(&item.phase))
                .filter_map(move |item| device(floor, item))
        })
        .collect();
    for (i, dev) in devices.iter().enumerate() {
        for seg in &segments {
            let ids = if dev.item.id < seg.owner.item.id {
                (dev.item.id.as_str(), seg.owner.item.id.as_str())
            } else {
                (seg.owner.item.id.as_str(), dev.item.id.as_str())
            };
            if reported.contains(&ids) {
                continue;
            }
            let attached = dev.floor_id == seg.owner.floor_id
                && compatible(dev.item, seg.owner.item)
                && [
                    seg.owner.points[0],
                    *seg.owner.points.last().expect("dva body"),
                ]
                .iter()
                .any(|p| (p[0] - dev.center[0]).hypot(p[1] - dev.center[1]) < 0.001);
            if attached {
                continue;
            }
            if let Some(p) = segment_device_hit(seg, dev) {
                reported.insert(ids);
                findings.push(Finding {
                    floor_id: dev.floor_id.into(),
                    route_id: dev.item.id.clone(),
                    other_id: Some(seg.owner.item.id.clone()),
                    kind: "spatialOverlap",
                    x_mm: p[0],
                    y_mm: p[1],
                    z_mm: p[2],
                });
            }
        }
        for other in devices.iter().skip(i + 1) {
            let ids = if dev.item.id < other.item.id {
                (dev.item.id.as_str(), other.item.id.as_str())
            } else {
                (other.item.id.as_str(), dev.item.id.as_str())
            };
            if reported.contains(&ids) || !devices_overlap(dev, other) {
                continue;
            }
            reported.insert(ids);
            findings.push(Finding {
                floor_id: dev.floor_id.into(),
                route_id: dev.item.id.clone(),
                other_id: Some(other.item.id.clone()),
                kind: "spatialOverlap",
                x_mm: dev.center[0],
                y_mm: dev.center[1],
                z_mm: dev.center[2],
            });
        }
    }
    findings
}
