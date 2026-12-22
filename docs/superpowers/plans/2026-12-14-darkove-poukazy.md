# Elektronické dárkové poukazy – implementační plán

> **Historický dokument.** Zachycuje stav před implementací a dál se
> neaktualizuje. Kde se liší od kódu, platí kód a `CLAUDE.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Online prodej dárkových poukazů s platbou převodem, potvrzením
platby majitelem účtu, PDF poukazem e-mailem a uplatněním skenerem v adminu.

**Architecture:** Jedna tabulka `GiftVoucher` nese objednávku i poukaz
(stav `PENDING` -> `PAID` / `CANCELLED`, kód vzniká při zaplacení). Doménová
logika v `lib/vouchers/*` (čisté funkce + DB operace s testy), nad ní server
actions pro web (`/darkovy-poukaz`), majitele (`/platby`, role `PAYMENTS`)
a admin (`/poukazy`). PDF přes `@react-pdf/renderer`, QR přes `qrcode`,
skener přes polyfill `barcode-detector`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + Postgres, Auth.js 5 (JWT),
Resend + react-email, Vitest, Tailwind + shadcn/ui.

**Spec:** `docs/superpowers/specs/2026-12-14-darkove-poukazy-design.md`

## Global Constraints

- Částka: min 300, max 5000, krok 50 Kč.
- Platnost: 12 měsíců od zaplacení, konec měsíce (UTC půlnoc jako `Booking.date`).
- Kód: `NVC-XXXX-XXXX`, abeceda `23456789ABCDEFGHJKMNPQRSTUVWXYZ`.
- QR v PDF: `https://www.pedikurakralovice.cz/poukaz/<KOD>` (`BUSINESS_INFO.siteUrl`).
- VS: `rok * 1000 + pořadí` (2026001), unique.
- Nezaplacené: auto-zrušení po 14 dnech, obnovit do 30 dní, smazat 60 dní po zrušení.
- Údaje kupujícího smazat 3 roky po uplatnění / propadnutí / zrušení.
- Max. 3 nezaplacené objednávky na e-mail.
- `VOUCHERS_ENABLED = false` v `lib/vouchers-enabled.ts`; `/poukaz/[kod]` funguje vždy.
- Texty česky, en dash (–), nikdy em dash; šipky `->`.
- Commity česky bez diakritiky v předmětu (styl repa), bez Co-Authored-By.
- Admin zůstává světlý, velké tap targets; testy si data zakládají samy.

## Review Focus

1. Souběh dvou objednávek ve stejné vteřině -> VS se nesmí zduplikovat (retry na unique).
2. Dvojí potvrzení platby / dvojí uplatnění (dvojklik, dvě zařízení) -> druhé
   volání nic nezmění a vrátí aktuální stav (podmíněný update `where status`).
3. Ručně zadaný kód malými písmeny, s mezerami, bez pomlček, nebo celá URL
   ze skeneru -> najde se stejný poukaz.
4. Uživatel s rolí `PAYMENTS` volá admin server action nebo otevře admin
   stránku -> přesměrování na `/platby`, žádná data.
5. Propadlý poukaz (platný do včera) -> veřejně „propadlý“, v adminu
   varování + „Uplatnit i tak“; poukaz platný dnes je ještě platný.

---

## Soubory

- `prisma/schema.prisma`, migrace `prisma/migrations/20261214120000_gift_vouchers/`
- `lib/vouchers/code.ts` – generování, normalizace, vytažení kódu ze skenu
- `lib/vouchers/rules.ts` – konstanty, platnost, odvozený stav
- `lib/vouchers/spayd.ts` – IBAN + SPAYD řetězec
- `lib/vouchers/orders.ts` – DB operace (vytvořit, zaplatit, zrušit, obnovit, uplatnit, prodloužit, vydat ručně, auto-zrušení, úklid)
- `lib/vouchers/pdf.tsx` + `lib/vouchers/assets/*` – PDF poukazu
- `lib/vouchers/notify.ts` – e-maily a push
- `emails/voucher-email.tsx` – šablony e-mailů
- `lib/vouchers-enabled.ts`
- `lib/admin-auth.ts`, `lib/require-admin.ts`, `proxy.ts` – role
- `app/(marketing)/darkovy-poukaz/*`, `app/(marketing)/poukaz/[kod]/*`,
  `app/(marketing)/obchodni-podminky/page.tsx`
- `app/(admin)/platby/*`, `app/(admin)/(dashboard)/poukazy/*`
- `components/admin/voucher-*.tsx`, `components/marketing/voucher-*.tsx`
- `app/api/cron/voucher-orders/route.ts`, `vercel.json`, `app/api/cron/data-retention/route.ts`
- `scripts/create-admin.ts` (role), `scripts/import-voucher.ts`
- `app/robots.ts`, ochrana osobních údajů, navigace, ceník, homepage

---

### Task 1: Datový model a role

**Files:** Modify `prisma/schema.prisma`; Create migrace; Modify `lib/admin-auth.ts`, `auth.ts`, `lib/require-admin.ts`, `scripts/create-admin.ts`; Test `lib/admin-auth.test.ts`, `lib/require-admin.test.ts`

**Interfaces – Produces:**
- `enum AdminRole { ADMIN PAYMENTS }`, `AdminUser.role AdminRole @default(ADMIN)`
- `enum GiftVoucherStatus { PENDING PAID CANCELLED }`, `enum VoucherPaymentMethod { TRANSFER IN_PERSON }`, `enum VoucherCancelReason { UNPAID REFUNDED }`
- `model GiftVoucher { id cuid, orderToken String @unique, variableSymbol Int @unique, amount Int, buyerName String?, buyerEmail String?, buyerPhone String?, status GiftVoucherStatus @default(PENDING), code String? @unique, validUntil DateTime?, paymentMethod?, paidAt?, paidBy String?, redeemedAt?, cancelledAt?, cancelReason?, buyerDataErasedAt DateTime?, createdAt }` + `@@index([status])`, `@@index([buyerEmail])`
- JWT/session nese `role: "ADMIN" | "PAYMENTS"` (`session.user.role`)
- `requireAdmin(): Promise<string>` – PAYMENTS -> `redirect("/platby")`
- `requirePaymentsUser(): Promise<string>` – jen PAYMENTS, jinak `/login`
- `npm run create-admin -- <username> <email> <heslo> [payments]`

- [ ] Test: `revalidateAdminToken` doplní `token.role` z DB; změna role zneplatní session (stejně jako změna e-mailu).
- [ ] Test: `requireAdmin` s rolí PAYMENTS přesměruje na `/platby`; `requirePaymentsUser` s rolí ADMIN přesměruje na `/login`.
- [ ] Spustit testy -> FAIL.
- [ ] Schéma + migrace (`prisma migrate dev --create-only`, kontrola SQL), role v tokenu (`session` callback přenese `token.role`), guardy, volitelný 4. argument skriptu.
- [ ] `npm test -- lib/admin-auth lib/require-admin` -> PASS, `npm run typecheck`.
- [ ] Commit `feat: role uzivatelu a model darkovych poukazu`.

### Task 2: Proxy – role a nové cesty

**Files:** Modify `proxy.ts`, `lib/vouchers-enabled.ts` (create); Test `proxy.test.ts`

**Interfaces – Consumes:** `session.user.role`. **Produces:** `VOUCHERS_ENABLED`.

- [ ] Testy: `/platby` a `/poukazy` z hlavní domény -> 308/307 na admin subdoménu; PAYMENTS na `/kalendar` -> redirect `/platby`; ADMIN na `/platby` -> redirect `/kalendar`; nepřihlášený na `/platby` -> `/login`; `/poukaz/NVC-...` na hlavní doméně -> `next()` bez auth; `VOUCHERS_ENABLED=false` -> `/darkovy-poukaz` redirect `/`, `/poukaz/...` projde.
- [ ] FAIL -> implementace (`ADMIN_PATHS`/`PROTECTED_PATHS` + kontrola role v `checkSession`) -> PASS.
- [ ] Commit `feat: proxy pro roli platby a cesty poukazu`.

### Task 3: Čistá pravidla poukazu

**Files:** Create `lib/vouchers/code.ts`, `lib/vouchers/rules.ts`, `lib/vouchers/spayd.ts` + testy vedle.

**Interfaces – Produces:**
- `VOUCHER_CODE_ALPHABET`, `generateVoucherCode(): string`
- `normalizeVoucherCode(input: string): string | null` – uppercase, odstraní mezery/pomlčky, volitelný prefix `NVC`, ověří 8 znaků z abecedy, vrátí `NVC-XXXX-XXXX`
- `extractVoucherCode(scanned: string): string | null` – URL `/poukaz/<kód>` i holý kód
- `VOUCHER_MIN_AMOUNT=300`, `VOUCHER_MAX_AMOUNT=5000`, `VOUCHER_AMOUNT_STEP=50`, `UNPAID_ORDER_DAYS=14`, `RESTORE_WINDOW_DAYS=30`, `UNPAID_DELETE_DAYS=60`, `VOUCHER_VALIDITY_MONTHS=12`, `MAX_PENDING_ORDERS_PER_EMAIL=3`
- `voucherAmountSchema` (zod)
- `computeValidUntil(paidOn: Date): Date` – UTC půlnoc posledního dne měsíce o 12 měsíců později
- `type VoucherState = "pending" | "valid" | "redeemed" | "expired" | "cancelled"`; `getVoucherState(v: Pick<GiftVoucher,"status"|"validUntil"|"redeemedAt">, today: Date): VoucherState`
- `czechAccountToIban(prefix: string, account: string, bankCode: string): string`; `buildSpayd({ iban, amount, variableSymbol, message }): string`; `getPaymentAccount(): { iban; display: string }` z `NEXT_PUBLIC_BANK_*`

- [ ] Testy: `normalizeVoucherCode("nvc cav6 4kq6") === "NVC-CAV6-4KQ6"`, `"CAV64KQ6"` -> totéž, `"NVC-CAV6-4KQ0"` (0 mimo abecedu) -> null, `extractVoucherCode("https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6")` -> kód; `computeValidUntil(2026-12-14) = 2027-12-31`, `computeValidUntil(2027-02-10) = 2028-02-29`; stav `expired` když `validUntil < today`, `valid` když `== today`; IBAN pro `19-2000145399/0800` = `CZ6508000000192000145399`; SPAYD `SPD*1.0*ACC:...*AM:550.00*CC:CZK*X-VS:2026001*MSG:...` (MSG bez diakritiky, bez `*`).
- [ ] FAIL -> implementace -> PASS. Commit `feat: pravidla a kody darkovych poukazu`.

### Task 4: DB operace poukazů

**Files:** Create `lib/vouchers/orders.ts`, `lib/vouchers/orders.test.ts`

**Interfaces – Produces (všechny vrací aktualizovaný `GiftVoucher`, případně `null` když přechod neplatí):**
- `createVoucherOrder({ amount, buyerName, buyerEmail, buyerPhone? }): Promise<GiftVoucher>` – VS `rok*1000+max+1`, retry 5× na P2002
- `countPendingOrdersForEmail(email): Promise<number>` (case-insensitive)
- `markVoucherPaid(id, { method, by, paidOn }): Promise<GiftVoucher | null>` – jen z PENDING; vygeneruje unique kód (retry), `validUntil = computeValidUntil(paidOn)`
- `issueVoucherInPerson({ amount, buyerName?, buyerEmail?, by, paidOn })` – nová řádka rovnou PAID/IN_PERSON (VS také)
- `cancelUnpaidOrder(id, now)`, `restoreCancelledOrder(id, now)` – jen UNPAID do 30 dní, zpět na PENDING
- `refundVoucher(id, { method, now })` – PAID, neuplatněný, platební metoda musí sedět (TRANSFER -> majitel, IN_PERSON -> admin)
- `redeemVoucher(id, now, { allowExpired })` – PAID, neuplatněný; propadlý jen s `allowExpired`
- `undoRedemption(id, now)` – jen týž den (Czech today)
- `extendVoucher(id, validUntil)`
- `findVoucherByCode(code)`; `cancelExpiredUnpaidOrders(now): Promise<GiftVoucher[]>` (PENDING starší 14 dní)
- `purgeVoucherData(today): Promise<{ deletedOrders; erasedBuyers }>` – smaže CANCELLED/UNPAID 60 dní po zrušení; vymaže jméno/e-mail/telefon 3 roky po `redeemedAt` / `validUntil` / `cancelledAt`

- [ ] Testy na každou operaci včetně Review Focus 1, 2 a 5 (dvě paralelní `createVoucherOrder` -> různé VS; druhé `markVoucherPaid` -> null a kód se nezmění; `redeemVoucher` propadlého bez `allowExpired` -> null).
- [ ] FAIL -> implementace (podmíněné `updateMany` + reload) -> PASS. Commit `feat: operace nad darkovymi poukazy`.

### Task 5: PDF poukazu

**Files:** Create `lib/vouchers/pdf.tsx`, `lib/vouchers/assets/` (Fraunces-Italic-400/500.ttf, Montserrat-500.ttf, logo PNG z `public/logo-light.svg` přebarveného na `#322025`), test `lib/vouchers/pdf.test.ts`; Modify `next.config.ts` (`outputFileTracingIncludes` pro assets).

**Interfaces – Produces:** `renderVoucherPdf({ code, amount, validUntil }): Promise<Buffer>`

- [ ] Test: výsledek začíná `%PDF` a obsahuje jednu stránku velikosti A5 (`/MediaBox` ≈ 420 × 595 pt).
- [ ] Implementace podle předlohy `docs/superpowers/specs/2026-12-14-darkove-poukazy-predloha.pdf`, QR SVG z `qrcode` přes `<Svg>`/`<Path>`. Vizuální kontrola přes `pdftoppm` a dekódování QR.
- [ ] Commit `feat: PDF darkoveho poukazu`.

### Task 6: E-maily a upozornění

**Files:** Create `emails/voucher-email.tsx`, `lib/vouchers/notify.ts`, `lib/vouchers/payment-qr.ts`; test `lib/vouchers/notify.test.ts`

**Interfaces – Produces:**
- `sendVoucherOrderEmails(voucher)` – kupujícímu platební údaje + QR platba (PNG inline `cid:`), majiteli (`VOUCHER_PAYMENT_NOTIFY_EMAIL`) upozornění s odkazem `https://admin.pedikurakralovice.cz/platby`
- `sendVoucherIssuedEmail(voucher)` – PDF v příloze, kód, platnost, odkaz `/poukaz/KOD`
- `sendVoucherCancelledEmail(voucher, reason)`
- `notifyVoucherPaid(voucher)` – e-mail + push „🎁 Prodán poukaz 550 Kč“ s URL `/poukazy`
- `renderPaymentQrPng(spayd): Promise<Buffer>`
- Bez Resend klíče se jen loguje (vzor `send-booking-confirmation-email.ts`), chyba odeslání nevrací stav zpět.

- [ ] Test s mockem Resendu: správní příjemci, předměty, příloha PDF / inline QR s `contentId`.
- [ ] FAIL -> implementace -> PASS. Commit `feat: e-maily k darkovym poukazum`.

### Task 7: Nákup na webu

**Files:** Create `app/(marketing)/darkovy-poukaz/page.tsx`, `actions.ts`, `actions.test.ts`, `objednavka/[token]/page.tsx`, `components/marketing/voucher-order-form.tsx`, `components/marketing/payment-instructions.tsx`; Modify navigace, ceník, homepage (sekce v `closing-section` nebo nová), `app/sitemap.ts` (jen při flagu), `app/robots.ts`.

**Interfaces – Consumes:** Task 3, 4, 6, `verifyTurnstileToken`, `useTurnstile`.
**Produces:** `submitVoucherOrder(data, turnstileToken): Promise<{ error } | never>` -> redirect `/darkovy-poukaz/objednavka/<orderToken>`.

- [ ] Testy action: neplatná částka (299, 5001, 325) -> chyba; 4. nezaplacená objednávka na stejný e-mail -> chyba limitu; úspěch vytvoří PENDING a zavolá `sendVoucherOrderEmails` přes `after()`; při `VOUCHERS_ENABLED=false` nic nevytvoří.
- [ ] Implementace formuláře (částka s rychlými volbami 500/1000/1500, jméno, e-mail, telefon, checkbox podmínek), stránka objednávky (číslo účtu, částka, VS, QR, co bude dál). Odkazy na nákup podmíněné flagem. `robots`: `Disallow: /poukaz/`, `/darkovy-poukaz/objednavka/`.
- [ ] Commit `feat: objednavka darkoveho poukazu na webu`.

### Task 8: Veřejná stránka poukazu a obchodní podmínky

**Files:** Create `app/(marketing)/poukaz/[kod]/page.tsx`, `app/(marketing)/poukaz/[kod]/pdf/route.ts`, `app/(marketing)/obchodni-podminky/page.tsx`; Modify `marketing-footer.tsx`, `ochrana-osobnich-udaju/page.tsx`.

- [ ] Test route PDF: platný -> 200 `application/pdf`; uplatněný / neexistující -> 404.
- [ ] Stránka: normalizace kódu (nekanonický tvar -> redirect na kanonický), stav, hodnota, platnost, stáhnout PDF jen u platného, `robots: { index: false }`, `notFound()` -> „Poukaz nenalezen“.
- [ ] Obchodní podmínky (zákonné minimum ze specu) a nový účel v zásadách; odkaz v patičce jen při flagu.
- [ ] Commit `feat: verejna stranka poukazu a obchodni podminky`.

### Task 9: Stránka majitele `/platby`

**Files:** Create `app/(admin)/platby/layout.tsx`, `page.tsx`, `actions.ts`, `actions.test.ts`, `components/admin/payments-list.tsx`.

- [ ] Testy actions: `confirmTransferAction` jen PAYMENTS (ADMIN -> redirect), volá `markVoucherPaid` + `notifyVoucherPaid`; `refundTransferVoucherAction` jen TRANSFER; `restoreOrderAction`.
- [ ] UI mobile first: čekající (VS velkým písmem, částka, jméno, datum, „Platba dorazila“ s potvrzením), zaplacené převodem neuplatněné („Zrušit a vrátit peníze“), zrušené nezaplacené do 30 dní („Obnovit“), odhlášení.
- [ ] Commit `feat: stranka pro potvrzovani plateb poukazu`.

### Task 10: Admin – sekce Poukazy a skener

**Files:** Create `app/(admin)/(dashboard)/poukazy/page.tsx`, `actions.ts`, `actions.test.ts`, `components/admin/voucher-list.tsx`, `voucher-detail-dialog.tsx`, `voucher-scanner-dialog.tsx`, `issue-voucher-dialog.tsx`; Modify `admin-bottom-nav.tsx`, `next.config.ts` (CSP pro wasm skeneru, pokud bude potřeba).

- [ ] Testy actions: `redeemVoucherAction(code, allowExpired)`, `undoRedemptionAction`, `markPaidInPersonAction`, `issueVoucherAction` (vrací kód), `extendVoucherAction`, `refundInPersonVoucherAction`, `sendVoucherPdfAction`; všechny s `requireAdmin`.
- [ ] Seznam (filtry: čeká na platbu / platné / uplatněné / ostatní, hledání kód/jméno/VS), detail s akcemi, skener (kamera, `extractVoucherCode`, ruční pole), ruční vydání (částka, volitelně jméno/e-mail, poslat e-mailem / stáhnout PDF). Navigace: 5. položka „Poukazy“ (ikona `Gift`).
- [ ] Commit `feat: sekce Poukazy v adminu se skenerem`.

### Task 11: Crony, úklid a import

**Files:** Create `app/api/cron/voucher-orders/route.ts` (+ test), `scripts/import-voucher.ts`; Modify `vercel.json`, `app/api/cron/data-retention/route.ts`, `package.json` (script `import-voucher`).

- [ ] Denní cron 6:00: `cancelExpiredUnpaidOrders` + e-mail „zrušeno – nezaplaceno“. Měsíční `data-retention`: navíc `purgeVoucherData`.
- [ ] `npm run import-voucher -- NVC-CAV6-4KQ6 550 2027-08-31 2026-12-14 [jméno] [e-mail]` – vloží PAID/TRANSFER s daným kódem a platností.
- [ ] Commit `feat: cron a import darkovych poukazu`.

### Task 12: Ověření a dokumentace

- [ ] `npm run typecheck && npm run lint && npx prettier --check . && npm test && npm run build`.
- [ ] Playwright: `/darkovy-poukaz` (flag dočasně `true` lokálně) 375 px a desktop, odeslání -> stránka objednávky; `/platby` jako PAYMENTS; `/poukazy` jako admin, uplatnění; `/poukaz/KOD`.
- [ ] CLAUDE.md: datový model, role, vypínač, crony. `docs/TODO-pravni-a-provoz.md`: zásady ve `web-dokumenty`, obchodní podmínky ke schválení, env `VOUCHER_PAYMENT_NOTIFY_EMAIL`, účet majitele, import poukazu.
- [ ] Commit, push, PR s postupem ručního testu.
