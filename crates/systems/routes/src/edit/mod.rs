//! Vratné návrhy půdorysných bodů trasy nad jediným záznamem v1.
//! Prostorový prostup a výkaz délky zůstávají v `path.rs`.

use serialization::v1::schema::{Field, Installation, Point};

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
    if index == 1 || index + 1 == current.len() {
        return Err(Error::EndpointLocked);
    }
    let first = index - 1;
    let (ux, uy) = direction(&current[first], &current[index])?;
    let (nx, ny) = (-uy, ux);
    let shift = ((dx * nx + dy * ny) * 1000.0).round() / 1000.0;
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
