use serialization::v1::{
    decode::{DecodeError, WorkingProject},
    mapping::Snapshot,
};
use std::collections::{HashSet, VecDeque};

const ENTRY_LIMIT: usize = 100;
const BYTE_LIMIT: usize = 32 * 1024 * 1024;

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct HistoryUsage {
    pub entries: usize,
    /// Bajty UTF-8 uloženého JSON a jedné kopie každého různého obrázku v zásobníku.
    pub bytes: usize,
}

#[derive(Default)]
pub(crate) struct History {
    pub(crate) undo: Stack,
    pub(crate) redo: Stack,
}

impl History {
    pub(crate) fn capture(&self, project: &WorkingProject) -> Result<Snapshot, DecodeError> {
        let images = self
            .undo
            .entries
            .iter()
            .chain(&self.redo.entries)
            .flat_map(Snapshot::images);
        Ok(Snapshot::capture(project, images)?)
    }
}

#[derive(Default)]
pub(crate) struct Stack {
    entries: VecDeque<Snapshot>,
}

impl Stack {
    pub(crate) fn latest(&self) -> Result<Option<WorkingProject>, DecodeError> {
        self.entries.back().map(Snapshot::restore).transpose()
    }

    pub(crate) fn remove_latest(&mut self) {
        self.entries.pop_back();
    }

    pub(crate) fn push(&mut self, snapshot: Snapshot) {
        self.entries.push_back(snapshot);
        while self.entries.len() > 1
            && (self.entries.len() > ENTRY_LIMIT || self.usage().bytes > BYTE_LIMIT)
        {
            self.entries.pop_front();
        }
    }

    pub(crate) fn usage(&self) -> HistoryUsage {
        let mut images = HashSet::new();
        let mut bytes = 0;
        for snapshot in &self.entries {
            bytes += snapshot.text_bytes();
            for image in snapshot.images() {
                if images.insert(std::sync::Arc::as_ptr(image)) {
                    bytes += image.len();
                }
            }
        }
        HistoryUsage {
            entries: self.entries.len(),
            bytes,
        }
    }
}
