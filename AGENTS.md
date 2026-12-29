# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Práce se zdrojovým kódem

- Každé pravidlo svěř jednomu doménovému modulu. Odběratelům předávej hotový výsledek přes úzké rozhraní. Při vazbě mezi oblastmi předej potřebná data přes volající vrstvu. Tím udržíš závislosti jednosměrné a zabráníš vzniku dalšího monolitu v editoru, webu nebo společných typech.
- Používej stejný název funkční oblasti v doméně, ovládání, zobrazení a uživatelském rozhraní. Název balíčku Cargo odpovídá jeho poslední složce. Změny názvů cest samy o sobě nemění datové klíče, názvy původních skriptů ani formát JSON. Při změně členění udržuj v souladu [mapu modulů](docs/rust/MODULY.md) a dotčené [bloky](docs/rust/BLOKY.md).
- Balíček čleň podle skutečné potřeby. `lib.rs` je vstup a veřejné rozhraní knihovny. Pro typy, příkazy, validaci a geometrii používej `model.rs`, `commands.rs`, `validation.rs` a `geometry.rs`, pokud vyžadují vlastní soubor. Samostatnou doménovou část pojmenuj podle odpovědnosti, třeba `circuits.rs`, `devices.rs` a `connections.rs` v `electrical`.
- Před společnou změnou ujasni rozsah, rozhraní, jeho odběratele a cesty pro zápis. Manifesty, zámek závislostí, společné `lib.rs` a propojení mění určený integrátor. Při práci více lidí nebo agentů přiděl nepřekrývající se cesty. Po spojení ověř chování v dotčených vrstvách. Tyto zásady platí i pro budoucí SolidCraft.

## Přepis do Rustu

- **29. 12. 2026: akceptační kontroly až po dokončení celého přepisu.** Během implementace postupuj podle režimu `final_only` v [START.md](docs/rust/START.md). Implementuj a integruj, ukládej checkpointy, eviduj všechny odložené scénáře a review. Nečekej na ruční kontrolu ani nespouštěj kontrolora; kompilace a nezbytné sestavení jsou součástí vývoje. Na konci ověř všechna původní kritéria včetně nezávislých kontrol a K1–K13 na kandidátu. Toto pravidlo má pro Rust přednost před dřívějším požadavkem na ověření po každé integraci. Neoznačuj neověřenou implementaci za přijatou.

- Na větvi [`feauture/HouseArchitekt-Rust`](https://github.com/jakubkacetl/HouseArchitekt/tree/feauture/HouseArchitekt-Rust) spusť migrační blok pouze na výslovné zadání. Postup a další krok určuje [návod](docs/rust/START.md) spolu se [stavem](docs/rust/stav.yaml). Jeden GPT-6.3 Astra s uvažováním `medium` řídí práci a přebírá výstup. GPT-6 Sol s uvažováním `medium` provádí úpravy, integraci a přidělené kontroly podle návodu. Karty a stav nic automaticky nespouštějí. Běžná oprava postupuje podle dotčených zdrojů a nevyžaduje spuštění migračního bloku.
- Rust patří do [crates/](crates/README.md), vlastní sdílené ikony, symboly a textury do [assets/](assets/README.md), zdroje vzhledu a ovládacích prvků do [web/ui/](web/ui/README.md) a nástroje vývoje do [tools/](tools/README.md). Při migraci generuj výstup pouze do `dist/rust/`. Zachovej původní web včetně jeho JavaScriptu a PDF.js jako srovnávací základ.
