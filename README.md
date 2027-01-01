# HouseArchitekt

HouseArchitekt je český 2D a 3D plánovač domu a jeho instalací. V půdorysu lze navrhovat jednotlivá podlaží, pojmenovat místnosti, kótovat rozměry a zakreslovat konstrukce i sítě. Model a výkresy vycházejí ze stejného návrhu.

- [Otevřít HouseArchitekt](https://housearchitekt.retrocalf7.chatgpt.site) (přístup podle oprávnění k nasazené aplikaci)
- [Uživatelská příručka](docs/uzivatelska-prirucka.md) – postupy pro stavbu, instalace, kótování, zálohy a PDF
- [Technická dokumentace](docs/technicka-dokumentace.md) – místní spuštění, struktura kódu, ukládání dat a ověření změn
- [Přepis do Rustu](docs/rust/START.md) na [vývojové větvi `feauture/HouseArchitekt-Rust`](https://github.com/jakubkacetl/HouseArchitekt/tree/feauture/HouseArchitekt-Rust) · [Stav přepisu](docs/rust/stav.yaml) · [Pravidla práce](AGENTS.md)

## První návrh

1. V nabídce **Projekt** zvol **Nový prázdný návrh**. Pro seznámení s ovládáním můžeš použít i ukázkový dům, který se zobrazí při prvním spuštění.
2. V části **Podlaží** vyber nebo přidej patro. Přepni na **Stavba → Půdorys 2D** a nakresli obvodové zdi. Přidej otvory, místnosti a kóty.
3. Přepni na **Sítě**, vlevo zvol profesi a vpravo konkrétní prvek nebo trasu. V horní liště nastav viditelnost jednotlivých vrstev.
4. Návrh zkontroluj v **Modelu 3D**. Pro sdílení stáhni výkres PDF, pro zálohu a další úpravy stáhni projekt JSON.

Aplikace ukládá návrhy do úložiště aktuálního prohlížeče. Pro přenos do jiného prohlížeče nebo zařízení použij export a import JSON.

## Místní spuštění

S Pythonem 3 spusť z kořene repozitáře:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Otevři [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Aplikace je statická a její spuštění nevyžaduje instalaci balíčků ani kompilaci.
