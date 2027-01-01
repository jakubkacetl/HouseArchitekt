# T03a · Sestavení knihoven Rust

[Karta T03a](../bloky/T03a.yaml) · [Postup sestavení](../START.md#co-ověřit-v-t03a) · [Referenční měření T01](T01.md)

## Základ a nástroje

Na větvi `feauture/HouseArchitekt-Rust` se vycházelo z revize `3c03d8226235e0323b802b99207b7cf6423776c0`. Zdroje, příklady a konfigurace pocházejí z [archivní revize 4e151ea](https://github.com/jakubkacetl/HouseArchitekt/tree/4e151ea207fa3794ae68211b813299d2eaed397c). Workspace obsahuje pět lokálních knihoven verze `0.1.0`. `lintels`, `printing`, `routes` a `serialization` používají společné `primitives::Mm`. Převody projektu v1 jsou dostupné přes `serialization::v1`.

| Nástroj nebo cíl | Verze |
| --- | --- |
| Rust | `rustc 1.85.1 (4eb161250 2025-03-15)` |
| Cargo | `cargo 1.85.1 (d73d2caf9 2024-12-31)` |
| rustfmt | `rustfmt 1.8.0-stable (4eb161250e 2025-03-15)` |
| rustup | `rustup 1.29.4 (373310ae7 2026-12-15)` |
| Cíle | `x86_64-unknown-linux-gnu`, `wasm32-unknown-unknown` |

První `cargo check --workspace --all-targets` aktualizoval `Cargo.lock`. Porovnání s archivem potvrdilo verzi zámku 4, stejných pět balíčků pod novými názvy a pouze místní závislosti na `primitives`. Zámek má SHA-256 `bacc4c2e8ba44d53ae5ae8fbfb45412375b5464ef89111a1f76d1d638c9894f5`. Pro ověření mířil `CARGO_TARGET_DIR` do dočasného adresáře mimo repozitář. Příkaz `git check-ignore -v -- target/t03a-check` potvrdil pravidlo `/target/` pro výchozí adresář sestavení.

## Sestavení

| Příkaz | Výsledek |
| --- | --- |
| `cargo fmt --all -- --check` | PASS |
| `cargo check --locked --workspace --all-targets` | PASS pro pět knihoven a jejich příklady |
| `cargo build --locked --workspace` | PASS pro pět knihoven na Linuxu |
| `cargo build --locked --release --workspace --target wasm32-unknown-unknown` | PASS pro pět knihoven formátu `.rlib` s objekty WebAssembly |

## Ruční ukázky

| Příkaz | Vstup a očekávání | Výsledek v rozsahu T03a |
| --- | --- | --- |
| `cargo run --locked -p serialization --example jednotky` | K1 · střed okna 3,00025 m, rozteč topení 150 mm | PASS · 3,00025 m → 3 000,25 mm → 3,00025 m. Další převody −2,6 m ↔ −2 600 mm a 0,8 m ↔ 800 mm. Rozteč 150 mm. |
| `cargo run --locked -p lintels --example otvor` | K2 · šířky dveří 1 000 a 1 100 mm, uložení po 150 mm | PASS · délky 1 300 a 1 400 mm. Rozsahy 2 350 až 3 650 mm a 2 300 až 3 700 mm. |
| `cargo run --locked -p routes --example prostup` | K8 · prostřední úsek na X = 3 300 a 3 500 mm, očekávaný prostup 2 900 mm a kabel 9 600 mm | PASS · v obou polohách prostup 2 900 mm a kabel 9 600 mm. |
| `cargo run --locked -p printing --example meritko` | K12 · délka v modelu 6 000 mm, měřítko 1 ku 50 | PASS · vypočtená délka na papíře 120 mm. Fyzický tisk je nadále `UNVERIFIED`. |

Všechny uvedené hodnoty odpovídají výstupu ukázek před zaokrouhlením. Stav `PASS` platí pro výpočty knihoven v rozsahu T03a. Úplné scénáře K1, K2, K8 a K12 se ověřují v dalších blocích.

## Srovnávací podklady

Strom `dist/` má shodný otisk `06cb5880eb2fc55c51c38c91c33fa1ca4de55234` ve výchozí i archivní revizi. Kontrola rozsahu potvrdila shodu původního webu, souborů plánu, dosavadních referenčních podkladů a README s výchozí revizí. Referenční [dům v1](dum-v1.json) má SHA-256 `f1f5b114127369efe9574d40560cf8da2f4e1582c015f3e0b15e95f570ccb16e`.
