# Ruční místní spuštění

Stávající editor spustíš z kořene repozitáře běžným HTTP serverem z Pythonu 3. Použij příkaz pro svůj systém.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Na Windows použij spouštěč Pythonu.

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Otevři [stávající editor](http://127.0.0.1:8000/). [Náhled Rustu](http://127.0.0.1:8000/rust/) bude dostupný, až vznikne první místní sestavení v `dist/rust/`. Pro porovnání verzí otevři každou v samostatném profilu prohlížeče. V náhledu pracuj s kopií projektu. Server poslouchá jen místně a spuštěním se nic nenasazuje. Ukončíš ho klávesami Ctrl+C.

Přepis teprve začne. První běh popisuje [T02](../docs/rust/bloky/T02.yaml), postup a obnovení práce uvádí [START](../docs/rust/START.md). Pro obyčejné místní spuštění platí [technická dokumentace](../docs/technicka-dokumentace.md).
