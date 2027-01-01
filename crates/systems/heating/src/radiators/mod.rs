//! Radiátory a jejich rozvod, bez pravidel podlahového topení T27.

use serialization::v1::schema::{self, Field};

pub const COLOR: &str = "#a44119";
pub const RETURN_COLOR: &str = "#545d9d";
pub const DEFAULT_LENGTH_M: f64 = 1.0;
pub const DEFAULT_DEPTH_M: f64 = 0.15;
pub const BODY_HEIGHT_M: f64 = 0.6;

/// Zdrojový `normalAngle`: záporná i vícečetná otočka přejde na 0–360°.
pub fn normal_angle(angle: f64) -> Option<f64> {
    angle.is_finite().then_some(angle.rem_euclid(360.0))
}

/// Ukazovací úchyt: shodný 90° snap a volný Ctrl/⌘ jako původní ovládání.
pub fn dragged_angle(dx: f64, dy: f64, shift: bool, free: bool, previous: f64) -> Option<f64> {
    if !dx.is_finite() || !dy.is_finite() {
        return None;
    }
    if dx.hypot(dy) < 4.0 {
        return normal_angle(previous);
    }
    let current = normal_angle((dx.atan2(-dy).to_degrees() * 10.0).round() / 10.0)?;
    let step = (current / 90.0).round() * 90.0;
    normal_angle(if !free && (shift || (current - step).abs() <= 10.0) {
        step
    } else {
        current
    })
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Kind {
    Supply,
    Return,
    Radiator,
    Manifold,
}

pub fn kind(item: &schema::Installation) -> Option<Kind> {
    if item.system != "radiator" {
        return None;
    }
    Some(match item.kind.as_str() {
        "supply" => Kind::Supply,
        "return" => Kind::Return,
        "radiator" => Kind::Radiator,
        "manifold" => Kind::Manifold,
        _ => return None,
    })
}

pub fn route(item: &schema::Installation) -> bool {
    matches!(kind(item), Some(Kind::Supply | Kind::Return))
}

pub fn device(item: &schema::Installation) -> bool {
    matches!(kind(item), Some(Kind::Radiator | Kind::Manifold))
}

/// Chybějící hodnoty nově vkládaného radiátoru odpovídají původnímu formuláři.
/// Existující v1 záznamy se nepřepisují; null a neplatné hodnoty odmítá validátor.
pub fn with_create_defaults(mut item: schema::Installation) -> schema::Installation {
    if kind(&item) == Some(Kind::Radiator) {
        if item.length.is_missing() {
            item.length = Field::Value(DEFAULT_LENGTH_M);
        }
        if item.depth.is_missing() {
            item.depth = Field::Value(DEFAULT_DEPTH_M);
        }
        if item.angle.is_missing() {
            item.angle = Field::Value(0.0);
        }
    }
    if let Field::Value(angle) = &mut item.angle {
        if let Some(normal) = normal_angle(*angle) {
            *angle = normal;
        }
    }
    item
}

/// Původní installationPointSize/defaultInstallationElevation v odvozených mm.
pub fn geometry(item: &schema::Installation, floor_z_m: f64) -> Option<Geometry> {
    let kind = kind(item)?;
    let Field::Value(p) = &item.p else {
        return None;
    };
    let (length, depth, height, angle, default_z, watts) = match kind {
        Kind::Radiator => {
            let (Field::Value(length), Field::Value(depth), Field::Value(angle)) =
                (&item.length, &item.depth, &item.angle)
            else {
                return None;
            };
            (
                *length,
                *depth,
                BODY_HEIGHT_M,
                *angle,
                0.12 + BODY_HEIGHT_M / 2.0,
                match item.watts {
                    Field::Value(value) => Some(value),
                    _ => None,
                },
            )
        }
        Kind::Manifold => (
            0.45,
            0.12,
            0.35,
            match item.angle {
                Field::Value(angle) => angle,
                _ => 0.0,
            },
            0.5,
            None,
        ),
        Kind::Supply | Kind::Return => return None,
    };
    let mount_height = match item.mount_height {
        Field::Value(height) => height,
        _ => default_z,
    };
    Some(Geometry {
        kind,
        x_mm: p.x * 1000.0,
        y_mm: p.y * 1000.0,
        z_mm: (floor_z_m + mount_height) * 1000.0,
        angle_deg: angle,
        length_mm: length * 1000.0,
        depth_mm: depth * 1000.0,
        height_mm: height * 1000.0,
        watts,
    })
}

#[derive(Clone, Debug)]
pub struct Geometry {
    pub kind: Kind,
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
    pub angle_deg: f64,
    pub length_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    /// Jen uživatelské zadání; tepelnou ztrátu tento blok neodhaduje.
    pub watts: Option<u32>,
}
