# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Automatizované testování

- Ve větvi `main` nespouštěj automatizované testy (Playwright, regresní, unit ani integrační testy, včetně budoucích Rust testů).
- Automatizované testování prováděj pouze ve vývojových nebo dočasných feature větvích před začleněním změn do `main`. Nezakládej kvůli tomu trvalou větev bez výslovného požadavku uživatele.
- Při přidávání nebo úpravě CI/CD zajisti, aby testovací úlohy neběžely nad `main` ani po merge, při plánovaném či ručním spuštění. Testy pull requestů směruj na zdrojovou vývojovou větev, nikoli na `main`.
- Produkční nasazení z `main` může probíhat bez automatizovaných testů. Toto pravidlo neomezuje ruční kontrolu ani čtení konfigurace.
