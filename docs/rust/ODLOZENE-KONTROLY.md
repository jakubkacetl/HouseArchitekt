# Odložené kontroly a technické překážky

## Přehled dokončení na kandidátu T36b

Tento přehled sleduje celý rozsah závěrečné přejímky. `UNVERIFIED` znamená, že pro celé kritérium chybí důkaz, i když některé jeho části prošly. Podrobné požadavky jsou v [KONTROLY.md](KONTROLY.md), odložené scénáře níže a aktuální pořadí v [stav.yaml](stav.yaml). Původní kandidát `e28b8c8d44d1db11c1276a8a62c02a04918a2895` má strom `2300cd1880aa2eed55091a14bf8afa3d70a59fba`, WASM SHA-256 `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034` a otisk archivu `fb09c07240986c23394700345fb0dbe89b71375d4f046a1df615b7928791ce9b`. Soupis všech 271 souborů prošel `sha256sum -c`. Archivní soupis je v commitu `14d27ae717c6adecd971ec0b2014b763db1d46e9`; současný [soupis](reference/t36b-files.sha256) patří novému kandidátu. Po opravě K12 je technicky zmrazen zdroj `7d0165dc10afe3b2b5d66d856b54c7f57db407dd`, build `ca8522fa975387ad79ac2f3c1605176d2715546a`, soupis z commitu `816637a9ef002b8a9556341739e1da91f8eb6023`, strom `21a4cc6e61d336d3233507b7b12b9dc9d1f9440c`, WASM SHA-256 `ddd8aab58fa68f9674d25aa40d67b3348998a543f97e986909bc4ef5ca3be75d` a tar SHA-256 `f16f6783d4afedd63630e0cfa70ebce5f772dfba0fae54ca0bbdb3577e3f83b6`. Nové K1–K13 a odložené scénáře jsou UNVERIFIED. Skutečný K12 FAIL původního kandidáta zůstává níže a v [T36b](protokoly/T36b.md).

| Kritérium | Stav celku | Doložená část | Co zbývá |
| --- | --- | --- | --- |
| K1 · obousměrný JSON | UNVERIFIED | Import referenčního domu v obou editorech v [T37](protokoly/T37.md) | Skutečné stažení a přenos v obou směrech, kontrola hodnot. |
| K2 · dveře a historie | UNVERIFIED | Výška 180 mm, šířka dveří 1 100 mm, 2× Zpět a 2× Znovu v [T37](protokoly/T37.md) | Úplný společný popis a řez na stejném kandidátu, nezávislé T36b-Q. |
| K3 · kolize | UNVERIFIED | Odmítnutí šířek 240 a 310 mm v [T37](protokoly/T37.md) | Držené tažení a jeho zrušení v původním editoru, shoda historie. |
| K4 · starší a vadná data | UNVERIFIED | Pět vstupů připraveno v [T37](protokoly/T37.md) | Skutečný import všech kopií a ověření výsledků. |
| K5 · uložení a obnova | UNVERIFIED | Izolace vadného záznamu, pozdní odpověď, konflikt karet a chybové stavy v [T37](protokoly/T37.md) | Skutečný záchranný JSON, opětovné otevření a celý scénář na odděleném profilu. |
| K6 · zdi, kóty a patra | UNVERIFIED | Dílčí starší doklady v registru | Celý [T38-A](bloky/T38.yaml), včetně drženého pravého tahu a dělení 2 325 mm. |
| K7 · konstrukce a exteriér | UNVERIFIED | Dílčí starší doklady v registru | Celý [T38-A](bloky/T38.yaml), zejména přesun plotu a vrácení neplatné změny. |
| K8 · kabel mezi patry | UNVERIFIED | Dílčí starší doklady v registru | Celý [T38-B](bloky/T38.yaml), přesná geometrie, 9 600 mm a historie. |
| K9 · profese a napojení | UNVERIFIED | Dílčí starší doklady v registru | Celý [T38-B](bloky/T38.yaml), legenda, výkaz a vazby. |
| K10 · topení a přílohy | UNVERIFIED | Dílčí starší doklady v registru | Celý [T38-B](bloky/T38.yaml), výchozí čísla, CSV a znovuotevření přílohy. |
| K11 · 3D a kamera | UNVERIFIED | Náhradní Canvas se zobrazil při dílčím průchodu | Celý [T39-A](bloky/T39.yaml), kamera, vrstvy a shoda WebGL/Canvas. |
| K12 · řez a tisk | FAIL v dílčí zkoušce původního kandidáta; nový UNVERIFIED | Po změně K2 byly v UI vidět hrany 2 210 a 2 230 mm. Zkouška A2 → A4 v [T36b](protokoly/T36b.md) zobrazila chybu `PDF se nepodařilo připravit: undefined`. Zdrojová příčina je doložena a oprava uložena v `7d0165dc10afe3b2b5d66d856b54c7f57db407dd`. | Zmrazit nový kandidát, vytvořit skutečný PDF soubor, dokončit [T39-B](bloky/T39.yaml) a fyzicky změřit 120 mm při tisku 100 %. |
| K13 · výkon a návrat | UNVERIFIED | Výchozí postup v [T01](reference/T01.md) a [T02](protokoly/T02.md) | Párová měření podle [KONTROLY.md](KONTROLY.md), selhání WASM a návrat. |

| Podmínka ukončení | Stav | Doklad nebo překážka |
| --- | --- | --- |
| Neměnný balíček T36b | Nový technicky zmrazen | Zdroj, build, soupis a tar výše; [T36b](protokoly/T36b.md). |
| T36b-Q a ostatní nezávislé kontroly | UNVERIFIED | Otevřené položky tohoto registru a `deferred_blocks` ve stavu. |
| T37–T40 | UNVERIFIED | T37 je blokovaný souborovým přenosem a gestem. T38–T40 čekají na předchůdce. |
| K1–K13 na jediném kandidátu | UNVERIFIED | Nový build `ca8522f` je zmrazen; původní K12 FAIL zachován. |
| Přijetí všech bloků | UNVERIFIED | Po návratu k T36b je ve stavu implementováno 43/47 a přijato 16/47 bloků. |
| `COMPLETE` a vydání | NEPROVEDENO | Chybí povinné doklady. Nasazení nebylo zahájeno. |

Každou podobnou překážku zapiš pod stabilním ID podle polí níže. Připoj odkaz z protokolu a u odkladu také z `deferred_blocks` ve [stavu](stav.yaml). Evidence sama nedává výjimku. Odložení povinného kritéria vyžaduje výslovný souhlas. Uzavřené záznamy ponech s datem a odkazem na důkaz. Před závěrečným přijetím projdi všechny záznamy podle [návodu](START.md).

## Režim závěrečného ověření (29. 12. 2026 12:41 CET)

Jakub výslovně schválil odložení všech zbývajících kontrol až po dokončení celého přepisu. Od této chvíle eviduj nejen technické překážky, ale každé odložené povinné kritérium a nezávislou úlohu podle karet. Pro každou kartu uveď implementační SHA, protokol, ID, přesná zbývající očekávání a závěrečné přiřazení. Nezapisuj PASS bez důkazu. Dřívější omezené výjimky jsou rozšířeny tímto souhlasem; T12, T13b a T15 zůstávají otevřené a do závěrečné fáze se jejich kontroly už nespouštějí. T16 až T27b jsou implementované, ale nepřijaté. K1–K13, předepsaná nezávislá review a všechny zde evidované scénáře musí být doloženy před T40/COMPLETE bez nasazení.

## T36b-final

**Obnovené technické zmrazení po opravě K12:** Zdrojový commit `7d0165dc10afe3b2b5d66d856b54c7f57db407dd`; jediné čisté sestavení `./tools/build-rust.sh` s Rust/Cargo 1.85.1, cílem `wasm32-unknown-unknown` a wasm-bindgen-cli 0.2.100 dalo build commit `ca8522fa975387ad79ac2f3c1605176d2715546a`. Strom `dist/rust` je `21a4cc6e61d336d3233507b7b12b9dc9d1f9440c`, WASM SHA-256 `ddd8aab58fa68f9674d25aa40d67b3348998a543f97e986909bc4ef5ca3be75d`. [Úplný soupis 271 souborů](reference/t36b-files.sha256) v samostatném commitu `816637a9ef002b8a9556341739e1da91f8eb6023` má SHA-256 `57e31436740c0ee867e4786fb47f714235747c75eb3241fc90470ba427d52012`; 198 položek je PDF.js. Kanonický tar 8 929 280 B má SHA-256 `f16f6783d4afedd63630e0cfa70ebce5f772dfba0fae54ca0bbdb3577e3f83b6`. Archiv i soubory byly ověřeny v nové čisté kopii a po rozbalení podle [protokolu](protokoly/T36b.md). T36b-A je technicky implementováno; T36b-Q, K1–K13 a všechny odložené scénáře na novém kandidátu **UNVERIFIED**. T36b není přijato. Starý K12 FAIL na `e28b8c8` zůstává archivován níže; nejde o funkční PASS opravy.

**Archiv T37 starého kandidáta:** [protokol T37](protokoly/T37.md) zachycuje build `70721fa1fd571046e90c3c914034fdc1400da8dd`, zdroj `7b324a6633cefbefc68b1380f96a6ad1adc3718d`, WASM `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034` a dist tar `ed0af5072bee780117990b50385307cb70d59116451d8881d7357db22d7918d6`. T37-A má dílčí Rust K2/K3 PASS, K1 a původní UI UNVERIFIED. T37-B má K4 UNVERIFIED a **K5 FAIL**: jediný záznam bez `json` zablokoval i zdravé varianty (`hydrate`, řádek 34). T12-K5a dílčí PASS, T12-K5b UNVERIFIED. Archivní důkazy jsou Library `libfile_89868b5c1f00819180d173be28869db2` a `libfile_9fc712d5268881919b6bd5c8f2211b1a`; otisky a reprodukce jsou v protokolu. Po opravě je nutné nové zmrazení T36b a nové nezávislé ověření K1–K13.

**Přechodný stav před novým zmrazením:** zdrojová oprava K5 `abad577975e1763362c940b198976d76fe83df44` byla uložená, syntaxe PASS, nové funkční K5 **UNVERIFIED**. `stav.yaml` tehdy byl READY/prepare/T36b-A, `candidate` bez aktivního artefaktu a K1–K13 UNVERIFIED. Starý FAIL/PASS zůstává archivován; T36b-Q a ostatní odložené kontroly musí být provedeny na nově zmrazeném artefaktu.

**Nové technické zmrazení po K5:** výše uvedený přechodný stav je uzavřen. Zdroj `abad577975e1763362c940b198976d76fe83df44`, build commit `e28b8c8d44d1db11c1276a8a62c02a04918a2895`, strom `2300cd1880aa2eed55091a14bf8afa3d70a59fba`, WASM SHA-256 `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034`, [nový úplný soupis 271 souborů](reference/t36b-files.sha256) se SHA-256 `119ca295bbbc2cd853a6acc0bc167f057afb30ce8c7b2635913fa20271b55992` a kanonický tar 8 929 280 B se SHA-256 `fb09c07240986c23394700345fb0dbe89b71375d4f046a1df615b7928791ce9b`. [Postup](reference/sestaveni.md#nový-kandidát-po-opravě-k5) dokládá čistou regeneraci dvou změněných JS zdrojů při zachování nezměněného Rust/WASM a PDF.js; nová čistá vzdálená kopie i rozbalený archiv prošly všemi 271 otisky. Stav je `final_verification`, další `READY/prepare/T37-A`, implementováno 43/47, přijato 16/47. T36b zůstává nepřijato; K1–K13, všechna odložená review a scénáře na novém kandidátu **UNVERIFIED**. Původní K5 FAIL a staré dílčí PASS nejsou novým ověřením.

**Dílčí nezávislé K5 na novém kandidátu:** [T37 protokol](protokoly/T37.md#dílčí-nezávislý-důkaz-k5-na-novém-kandidátu) eviduje kontrolora GPT-6 Sol medium a Library `libfile_5529a65d0da4819197897fa888febcfe` (předaný ZIP SHA-256 `bacc840652acf8360143dc922b6f2c94f6cc9dc19204333f47b629224c20e3fa`). Identita nového kandidáta PASS. V čistém Chromium byly vytvořeny Alfa a Beta a do IndexedDB vložen záznam `k5-corrupt-no-json` bez JSON. Obě zdravé varianty šly otevřít i po reloadu, vadný raw záznam se sentinel hodnotou zůstal zachovaný; izolace **dílčí PASS**. Obnova a Undo/Redo neproběhly, celé K5 a T37-A/B **UNVERIFIED**. K1–K13 v `candidate` zůstávají UNVERIFIED; původní K5 FAIL je archiv starého buildu.

**Další dílčí T37-B na stejném buildu `e28b8c8d44d1db11c1276a8a62c02a04918a2895`:** [protokol](protokoly/T37.md#další-dva-dílčí-důkazy-t37-b-na-témže-buildu) dokládá T12-K5a **dílčí PASS**: po dokončeném zápisu A, zadržené odpovědi a otevření B zůstala B aktivní i po uvolnění odpovědi a reloadu; A revize 2, B revize 1. Library `libfile_ddec14f2f7508191bd51fe24ab3a91cd`, předaný ZIP SHA-256 `d2121a35c2bd07799f030b01beb2b38096f442cce62d0f04022531e8461783d2`. Konflikt dvou karet a obnova lokální zálohy mají **dílčí PASS**: zastaralá karta nepřepsala vítězný originál; odmítnutá změna se obnovila jako samostatná kopie a po reloadu měly obě varianty očekávaný JSON. Library `libfile_9b980d55e2a881919ef916351732a99f`, předaný ZIP SHA-256 `eeffb198057280fef3fd387a8cca8f66711aa7da1b40123bcce2cea47c490306`. Otisky nebyly v této relaci nezávisle přepočteny. Celé K5, T37-A/B a K1–K13 nadále **UNVERIFIED**; starý K5 FAIL zachován.

**Další nezávislé dílčí výsledky T37-A/B na stejném buildu:** [T37 protokol](protokoly/T37.md#další-nezávislé-dílčí-výsledky-a-a-b-na-novém-kandidátu). T37-A Library `libfile_f7d9e2faad9c8191a6dcaf5ff2b5cd2d` (předaný ZIP SHA-256 `1a78129cda1e0883891ef6d98290498ebb25387480af3ca5b4cfb6017cb3ae8b`): identita 271 souborů PASS, referenční JSON skutečně importován v Rustu i původním UI, K2 UI scénář v obou editorech doložen včetně 2× Undo/Redo, K3 odmítnutí 240/310 mm dílčí PASS. Export v obou editorech nevytvořil soubor; K1 obousměrně UNVERIFIED. Poznámka a řez K2 i držený tah/Escape v původním K3 zůstávají UNVERIFIED. T37-B Library `libfile_cb179d18ad388191ac71a535c3b43e5e` (předaný SHA-256 `3e41a86c80342b2880a08d5b1f0ea490c4057c4345634dc596f6ba9f2cc7e4dc`): nedostupná DB verze 3 a nezměněný originál po reloadu dílčí PASS. Library `libfile_2ea620ebd23081918a0f817507e1d0bf` (předaný SHA-256 `5472755b1eb6ac2b227080ed018f2345d7ab66388b231f6e6400f4f3dbaf230f`): při plné záloze UI nabídlo stažení/kopii JSON, originál beze změny, dílčí PASS; skutečný download/reopen K5b a K4 nativní import UNVERIFIED. Archivní SHA nebyla zde znovu přepočtena. Pokus o nativní cloudové Chromium zamítla bezpečnostní kontrola; bez obcházení, dotaz na výslovné použití čeká na odpověď. T37 nepřijato, K1–K13 v `candidate` nadále UNVERIFIED; starý K5 FAIL zachován.

**T37 blokováno · K1/K3/K4/K5b:** [diagnostika a připravené vstupy](protokoly/T37.md#blokace-dokončení-t37). Read-only rozbor exportu neprokázal zdrojovou chybu: původní a Rust cesta předávají stažení prohlížeči, dokončení souboru kód nesleduje. B připravil pět K4 kopií z referenčního JSON, Library `libfile_cdd9db114d9c8191bffed05bd8683593`, předaný SHA-256 `7c6bee76cfc609440bb048a4387da8ace7c371052dd03eb5e5e91be05a6096b5`; spravované otevření skončilo před importem `Browser Use could not read requirements`, takže K4 UNVERIFIED. Předchozí zamítnutí nativního CUA a čekání na odpověď jsou historické; nový stav povolení a technické blokace je níže. Stav `BLOCKED/verify/T37-A`, kandidát neměnný, celé K1–K13 UNVERIFIED, starý K5 FAIL archivován.

**Po výslovném souhlasu 2. 1. 00:30 CET:** [protokol](protokoly/T37.md#po-souhlasu-s-nativním-prohlížečem-v-cloud-vm) zachycuje povolení nativního prohlížeče pouze v cloud VM. A po dvou dokumentovaných spuštěních nezískal okno (Library `libfile_d6e9d0749afc8191b50560cb0251ff5b`, předaný ZIP SHA-256 `2b587ae01859e7f464b6eba066ee9e9ba129c2b6ae4f2ab822128cf4073b4934`). B otevřel nativní Chromium a dialog Open File, ale `foreign.json` se nevybral (`No file chosen`) a po resetu ovládání okno zmizelo (Library `libfile_27c4407f685c8191af741f7954eda116`, předaný SHA-256 `984ca1cbf7b670df5dcc3153d5c6c25384677828efcf163d92eae3b16ac11948`). Schvalovací překážka skončila; čeká se na stabilní cloudové UI, skutečný export/import a držené gesto. **Žádný nový funkční PASS/FAIL**, celé K1–K13 UNVERIFIED, T37 nepřijato. Otisky jsou z předání, zde nepřepočtené.

**Odlišný preflight B kolem 2. 1. 00:39 CET:** `foreign.json` se stejným SHA-256 `bea60482ffe882e7690c962da6f8efc9e015c882230d033488a1a68d648a5dc2` byl uložen do běžné Downloads, avšak nativní Chromium neposkytlo dostupné okno v CUA ani Sky; soubor nebylo možné vybrat. [Protokol](protokoly/T37.md#po-souhlasu-s-nativním-prohlížečem-v-cloud-vm), turn `01a2d39d-ced6-7478-9a0b-6e3b669e3f96`. K4/K5b **UNVERIFIED**, stav a kandidát beze změny; bez dalších pokusů.

**Další cloudový průchod 2. 1. 2027:** [protokol T37](protokoly/T37.md#další-pokus-o-závěrečné-ověření-2-1-2027) zachycuje nový neúspěšný výběr připraveného souboru K4. Souborový dialog skončil `No file chosen`, takže K1/K4/K5b zůstávají UNVERIFIED. Kontrola neměla oddělený profil. [Nezávislý T36b-Q](protokoly/T36b.md#závěrečný-průchod-v-cloudovém-chromium-2-1-2027) doložil dílčí K2, řez a náhradní 3D, ale našel **FAIL K12** při dělení A2 → A4. Balíček se neměnil, T36b ani T37 nejsou přijaté. Fyzický tisk nelze v tomto cloudu doložit.

**Archiv původního T36b-A, T36b nepřijato.** Zdroj `7b324a6633cefbefc68b1380f96a6ad1adc3718d`, build `70721fa1fd571046e90c3c914034fdc1400da8dd`, WASM SHA-256 `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034`; původní soupis 271 souborů je v commitu `63604d62ca17e151311606d28c19bfad2feb6dff`, [postup a otisk balíčku](reference/sestaveni.md), [protokol](protokoly/T36b.md). Kanonický `git archive --format=tar` původního výstupu má SHA-256 `ed0af5072bee780117990b50385307cb70d59116451d8881d7357db22d7918d6`. V nové čisté Git kopii i po rozbalení archivu se shodovaly otisky všech souborů včetně PDF.js. To potvrzuje uložený historický artefakt, ne chování aplikace. Na jediném novém zmrazeném kandidátu doložit:

| ID | Otevřené očekávání |
| --- | --- |
| T36b-A-ACCEPT | Technická část doložena: zdrojový commit, uložený balíček, SHA-256, návod k sestavení i návratu jsou dostupné. Skutečné spuštění a návrat v UI **UNVERIFIED**, při závěrečné kontrole ověřit. |
| T36b-Q · otevřeno | [Nový průchod](protokoly/T36b.md#závěrečný-průchod-v-cloudovém-chromium-2-1-2027) doložil dílčí K2, řez a náhradní Canvas. Dělení A2 → A4 má pozorovaný FAIL. Celý rozsah úlohy není přijat. |
| T36b-Q-ACCEPT · UNVERIFIED | Fyzický tisk 100 %: délka 6 m při 1 : 50 skutečně 120 mm na papíře; samostatný řez a společný popis. |
| K2 · UNVERIFIED | Úprava překladu, historie a odpovídající řez ze stejné revize. |
| K11 · UNVERIFIED | Úplná 3D stavba a sítě, vrstvy, kamera, řez a náhradní Canvas. |
| K12 · FAIL dílčí zkoušky | Dělení A2 → A4 skončilo hlášením `PDF se nepodařilo připravit: undefined`. PDF.js podklad, soubor výkresů a fyzické měřítko zůstávají UNVERIFIED. |
| T36b-BLOCK-ACCEPT · UNVERIFIED | Technický balíček je doložen, ale kontrolor musí doložit řez, tisk a náhradní 3D; bez toho T36b nepřijmout. Bez nasazení. |

Závěrečnou kontrolu proveď podle T37–T40 a T36b-Q na stejném artefaktu; při změně kódu či balíčku obnov kandidáta podle [START](START.md#obnova-po-změně-kontrolovaného-sestavení). Před T40/COMPLETE/release nesmí zůstat otevřeno.

## T36a-final

**T36a-A zdrojově implementováno; K12 a vlastní scénáře na novém kandidátu UNVERIFIED.** Původní zdroj `278c3bf65cfa30cb810d8e685b3aa031070a94c4`, build `3baf5d809ebd9b6c55baea43512c7f3e7651dc55`, WASM SHA-256 `77860ed30104b16c79fc19d3a83641de01409e5bc5326208f305def1a5ba290b`, [protokol T36a](protokoly/T36a.md). Pozorovaný K12 FAIL pozdějšího kandidáta `e28b8c8` a zdrojová oprava `7d0165dc10afe3b2b5d66d856b54c7f57db407dd` jsou v [T36b](protokoly/T36b.md#zdrojová-oprava-pozorovaného-k12-fail--2-1-2027); nový build čeká. Technická kompilace není akceptace. Na novém neměnném kandidátu T36b v T39/T40 doložit:

| ID | Povinný scénář, zatím UNVERIFIED |
| --- | --- |
| T36a-A2-A4 | A2 594 × 420 mm s čarami přes budoucí spoje se rozdělí na všechny A4 díly v témže měřítku. |
| T36a-OVERLAP | Vodorovní i svislí sousedé mají skutečný překryv 10 mm, značky se kryjí. |
| T36a-COVERAGE | 8mm tiskový okraj, krajní výřezy a po složení žádná chybějící kresba ani změna rozměru. |
| T36a-CONTENT | Texty, legenda E/V/K/P/T, uložené popisky, poznámka, verze a dolní pravé popisové pole přežijí dělení jediné T35 předlohy. |
| T36a-IDENTITY | Pořadí dílů, řádek/sloupec, ID zdrojového listu a revize jsou jednoznačné a patří jediné sadě. |
| T36a-REVISION | Změna projektu nebo varianty během exportu odmítne stažení; nevznikne směs dvou revizí. |
| T36a-SECTION | Řez se exportuje samostatně; běžné jednotlivé listy z T35 zůstávají použitelné. |
| T36a-PDF | Jedno stažené PDF s A4 MediaBoxy; při 100% tisku změřit skutečné měřítko i 10mm překryv. |
| K12 | Úplné kritérium řezu, kalibrovaného PDF podkladu, výkresů a fyzického tisku na jediném kandidátu. |

Bez skutečných důkazů T36a nepřidávat do `accepted_blocks`, neuzavřít T40 ani nevydat. T36b pouze připravit v dalším běhu.

## T35-final

**T35-A zdrojově implementováno; K12 a vlastní scénáře UNVERIFIED.** Zdroj `0aff5e838be1728452e9b2bcc5ce0a84297088fa`, sestavení `280af65bb86e2fc0d68673cb4bf981f0a0ce2c0a`, WASM SHA-256 `a6cff6d970ed74281e75bff7a455ea492798d09d13d3c82722a9dd70421b21c3`, [protokol T35](protokoly/T35.md). PDF jednotlivých listů T32 a samostatného řezu T33 používá převod `scale.rs`, fyzický rozměr stránky, legendu T30, pozici popisků a popisové pole. Technická kompilace a sestavení nejsou akceptace. Na neměnném kandidátu T36b v T39/T40 doložit:

| ID | Povinný scénář |
| --- | --- |
| T35-NINE | Devět základních listů ze tří pater v pořadí T32. |
| T35-SECTION | Samostatný řez X/Y, poloha, fáze a vrstvy z potvrzeného projektu. |
| T35-SCALE | PDF rozměr A4–A0 a 6 000 mm při 1 : 50 fyzicky 120 mm při tisku 100 %. |
| T35-METADATA | Poznámka, verze a čitelné dolní pravé popisové pole na listech i řezu. |
| T35-LEGEND-LABEL | Legenda E/V/K/P/T, všechny patra a okruhy, jejich barvy, původní `labelPosition` a nekolidující popisky. |
| T35-SNAPSHOT | Jeden potvrzený Editor a odmítnutí změny projektu během exportu. |
| T35-NO-TILES | Jednotlivý list před T36a, bez dělení a simulovaného měření. |
| K12 | Všechna kritéria řezu, podkladu a tisku včetně fyzického měření na jediném kandidátu. |

Bez důkazů T35 nepřidávat do `accepted_blocks`, neuzavřít T40 ani nevydat. T36a řeší až dělení s překryvem 10 mm.

## T34-final

**Implementováno · T34-A, K11 a vlastní scénáře UNVERIFIED.** Zdroj `b849b0276ca031f3f116443f31b1acedf38690b1`, integrovaný `dist/rust` `981a0a7ad2fca54abf330e564eeb6552e8894be5`, [protokol T34](protokoly/T34.md). Jediné release sestavení a syntaxe JS jsou technické doklady. Na neměnném kandidátu T36b doložit `T34-PAN-RIGHT`, `T34-ORBIT`, `T34-ZOOM-VIEWS`, `T34-CAPTURE`, `T34-FALLBACK`, `T34-SAME-SCENE`, `T34-FILTER-CUT` a celé K11 v T39. Historický 3D pravý pan nesplňuje odlišný T15-PAN-RIGHT v 2D. Bez skutečných dokladů T34 nepřidávat do `accepted_blocks`, neuzavřít T40 ani nevydat. Žádné nasazení.

## T33-FINAL

**Implementováno, nepřijato:** T33-A, zdroj `7684f96671d372fe2ba6294c498c3d9ea78fe74c`, artefakt `a2e009ecdb84e404cf16073e39754665e6096a3c`, [protokol T33](protokoly/T33.md). Řez A–A je samostatné čtecí rozhraní nad stavební scénou stejného aktivního Editoru jako T31b, s volbou roviny, polohy, fází/vrstev, popisků a měřítka. Kompilace a build jsou pouze technické doklady; karta nepředepisuje nezávislé review.

- **T33-K2-LINTELS · UNVERIFIED, T37/T39/T40:** po K2 úpravě druhého překladu řez podél Y v 50 % zobrazí horní hrany 2 210 a 2 230 mm jako dva různé díly ze stejné potvrzené revize jako 3D, bez duplicitního modelu.
- **T33-PLANE / T33-FILTER · UNVERIFIED, T39/T40:** směr X/Y, poloha 0–100 %, rozsah podlaží a průsečnice stavebních těles; šest fází, vrstvy a změna projektu obnoví výsledek bez změny v1 či historie.
- **T33-LABEL / T33-SEPARATE · UNVERIFIED, T39/T40:** popisky a měřítko z `scale.rs` jsou čitelné, řez je samostatný mimo devět listů T32, bez předčasného PDF/dělení.
- **K2/K12 · UNVERIFIED, T37/T39/T40:** úplná kritéria překladů a tisku podle [KONTROLY](KONTROLY.md), včetně fyzického měření až na neměnném kandidátu T36b.

Bez důkazů nepřidávat T33 do `accepted_blocks` a neuzavřít T40/COMPLETE. Další implementační karta je pouze připravená T34.

## T32-FINAL

**Implementováno, nepřijato:** T32-A, zdroj `1ce7ab52d469bae83e178b5de05250841c9020d8`, [protokol T32](protokoly/T32.md). `printing::sheets::assemble` čte jediný potvrzený snímek, vytváří jednu trojici na podlaží, sdílí T21 filtry, T30 legendu a `scale.rs`. Cargo fmt/check prošly pouze technicky. Skutečné listy, PDF ani tisk nebyly funkčně ověřeny; karta nepředepisuje nezávislé review.

- **T32-NINE / T32-PARITY · UNVERIFIED, T39/T40:** na referenčních třech podlažích přesně devět základních listů před dělením; zdi, otvory, kóty, sítě a podlaží odpovídají témuž potvrzenému snímku T31b v mm bez druhého uloženého modelu.
- **T32-FILTER / T32-LEGEND · UNVERIFIED, T39/T40:** šest fází, vrstvy a profesní kóty v každém listu; T30 trasy všech pater, uložené okruhy a značky E/V/K/P/T po společném filtru, skrytá data i v1 zachována.
- **T32-LABEL / T32-SCALE · UNVERIFIED, T39/T40:** `labelPosition` nezávislé na bodech trasy a čitelné společné popisky; jediný převod v `scale.rs`, fyzicky 120 mm na papíru pro 6 000 mm při 1 : 50 a 100% tisku.
- **K12 · UNVERIFIED, T39/T40:** kompletní výkresy a řez s oběma výškami překladů po K2, kalibrovaný PDF podklad, tisk 1 : 50, dělení A2/A4 s 10 mm překryvem, poznámka, verze, legenda, popisové pole a fyzické měření podle [kritérií](KONTROLY.md#k12--řez-a-tisk).

Vše doložit na jediném neměnném kandidátu T36b v závěrečné fázi. Bez důkazů nepřidávat T32 do `accepted_blocks` a neuzavřít T40/COMPLETE. Další implementační karta je pouze připravená T33.

## T27b-FINAL

- **Implementováno, nepřijato:** T27b-A, zdroj `7f4f8586f6ad93ce117a75649be759494964007d`, `dist/rust` `e6434699a93c5c84d88025d3e21da64873ab373d`, WASM SHA-256 `d70357d73fc99af7683c4d93bb0e9870a59541f01da5b5085e59700b88a4f378`, [protokol](protokoly/T27b.md). Místnostní obrys T17, výluky, přívody a rozdělovač jsou v jediném v1 projektu a Editoru. Technická kompilace prošla; funkční chování **UNVERIFIED**. Karta nepředepisuje nezávislé review.
- **K10 a geometrie · UNVERIFIED, T38-A:** `T27b-ROOM-OUTLINE` přepočet po změně obrysu a uzavření místnosti; `T27b-EXCLUSIONS` prázdná výluka bez řad i spojek, včetně překryvu výluk; `T27b-LEADS-ONCE` dvě vedení k aktivnímu rozdělovači se správným Z přesně jednou, bez rozdělovače jen pevné `leads`, obojí v limitu. `T27b-MANIFOLD` přidání, posun, výška, fáze a odstranění zařízení změní odvozenou scénu bez druhého modelu. `T27b-PHASE` šest filtrů i správný podklad T17.
- **Zachování, ovládání a přenos · UNVERIFIED, T37-A/T38-A:** `T27b-HEAT-1` původní referenční zóna, ID, 6 m², jedna smyčka, 14 řad, 42 917,193178 mm v ploše a 46 917,193178 mm s pevnými přívody a neznámá extra zůstanou. `T27b-HISTORY` jeden Editor preview/commit/cancel/Undo/Redo a obousměrný v1 přenos kotvy, výluk, manifoldId, výšek, fáze, ID a neznámých extra. `T27b-CATEGORY-LEGEND` Radiátory/Podlahové topení a Přichycení ve společné sekci Sítě → Topení, společné vrstvy, T legenda před fázovým filtrem.
- **Podmínka uzavření:** na neměnném kandidátu T36b doložit K10, všechny vlastní scénáře a skutečný obousměrný v1 přenos v T37-A/T38-A; bez důkazů T27b nepřijímat. Před T40/COMPLETE/release nesmí zůstat otevřeno.

## T27a-FINAL

- **Implementováno, nepřijato:** T27a-A, zdroj `331a513b8af0ccbdaf484d5173483e38a6b82d3d`, `dist/rust` `7c1ed71afff5d8cd5a55ed91d0ecf7b38d88b083`, WASM SHA-256 `39aeaa21279dd17921b063f8905866fed41be1515076da4e019f54210cf5b0b9`, [protokol](protokoly/T27a.md). Ruční obdélník, Rust odvozené řady/oblouky, jeden Editor a číselný panel v Topení jsou integrovány. Syntaxe, kompilace a build prošly technicky; funkčnost **UNVERIFIED**. T27b nezačalo; karta nevyžaduje nezávislého reviewera.
- **K10 a geometrie · UNVERIFIED, T38-A:** `T27a-HEAT-1` musí na původním `heat-1` doložit 6 m², jeden okruh, 14 řad, délku v ploše 42 917,193178 mm a s přívody celkem 46 917,193178 mm. `T27a-UNUSABLE` odmítne nepoužitelný rozměr, krátký směr pro oblouk i limit pod jednou řadou bez změny dat/historie. `T27a-UNITS` zachová v1 souřadnice, limit 80 m a přívody 4 m v metrech, rozteč 150 mm v milimetrech a odvozené délky v mm. Čísla jsou očekávání, nikoli provedené měření.
- **Ovládání · UNVERIFIED, T38-A:** `T27a-CATEGORY` má použitelné Radiátory i Podlahové topení v jediné sekci Sítě → Topení, Přichycení pod výběrem, společné vrstvy a T legendu před fázovým filtrem. `T27a-MANUAL` přidá, upraví a odstraní ruční obdélník přes číselný formulář, náhled a potvrzený Rust pohled; bez místnostní kotvy, výluk a rozdělovače před T27b. `T27a-HISTORY` ověří preview/commit/cancel/Undo/Redo v jednom Editoru, přepnutí patra/varianty/nástroje a odmítnutí neplatného posledního návrhu bez starého commitu.
- **T27a-V1 · UNVERIFIED, T37-A:** skutečný obousměrný JSON přenos zachová ID, `underfloor:zone`, body, rozteč, limit, přívody, směr, fázi a neznámá `extra`; ostatní profese zůstanou beze změny.
- **Podmínka uzavření:** na neměnném kandidátu T36b doložit K10 a vlastní scénáře v T38-A, v1 přenos v T37-A; teprve potom přijmout T27a. Před T40/COMPLETE nesmí položka zůstat otevřená. Následuje pouze příprava T27b-A.

## T26-FINAL

- **Implementováno, nepřijato:** T26-A/T26-B, zdroj a `dist/rust` `ba50c6cd73de1fcc6536792a0bd9c32b3bd0206c`, WASM SHA-256 `434c2025a8144eae9c3ba15ba47c25848f421e1cd741a1154c9b4fb5600821af`, [protokol](protokoly/T26.md#t26-b-dokončení-implementace--30-12-2026). Plyn a radiátory sdílí jediný Editor, RouteDraft, scény, vrstvy a historii. Technická kompilace, syntaxe a jedno sestavení prošly; funkčnost **UNVERIFIED**. Karta nepředepisuje nezávislé review.
- **K7/K9 a plyn · UNVERIFIED, T38-A:** `T26-GAS-FENCE`: plot (0,−2000)→(6000,−2000) mm, plynoměr X1000, HDS X2000, elektroměrový rozvaděč X3000, branka střed X4500 šířky 1000; plyn a elektro mají oddělené trasy s vzdálenými konci Y−1700. Posun plotu +100 mm Y přesune zařízení a dva připojené konce v jediném Undo, vzdálené konce zůstanou. Samostatně z baseline +290 mm Y vytvoří 10 mm úsek a musí odmítnout celý návrh bez historie. `T26-GAS-DELETE`: odstranění plotu zruší jen `fenceId`, zachová zařízení, XY a trasy; Undo vrátí všechna uchycení. `T26-GAS-COMPAT`: plynová trasa končí na aktivním kompatibilním zařízení nebo pravým klikem; cizí či odstraněný cíl nemění Draft/historii a restart funguje. `T26-GAS-LAYERS`: původní žluté značení, šest fází, jedna profesní ikona plotového zařízení a společná legenda pater. `T26-GAS-HISTORY`: Cancel/Escape/přepnutí varianty/patra, neplatný poslední tah, jeden Undo/Redo a žádný částečný zápis. K7 zahrnuje plot a společné vrstvy, K9 oddělené profese a výkaz.
- **Radiátory a topení · UNVERIFIED, T38-A:** `T26-RADIATOR-DIMENSIONS`: 1000×150×600 mm, poloha/rotace/Z a volitelný uživatelem zadaný výkon W shodné ve formuláři, scéně, variantě a historii. `T26-RADIATOR-LINK`: supply/return končí na kompatibilním aktivním radiator/manifold nebo pravým klikem; jiná profese a odstraněný cíl nemění Draft/historii, poté lze začít znovu. `T26-HEATING-LEGEND`: syntetická kopie T02-B má v přízemí P1/T1/T2 a nahoře T1/T2; po `ground.t02-b-radiator-1.phase=removed` má after dole T2 a nahoře T1/T2; `upper.heat-1` je plocha, nikoli trasa. `T26-HEATING-CATEGORY`: Sítě → Topení má skutečně použitelné Radiátory a Přichycení pod kategoriemi; Podlahové topení je nyní vypnuté a po T27 se ověří skutečné umístění obou kategorií. `T26-RADIATOR-HISTORY`: umístění/přesun/rotace R/90°, Shift snap a volný Ctrl/⌘ přes vlastní náhled a jediný Undo; neplatný poslední tah, Escape, ztráta capture či přepnutí nástroje/patra/varianty bez starého commitu. Širší K7/K9 na společném plánu, fázích, trasách a výkazu jsou nadále povinné.
- **V1 · UNVERIFIED, T37-A:** `T26-GAS-V1` a `T26-RADIATOR-V1`: skutečný obousměrný JSON přenos zachová ID, fáze, rozměry, watts, úhel, body/pointHeights, plotové uchycení, explicitní odkazy a neznámá `extra` beze změny ostatních profesí.
- **Podmínka uzavření:** na neměnném kandidátu T36b doložit K7/K9 a všechny scénáře v T38-A, obousměrný v1 přenos v T37-A; teprve pak přijmout T26. Před T40/COMPLETE nesmí položka zůstat otevřená. Další karta je pouze připravena T27a-A.

## T25-FINAL

- **Implementováno, nepřijato:** T25-A, zdroj a `dist/rust` `e9e41a8b2e9bc9ba45933a0e1c5307d511835e34`, WASM SHA-256 `6ec196f5c455ff4c983ffe828fe9bb715ed8f5655298a2aaaa9b7536c0b83fe1`, [protokol](protokoly/T25.md). Doména supply/drain, příkazy a jeden Editor, veřejný pohled, panel a společný Draft jsou integrovány. Kompilace, syntaxe a build pouze technicky PASS, funkční K9 **UNVERIFIED**. Karta nemá nezávislé review.
- **K9 a vlastní scénáře · UNVERIFIED, T38-A:** `T25-SUPPLY-DRAIN`: typy vody cold/hot/circulation a odpad sewer, koncové prvky, neslučitelné profese se nespojí, existující lokální trasy a zařízení se nezmění. `T25-GRADE`: výška osy, jednotlivé pointHeights, invert, průměr a spád v % přetrvají úpravu, uložení, znovuotevření; prostorová délka a absolutní Z v mm podle společné trasy. `T25-LINK`: platná explicitní vazba mezi patry, neplatný/cyklický/nesprávný cíl odmítnut bez poškození lokální trasy, příchozí odkazy při odstranění cíle bezpečně vyčištěny. `T25-TERMINATE`: zakončení na slučitelném aktivním bodovém zařízení a pravým klikem, neslučitelný cíl bez změny Draftu nebo potvrzené historie, samostatný restart a jediný commit/Undo. `T25-DEVICE-HISTORY`: posun zařízení a připojených konců jedním atomickým návrhem, pod 19,99 mm odmítne vše; neplatný poslední návrh nezapíše starý kandidát, Cancel/přepnutí varianty/patra/Undo/Redo zachová ostatní data. Společná legenda všech pater a šestifázové vrstvy. Širší K9 všech profesí, výkazu a ostatních kritérií zůstává povinná.
- **T25-V1 · UNVERIFIED, T37-A:** skutečný obousměrný JSON přenos zachová ID, body, pointHeights, slope, invert, průměr, explicitní odkazy i neznámá extra.
- **Podmínka uzavření:** všechny uvedené scénáře a K9 doložit na neměnném kandidátu T36b v T37-A/T38-A, potom přijmout T25. Před T40/COMPLETE nesmí zůstat otevřeno.

## T24-FINAL

- **Implementováno, nepřijato:** T24-A, zdroj a `dist/rust` `7b5c0bad0f4bca5e7331956a281dd5337c8a3d44`, WASM SHA-256 `a3ebe7ad116e45e0367016ad255f7147c78c1e9a323e49c5ba1fc2bbf6acba5a`, [úplný protokol](protokoly/T24.md#t24-a-dokončení-implementace--30-12-2026). Doména, jediný Editor, veřejné pohledy, společné vrstvy, číselný panel a pointer gesta jsou sestavené. Kompilace, syntaxe a build PASS pouze technicky; funkční UI **UNVERIFIED**. T24 je pouze v `implemented_blocks`, nikoli v `accepted_blocks`; karta nepředepisuje nezávislé review.
- **K7/K8 · UNVERIFIED, T38-A:** `T24-HDS-FENCE` HDS na plotě se posune/otočí s plotem, připojený konec kabelu se přesune jedním atomickým návrhem a Undo; segment pod 20 mm odmítne plot, zařízení, trasu i historii. `T24-SOCKET-CABLE` posun zásuvky X=2950→2600 mm přesune jen skutečně připojený konec, zachová další body a Undo vrátí obojí. Doplnit návaznost na T19/T22 a referenční kabel T23.
- **K9 · UNVERIFIED, T38-A:** `T24-CIRCUIT-E1` rozvaděč/zařízení/trasa mají správný okruh a patro, barvy z palety a jednu společnou legendu E1 napříč podlažími; úplná E1 zůstane 9600 mm. Širší K9 se všemi profesemi, výškami, ukončením tras, odstraněním cíle a výkazem bude záviset na dalších kartách; tato implementace je nedokazuje.
- **Vlastní scénáře · UNVERIFIED:** `T24-SOCKET-OPENING` zásuvka/skupina 2–5 kusů a montáž na/do zdi mimo okna/dveře, neplatná poloha bez historie. `T24-ROTATE` R/90°, Shift přichycení, volný Ctrl/⌘ úhel i numerický údaj, jeden preview/commit/cancel/Undo/Redo. `T24-HISTORY-CANCEL` platný mezikrok a neplatný poslední tah bez starého commitu; Escape, `pointercancel`, `lostpointercapture`, přepnutí varianty/patra/nástroje a Alt/pravé/prostřední pan bez změny dat či historie. `T24-V1` ID, fáze, okruh, barva, počet, montáž, bod, `pointHeights`, explicitní odkazy a neznámá extra po historii i skutečném obousměrném JSON přenosu v T37-A.
- **Podmínka uzavření:** na neměnném kandidátu T36b doložit K7/K8/K9 a všechny scénáře v T38-A, přenos v1 v T37-A, zapsat důkazy a teprve pak přijmout T24. Před T40/COMPLETE nesmí položka zůstat otevřená. Následuje pouze příprava T25-A.

## T23-FINAL

- **Implementováno, nepřijato:** T23-A, zdroj a `dist/rust` `b5225502a0594adc36cf6be5ac3d7b5162638b78`, WASM SHA-256 `3b0ffeedd18b4decf2d22bcb99b8f1ee2f300ed7633fc5482798c0ff5885283d`, [protokol](protokoly/T23.md#t23-a-implementace--30-12-2026). Resolver čte explicitní v1 odkazy a absolutní Z skutečných bodů, odlišuje místní a úplnou délku; Rust pohled a síťový panel ukazují neúplný cíl. Kompilace a sestavení prošly technicky; funkčnost **UNVERIFIED**. T23 je pouze v `implemented_blocks`, ne v `accepted_blocks`; karta nepředepisuje nezávislé review.
- **K8 · UNVERIFIED, T38-A:** `T23-E1-9600` musí pro referenční E1 doložit 2000 mm ve sklepě + 2600 mm svisle + 300 mm horní dorovnání + 4700 mm v přízemí = 9600 mm před i po posunu svislých vnitřních bodů `cable-g` z X=3300 na X=3500 mm. Konce, počet bodů a `cable-b.endLink` na začátek `cable-g` zůstávají. Zdrojový příklad není akceptačním důkazem.
- **K4 a vlastní scénáře · UNVERIFIED, T37-A/T38-A:** `T23-INVALID-LINK` chybějící, cyklický, opačně směrovaný, systémově chybný a neplatný koncový cíl viditelně označí neúplnou vazbu, ale lokální trasu a délku zachová; celková délka zůstane neurčená. Resolver umí odlišit nejednoznačný cíl, ale duplicitní ID odmítá v1 import ještě před UI. `T23-Z1-ABSZ`: shodné XY 4100,200 bez odkazu nic nespojí; explicitní spoj mezi osami −250 a +2550 mm má svislici 2800 mm, ne 2450 mm rozdílu podlah. Je to historické doplňkové očekávání, ne zlatý vzorek. `T23-LEGEND` napříč podlažími zvýrazní aktivní patro, cílové patro/kód, respektuje fáze a vrstvy bez změny JSON. `T23-V1` zachová ID, body, `pointHeights`, odkazy a neznámá `extra` při skutečném přenosu tam i zpět. Širší K4 nad starší polohou překladu, duplicitním ID a nepodporovanou verzí zůstává samostatně povinná.
- **Podmínka uzavření:** po T36b doložit K4/K8 a scénáře na neměnném kandidátu v T37-A/T38-A; teprve potom přijmout T23. Před T40/COMPLETE nesmí položka zůstat otevřená. Další krok je pouze příprava T24-A.

## T22-FINAL

- **Implementováno, nepřijato:** T22-A, zdroj `a83670c4cce5ff518784a41524da2c6ec45cbd34`, výsledné `dist/rust` `9a0107db111b15f704194361d3dddfdac506bb70`, WASM SHA-256 `90be71d28e1e2bde948311b01193561edbcd076724421409f5e514efaa66e3ac`, [protokol](protokoly/T22.md#t22-a-dokončení-implementace--30-12-2026). Doménové operace, společný atomický posun T19/T22, route scene a webové kreslení/úpravy jsou integrovány. Syntaxe, kompilace a sestavení prošly pouze technicky; funkční K7/K8 a UI **UNVERIFIED**. T22 je jen v `implemented_blocks`, nikoli v `accepted_blocks`; karta nevyžaduje nezávislého reviewera.
- **K8 a vlastní scénáře · UNVERIFIED, T38-A:** `T22-SEGMENT-200`: svislý vnitřní úsek +200 mm, oba vnitřní body X=3500 mm, konce a počet bodů stejné, jeden Undo/Redo. `T22-INSERT-FINISH`: vložení bodu do úseku a Undo, dokončení draftu na cizím bodovém zařízení, potvrzení a nové zahájení klikem na prvek. `T22-MIN-SEGMENT`: pod 19,99 mm odmítnutí návrhu bez dat a historie, i po platném mezistavu pointer tahu. `T22-LOCKS`: odchozí/příchozí explicitní vazba a zařízení zamykají samostatný posun konce, podélný tah krajního úseku drží krajní bod, boční se odmítne.
- **K7 a vlastní scénáře · UNVERIFIED, T38-A:** `T19-ROUTE-T22`: plot, všechna uchycená zařízení a připojený konec existující trasy se přesunou v jediném kandidátu a Undo kroku; neplatný segment odmítne vše včetně historie, samostatný přesun připojeného konce zůstává zamčený. `T22-PREVIEW-CANCEL`: vlastněný náhled a společný půdorys jedné revize; Cancel, Escape, ztráta capture, změna patra/varianty/nástroje bez zápisu rozpracované trasy. `T22-V1`: ID, body, systém, fáze, `pointHeights`, odkazy a neznámá `extra`; skutečný přenos tam i zpět v T37-A. Původní JS při kreslení na zařízení nový explicitní link nevytváří; zdrojový kontrakt proto sleduje přesný cílový bod a zachování již uložených vazeb.
- **Podmínka uzavření:** na neměnném kandidátu T36b doložit všechny scénáře, K7/K8 v T38-A a v1 v T37-A, teprve potom přijmout T22. Před T40/COMPLETE nesmí položka zůstat otevřená. Další krok je pouze příprava T23-A.

## T21-FINAL

- **Implementováno, nepřijato:** T21-A, zdroj a `dist/rust` `c5baf5b5b3f98bd0d449e794094d332cc6d92ac2`, WASM SHA-256 `b24db48fcd3ea951e476d8a52902c7650f82f2cadcdce11caf473261a7ffdcd7`, [protokol](protokoly/T21.md#t21-a-dokončení-implementace--29-12-2026). Šest přesných filtrů prvků, dva podklady místností, společná čtecí scéna a vlastněný náhled, vrstvy a popisky mimo JSON. Syntaxe, kompilace a sestavení prošly pouze technicky; funkčnost **UNVERIFIED**.
- **K7 · UNVERIFIED, T38-A:** `T21-LAYER-INDEPENDENCE` samostatně skrýt trámy, překlady, SDK příčky a podhledy, komíny, ploty, brány, zařízení a plochy v potvrzeném i vlastněném náhledu, bez změny v1 JSON, ID, extra a historie. `T21-PHASE-FILTER` všech šest hodnot all/before/after/existing/removed/new filtruje zdi, otvory, překlady, trámy, SDK a zařízení; plot a plocha vlastní fázi nemají. `T21-PHASE-FILTER-ROOM` při jediné změně ground-w3 na removed používá before/existing/removed podklad před, all/after/new po; očekávání příkladu 19,7025 m² je zdrojová predikce, nikoli naměřený PASS. `T21-LABELS` samostatné přepnutí popisků místností, trámů, překladů, podhledů a ploch, správné kotvy a souhrn překladů bez poznámek v interaktivním plánu a s poznámkami v čtecím/tiskovém režimu.
- **Vlastní scénáře · UNVERIFIED:** `T21-SHARED-SCENE` po změně zdi, úrovně, komína či vrstvy se místnost, trám, SDK rastr, prostup a exteriér odvodí z téže revize Editoru; potvrzený a náhledový plán souhlasí. `T21-K7-SCOPE` uzavřená i nekonvexní místnost, trámy, SDK, komín, plot/brána/zařízení, cesta a chodník s původními vzory 800/1200 mm; připojený konec trasy a limit 20 mm patří až k T22. `T21-UI-V1` přepnutí varianty, patra, nástroje a viditelnosti nemění projekt ani Undo; editační výběr a náhled zůstávají funkční.
- **Povinná nezávislá kontrola `T21-Q` · UNVERIFIED:** fresh reviewer, bez zápisů, až ve `final_verification`. Ověřit společnou scénu, fáze a samostatné vrstvy, reakci rastrů na změnu obrysu a K7 bez napojené trasy. Doložit na neměnném kandidátu T36b v T38-A, související v1 přenos v T37-A, teprve potom přijmout T21. Položka musí být uzavřená před T40/COMPLETE.

## T20-FINAL

- **Implementováno, nepřijato:** T20-A, zdroj a `dist/rust` `d2f8fc6d54a9fc65b85d429c612b3b207c356a5f`, WASM SHA-256 `d7ba7bd53f993bd3ea3f9d0deedb606236e1b2c01f289b7a6ad079a22e226247`, [protokol s přesnými očekáváními](protokoly/T20.md#t20-a-dokončení-implementace--29-12-2026). Balíček drywall, Editor, veřejné pohledy a webové rastry jsou integrované. Syntaxe, kompilace a sestavení PASS pouze technicky. UI a funkční shoda **UNVERIFIED**; `accepted_blocks` se nemění, reviewer není kartou předepsán.
- **K7 · UNVERIFIED, T38-A:** `T20-PARTITION-OPENINGS` ověřit CW/UA/UW s rozměry SDK zdí, fázemi, dveřmi/balkonovými díly/pouzdrem/oknem; `T20-CEILING-OUTLINE` uzavřený lícový obrys T17, niku a směr x/y; `T20-CEILING-CUTS` schodišťový a komínový prostup, plochu, CD/UD, závěsy a odkryté hrany; `T20-BOARDS-MASS` ruční/D112 rastr, tři desky, vrstvy, rezervu, hmotnostní třídy a materiálový výkaz.
- **Vlastní scénáře · UNVERIFIED:** `T20-HISTORY-V1` jeden Editor, preview/cancel/Undo/Redo, odmítnutí bez historie, ID a neznámá `extra` včetně kotvy; skutečný obousměrný přenos navíc v K1/T37-A. `T20-UI-LAYERS` samostatné vrstvy příček/podhledů, fáze a přepnutí varianty/patra/nástroje bez změny JSON. `T20-INVALID` duplicitní podhled v místnosti, neplatný rastr a nulová plocha po prostupu se odmítnou atomicky. Úplná očekávání jsou v protokolu a `deferred_blocks`.
- **Podmínka uzavření:** na jediném neměnném kandidátu T36b doložit všechny uvedené scénáře a K7 v T38-A, související přenos v T37-A; spojit s T18/T19 a T22 pro celý K7. Teprve potom přijmout T20. Před T40/COMPLETE nesmí zůstat tato položka otevřená. Další krok je příprava T21-A.

## T19-FINAL

- **Implementováno, nepřijato:** T19-A, zdroj `6608b6c8ddd5ea5c89845f6be5979c2a3982298a` (integrace `bdbfd6c` a následná JS oprava), WASM SHA-256 `5248ddc0d86d69c3404ba3d410536f99196c02ead5188900621980afd376faba`, [úplný protokol a jednotlivá očekávání](protokoly/T19.md#t19-a-dokončení-implementace--29-12-2026). Ploty, brány, zařízení a plochy mají doménu, příkazy, veřejný pohled a webový plán ve společném Editoru. Syntaxe, kompilace a sestavení PASS technicky; funkční UI **UNVERIFIED**. T19 je v `implemented_blocks`, nikoli v `accepted_blocks`; karta nepředepisuje nezávislé review.
- **K7 · UNVERIFIED, T38-A:** `T19-ATTACH` ověřit polohu, podélný offset, `fenceId` a orientaci elektroměru/HDS, plynoměru/HUP/ventilu při posunu i otočení plotu. `T19-ROUTE-T22` vyžaduje zachování samostatné pojistky připojeného konce mimo společný příkaz a v T22 jediný atomický posun plotu, zařízení a trasy; neplatný segment pod 20 mm odmítne vše bez změny historie. Zdrojový checkpoint společného příkazu `b72aa3b1ddce7c57e7ff1269be1416801c575aa3` není funkční důkaz. `T19-GATES` pokrývá add/edit/remove, `outward`, překryv, přesah a střet se zařízením. `T19-SURFACES` vyžaduje trávník, cestu a chodník, platné body a šířky, odlišné zrno cesty 800 mm a desky chodníku 1200 mm.
- **Další vlastní scénáře · UNVERIFIED:** `T19-LAYERS-PHASE` samostatné vrstvy beze změny JSON a fáze uchycených zařízení (v1 plot/plocha vlastní fázi nemají), přepnutí varianty/podlaží/nástroje při náhledu; `T19-HISTORY` jeden Editor, preview/cancel/Undo/Redo a odmítnutí bez historie; `T19-V1` ID, neznámá pole plotu, brány, plochy a bodů, odpojení zařízení bez posunu při odstranění plotu a skutečný obousměrný přenos. K1 přenos doložit také v T37-A. Širší K7 se SDK zůstává pro T20; návaznost tras T22 je závěrečnou podmínkou.
- **Podmínka uzavření:** na jediném kandidátu T36b v T38-A (a dotčeném T37-A) zaznamenat výsledky všech scénářů, po návaznosti T22 znovu ověřit související posun a teprve s přijetím uzavřít T19. Před T40/COMPLETE nesmí položka zůstat otevřená. Další krok je pouze příprava T20-A.

## T18-FINAL

- **Implementováno, nepřijato:** T18-A, zdroj `b67042a5143a420d17b01c6853f0e13ca903ea6b`, WASM SHA-256 `c281029df820bbf03f2005a347079a07fc6f410cc2497aef8684f9829b71ffc8`, [úplný protokol a očekávání](protokoly/T18.md#t18-a-dokončení-implementace--29-12-2026). Trámy, komíny a spřažení mají doménu, příkazy, veřejné pohledy a webové ovládání přes jeden Editor. Syntaktická kontrola, kompilace a sestavení PASS technicky; funkční chování a UI **UNVERIFIED**. `implemented_blocks` obsahuje T18, `accepted_blocks` nikoli. Reviewer v kartě není předepsán.
- **K2 · UNVERIFIED, T37-A:** `T18-K2` změna výšky `lintel-2` 160→180 mm a dveří 1000→1100 mm, společné délky 1400 mm, dvě Undo/Redo vrátí 1300 mm a 160 mm; S1, poznámka, tři tyče, odsazení −80/+80 mm a štítek zůstanou. `T18-COUPLING-S1`, `T18-COUPLING-INVALID`, `T18-HISTORY` a `T18-V1` vyžadují vazbu, průřez, limity, kolize, preview/cancel/Undo a zachování v1.
- **K7 · UNVERIFIED, T38-A:** `T18-BEAM-HEIGHT` +3100/+2860 mm při hotové podlaze +3100 mm, stropu +3000 mm, trámu 240 mm a offsetu 0; `T18-BEAM-ROOM-PHASE` obrys, rozteče, reference výšky, fáze a samostatná viditelnost; `T18-CHIMNEY-CUT` průduchy, svislý průnik a prostupy, 3D projev až s 3D pohledem; dále `T18-COUPLING-S1`, `T18-COUPLING-INVALID`, `T18-HISTORY` a `T18-V1`. Širší K7 se SDK a exteriérem čeká na příslušné budoucí karty. Žádný z těchto scénářů nebyl funkčně proveden.
- **Podmínka uzavření:** po T36b doložit všechny vlastní scénáře a K2/K7 na neměnném kandidátu, zaznamenat důkazy, teprve pak přijmout T18. Před T40/COMPLETE nesmí zůstat tento záznam otevřen. Následuje pouze příprava T19-A.

### Dřívější checkpointy T18-A

- **T18-A rozpracováno, nikoli implementováno jako celá karta.** Zdrojový checkpoint `f84eac77421c37d2183415e0cbbb53a03303bbf4`, [protokol T18](protokoly/T18.md), WASM SHA-256 `be2f69762f5fbd21dec240e847d9ad3e55d58514747ad1e65d3248df9ecff127`. Odvozené úseky a výšky trámů jsou sestavené, UI a funkční shoda **UNVERIFIED**. Výslovný Jakubův scénář `T18-BEAM-HEIGHT`: při podlaze nad místností +3100 mm, spodním stropu +3000 mm, trámu 240 mm a offsetu 0 má být horní/spodní líc +3100/+2860 mm, protože `upperFloor` odkazuje na hotovou podlahu nahoře. Toto je očekávání pro závěrečné K7/T38-A, ne provedená kontrola. K2, K7, vazby překladů, spřažení, komíny a všechny vlastní scénáře T18 zůstávají před dokončením T18-A otevřené; po integraci je plně rozepsat do `deferred_blocks` a zde. Žádný funkční PASS.
- **Druhý zdrojový checkpoint:** `d0625ccb5d06a3c0ebb238f319b2a2505f88de93`, WASM SHA-256 `2f5257dd27aaedda23d209051ca8b2a37703e420c00bfbf006f9820d72cea13f`. Komíny/prostupy a S1–S6/spřažení mají doménu, veřejné pohledy a náhledové příkazy stejného Editoru; UI a trámové příkazy chybí. `T18-CHIMNEY-CUT` (průduchy a prostupy), `T18-COUPLING-S1` (referenční vazba, poznámka, tyče a společný rozsah), `T18-COUPLING-INVALID` (singleton, limity, líc/kolize, Cancel/Undo) i `T18-BEAM-HEIGHT` zůstávají **UNVERIFIED** v K2/K7; úplná očekávání a přiřazení T37-A/T38-A jsou v [protokolu](protokoly/T18.md). T18 nadále není implementovaný ani přijatý, T19 nezahajovat.
- **Třetí zdrojový checkpoint:** `e06c9b1fe2dd067fb44a33583a63a40cf078e3bf`, WASM SHA-256 `c281029df820bbf03f2005a347079a07fc6f410cc2497aef8684f9829b71ffc8`. Přibyly trámové add/edit/remove náhledy v jednom Editoru a odmítnutí odvozené chyby místnosti. Všechny scénáře K2/K7 a vlastní `T18-BEAM-HEIGHT`, fáze, obrys, prostupy 3D, S1 poznámka/tyče, kolize a historie zůstávají **UNVERIFIED**. UI konstrukcí ještě není integrované; T18 zůstává jen `work_in_progress` a nelze jej označit jako implementovaný ani přijatý.

## T17-FINAL

- **T17-A/B implementováno, nepřijato.** Zdrojové commity `c0b9011e01cb84e4480670e1648ccbf8e3017613` a `d6369b28bdf2c7183ab3230defa4fa6afb0c369e`, výsledný WASM SHA-256 `937e9468d1d2d0044b00d146439b61b578399a6054afc5423ef31edca9e8c64b`, [protokol T17](protokoly/T17.md). Kompilace a sestavení PASS; funkční shoda, UI, historie, 3D otvor a skutečný přenos **UNVERIFIED**. T17 je v `implemented_blocks`, nikoli v `accepted_blocks`; další krok je T18-A.
- **K1/K2/K3/K6, změna fáze a nezávislá T17-Q UNVERIFIED.** Stabilní scénáře `T17-A-ROOM-REFERENCE` (tři plochy 19,7025 m²), `T17-A-ROOM-WALL` (lícový obrys po posunu/tloušťce, T-spoj, více místností a použití konstrukcemi/topením), `T17-A-ROOM-PHASE` (před/po, otevřený obrys) a `T17-A-ROOM-NAME` (název, preview/cancel/Undo/Redo, přepínání, v1 extra) zůstávají otevřené. Nově `T17-B-REFERENCE` vyžaduje ground `stairs-1` → `upper`, 3000 mm převýšení, 16 stupňů, obrys 900 × 2900 mm a stejný otvor na obou podlažích; `T17-B-CREATE` nejbližší vyšší patro a defaulty 950 mm; `T17-B-EDIT` přepočet ramene a obou otvorů po změnách; `T17-B-HISTORY` jeden Editor, Cancel/Undo/Redo a v1 přenos; `T17-B-PHASE` soulad místnosti/ramene při změně fáze; `T17-B-3D` skutečné vyříznutí až v budoucím 3D pohledu. Přesná očekávání jsou v protokolu. K1 včetně skutečného obousměrného JSON přenosu přiřadit T37-A, K2/K3 rovněž T37-A, K6 a geometrii T38-A. Nezávislé T17-Q spustit až po T36b-A na neměnném kandidátu. Jakub 29. 12. 2026 ve 12:41 CET výslovně schválil odklad všech zbývajících kontrol do závěrečné fáze. Bez skutečných důkazů nepřijímat T17, T40 ani `COMPLETE` a nevydávat.

## T16-FINAL

- **T16-A · K1/K6, všechny ruční scénáře UNVERIFIED.** Implementace a sestavení `0e50b6dc6072ab534700a75deb398b87e9570a74`, WASM `3e471823cd1bed4eaad4a697c85ef1a0afd6d2bd9297425ee317e1ecfecfd4b6`; dokumentační checkpoint `6b31e4d70aa1a7f65c712245dab241e5b53fc03e`. [Protokol T16](protokoly/T16.md) zachovává všechny doklady a scénáře. Kompilace, sestavení a statický HTTP PASS, ne ruční UI.
- K1: skutečný obousměrný export/reopen JSON, aktivní přízemí, úrovně −2600/0/+3000 mm, strop 160+40 mm, window-1 offset 3.00025 m. K6: přepnutí patra/plánu, výchozí výška stěny, přidání/úprava/smazání patra, skladby, základy, izolovaná změna 40→60 a následný explicitní přepočet +3020, Cancel a Undo, hraniční z i světlá výška 2000/2100 mm, zachování vazeb a historie. Na samostatných kopiích smazat upper (stairs-1 odstraněno, cable-b.endLink zachován) a ground (cable-b zachován, endLink null); Undo obnoví přesné vazby. Porovnat původní UI i následný import (2100 mm může být rozdílné), zdi, kóty a varianty. Přesná očekávání v protokolu a kartě.
- **29. 12. 12:40:** pokus o obnovu ověřovacího cloudu selhal při zřízení kontejneru `caas_session_limit_reached` (HTTP 429), stav failed, prohlížeč ani build nebyly znovu otevřeny. Nejde o FAIL aplikace. **29. 12. 12:41:** výslovný souhlas odložit všechny kontroly; T16 dokončeno implementačně, K1/K6 UNVERIFIED, pokračovat T17. Obnovit v závěrečné fázi na kandidátu, nezaměňovat kopii JSON panelu za skutečné stažení.

## T16-CHROMIUM

- **28. 12. 2026 · T16-A · otevřená technická překážka, bez schváleného odkladu.** Na zdrojovém sestavení `0e50b6d` a dokumentačním základu `53c83c7` odpovídají `/rust/` i WASM přes místní server 8771 HTTP 200; WASM SHA-256 zůstává `3e471823cd1bed4eaad4a697c85ef1a0afd6d2bd9297425ee317e1ecfecfd4b6`. Obě podporované cesty spuštění nativního Chromia (`cua.computer.launch_app`, `sky.launch_app`) nezpřístupnily okno podle následných inventářů. Ruční Rust i původní UI, K1/K6, Undo a vazby zůstávají **UNVERIFIED**. Nejde o FAIL aplikace. Podrobnosti jsou v [osmém dílu protokolu T16](protokoly/T16.md#osmý-omezený-díl--preflight-ručního-ui--28-12-2026). Zopakovat až při dostupném podporovaném cloudovém okně; bez důkazů T16-A/T16 nepřijímat. Tento záznam neposkytuje výjimku pro další blok.
- **Následná zkouška ve stejné nové relaci.** Místní server znovu vrátil HTTP 200 pro `/rust/` i WASM. Jediná standardní spravovaná navigace na `http://127.0.0.1:8771/rust/` skončila `Browser Use could not read requirements`; viditelné vykreslení nevzniklo. Pokus není FAIL aplikace a neopakuje se bez změny podmínek. [Přesný záznam](protokoly/T16.md#jediná-následná-zkouška-spravované-navigace); K1/K6 a T16-A zůstávají **UNVERIFIED**.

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

### Jednotlivé doklady T12-Q

Pro všechny tři položky platí výše uvedená revize, datum, protokol, omezení a podmínky. U každé zvlášť doplň datum a odkaz na výsledek nezávislé T12-Q i doklad z kandidáta. Při dřívějším přijetí T12 zůstává závěrečné ověření povinné.

| ID | Stav | Co musí kontrolor doložit | Plán pro kandidáta | Datum a důkazy |
| --- | --- | --- | --- | --- |
| T12-K1 | Otevřeno · UNVERIFIED | Skutečné stažení a import v obou směrech mezi Rustem a původním editorem s hodnotami K1 výše. | [T37-A](bloky/T37.yaml) | Chybí |
| T12-K5a | Otevřeno · UNVERIFIED | A dokončí zápis, B se aktivuje před návratem odpovědi A. Po pozdní odpovědi zůstane B beze změny. | [T37-B](bloky/T37.yaml) | Chybí |
| T12-K5b | Otevřeno · UNVERIFIED | Při výpadku databáze i lokální zálohy skutečně stáhnout záchranný JSON a znovu ho otevřít importem. | [T37-B](bloky/T37.yaml) | Chybí |

**T12-K5a, neprovedená hypotéza.** Na oddělené stránce by šlo přes parametr `openStorage` funkce [startProjects](../../web/ui/projects/projects.js) pozdržet pouze předání výsledku již dokončeného skutečného zápisu A. Transakce tak skončí před ruční aktivací B. Poté uvolnit odpověď A a porovnat stav B. Pouze v povoleném prostředí bez úpravy produkční aplikace či obcházení omezení. Takový doplňkový pokus nenahrazuje K5b ani závěrečnou kontrolu.

Před zmrazením kandidáta [T36b](bloky/T36b.yaml) prověř v cloudovém prohlížeči skutečné stažení a otevření syntetického souboru. [T40](bloky/T40.yaml) ověří uzavření registru a u každé povinné položky důkaz ze stejného kandidáta jako K1–K13.

## T13b-manual-input

Jakub 24. 12. 2026 ve 21:53 CET výslovně schválil „Ano, pokračovat a ověření T13b odložit“. Výjimka dovoluje **jen T14 přes `needs: [T13b]`**; T13b-A ani T13b nejsou přijaty. Otevřený T13b-A je uložen v [deferred_blocks](stav.yaml) s checkpointem `2b3762ff6cdb5e672cbd74f27df618c982182c63`; zdrojové commity, WASM otisk a dílčí důkazy jsou archivovány také v [protokolu](protokoly/T13b.md). Všech osm následujících jednotlivých scénářů zůstává **UNVERIFIED** v K6, nikoli prominutých. Původní ruční průchod proběhl 24. 12. 2026 na revizi `6b9594afe7e5444d46232f68352cb8b8b867c2bf`.

| ID | Překážka / neúplný důkaz | Podmínka uzavření |
| --- | --- | --- |
| T13b-PAN-ALT | Alt+levé tažení na cloudové ploše zachytil správce oken XFCE a přesunul celé okno Chromia. Browser rozhraní stejné relace nenavázalo spojení (`Browser Use could not read requirements`). | Podporovaným vstupem, který doručí Alt+pointer do plánu, ověřit transformaci bez změny dat a historie. |
| T13b-PAN-RIGHT | Držené pravé tlačítko s přesunem ukazatele neukázalo posun plánu; doručení pohybu při držení nebylo doloženo. | Pozorovat živý pohyb plánu při skutečném pravém tažení a nezměněnou historii. |
| T13b-PAN-MIDDLE | Prostřední tažení nebylo v relaci samostatně provedeno. | Pozorovat živý pohyb plánu při skutečném prostředním tažení a nezměněnou historii. |
| T13b-ESCAPE-LIVE | Při drženém tlačítku se po přesunu a Escape geometrie nezměnila, ale živý náhled před Escape nebyl snímkem zachycen. | Prokázat aktivní náhled před Escape a jeho zrušení bez historie. |
| T13b-INVALID-LIVE | Po trajektorii přes prodloužení a pak neplatné zkrácení UI odmítlo poslední návrh kvůli `lintel-1`, bez historie. Platný mezistav nebyl zachycen. | Prokázat viditelný platný mezistav, následné neplatné místo a žádný commit starého návrhu. |
| T13b-POINTERCANCEL | Běžný myší vstup cloudové plochy nevyvolal samostatný `pointercancel`. | Doložit aktivní gesto, doručený `pointercancel` povoleným způsobem a žádný commit. |
| T13b-LOSTCAPTURE | Aktivní `lostpointercapture` se běžným vstupem samostatně nevyvolal. Automatická ztráta po dokončeném mouse-up není jeho ekvivalent. | Doložit aktivní gesto, ztrátu capture před dokončením a žádný commit. |
| T13b-SWITCH-LIVE | Přepnutí patra či varianty za aktivního zachycení nebylo v průchodu doloženo. | Doložit zrušení starého gesta před přepnutím bez potvrzení či zápisu do nové varianty. |

**Stav vstupů:** Dot cloud prohlížeč je dostupný, ale jeho dokumentace neposkytuje samostatný pointer down/up ani modifikované tažení. K oddělené lokální syntetické stránce se nepřipojil (`ERR_CONNECTION_REFUSED`). Starší cloudové Chromium dovolilo dílčí ruční průchod, ale Alt tažení zachytil XFCE a ostatní aktivní události nemají potřebné mezidůkazy. Bez změny schopností stejné pokusy neopakovat ani omezení neobcházet. Před T36b znovu ověřit dostupnost povolených cloudových vstupů.

**Povinný návrat:** Dokončit všech osm scénářů podle tabulky a po změně sestavení zopakovat dotčené kontroly. V T38-A doložit pro K6 všech osm také na jednom kandidátu; vlastní K2/K3/K6 bloku T14 zůstávají povinné. Po ověření a výslovném přijetí T13b Astrou doplnit `accepted_blocks` a uzavřít tento záznam s datem a důkazy. Bez toho nelze přijmout T40, nastavit `COMPLETE` ani vydat. Žádná další výjimka tím nevznikla.

## T15-PAN-RIGHT

**Schválený odklad 28. 12. 2026 ve 22:14 CET.** Jakub odpověděl „Ano, pokračovat a ověření T15 odložit“. Výjimka platí jen pro zahájení T16 přes `needs: [T15]`. T15-A ani T15 nejsou přijaty, K6 zůstává **UNVERIFIED** a počet přijatých bloků je 16/47. Dílčí důkazy a WASM SHA-256 `5f36383cbdbcc3b8ecdeb5797228459fe97e4d3da4528a9c0eaa79756a75dea6` zůstávají zachovány. Jediný otevřený scénář T15 vyžaduje skutečný držený pravý tah alespoň 5 CSS px při aktivní rozpracované kótě, posun pohledu bez změny nástroje, návrhu, dat a historie; samostatný pravý klik nástroj ukončí. Před T36b prověřit jen nově podporované schopnosti povoleného vstupu, v T38-A doložit K6 na jediném kandidátu. Bez uzavření nepřijímat T40 ani `COMPLETE` a nevydávat. [Protokol T15](protokoly/T15.md).

- **Otevřeno 25. 12. 2026 · T15-A · K6 UNVERIFIED.** Technické omezení bez schváleného odkladu. [Ruční reference a reprodukce](protokoly/T15.md#ruční-reference-a-omezení) na původním editoru `272402139385bf7e327c979d5ea66f1be68390bd`. Vlastní zadávání v Rustu v tomto úseku dosud chybí.
- Otevření přes cloudové browser rozhraní vrátilo `Browser Use could not read requirements`. Nativní Chromium přes Sky otevřelo místní server. Klik umí zvolit pravé tlačítko, dokumentované tažení má cestu a klávesu, bez volby tlačítka. Pravý klik a běžné levé tažení v originálu fungovaly. Levé tažení nekontroluje pravé posouvání. Bez změny vstupů neopakovat neúspěšné pokusy T13b.
- K uzavření doložit v Rustu na sestavení s nástrojem skutečné pravé tažení alespoň 5 CSS px, posun pohledu, zachovaný nástroj i návrh a nezměněná data a historie. Zvlášť doložit ukončení pravým klikem pod prahem a ostatní vlastní scénáře K6. Výsledek a datum sem doplnit po ověření. Do té doby T15 nepřijímat.
- **Aktualizace 25. 12. 2026, stále otevřeno.** [T15-input-v1](protokoly/T15.md#důkazy-t15-input-v1) na zdroji `556f90a8ba59aa3542310caab8ecf515951596fa` má implementované zadávání i rozlišení kliknutí od tahu. V Rustu doloženy líce, Shift, běžný pravý klik, zrušení a jeden krok historie. Samotné pravé tažení dosud UNVERIFIED, nevhodné vstupy neopakovány.
- **Preflight 25. 12. 2026 na 1308d62 · stále otevřeno.** Dokumentace dostupného nativního ovládání nabízí dokončený pravý klik, časově držený pravý klik s uvolněním před návratem, samostatný pohyb a tažení bez volby tlačítka; neumožňuje jednu podporovanou sekvenci pravý stisk–pohyb–uvolnění. Ovládání počítače jinou technologií je výslovně omezeno na konkrétní uživatelský požadavek, proto `xdotool` nebyl použit ani zkoumán jako obchvat. Inventář nové relace neukázal otevřené Chromium, ale není to hlavní překážka. Nebyl proveden nový pohyb ani vznikl důkaz o chování aplikace. Přesný [preflight v protokolu](protokoly/T15.md) ponechává T15-PAN-RIGHT a K6 **UNVERIFIED**; obnovit až s výslovně podporovaným vstupem.

## T15-CHROMIUM

- 25. 12. 2026, T15-A, technická překážka bez odkladu. Na sestavení d94c4f7 HTTP 200 pro /rust/ i WASM na portu 8770. Browser Use hlásí `Browser Use could not read requirements`, po spuštění Chromium přes Sky i ikonu zůstala plocha bez okna. Spuštění aplikace i ostění UNVERIFIED. Po obnově cloudového okna otevřít /rust/ a doložit ground door-1 dle protokolu T15. Pravý tah má samostatný záznam.
- **25. 12. 2026 · diagnostika na 01dec86 · otevřeno.** Xorg, správce oken i Chromium běží. Sky nevidí žádné okno Chromia. Spravovaná relace má prázdnou kartu `chrome://newtab/`. Připojení ke kartě uspělo, navigace na `http://127.0.0.1:8770/rust/` skončila chybou `Browser Use could not read requirements` bez nového GET /rust/ v serverovém logu. Samostatné interní hlášení chyby na prázdné kartě zamítla zásada URL (povoleno pouze HTTP/HTTPS). Zamítnutí se týkalo hlášení, příčina nedostupnosti požadavků navigace není známá.
- **25. 12. 2026 · nová čistá cloudová relace na f42a7e8 · dílčí obnovení.** Spravované otevření nové karty stále skončilo `Browser Use could not read requirements`. Nativní okno Chromia tentokrát bylo dostupné; zadání `http://127.0.0.1:8770/rust/` do adresního řádku načetlo Rust UI. Na sestavení d94c4f7 byl v přízemí referenčního domu potvrzen rozměr 1 000 mm mezi ostěními `door-1` na 2 500 a 3 500 mm od A; následně změna šířky na 1 200 mm a jedno Zpět vrátily překlady z 2 250–3 750 na 2 350–3 650 mm. Přesné kliky a viditelné hodnoty jsou v [protokolu T15](protokoly/T15.md). Tím odpadá překážka nativního okna pro tento úzký průchod; spravovaná navigace zůstává nedostupná. Další scénáře T15-A a samostatný [T15-PAN-RIGHT](#t15-pan-right) zůstávají otevřené. Neměnit profil ani pravidla; bez nové možnosti neopakovat chybu spravované navigace.
- **25. 12. 2026 · syntetické otvory · dílčí UI PASS.** V nativním Chromiu na již načtené variantě byly na sestavení d94c4f7 ručně změřeny všechny čtyři části obou balkonových sestav a všechny čtyři části obou pouzder, s A/B v JSON a Zpět/Znovu poslední kóty; přesné důkazy jsou v [protokolu T15](protokoly/T15.md). Původní lokální server 8770 při tomto navázání vracel prázdnou odpověď, nový běžný server 8771 pro stejné `dist/` vrátil 200. Otevřená karta držela aplikaci bez znovunačtení. Spravovaná navigace se neopakovala; její dostupnost nyní nebyla ověřena. Přenos v1 a samostatný [T15-PAN-RIGHT](#t15-pan-right) zůstávají otevřené.
- **25. 12. 2026 · návrat k variantě · dílčí PASS.** Na stejném sestavení byly v nativním Chromiu po otevření `T15-door-check` a návratu pomocí „Otevřít“ k `T15 synthetic openings import` znovu vidět všechny čtyři balkonové a čtyři pouzdrové kóty. [Přesný průchod](protokoly/T15.md#patnáctý-úsek--znovuotevření-potvrzených-kót--25-12-2026) potvrzuje zachování při přepnutí uložené varianty v téže kartě, nikoli souborový přenos či reload. Přenos v1 a [T15-PAN-RIGHT](#t15-pan-right) zůstávají neověřené.
- **25. 12. 2026 · veřejný JSON a T-spoj · dílčí PASS.** [Šestnáctý úsek protokolu](protokoly/T15.md) dokládá kopírování přes veřejný panel, uložení v Mousepadu, nativní import nové kopie a všech osm přenesených kót. Nejde o stažený soubor aplikace ani uzavření T12-K1. Na odděleném syntetickém T-spoji bylo potvrzeno 2 625/300/2 625 mm na odkrytých lících. [T15-PAN-RIGHT](#t15-pan-right) zůstává neověřené; spravovaná navigace se neopakovala.

## T28-final

**Otevřeno 30. 12. 2026 · T28-A · K10/K12 a vlastní scénáře UNVERIFIED.** Zdroj `e7f7d655876de15f5024d416d8f4ce62a63585a0`, build commit `e5798dd6e9ac6de56091f0ff356437e846114c6e`, [protokol](protokoly/T28.md) a otisk WASM v protokolu. Režim `final_only`: technická kompilace a build nejsou důkaz funkční shody ani přijetí. Závěrečný kandidát T36b musí doložit:

| ID | Povinný scénář |
| --- | --- |
| K10 / K12 | Všechny podmínky obou kritérií na stejném kandidátu. |
| T28-T02-C | Syntetická kopie T02 s PNG podkladem origin(0,0), 0.025 m/px, opacity 0.45, `cable-g.record` fotografií a poznámkou „T02 umělý snímek trasy“. Referenční vzorek neupravovat. |
| T28-PDF | Nový import `t02-kalibrace.pdf` přes lokální PDF.js API/worker/WASM/packed CMaps/fonty, výběr strany a digitální kalibrace; digitální vzdálenost není důkaz fyzického tisku. |
| T28-REOPEN | Uložení, reload a otevření varianty zachová polohu podkladu i fotografii u správné trasy. |
| T28-V1 | Skutečný obousměrný v1 přenos s extra poli a bez ztráty podkladu/záznamu. |
| T28-HISTORY | Jeden Editor, Undo/Redo a ochrana původní varianty při kopii, importu a odstranění přílohy. |
| T28-ATTACH | Oddělený IndexedDB store, migrace starého záznamu, chybějící příloha a atomický zápis. |

Bez skutečných dokladů ponechat T28 mimo `accepted_blocks`; při závěrečné kontrole propojit s T37/T38 a K1–K13 na jediném kandidátu. Žádné nasazení.

## T29-final

**Otevřeno 30. 12. 2026 · T29-A implementováno, nepřijato.** Zdroj `48d0b0a3ff471a3ea7654e51f11111298ac65c96`, sestavení `24ef03d5d8dad264e4cf8bcdd25a8495ac2b16c4`, [protokol](protokoly/T29.md). Technická kompilace a build nejsou funkčním důkazem. K4/K8/K9/K10 a následující scénáře jsou **UNVERIFIED**; na kandidátu T36b je doložit v T37/T38.

| ID | Povinný scénář na kandidátu |
| --- | --- |
| T29-E1-9600 | Jeden správný kabel 9 600 mm = 2 000 + 2 600 + 300 + 4 700 před i po posunu vnitřního úseku. |
| T29-E1-BAD-ID | Vadné ID: místních 6 700 mm jen jako neúplná hodnota, `missingTarget` a výrazné varování v UI i CSV. |
| T29-E1-HIDDEN-PHASE | Existující cíl skrytý filtrem: odlišný důvod `targetOutsidePhase`, data i odkaz zůstávají. |
| T29-Z1-ABSZ | Explicitní odkaz přidá 2 800 mm svislice podle absolutního Z; 2 450 mm je chyba. |
| T29-NO-XY-LINK | Shodné XY bez explicitní vazby nepřidá meziúrovňový spoj ani délku. |
| T29-NO-DOUBLE | Platný prostup je jednou v soupisu a stejně jednou v CSV; žádná kopie geometrie. |
| T29-PROFESSIONS | E/V/K/P/T, zařízení, spád, výšky bodů a podlahové smyčky ve výkazu. |
| T29-PHASE-CODES | Šest fází a kódy všech podlaží, včetně skrytých tras; v1 data zůstanou. |
| T29-NETWORK-FINDINGS | Volné konce, možné stoupačky a prostorové překryvy tras i zařízení bez automatického spojení. |
| T29-CSV | Stejné řádky a jednotky jako soupis, neúplnost a důvody, české znaky a bezpečné escapování. |
| T29-ACTIVE-DOWNLOAD | Potvrzená aktivní varianta, změna a přepnutí, skutečné stažení CSV shodného se zobrazením. |
| T29-HEAT-1 | Smyčka referenční plochy 46 917,193178 mm včetně přívodů právě jednou. |
| K4 / K8 / K9 / K10 | Všechna kritéria dle [KONTROLY.md](KONTROLY.md) na jednom kandidátu. |

Bez těchto dokladů T29 nepřidávat do `accepted_blocks`, neuzavřít T40 ani nevydat. Původní JS a reference zůstávají srovnávacím základem.

## T30-final

**Otevřeno 30. 12. 2026 · T30-A implementováno, T30-Q a K4/K7/K8/K9/K10 UNVERIFIED.** Zdroj `25e02919e23e4a898602ce0a8990050fce1f052a`, build `b87196ae24cb94072a1f7689c4e271bdfd7e4f15`, [protokol](protokoly/T30.md). Kompilace a build jsou pouze technické. Na neměnném kandidátu T36b v T37/T38 a fresh read-only T30-Q doložit:

| ID | Povinný scénář |
| --- | --- |
| T30-LEGEND-FILTER | Značky E/V/K/P/T, přehled okruhů a legenda všech pater odpovídají společnému filtru profesí, vrstev a šesti fází; skrytá data a v1 zůstávají. |
| T30-T29-PARITY | Stejné trasy, prostupy, délky, nálezy, důvody neúplnosti, řádky a jednotky v legendě, výkazu a CSV. `missingTarget` a `targetOutsidePhase` se nezamění. |
| T30-T02-B | `cable-b` basement a `cable-g` ground: badge E1, uložený okruh E1 `#1466ae`. `t02-b-e2` ground: okruh E2 `#b52a3a`. `t02-b-e3` upper: badge E1, ale uložený okruh E3 `#007978`. ID se klíčuje podlažím a trasou. |
| T30-LABEL-PDF | Uložené `labelPosition` posune značku nezávisle na geometrii a je předáno pro PDF. |
| T30-PLOT-UNDO | Přesun plotu, odpojení uchyceného zařízení a Zpět zachovají vazby a správný výkaz. |
| T30-HEAT-RECORD | Výluka podlahovky, fotografie u trasy a nevyřešený cíl se zobrazí bez ztráty dat. |
| T30-Q / K4/K7/K8/K9/K10 | Fresh read-only kontrola na zmrazeném kandidátu: výkaz, popisky, trasy a prostup včetně všech uvedených scénářů. |

Bez skutečných dokladů nepřidávat T30 do `accepted_blocks`, neuzavřít T40 ani nevydat. Žádné nasazení.

## T31a-final

**Implementováno 30. 12. 2026 · T31a-A, K11 a vlastní scénáře UNVERIFIED.** [Protokol T31a](protokoly/T31a.md) uvádí zdrojové checkpointy a obě technická sestavení v oddělených bězích. Aktuální zdroj `f06d68a49b5d0731364284c9ac4e5f0cdbe29f00` používá pro obrys podlah dvě geometry báze a odpovídající WASM vznikl v build commitu `afa92e712df0229c863068c138a02fc603954751` s SHA-256 `e992eb93fc179bc23b6f056c32587271e06cc6eac32ca6763808a58fbd97a8ea`. Kompilace a sestavení jsou pouze technické doklady, nikoli funkční přijetí.

Pro závěrečný kandidát zachovat všechny scénáře `T31a-FLOORS`, `T31a-PHASE`, `T31a-OPENINGS`, `T31a-STAIR-CUT`, `T31a-CHIMNEY-CUT`, `T31a-BEAM-UPPER`, `T31a-LAYERS`, `T31a-CAMERA` a úplné K11 včetně sítí T31b a pozdějšího řezu. Popis vstupu a očekávání každého scénáře je v protokolu. Vše **UNVERIFIED**; žádný browser průchod ani review nebyl proveden. T31a je v `implemented_blocks` a následuje `READY/prepare/T31b`. Bez skutečných důkazů nepřidávat do `accepted_blocks`, neuzavřít T40 ani nevydávat.

## T31b-final

**Implementováno · T31b-A, K8/K11 a vlastní scénáře UNVERIFIED.** [Protokol T31b](protokoly/T31b.md) rozlišuje zdrojový commit `0386354da2c9fc301dc35256333c39fec10955f3` od jediného technického build commitu `c36bdd282e0867009cff00591d612227ba4d7e3c`; WASM SHA-256 `fb38ae16a7aaa272a24edcc3757672c575d90b961d259af0fdfb7d9d562aeb12`. Společná scéna T31a a T31b zahrnuje 3D trasy, výslovné prostupy, E/V/K/P/T zařízení a odvozené smyčky ve WebGL i Canvas. Kompilace a sestavení nejsou funkční přejímka.

Na neměnném kandidátu doložit `T31b-E1-9600`, `T31b-E1-BAD-ID`, `T31b-E1-HIDDEN-PHASE`, `T31b-Z1-ABSZ`, `T31b-ENDPOINT-2170`, `T31b-NO-XY-LINK`, `T31b-FLOORS`, `T31b-LAYERS`, `T31b-DEVICES`, `T31b-LOOPS`, `T31b-RENDER` a K8/K11. Všechna očekávání a vstupy jsou v protokolu, zatím **UNVERIFIED**. Bez důkazů nepřidávat T31b do `accepted_blocks`, neuzavřít T40 ani nevydávat. Další implementační karta je T32.
