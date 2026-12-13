# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Vývojový proces

- Trvalé větve jsou pouze `main` a `develop`. Pro každý konkrétní úkol založ dočasnou větev z aktuálního `develop`: `feature/*` nové funkce, `fix/*` opravy, `chore/*` údržba, `experiment/*` experimenty. Kritický `hotfix/*` vychází z `main` a následně se promítne zpět do `develop`.
- Přímý vývoj v `main` ani `develop` neprováděj. Experiment začleň jen po schválení. Po integraci pracovní větev odstraň, pokud to oprávnění umožňují. Nepoužívej trvalou test ani release větev.
- Změny začleňuj Pull Requestem do develop po revizi kódu. Vydání do main pouze po schválení vlastníkem. Žádný force push, žádné automatické vydání.
- Automatické testování je na žádost vlastníka vypnuto v celém projektu. Nevytvářej ani neobnovuj testovací workflow, automatické spouštění testů při push, pull requestu, merge, plánovaném ani ručním spuštění GitHub Actions. Nevyžaduj testovací status checks jako podmínku merge.
- Dosavadní testovací scénáře mohou zůstat v repozitáři pro výslovně vyžádané lokální spuštění. Nové automatické testy ani testovací infrastrukturu nevytvářej bez výslovného požadavku vlastníka.
- Ruční ověření a revize kódu jsou možné; do auditu zapisuj skutečně provedené ověření, nikoliv předpoklady.
