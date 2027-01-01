use super::{
    assets,
    building::{
        Beam, CeilingGrid, Chimney, Dimension, Fence, Layer, Outdoor, Point, RoomLabel, Stair, Wall,
    },
    length, list, networks, optional, optional_list, schema, DecodeError, Owner, Warning,
};
use primitives::Mm;
use schema::{Field, Id};

/// Vstupní schéma v jednotkách JSON a odvozené rozměry v milimetrech.
#[derive(Clone, Debug, PartialEq)]
pub struct WorkingProject {
    source: schema::Project,
    building: Building,
    networks: Vec<networks::Floor>,
    underlay_origins: Vec<Field<Point>>,
    warnings: Vec<Warning>,
}

impl WorkingProject {
    pub(super) fn from_source(
        source: schema::Project,
        warnings: Vec<Warning>,
    ) -> Result<Self, DecodeError> {
        let building = Building {
            foundation: optional(&source.foundation, Foundation::from_source)?,
            floors: list(&source.floors, Floor::from_source)?,
        };
        let networks = list(&source.floors, networks::Floor::from_source)?;
        let underlay_origins = list(&source.floors, assets::underlay_origin)?;
        Ok(Self {
            source,
            building,
            networks,
            underlay_origins,
            warnings,
        })
    }

    /// Úplný zdroj v1 s přílohami, instalacemi a neznámými poli u vlastníků.
    pub fn source(&self) -> &schema::Project {
        &self.source
    }

    /// Stavební rozměry v mm. Prvky sdílejí ID a pořadí se stejnými seznamy ve zdroji.
    pub fn building(&self) -> &Building {
        &self.building
    }

    /// Instalace v pořadí podle podlaží a seznamů ve zdroji.
    pub fn networks(&self) -> &[networks::Floor] {
        &self.networks
    }

    /// Podklady a fotografie vypůjčené ze zdroje, s počátkem podkladu v mm.
    pub fn assets(&self) -> assets::Assets<'_> {
        assets::Assets::new(&self.source.floors, &self.underlay_origins)
    }

    pub fn warnings(&self) -> &[Warning] {
        &self.warnings
    }

    pub fn reports_incomplete(&self) -> bool {
        self.warnings
            .iter()
            .any(|warning| matches!(warning, Warning::UnresolvedRouteLink { .. }))
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Building {
    pub foundation: Field<Foundation>,
    pub floors: Vec<Floor>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Foundation {
    pub bottom: Mm,
    pub top: Mm,
}

impl Foundation {
    fn from_source(source: &schema::Foundation) -> Result<Self, DecodeError> {
        Ok(Self {
            bottom: length(Owner::Foundation, "bottom", source.bottom)?,
            top: length(Owner::Foundation, "top", source.top)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Floor {
    pub id: Id,
    pub z: Mm,
    pub height: Mm,
    pub walls: Vec<Wall>,
    pub dimensions: Vec<Dimension>,
    pub ceiling: Field<Vec<Layer>>,
    pub floor_base: Field<Vec<Layer>>,
    pub stairs: Field<Vec<Stair>>,
    pub room_labels: Field<Vec<RoomLabel>>,
    pub beams: Field<Vec<Beam>>,
    pub ceiling_grids: Field<Vec<CeilingGrid>>,
    pub chimneys: Field<Vec<Chimney>>,
    pub fences: Field<Vec<Fence>>,
    pub outdoor: Field<Vec<Outdoor>>,
}

impl Floor {
    fn from_source(source: &schema::Floor) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            z: length(Owner::Floor, "z", source.z)?,
            height: length(Owner::Floor, "height", source.height)?,
            walls: list(&source.walls, Wall::from_source)?,
            dimensions: list(&source.dimensions, Dimension::from_source)?,
            ceiling: optional_list(&source.ceiling, |layer| {
                Layer::from_source(layer, Owner::CeilingLayer)
            })?,
            floor_base: optional_list(&source.floor_base, |layer| {
                Layer::from_source(layer, Owner::FloorBaseLayer)
            })?,
            stairs: optional_list(&source.stairs, Stair::from_source)?,
            room_labels: optional_list(&source.room_labels, RoomLabel::from_source)?,
            beams: optional_list(&source.beams, Beam::from_source)?,
            ceiling_grids: optional_list(&source.ceiling_grids, CeilingGrid::from_source)?,
            chimneys: optional_list(&source.chimneys, Chimney::from_source)?,
            fences: optional_list(&source.fences, Fence::from_source)?,
            outdoor: optional_list(&source.outdoor, Outdoor::from_source)?,
        })
    }
}
