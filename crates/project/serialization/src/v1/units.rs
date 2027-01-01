use primitives::Mm;

/// Převede konečnou délku z metrů na milimetry bez zaokrouhlení.
/// Pro určení jednotky konkrétního pole v1 použij mapu `fields`.
pub fn from_meters(value: f64) -> Option<Mm> {
    Mm::new(value * 1000.0)
}

/// Převede délku z milimetrů na metry bez zaokrouhlení.
pub fn to_meters(value: Mm) -> f64 {
    value.value() / 1000.0
}
