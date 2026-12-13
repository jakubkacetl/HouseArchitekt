# HouseArchitekt

## Verze v Gitu

- Hlavní repozitář je [jakubkacetl/HouseArchitekt](https://github.com/jakubkacetl/HouseArchitekt). Před úpravami načti aktuální stav z GitHubu a dokončené změny odešli do tohoto repozitáře.
- Každou novou verzi HouseArchitektu zaznamenej jako samostatný nový commit. Pro další verzi nepoužívej SHA předchozí verze a neupravuj už zveřejněný commit.
- Pokud verzi ukládáš nebo nasazuješ v ChatGPT Sites, odešli stejný commit také do zdrojového repozitáře Sites. Verzi vytvoř z tohoto commitu a ověř, že uložená verze odkazuje na jeho SHA.

## Povinné regresní testy

- Vývoj prováděj ve větvi `develop`; `main` neměň bez schváleného vydání.
- Každá oprava chyby nebo nová funkce musí obsahovat odpovídající automatizovaný test ve stejném commitu (nebo výslovné zdůvodnění, proč automatizace není možná). U opravy nejprve reprodukuj problém, pokud se stále vyskytuje. Existující opravy neimplementuj znovu.
- Spusť statické kontroly a kompletní Playwright sadu. Stav Ověřeno zapisuj do auditu pouze po úspěšném běhu odpovídajících scénářů; měření výkonu nenahrazuj statickou kontrolou.
