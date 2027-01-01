//! Změny uložených trámů v1; odvozené úseky vlastní sousední modul.
use architecture::dimensions::faces::PlanPoint;
use serialization::v1::schema::{self, Field};

#[derive(Clone, Copy)]
pub enum Placement {
    Direct {
        a: PlanPoint,
        b: PlanPoint,
    },
    Room {
        anchor: PlanPoint,
        angle: f64,
        spacing_mm: f64,
    },
}
pub struct Change {
    pub placement: Placement,
    pub width_mm: f64,
    pub height_mm: f64,
    pub level_mm: f64,
    pub reference: String,
    pub phase: String,
}
impl Change {
    fn validate(&self) -> Result<(), String> {
        let point = |p: PlanPoint| {
            [p.0, p.1]
                .into_iter()
                .all(|v| v.is_finite() && (-1_000_000.0..=1_000_000.0).contains(&v))
        };
        if !self.width_mm.is_finite()
            || !(10.0..=5000.0).contains(&self.width_mm)
            || !self.height_mm.is_finite()
            || !(10.0..=5000.0).contains(&self.height_mm)
            || !self.level_mm.is_finite()
            || !(-10_000.0..=10_000.0).contains(&self.level_mm)
            || !matches!(self.reference.as_str(), "ceiling" | "upperFloor")
            || !matches!(self.phase.as_str(), "existing" | "removed" | "new")
        {
            return Err("Neplatné rozměry, poloha, výšková reference nebo fáze trámu.".into());
        }
        match self.placement {
            Placement::Direct { a, b } if point(a) && point(b) && a.to(b).len() >= 99.99 => Ok(()),
            Placement::Room {
                anchor,
                angle,
                spacing_mm,
            } if point(anchor)
                && angle.is_finite()
                && (0.0..=180.0).contains(&angle)
                && spacing_mm.is_finite()
                && (self.width_mm..=20_000.0).contains(&spacing_mm) =>
            {
                Ok(())
            }
            _ => Err("Trám potřebuje platnou osu nebo kotvu a rozteč v místnosti.".into()),
        }
    }
}
fn point(p: PlanPoint) -> schema::Point {
    schema::Point {
        x: p.0 / 1000.0,
        y: p.1 / 1000.0,
        extra: Default::default(),
    }
}
fn write_point(field: &mut Field<schema::Point>, p: PlanPoint) {
    match field {
        Field::Value(value) => {
            value.x = p.0 / 1000.0;
            value.y = p.1 / 1000.0;
        }
        _ => *field = Field::Value(point(p)),
    }
}
fn patch(beam: &mut schema::Beam, change: &Change) {
    beam.width = change.width_mm / 1000.0;
    beam.height = change.height_mm / 1000.0;
    beam.level = change.level_mm / 1000.0;
    beam.vertical_reference = Field::Value(change.reference.clone());
    beam.phase = Field::Value(change.phase.clone());
    match change.placement {
        Placement::Direct { a, b } => {
            write_point(&mut beam.a, a);
            write_point(&mut beam.b, b);
            beam.room_anchor = Field::Missing;
            beam.angle = Field::Missing;
            beam.spacing = Field::Missing;
        }
        Placement::Room {
            anchor,
            angle,
            spacing_mm,
        } => {
            write_point(&mut beam.room_anchor, anchor);
            beam.a = Field::Missing;
            beam.b = Field::Missing;
            beam.angle = Field::Value(angle);
            beam.spacing = Field::Value(spacing_mm / 1000.0);
        }
    }
}

pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    create: bool,
    change: Option<&Change>,
) -> Result<(), String> {
    if create && change.is_none() {
        return Err("Nový trám potřebuje rozměry.".into());
    }
    let floor_index = source
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let existing = match &source.floors[floor_index].beams {
        Field::Value(items) => items.iter().position(|item| item.id == id),
        _ => None,
    };
    if create
        && (id.is_empty()
            || source.floors.iter().any(|floor| match &floor.beams {
                Field::Value(items) => items.iter().any(|item| item.id == id),
                _ => false,
            }))
    {
        return Err("ID trámu není jedinečné.".into());
    }
    if !create && existing.is_none() {
        return Err("Trám už neexistuje.".into());
    }
    if let Some(change) = change {
        change.validate()?;
        let items = match &mut source.floors[floor_index].beams {
            Field::Value(items) => items,
            field => {
                *field = Field::Value(Vec::new());
                let Field::Value(items) = field else {
                    unreachable!()
                };
                items
            }
        };
        if let Some(index) = existing {
            patch(&mut items[index], change);
        } else {
            let mut beam = schema::Beam {
                id: id.into(),
                width: change.width_mm / 1000.0,
                height: change.height_mm / 1000.0,
                level: change.level_mm / 1000.0,
                a: Field::Missing,
                b: Field::Missing,
                room_anchor: Field::Missing,
                angle: Field::Missing,
                spacing: Field::Missing,
                vertical_reference: Field::Missing,
                phase: Field::Missing,
                extra: Default::default(),
            };
            patch(&mut beam, change);
            items.push(beam);
        }
    } else {
        let Field::Value(items) = &mut source.floors[floor_index].beams else {
            unreachable!()
        };
        items.remove(existing.expect("ověřený trám"));
    }
    Ok(())
}
