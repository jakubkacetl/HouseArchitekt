//! Zdrojově odvozený prostup E1 v původním v1 projektu; příklad nic netestuje.
use routes::links::resolve;
use serialization::v1::{decode, schema::Field};

fn report(project: &serialization::v1::schema::Project, label: &str) {
    let network = resolve(project);
    let route = network.routes.iter().find(|route| route.id == "cable-b");
    let link = network
        .links
        .iter()
        .find(|link| link.source_id == "cable-b" && link.source_end == "end");
    println!(
        "{label}: místní={:?} mm, prostup={:?} mm, E1={:?} mm, vazba={:?}",
        route.and_then(|route| route.local_length_mm),
        link.and_then(|link| link.length_mm),
        route.and_then(|route| route.connected_length_mm),
        link.map(|link| link.status)
    );
}

fn main() {
    let source = include_str!("../../../../docs/rust/reference/dum-v1.json");
    let mut project = decode::from_json(source)
        .expect("referenční v1")
        .source()
        .clone();
    report(&project, "původní");
    if let Some(ground) = project.floors.iter_mut().find(|floor| floor.id == "ground") {
        if let Field::Value(items) = &mut ground.installations {
            if let Some(route) = items.iter_mut().find(|item| item.id == "cable-g") {
                if let Field::Value(points) = &mut route.points {
                    for point in points.iter_mut().skip(1).take(2) {
                        point.x += 0.2;
                    }
                }
            }
        }
    }
    report(&project, "vnitřní úsek +200 mm");
}
