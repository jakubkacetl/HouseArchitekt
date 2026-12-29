//! Čtecí popis venkovních ploch podle `outdoorKinds` v původním `outdoor.js`.
//! V1 záznam zůstává vlastníkem bodů, ID i neznámých polí; tento modul nic nezapisuje.

use serialization::v1::schema;
pub mod commands;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Pattern {
    /// Souvislá výplň bez dlaždice.
    Solid,
    /// Drobné zrno příjezdové cesty, původní tile 128 px / 0,8 m.
    DrivewayGrain,
    /// Střídavě posunuté desky chodníku, původní tile 128 px / 1,2 m.
    SidewalkSlabs,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Style {
    pub label: &'static str,
    pub fill: &'static str,
    pub edge: &'static str,
    pub rise_m: f64,
    pub default_width_m: Option<f64>,
    pub pattern: Pattern,
    pub tile_m: Option<f64>,
}

pub const LAWN: Style = Style {
    label: "Trávník",
    fill: "#a4c896",
    edge: "#486c3e",
    rise_m: -0.015,
    default_width_m: None,
    pattern: Pattern::Solid,
    tile_m: None,
};
pub const DRIVEWAY: Style = Style {
    label: "Cesta",
    fill: "#747e81",
    edge: "#344044",
    rise_m: -0.010,
    default_width_m: Some(3.0),
    pattern: Pattern::DrivewayGrain,
    tile_m: Some(0.8),
};
pub const SIDEWALK: Style = Style {
    label: "Chodník",
    fill: "#d6c4a9",
    edge: "#69563b",
    rise_m: -0.005,
    default_width_m: Some(1.2),
    pattern: Pattern::SidewalkSlabs,
    tile_m: Some(1.2),
};

pub fn style(kind: &str) -> Option<Style> {
    match kind {
        "lawn" => Some(LAWN),
        "driveway" => Some(DRIVEWAY),
        "sidewalk" => Some(SIDEWALK),
        _ => None,
    }
}

/// Výsledek se pouze odvozuje z v1; `source` zachovává původní ID, body a `extra`.
#[derive(Clone, Copy, Debug)]
pub struct Surface<'a> {
    pub source: &'a schema::Outdoor,
    pub style: Style,
}

pub fn describe(source: &schema::Outdoor) -> Option<Surface<'_>> {
    Some(Surface {
        source,
        style: style(&source.kind)?,
    })
}
