//! Stavební tělesa v mm. Trojúhelníky jsou připravené pro WebGL i náhradní 2D projekci.
use architecture::rooms::Phase;
use serde::{Deserialize, Serialize};
use serialization::v1::{decode::WorkingProject, schema::Field};

use crate::{drywall, exterior, layers, openings, scene::networks, stairs, structure};

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Vertex(pub f64, pub f64, pub f64);
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mesh {
    pub floor_id: String,
    pub id: String,
    pub kind: &'static str,
    pub triangles: Vec<[Vertex; 3]>,
}
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    pub floor_id: Option<String>,
    #[serde(default)]
    pub show_ceilings: bool,
    #[serde(rename = "networkSystems")]
    pub network_systems: Option<Vec<String>>,
    #[serde(flatten)]
    pub layers: layers::Request,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_ids: Vec<String>,
    pub phase_view: layers::PhaseView,
    pub geometry_basis: &'static str,
    pub visibility: layers::Visibility,
    pub meshes: Vec<Mesh>,
    pub networks: networks::FullScene,
}

#[derive(Clone, Copy, Debug)]
struct P(f64, f64);
impl P {
    fn at(self, z: f64) -> Vertex {
        Vertex(self.0, self.1, z)
    }
    fn along(self, other: Self, t: f64) -> Self {
        Self(
            self.0 + (other.0 - self.0) * t,
            self.1 + (other.1 - self.1) * t,
        )
    }
}
fn turn(a: P, b: P, c: P) -> f64 {
    (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0)
}
fn polygon_area(p: &[P]) -> f64 {
    p.iter()
        .enumerate()
        .map(|(i, a)| {
            let b = p[(i + 1) % p.len()];
            a.0 * b.1 - b.0 * a.1
        })
        .sum::<f64>()
        / 2.0
}
fn valid(p: &[P]) -> bool {
    p.len() >= 3 && polygon_area(p).abs() > 0.01
}
fn clip(poly: &[P], a: P, b: P, side: f64) -> Vec<P> {
    let mut out = Vec::new();
    for (i, p) in poly.iter().enumerate() {
        let q = poly[(i + 1) % poly.len()];
        let u = turn(a, b, *p) * side;
        let v = turn(a, b, q) * side;
        if u >= -0.000001 {
            out.push(*p)
        }
        if (u < -0.000001 && v > 0.000001) || (u > 0.000001 && v < -0.000001) {
            out.push(p.along(q, u / (u - v)));
        }
    }
    if valid(&out) {
        out
    } else {
        Vec::new()
    }
}
fn subtract(poly: &[P], hole: &[P]) -> Vec<Vec<P>> {
    if !valid(hole) {
        return vec![poly.to_vec()];
    }
    let mut inside = poly.to_vec();
    let mut pieces = Vec::new();
    let side = if polygon_area(hole) >= 0.0 { 1.0 } else { -1.0 };
    for i in 0..hole.len() {
        let a = hole[i];
        let b = hole[(i + 1) % hole.len()];
        let outside = clip(&inside, a, b, -side);
        if !outside.is_empty() {
            pieces.push(outside)
        }
        inside = clip(&inside, a, b, side);
        if inside.is_empty() {
            return vec![poly.to_vec()];
        }
    }
    pieces
}
fn cut(mut pieces: Vec<Vec<P>>, holes: &[Vec<P>]) -> Vec<Vec<P>> {
    for hole in holes {
        pieces = pieces.iter().flat_map(|p| subtract(p, hole)).collect()
    }
    pieces
}
fn triangulate(poly: &[P]) -> Vec<Vec<P>> {
    if !valid(poly) {
        return Vec::new();
    }
    let mut remaining: Vec<P> = poly
        .iter()
        .enumerate()
        .filter_map(|(i, p)| {
            (turn(
                poly[(i + poly.len() - 1) % poly.len()],
                *p,
                poly[(i + 1) % poly.len()],
            )
            .abs()
                > 0.001)
                .then_some(*p)
        })
        .collect();
    if !valid(&remaining) {
        return Vec::new();
    }
    if polygon_area(&remaining) < 0.0 {
        remaining.reverse()
    }
    let mut pieces = Vec::new();
    while remaining.len() > 3 {
        let ear = (0..remaining.len()).find(|i| {
            let a = remaining[(i + remaining.len() - 1) % remaining.len()];
            let b = remaining[*i];
            let c = remaining[(i + 1) % remaining.len()];
            turn(a, b, c) > 0.001
                && !remaining.iter().enumerate().any(|(j, p)| {
                    j != *i
                        && j != (i + remaining.len() - 1) % remaining.len()
                        && j != (i + 1) % remaining.len()
                        && turn(a, b, *p) >= -0.001
                        && turn(b, c, *p) >= -0.001
                        && turn(c, a, *p) >= -0.001
                })
        });
        let Some(i) = ear else { return Vec::new() };
        pieces.push(vec![
            remaining[(i + remaining.len() - 1) % remaining.len()],
            remaining[i],
            remaining[(i + 1) % remaining.len()],
        ]);
        remaining.remove(i);
    }
    pieces.push(remaining);
    pieces
}
fn floor_outline(walls: &[(P, P)]) -> Vec<P> {
    // Půdorysný vnější cyklus ze stejné viditelné sady zdí jako svislá tělesa.
    let mut split: Vec<Vec<P>> = walls.iter().map(|(a, b)| vec![*a, *b]).collect();
    for i in 0..walls.len() {
        for j in 0..i {
            let (a, b) = walls[i];
            let (c, d) = walls[j];
            let denominator = turn(
                P(0.0, 0.0),
                P(b.0 - a.0, b.1 - a.1),
                P(d.0 - c.0, d.1 - c.1),
            );
            if denominator.abs() > 0.000001 {
                let t = turn(c, d, a) / denominator;
                let u = turn(a, b, c) / denominator;
                if (-0.000001..=1.000001).contains(&t) && (-0.000001..=1.000001).contains(&u) {
                    let p = a.along(b, t);
                    split[i].push(p);
                    split[j].push(p);
                }
            } else {
                for p in [a, b] {
                    if turn(c, d, p).abs() < 0.01
                        && (p.0 - c.0) * (p.0 - d.0) + (p.1 - c.1) * (p.1 - d.1) <= 0.01
                    {
                        split[j].push(p)
                    }
                }
                for p in [c, d] {
                    if turn(a, b, p).abs() < 0.01
                        && (p.0 - a.0) * (p.0 - b.0) + (p.1 - a.1) * (p.1 - b.1) <= 0.01
                    {
                        split[i].push(p)
                    }
                }
            }
        }
    }
    let mut nodes: Vec<P> = Vec::new();
    let mut edges: Vec<Vec<usize>> = Vec::new();
    for (index, points) in split.iter_mut().enumerate() {
        let (a, b) = walls[index];
        let dx = b.0 - a.0;
        let dy = b.1 - a.1;
        points.sort_by(|p, q| {
            ((p.0 - a.0) * dx + (p.1 - a.1) * dy).total_cmp(&((q.0 - a.0) * dx + (q.1 - a.1) * dy))
        });
        let mut path = Vec::new();
        for p in points.iter() {
            let at = nodes
                .iter()
                .position(|n| (n.0 - p.0).hypot(n.1 - p.1) < 0.01)
                .unwrap_or_else(|| {
                    nodes.push(*p);
                    edges.push(Vec::new());
                    nodes.len() - 1
                });
            if path.last() != Some(&at) {
                path.push(at)
            }
        }
        for pair in path.windows(2) {
            let (u, v) = (pair[0], pair[1]);
            if u == v {
                continue;
            }
            if !edges[u].contains(&v) {
                edges[u].push(v)
            }
            if !edges[v].contains(&u) {
                edges[v].push(u)
            }
        }
    }
    for i in 0..nodes.len() {
        edges[i].sort_by(|a, b| {
            (nodes[*a].1 - nodes[i].1)
                .atan2(nodes[*a].0 - nodes[i].0)
                .total_cmp(&(nodes[*b].1 - nodes[i].1).atan2(nodes[*b].0 - nodes[i].0))
        })
    }
    let mut visited = std::collections::HashSet::new();
    let mut largest = 0.0;
    let mut outline = Vec::new();
    for start in 0..nodes.len() {
        for first in &edges[start] {
            if visited.contains(&(start, *first)) {
                continue;
            }
            let (mut from, mut to) = (start, *first);
            let mut path = Vec::new();
            for _ in 0..edges.len() * 4 {
                if !visited.insert((from, to)) {
                    break;
                }
                path.push(from);
                let neighbors = &edges[to];
                if neighbors.is_empty() {
                    break;
                }
                let Some(back) = neighbors.iter().position(|n| *n == from) else {
                    break;
                };
                let next = neighbors[(back + neighbors.len() - 1) % neighbors.len()];
                from = to;
                to = next;
                if from == start && to == *first {
                    break;
                }
            }
            let poly: Vec<P> = path.iter().map(|i| nodes[*i]).collect();
            if poly.len() >= 3 {
                let area = -polygon_area(&poly);
                if area > largest {
                    largest = area;
                    outline = poly.into_iter().rev().collect()
                }
            }
        }
    }
    outline
}
fn fan(out: &mut Vec<[Vertex; 3]>, poly: &[P], z: f64, up: bool) {
    if poly.len() < 3 {
        return;
    }
    for piece in triangulate(poly) {
        let tri = [piece[0].at(z), piece[1].at(z), piece[2].at(z)];
        out.push(if up { tri } else { [tri[2], tri[1], tri[0]] });
    }
}
fn prism(
    floor: &str,
    id: String,
    kind: &'static str,
    poly: &[P],
    bottom: f64,
    top: f64,
) -> Option<Mesh> {
    if !valid(poly) || top <= bottom + 0.001 {
        return None;
    }
    let mut triangles = Vec::new();
    fan(&mut triangles, poly, top, true);
    fan(&mut triangles, poly, bottom, false);
    for i in 0..poly.len() {
        let a = poly[i];
        let b = poly[(i + 1) % poly.len()];
        triangles.push([a.at(bottom), b.at(bottom), b.at(top)]);
        triangles.push([a.at(bottom), b.at(top), a.at(top)]);
    }
    Some(Mesh {
        floor_id: floor.into(),
        id,
        kind,
        triangles,
    })
}
fn push(
    out: &mut Vec<Mesh>,
    floor: &str,
    id: String,
    kind: &'static str,
    poly: &[P],
    bottom: f64,
    top: f64,
) {
    if let Some(mesh) = prism(floor, id, kind, poly, bottom, top) {
        out.push(mesh)
    }
}
fn rect(a: P, b: P, half: f64) -> Vec<P> {
    let dx = b.0 - a.0;
    let dy = b.1 - a.1;
    let len = dx.hypot(dy);
    if len < 0.001 {
        return Vec::new();
    }
    let x = -dy / len * half;
    let y = dx / len * half;
    vec![
        P(a.0 - x, a.1 - y),
        P(b.0 - x, b.1 - y),
        P(b.0 + x, b.1 + y),
        P(a.0 + x, a.1 + y),
    ]
}
fn local_rect(a: P, b: P, left: f64, right: f64, y_min: f64, y_max: f64) -> Vec<P> {
    let dx = b.0 - a.0;
    let dy = b.1 - a.1;
    let len = dx.hypot(dy);
    if len < 0.001 {
        return Vec::new();
    }
    let x = dx / len;
    let y = dy / len;
    let at =
        |along: f64, across: f64| P(a.0 + x * along - y * across, a.1 + y * along + x * across);
    vec![
        at(left, y_min),
        at(right, y_min),
        at(right, y_max),
        at(left, y_max),
    ]
}
struct Recess {
    id: String,
    left: f64,
    right: f64,
    y_min: f64,
    y_max: f64,
    low: f64,
    top: f64,
}
fn phase(view: layers::PhaseView) -> Phase {
    match view {
        layers::PhaseView::All => Phase::All,
        layers::PhaseView::Before => Phase::Before,
        layers::PhaseView::After => Phase::After,
        layers::PhaseView::Existing => Phase::Existing,
        layers::PhaseView::Removed => Phase::Removed,
        layers::PhaseView::New => Phase::New,
    }
}
fn pp(p: &stairs::Point) -> P {
    P(p.x_mm, p.y_mm)
}
fn sp(p: &structure::Point) -> P {
    P(p.x_mm, p.y_mm)
}
fn ep(p: &exterior::Point) -> P {
    P(p.x_mm, p.y_mm)
}

fn wall_meshes(
    project: &WorkingProject,
    floor: &serialization::v1::decode::Floor,
    view: Phase,
    visible: &layers::Visibility,
    out: &mut Vec<Mesh>,
) {
    let Some(source) = project.source().floors.iter().find(|f| f.id == floor.id) else {
        return;
    };
    for (wall, raw) in floor.walls.iter().zip(&source.walls) {
        if !view.includes(&raw.phase) {
            continue;
        }
        let a = P(wall.a.x.value(), wall.a.y.value());
        let b = P(wall.b.x.value(), wall.b.y.value());
        let length = (b.0 - a.0).hypot(b.1 - a.1);
        if length < 0.001 {
            continue;
        }
        let height = architecture::levels::wall_height(floor, &wall.height).value();
        let mut xs = vec![0.0, length];
        let mut zs = vec![0.0, height];
        let half = wall.thickness.value() / 2.0;
        let mut ys = vec![-half, half];
        let mut recesses = Vec::new();
        let openings: Vec<_> = wall
            .openings
            .iter()
            .zip(&raw.openings)
            .filter(|(_, r)| view.includes(&r.phase))
            .flat_map(|(o, _)| o.parts.iter())
            .collect();
        for o in &openings {
            xs.extend([
                o.left.value().clamp(0.0, length),
                o.right.value().clamp(0.0, length),
            ]);
            zs.extend([
                o.low.value().clamp(0.0, height),
                o.top.value().clamp(0.0, height),
            ]);
        }
        if visible.lintels {
            for opening in &raw.openings {
                if !view.includes(&opening.phase) {
                    continue;
                }
                let selection = architecture::openings::resize::Selection {
                    floor_id: floor.id.clone(),
                    wall_id: wall.id.clone(),
                    opening_id: opening.id.clone(),
                };
                if let Ok((local, _)) = openings::local_scene(project, &selection) {
                    for part in local.boxes {
                        let included = matches!(&opening.lintels,Field::Value(items) if items.iter().any(|item|item.id==part.id && view.includes(&item.phase)));
                        if !included {
                            continue;
                        }
                        let left = part.x_min_mm.clamp(0.0, length);
                        let right = part.x_max_mm.clamp(0.0, length);
                        let y_min = part.y_min_mm.clamp(-half, half);
                        let y_max = part.y_max_mm.clamp(-half, half);
                        let low = part.z_min_mm.clamp(0.0, height);
                        let top = part.z_max_mm.clamp(0.0, height);
                        xs.extend([left, right]);
                        ys.extend([y_min, y_max]);
                        zs.extend([low, top]);
                        recesses.push(Recess {
                            id: part.id,
                            left,
                            right,
                            y_min,
                            y_max,
                            low,
                            top,
                        });
                    }
                }
            }
        }
        xs.sort_by(f64::total_cmp);
        xs.dedup_by(|a, b| (*a - *b).abs() < 0.001);
        ys.sort_by(f64::total_cmp);
        ys.dedup_by(|a, b| (*a - *b).abs() < 0.001);
        zs.sort_by(f64::total_cmp);
        zs.dedup_by(|a, b| (*a - *b).abs() < 0.001);
        for x in xs.windows(2) {
            for z in zs.windows(2) {
                for y in ys.windows(2) {
                    let mid_x = (x[0] + x[1]) / 2.0;
                    let mid_z = (z[0] + z[1]) / 2.0;
                    let mid_y = (y[0] + y[1]) / 2.0;
                    if openings.iter().any(|o| {
                        o.left.value() < mid_x
                            && mid_x < o.right.value()
                            && o.low.value() < mid_z
                            && mid_z < o.top.value()
                    }) {
                        continue;
                    }
                    if recesses.iter().any(|r| {
                        r.left < mid_x
                            && mid_x < r.right
                            && r.y_min < mid_y
                            && mid_y < r.y_max
                            && r.low < mid_z
                            && mid_z < r.top
                    }) {
                        continue;
                    }
                    push(
                        out,
                        &floor.id,
                        format!("{}:wall:{:.3}:{:.3}:{:.3}", wall.id, x[0], y[0], z[0]),
                        "wall",
                        &local_rect(a, b, x[0], x[1], y[0], y[1]),
                        floor.z.value() + z[0],
                        floor.z.value() + z[1],
                    );
                }
            }
        }
        if visible.lintels {
            for r in recesses {
                push(
                    out,
                    &floor.id,
                    r.id,
                    "lintel",
                    &local_rect(a, b, r.left, r.right, r.y_min, r.y_max),
                    floor.z.value() + r.low,
                    floor.z.value() + r.top,
                );
            }
        }
    }
}

fn slabs(
    project: &WorkingProject,
    floor: &serialization::v1::decode::Floor,
    outline: &[P],
    show_ceilings: bool,
    visible_floors: &[&str],
    view: Phase,
    out: &mut Vec<Mesh>,
) -> Result<(), String> {
    if outline.is_empty() {
        return Ok(());
    }
    let id = &floor.id;
    let z = floor.z.value();
    let stairs = stairs::layout(project, id)?;
    let mut floor_holes: Vec<Vec<P>> = stairs
        .floor_cutouts
        .iter()
        .map(|poly| poly.iter().map(pp).collect())
        .collect();
    let chimney = structure::chimneys(project, id)?;
    floor_holes.extend(
        chimney
            .floor_cutouts
            .iter()
            .map(|c| c.outline.iter().map(sp).collect::<Vec<_>>()),
    );
    // Dolní strop nahrazuje horní základovou desku jen tehdy, když jsou obě vrstvy v pohledu.
    if show_ceilings {
        for lower in project
            .building()
            .floors
            .iter()
            .filter(|lower| lower.z.value() < z && visible_floors.contains(&lower.id.as_str()))
        {
            let ceiling_top = architecture::levels::assembly_top(lower).value();
            if (ceiling_top - z).abs() < 0.001 {
                if let Some(raw) = project.source().floors.iter().find(|f| f.id == lower.id) {
                    let walls: Vec<_> = lower
                        .walls
                        .iter()
                        .zip(&raw.walls)
                        .filter(|(_, r)| view.room_basis().includes(&r.phase))
                        .map(|(w, _)| {
                            (
                                P(w.a.x.value(), w.a.y.value()),
                                P(w.b.x.value(), w.b.y.value()),
                            )
                        })
                        .collect();
                    floor_holes.push(floor_outline(&walls));
                }
            }
        }
    }
    for (i, piece) in cut(triangulate(outline), &floor_holes).iter().enumerate() {
        push(
            out,
            id,
            format!("{id}:floor:{i}"),
            "floor_slab",
            piece,
            z - 140.0,
            z,
        );
    }
    if !show_ceilings {
        return Ok(());
    }
    let mut bottom = architecture::levels::ceiling_level(floor).value();
    let mut thicknesses: Vec<f64> = match &floor.ceiling {
        Field::Value(layers) => layers.iter().map(|l| l.thickness.value()).collect(),
        _ => Vec::new(),
    };
    if thicknesses.is_empty() {
        let next = project
            .building()
            .floors
            .iter()
            .filter(|other| other.z.value() > z)
            .min_by(|a, b| a.z.value().total_cmp(&b.z.value()));
        if let Some(next) = next.filter(|next| (next.z.value() - bottom).abs() < 0.001) {
            bottom = next.z.value() - 140.0
        }
        thicknesses.push(next.map_or(140.0, |next| 140.0_f64.min(next.z.value() - bottom)));
    }
    let outgoing: Vec<Vec<P>> = stairs
        .outgoing
        .iter()
        .map(|s| s.ceiling_cutout.iter().map(pp).collect())
        .collect();
    for (layer, thickness) in thicknesses.iter().enumerate() {
        let top = bottom + thickness;
        let mut ceiling_holes = outgoing.clone();
        ceiling_holes.extend(
            ::structure::chimneys::cutouts(project, bottom, top)
                .iter()
                .map(|c| c.outline.iter().map(|p| P(p.0, p.1)).collect::<Vec<_>>()),
        );
        for (i, piece) in cut(triangulate(outline), &ceiling_holes).iter().enumerate() {
            push(
                out,
                id,
                format!("{id}:ceiling:{layer}:{i}"),
                "ceiling_slab",
                piece,
                bottom,
                top,
            );
        }
        bottom = top;
    }
    Ok(())
}

fn stairs_and_structure(
    project: &WorkingProject,
    floor: &serialization::v1::decode::Floor,
    view: Phase,
    visible: &layers::Visibility,
    out: &mut Vec<Mesh>,
) -> Result<(), String> {
    let id = &floor.id;
    let z = floor.z.value();
    for flight in stairs::layout(project, id)?.outgoing {
        let a = pp(&flight.a);
        let b = pp(&flight.b);
        let len = (b.0 - a.0).hypot(b.1 - a.1);
        for i in 0..flight.rises.saturating_sub(1) {
            let start = f64::from(i) * flight.tread_mm / len;
            let end = f64::from(i + 1) * flight.tread_mm / len;
            let p = a.along(b, start);
            let q = a.along(b, end);
            let top = z + f64::from(i + 1) * flight.riser_mm;
            push(
                out,
                id,
                format!("{}:step:{i}", flight.id),
                "stair",
                &rect(p, q, flight.width_mm / 2.0),
                top - flight.riser_mm.min(140.0),
                top,
            );
        }
        let last = flight.tread_mm * f64::from(flight.rises.saturating_sub(1));
        let p = a.along(b, (last - 15.0_f64.min(flight.tread_mm / 2.0)) / len);
        push(
            out,
            id,
            format!("{}:last_riser", flight.id),
            "stair",
            &rect(p, b, flight.width_mm / 2.0),
            z + flight.rise_mm - flight.riser_mm,
            z + flight.rise_mm,
        );
    }
    if visible.beams {
        for beam in structure::beams(project, id, view)? {
            for (i, segment) in beam.segments.iter().enumerate() {
                push(
                    out,
                    id,
                    format!("{}:{i}", beam.id),
                    "beam",
                    &rect(sp(&segment.a), sp(&segment.b), beam.width_mm / 2.0),
                    beam.bottom_mm,
                    beam.top_mm,
                );
            }
        }
    }
    if visible.chimneys {
        for item in structure::chimneys(project, id)?.chimneys {
            push(
                out,
                id,
                item.id,
                "chimney",
                &item.outline.iter().map(sp).collect::<Vec<_>>(),
                item.bottom_mm,
                item.top_mm,
            );
        }
    }
    Ok(())
}

fn drywall_meshes(
    project: &WorkingProject,
    floor: &serialization::v1::decode::Floor,
    view: Phase,
    visible: &layers::Visibility,
    out: &mut Vec<Mesh>,
) -> Result<(), String> {
    if !visible.partitions && !visible.ceiling_grid {
        return Ok(());
    }
    let id = &floor.id;
    let z = floor.z.value();
    // Rastr je odvozen ze stejného projektu, nikoli z uložené kopie 3D modelu.
    let scene = drywall::scene(project, id, view)?;
    if visible.partitions {
        for wall in scene.partitions {
            if wall.error.is_some() {
                continue;
            }
            let a = P(wall.a.x_mm, wall.a.y_mm);
            let b = P(wall.b.x_mm, wall.b.y_mm);
            let length = wall.length_mm;
            if length < 0.001 {
                continue;
            }
            for (i, stud) in wall.studs.iter().enumerate() {
                let left = a.along(b, (stud.x_mm - 25.0).max(0.0) / length);
                let right = a.along(b, (stud.x_mm + 25.0).min(length) / length);
                if (right.0 - left.0).hypot(right.1 - left.1) < 0.001 {
                    continue;
                }
                push(
                    out,
                    id,
                    format!("{}:stud:{i}", wall.wall_id),
                    "sdk_stud",
                    &rect(left, right, 25.0),
                    z + stud.low_mm,
                    z + stud.top_mm,
                );
            }
            for (i, rail) in wall.rails.iter().enumerate() {
                push(
                    out,
                    id,
                    format!("{}:rail:{i}", wall.wall_id),
                    "sdk_rail",
                    &rect(
                        a.along(b, rail.left_mm / length),
                        a.along(b, rail.right_mm / length),
                        25.0,
                    ),
                    z + rail.z_mm,
                    z + rail.z_mm + 25.0,
                );
            }
        }
    }
    if visible.ceiling_grid && view.room_basis() == Phase::After {
        for grid in drywall::scene(project, id, Phase::After)?.ceilings {
            if grid.error.is_some() {
                continue;
            }
            let drop_mm = match &grid.grid.drop {
                Field::Value(v) => *v as f64,
                _ => 0.0,
            };
            let level = architecture::levels::ceiling_level(floor).value() - drop_mm;
            for (kind, segments) in [
                ("sdk_main", &grid.main),
                ("sdk_mount", &grid.mount),
                ("sdk_ud", &grid.ud),
            ] {
                for (i, seg) in segments.iter().enumerate() {
                    push(
                        out,
                        id,
                        format!("{}:{kind}:{i}", grid.id),
                        kind,
                        &rect(P(seg.a.x_mm, seg.a.y_mm), P(seg.b.x_mm, seg.b.y_mm), 14.0),
                        level - 27.0,
                        level,
                    );
                }
            }
        }
    }
    Ok(())
}

fn exterior_meshes(
    project: &WorkingProject,
    floor: &serialization::v1::decode::Floor,
    visible: &layers::Visibility,
    out: &mut Vec<Mesh>,
) -> Result<(), String> {
    if !visible.exterior {
        return Ok(());
    }
    let id = &floor.id;
    let z = floor.z.value();
    let scene = exterior::scene(project, id)?;
    if visible.surfaces {
        for surface in scene.surfaces {
            let points: Vec<P> = surface.points.iter().map(ep).collect();
            let polygons = if surface.kind == "lawn" {
                vec![points]
            } else {
                let half = surface.width_mm.unwrap_or(1000.0) / 2.0;
                points.windows(2).map(|p| rect(p[0], p[1], half)).collect()
            };
            for (i, poly) in polygons.iter().enumerate() {
                push(
                    out,
                    id,
                    format!("{}:{i}", surface.id),
                    "outdoor_surface",
                    poly,
                    surface.z_mm - 20.0,
                    surface.z_mm,
                );
            }
        }
    }
    if visible.fences || visible.gates {
        for fence in scene.fences {
            let a = ep(&fence.a);
            let b = ep(&fence.b);
            let length = (b.0 - a.0).hypot(b.1 - a.1);
            if length < 0.001 {
                continue;
            }
            let mut xs = vec![0.0, length];
            let mut zs = vec![0.0, fence.height_mm];
            for gate in &fence.gates {
                xs.extend([
                    gate.start_mm.clamp(0.0, length),
                    gate.end_mm.clamp(0.0, length),
                ]);
                zs.push(gate.height_mm.clamp(0.0, fence.height_mm));
            }
            xs.sort_by(f64::total_cmp);
            xs.dedup_by(|a, b| (*a - *b).abs() < 0.001);
            zs.sort_by(f64::total_cmp);
            zs.dedup_by(|a, b| (*a - *b).abs() < 0.001);
            for x in xs.windows(2) {
                for h in zs.windows(2) {
                    let cx = (x[0] + x[1]) / 2.0;
                    let cz = (h[0] + h[1]) / 2.0;
                    if fence
                        .gates
                        .iter()
                        .any(|g| g.start_mm < cx && cx < g.end_mm && cz < g.height_mm)
                    {
                        continue;
                    }
                    if visible.fences {
                        push(
                            out,
                            id,
                            format!("{}:fence:{:.3}:{:.3}", fence.id, x[0], h[0]),
                            "fence",
                            &rect(
                                a.along(b, x[0] / length),
                                a.along(b, x[1] / length),
                                fence.thickness_mm / 2.0,
                            ),
                            z + h[0],
                            z + h[1],
                        );
                    }
                }
            }
            if visible.gates {
                for gate in &fence.gates {
                    push(
                        out,
                        id,
                        gate.id.clone(),
                        "gate",
                        &rect(
                            a.along(b, gate.start_mm / length),
                            a.along(b, gate.end_mm / length),
                            15.0,
                        ),
                        z,
                        z + gate.height_mm,
                    );
                }
            }
        }
    }
    Ok(())
}

pub fn scene(project: &WorkingProject, request: &Request) -> Result<Scene, String> {
    let view = phase(request.layers.phase_view);
    let visibility = layers::Visibility::from(&request.layers);
    let floors: Vec<_> = project
        .building()
        .floors
        .iter()
        .filter(|floor| {
            request
                .floor_id
                .as_deref()
                .map_or(true, |id| id == floor.id)
        })
        .collect();
    if floors.is_empty() {
        return Err("Vybrané podlaží neexistuje.".into());
    }
    let mut meshes = Vec::new();
    for floor in &floors {
        let source = project
            .source()
            .floors
            .iter()
            .find(|f| f.id == floor.id)
            .ok_or("Chybí zdroj podlaží.")?;
        let walls: Vec<_> = floor
            .walls
            .iter()
            .zip(&source.walls)
            .filter(|(_, r)| view.room_basis().includes(&r.phase))
            .map(|(w, _)| {
                (
                    P(w.a.x.value(), w.a.y.value()),
                    P(w.b.x.value(), w.b.y.value()),
                )
            })
            .collect();
        let outline = floor_outline(&walls);
        let visible_ids: Vec<&str> = floors.iter().map(|f| f.id.as_str()).collect();
        slabs(
            project,
            floor,
            &outline,
            request.show_ceilings,
            &visible_ids,
            view,
            &mut meshes,
        )?;
        wall_meshes(project, floor, view, &visibility, &mut meshes);
        stairs_and_structure(project, floor, view, &visibility, &mut meshes)?;
        drywall_meshes(project, floor, view, &visibility, &mut meshes)?;
        exterior_meshes(project, floor, &visibility, &mut meshes)?;
    }
    let networks = networks::compose(
        project,
        request.floor_id.as_deref(),
        view,
        &visibility,
        request.network_systems.as_deref(),
    )?;
    Ok(Scene {
        floor_ids: floors.iter().map(|floor| floor.id.clone()).collect(),
        phase_view: request.layers.phase_view,
        geometry_basis: view.room_basis().as_str(),
        visibility,
        meshes,
        networks,
    })
}
