use lintels::{LintelPart, LintelPartSpan};
use primitives::Mm;

fn main() {
    let mm = |x| Mm::new(x).expect("konečná hodnota ukázky");
    // Přízemí referenčního domu T01, hodnoty geometrie v milimetrech.
    let opening_id = "door-1";
    let center = mm(3000.0);
    let parts = [
        LintelPart {
            id: "lintel-1",
            opening_id,
            transverse_offset: mm(-80.0),
            bearing_start: mm(150.0),
            bearing_end: mm(150.0),
        },
        LintelPart {
            id: "lintel-2",
            opening_id,
            transverse_offset: mm(80.0),
            bearing_start: mm(150.0),
            bearing_end: mm(150.0),
        },
    ];

    for width in [1000.0, 1100.0] {
        let opening_start = center.value() - width / 2.0;
        let opening_end = center.value() + width / 2.0;
        println!("Otvor {opening_id}, šířka {width} mm, od {opening_start} do {opening_end} mm");

        for part in parts {
            let LintelPartSpan { part, span } =
                part.span(center, mm(width)).expect("platná geometrie dílu");
            let start = span.start().value();
            let end = span.end().value();
            println!(
                "{} → {}, příčné odsazení {:+} mm, délka {} mm, od {start} do {end} mm, přesahy {} a {} mm",
                part.id,
                part.opening_id,
                part.transverse_offset.value(),
                span.length().value(),
                opening_start - start,
                end - opening_end,
            );
        }
    }
}
