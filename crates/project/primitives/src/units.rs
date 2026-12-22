/// Konečná hodnota v milimetrech. Souřadnice a výškové kóty mohou být záporné.
/// Přípustný rozsah konkrétního rozměru určuje příslušný nástroj.
#[derive(Clone, Copy, Debug, Default, PartialEq, PartialOrd)]
pub struct Mm(f64);

impl Mm {
    pub fn new(value: f64) -> Option<Self> {
        value.is_finite().then_some(Self(value))
    }

    pub const fn value(self) -> f64 {
        self.0
    }
}
