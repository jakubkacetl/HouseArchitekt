use std::sync::Arc;

/// Neprůhledná identita stavu v jedné relaci editoru.
#[derive(Clone, Debug)]
pub struct Revision(Arc<()>);

impl Revision {
    pub(crate) fn new() -> Self {
        Self(Arc::new(()))
    }
}

impl PartialEq for Revision {
    fn eq(&self, other: &Self) -> bool {
        Arc::ptr_eq(&self.0, &other.0)
    }
}

impl Eq for Revision {}

/// Identita jednoho náhledu. Zůstává jedinečná při rušení či nahrazení náhledu.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Gesture(Revision);

impl Gesture {
    pub(crate) fn new() -> Self {
        Self(Revision::new())
    }
}
