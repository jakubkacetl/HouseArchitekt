# Reports UI

`renderMaterialReport(host, result)` vykreslí pouze `summary` z jednoho výsledku `VariantProject.material_report(phase)`. Text vkládá přes `textContent`, zobrazí stav neúplnosti a jednotlivé důvody; množství nepřepočítává. Modul a CSS jsou načítány Rust webem. Ovládání v `crates/browser/src/downloads/csv/` čte aktivní potvrzenou variantu a předává tentýž výsledek zobrazení a stažení CSV.
