# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Strategie větví

| Větev | Účel | Základ | Cíl sloučení |
| --- | --- | --- | --- |
| `main` | Stabilní produkční verze | — | — |
| `develop` | Vývoj, integrace a regresní testování | `main` při založení | `main` |
| `feature/*` | Nové funkce | `develop` | `develop` |
| `experiment/*` | Experimentální změny | `main` nebo `develop` | `develop` po synchronizaci |
| `bugfix/*` | Běžné opravy | `develop` | `develop` |
| `hotfix/*` | Urgentní produkční opravy | `main` | `main`, poté synchronizace `develop` |

- Trvalé větve jsou pouze main a develop. Původní test je vyřazena z procesu; nepoužívej ji. Pro experiment není nutný fork repozitáře.
- Pracovní větve zakládej z aktuálního vhodného základu, paralelní agenti používají oddělené pracovní kopie. Experiment z main před integrací synchronizuj s develop.
- Změny slučuj přes Pull Request. Vydání z develop do main vyžaduje ruční schválení a úspěšné kontroly konkrétního kandidáta; žádný automatický merge ani force push. Při delším ručním testování lze použít dočasnou release/* větev.
- Každé vydání označ Git tagem a zaznamenej auditní ID, commit, opravu a ověření.
- PROD a DEV/TEST musí mít různé originy a samostatná nasazení. Dokud nejsou ověřena, nenasazuj develop ani pracovní větve pomocí produkčního project_id v .openai/hosting.json.

## Automatizované testy

- Každá reprodukovatelná oprava má mít regresní test s ID auditu; nová funkcionalita odpovídající testy. Neoslabuj selhávající testy bez zdůvodnění.
- Pracovní větve: syntaxe, jednotkové a základní Chromium testy. Develop a PR do main: kompletní dostupná sada Chromium, Firefox a WebKit.
- Používej npm run test:syntax, npm run test:unit, npm run test:smoke a npm test. Viz [regresní testování](docs/regresni-testovani.md).
- Workflow pouze testuje, nemění větve ani nasazení. Před vydáním ověř také dosud nepokryté oblasti včetně PDF a kompatibility dat ručně.
