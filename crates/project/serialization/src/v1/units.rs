use primitives::Mm;

/// Jen pro pole v1 v metrech, například úroveň podlaží nebo rozteč trámů.
/// Rozteč topení je již v mm a čte se přímo přes Mm::new.
pub fn from_meters(value: f64) -> Option<Mm> {
    Mm::new(value * 1000.0)
}

pub fn to_meters(value: Mm) -> f64 {
    value.value() / 1000.0
}
