# Odložené kontroly a technické překážky

Každou podobnou překážku zapiš pod stabilním ID podle polí níže. Připoj odkaz z protokolu a u odkladu také z `deferred_blocks` ve [stavu](stav.yaml). Evidence sama nedává výjimku. Odložení povinného kritéria vyžaduje výslovný souhlas. Uzavřené záznamy ponech s datem a odkazem na důkaz. Před závěrečným přijetím projdi všechny záznamy podle [návodu](START.md).

## T12-Q

| Pole | Záznam |
| --- | --- |
| ID, blok a kontrola | T12-Q · T12 · nezávislá kontrola K1 a K5 |
| Stav a datum | **Otevřeno** od 24. 12. 2026. K1 a K5 **UNVERIFIED**. |
| Ověřená revize | [3ce4a1a4fbfca0a97851e5f1cffd7695daf0ba38](https://github.com/jakubkacetl/HouseArchitekt/commit/3ce4a1a4fbfca0a97851e5f1cffd7695daf0ba38) · [protokol včetně revizí jednotlivých průchodů](protokoly/T12.md). Strom `dist/` shodný s f565865. |
| Hotovo | T12-A přijata. K2/K3 PASS. U K5 doloženy izolace variant, přejmenování ve druhé kartě, konflikt, poškozený záznam, výpadek databáze a plná záloha. |
| Chybí K1 | Skutečně stáhnout uloženou variantu z `/rust/`, potvrdit otevření v původním editoru a zopakovat přenos opačně. V obou směrech doložit aktivní přízemí, úrovně −2 600/0/3 000 mm, strop 160 + 40 mm a okno s `offset: 3.00025`. |
| Chybí K5 | V odděleném profilu doložit, že pozdní odpověď zápisu A po aktivaci B nezmění stav B. Při selhání zápisu i zálohy skutečně stáhnout JSON a otevřít ho importem. |
| Omezení a postupy | Spravované Chromium odmítlo výběr souboru, stažení nevzniklo. Ručně zkopírovaný JSON nepotvrdil načtení. Firefox ESR chyběl, instalaci Firefoxu blokovalo HTTP 403. DevTools zakázány. Zámek IndexedDB zablokoval i čtení B, takže nevytvořil potřebné pořadí. Stejné pokusy bez změny podmínek neopakovat ani omezení neobcházet. |
| Dopad | Jakub 24. 12. 2026 v 11:27 povolil kvůli omezení cloudového prohlížeče pouze zahájení T13a bez přijetí T12 v `needs`. T12 zůstává nepřijatý. |
| Podmínka uzavření | Jakmile to povolený cloud umožní, samostatná T12-Q podle [karty](bloky/T12.yaml) doloží chybějící scénáře a dotčené kontroly po změnách. Po přijetí T12 Astrou aktualizovat stav i tento záznam. Do té doby nelze uzavřít T40 ani vydat. |
| Datum a důkaz uzavření | Dosud chybí. |
