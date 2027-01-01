# Místní sestavení a spuštění

## Sestavení náhledu Rustu

Z kořene repozitáře použij Bash a Rust spravovaný přes rustup. Verzi Rustu a cíl WebAssembly určuje [rust-toolchain.toml](../rust-toolchain.toml). Jednorázově nainstaluj nástroj ve verzi odpovídající závislosti v Cargo.

```sh
cargo install --locked wasm-bindgen-cli --version 0.2.100
./tools/build-rust.sh
```

Spustitelný náhled vznikne v `dist/rust/`. Pro prohlédnutí sestavení uloženého v Gitu stačí místní server.

## Spuštění místního serveru

Z kořene repozitáře použij běžný HTTP server z Pythonu 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Na Windows použij spouštěč Pythonu.

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Otevři [vstup Rustu](http://127.0.0.1:8000/rust/) nebo [původní editor](http://127.0.0.1:8000/). Náhled vypočítá překlady z rozměrů referenčních dveří `door-1` a přepočty drží v otevřené stránce. Dole v části **Zkušební varianty** založ projekt z referenčního domu. Jméno a podlaží se uloží společně s projektem do databáze `HouseArchitektRust`. Po obnovení stránky se otevře poslední aktivní varianta. Pro kontrolu výpadku zablokuj v síťových nástrojích prohlížeče požadavek na `/rust/wasm/browser_bg.wasm` a náhled znovu načti. Stránka zobrazí odkaz na původní editor. Místní server ukončíš klávesami Ctrl+C.

Postup migrace a obnovení práce uvádí [START](../docs/rust/START.md). Další postupy pro původní editor jsou v [technické dokumentaci](../docs/technicka-dokumentace.md).
