# Vývojový proces HouseArchitektu

Trvalé větve: main (produkce), develop (integrace). Pracovní větve se zakládají z develop: feature/*, fix/*, chore/*, experiment/*. Hotfix/* výjimečně z main, následně synchronizovat do develop. Samostatná test větev se nepoužívá.

## Pravidla větví

| Větev | Účel | Výchozí větev | Cíl PR | Životnost |
|---|---|---|---|---|
| main | Stabilní produkce | — | — | Trvalá |
| develop | Integrace změn | main při založení | main při schváleném vydání | Trvalá |
| feature/* | Nové funkce | develop | develop | Dočasná |
| fix/* | Opravy chyb | develop | develop | Dočasná |
| hotfix/* | Kritické produkční opravy | main | main po schválení, následně synchronizace do develop | Dočasná |
| chore/* | Údržba a infrastruktura | develop | develop | Dočasná |
| experiment/* | Experimentální vývoj | develop | develop pouze po schválení experimentu | Dočasná |

Pracovní větev založ až při konkrétním úkolu, pojmenuj ji podle účelu (např. fix/network-collisions). Před prací načti aktuální develop. Neprováděj přímý vývoj v main ani develop. Pull Request do develop sluč po kontrole změn; automatické testy se nevyžadují a nespouštějí. Po integraci odstraň dočasnou větev, pokud to dostupná oprávnění umožňují. Nevytvářej samostatnou test ani release větev. Do main nepřenášej změny bez výslovného schválení vydání.

## Automatické testování

Na žádost vlastníka je automatické testování odstraněno z celého projektu. GitHub Actions nespouští statické, Node ani Playwright testy při push, PR nebo merge; testovací workflow není dostupné ani pro plánované či ruční spuštění. Povinné testovací status checks nejsou součástí vývojového procesu. Existující lokální scénáře jsou ponechány jako volitelný nástroj pouze pro výslovně vyžádané spuštění.

## Integrace

Změny začleňuj Pull Requestem do develop po revizi kódu. Po integraci odstraň pracovní větev, pokud již není potřebná. Release do main pouze po schválení vlastníkem.

Ochranu main a develop lze nezávisle nastavit pomocí pravidel pro PR, zákaz force push a odstranění větví; bez povinných testovacích status checks. Nastavení ochrany vyžaduje správce repozitáře.
