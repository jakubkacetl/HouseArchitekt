# reports

Odvozená kontrola tras všech profesí, výkaz množství a CSV z jediné v1 varianty. `networks::inspect` čte explicitní vazby T23, místní a úplné délky; volné konce, možné stoupačky a prostorové překryvy tras i zařízení vrací jako nálezy oddělené od chyb neúplného výkazu. Shoda XY mezi podlažími sama nevytváří spoj ani délku. Chybějící cíl se liší od existujícího cíle skrytého fází (`targetOutsidePhase`).

`quantities::summarize` sdružuje podle profese, materiálu/typu, velikosti a jednotky, nikoli podle uživatelského názvu. Místní délky sečte jednou a každou platnou explicitní vazbu jednou; podlahové smyčky přebírá z `heating`. Číslování používá `views::routes::route_codes`, fáze `architecture::rooms::Phase`. Neúplnost je výslovná a místní součet nepředstírá úplnou délku.

`csv::serialize(&Summary)` vrací UTF-8 s BOM, středníkem, CRLF a desetinnou čárkou. Stav a důvody předcházejí přesně stejným řádkům soupisu; text je escapován i proti vzorcům. `VariantProject::material_report` vydá `summary` a `csv` v jednom čtení potvrzené revize. Stažení zajišťuje `browser`, zobrazení `web/ui/reports/`.

Karta: [T29](../../../docs/rust/bloky/T29.yaml).
