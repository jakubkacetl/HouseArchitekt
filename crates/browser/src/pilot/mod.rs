use lintels::{
    validate_cross_section, CrossSectionError, LintelPart, LintelSpan, PartIndex, TransversePart,
};
use primitives::Mm;
use wasm_bindgen::prelude::*;

// Rozměry v mm z ground-w1 a door-1 v docs/rust/reference/dum-v1.json.
const OPENING_ID: &str = "door-1";
const OPENING_CENTER_MM: f64 = 3_000.0;
const INITIAL_OPENING_WIDTH_MM: f64 = 1_000.0;
const WALL_THICKNESS_MM: f64 = 450.0;
const INITIAL_LINTEL_WIDTH_MM: f64 = 100.0;
const BEARING_MM: f64 = 150.0;

#[wasm_bindgen]
pub struct PilotSpans {
    pub first_start_mm: f64,
    pub first_length_mm: f64,
    pub first_end_mm: f64,
    pub second_start_mm: f64,
    pub second_length_mm: f64,
    pub second_end_mm: f64,
}

#[wasm_bindgen]
#[derive(Clone, Copy)]
pub enum PilotErrorKind {
    InvalidInput,
    FirstOutsideWall,
    SecondOutsideWall,
    Overlap,
}

#[wasm_bindgen]
pub struct PilotError {
    pub kind: PilotErrorKind,
    pub amount_mm: f64,
}

impl PilotError {
    fn invalid_input() -> Self {
        Self {
            kind: PilotErrorKind::InvalidInput,
            amount_mm: 0.0,
        }
    }
}

impl From<CrossSectionError> for PilotError {
    fn from(error: CrossSectionError) -> Self {
        let (kind, amount) = match error {
            CrossSectionError::InvalidInput => return Self::invalid_input(),
            CrossSectionError::OutsideWall { part, excess } => {
                let kind = match part {
                    PartIndex::First => PilotErrorKind::FirstOutsideWall,
                    PartIndex::Second => PilotErrorKind::SecondOutsideWall,
                };
                (kind, excess)
            }
            CrossSectionError::Overlap { amount } => (PilotErrorKind::Overlap, amount),
        };
        Self {
            kind,
            amount_mm: amount.value(),
        }
    }
}

#[wasm_bindgen]
pub fn initial_opening_width_mm() -> f64 {
    INITIAL_OPENING_WIDTH_MM
}

#[wasm_bindgen]
pub fn initial_second_width_mm() -> f64 {
    INITIAL_LINTEL_WIDTH_MM
}

#[wasm_bindgen]
pub fn calculate_lintels(
    opening_width_mm: f64,
    second_width_mm: f64,
) -> Result<PilotSpans, PilotError> {
    let opening_width = Mm::new(opening_width_mm).ok_or_else(PilotError::invalid_input)?;
    let second_width = Mm::new(second_width_mm).ok_or_else(PilotError::invalid_input)?;
    let first = reference_part("lintel-1", -80.0);
    let second = reference_part("lintel-2", 80.0);
    let center = reference_mm(OPENING_CENTER_MM);
    let first_span = part_span(first, center, opening_width)?;
    let second_span = part_span(second, center, opening_width)?;

    validate_cross_section(
        reference_mm(WALL_THICKNESS_MM),
        TransversePart {
            offset: first.transverse_offset,
            width: reference_mm(INITIAL_LINTEL_WIDTH_MM),
        },
        TransversePart {
            offset: second.transverse_offset,
            width: second_width,
        },
    )?;

    Ok(PilotSpans {
        first_start_mm: first_span.start().value(),
        first_length_mm: first_span.length().value(),
        first_end_mm: first_span.end().value(),
        second_start_mm: second_span.start().value(),
        second_length_mm: second_span.length().value(),
        second_end_mm: second_span.end().value(),
    })
}

fn part_span(
    part: LintelPart<'_>,
    center: Mm,
    opening_width: Mm,
) -> Result<LintelSpan, PilotError> {
    part.span(center, opening_width)
        .map(|result| result.span)
        .map_err(|_| PilotError::invalid_input())
}

fn reference_part(id: &'static str, offset_mm: f64) -> LintelPart<'static> {
    LintelPart {
        id,
        opening_id: OPENING_ID,
        transverse_offset: reference_mm(offset_mm),
        bearing_start: reference_mm(BEARING_MM),
        bearing_end: reference_mm(BEARING_MM),
    }
}

fn reference_mm(value: f64) -> Mm {
    Mm::new(value).expect("Referenční rozměr musí být konečné číslo.")
}
