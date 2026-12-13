# Vývojový proces HouseArchitektu

Trvalé větve: main (produkce), develop (integrace). Pracovní větve se zakládají z develop: feature/*, fix/*, chore/*, experiment/*. Hotfix/* výjimečně z main, následně synchronizovat do develop. Samostatná test větev se nepoužívá.

## Automatické testování

Na žádost vlastníka je automatické testování odstraněno z celého projektu. GitHub Actions nespouští statické, Node ani Playwright testy při push, PR nebo merge; testovací workflow není dostupné ani pro plánované či ruční spuštění. Povinné testovací status checks nejsou součástí vývojového procesu. Existující lokální scénáře jsou ponechány jako volitelný nástroj pouze pro výslovně vyžádané spuštění.

## Integrace

Změny začleňuj Pull Requestem do develop po revizi kódu. Po integraci odstraň pracovní větev, pokud již není potřebná. Release do main pouze po schválení vlastníkem.

Ochranu main a develop lze nezávisle nastavit pomocí pravidel pro PR, zákaz force push a odstranění větví; bez povinných testovacích status checks. Nastavení ochrany vyžaduje správce repozitáře.
