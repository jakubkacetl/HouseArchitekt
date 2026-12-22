use primitives::Mm;

/// Odvozená poloha podél osy zdi. Stejné údaje čtou půdorys, model i výkaz.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct LintelSpan {
    start: Mm,
    length: Mm,
    end: Mm,
}

impl LintelSpan {
    pub fn start(self) -> Mm {
        self.start
    }
    pub fn length(self) -> Mm {
        self.length
    }
    pub fn end(self) -> Mm {
        self.end
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SpanError {
    NonPositiveOpening,
    NegativeBearing,
    OutOfRange,
}

/// Poloha pro překlad navázaný na otvor. Uložení na obou koncích může být různé.
/// Přesah přes konec zdi zde nezkracujeme, aby ho kontrola kolizí mohla označit.
pub fn lintel_span(
    center: Mm,
    opening_width: Mm,
    bearing_start: Mm,
    bearing_end: Mm,
) -> Result<LintelSpan, SpanError> {
    if opening_width.value() <= 0.0 {
        return Err(SpanError::NonPositiveOpening);
    }
    if bearing_start.value() < 0.0 || bearing_end.value() < 0.0 {
        return Err(SpanError::NegativeBearing);
    }
    let start = center.value() - opening_width.value() / 2.0 - bearing_start.value();
    let length = opening_width.value() + bearing_start.value() + bearing_end.value();
    Ok(LintelSpan {
        start: Mm::new(start).ok_or(SpanError::OutOfRange)?,
        length: Mm::new(length).ok_or(SpanError::OutOfRange)?,
        end: Mm::new(start + length).ok_or(SpanError::OutOfRange)?,
    })
}
