use primitives::Mm;
use serialization::v1::{from_meters, to_meters};

fn main() {
    for meters in [-2.6, 0.8, 3.00025] {
        let mm = from_meters(meters).expect("konečná hodnota");
        println!("{meters} m, {} mm, zpět {} m", mm.value(), to_meters(mm));
    }
    let spacing = Mm::new(150.0).expect("platná rozteč");
    println!("Rozteč topení {} mm", spacing.value());
}
