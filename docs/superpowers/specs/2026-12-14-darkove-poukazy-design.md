# Elektronické dárkové poukazy – návrh

> **Historický dokument.** Zachycuje stav před implementací a dál se
> neaktualizuje. Kde se liší od kódu, platí kód a `CLAUDE.md`.

Stav: návrh, 2026-12-14. Rozhodnutí z brainstormingu (Q1–Q30) jsou odsouhlasená
Michalem, pokud není u bodu uvedeno „volba stavitele“. Odpovědi na otázky
z kontroly návrhu (role na `/platby`, kdo ruší poukaz, uchování
nezaplacených objednávek, dodání) jsou volby Clauda – Michal pracoval
mimo a nechal menší rozhodnutí na něm.

## Proč

Pedikérka dnes prodává papírové poukazy jen osobně v provozovně. Online prodej
má umožnit koupit poukaz bez cesty do provozovny – kupující dostane PDF, které
vytiskne nebo ukáže na mobilu. Platební brána nedává smysl (poplatky, malé
objemy, banka bez API), proto platba převodem s ručním potvrzením.

## Cíle

- Kupující si na webu objedná poukaz na libovolnou částku, zaplatí převodem
  a po potvrzení platby dostane PDF poukazu e-mailem.
- Majitel účtu (provozovatel, ne pedikérka) potvrzuje došlé platby na vlastní
  stránce jedním klepnutím.
- Poukaz nejde zkopírovat a uplatnit dvakrát: unikátní kód + QR, uplatnění se
  eviduje v DB.
- Pedikérka v provozovně poukaz naskenuje v admin appce (nebo zadá kód ručně)
  a uplatní ho.

## Ne-cíle

- Platební brána, automatické párování plateb z banky.
- Zůstatky / postupné čerpání (poukaz je jednorázový).
- Poukaz na konkrétní službu, poukaz zaslaný přímo obdarovanému, věnování.
- Placení rezervace poukazem online – rezervace zůstává beze změny.
- Automatické daňové doklady.
- Evidence starých papírových poukazů bez kódu (uplatňují se jako dosud).
- Správa uživatelů v UI.

## Anti-cíle (selhání, i kdyby to technicky fungovalo)

- Poukaz jde uplatnit bez zaplacení nebo opakovaně.
- Na poukazu nebo v e-mailu se zákazníkovi ukazuje admin subdoména.
- Majitel účtu s rolí „platby“ se dostane k rezervacím a klientům
  (osobní údaje), nebo projde admin server actions.
- PDF je na mobilu nečitelné nebo se špatně tiskne (tmavé pozadí).

## Omezení

- Provozovatel je OSVČ (`OPERATOR_INFO` v `lib/business-info.ts`), předpoklad
  **neplátce DPH** (Q10). Kdyby byl plátce, je potřeba znovu otevřít DPH
  u poukazů.
- Prodej na dálku spotřebiteli -> 14 dní na odstoupení bez udání důvodu
  (výjimka pro služby na konkrétní termín se na poukaz bez termínu nevztahuje).
- Vercel (Node runtime, `fra1`), Neon Postgres, Prisma, Resend, Auth.js
  (JWT, credentials) – nic nového z infrastruktury.
- Bankovní účet: existující env `NEXT_PUBLIC_BANK_PREFIX`, `_ACCOUNT`, `_CODE`
  (už je používá `components/admin/qr-payment.tsx`).
- E-mail majitele pro upozornění: nová env `VOUCHER_PAYMENT_NOTIFY_EMAIL`
  (hodnota jen ve Vercelu, ne v repu).

## Varianty, které jsme zvažovali

- **Platba:** brána (GoPay/Comgate – poplatky, smlouva) × automatické párování
  přes bankovní API (jen Fio, přechod banky nepřichází v úvahu) ×
  **převod s ručním potvrzením** (vybráno – nulové náklady, objemy jsou malé).
- **Uplatnění:** veřejná URL, která přihlášené pedikérce ukáže tlačítko
  „Uplatnit“ × **skener v admin appce** (vybráno). Důvod: na iOS má appka
  přidaná na plochu oddělené cookies od Safari, systémový fotoaparát otevře
  odkaz v Safari, kde pedikérka přihlášená není.
- **Adresa v QR:** `admin.pedikurakralovice.cz/poukaz/KOD` ×
  **`www.pedikurakralovice.cz/poukaz/KOD`** (vybráno – admin subdoména se
  zákazníkům neukazuje, veřejná stránka nepotřebuje přihlášení).
- **Přístup majitele:** tajný token v URL × **vlastní přihlášení s rolí**
  (vybráno – stránka mění data a ukazuje osobní údaje).
- **QR platba:** externí Paylibo (jako v adminu) × **SPAYD generovaný
  v aplikaci** (vybráno – e-mailoví klienti blokují externí obrázky, bez
  závislosti na cizí službě).

## Rozhodnuto

### Poukaz

- **Hodnota** (Q1): libovolná částka v Kč, min. 300, max. 2000, krok 50.
- **Jednorázový** (Q2): uplatní se celý najednou. Služba dražší -> klient
  doplatí; levnější -> rozdíl se nevrací (uvedeno v podmínkách).
- **Platnost** (Q3): 12 měsíců od potvrzení platby, zaokrouhleno na konec
  měsíce. Admin může prodloužit.
- **Kód** (Q16): vzniká až při potvrzení platby. Formát `NVC-XXXX-XXXX`,
  abeceda `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (bez 0/O/1/I/L), náhodný přes
  `crypto.randomInt`, unique v DB (při kolizi vygenerovat znovu).
  Ruční zadání: bez ohledu na velikost písmen, s pomlčkami i bez.
- **QR v PDF** vede na `https://www.pedikurakralovice.cz/poukaz/<KOD>`. Tahle
  adresa je **trvalá** – první poukaz už je v oběhu.
- **Stavy:** objednávka `čeká na platbu` -> `zaplaceno` (vznikne poukaz) nebo
  `zrušeno` (nezaplaceno / vráceno). Poukaz: `platný`, `uplatněný`,
  `zrušený`; `propadlý` je odvozený z data platnosti, ne uložený stav.

### Nákup (web)

- **Stránka** `/darkovy-poukaz` (Q13), odkaz v navigaci webu, v ceníku a krátká
  sekce na homepage.
- **Formulář** (Q14): částka, jméno, e-mail, telefon (nepovinný), souhlas
  s obchodními podmínkami (checkbox). Ochrana (Q12): Turnstile + max. 3
  nezaplacené objednávky na e-mail.
- **Po odeslání** (Q5): stránka s platebními údaji – číslo účtu, částka,
  variabilní symbol, QR platba. Totéž v e-mailu kupujícímu.
- **Variabilní symbol** (Q15): rok + pořadové číslo, např. `2026001`
  (pořadí v rámci roku, unique).
- **QR platba** (Q25): SPAYD řetězec
  (`SPD*1.0*ACC:<IBAN>*AM:550.00*CC:CZK*X-VS:2026001*MSG:Darkovy poukaz`)
  převedený knihovnou `qrcode` na obrázek; v e-mailu inline příloha
  přes `cid:` (logo e-mailu se načítá z absolutní URL, QR je ale
  pro každou objednávku jiný). IBAN se dopočítá z prefixu/čísla/kódu banky. Admin QR (Paylibo)
  zůstává beze změny.
- **Vypínač** (Q27): `lib/vouchers-enabled.ts` (`VOUCHERS_ENABLED`, zpočátku
  `false`) – stejný vzor jako `BOOKING_ENABLED`: při `false` `proxy.ts`
  přesměruje `/darkovy-poukaz` na `/` a všechny odkazy na nákup jsou skryté.
  Veřejná stránka `/poukaz/KOD` funguje vždy (první poukaz už existuje).

### Potvrzení platby

- **Majitel účtu** = nový `AdminUser` s rolí `payments` (Q7, Q21), založený
  jednorázovým skriptem (Q30). Přihlásí se na běžném admin loginu, po
  přihlášení jde na `/platby`; proxy mu všechny ostatní admin cesty zablokuje
  (přesměrování na `/platby`). Admin server action volaná rolí `payments`
  přesměruje na `/platby` (ne na `/login` – jinak smyčka).
- **`/platby`** (mobile first, majitel ji používá z mobilu): čekající
  objednávky (VS, částka, jméno, datum) s tlačítkem „Platba dorazila“; u
  zaplacených poukazů akce „Zrušit a vrátit peníze“ (Q9, peníze vrací majitel
  ručně). Bez odkazu z admin navigace.
- **Převod potvrzuje jen majitel** (Q29). `/platby` je jen pro roli
  `payments` – admin (pedikérka) tam nesmí, proxy ji vrátí na `/kalendar`.
  Obnovení zrušené objednávky a „Zrušit a vrátit peníze“ u poukazů
  zaplacených převodem dělá taky jen majitel.
- **Pedikérka** (Q28) vidí čekající objednávky v sekci Poukazy jen pro čtení
  a má akci **„Zaplaceno v provozovně“** (potvrzovací dialog) pro kupujícího,
  který objednal online a zaplatil hotově/kartou osobně. Ukládá se způsob
  platby (`transfer` / `in_person`) a kdo potvrdil.
- **Nezaplacené objednávky** (Q6) se po 14 dnech automaticky zruší – denní
  cron (rozšířit `morning-reminders`, nebo nový denní cron). Když platba
  dorazí po zrušení, majitel objednávku obnoví a potvrdí (akce na `/platby`
  u zrušených za posledních 30 dní).

### E-maily a upozornění

Odesílatel `EMAIL_FROM`, šablony v `emails/` stejným stylem jako potvrzení
rezervace.

| Kdy | Komu | Obsah |
|---|---|---|
| Nová objednávka | kupující | poděkování, platební údaje, QR platba, odkaz na podmínky |
| Nová objednávka | majitel (`VOUCHER_PAYMENT_NOTIFY_EMAIL`) | VS, částka, jméno, odkaz na `/platby` |
| Platba potvrzena | kupující | poukaz v příloze (PDF), kód, platnost, odkaz na `/poukaz/KOD` |
| Platba potvrzena | pedikérka (push) | „Prodán poukaz 550 Kč“ |
| Zrušeno – nezaplaceno (Q26) | kupující | „Objednávka zrušena – platba nedorazila“ |
| Zrušeno – vráceno (Q26) | kupující | „Poukaz zrušen, peníze jsme vrátili“ |

Bez připomínky před automatickým zrušením.

### PDF poukazu

- A5 na výšku, světlé pozadí `#fcf8f3`, text `#322025`, logo z
  `public/logo-light.svg` přebarvené na hnědou, Fraunces italic + Montserrat,
  měděná linka. Pořadí: logo, „dárkový poukaz“, linka, „v hodnotě“ +
  „platný do“ vedle sebe, QR 40 mm, kód, věta „Poukaz předložte vytištěný
  nebo na mobilu.“, kontakty dole.
- Předloha: `docs/superpowers/specs/2026-12-14-darkove-poukazy-predloha.pdf`
  (první vydaný poukaz) – rozložení zopakovat, aby znovu stažený poukaz
  vypadal stejně. Jeho QR obsahuje přesně
  `https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6` (velká písmena,
  s pomlčkami).
- Generuje se na serveru (volba stavitele: `@react-pdf/renderer`, fonty jako
  soubory TTF v repu). Stejné PDF pro e-mail, stažení i ruční vydání.

### Veřejná stránka poukazu

- `www.pedikurakralovice.cz/poukaz/[kod]` (Q18): hodnota, platnost, stav
  (platný / uplatněný / propadlý / zrušený), tlačítko „Stáhnout PDF“ (Q17)
  jen u platného, odkaz „Objednat se“. Bez data uplatnění a bez údajů
  kupujícího. Neexistující kód -> „Poukaz nenalezen“ (status 404).
- `noindex` + `Disallow: /poukaz/` v `app/robots.ts`. V sitemapě ne.
- Kód v URL normalizovat (velká písmena) stejně jako ruční zadání.

### Admin – sekce Poukazy

- Nová položka admin navigace **Poukazy** (Q20), pro roli `admin`.
- Seznam poukazů a objednávek se stavy, hledání podle kódu / jména / VS.
- **„Naskenovat“**: kamera v appce, knihovna na čtení QR (volba stavitele).
  Ze skenu se vezme kód z URL; obrazovka umí i ruční zadání kódu.
- Detail poukazu: stav, hodnota, platnost; akce **Uplatnit** (uloží datum),
  u propadlého varování + „Uplatnit i tak“ (Q19), **Prodloužit platnost**,
  **Stáhnout / poslat PDF**.
- **Ruční vydání** (Q11): poukaz prodaný v provozovně – zadá částku,
  volitelně jméno/e-mail kupujícího, vznikne rovnou zaplacený poukaz
  (`in_person`), PDF ke stažení nebo k odeslání e-mailem.
- Uplatnění se nepropojuje s rezervací (Q22).
- **Zrušení poukazu zaplaceného v provozovně** (`in_person`): akce „Zrušit
  (peníze vráceny)“ má pedikérka v detailu poukazu – peníze vracela ona.
  Poukazy zaplacené převodem ruší jen majitel na `/platby`.
- **Uplatněný poukaz zrušit nejde** (služba je poskytnutá, odstoupení
  zaniká). Uplatnění omylem: admin ho může do konce dne vrátit („Zpět“) –
  volba stavitele.

### Role a zabezpečení

- `AdminUser.role`: `admin` (default, stávající účty) / `payments`.
  Role se nese v JWT a revaliduje proti DB stejně jako zbytek session.
- `requireAdmin()` dnes pustí každého přihlášeného – musí ověřovat roli
  `admin`; nový `requirePaymentsRole()` pro akce na `/platby`. Každá server
  action kontroluje roli sama (proxy nestačí, viz komentář v
  `lib/require-admin.ts`).
- `proxy.ts`: `/platby` je admin cesta (přesměrovat z hlavní domény na
  admin subdoménu, chráněná). Uživatel s rolí `payments` na jakékoli jiné
  chráněné cestě -> přesměrovat na `/platby`; admin na `/platby` smí.
  `/poukaz` a `/darkovy-poukaz` jsou cesty hlavní domény.
- Push subscription a ostatní admin funkce pro roli `payments` ne.

### GDPR a právo

- **Obchodní podmínky pro poukazy** (Q9) – nová stránka (např.
  `/obchodni-podminky`), jen zákonné minimum: prodávající, cena a platba,
  dodání e-mailem po zaplacení, platnost, jednorázovost (rozdíl se nevrací),
  odstoupení do 14 dní a vrácení peněz převodem, reklamace/kontakt. Odkaz
  z formuláře (checkbox) a z e-mailu objednávky; v patičce webu. Text
  připravit k odsouhlasení Michalem, než se zveřejní.
- **Zásady ochrany osobních údajů** (Q23): nový účel „prodej dárkových
  poukazů“ (jméno, e-mail, telefon; plnění smlouvy). Upravit stránku
  i zdroj ve `web-dokumenty` (a záznamy o činnostech zpracování) – viz
  `docs/TODO-pravni-a-provoz.md`, bod 1.
- **Nezaplacené objednávky** (zrušené po 14 dnech) se smažou celé 60 dní po
  zrušení – nikdy nešlo o prodej, není důvod je držet. Lhůta 60 dní
  pokryje 30denní okno pro obnovení i měsíční běh cronu.
- **Uchování:** údaje kupujícího (jméno, e-mail, telefon) smazat 3 roky po
  uplatnění / propadnutí / zrušení poukazu; záznam o poukazu (kód, částka,
  data, způsob platby) zůstává kvůli daňové evidenci. Napojit na existující
  cron `data-retention` (`lib/data-retention.ts`).
- Doklad o zaplacení se automaticky negeneruje (Q10).

### Migrace existujícího poukazu

Poukaz `NVC-CAV6-4KQ6` (550 Kč, platný do 31. 8. 2027, vydán 2026-12-14,
zaplacen převodem, posílán e-mailem) se při spuštění vloží do DB jako
zaplacený (seed/migrační skript). Platnost se nepočítá, ale převezme 31. 8.
2027. Údaje kupujícího doplní Michal z evidence (CSV mimo repo).

## Dodání

Vše v jednom PR za vypínačem `VOUCHERS_ENABLED` (zpočátku `false`).
Veřejná stránka `/poukaz/KOD` funguje i s vypnutým flagem, takže po
nasazení a importu prvního poukazu (skript) přestane jeho QR vést na 404.
Do té doby platí ruční evidence – Michal 404 akceptoval.

## Nechává se na staviteli

- Přesný datový model (tabulky objednávek a poukazů, nebo jedna tabulka se
  stavem), názvy polí, indexy, generování VS bez kolize při souběhu.
- Knihovna pro PDF a pro čtení QR z kamery, umístění fontů.
- Zda auto-zrušení běží v `morning-reminders`, nebo v novém cronu.
- Rozložení stránek `/darkovy-poukaz`, `/platby` a sekce Poukazy v duchu
  existujícího webu / adminu (admin světlý, velké tap targets).
- Texty e-mailů a stránek (krátké, česky, en dash, ne em dash).
