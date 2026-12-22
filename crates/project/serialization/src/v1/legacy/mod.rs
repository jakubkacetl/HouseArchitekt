use super::schema::{Field, Project};

const LINTEL_POSITION_TOLERANCE: f64 = 0.00001;

pub(super) fn normalize(source: &mut Project) {
    if let Some(first) = source.floors.first() {
        let found = matches!(&source.active, Field::Value(id) if source.floors.iter().any(|floor| floor.id == *id));
        if !found {
            source.active = Field::Value(first.id.clone());
        }
    }

    for floor in &mut source.floors {
        for wall in &mut floor.walls {
            let wall_height = match wall.height {
                Field::Value(height) => height,
                Field::Missing | Field::Null => floor.height,
            };
            for opening in &mut wall.openings {
                let Field::Value(lintels) = &mut opening.lintels else {
                    continue;
                };
                let opening_top = opening.sill + opening.height;
                for lintel in lintels {
                    let Field::Value(position) = &lintel.position else {
                        continue;
                    };
                    lintel.bearing_start = Field::Value(bearing(
                        opening.offset - opening.width / 2.0 - position.start,
                    ));
                    lintel.bearing_end = Field::Value(bearing(
                        position.start + position.length - opening.offset - opening.width / 2.0,
                    ));
                    if opening_top + lintel.height > wall_height + LINTEL_POSITION_TOLERANCE {
                        lintel.bottom_offset = Field::Value(position.bottom - opening_top);
                    }
                    // U staršího objektu s rozšířením zůstávají jeho klíče u původního vlastníka.
                    if position.extra.is_empty() {
                        lintel.position = Field::Missing;
                    }
                }
            }
        }
    }
}

fn bearing(value: f64) -> f64 {
    (value.clamp(0.0, 10.0) * 1e9).round() / 1e9
}
