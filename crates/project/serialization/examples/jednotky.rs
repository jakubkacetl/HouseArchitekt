use serialization::v1::fields::{unit, Owner, Unit, LENGTH_TOLERANCE_MM};

fn show_length(label: &str, owner: Owner, field: &str, stored: f64, expected_mm: f64) -> f64 {
    let source = unit(owner, field).expect("známé pole v1");
    let mm = source.read_length(stored).expect("konečná délka");
    let written = source.write_length(mm).expect("délková jednotka v1");
    let reread = source.read_length(written).expect("zpětně načtená délka");

    assert!((mm.value() - expected_mm).abs() <= LENGTH_TOLERANCE_MM);
    assert!((reread.value() - mm.value()).abs() <= LENGTH_TOLERANCE_MM);
    let source_unit = match source {
        Unit::Meters => "m",
        Unit::Millimeters => "mm",
        _ => unreachable!("převod připouští pouze délkové jednotky"),
    };
    println!(
        "{label}: {stored} {source_unit} → {} mm → {written} {source_unit}",
        mm.value()
    );
    written
}

fn main() {
    // Vstupy z referenčního domu K1. Rozteč trámů doplňuje samostatný případ T05.
    for (label, level, mm) in [
        ("Sklep", -2.6, -2600.0),
        ("Přízemí", 0.0, 0.0),
        ("1. patro", 3.0, 3000.0),
    ] {
        show_length(label, Owner::Floor, "z", level, mm);
    }
    show_length("Výška podlaží", Owner::Floor, "height", 2.8, 2800.0);
    show_length("Tloušťka zdi", Owner::Wall, "thickness", 0.45, 450.0);
    show_length("Souřadnice konce zdi", Owner::PlanPoint, "x", 6.0, 6000.0);
    show_length("Strop nad sklepem", Owner::CeilingLayer, "mm", 160.0, 160.0);
    show_length("Vrstva podlahy", Owner::CeilingLayer, "mm", 40.0, 40.0);
    assert_eq!(
        show_length("Střed okna", Owner::Opening, "offset", 3.00025, 3000.25),
        3.00025
    );
    show_length("Osová rozteč trámů", Owner::Beam, "spacing", 0.8, 800.0);
    show_length("Rozteč smyčky", Owner::HeatingArea, "spacing", 150.0, 150.0);
    show_length("Limit smyčky", Owner::HeatingArea, "limit", 80.0, 80000.0);
    show_length(
        "Průměr potrubí smyčky",
        Owner::HeatingArea,
        "size",
        16.0,
        16.0,
    );

    for (owner, field, expected, stored) in [
        (Owner::DrainRoute, "slope", Unit::Percent, 2.0),
        (Owner::Beam, "angle", Unit::Degrees, 45.0),
        (Owner::Underlay, "ratio", Unit::MetersPerPixel, 0.025),
    ] {
        let detected = unit(owner, field).expect("známé pole v1");
        assert_eq!(detected, expected);
        assert!(detected.read_length(stored).is_none());
        println!("{field}: {stored} ({detected:?})");
    }
    assert_eq!(unit(Owner::Wall, "spacing"), None);
    assert_eq!(unit(Owner::Beam, "customWidth"), None);
}
