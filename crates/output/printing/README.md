# printing

Měřítko, skladba listů a příprava jednotlivých PDF stránek.
Geometrii řezu dodává `views`, obsah soupisů poskytuje `reports`. V měřítku 1 ku 50 odpovídá 6 000 mm délce 120 mm na vytištěném listu.

První karta je [T03a](../../../docs/rust/bloky/T03a.yaml).

T32: `sheets::assemble(project, filters, denominator)` vytváří pro každé podlaží
půdorys, konstrukce a profese v tomto pořadí. Přijímá tentýž potvrzený
`WorkingProject` a `layers::Request` jako pohledy T31b. Obsah uchovává rozměry
v mm; `scale.rs` je jediným zdrojem převodu na papír. Profesní list obsahuje
T30 legendu všech pater a typy značek zvoleného podlaží. Sestava zatím neurčuje
vzhled, rozvržení, dělení ani PDF.

T33: `section::assemble(project, request)` vrací samostatný řez A–A ze
stavební scény T31b. Modelové souřadnice zůstávají v mm, rozměr na papíře
počítá pouze `scale.rs`. Řez není součástí sady základních listů T32 a
nezavádí PDF ani dělení.

T35 převádí jednotlivé listy T32 a samostatný řez T33 do souřadnic papíru
v `pdf/`. Modelové mm na papírové mm převádí výhradně `scale::paper_length`.
Webový export z nich vytváří stránky A4–A0 se skutečným PDF MediaBox, legendou
a popisovým polem. Dělení velkého listu zůstává pro T36a.
