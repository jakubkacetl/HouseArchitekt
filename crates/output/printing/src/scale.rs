use primitives::Mm;
use std::num::NonZeroU32;

/// Délka na papíře v mm při měřítku 1 ku jmenovateli.
/// Vstupem je již spočtená délka. Zaokrouhlení patří až do popisku.
pub fn paper_length(model: Mm, denominator: NonZeroU32) -> Option<Mm> {
    if model.value() < 0.0 {
        return None;
    }
    Mm::new(model.value() / f64::from(denominator.get()))
}
