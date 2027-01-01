use super::{
    decode::{self, DecodeError, WorkingProject},
    Project,
};
use crate::v1::schema::Field;
use std::{collections::HashSet, mem, sync::Arc};

/// Vratný zdroj v1 s rastrovými přílohami sdílenými mezi snímky.
pub struct Snapshot {
    json: Box<str>,
    images: Vec<Arc<str>>,
}

impl Snapshot {
    /// Stejný obrázek se vypůjčí z existujících snímků podle celého obsahu.
    pub fn capture<'a>(
        project: &WorkingProject,
        existing: impl IntoIterator<Item = &'a Arc<str>>,
    ) -> Result<Self, serde_json::Error> {
        let mut source = project.source().clone();
        let mut addresses = HashSet::new();
        let mut shared: HashSet<Arc<str>> = existing
            .into_iter()
            .filter(|image| addresses.insert(Arc::as_ptr(image)))
            .cloned()
            .collect();
        let mut images = Vec::new();
        visit_images(&mut source, |image| {
            let image = mem::take(image);
            let shared_image = shared.get(image.as_str()).cloned().unwrap_or_else(|| {
                let image: Arc<str> = Arc::from(image);
                shared.insert(Arc::clone(&image));
                image
            });
            images.push(shared_image);
        });
        let json = serde_json::to_string(&source)?;
        Ok(Self {
            json: json.into_boxed_str(),
            images,
        })
    }

    pub fn restore(&self) -> Result<WorkingProject, DecodeError> {
        let mut source = serde_json::from_str::<Project>(&self.json)?;
        let mut images = self.images.iter();
        // Snímek má vlastní seznam příloh ve stejném pořadí jako průchod zdrojem.
        visit_images(&mut source, |image| {
            image.push_str(images.next().expect("příloha zachyceného snímku"));
        });
        decode::from_source(source, false)
    }

    pub fn text_bytes(&self) -> usize {
        self.json.len()
    }

    pub fn images(&self) -> &[Arc<str>] {
        &self.images
    }
}

fn visit_images(source: &mut Project, mut visit: impl FnMut(&mut String)) {
    for floor in &mut source.floors {
        if let Field::Value(underlay) = &mut floor.underlay {
            visit(&mut underlay.image);
        }
        if let Field::Value(installations) = &mut floor.installations {
            for installation in installations {
                if let Field::Value(record) = &mut installation.record {
                    if let Field::Value(photo) = &mut record.photo {
                        visit(photo);
                    }
                }
            }
        }
    }
}
