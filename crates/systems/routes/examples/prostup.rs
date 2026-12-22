use primitives::Mm;
use routes::{floor_link, path_length, Point3};

fn point(x: f64, y: f64, z: f64) -> Point3 {
    let mm = |v| Mm::new(v).expect("konečná souřadnice");
    Point3 {
        x: mm(x),
        y: mm(y),
        z: mm(z),
    }
}

fn main() {
    // Osy kabelu jsou na obou podlažích 300 mm nad podlahou.
    let basement = [point(0., 1000., -2300.), point(2000., 1000., -2300.)];
    for x in [3300., 3500.] {
        let ground = [
            point(2300., 1000., 300.),
            point(x, 1000., 300.),
            point(x, 2000., 300.),
            point(6000., 2000., 300.),
        ];
        let link = floor_link(basement[1], ground[0]);
        let length = |path: &[Point3]| path_length(path).expect("konečná délka").value();
        let total = length(&basement) + length(&link) + length(&ground);
        println!(
            "X = {x} mm, napojení {} mm, celkem {total} mm",
            length(&link)
        );
    }
}
