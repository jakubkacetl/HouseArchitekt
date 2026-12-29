use primitives::Mm;
use serialization::v1::schema::{Field, Installation};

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

/// Prostorová osa v1 trasy v absolutních mm. Výchozí výšky a spád odpovídají
/// `installationRoutePath` původního JS; délku dál počítá `path_length`.
pub fn route_path(route: &Installation, floor_z_m: f64) -> Option<Vec<Point3>> {
    let Field::Value(points) = &route.points else {
        return None;
    };
    let grade = if route.system == "drain" {
        match route.slope {
            Field::Value(slope) => slope / 100.0,
            _ => 0.0,
        }
    } else {
        0.0
    };
    let start = if route.system == "drain" {
        let invert = match route.invert {
            Field::Value(value) => value,
            _ => -0.15,
        };
        let diameter = match route.size {
            Field::Value(value) => value as f64,
            _ => 110.0,
        };
        invert + diameter / 2000.0 / (1.0 + grade * grade).sqrt()
    } else {
        match route.mount_height {
            Field::Value(value) => value,
            _ => 0.0,
        }
    };
    let heights = match &route.point_heights {
        Field::Value(values) => Some(values.as_slice()),
        _ => None,
    };
    let mut run = 0.0;
    let mut result = Vec::with_capacity(points.len());
    for (index, point) in points.iter().enumerate() {
        if index > 0 {
            let before = &points[index - 1];
            run += (point.x - before.x).hypot(point.y - before.y);
        }
        let z = heights
            .and_then(|values| values.get(index).copied().flatten())
            .unwrap_or(start - run * grade);
        result.push(Point3 {
            x: Mm::new(point.x * 1000.0)?,
            y: Mm::new(point.y * 1000.0)?,
            z: Mm::new((floor_z_m + z) * 1000.0)?,
        });
    }
    Some(result)
}
