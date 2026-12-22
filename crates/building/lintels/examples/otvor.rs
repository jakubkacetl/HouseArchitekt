use lintels::lintel_span;
use primitives::Mm;

fn main() {
    let mm = |x| Mm::new(x).expect("konečná hodnota ukázky");
    for width in [1000.0, 1100.0] {
        let span = lintel_span(mm(3000.0), mm(width), mm(150.0), mm(150.0))
            .expect("platné rozměry otvoru");
        println!(
            "Otvor {width} mm, překlad {} mm, od {} do {} mm",
            span.length().value(),
            span.start().value(),
            span.end().value()
        );
    }
}
