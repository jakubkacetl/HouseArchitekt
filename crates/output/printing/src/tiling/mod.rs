//! Rozvrh výřezů hotového listu v milimetrech papíru.
//!
//! Souřadnice pocházejí z jediného listu T35. Volající pouze přenese jeho kresbu
//! do `source_mm` a ořízne ji na `content_mm`; měřítko ani v1 data zde nevznikají.
use serde::Serialize;

const A2_WIDTH_MM: f64 = 594.0;
const A2_HEIGHT_MM: f64 = 420.0;
const A4_LONG_MM: f64 = 297.0;
const A4_SHORT_MM: f64 = 210.0;
const MARGIN_MM: f64 = 8.0;
const OVERLAP_MM: f64 = 10.0;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RectMm {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tile {
    /// Pořadí v sadě, od jedné; nejprve řádky shora, potom sloupce zleva.
    pub number: usize,
    pub row: usize,
    pub column: usize,
    pub id: String,
    /// Výřez původního A2 v jeho papírových mm.
    pub source_mm: RectMm,
    /// Umístění nezměněného výřezu na A4, ve stejných mm.
    pub content_mm: RectMm,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    pub source_id: String,
    pub source_revision: String,
    pub source_mm: RectMm,
    pub page_width_mm: f64,
    pub page_height_mm: f64,
    pub margin_mm: f64,
    pub overlap_mm: f64,
    pub rows: usize,
    pub columns: usize,
    pub tiles: Vec<Tile>,
}

fn axis_origins(length: f64, usable: f64) -> Vec<f64> {
    let mut origins = vec![0.0];
    let step = usable - OVERLAP_MM;
    while origins.last().copied().unwrap_or(0.0) + usable < length {
        origins.push(origins.last().copied().unwrap_or(0.0) + step);
    }
    origins
}

fn layout(width: f64, height: f64) -> (Vec<f64>, Vec<f64>) {
    (
        axis_origins(A2_WIDTH_MM, width - 2.0 * MARGIN_MM),
        axis_origins(A2_HEIGHT_MM, height - 2.0 * MARGIN_MM),
    )
}

/// A2 naležato rozdělí na A4 s tiskovým okrajem 8 mm a přesným sousedním
/// překryvem 10 mm. Obě identity jsou povinné, aby navazující kompletace
/// nemohla omylem smíchat různé listy nebo revize.
pub fn a2_on_a4(source_id: &str, source_revision: &str) -> Result<Plan, &'static str> {
    if source_id.trim().is_empty() || source_revision.trim().is_empty() {
        return Err("Dělení vyžaduje identitu listu a revize.");
    }
    let portrait = layout(A4_SHORT_MM, A4_LONG_MM);
    let landscape = layout(A4_LONG_MM, A4_SHORT_MM);
    let (page_width_mm, page_height_mm, (xs, ys)) =
        if landscape.0.len() * landscape.1.len() < portrait.0.len() * portrait.1.len() {
            (A4_LONG_MM, A4_SHORT_MM, landscape)
        } else {
            (A4_SHORT_MM, A4_LONG_MM, portrait)
        };
    let columns = xs.len();
    let rows = ys.len();
    let usable_width = page_width_mm - 2.0 * MARGIN_MM;
    let usable_height = page_height_mm - 2.0 * MARGIN_MM;
    let mut tiles = Vec::with_capacity(rows * columns);
    for (row, &y) in ys.iter().enumerate() {
        for (column, &x) in xs.iter().enumerate() {
            let width = usable_width.min(A2_WIDTH_MM - x);
            let height = usable_height.min(A2_HEIGHT_MM - y);
            let number = row * columns + column + 1;
            tiles.push(Tile {
                number,
                row: row + 1,
                column: column + 1,
                id: format!(
                    "{}:{source_id}{}:{source_revision}:r{}c{}",
                    source_id.len(),
                    source_revision.len(),
                    row + 1,
                    column + 1
                ),
                source_mm: RectMm {
                    x,
                    y,
                    width,
                    height,
                },
                content_mm: RectMm {
                    x: MARGIN_MM,
                    y: MARGIN_MM,
                    width,
                    height,
                },
            });
        }
    }
    Ok(Plan {
        source_id: source_id.into(),
        source_revision: source_revision.into(),
        source_mm: RectMm {
            x: 0.0,
            y: 0.0,
            width: A2_WIDTH_MM,
            height: A2_HEIGHT_MM,
        },
        page_width_mm,
        page_height_mm,
        margin_mm: MARGIN_MM,
        overlap_mm: OVERLAP_MM,
        rows,
        columns,
        tiles,
    })
}
