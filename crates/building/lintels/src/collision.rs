use primitives::Mm;

/// Poloha a šířka jednoho dílu v příčném řezu zdi.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TransversePart {
    /// Odsazení středu dílu od osy zdi.
    pub offset: Mm,
    pub width: Mm,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PartIndex {
    First,
    Second,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum CrossSectionError {
    InvalidInput,
    OutsideWall { part: PartIndex, excess: Mm },
    Overlap { amount: Mm },
}

/// Ověří, že oba díly leží uvnitř zdi a v příčném řezu se nepřekrývají.
/// Dotyk je přípustný. Má-li díl přesah přes líc, hlásí se před střetem.
/// Při více přesazích se vrací největší, při shodě přesah prvního dílu.
pub fn validate_cross_section(
    wall_thickness: Mm,
    first: TransversePart,
    second: TransversePart,
) -> Result<(), CrossSectionError> {
    let wall_face = wall_thickness.value() / 2.0;
    if wall_face <= 0.0 {
        return Err(CrossSectionError::InvalidInput);
    }

    let first = Edges::from_part(first)?;
    let second = Edges::from_part(second)?;
    let first_excess = first.wall_excess(wall_face);
    let second_excess = second.wall_excess(wall_face);

    if first_excess > 0.0 || second_excess > 0.0 {
        let (part, excess) = if first_excess >= second_excess {
            (PartIndex::First, first_excess)
        } else {
            (PartIndex::Second, second_excess)
        };
        let excess = Mm::new(excess).ok_or(CrossSectionError::InvalidInput)?;
        return Err(CrossSectionError::OutsideWall { part, excess });
    }

    let overlap = first.max.min(second.max) - first.min.max(second.min);
    if overlap > 0.0 {
        let amount = Mm::new(overlap).ok_or(CrossSectionError::InvalidInput)?;
        return Err(CrossSectionError::Overlap { amount });
    }

    Ok(())
}

struct Edges {
    min: f64,
    max: f64,
}

impl Edges {
    fn from_part(part: TransversePart) -> Result<Self, CrossSectionError> {
        let half_width = part.width.value() / 2.0;
        let min = part.offset.value() - half_width;
        let max = part.offset.value() + half_width;
        if !min.is_finite() || !max.is_finite() || min >= max {
            return Err(CrossSectionError::InvalidInput);
        }
        Ok(Self { min, max })
    }

    fn wall_excess(&self, wall_face: f64) -> f64 {
        (-wall_face - self.min).max(self.max - wall_face)
    }
}
