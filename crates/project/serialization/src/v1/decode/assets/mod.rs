//! Podklady a fotografie vypůjčené z pracovní kopie.

use super::{building::Point, optional, schema, DecodeError};
use schema::Field;

pub struct Assets<'project> {
    floors: &'project [schema::Floor],
    underlay_origins: &'project [Field<Point>],
}

impl<'project> Assets<'project> {
    pub(super) fn new(
        floors: &'project [schema::Floor],
        underlay_origins: &'project [Field<Point>],
    ) -> Self {
        Self {
            floors,
            underlay_origins,
        }
    }

    /// Číslo podlaží je jeho index ve zdrojovém seznamu. Neexistující index
    /// vrátí `None`, chybějící klíč podkladu vrátí `Some(Field::Missing)`.
    pub fn underlay(&self, floor: usize) -> Option<Field<Underlay<'project>>> {
        Some(match &self.floors.get(floor)?.underlay {
            Field::Missing => Field::Missing,
            Field::Null => Field::Null,
            Field::Value(source) => {
                let Field::Value(origin) = self.underlay_origins.get(floor)? else {
                    return None;
                };
                Field::Value(Underlay {
                    image: &source.image,
                    origin: *origin,
                    ratio_m_per_pixel: source.ratio,
                    opacity: source.opacity,
                    locked: source.locked,
                    visible: source.visible,
                })
            }
        })
    }

    /// Indexy odpovídají pořadí zdroje a projekce sítí. Řetězec fotografie
    /// je vypůjčený a zachovává i prázdnou hodnotu.
    pub fn route_photo(&self, floor: usize, installation: usize) -> Option<Field<&'project str>> {
        let Field::Value(installations) = &self.floors.get(floor)?.installations else {
            return None;
        };
        Some(match &installations.get(installation)?.record {
            Field::Missing => Field::Missing,
            Field::Null => Field::Null,
            Field::Value(record) => match &record.photo {
                Field::Missing => Field::Missing,
                Field::Null => Field::Null,
                Field::Value(photo) => Field::Value(photo.as_str()),
            },
        })
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Underlay<'project> {
    pub image: &'project str,
    pub origin: Point,
    pub ratio_m_per_pixel: f64,
    pub opacity: f64,
    pub locked: bool,
    pub visible: bool,
}

pub(super) fn underlay_origin(source: &schema::Floor) -> Result<Field<Point>, DecodeError> {
    optional(&source.underlay, |underlay| {
        Point::from_source(&underlay.origin)
    })
}
