use super::{
    schema::{Field, Project},
    validate::{
        distance, linked_lintel_span, lintel_bottom_fits, lintel_span_fits,
        valid_lintel_bottom_offset, LINTEL_POSITION_TOLERANCE,
    },
};

const BEARING_SCALE: f64 = 1e9;

pub(super) fn normalize(source: &mut Project) {
    if let Some(first) = source.floors.first() {
        let found = matches!(&source.active, Field::Value(id) if source.floors.iter().any(|floor| floor.id == *id));
        if !found {
            source.active = Field::Value(first.id.clone());
        }
    }

    for floor in &mut source.floors {
        for wall in &mut floor.walls {
            let wall_length = distance(&wall.a, &wall.b);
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
                    let mut start = bearing(opening.offset - opening.width / 2.0 - position.start);
                    let mut end = bearing(
                        position.start + position.length - opening.offset - opening.width / 2.0,
                    );
                    let span =
                        |start, end| linked_lintel_span(opening.offset, opening.width, start, end);
                    // Zaokrouhlení na hranici tolerance může posunout konec mimo zeď.
                    if span(start, end).0 < -LINTEL_POSITION_TOLERANCE {
                        start = bearing(start - 1.0 / BEARING_SCALE);
                    }
                    if span(start, end).1 > wall_length + LINTEL_POSITION_TOLERANCE {
                        end = bearing(end - 1.0 / BEARING_SCALE);
                    }
                    lintel.bearing_start = Field::Value(start);
                    lintel.bearing_end = Field::Value(end);
                    let mut bottom_offset = match lintel.bottom_offset {
                        Field::Value(offset) => offset,
                        _ => 0.0,
                    };
                    if opening_top + lintel.height > wall_height + LINTEL_POSITION_TOLERANCE {
                        bottom_offset = position.bottom - opening_top;
                        if valid_lintel_bottom_offset(bottom_offset) {
                            lintel.bottom_offset = Field::Value(bottom_offset);
                        }
                    }
                    // Poloha zůstane u rozšíření a tam, kde uložení a výška nestačí k obnově platné geometrie.
                    if position.extra.is_empty()
                        && lintel_span_fits(span(start, end), wall_length)
                        && valid_lintel_bottom_offset(bottom_offset)
                        && lintel_bottom_fits(
                            opening_top + bottom_offset,
                            lintel.height,
                            wall_height,
                        )
                    {
                        lintel.position = Field::Missing;
                    }
                }
            }
        }
    }
}

fn bearing(value: f64) -> f64 {
    (value.clamp(0.0, 10.0) * BEARING_SCALE).round() / BEARING_SCALE
}
