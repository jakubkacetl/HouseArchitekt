# Vývojový proces HouseArchitektu

Trvalé větve: main (produkce), develop (integrace). Pracovní větve se zakládají z develop: feature/*, fix/*, chore/*, experiment/*. Hotfix/* výjimečně z main, následně synchronizovat do develop. Samostatná test větev se nepoužívá.

| Událost | Statické a Node kontroly | Playwright |
|---|---|---|
| Push do pracovní větve | Ano | Ne |
| PR do develop/main | Ano | Ano |
| Push do develop/main (včetně merge) | Ano | Ano |
| Ruční spuštění | Ano | Ano |

Každá změna má vlastní regresní test nebo zdůvodnění výjimky. Merge pouze při úspěchu obou kontrol na aktuální revizi PR. Po integračním běhu odstranit pracovní větev. Release do main pouze po schválení vlastníkem.

## Nastavení ochrany v GitHubu (vyžaduje správce)

V Settings → Rules → Rulesets vytvořit aktivní branch ruleset pro main a develop. Vyžadovat pull request (0 povinných schválení), status checks static-regression a browser-regression, aktuálnost větve před merge, blokovat force push a odstranění větví, bez obcházení pravidel. Případně zapnout automatické mazání head větví v Settings → General. Toto nastavení není samotným YAML vynutitelné. Dokud není aktivní, zákaz přímého push je procesní pravidlo, nikoliv technická ochrana.

Node testy zatím pokrývají testovací HTTP server; geometrické a datové jednotkové kontroly jsou stále v Playwrightu. Postupně je oddělovat bez ztráty pokrytí.
