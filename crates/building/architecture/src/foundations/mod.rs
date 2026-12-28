//! Čisté odvození a základní uspořádání výšek základů.

use primitives::Mm;
use serialization::v1::decode::Foundation;

pub fn ordered(bottom: Mm, top: Mm) -> bool {
    top.value() > bottom.value()
}

pub fn thickness(foundation: &Foundation) -> Option<Mm> {
    ordered(foundation.bottom, foundation.top)
        .then(|| Mm::new(foundation.top.value() - foundation.bottom.value()))
        .flatten()
}
