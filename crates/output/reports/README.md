# reports

Kontroly sítí, výkazy množství, legendy a zápis CSV.
Délky poskytuje společná prostorová geometrie. Stažení souboru zajišťuje `browser`. Chybějící cíl odkazu znamená neúplný výkaz. Platný prostup se započítá právě jednou.

První karta je [T29](../../../docs/rust/bloky/T29.yaml).

T29 doménový checkpoint: `networks::inspect` vrací místní a úplné délky, explicitní spoje a důvody neúplnosti. `quantities::summarize` sčítá místní trasy a každý platný prostup jednou; zóny podlahového topení čte z `heating`. Číslování sdílí `views::routes::route_codes`, fáze `architecture::rooms::Phase`. CSV a stažení navážou později.
