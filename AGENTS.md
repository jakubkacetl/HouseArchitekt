# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Povinné regresní testy

- Vývoj neprováděj přímo v `develop` ani `main`. Vytvoř dočasnou větev z aktuálního `develop` (`feature/*`, `fix/*`, `chore/*`, `experiment/*`). Výjimka: kritický `hotfix/*` vychází z `main` a po schváleném vydání se promítne zpět do `develop`.
- Otevři Pull Request do `develop`; před merge vyžaduj úspěšné statické a úplné regresní kontroly na aktuální revizi PR. Neobcházej neúspěšné ani chybějící kontroly. Po merge ověř integrační běh; dočasnou větev smaž až po úspěšné integraci.
- Vydání do `main` pouze schváleným Pull Requestem z `develop` (nebo schváleným hotfixem). Žádný force push, žádné automatické vydání.
- Každá oprava chyby nebo nová funkce musí obsahovat odpovídající automatizovaný test ve stejném commitu (nebo výslovné zdůvodnění, proč automatizace není možná). U opravy nejprve reprodukuj problém, pokud se stále vyskytuje. Existující opravy neimplementuj znovu.
- Na dílčích push do pracovních větví spusť rychlé statické a Node testy; na PR do develop/main a push do těchto větví spusť i kompletní Playwright sadu. Stav Ověřeno zapisuj do auditu pouze po úspěšném běhu odpovídajících scénářů; měření výkonu nenahrazuj statickou kontrolou.
