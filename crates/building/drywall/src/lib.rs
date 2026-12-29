//! Rastr příček a podhledů nad jediným projektem v1. Jednotkou geometrie jsou mm.
pub mod ceilings;
pub mod materials;
pub mod partitions;

/// Doplněk uzavřeného úseku po odečtení mezer. Stejná operace slouží stojinám i profilům.
pub(crate) fn exposed_intervals(start: f64, end: f64, gaps: &[(f64, f64)]) -> Vec<(f64, f64)> {
    let mut gaps: Vec<_> = gaps
        .iter()
        .map(|&(lo, hi)| (lo.max(start), hi.min(end)))
        .filter(|(lo, hi)| hi - lo > 1e-7)
        .collect();
    gaps.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut result = Vec::new();
    let mut cursor = start;
    for (lo, hi) in gaps {
        if lo > cursor + 1e-7 {
            result.push((cursor, lo));
        }
        cursor = cursor.max(hi);
    }
    if end > cursor + 1e-7 {
        result.push((cursor, end));
    }
    result
}
