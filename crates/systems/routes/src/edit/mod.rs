//! Vratné návrhy půdorysných bodů trasy nad jediným záznamem v1.
//! Prostorový prostup a výkaz délky zůstávají v `path.rs`.

use serialization::v1::schema::{self, Field, Installation, Point};

const MIN_SEGMENT_M: f64 = 0.01999;
const MAX_POINTS: usize = 40;
const MAX_COORD_M: f64 = 1000.0;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Error {
    MissingPoints,
    InvalidPoints,
    TooManyPoints,
    ShortSegment,
    EndpointLocked,
    InvalidIndex,
    NoChange,
}

pub enum Operation {
    Create(Installation),
    MoveVertex { index: usize, target: Point },
    InsertVertex { index: usize, at: Point },
    MoveSegment { index: usize, dx: f64, dy: f64 },
    MoveEndpoint { index: usize, target: Point },
}

fn distance(a: &Point, b: &Point) -> f64 {
    (b.x - a.x).hypot(b.y - a.y)
}
fn valid(points: &[Point], complete: bool) -> Result<(), Error> {
    if points.len() > MAX_POINTS {
        return Err(Error::TooManyPoints);
    }
    if points.len() < if complete { 2 } else { 1 }
        || points.iter().any(|p| {
            !p.x.is_finite()
                || !p.y.is_finite()
                || p.x.abs() > MAX_COORD_M
                || p.y.abs() > MAX_COORD_M
        })
    {
        return Err(Error::InvalidPoints);
    }
    if points
        .windows(2)
        .any(|pair| distance(&pair[0], &pair[1]) < MIN_SEGMENT_M)
    {
        return Err(Error::ShortSegment);
    }
    Ok(())
}
fn points(route: &Installation) -> Result<&[Point], Error> {
    match &route.points {
        Field::Value(points) => Ok(points),
        _ => Err(Error::MissingPoints),
    }
}
fn proposed(route: &Installation, next: Vec<Point>) -> Result<Installation, Error> {
    valid(&next, true)?;
    if matches!(&route.point_heights, Field::Value(heights) if heights.len() != next.len()) {
        return Err(Error::InvalidPoints);
    }
    if next == points(route)? {
        return Err(Error::NoChange);
    }
    let mut result = route.clone();
    result.points = Field::Value(next);
    Ok(result)
}
fn moved(p: &Point, x: f64, y: f64) -> Point {
    let mut next = p.clone();
    next.x = x;
    next.y = y;
    next
}
fn intersection(a: &Point, ux: f64, uy: f64, b: &Point, vx: f64, vy: f64) -> Option<(f64, f64)> {
    let det = ux * vy - uy * vx;
    if det.abs() < 1e-6 {
        return None;
    }
    let t = ((b.x - a.x) * vy - (b.y - a.y) * vx) / det;
    Some((a.x + ux * t, a.y + uy * t))
}
fn direction(a: &Point, b: &Point) -> Result<(f64, f64), Error> {
    let length = distance(a, b);
    if length < MIN_SEGMENT_M {
        return Err(Error::ShortSegment);
    }
    Ok(((b.x - a.x) / length, (b.y - a.y) / length))
}

/// Rozpracovaná trasa nemá vlastní uložený model. Dokončení vrací celý v1 záznam.
#[derive(Clone, Debug)]
pub struct Draft {
    pub points: Vec<Point>,
}
impl Draft {
    pub fn start(first: Point) -> Result<Self, Error> {
        valid(std::slice::from_ref(&first), false)?;
        Ok(Self {
            points: vec![first],
        })
    }

    /// Stejně jako `routeExtension`: vedené napojení může přidat jeden pravoúhlý roh.
    pub fn append(&self, end: Point, guided: bool, free: bool) -> Result<Self, Error> {
        let previous = self.points.last().ok_or(Error::MissingPoints)?;
        if distance(previous, &end) < MIN_SEGMENT_M {
            return Err(Error::ShortSegment);
        }
        let mut next = self.points.clone();
        if guided && !free {
            let dx = (end.x - previous.x).abs();
            let dy = (end.y - previous.y).abs();
            if dx.min(dy) >= MIN_SEGMENT_M {
                let corner = if dx > dy {
                    moved(&end, end.x, previous.y)
                } else {
                    moved(&end, previous.x, end.y)
                };
                next.push(corner);
            }
        }
        next.push(end);
        valid(&next, false)?;
        Ok(Self { points: next })
    }

    pub fn finish(&self, seed: &Installation) -> Result<Installation, Error> {
        valid(&self.points, true)?;
        if matches!(&seed.point_heights, Field::Value(heights) if heights.len() != self.points.len())
        {
            return Err(Error::InvalidPoints);
        }
        let mut result = seed.clone();
        result.points = Field::Value(self.points.clone());
        Ok(result)
    }
}

/// Mřížka 50 mm a osové vedení kliknutí podle `installationSnap` původního JS.
pub fn snapped_point(previous: Option<&Point>, target: Point, free: bool) -> Point {
    let mut result = moved(
        &target,
        (target.x / 0.05).round() * 0.05,
        (target.y / 0.05).round() * 0.05,
    );
    if let Some(previous) = previous.filter(|_| !free) {
        if (result.x - previous.x).abs() > (result.y - previous.y).abs() {
            result.y = previous.y;
        } else {
            result.x = previous.x;
        }
    }
    result
}

/// Konce jsou v tomto dílu zamčené; samostatná vazba na zařízení a plot přijde s T22.
pub fn move_vertex(
    route: &Installation,
    index: usize,
    target: Point,
) -> Result<Installation, Error> {
    let current = points(route)?;
    if index >= current.len() {
        return Err(Error::InvalidIndex);
    }
    if index == 0 || index + 1 == current.len() {
        return Err(Error::EndpointLocked);
    }
    let mut next = current.to_vec();
    next[index] = moved(&current[index], target.x, target.y);
    proposed(route, next)
}

/// Vložení bodu do existujícího úseku zachová všechna původní pole i výšky.
pub fn insert_vertex(route: &Installation, index: usize, at: Point) -> Result<Installation, Error> {
    let current = points(route)?;
    if index == 0 || index >= current.len() {
        return Err(Error::InvalidIndex);
    }
    let mut next = current.to_vec();
    next.insert(index, at.clone());
    valid(&next, true)?;
    let mut result = route.clone();
    result.points = Field::Value(next);
    if let Field::Value(heights) = &route.point_heights {
        if heights.len() != current.len() {
            return Err(Error::InvalidPoints);
        }
        let a = &current[index - 1];
        let b = &current[index];
        let fraction = distance(a, &at) / distance(a, b);
        let height = if heights[index - 1].is_some() || heights[index].is_some() {
            let left = route_height(route, current, heights, index - 1);
            let right = route_height(route, current, heights, index);
            Some(((left + (right - left) * fraction) * 1000.0).round() / 1000.0)
        } else {
            None
        };
        let mut next_heights = heights.clone();
        next_heights.insert(index, height);
        result.point_heights = Field::Value(next_heights);
    }
    Ok(result)
}

fn route_height(
    route: &Installation,
    path: &[Point],
    heights: &[Option<f64>],
    index: usize,
) -> f64 {
    if let Some(value) = heights[index] {
        return value;
    }
    let grade = if route.system == "drain" {
        match route.slope {
            Field::Value(slope) => slope / 100.0,
            _ => 0.0,
        }
    } else {
        0.0
    };
    let start = if route.system == "drain" {
        let invert = match route.invert {
            Field::Value(value) => value,
            _ => -0.15,
        };
        let diameter = match route.size {
            Field::Value(value) => value as f64,
            _ => 110.0,
        };
        invert + diameter / 2000.0 / grade.hypot(1.0)
    } else {
        match route.mount_height {
            Field::Value(value) => value,
            _ => 0.0,
        }
    };
    let run: f64 = path[..=index]
        .windows(2)
        .map(|pair| distance(&pair[0], &pair[1]))
        .sum();
    start - run * grade
}

/// Příčný posun úseku přemístí jeho vnitřní sousední uzly průsečíkem původních
/// přímek. První a poslední bod se nikdy neposunou ani nepřidají.
pub fn move_segment(
    route: &Installation,
    index: usize,
    dx: f64,
    dy: f64,
) -> Result<Installation, Error> {
    let current = points(route)?;
    if index == 0 || index >= current.len() || current.len() < 3 {
        return Err(Error::InvalidIndex);
    }
    let first = index - 1;
    let (ux, uy) = direction(&current[first], &current[index])?;
    let (nx, ny) = (-uy, ux);
    let shift = ((dx * nx + dy * ny) * 1000.0).round() / 1000.0;
    if index == 1 || index + 1 == current.len() {
        let along = ((dx * ux + dy * uy) * 1000.0).round() / 1000.0;
        if along.abs() <= shift.abs() {
            return Err(Error::EndpointLocked);
        }
        return stretch_terminal_segment(route, current, index, along);
    }
    if shift == 0.0 {
        return Err(Error::NoChange);
    }
    let mut next = current.to_vec();
    for (at, adjacent) in [(first, first.checked_sub(1)), (index, index.checked_add(1))] {
        let Some(adjacent) = adjacent.filter(|&i| i < current.len()) else {
            continue;
        };
        let joint = &current[at];
        let translated = moved(joint, joint.x + nx * shift, joint.y + ny * shift);
        let (vx, vy) = direction(joint, &current[adjacent])?;
        let (x, y) = intersection(&translated, ux, uy, joint, vx, vy)
            .unwrap_or((translated.x, translated.y));
        next[at] = moved(joint, x, y);
    }
    proposed(route, next)
}

/// Podélné protažení krajního ramene dle původního JS; krajní bod se nikdy
/// nepohne, a proto zůstávají jeho explicitní i zařízeními držené vazby.
fn stretch_terminal_segment(
    route: &Installation,
    current: &[Point],
    index: usize,
    amount: f64,
) -> Result<Installation, Error> {
    let step: isize = if index == 1 { 1 } else { -1 };
    let anchor = if step == 1 { 0 } else { current.len() - 1 };
    let bend = (anchor as isize + step) as usize;
    let (ux, uy) = direction(&current[anchor], &current[bend])?;
    let mut next = current.to_vec();
    next[bend] = moved(
        &current[bend],
        current[bend].x + ux * amount * step as f64,
        current[bend].y + uy * amount * step as f64,
    );
    let following = (bend as isize + step) as usize;
    let (vx, vy) = direction(&current[bend], &current[following])?;
    let delta_x = next[bend].x - current[bend].x;
    let delta_y = next[bend].y - current[bend].y;
    let mut at = bend as isize + step;
    while at > 0 && at < current.len() as isize - 1 {
        let i = at as usize;
        let neighbor = (at + step) as usize;
        let (wx, wy) = direction(&current[i], &current[neighbor])?;
        let crossing = intersection(&next[bend], vx, vy, &current[i], wx, wy);
        let (x, y) = crossing.unwrap_or((current[i].x + delta_x, current[i].y + delta_y));
        next[i] = moved(&current[i], x, y);
        if crossing.is_some() {
            break;
        }
        at += step;
    }
    proposed(route, next)
}

/// Volný koncový uzel sleduje navazující lom podle `routeWithMovedEndpoint`.
/// Propojený konec a konce na zařízení zůstávají zamčené do společné změny T22.
pub fn move_endpoint(
    route: &Installation,
    index: usize,
    target: Point,
) -> Result<Installation, Error> {
    let current = points(route)?;
    if index != 0 && index + 1 != current.len() {
        return Err(Error::InvalidIndex);
    }
    if index == 0 && matches!(&route.start_link, Field::Value(_))
        || index + 1 == current.len() && matches!(&route.end_link, Field::Value(_))
    {
        return Err(Error::EndpointLocked);
    }
    proposed(route, endpoint_geometry(current, index, &target)?)
}

fn endpoint_geometry(current: &[Point], index: usize, target: &Point) -> Result<Vec<Point>, Error> {
    if index != 0 && index + 1 != current.len() {
        return Err(Error::InvalidIndex);
    }
    let step: isize = if index == 0 { 1 } else { -1 };
    let bend = (index as isize + step) as usize;
    let mut next = current.to_vec();
    next[index] = moved(&current[index], target.x, target.y);
    if let Ok(other) = usize::try_from(index as isize + 2 * step) {
        if other < current.len() {
            let (ux, uy) = direction(&current[index], &current[bend])?;
            let (vx, vy) = direction(&current[bend], &current[other])?;
            if let Some((x, y)) = intersection(&next[index], ux, uy, &current[bend], vx, vy) {
                next[bend] = moved(&current[bend], x, y);
            }
        }
    }
    Ok(next)
}

/// Společný posun již připojených konců. Vazby zůstanou beze změny; obě
/// koncové úpravy se kontrolují až jako jeden výsledný v1 záznam.
pub fn move_attached_endpoints(
    route: &Installation,
    start: Option<Point>,
    end: Option<Point>,
) -> Result<Installation, Error> {
    let original = points(route)?;
    valid(original, true)?;
    let mut next = original.to_vec();
    if let Some(target) = start {
        next = endpoint_geometry(&next, 0, &target)?;
    }
    if let Some(target) = end {
        next = endpoint_geometry(&next, next.len() - 1, &target)?;
    }
    proposed(route, next)
}

/// Editor volá tento příkaz nad jediným kandidátem; jeho `mapping::edit`
/// následně ověří celý v1 projekt a atomicky odmítne neplatnou změnu.
pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    operation: Operation,
) -> Result<(), String> {
    if let Operation::MoveEndpoint { index, .. } = &operation {
        let route = source
            .floors
            .iter()
            .find(|floor| floor.id == floor_id)
            .and_then(|floor| match &floor.installations {
                Field::Value(items) => items.iter().find(|item| item.id == id),
                _ => None,
            })
            .ok_or("Trasa už neexistuje.")?;
        let current = points(route).map_err(|error| format!("Neplatná trasa: {error:?}"))?;
        let end = if *index == 0 {
            "start"
        } else if *index + 1 == current.len() {
            "end"
        } else {
            return Err("Chybný koncový uzel.".into());
        };
        if source
            .floors
            .iter()
            .any(|floor| match &floor.installations {
                Field::Value(items) => items.iter().any(|item| {
                    [&item.start_link, &item.end_link].into_iter().any(|link| {
                    matches!(link, Field::Value(link) if link.id == id && link.end == end)
                })
                }),
                _ => false,
            })
        {
            return Err("Konec s příchozím propojením vyžaduje společný přesun.".into());
        }
    }
    let floor = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    if !matches!(floor.installations, Field::Value(_)) {
        floor.installations = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.installations else {
        unreachable!()
    };
    let operation = match operation {
        Operation::Create(seed) => {
            if id.is_empty()
                || seed.id != id
                || items.iter().any(|item| item.id == id)
                || items.len() >= 500
            {
                return Err("Trasa už existuje nebo chybí její ID / kapacita podlaží.".into());
            }
            let Field::Value(initial) = &seed.points else {
                return Err("Chybí body trasy.".into());
            };
            let draft = Draft {
                points: initial.clone(),
            };
            items.push(
                draft
                    .finish(&seed)
                    .map_err(|error| format!("Neplatná trasa: {error:?}"))?,
            );
            return Ok(());
        }
        other => other,
    };
    let position = items
        .iter()
        .position(|item| item.id == id)
        .ok_or("Trasa už neexistuje.")?;
    if let Operation::MoveEndpoint { index, .. } = &operation {
        let route = &items[position];
        let current = points(route).map_err(|error| format!("Neplatná trasa: {error:?}"))?;
        let endpoint = current.get(*index).ok_or("Chybí koncový bod.")?;
        if items.iter().any(|other| {
            other.id != id
                && other.system == route.system
                && matches!(&other.p, Field::Value(p) if distance(p, endpoint) < 1e-7)
        }) {
            return Err("Konec připojený k zařízení vyžaduje společný přesun.".into());
        }
    }
    let item = &mut items[position];
    let proposal = match operation {
        Operation::MoveVertex { index, target } => move_vertex(item, index, target),
        Operation::InsertVertex { index, at } => insert_vertex(item, index, at),
        Operation::MoveSegment { index, dx, dy } => move_segment(item, index, dx, dy),
        Operation::MoveEndpoint { index, target } => move_endpoint(item, index, target),
        Operation::Create(_) => unreachable!(),
    }
    .map_err(|error| format!("Návrh trasy odmítnut: {error:?}"))?;
    *item = proposal;
    Ok(())
}
