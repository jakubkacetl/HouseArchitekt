//! Jednotky známých číselných polí v souboru JSON v1.
//!
//! Vlastníka určí přenosová vrstva podle schématu. Nepoužívej tuto mapu k
//! procházení neznámých objektů ani k úpravě původního JSON.

use primitives::Mm;

use super::units::{from_meters, to_meters};

/// Nejvyšší doporučená odchylka při porovnání referenčních délek podle K1.
/// Hodnota se nepoužívá k zaokrouhlování ani jako geometrická tolerance.
pub const LENGTH_TOLERANCE_MM: f64 = 0.001;

/// Vlastník pole v přenosovém schématu v1.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Owner {
    Project,
    Foundation,
    Floor,
    Wall,
    Opening,
    Pocket,
    Lintel,
    LintelPosition,
    CeilingLayer,
    FloorBaseLayer,
    Beam,
    Dimension,
    Stair,
    Chimney,
    Fence,
    Gate,
    OutdoorPath,
    WallGrid,
    /// Starší záznam `ceilingGrids[]` bez pole `system`.
    CeilingGrid,
    /// Záznam `ceilingGrids[]` pro systém `d112`.
    CeilingDesign,
    Route,
    DrainRoute,
    RouteRecord,
    HeatingArea,
    Device,
    SocketGroup,
    Radiator,
    Underlay,
    /// Známý bod nebo posun v půdorysu, například `wall.a` nebo
    /// `underlay.origin`. Platí i pro položky známých seznamů bodů.
    PlanPoint,
}

/// Jednotka uložené číselné hodnoty.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Unit {
    Meters,
    Millimeters,
    Percent,
    Degrees,
    MetersPerPixel,
    Fraction,
    KilogramsPerSquareMeter,
    Watts,
    Count,
    Unitless,
}

impl Unit {
    /// Převede konečnou délku z formátu v1 do mm. Ostatní jednotky vrátí `None`.
    pub fn read_length(self, value: f64) -> Option<Mm> {
        match self {
            Self::Meters => from_meters(value),
            Self::Millimeters => Mm::new(value),
            _ => None,
        }
    }

    /// Zapíše délku v jednotce v1. Ostatní jednotky vrátí `None`.
    pub fn write_length(self, value: Mm) -> Option<f64> {
        match self {
            Self::Meters => Some(to_meters(value)),
            Self::Millimeters => Some(value.value()),
            _ => None,
        }
    }
}

/// Vrátí jednotku podle přesného názvu pole v1 a jeho vlastníka.
/// U seznamu skalárů, například `pointHeights`, jednotka patří jeho
/// číselným položkám. Nepřítomné hodnoty, `null` a neznámá pole se nemění.
pub fn unit(owner: Owner, field: &str) -> Option<Unit> {
    use Owner::*;
    use Unit::*;

    Some(match (owner, field) {
        (Foundation, "bottom" | "top")
        | (Floor, "z" | "height")
        | (Wall | Fence, "thickness" | "height")
        | (Opening, "offset" | "width" | "height" | "sill" | "doorWidth" | "windowSill")
        | (Gate, "offset" | "width" | "height")
        | (Lintel, "width" | "height" | "bearingStart" | "bearingEnd" | "bottomOffset" | "transverse")
        | (LintelPosition, "start" | "length" | "bottom")
        | (Beam, "width" | "height" | "level" | "spacing")
        | (Dimension, "offset")
        | (Stair | OutdoorPath, "width")
        | (Chimney, "height")
        | (Route | DrainRoute, "pointHeights")
        | (Route | HeatingArea | Device | SocketGroup | Radiator, "mountHeight")
        | (DrainRoute, "invert")
        | (RouteRecord, "cornerDistance" | "floorHeight")
        | (HeatingArea, "limit" | "leads")
        | (Radiator, "length" | "depth")
        | (PlanPoint, "x" | "y") => Meters,

        (Pocket, "clearWidth" | "clearHeight" | "wallThickness")
        | (CeilingLayer | FloorBaseLayer, "mm")
        | (WallGrid | HeatingArea, "spacing")
        | (CeilingGrid, "mount" | "main" | "hanger")
        | (CeilingDesign, "drop")
        // Odpad má popisek DN. Geometrie původního editoru používá
        // uložené číslo jako průměr v mm, stejně jako u ostatních tras.
        | (Route | DrainRoute | HeatingArea, "size") => Millimeters,

        (DrainRoute, "slope") | (CeilingDesign, "reserve") => Percent,
        (Beam | Device | SocketGroup | Radiator, "angle") => Degrees,
        (Underlay, "ratio") => MetersPerPixel,
        (Underlay, "opacity") => Fraction,
        (CeilingDesign, "mass" | "extraMass") => KilogramsPerSquareMeter,
        (Radiator, "watts") => Watts,
        (Stair, "rises") | (Chimney, "flues") | (CeilingDesign, "layers") | (SocketGroup, "count") => {
            Count
        }
        (Project, "version") | (Lintel, "coupling") => Unitless,
        _ => return None,
    })
}
