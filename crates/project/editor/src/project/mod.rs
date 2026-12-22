use crate::{
    history::{History, HistoryUsage},
    revision::{Gesture, Revision},
};
use serialization::v1::{
    decode::{DecodeError, WorkingProject},
    mapping::{self, EditError},
    schema::Project,
};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Commit {
    Applied,
    Unchanged,
    Stale,
}

pub struct Editor {
    project: WorkingProject,
    revision: Revision,
    preview: Option<Preview>,
    history: History,
}

struct Preview {
    gesture: Gesture,
    candidate: Option<WorkingProject>,
}

impl Editor {
    pub fn new(project: WorkingProject) -> Self {
        Self {
            project,
            revision: Revision::new(),
            preview: None,
            history: History::default(),
        }
    }

    pub fn project(&self) -> &WorkingProject {
        &self.project
    }

    pub fn revision(&self) -> &Revision {
        &self.revision
    }

    pub fn switch_project(&mut self, project: WorkingProject) {
        *self = Self::new(project);
    }

    /// Zahájí gesto nad aktuální revizí a zneplatní starší gesto.
    pub fn begin_preview(&mut self, revision: &Revision) -> Option<Gesture> {
        if self.revision != *revision {
            return None;
        }
        let gesture = Gesture::new();
        self.preview = Some(Preview {
            gesture: gesture.clone(),
            candidate: None,
        });
        Some(gesture)
    }

    pub fn preview(&self, gesture: &Gesture) -> Option<&WorkingProject> {
        let preview = self
            .preview
            .as_ref()
            .filter(|preview| preview.gesture == *gesture)?;
        preview.candidate.as_ref()
    }

    /// Každá aktualizace vychází z potvrzeného projektu. Odmítnutá změna zahodí předchozí návrh.
    pub fn update_preview<E>(
        &mut self,
        gesture: &Gesture,
        change: impl FnOnce(&mut Project) -> Result<(), E>,
    ) -> Result<bool, EditError<E>> {
        let Some(preview) = self
            .preview
            .as_mut()
            .filter(|preview| preview.gesture == *gesture)
        else {
            return Ok(false);
        };
        preview.candidate = None;
        preview.candidate = mapping::edit(&self.project, change)?;
        Ok(true)
    }

    pub fn cancel_preview(&mut self, gesture: &Gesture) -> bool {
        if self
            .preview
            .as_ref()
            .is_some_and(|preview| preview.gesture == *gesture)
        {
            self.preview = None;
            return true;
        }
        false
    }

    pub fn commit_preview(&mut self, gesture: &Gesture) -> Result<Commit, DecodeError> {
        let Some(preview) = self
            .preview
            .as_mut()
            .filter(|preview| preview.gesture == *gesture)
        else {
            return Ok(Commit::Stale);
        };
        if preview.candidate.is_none() {
            self.preview = None;
            return Ok(Commit::Unchanged);
        }

        let snapshot = self.history.capture(&self.project)?;
        let candidate = preview.candidate.take().expect("ověřený návrh");
        self.history.undo.push(snapshot);
        self.history.redo = Default::default();
        self.activate(candidate);
        Ok(Commit::Applied)
    }

    pub fn undo(&mut self) -> Result<bool, DecodeError> {
        self.move_history(false)
    }

    pub fn redo(&mut self) -> Result<bool, DecodeError> {
        self.move_history(true)
    }

    pub fn undo_usage(&self) -> HistoryUsage {
        self.history.undo.usage()
    }

    pub fn redo_usage(&self) -> HistoryUsage {
        self.history.redo.usage()
    }

    fn move_history(&mut self, redo: bool) -> Result<bool, DecodeError> {
        self.preview = None;
        let from = if redo {
            &self.history.redo
        } else {
            &self.history.undo
        };
        let Some(target) = from.latest()? else {
            return Ok(false);
        };
        let snapshot = self.history.capture(&self.project)?;
        let (from, to) = if redo {
            (&mut self.history.redo, &mut self.history.undo)
        } else {
            (&mut self.history.undo, &mut self.history.redo)
        };
        from.remove_latest();
        to.push(snapshot);
        self.activate(target);
        Ok(true)
    }

    fn activate(&mut self, project: WorkingProject) {
        self.project = project;
        self.revision = Revision::new();
        self.preview = None;
    }
}
