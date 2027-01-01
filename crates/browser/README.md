# browser

Spuštění WASM, události a nástroje prohlížeče, vykreslení a úložiště.
Validaci stavebních a profesních změn zajišťují jejich balíčky. Vzhled formulářů patří do `web/ui/`. Při selhání WASM nabídne pilot původní editor a ponechá jeho úložiště beze změny.

První karta je [T04](../../docs/rust/bloky/T04.yaml).

Správce zkušebních variant [T10a](../../docs/rust/bloky/T10a.yaml) pracuje s projektem v1 přes knihovnu `serialization`. Adaptér `src/storage/indexed_db/variants.js` ukládá revize ve vlastní databázi `HouseArchitektRust`. Dočasný výpočet překladů funguje samostatně.
