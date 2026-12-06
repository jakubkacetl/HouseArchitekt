# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Strategie větví

| Větev | Účel | Základ | Cíl sloučení |
| --- | --- | --- | --- |
| `main` | Stabilní, otestovaná verze aplikace (PROD) | — | — |
| `test` | Integrační a regresní testování před vydáním (TEST) | `develop` | `main` |
| `develop` | Průběžný rozvoj aplikace (DEV) | `main` při založení | `test` |
| `feature/*` | Vývoj jednotlivých funkcionalit | `develop` | `develop` |
| `bugfix/*` | Opravy běžných chyb | `develop` nebo `test` | Výchozí větev |
| `hotfix/*` | Urgentní opravy stabilní verze | `main` | `main`, následně synchronizace `test` a `develop` |

- Trvalé větve jsou `main`, `test` a `develop`. Pracovní větve zakládej pro jednotlivé úkoly, po sloučení je lze odstranit.
- Nový vývoj nezačínej v `main`. Před prací načti aktuální stav příslušné výchozí větve. Paralelní agenti používají oddělené pracovní kopie.
- Změny slučuj přes Pull Request. Přenos `develop` → `test` zahajuje stabilizaci vydání; během testování nepřenášej další funkce bez nové validace. Opravy z `test` promítni také do `develop`.
- Před sloučením `test` → `main` ověř syntaxi JS, funkční a regresní testy, import/export JSON, kompatibilitu projektů a PDF. Produkční vydání vyžaduje schválení; označ je Git tagem.
- Udržuj auditní záznamy o větvi, commitu, opravě, ověření a vydání.
- PROD, TEST a DEV mají mít samostatná nasazení a různé originy pro oddělení IndexedDB a localStorage. Dokud nejsou samostatná nasazení ověřena, nenasazuj `develop` ani `test` pomocí produkčního project_id v `.openai/hosting.json`. Samotná existence větví nezajišťuje ochranu větví ani automatické nasazení.

## Automatizované testy

- Každá reprodukovatelná oprava chyby má mít regresní test s ID auditu; nová funkcionalita má mít odpovídající testy. Testy spouštěj před merge, neodstraňuj ani neoslabuj selhávající testy bez zdůvodnění.
- Používej `npm run test:syntax`, `npm run test:unit` a `npm run test:smoke`; před vydáním `npm test` ve všech třech prohlížečích. Podrobnosti viz [regresní testování](docs/regresni-testovani.md).
- Přenos develop → test zůstává ručně iniciovaný. Workflow pouze testuje, nemění větve ani nasazení.
