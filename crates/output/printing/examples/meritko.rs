use primitives::Mm;
use printing::paper_length;
use std::num::NonZeroU32;

fn main() {
    let length = Mm::new(6000.0).expect("konečná délka");
    let scale = NonZeroU32::new(50).expect("nenulové měřítko");
    let paper = paper_length(length, scale).expect("nezáporná délka");
    println!(
        "{} mm v měřítku 1 ku {scale} měří na papíře {} mm",
        length.value(),
        paper.value()
    );
}
