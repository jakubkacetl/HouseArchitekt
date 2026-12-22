use primitives::Mm;

/// Souřadnice včetně absolutní výšky vůči nule projektu.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Point3 {
    pub x: Mm,
    pub y: Mm,
    pub z: Mm,
}

/// Spojení dvou již přiřazených konců tras. Stoupačka je nad dolním bodem.
/// Kontrolu odkazu, druhu sítě a podlaží provede volající před sestavením cesty.
pub fn floor_link(lower: Point3, upper: Point3) -> [Point3; 3] {
    [
        lower,
        Point3 {
            z: upper.z,
            ..lower
        },
        upper,
    ]
}

/// Jedna délka pro výkaz i model. Prázdná cesta a jediný bod mají délku nula.
/// None signalizuje číselné přetečení.
pub fn path_length(points: &[Point3]) -> Option<Mm> {
    let mut total = 0.0;
    for segment in points.windows(2) {
        let (a, b) = (segment[0], segment[1]);
        let dx = b.x.value() - a.x.value();
        let dy = b.y.value() - a.y.value();
        let dz = b.z.value() - a.z.value();
        total += dx.hypot(dy).hypot(dz);
    }
    Mm::new(total)
}
