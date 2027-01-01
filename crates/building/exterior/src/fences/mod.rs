//! Geometrie plotu, brány a zařízení z původního `fences.js`.
//! Návrh posunu je jen čtecí: Editor později potvrdí všechny související změny společně.

use serialization::v1::schema::{self, Field};
pub mod commands;

const EPS: f64 = 1e-5; // metry, stejně jako překryv otvorů v původním JS

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

impl From<&schema::Point> for Point {
    fn from(value: &schema::Point) -> Self {
        Self {
            x: value.x,
            y: value.y,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct DevicePose {
    pub id: String,
    /// Uložený bod na ose plotu. Cizí pole původního bodu musí volající zachovat.
    pub attached: Point,
    /// Zobrazovací bod odsazený na pravou stranu osy podle tloušťky plotu a zařízení.
    pub rendered: Point,
    pub angle_rad: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct FenceProposal {
    pub a: Point,
    pub b: Point,
    pub devices: Vec<DevicePose>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Rejection {
    FenceTooShort,
    InvalidFence,
    GateOutside,
    GateOverlap,
    DeviceOutside,
    DeviceInGate,
    AttachedRoute,
}

fn distance(a: Point, b: Point) -> f64 {
    (a.x - b.x).hypot(a.y - b.y)
}

fn axis(a: Point, b: Point) -> (f64, f64, f64) {
    let length = distance(a, b);
    ((b.x - a.x) / length, (b.y - a.y) / length, length)
}

fn offset(a: Point, u: (f64, f64), along: f64) -> Point {
    Point {
        x: a.x + u.0 * along,
        y: a.y + u.1 * along,
    }
}

fn along(p: Point, a: Point, u: (f64, f64)) -> f64 {
    (p.x - a.x) * u.0 + (p.y - a.y) * u.1
}

fn overlaps(a: (f64, f64), b: (f64, f64)) -> bool {
    a.0 < b.1 - EPS && b.0 < a.1 - EPS
}

fn gate_span(gate: &schema::Gate) -> (f64, f64) {
    (
        gate.offset - gate.width / 2.0,
        gate.offset + gate.width / 2.0,
    )
}

// Stejné rozměry typů montovaných na plot jako pointSizes v installation-model.js.
fn mount_size(device: &schema::Installation) -> Option<(f64, f64)> {
    match (device.system.as_str(), device.kind.as_str()) {
        ("electricity", "meterCabinet") => Some((0.55, 0.20)),
        ("electricity", "hds") => Some((0.38, 0.19)),
        ("gas", "meter") => Some((0.22, 0.14)),
        ("gas", "mainValve") => Some((0.12, 0.08)),
        ("gas", "valve") => Some((0.08, 0.06)),
        _ => None,
    }
}

/// Vrátí celý návrh posunu, nebo odmítne změnu bez zápisu. Samostatný příkaz
/// dál odmítá trasu s připojeným koncem.
pub fn propose_reposition(
    floor: &schema::Floor,
    fence: &schema::Fence,
    a: Point,
    b: Point,
) -> Result<FenceProposal, Rejection> {
    propose_reposition_inner(floor, fence, a, b, false)
}

/// Pouze pro společný Editor příkaz, který ve stejné revizi mění i trasy.
pub fn propose_reposition_with_routes(
    floor: &schema::Floor,
    fence: &schema::Fence,
    a: Point,
    b: Point,
) -> Result<FenceProposal, Rejection> {
    propose_reposition_inner(floor, fence, a, b, true)
}

fn propose_reposition_inner(
    floor: &schema::Floor,
    fence: &schema::Fence,
    a: Point,
    b: Point,
    with_routes: bool,
) -> Result<FenceProposal, Rejection> {
    if ![a.x, a.y, b.x, b.y].iter().all(|v| v.is_finite()) {
        return Err(Rejection::InvalidFence);
    }
    let length = distance(a, b);
    if length < 0.1 - 1e-8 {
        return Err(Rejection::FenceTooShort);
    }
    if !(0.03..=2.0).contains(&fence.thickness) || !(0.1..=10.0).contains(&fence.height) {
        return Err(Rejection::InvalidFence);
    }
    let (ux, uy, _) = axis(a, b);
    for (index, gate) in fence.gates.iter().enumerate() {
        let span = gate_span(gate);
        if !matches!(gate.kind.as_str(), "gate" | "wicket")
            || !gate.offset.is_finite()
            || !(0.3..=30.0).contains(&gate.width)
            || !(0.1..=fence.height).contains(&gate.height)
            || span.0 < -EPS
            || span.1 > length + EPS
        {
            return Err(Rejection::GateOutside);
        }
        if fence.gates[..index]
            .iter()
            .any(|other| overlaps(span, gate_span(other)))
        {
            return Err(Rejection::GateOverlap);
        }
    }

    let old_a = Point::from(&fence.a);
    let old_b = Point::from(&fence.b);
    let (old_ux, old_uy, old_length) = axis(old_a, old_b);
    let mut devices = Vec::new();
    if let Field::Value(installations) = &floor.installations {
        for device in installations {
            if !matches!(&device.fence_id, Field::Value(id) if id == &fence.id) {
                continue;
            }
            let (width, depth) = mount_size(device).ok_or(Rejection::DeviceOutside)?;
            let original = match &device.p {
                Field::Value(p) => Point::from(p),
                _ => return Err(Rejection::DeviceOutside),
            };
            let position = along(original, old_a, (old_ux, old_uy)).clamp(0.0, old_length);
            let on_old = offset(old_a, (old_ux, old_uy), position);
            if distance(original, on_old) > EPS {
                return Err(Rejection::DeviceOutside);
            }
            let span = (position - width / 2.0, position + width / 2.0);
            if span.0 < -EPS || span.1 > length + EPS {
                return Err(Rejection::DeviceOutside);
            }
            if fence
                .gates
                .iter()
                .any(|gate| overlaps(span, gate_span(gate)))
            {
                return Err(Rejection::DeviceInGate);
            }
            let attached = offset(a, (ux, uy), position);
            if !with_routes
                && distance(original, attached) > 1e-7
                && installations.iter().any(|route| {
                    route.system == device.system
                        && matches!(&route.points, Field::Value(points)
                    if points.len() >= 2 && [points.first(), points.last()].iter().flatten()
                        .any(|point| distance(original, Point::from(*point)) <= 1e-7))
                })
            {
                return Err(Rejection::AttachedRoute);
            }
            let side = (fence.thickness + depth) / 2.0 + 0.002;
            devices.push(DevicePose {
                id: device.id.clone(),
                attached,
                rendered: Point {
                    x: attached.x + uy * side,
                    y: attached.y - ux * side,
                },
                angle_rad: uy.atan2(ux),
            });
        }
    }
    Ok(FenceProposal { a, b, devices })
}
