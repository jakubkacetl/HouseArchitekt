//! Natočení a rozsah značky z původního `app.js`/`installation-model.js`.
use crate::model;
use serialization::v1::schema::{self, Field};

pub fn normal_angle(degrees: f64) -> Option<f64> {
    degrees.is_finite().then_some(degrees.rem_euclid(360.0))
}

pub fn quarter_turn(degrees: f64) -> Option<f64> {
    normal_angle(degrees + 90.0)
}

/// Úchyt: 0,1° přesnost, 90° při Shift nebo do 10° bez Ctrl/⌘.
pub fn dragged_angle(dx: f64, dy: f64, shift: bool, free: bool, previous: f64) -> Option<f64> {
    if !dx.is_finite() || !dy.is_finite() {
        return None;
    }
    if dx.hypot(dy) < 4.0 {
        return normal_angle(previous);
    }
    let current = normal_angle((dx.atan2(-dy).to_degrees() * 10.0).round() / 10.0)?;
    let step = (current / 90.0).round() * 90.0;
    let snap = !free && (shift || (current - step).abs() <= 10.0);
    normal_angle(if snap { step } else { current })
}

pub fn size(item: &schema::Installation) -> Option<(f64, f64, f64)> {
    let kind = model::kind(&item.kind)?;
    let width = if item.kind == "socketGroup" {
        let Field::Value(count) = item.count else {
            return None;
        };
        if !(2..=5).contains(&count) {
            return None;
        }
        kind.width_m + f64::from(count - 1) * 0.071
    } else {
        kind.width_m
    };
    Some((width, kind.depth_m, kind.height_m))
}

pub fn default_height_m(item: &schema::Installation) -> f64 {
    if model::kind(&item.kind).is_some_and(|kind| kind.shape == model::Shape::Route) {
        return 0.0;
    }
    if item.kind == "light" {
        return 2.4;
    }
    if matches!(
        item.kind.as_str(),
        "switch"
            | "switchSeries"
            | "switchTwoWay"
            | "switchCross"
            | "switchTwoWayDouble"
            | "pushButton"
            | "dimmer"
            | "blindSwitch"
    ) {
        return 1.1;
    }
    0.3
}

pub fn angle(item: &schema::Installation) -> f64 {
    match &item.angle {
        Field::Value(value) => *value,
        _ => 0.0,
    }
}

/// Bod ukazatele z půdorysu v mm. Plotový prvek zůstává na ose svého plotu;
/// brány, šířku zařízení a připojené trasy následně ověří jediný Editor návrh.
pub fn pointer_position(
    floor: &schema::Floor,
    fence_id: &str,
    x_mm: f64,
    y_mm: f64,
) -> Result<schema::Point, String> {
    if !x_mm.is_finite()
        || !y_mm.is_finite()
        || x_mm.abs() > 1_000_000.0
        || y_mm.abs() > 1_000_000.0
    {
        return Err("Souřadnice ukazatele jsou mimo povolený rozsah.".into());
    }
    let mut x = x_mm / 1000.0;
    let mut y = y_mm / 1000.0;
    if fence_id.is_empty() {
        x = (x * 1000.0).round() / 1000.0;
        y = (y * 1000.0).round() / 1000.0;
    } else {
        let fences = match &floor.fences {
            Field::Value(items) => items.as_slice(),
            _ => &[],
        };
        let fence = fences
            .iter()
            .find(|item| item.id == fence_id)
            .ok_or("Chybí plot zařízení.")?;
        let dx = fence.b.x - fence.a.x;
        let dy = fence.b.y - fence.a.y;
        let length_sq = dx * dx + dy * dy;
        if length_sq < 0.01 {
            return Err("Plot nemá platnou délku.".into());
        }
        let t = (((x - fence.a.x) * dx + (y - fence.a.y) * dy) / length_sq).clamp(0.0, 1.0);
        x = fence.a.x + t * dx;
        y = fence.a.y + t * dy;
    }
    Ok(schema::Point {
        x,
        y,
        extra: Default::default(),
    })
}
