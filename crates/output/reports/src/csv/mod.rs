//! CSV z téhož `quantities::Summary`, bez dalšího přepočtu délek.
//! UTF-8 BOM, středník, desetinná čárka a CRLF pro české tabulkové aplikace.

use crate::quantities::Summary;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum CsvError {
    NonFiniteQuantity,
}

/// Textové buňky jsou vždy v uvozovkách. Rizikový začátek je chráněn i po
/// úvodních mezerách, aby názvy z v1 nemohly spustit vzorec v tabulce.
fn text_cell(value: &str) -> String {
    let trimmed = value.trim_start_matches(char::is_whitespace);
    let unsafe_start =
        value.starts_with(['\t', '\r', '\n']) || trimmed.starts_with(['=', '+', '-', '@']);
    let safe = if unsafe_start {
        format!("'{value}")
    } else {
        value.to_owned()
    };
    format!("\"{}\"", safe.replace('"', "\"\""))
}

fn line(out: &mut String, cells: &[String]) {
    out.push_str(&cells.join(";"));
    out.push_str("\r\n");
}

/// Stav a důvody jsou před tabulkou materiálu. Při neúplnosti jsou hodnoty
/// materiálu známým dílčím součtem, nikdy implicitním celkem.
///
/// Po prázdném řádku následují přesně `Summary::rows` ve stejném pořadí a
/// se stejnými jednotkami; žádná druhá geometrie ani zaokrouhlení.
pub fn serialize(summary: &Summary) -> Result<Vec<u8>, CsvError> {
    let mut out = String::from("\u{feff}");
    line(
        &mut out,
        &[
            text_cell("Stav výkazu"),
            text_cell(if summary.complete {
                "ÚPLNÝ"
            } else {
                "NEÚPLNÝ"
            }),
        ],
    );
    if !summary.complete {
        line(
            &mut out,
            &[
                text_cell("Podlaží"),
                text_cell("Trasa"),
                text_cell("Cíl"),
                text_cell("Důvod neúplnosti"),
            ],
        );
        if summary.routes.issues.is_empty() {
            line(
                &mut out,
                &[
                    text_cell(""),
                    text_cell(""),
                    text_cell(""),
                    text_cell("neurčeno"),
                ],
            );
        } else {
            for issue in &summary.routes.issues {
                line(
                    &mut out,
                    &[
                        text_cell(&issue.floor_id),
                        text_cell(&issue.route_id),
                        text_cell(issue.target_id.as_deref().unwrap_or("")),
                        text_cell(&issue.reason),
                    ],
                );
            }
        }
    }
    out.push_str("\r\n");
    line(
        &mut out,
        &[
            text_cell("Síť"),
            text_cell("Položka"),
            text_cell("Jednotka"),
            text_cell("Množství"),
        ],
    );
    for row in &summary.rows {
        if !row.quantity.is_finite() {
            return Err(CsvError::NonFiniteQuantity);
        }
        line(
            &mut out,
            &[
                text_cell(&row.system),
                text_cell(&row.item),
                text_cell(row.unit),
                row.quantity.to_string().replace('.', ","),
            ],
        );
    }
    Ok(out.into_bytes())
}
