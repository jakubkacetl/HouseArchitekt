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
