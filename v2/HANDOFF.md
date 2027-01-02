# Handoff — where things stand

**Every entry below is dated. Add a dated line when you touch this file** —
this doc drifted five merges out of date because nothing forced a timestamp,
and a doc stating stale facts confidently is worse than no doc, because the
next session will act on it.

Read this first, then `AGENTS.md` and `DESIGN-SYSTEM.md`.

## Reconciled — every billed-figure change, against a real Printavo invoice

**The empty rows are the point.** AGENTS.md: a pricing change ends with one
real order reconciled against the Printavo invoice, to the cent — never with
a passing test. This table is where that gets recorded, so the gap is
visible rather than remembered.

**THE MERGE RULE: no PR that changes a billed figure merges until the
previous billed-figure change has a row here.** If that blocks the queue,
the queue is correctly blocked. (Judgement, not a hook — CI cannot tell a
billed figure from a comment. The rule is only worth as much as the next
session's willingness to honour it, which is why it is written where the
next session reads first.)

Run it: `npm run reconcile -- GS-XXXXXXXX-XXXXX` with PRINTAVO_EMAIL and
PRINTAVO_TOKEN set. It reads only. Never pay a test quote; void it after.

| Quote | Date | Flow | Covers | Result |
|---|---|---|---|---|
| _(none yet)_ | | signs | #112 #113 #114 #122 #129 #133 | **owed** — GS-20260908-TT40U is a real auto-billed sign sitting in Printavo now |
| GS-20260910-U38N3 | 2026-09-10 | stickers | #108 #129 #133 | ✅ **matched** — 100 × 3" circle, matte, pickup. App quoted $53.80; Printavo invoice #102567 collected **$55.60**, which is $28.80 of stickers + 6.25% MA tax + untaxed $25 setup, to the cent. Read off the Printavo payment email, not typed in. |
| GS-20260912-81PI1 | 2026-09-12 | stickers | **#149 #151 (re-rate + volume curve)** | ✅ **matched** — Gabe's own test, same spec as Lexi's: 100 × 3" circle, pickup. App: Stickers $45.00 + Setup $40.00 = **$85.00**. Printavo Request #10568 asked for **$87.81** = $45.00 × 1.0625 + $40.00, to the cent. Read off Printavo's payment-request email. Voided by Gabe the same day. |
| _(none yet)_ | | stickers | **#153–#158 (setup $15, the cent fix, per-sticker term, v1 modifiers, die-cut 20%, two curves, $45 minimum)** | **owed** — #153 moved money between the two invoice lines AND changed how per-line unit prices are sent to Printavo (`lineUnitPrice`, 4 dp). A **multi-design cart** is the one to check: three designs at mixed sizes, expect Printavo to match the website to the cent. Reference gloss circle $85.00 pre-tax; the die-cut pack $97.60; Lexi's matte circle $88.50 |
| GS-20260928-2IESH8SB | 2026-09-28 | stickers | the first multi-design cart anyone paid | ❌ **2 cents over** — 4 designs, pickup. The app's rule gave $159.17 plus $7.60 tax = $166.77 (worked out from the filed unit prices, not seen on a screen); Printavo collected **$166.79** on #102592. Read off the Printavo payment email on 2026-12-28. Cause: row rounding, see "The page and the bill, 2026-12-28" below. |
| GS-20261218-FG35KRX1 | 2026-12-18 | stickers | retail prices, on a multi-design cart | ❌ **1 cent under** — health-check order, 2 × 65 die cut 4 x 4, pickup. App showed $190.49; the payment request asked **$190.48**. Same cause. With the fix the app works out $190.48 for this order. **Still to void in Printavo.** |
| _(none yet)_ | | apparel | **the 29 Dec prices (2027 printing matrix, blank at cost x 1.5, Hoodie Special $21 / $28)** | **owed** — one 50 Hoodie Special (50 black, front print = $1,050.00, the only garment price here that takes a card), and one regular garment quote |
| _(none yet)_ | | all flows | **pay in person and the ACH, check or cash price (2026-12-29)** | **owed** — one order submitted as "Pay at the shop": Printavo's total must equal the amount on the last screen, which proves the `discount` field on `quoteUpdate` (documented by Printavo, never run live). If it still asks for the card price, the production note tells staff to enter the discount by hand. An online order must bill exactly what it did before |
| _(none yet)_ | | apparel | **garments priced from SanMar, 29 Dec** | **owed** — one regular garment quote with sizes entered: the garment line on the Printavo quote matches the page to the cent, and the production note says who to order the blank from |
| _(none yet)_ | | apparel | #98 #132 #134 | **owed** — one catalogue garment, and one CART so the per-line size rows can be seen |
| _(none yet)_ | | stickers | #159 #162 #163 #184 | **owed** — computed by `npm run reconcile:debt`, not recalled. USPS weight×zone shipping, discount codes folded in before Printavo, and the re-rate. One sticker order WITH a code applied and shipping chosen is the one to place |
| _(none yet)_ | | signs | #160 #161 | **owed** — computed. Dibond at $15/sqft and +$4/sqft on every rigid material. A rigid sign, not a banner: the banner rates did not move |
| _(none yet)_ | | all flows | #159 #162 #163 #164 #181 #185 #188 #189 | **owed** — computed. The shared surfaces: discount codes, the add-on rows, the tax-inclusive note lines and the ceiling that now governs what the card is charged. #189 is the one to check first — it changes WHICH orders take a 50% deposit, so the order to place is one over $4,999.99 pre-tax |
| _(none yet)_ | | all flows | #192 | **owed** — flagged by `npm run reconcile:debt`, not by memory. I argued in the PR that #192 moves no billed figure (no rate, no arithmetic, `lib/pricing.ts` and `tests/price-sheet.test.ts` byte-identical) and the script disagreed, because it touched `auto-bill.ts` and `sticker-repricing.ts`. The script wins: that judgement call is exactly what drifted this table thirty commits. Expected to be a no-op — **the check is that one ordinary sticker order and one ordinary banner still bill EXACTLY what they billed before** |
| _(none yet)_ | | all flows | #186 #187 #196 | **owed** — rows the debt script SHOULD have produced and did not. #186 moved money by classification alone (its printavo.ts diff is `includes("sticker")` / `return false`, no keyword) and a `contentTest` dropped it; #187 touches `app/api/quote/route.ts` and `features/QuoteConfirmation.tsx`, and every rule was anchored `^lib/`. Both found by adversarial review, both now flagged, both still owed. #196 is the apparel auto-bill fix and the `chargeableTotal` consolidation that came out of the same review |
| _(none yet)_ | | all flows | #198 #199 #200 | **owed** — flagged by `npm run reconcile:debt`. #199 put an idempotency key on `/api/quote`: the quote number is now DERIVED from the browser's key, and a retry returns the existing order instead of creating one. No rate moved and no arithmetic changed — what changed is whether a second order exists at all. **The check is a retry, not a price**: submit once, submit again from the same tab, confirm Printavo holds exactly ONE order and its total still matches the screen to the cent |
| _(none yet)_ | | stickers | #206 | **owed** — flagged by `npm run reconcile:debt` (2026-10-23). #206 touched `lib/pricing.ts` and `app/api/quote/route.ts`; the line-item naming it added changes what the Printavo invoice rows are CALLED, not what they cost. **The check is one ordinary sticker order: invoice lines named after the artwork, total unchanged to the cent** |
| _(none yet)_ | | signs | #206 | **owed** — flagged by `npm run reconcile:debt` (2026-10-23). #206 touched `lib/signs-cart.ts`. One ordinary banner or yard sign, total unchanged to the cent |
| _(none yet)_ | | all flows | #206 #207 #209 #210 #212 #213 | **owed** — flagged by `npm run reconcile:debt` (2026-10-23). These touched `lib/printavo.ts` and `app/api/quote/route.ts` for the press line, the newsletter store and the shop email, not for any rate. **Expected to be a no-op: one ordinary sticker order must still bill EXACTLY what it billed before** |
| _(none yet)_ | | all flows | **the 3% retail uplift (2026-11-11)** | **owed — and the most important one on this table.** Every price moved +3% (stickers, signs, banners, apparel, shipping, fees). **The order to place:** one sticker order (100 x 3" gloss circle, pickup is **$87.55** pre-tax, **$92.06** with tax (tax on the $72.10 of stickers only)) — read the Printavo invoice and confirm (a) lines + tax match the screen to the cent, (b) the customer note carries `Pay by bank transfer (ACH) and save $2.55`, (c) the shop email has the `If paid by bank transfer` row. Then one over-the-ceiling order: the 50% deposit is judged on the RETAIL charge. Not yet reconciled — the Printavo token was expired until 2026-11-11. |
| _(none yet)_ | | all flows | **flat fees, the 10 day rush rule, oversize front, ink changes, and the 3% back on everything but fees (2027-01-01)** | **owed** — one sticker order (100 x 3" gloss circle, pickup: **$87.10** pre-tax, $2.10 back by bank transfer), one yard sign order, and one shirt quote with an Oversize Front, an Oversize Back and one ink change: its two fee rows and its total on the Printavo quote match the page |

**The three rows above were computed, not remembered** — 2026-09-25. The
independent audit found this table's newest row covering #158 while `main`
sat thirty commits past it, and the reason it drifted that far is that
keeping it current was a memory exercise. It is now a command:

    npm run reconcile:debt

It walks git log from the newest `#NNN` any row claims to cover, flags every
commit touching the money path, groups them by flow and prints the rows to
paste here. CI runs it on every PR and prints the punch list into the job
log — as a **warning that always exits 0**, deliberately. The remedy for a
debt it reports is placing a real order and reading a real invoice, which no
CI run can do; a gate nobody can satisfy gets bypassed, and a bypassed gate
teaches the next session this table is optional.

What it is NOT: a reconciliation. It can say which orders are worth placing
and for which flow. Only Printavo can say whether the figures match, and
only a human can place the order. The rows above stay **owed** until they do.

**GS-20260912-81PI1 proves the new RATE** — the first real invoice at
$0.05/sq in and $40 setup, and the figure Gabe named ("closer to $85")
is what Printavo asked for. What it does not yet prove is the volume
curve, which is 1.0 at 100 pieces; that needs one order at 250 or more.

Its artwork still travelled "attached to this email": the blob store was
still not connected at 13:17 on 12 Sep.

**What GS-20260910-U38N3 did and did not prove.** It proved the PIPELINE:
the payload, the per-line `taxed` flags and Printavo's arithmetic all agree,
to the cent. Nothing in #149 touched any of that. It did not prove the RATE
— that is a business figure, and #149 changed it, so the row above it is
owed and the merge rule points at the next sticker order.

## Tees on a print price list of their own, 2027-01-02 — draft PR, not live

Built on top of the flat fees draft below, so it can be dropped without touching
those fixes. Prices and rules: PRICING.md §4a. 72 white Basic Tees S to XL, 1
color front and back: $883.04 by card, $858.56 by bank, cash or check.

- Tees, youth, toddler and long sleeves included, and since later that day
  hoodies, zips and crewnecks (next section). Polos, DTF and the 50 Hoodie
  Special keep their prices.
- A tee's blank no longer gets cheaper at 144.
- The list runs from 12 pieces; its last row starts at 840. From 2,000 pieces
  the shop prices the order (the hats section below).
- `bankPart` on a quote is the part priced off the list and the 3% in it. The
  shop email, Printavo and the bank figure all read it through
  `lib/bank-saving.ts`.
- **Before this goes live:** the owner's yes, and one real front and back tee
  order against its Printavo total.

## Hoodies, zips and crewnecks at the tee print prices, 2027-01-02 — same draft PR, not live

Gabe: "Use them." Prices and rules: PRICING.md §4a. 48 dark Heavy Blend Hoodies S
to XL, 1 ink color: $1,255.28 front, $1,466.08 front and back, by card.

- `isTee` and `isSweatshirt` in `lib/print-placements.ts` say which garment is
  which, and `hasTeePrintPrices` is both. What is true of tees alone asks
  `isTee`: the blank at one price, the white base choice and the 2,000 limit.
- **The 50 Hoodie Special is $23 front and back here**, $1,150.00 for 50, and the
  live one stays at $28 until the owner says. Front only stays at $21.
- It steps aside where the regular price is lower, at new counts
  (`regularIsLowerFrom` in `lib/hoodie-special.ts`): front 50, 65 or 102, front
  and back 66 to 136, by screens. A 1-colour front on White or Ash is lower at
  the regular price from 50 ($1,006.50 against $1,050.00), so the special never
  sells one.
- **Before this goes live:** the owner's yes to $23, and his printed sign, which
  says $28.

## Hat and beanie prices, 2027-01-02 — same draft PR, not live

Prices and rules: PRICING.md §6. 12 dad hats, new design: $246.68 by card.

- The stitch chips are two: up to 5,000, which has a price, and over 5,000,
  which has none: the shop prices those (Gabe: "Yes to both").
- **Two kinds of order are priced by hand** (`lib/price-by-hand.ts`): a design
  over 5,000 stitches, and 2,000 pieces or more with tees in them. They take the
  "We'll confirm your price" path a garment with no price takes
  (`lib/garment-cost.ts`, `priceByHand` on the quote and payload): no total on
  any screen, a zero in Printavo with a note that says what to add.
- The 2,000 counts every piece on the order, as the tees' price rows do. 1,500
  tees and 500 hoodies go to the shop as one order; 2,000 hoodies alone keep
  their price. DTF tees count too.
- The beanie and hat deals stay closed. Their crossed-out regular prices read
  $194.16 and $262.68.

## The white base is a choice, 2027-01-02 — same draft PR, not live

Gabe: "not all 1 color images on a dark tee need an underbase. That should be
optional." `lib/white-base.ts` decides where the choice shows; `whiteBaseOff` on
the quote is the pick; `whiteBaseAt` in `lib/apparel-pricing.ts` is the one
reading the price, screens and minimum share.

- Dark tees with 1 ink color, print by print, sleeves included. It starts on.
  Off, that print is 1 screen, the 1 color price and the 12 minimum.
- 2 colors or more keep the base. So does everything when a dark garment that is
  not a tee is on the order, because one design prints on all of it. Hoodies are
  asked of Gabe and not answered yet.
- `product.whiteBase` on the payload ("Front: NO · Back: yes") is in the shop's
  email and the Printavo production note whenever the choice was there, on or off.

## The three tee deals are off, 2027-01-02 — same draft PR, not live

Gabe: "End them in the test." `TEE_DEAL_SWITCH` in `lib/tee-deal.ts` is the one
switch. Off, no card, strip, product line, offer or add-on shows a tee deal, an
old `?start=tees-...` link opens the ordinary tee order, and the quote endpoint
refuses a deal price from a tab that was already open. The rules, prices and
their tests stay, so turning it on brings all of it back.

- The same orders pay the tees' list. White Heavy Cotton Tee, the deals' shirt:
  $205.00, $277.00 and $316.16 before sizes are entered; $198.88, $264.76 and
  $303.92 all S to XL.
- 12 dark tees in 1 color were a deal. On the list the underbase is a second
  color, so they start at 24 unless the white base is turned off.
- The order page's strip and the deals page now have one deal to order, the 50
  stickers. The two embroidery cards still say ordering opens soon.

## Flat fees and the 3%, 2027-01-01 — draft PR, not live

Gabe: "Draft the price fixes", then "for the entire order, add 3% to everything
but the fees", bank, cash or check "get the 3% that was added removed", and "No
discount for fees".

- **Setup is flat**: $25 a screen, $20 a DTF image, $15 a sign design, $15 and
  $7.50 on stickers. Shipping tiers still break where they did
  (`lib/pricing.ts` measures the order with the 3% on setup, as before).
- **Rush is 25% under 10 business days**, not under 14. A date 10 to 13 days out
  is taken at the ordinary price. The hoodie special still charges no rush.
  **The fee is flat** (Gabe, same day: "Keep rush flat"): 25% of the price before
  the 3%, the same dollars by card, bank, cash or check, with nothing off it.
- **Oversize Front** burns $50 screens in place of $25, on that placement only.
  Read as per screen because the shop's own list says "$50 Oversize Screens"
  beside "$25 per additional screen". Not on transfers or the flat-price offers.
- **Sleeves** cost $1.00 a shirt over the same print on the front, before the 3%
  ("$1 more a shirt"), on the shirts ordered, never on a bigger tier's minimum.
  Inside the printing row, which names it. That it carries the 3% is a
  reading, not Gabe's words. Screen printing only.
- **Left Sleeve and Right Sleeve** are two placements where there was one ("Add
  both sleeves"). A customer picks either or both, on every garment that offered
  a sleeve. Each is its own print with its own screens and its own $1.00. Transfers
  share the picker and take both at their own prices. A quote that says "Sleeve"
  still prices. Left and right are the wearer's.
- **Ink changes** are a new question on screen printing (`features/apparel/
  InkChanges.tsx`), $30 for each colour swapped, its own row in Printavo.
- **The bank, cash or check price is one file**, `lib/bank-saving.ts`, read by
  every screen, the email and Printavo. It takes the fees out, then removes the
  3%. Rush holds none of it, so a bank customer lands on 1.25 x the price before
  the 3%. An order lifted to a minimum gives back the whole 3% ($61.80 is $60).
- **Moved with it:** the hoodie special hands over to the regular price a little
  sooner (`regularIsLowerFrom`), and the tee deals' crossed-out prices drop by the
  cents that were on their screens.
- **Banners, single sided**, same day: the rate goes by the size of ONE banner
  (`singleSidedBySize`, `bannerPriceEach` in `lib/signs-pricing.ts`), on 13 oz and
  18 oz. Double sided was built on the single sided rate; it keeps the old one
  (`perSqftByMaterial`), and so does mesh. The approved totals are literals in
  `tests/banner-size-prices.test.ts`. An unhemmed 18 oz now undercuts a hemmed
  13 oz at more sizes (PRICING.md, D10).
- **Stickers from 200 up**, same day: new factors in `STICKER_VOLUME_TIERS`, and
  nothing else in the formula. 3" die cut, one design: 200 $147.50, 500 $231.30,
  1,000 $379.40, 2,500 $732.00, 5,000 $1,211.50; 100 stays $101.52. The approved
  totals are literals in `tests/sticker-volume.test.ts`, which no longer holds the
  curve above the old site's table. Nothing goes up: over about
  51 sq in the new factors alone would cost more at 260 to 2,300 pieces, so a
  sticker pays the lower of them and the old ones (`PREVIOUS_VOLUME_TIERS`). The scheduled health check has the old factors in its own prompt.
- **Oversize Back**, same day ("Yes, $50 for backs too"): a new placement, $50
  screens in place of $25, on tees, long sleeves and crewnecks, then on hoodies, zips
  and polos too ("Yes, add it"). Youth shirts have none. It starts over 12" wide,
  like the front (Gabe: "Over 12 inches"), so the full back on those garments now
  reads 10-12" instead of the chart's 10-14". Nothing measures
  the art: the price follows the placement picked, and a plain "Back" is always
  $25 a screen. The short, wide "Upper Back" still reads 10-14" at $25. The 50
  Hoodie Special is as it was: no oversize back, and its back still reads 10-14"
  (`placementSizes` in `lib/hoodie-special.ts`). The oversize back's spot on
  the photos is not measured, so the preview stays side by side for it.

## The Gorilla look (2027-01-01), live

Brand sheet v1 applied to the order app, kiosk, Pro Desk, tracking and the two
start pages. **Look only**: no price, tax, payment, order step or Printavo
call changed. Full rules in `DESIGN-SYSTEM.md`.

- One lockup and one name (`components/BrandLockup.tsx`, `lib/shop.ts`).
- Pink all year (Gabe, same day). Seasons may set only the page ground and
  the decorations (`lib/theme-calendar.ts`).
- The shop's phone is in the header, the footer, tracking and the start pages.
- **Left alone on purpose:** `lib/printavo.ts` and everything it sends (its
  payment emails still say Gorilla Salem), `lib/email.ts` (the shop's own
  inbox), the proof picture's "GORILLA LABS" strip (`lib/sticker-proof.ts`),
  and the subscriber ledger's lines. Changing those changes what is sent or
  stored, which is a separate decision.
- **Industry code:** taken out of the footer the same day (Gabe: "No need for
  industry code to be displayed").

## Next Level 6210 for the heathers, 2027-01-01

Gabe: "Price a heather tee", then "Add it".

- **Heather Blend Tee** (`NL6210`), right after the 3600. 44 colors, 15 of them
  heathers, to 5XL in eight colors, 4XL in six and 3XL in the rest. It has no
  heather red, navy or royal; a search still finds the 3001CVC, quoted first.
- Needs its cost in `GARMENT_COSTS`. It has S&S's regular price only: SanMar
  sells it, but was signed out. Put SanMar's in once read, SanMar goes first.
- No heather of it is light. Only White, Cream and Sand skip the underbase.
- "Heather" and "CVC" mean the same to the garment search.

## Next Level 3600 in place of both Bella+Canvas tees, 2027-01-01

Gabe: "Let's use next level 3600 instead of Bella canvas 3001", then "Swap the
3001CVC too", then "Yes, put it live".

- One tee, **Soft Cotton Tee** (`NL3600`), where there were two: `BC3001` and
  `7584`. 46 colors, to 5XL in seven of them, 4XL in nine and 3XL in the rest.
- Needs the 3600's cost in `GARMENT_COSTS`. Without it the tee shows as an
  estimate first, never at a wrong price.
- Customers lose the 3001CVC's heathers and neons, and the 3001's Vintage
  Black, Asphalt, Carolina Blue and Ash. A search still finds both old tees and
  starts an estimate.
- No saved order points at a garment: "Order these again" links carry stickers
  only (`lib/reorder.ts`). A page left open from before the swap can still send
  an old tee, so both stay in `lib/garment-price-list.ts` for the shop's note.
- The Basic Tee's "softer shirt" offer and its way back now lead to the 3600.
  It shares plain color names with the Gildan, so the offer shows far more often.
- **Banana Cream is dark** (`lib/light-garments.ts`): "cream" in the name made
  it an off-white, and it is yellow.

## Short lists and "Is there something you didn't see?", 2026-12-30 — PR 272

Gabe asked for his standard blanks per product, and a path for everything else
that is "get a quote estimate first". Then, on the list: "Draft it".

- **The lists** are `lib/apparel-catalog.ts`, in the order the builder shows
  them. They came from 320 approved Printavo orders over two years. Structured
  hats and Hanes are out on his word. To add a garment: its row there, its
  colors in `lib/garment-price-list.ts`, its family in
  `lib/print-placements.ts`, its cost in GARMENT_COSTS.
- **A garment with no cost on file is an "Estimate first" card**, never a
  product with no price. So merging this before GARMENT_COSTS is updated is safe,
  and shows most of the new garments as estimates.
- **`features/apparel/GarmentRequest.tsx`** is the quote-first path. It is a
  special order underneath (total 0, quoteRequired, no payment link), and it
  replaced the "I need something not listed here" box on apparel only. Signs
  still have the box. While it is open `isApparelRequest` is true, so none of
  the configurator's answers reach the review, the email or Printavo.
- **One search**, `lib/garment-search.ts` behind `/api/garment-search`. SanMar
  first, S&S next, each style once. The page gets brand, style and name only;
  who sells it goes on the production note. The styles in
  `lib/garment-search-data.ts` were read off both sites on 2026-12-30: about
  2,600, and capped at 96 a brand on SanMar's side, so big brands (Carhartt,
  Nike, Port Authority) have gaps. The suppliers' feeds should replace it.
- **No mockup on the new garments yet.** Their photos are not measured
  (`lib/garment-zones.ts`), so the preview is the side-by-side one.
- **Hats and beanies are embroidered** (`lib/embroidery.ts`), priced from
  one object in `lib/embroidery-pricing-config.ts`. Live, that is the matrix
  exported from Printavo on 2026-08-22 ("Use our old embroidery pricing for
  now"); the draft PR below replaces it. The garment picks the method, so
  page.tsx works it out and never stores it, and hats never share a quote with
  shirts. Minimum 6. Digitizing is $35.00 as the customer sees it ("show $35",
  2026-12-31), `DIGITIZING_FEE`, IN the total once per quote, and off when they tick that we have stitched the design
  before; the email and production note tell the shop to check the tick.
  Embroidery on any other garment is still an estimate first.
- **At launch:** load the new GARMENT_COSTS in Vercel, redeploy, then check one
  new garment's price on the page.

## Offers and upsells, 2026-12-30 — live (PR 270)

Gabe: "can we better display the offers? I want to use the strategy of
upselling, down selling and whatever the other selling strategies and apply
them to our app". NO PRICE CHANGED and no new discount was made.

- **The deals can be reached again.** The only link to `/deals` was the burst on
  the hoodie badge, which shows in Thanksgiving week. Now: `DealStrip` on the first step, a
  deal line on the stickers and apparel cards, and a footer link. All read
  `lib/featured-deals.ts`, which reads `lib/deals.ts`.
- **`lib/order-offers.ts`** works out the rows under the builder
  (`components/OrderOffers.tsx`): "Worth adding?" and, folded away, "Over
  budget?". A row prices the changed order with the engine that priced this
  one and shows the difference. If it cannot reproduce the figure on the
  estimate bar, it shows nothing. Not on the Pro Desk, a deal, the hoodie
  special, paper or a hand quote.
  A regular-price step up is left out when one of our own deals sells that many
  of the same thing for less: 24 hoodies are shown the special's 50, not 48.
- **The review step's strip** (`lib/addons.ts`) leads with the sticker or tee
  deal. As before, a ticked row is requested, never charged.
- **After an order**, `features/NextOffers.tsx` suggests the same art on
  another product, in a new tab, below the pay button.
- **"Black Friday"** is off everything a customer reads outside Thanksgiving
  week. The shop's own notes still say it.
- **A tee deal keeps the order it was pressed from** (after PR 270): shirt
  color, placement and inks. It used to open in White with "2 colors". The
  deal's tee names some colors its own way, so `lib/garment-color-match.ts`
  finds the same color, then the closest and says so; with neither, the
  customer has to pick a color before the quote can be sent. Leaving a deal
  keeps the color the same way. Sizes are still entered again.
- Presses are counted as `offer_taken` in Web Analytics.
- To add a row: compute it in `lib/order-offers.ts`, handle its change in
  `takeOffer()` in `app/page.tsx`. `tests/order-offers.test.ts` and the offers
  flow in `tests/e2e/smoke.mjs` then hold the button to the figure.

## Shop figures live in server-only files, 2026-12-29

Gabe's rule (2026-12-15): customers see retail, only staff see cost and margin.
The order page now loads finished prices only. NO PRICE CHANGED.

- **Server only:** `lib/garment-markup.ts`, `lib/paper-pricing-config.ts`,
  `lib/paper-shop-costs.ts`, `lib/paper-4over-sheets.ts` and
  `lib/paper-4over-specs.ts`, beside the garment cost and supplier files.
- **The page loads:** `lib/paper-customer-prices.ts`, which reads
  `lib/paper-retail-prices.ts` (finished customer prices), and the
  print matrix, whose rows name which blank price applies (`garmentRow`: "1",
  "144" or "2496", the run size it starts at) and not how it was worked out. The
  catalogue sends `priceByRow` with the same three keys.
- **To change a paper price:** the shop's row first, then the customer's. The
  test compares every one of them to the cent.
- `tests/shop-figures-stay-on-the-server.test.ts` walks the imports of every
  page and fails if one reaches a server-only file. Add new cost files to its
  list.

## SanMar's live prices and stock, 2026-12-29 — built, on the site switched off (#269), never run against SanMar

SanMar answered the access request on 29 Dec: the owner signs their agreement,
then setup takes about two business days. Their Web Services guide is 24.8.

- **Three states** (`sanmarMode()` in `lib/sanmar-live.ts`):
  - *off*: any of `SANMAR_CUSTOMER_NUMBER`, `SANMAR_USERNAME`,
    `SANMAR_PASSWORD` is empty. This is where it stands.
  - *checking*: all three set. SanMar is asked after a page has been answered,
    and the Vercel log gets one `SANMAR LIVE <style>` line per tee: how many
    prices match the ones on file, how many moved and by what percent. Never a
    price. Nothing a customer or the staff sees changes.
  - *on*: `SANMAR_LIVE=on` too. **Only on Gabe's yes, after that line is read.**
- **On, prices:** SanMar's live price replaces the one in `GARMENT_COSTS`, S&S
  is still next where SanMar has none, and `GARMENT_COSTS` prices everything
  whenever SanMar does not answer. A price more than a third away from the one
  on file is not believed.
- **Never a sale price, from either supplier** (Gabe, 2027-01-01: "always use
  the default price, never the sale price"; S&S "same rule"). Both send "your
  price", which can be the sale price while a sale runs. `lib/supplier-sale.ts`
  spots it and the regular price stands in; with no regular price in the
  answer, the one on file is used. `tests/no-sale-prices.test.ts` holds it.
- **On, stock:** staff only. The Printavo production note says what SanMar had
  of each size when the order came in, and which sizes are short (S&S is
  next). Being short never changes the customer's price. A size is sold out on
  the page only when SanMar has none and there is no S&S price for it.
- **Calls:** by style, prices kept a day and stock an hour. A failure waits 5
  minutes, and a refused sign-in an hour, so that a wrong password cannot lock
  the shop's sanmar.com login. The guide asks for few calls and sets no limit.
- The password can be 28 characters at most (the guide).
- **Not built, not asked for:** purchase orders, and their FTP files.
- **Not known until access is on:** whether the colour and size names in the
  answers are the guide's, and how fast it answers from Vercel (port 8080).

## Garments priced from SanMar, S&S next, 2026-12-29 — live since 7:20 PM ET (#267)

Gabe: "for now let's just use sanmar for all garment purchasing", then
"Let's have sanmar be the first choice and next s&s". S&S's data feed has
answered 401 since before Christmas, so garments had no price at all.

- What the shop pays is in one private setting, `GARMENT_COSTS`, read off both
  accounts on 29 Dec: the regular prices, not that week's sale. **This
  repository was public that day. Never put a supplier's price in the code, a
  test, a comment or a PR.** Until the setting is filled in, tees are priced
  from S&S's feed alone, as before.
- `lib/garment-price-list.ts` (server only) has the styles, colors and
  suppliers. Its `garmentCost()` is the one place the order is written:
  SanMar, then S&S for a style, color or size SanMar has no price for, then
  none. None still shows "We'll confirm your price".
- `lib/garment-catalog.ts` builds what `/api/ss-catalog` serves (the route
  kept its name: the canary, the browser smoke and open PRs use it). A style
  with no cost on file is asked of S&S's feed as before. The Cutter & Buck
  hoodie is unchanged.
- All three tees are at SanMar, in every color but two: Heather Marmalade
  (3001CVC, a few left in 3XL and 4XL) and Russet (5000, S only) are priced
  from S&S. Colors keep the names customers already see; the production note
  gives SanMar's name and code.
- The shop sees the supplier on the Printavo production note, a line per
  garment and per supplier. The page, its script, the shop email and the
  public route name none, and the route no longer sends `markupRate`.
- `lib/sanmar-live.ts` asks SanMar's own service for prices and stock, once it
  is switched on: see the entry above. Until then no stock is known, so every
  listed size is offered.
- The tee deals' struck-through prices moved with the blank: $205.15, $333.91
  and $377.66 (were $196.15, $315.91, $359.66). The deal prices did not move.
- No photo for the Gildan 5000 (S&S's come only through the feed): the deals
  show the color swatch and "No photo. We'll send a mockup with your quote."
- The DTF draft (#262) reads garment prices from the same route, so it needs
  only a merge from main after this.

## No garment price, no total, 2026-12-29 (Gabe: "Do both")

S&S has answered our feed with a 401 since 2026-11-23, so `/api/ss-catalog`
500s. Printing and screens are priced here, so they still added up: 24 tees
at $137.11 with the shirts at $0.00.

- **The rule** (`lib/garment-cost.ts`): any garment being ordered with no
  price means no total, on the order page, kiosk, Pro Desk, review,
  confirmation, copied quote, shop email and Printavo. It asks whether THIS
  garment has a price, never whether the feed errored: the Cutter & Buck
  hoodie prices itself while S&S is down. One unpriced size counts.
- **The order still goes in**, as a hand quote (`total: 0`, `quoteRequired`,
  `garmentCostMissing`). The shop email and Printavo's production note list
  printing and screens separately and never sum them. The Printavo quote is
  filed at $0 with `GARMENT COST MISSING` in its name, and the Pro Desk
  Approve button stays off until somebody has priced it.
- **The server asks again** (`withholdUnpricedGarments` in `app/api/quote`),
  because a tab opened before a deploy still sends the low total.
- **Fixed-price offers are not touched** and totals come back on the next page
  load once S&S answers.
- **Still open: S&S itself.** Same key since August, and it priced a garment on
  28 Nov. Ask S&S why the account is refused before making a new key.

## The page and the bill, 2026-12-28 — built, draft PR, not live

A health-check order for two sticker designs showed $190.49 and asked for
$190.48. The page was wrong, not the bill.

**Cause.** Printavo rounds each invoice row to the cent and then adds. The app
added the exact rows and rounded once, on a belief written down on 2026-09-12
and never checked against a multi-design invoice. The tests' own model of
Printavo rounded once too, so they agreed with the app. Two real bills settle
it (the two ❌ rows above); the arithmetic is in `lib/printavo-rounding.ts`.

**Three places it showed:**

- stickers with 2 or more designs: `quoteStickerCart` now rounds each row;
- signs, banners and posters: the engine summed unrounded amounts, and past
  100 pieces the four-decimal per-piece price can multiply back to a different
  cent. `onTheInvoice` in `lib/signs-cart.ts` restates each design as its rows;
- tax on any flow: 6.25% of some amounts is exactly half a cent, and binary
  rounded it down (`estimateSalesTax(2.32)` gave $0.14, not $0.15).

**What moves for a customer.** The page moves to meet the bill. The bill itself
moves by one cent on a small share of orders: where a row or a no-hem credit
sat on exactly half a cent, and on carts at the $46.35 minimum, where the
top-up row now makes the total come out at the minimum exactly.

**Held by** `tests/printavo-line-rounding.test.ts`, which sweeps the taxed
total for every flow that raises its own payment link, against a model of
Printavo that shares no code with the app (`tests/helpers/printavo-bill.ts`).

**Not covered.** Paper. Its rows divide a run into a four-decimal unit, so
500 business cards at $33.82 file in Printavo as $33.80. No payment link is
raised for paper today and the shop invoices it by hand; the Stripe draft
(PR 255) charges the server's own figure instead.

**Not proven.** Whether Printavo takes tax on the sum of the rows or on each
row. Every bill read so far fits both. **Owed after merge:** one real sticker
cart of 3 or more designs, read against its invoice.

## Paper proof, stage 1, 2026-12-16 — built, branch pushed, no PR, not live

Gabe, 2026-12-16, six decisions: (1) draw OUR OWN guides from numbers, never
use or ship the supplier's template images or file names; (2) safe area is
1/16 inch inside the cut line, no 1/8 tier; (3) a tall card or postcard is the
SAME product at the SAME price as a wide one, so a Wide / Tall choice (follows
the art when there is art; business cards and postcards start Wide, rack cards
Tall) and the shop sees which; (4) customers SEND ART WITH BLEED and the shop
does not extend edges, so the copy asks for it; (5) an optional back-art
upload when a back prints; (6) ADVISORY ONLY: nothing blocks ordering.

**Scope:** business cards 3.5 x 2, rack cards 3.5 x 8.5 and 4 x 9, postcards
4 x 6. Plain rectangles, bleed 0.0625 and safe 0.0625 per side (measured on 44
flat-product template sheets, worst error 0.011 inch). Every other paper
product shows today's "Your request" preview and sends no proof: absence of a
row in `lib/paper-proof-geometry.ts` IS the fallback.

**What a customer sees** (`features/paper/PaperProofCard.tsx`): where the
"Your request" card was, their art with the cut line (solid), bleed edge
(dashed) and safe area (dotted) drawn over it, per side; Wide / Tall chips;
Front / Back chips when the back prints; a "Zoom in on a corner" view; the
checks; the three-line key; a caption that says LAYOUT PREVIEW ONLY and lists
what is not checked (fonts, colour mode, text near the edge). Checks, all
advisory: sharpness (pass >= 295 ppi, warn 150 to 294, "Too small" under 150),
shape (within 1.5% of the cut size or the cut size plus bleed), bleed reach
(only when the outer ring is coloured), "Back not added". PNG and JPG draw;
PDF, AI, EPS and SVG show the empty template and a "Received" strip, and the
shop checks the real file by hand. Never "approved", never "print-ready", no
money, no supplier name (`tests/paper-proof-language.test.ts` sweeps every
string). On a phone the artwork step shows its own copy of the card right under
the upload boxes (the aside sits below the footer); the review step folds the
key into a disclosure.

**Where things are:** `lib/paper-proof-geometry.ts` (the numbers, wide / tall,
the template id), `-checks.ts` (pure rules, thresholds as constants),
`-layout.ts` (one drawing description, two renderers), `-copy.ts` (every
sentence, customer and shop), `-payload.ts` (build and SANITIZE),
`-read.ts` (browser: decode, outer ring), `-render.ts` (the PNG for the shop),
`-attach.ts` (which proofs fit the body); `components/preview/PaperProofSheet.tsx`
(the SVG); `features/paper/usePaperProof.ts` (ONE model: reads keyed by the
File, layout, payload, back file), `PaperProofCard.tsx`, `PaperBackUpload.tsx`.
`app/page.tsx` gained one hook call, one card, one spread and a few lines in
the submit; the logic stays out of it.

**The payload and the shop's lines:** `order.paperProof` (a sibling of
`artwork`, NEVER inside `product`): `{v:1, templateId, layout, layoutBy,
sides:[{side, kind, px?, ppi?, fit?, checks:[{id, code}]}]}`, codes and
numbers only. `cleanPaperProofOrder` in the quote route and `sanitizePaperProof`
in the email and Printavo builders keep only whitelisted codes under the check
they belong to, re-derive the template id from the spec, clamp numbers and cap
arrays, so a hostile payload injects no words. The shop email gets a "Proof the
customer saw" group (layout and why, each side, "layout preview only") and the
Printavo PRODUCTION note a `PAPER PROOF (shop only)` block beside the cost
block; never the customer note or a line description. The back file rides as
`artwork:back` (the route already calls it "Back art" and the order's own file
"Front art"). Each drawn side also rides as a `proof:front` / `proof:back` PNG
on the existing proof parts, within `remainingInlineBudget`, with
`proofsDropped` when out of room. The email's "Our proof" row says "Layout
only" for paper.

**Invariants held:** `product.type` stays "Paper Printing" and no `supplier`,
`garmentType` or `signType` is on a paper product; `isStickerOrder()` is false
with a proof attached (asserted in unit tests and, on the real captured payload,
in `tests/e2e/paper-proof.mjs`); no payment link, no money, no pricing change,
`paperQuoteOrder` untouched. The source-regex guards in
`tests/paper-validation.test.ts` still pass: the proof is spread from the hook
into the paper payload, and `const previewCard = isPaperSelected` is verbatim.

**How it was checked:** `npm test` and `npm run test:future` (3,781 tests; 259
new), `npx tsc --noEmit`, `npx eslint .` (13 warnings, the baseline), `npm run
build`. Every new guard was mutation-checked (a hand edit that breaks it, see
the test fail, restore): 92 in the unit suite, 8 in the browser check. Of the
survivors, four were equivalent code (one was dead and is gone) and two were
real and are now covered: a back file left behind after switching to a blank
back (only the browser check can see it) and the hook's skip for huge pictures
(a source guard). `npm run test:e2e:paper` (not wired into CI) drives the real
page at 1280 and 360 with `/api/quote` STUBBED, uploads on a business card,
rack card and postcard, taps Wide and Tall, adds a back file, zooms, submits,
and asserts `paperProof`, `artwork:back` and `proof:front` in the captured
multipart body, and that the server's sanitizer keeps the browser's proof
exactly as sent (160 checks, against the production build). `npm run test:e2e`
(the existing smoke) still passes. Chromium only: Safari and Firefox are
unchecked (stroke dash scaling, SVG images from blob URLs).

**Follow-up the same day (Gabe, 2026-12-16): "Yes [keep Back not added] but
give users the option to send art at a later date or via another format, size
or email/upload".** Three changes, each easy to revert:
- *Send a side another way.* A side with no file offers four plain choices:
  "Upload it here" (the default), "I'll email it or send a link", "I'll send it
  later", "I have a different file type or size and will send it separately".
  Any but the first REPLACES that side's "no file" warning with a calm line
  (the shop's address as the footer shows it, as a mailto link, and a request
  to put the quote number in the message: they get it when they send the
  request); "Upload it here" restores the checks; a side with a file is never
  asked. It is one whitelisted word per side in `paperProof`
  (`delivery: email | later | other`, absent means upload), kept only on a side
  with no file, sanitised in the route and again in the email and Printavo
  builders, and said to the shop in our own sentences ("Back: no file yet,
  customer will email it or send a link"). The back asks once the front has
  been dealt with (a file, or an answer) or when the Back tab is opened, so an
  empty card is not two lists of four buttons. Advisory: nothing blocks, no
  money, no "approved", no supplier name. The state lives in the hook; a file
  landing on a side clears its choice, and a new quote clears them all.
- *Paper tips for every paper product.* `ArtworkGuidance` no longer shows the
  die-cut line and white-vinyl rows for ANY paper product: the four measured
  sizes keep their own rows with a pixel count, every other paper product gets
  generic paper rows (`paperGuidanceGeneric`, no count, "usually 1/16 inch").
  It reaches the page as `paperProof.guidance`; stickers, signs and apparel
  read exactly as before. To revert: pass `paper={null}`.
- *"Same price either way."* under the Wide / Tall chips
  (`LAYOUT_SAME_PRICE`). It states no amount. To revert: delete the line.
`origin/main` (#249, #254) was merged into the branch with no conflicts.

**Art pending is flagged** (Gabe, 2026-12-16: "yes to flagging orders whose art
is still to come"). A paper order with any side that has no file and is marked
"I'll email it or send a link", "I'll send it later" or "different file type or
size" gets `ART PENDING` in the shop email subject, right after NEED TO QUOTE
(`NEED TO QUOTE — ART PENDING — GS-… — 500 Business Cards — NEED BY Mar 1`),
and the Printavo tag `#ArtPending`, after `#NeedsPricing`. One function,
`isArtPending` in `lib/paper-art-pending.ts`, asked by BOTH builders over the
SANITISED proof, so the two cannot disagree and a hostile payload cannot raise
it. NOT flagged: every side has a file; sides on "Upload it here"; no file and
no choice at all (nothing was promised). The Printavo nickname, the customer
note and every line description are untouched. Tags are plain strings sent on
`quoteCreate` and nothing in the code creates or registers one, so
`#ArtPending` follows the `#NeedsPricing` convention; check that the first real
one shows up on the quote.

**Not done, and decisions that are Gabe's:**
- Thresholds (295 / 150 ppi, 1.5% shape) and the 1/16 inch safe area are
  advisory and not confirmed by prepress or the print partner's rep.
- The proof PNG reaches the shop email only; Printavo gets the text block, not
  bytes. A permanent link on the Printavo job would need the blob store.
- There is no per-row `verified` gate: the four sizes are measured, drawn and
  captioned as a preview. Stage 2 (other flat products), 3 (folds) and 4
  (die-cut, booklets, PDF pages) are not started.
- Words customers now see: "Proof preview", "bleed", "Looks right from here."
- What the shop does with a side marked "I'll send it later" (there is no
  reminder, no hold on the job, and nothing flags the email subject): the app
  only tells the shop, in the proof block, and tells the customer where to
  send it and to quote their number.

## Pro Desk ends in an approved invoice, 2026-12-07 — built, PR open, not live

Gabe, 2026-12-07: "I need the end result to be an invoice they can pay, not a
quote. I will be approving the cost, so I won't proceed unless its pricing is
right." Also: a QR for the client to upload art from the Pro Desk.

- Staff (Pro Desk) orders no longer show a pay code straight away. The
  register shows an approval card: approver PIN -> "Check Printavo's total"
  (reads the quote's own total and amount due, read-only) -> "Approve $X and
  make it an invoice" -> pay QR appears.
- In Printavo a quote and an invoice are the same order; the status decides
  which list it sits in (PRINTAVO-PROBE.md). Approval calls `statusUpdate`
  with `PRINTAVO_INVOICE_STATUS_ID`. Nothing is emailed. **`statusUpdate` is
  unproven against the live account until the first real approval.**
- Needs one env var, then a redeploy: `KIOSK_APPROVER_PIN` (separate from
  `KIOSK_PIN`, which was built for no-money actions). Unset ->
  `/api/kiosk-invoice` answers 503 and the card says it isn't set up.
- The status: Gabe said "it's just invoice". The app looks up the Printavo
  status named `Invoice` (override the name with `PRINTAVO_INVOICE_STATUS`,
  or skip the lookup with `PRINTAVO_INVOICE_STATUS_ID`). No match, or two,
  fails closed. The `statuses` query is unproven until the first approval.
- Receipt (Gabe, same evening, both kiosks): after the pay code the register
  asks Printavo every 5 s (`/api/kiosk-receipt`, `readOrderPayment`) and,
  once `amountOutstanding` drops, offers Email / Print / No receipt. Email
  goes ONLY to the Printavo order's contact address, once per order, via the
  app's existing provider; the screen shows it masked. Print is the
  browser's print dialog with only the receipt visible (globals.css
  `html.printing-receipt`). `invoice(id)` is read if `quote(id)` comes back
  empty after approval: unproven until a real approved order is paid.
- Art upload QR panel is bold on the counter kiosk too, not just the Pro Desk.
- **Found and fixed:** the phone art upload QR said "isn't switched on for
  this deployment" on the LIVE site (checked 2026-12-07 on /kiosk). The
  hand-off and drop-off routes gated on `BLOB_READ_WRITE_TOKEN`, which the
  OIDC-connected store doesn't have; uploads themselves work. They now use
  `readClientUploadsReady()` like `/api/artwork-upload`. Unproven end to end
  until a phone upload is tried after merge.
- Client self-serve is unchanged: priced orders show the pay code, estimates
  show none.
- Art upload QR already existed in every flow; on the Pro Desk it is now a
  bold "Client upload QR" panel.

## Kiosk register and Pro Desk, 2026-12-07 — built, PR open, not live

Gabe, 2026-12-07: a client self-serve kiosk that ends at "a register for the
s[taff] to run the charge or QR code for them to get a pay link", and a
version "for a print pro to use with more on the screen and less aesthetic
charm" — "more meat for the most usability and less pages".

- **Register** (`components/kiosk/KioskRegister.tsx`, `lib/kiosk-register.ts`):
  the kiosk confirmation shows a QR code of the quote's Printavo public
  invoice page and a button that opens the same page on the counter screen.
  Still NO payment request for a kiosk order — nothing is emailed. Offered
  only where the website itself would bill (the lib/auto-bill decisions asked
  with `kioskSession: false`); estimates are staff-mode only, behind "price
  checked"; paper never. **Unproven: that Printavo's public invoice page takes
  a card without a payment request.** The first real counter order is the
  check — scan the code and look for a pay button.
- **Pro Desk** (`app/kiosk/pro`): the same flow with `layout: "pro"` — every
  panel on one screen, tokens tightened under `[data-pro-desk]`, no holiday
  theme. Same KIOSK_PIN as the counter's Staff button. The four step panels
  in `app/page.tsx` are now constants (`detailsPanel`, `artworkPanel`,
  `contactPanel`, `reviewPanel`) so both layouts render one copy.
- Moves no billed figure: no rate, no arithmetic, no payment request. It
  touches `app/api/quote/route.ts` only to add the `register` field.

## Retail price, 2026-11-11: the 3% is in the price book (Gabe's decision, option A)

> "We will not charge 3%, we will increase our retail price by 3% and discount
> those who pay via ACH." Then: **A** — retail everywhere, refund the 3% after
> an ACH payment. Printavo's payment page offers ACH. **Sales tax is always on
> the retail (higher) price.** Test numbers change together with the prices.

**What it is.** Every price the app shows or bills is the old price + 3%. There
is NO card fee, surcharge or add-on at checkout, under any name —
Massachusetts bans card surcharges and allows a discount for cash. A customer
who pays by bank transfer is refunded the 3% afterwards; the shop issues it.

**Where it lives.** One file, `lib/retail.ts` (`RETAIL_UPLIFT`, `retail2`,
`retail4`, `engineTerms`, `achRefund`). It is applied AT THE SOURCE — each
rate, fee and floor is a retail number where it is defined — so the screens,
the email, the Printavo lines, the tax and the deposit ceiling all read retail
without a change, and the invoice lines sum to the screen because they are the
same numbers:

- stickers: the per-sticker unit (to 4 dp, what Printavo stores), setup
  (15.45 / 7.73), the minimum (46.35), shipping (tiers 8.24 / 12.36 / 18.54 /
  25.75 and Ground Advantage rates);
- signs & banners: every rate, fee and add-on in `lib/signs-pricing-config.ts`
  (the config is written out field by field and `tests/retail-uplift.test.ts`
  fails if a new PRICE is added without the uplift);
- apparel (estimate only): every print cell, the screen fee
  (`lib/apparel-pricing-config.ts`) and the blank (`lib/ss-activewear.ts`).

**What deliberately did NOT inflate:** shipping tier THRESHOLDS ($75 / $200 /
$500 of goods are old-book figures — a retail subtotal is converted back with
`engineTerms` before comparing, so no order moves tier); percentages (rush 25%,
discount codes) which scale by themselves; the 2/3 second-side ratio. The one
retail threshold is `FULL_PAYMENT_CEILING` ($4,999.99), which Gabe set against
"the amount charged (incl. tax)" — and that is retail now.

**The refund** is `achRefund(preTaxRetail)` = retail − retail/1.03, to the cent
(retail $327.13 → $9.53). Tax is NOT refunded. It is carried on `QuoteTotals`,
shown on the review and confirmation screens (`features/BankTransferNote.tsx`),
written on the shop email ("If paid by bank transfer") and on the Printavo
customer note ("Pay by bank transfer (ACH) and save $X"). Whoever issues the
refund reads it off the order.

**Regenerated:** `tests/price-sheet.test.ts` (199 rows), `signs-price-sheet`
(130), `apparel-price-sheet`. The regeneration refused any row further from
(old × 1.03) than rate rounding allows — every row passed, so those diffs are
the 3% and nothing else. `verification/independent-oracle.ts` was updated from
the decision (1,731 configurations agree). `npm run audit:anchors` prints the
retail figures; the health check reads that, not a copied table.

**Still open:** (1) the reconciliation above; (2) the apparel estimate screens
do not yet say a bank-transfer discount exists when the shop invoices (the
skill's item 3) — they show the retail figure; (3) the unmerged customer quote
link (`claude/customer-quote-link`) was converted off its 3% card fee locally
and needs pushing; (4) done 2026-12-30: embroidery's cells take
`retail2` like the rest.

## 50 Hoodie Special button in apparel, 2026-11-23 — built, draft PR, not live

Gabe, 2026-11-23: "a button in the apparel section, for the 50 hoody special.
It should be a flat fee, nothing will change the end price ... as long as it's
2 colors or under, there should be 2 pricing outcomes."

- **Offer (now $21 / $28, 2026-12-29; $21 / $23 in the 2027-01-02 draft):** `lib/hoodie-special.ts` — $27 front, $33 front and back, XS-5XL
  one price, up to 2 inks per side, setup included, 50 pieces or more, the
  8 colours on his special art. All numbers in that one object.
- **One blank, hard rule (Gabe, Nov 23):** Cutter & Buck's Clique Stockholm
  Pullover Hoodie, MQK00107, colours under its own names (Black, Dark Navy,
  Grey Melange, Anthracite Melange, Ash, White, Royal Blue, Red). No garment
  picker. Bought from Cutter & Buck direct, so it is not in the S&S catalogue
  and the preview draws a swatch, not a photo.
- **2 inks per side, hard rule (Gabe, Nov 23):** menus stop at 2, one front
  and at most one back, art that reads busier needs the customer's tick that
  it prints in 2, and `app/api/quote` refuses a special that breaks any rule
  or whose price isn't the flat rate. Underbase on dark hoodies is part of
  the print, not one of the 2. The shop email and Printavo row say
  "HARD LIMIT: 2 ink colors per side".
- **Button:** a card at the top of the apparel step; while the special is on,
  `features/apparel/HoodieSpecial.tsx` replaces the catalogue (colour, front
  or front-and-back, placement, ink capped at 2 per side, size grid required).
  "Switch to a regular quote" leaves it; only the size grid is reset.
- **Price:** `quoteHoodieSpecial()` returns the normal `ApparelCartQuote` shape
  with one garment line at the flat unit and zero printing, setup, underbase
  and rush, so Printavo gets ONE row (printing/setup rows are only written
  above zero) and the summary, review, email and copy text need no new shape.
- **Shop sees it:** "*** PROMO ***" line and "Flat rate" in the shop email; the
  Printavo row note and nickname name the special. Still `#Apparel`, still no
  payment link (`isStickerOrder` false, pinned in tests).
- **Ends:** the card disappears after Dec 1 on Salem's clock (not UTC); a quote
  left open past midnight is refused with a line telling them to switch back.
- **Regular apparel untouched:** minimums, colour order, placements and the
  matrix only change behaviour when `promo === "hoodie-50"`.

## The order page adapts to what customers order, 2026-11-21 — built, draft PR, not live

Gabe, 2026-11-21: "Build both" — (1) the app re-sorts itself from what
customers pick and order, Black/Navy/Sport Grey pinned on top; (2) a weekly
review that only suggests changes. This is (1) plus the data (2) reads.
Built on `claude/sort-garment-colors` (#222), whose hand-written order is now
the starting point the learned order works from.

- **Counted:** colour, garment, print location and size picks per page visit
  (`lib/usage-beacon.ts` → `POST /api/usage`), the same four read off every
  apparel quote that reaches the shop (`/api/quote`, server-side), and funnel
  steps per product. No cookie, no id, nothing about the visitor; the
  scheduled test identity is dropped. Blob store, `order-usage/` in
  production, `order-usage-preview/` on previews.
- **Sorting:** `lib/adaptive-color-order.ts`, applied in `/api/ss-catalog`.
  Every knob and the pins are in `lib/order-adapt-config.ts`. Rebuilt once a
  day after a catalogue response; a broken store means the hand-written order.
- **Weekly read:** `GET /api/usage/report?days=7` with `USAGE_REPORT_KEY`
  (read-only, `x-usage-key`) or `ADMIN_SECRET`. Needs `USAGE_REPORT_KEY` set
  in Vercel Production to be readable without the admin secret.
- **Not counted:** whether a quote was PAID — that is in Printavo; the report
  lists the period's quote numbers to look up.

## Customer's due date in the shop email and the Printavo list, 2026-10-29

**Gabe: "I'm still not seeing it in the email I get confirming a quote has been
submitted."** Cause: `buildQuoteEmail` renders the shop email twice, as plain
text and as HTML, and only the TEXT body had a TIMELINE section (needed in hand,
deadline, delivery). Gmail shows the HTML, so the date was never visible. The
subject line and the Printavo job list never carried it either.

**Fixed:** one `timelineLines` array now feeds both bodies; the HTML gains a
Timeline section AND a boxed "NEED BY Dec 2 (FIRM)" line above the customer
block; the subject ends `— NEED BY Dec 2`; the Printavo nickname ends
`- NEED BY Dec 2` (order tracking still matches, the number comes first).
`lib/need-by.ts` builds the label once and parses the date by hand (a
date-only string through `new Date()` is UTC and prints a day early in
Massachusetts). A firm deadline is marked, a flexible one is not. With no date
there is no label; Printavo still gets its 14-day placeholder in the due-date
fields, which is NOT the customer's date. The customer's own confirmation
email still quotes no date, by design (see lib/order-confirmation.ts).

## Paper printing, 2026-10-23: a quote-request flow, switched off for prices

**Gabe, 2026-10-23: "Can we add paper printing options to the app?"** Then,
when asked: paper is printed through his **4over** trade-partner account
(business cards, rack cards, postcards, "etc."); the customer flow should be
**instant price, pay online**; prices **4over cost + his markup**; products
business cards, rack cards, postcards, trifold brochures, letterhead, menus.

**What shipped (a quote request, deliberately):** the full flow (card, builder,
review, confirmation, shop email, Printavo quote) with NO price and NO payment
link. It was built that way because the instant-price half cannot be built
honestly yet: this repo has no 4over credentials and has never seen a 4over
price, and a guessed cost on a flow that bills with nobody looking is exactly
what AGENTS.md exists to prevent. The shop email says `NEED TO QUOTE`; Printavo
gets `#Paper` + `#NeedsPricing` and one $0 line under `GORILLA-PAPER-<PRODUCT>`.

**Where things are:** `lib/paper.ts` (the catalogue: products, sizes, stocks,
quantity breaks, NO prices), `lib/paper-pricing-config.ts` (4over cost table,
markup, `pricesConfirmed = false`, all empty), `lib/paper-pricing.ts`
(cost + markup engine; every missing number is a refusal, never a $0 or a sale
at cost), `features/paper/PaperRequestBuilder.tsx`. `lib/order-flow.ts` gained
`isPaperProduct` (shape only, loses every tie to stickers/apparel/signs) and
deliberately NO authority predicate. The route replaces a paper order's
`pricing` wholesale (`paperQuoteOrder`) and refuses a payment link for paper
(`!isPaper`), so a tampered `pricing.total` cannot reach an invoice line.

**Business cards made simple, 2026-12-15 (Gabe):** "really simple with the
common size (us standard), typical finish (uv coated), typical quantities (500,
1000, 2500, 5000), and common weight (16 pt)". So business cards now offer one
size (`BUSINESS_CARD_SIZE`), one stock (`BUSINESS_CARD_STOCK`, "16pt UV
Coated"), no finishing; single or double sided stays.
Same day he sent his price sheet ("use these prices, use margins for our
backend info. and use these quantity options as well"): quantities 25, 50,
100, 250, 500, 1000, 2500, each with cost per card, total cost and retail.
It lives in `businessCardSheet` (lib/paper-pricing-config.ts); retail becomes
`paperRetailPrices` (sell price per `paperCostKey`, `null` = hand quote, wins
over cost + markup) and cost becomes `paperShopCosts`. Cost and margin go
ONLY in the Printavo production note ("PAPER COST AND MARGIN (shop only)"),
never the customer note or the shop email. The sheet has one price per
quantity, the same for single and double sided (Gabe confirmed the same day). A listed price
is SHOWN (builder, bar, review, confirmation) and written on the shop email and
the Printavo description ("Listed price: ..."), but paper still raises NO
payment link: the shop invoices by hand. Pay online for business cards would be
item 3 below, scoped to the retail table.

**Rack cards the same way, 2026-12-15 (Gabe's two price sheets):** 3.5" x 8.5"
and 4" x 9", both "16pt UV Coated" (16PT C2S, 4/4, UV on the 4-color side,
no drill hole), printed or blank on back at the same price
(`paperSidesSamePrice`). Sheets are `rackCardSheet` and `rackCardLargeSheet`
in lib/paper-pricing-config.ts (to 75,000 and 80,000). Every run size 25 to
80,000 is offered (Gabe: "go all the way to 80k"); 3.5 x 8.5 at 80,000 is off
the sheet, so a hand quote. The 4 x 9 sheet's 100 row costs more per card than
75 ($0.5369 vs $0.3390); Gabe: keep it, that is what the supplier charges.

**Every 4over product, 2x cost, shipping at cost, 2026-12-15 (Gabe):** "add
every product to the paper section, with 100% markup", then "double yes"
(customer price = 2 x 4over cost, business and rack cards repriced too), then
shipping "simulate various orders and the cost of shipping to each state, usa
only", charged "At cost". What changed:

- **Price.** Sheets keep only 4over cost; `costRow()` sets retail to
  `PAPER_MARKUP_MULTIPLIER` (2) x cost total. Business and rack cards dropped
  4over's "Markup Price" column (about 11x cost).
- **Products.** One standard 4over spec per kind (21 products), read from the
  shop's 4over account and kept in `gorilla-lab/4over/products.json` (shared
  project folder). `gen4over.py` (same folder) generates
  `lib/paper-4over-catalog.ts` (catalogue) and, on the server only,
  `lib/paper-4over-sheets.ts` (cost rows) and `lib/paper-4over-specs.ts` (the
  exact 4over setup). The script still writes the setup into the catalogue as
  `spec4over`: move it over after a run. A new or changed cost row also needs
  its customer price in `lib/paper-retail-prices.ts`; the test says which. Do
  not hand-edit the generated files. Postcards, brochures, letterhead and menus kept their ids.
  Products with one way of printing set `sidesFixed`; the rest offer printed
  or blank on the second side at the same price. Odd 4over rows are kept as
  4over shows them (hang tags 7,500 cheaper than 5,000).
- **Shipping.** `lib/paper-shipping.ts` + generated `lib/paper-shipping-data.ts`
  (`genship.py` from `gorilla-lab/4over/shipping-raw-2026-12-15.txt`): 4over's
  quotes for one reference order (7x10 14pt greeting cards) at 8 run sizes to
  every state capitol and to the shop (SHOP row). A product ships as
  area x `shipStockFactor` reference cards; the price is read off the state's
  row (straight line between runs, proportional past 10,000). Ground, 2-day air,
  next day by 5pm (none for AK/HI). State comes from the ZIP
  (`lib/us-zip-state.ts`). Pickup carries the SHOP ground price (4over ships to
  the shop either way). It is an estimate; email and Printavo say so, and name
  no supplier and no cost (the Printavo description is customer-visible).
- Paper still raises NO payment link: the shop invoices by hand.

**What turns instant pricing on (not done, needs Gabe):**
1. 4over trade costs per product/size/stock/sides/quantity: an export, or API
   credentials plus their docs (a public + private key pair issued by 4over's
   API department; never in chat, Vercel env vars only). Enter them in
   `paperCostTable`, keyed by `paperCostKey()`.
2. His markup (one number, or per product) in `paperMarkup`.
3. A paper auto-bill decision, modelled on `decideSignsAutoBill`, a server
   reprice for paper, and the ceiling/deposit rules. Shipping from 4over to
   the shop or the customer needs a decision too.
4. A real test order **reconciled to the cent** against the Printavo invoice,
   recorded in `## Reconciled`. Then `pricesConfirmed = true` and the card's
   fulfilment line becomes "Instant price · pay online" in the same change.

**Guesses worth Gabe's correction:** the stock/size/quantity menu in
`lib/paper.ts` is the customer-facing catalogue as I understood it, NOT mapped
to 4over product codes. Paper rides the **slow turnaround lane** (14 business
days) until Gabe gives a real number. The paid-in-full → "Lab Order Placed"
Printavo automation is "all but apparel", so once paper bills it WOULD sweep
paid paper orders into the lab workflow; revisit then.

## Newsletter sign-ups go in a Google Doc, 2026-10-20 — built, NOT yet connected or proven

**Gabe's decision**, answering the open question about where the list should
live: "Store sign ups in a Google doc." (The blob store was found to be public;
the list is written private; every sign-up failed. See the 2026-10-19 entry.)

**Built on the #209 branch, dormant until configured.** With neither variable
set, behaviour is exactly what it was.

- The Doc exists and is private to gorillaprinting@gmail.com (checked with the
  Drive connector: one permission, owner): *Gorilla Salem newsletter sign-ups*,
  id `1aQ74nssk3lhIs3JR-L4kclvjjuAnpMrdBCPYsZXXPTc`.
- `lib/subscriber-ledger.ts`: the list as readable lines, one per change, last
  line wins, behind the same three-method `SubscriberStore` interface — so the
  consent rules in `lib/subscribers.ts` are untouched and are what the tests
  drive. `lib/google-docs-transport.ts`: a service-account sign-in and the two
  Docs calls. `lib/subscriber-store.ts`: `subscriberStore()` picks the Doc when
  configured, else the blob store; every caller now asks it.
- Set `GOOGLE_SERVICE_ACCOUNT_JSON` + `SUBSCRIBER_DOC_ID` to turn it on. Steps,
  and the error each mistake produces, are in `NEWSLETTER-GOOGLE-DOC-SETUP.md`.
- A half-set pair is its own state and fails loudly with the reason, rather than
  falling back to a store known not to work.

**What is proven:** the line format round-trips; the sticky unsubscribe holds
through the real consent functions against a Doc-shaped store (each step a
separate store, as in production); a repeat order adds no line; the whole list
is read once however long it is; the sign-in signature verifies against the
matching public key; the write is the exact `batchUpdate` request Google
documents; every refusal carries Google's explanation. 34 + 24 + 12 = 70 new tests (2607 to 2677).

**What is NOT proven, and cannot be from here:** that Google accepts any of it.
There is no Google credential in this environment. Two assumptions are
unchecked against the live API: that text inserted with `endOfSegmentLocation`
as `"\n" + line` lands as a new paragraph (the parser tolerates a line glued to
the heading in case it does not), and that `documents.get` returns the body in
the shape `textOfDocument` reads. **The first real sign-up is the test.** Its
failure reason will be in the shop email's Newsletter row.

**A mutation found a real gap.** Swapping the two status words in the line
parser changed nothing, which showed the leading `SUBSCRIBED`/`UNSUBSCRIBED`
word was a decorative label: editing it by hand would have been ignored, and
the person kept on the list. It is now honoured (`MARKED_BY_HAND`), because
for a consent record the safe direction is to obey.

**Privacy claims corrected.** Two comments said "no third party holds it".
Google hosts a Doc as it already hosts the shop's Gmail, where every opt-in is
also recorded; the accurate claim is that the list sits in an account the shop
owns and nothing sends it to a mailing service. The customer-facing promise
("we will not sell your information") is unchanged and still true.

## First look at production on #207, 2026-10-19 18:29 UTC — one error fixed, the one behind it found

**Written 2026-10-19 by the interactive session, from the logs.** Production
= `dpl_5AYrcBdC8WZvnxR6ZU5GNhJFtDVc` = `main` @ `72cb354` (#207). The scheduled
health check was fired by hand at 17:52 UTC.

**No order was placed on this build in the 36 minutes after that.** All
production traffic in the hour was two `GET /api/press` calls, both at
17:52:08 and both to the *deployment URL*, not `labs.gorillasalem.com` (so
probably a deploy-time check, not a person). Nothing reached `/api/quote`. So
the shop-email newsletter row and the sign-up-before-email ordering — the
other half of #207 — are **still unobserved in production.**

It is also worth saying what this adds up to. In this thread orders have
appeared only when Gabe asked his own agent to place them; the 16:43 and
16:46 orders on 19 October **precede** the 16:55 scheduled fire, so a
scheduled run did not place those. Every scheduled session inspected has
reported `REQUIRES_ACTION` within minutes (and those records are unreliable
— see the entry below), and none has produced a log line or a repo record
that can be tied to it. Treat "the scheduled health check places orders" as
**unproven**, not as the working assumption.

**The press line, fifth error in a row:**

    PRESS ACTIVITY unavailable: Printavo: 'first' must not be greater than 25

The complexity error is gone — #207 worked. It had been hiding this one:
the query asked for 40 invoices and Printavo allows 25 on any connection.
That figure was in the repo the whole time (the morning-brief routine's own
prompt says "Max page size is 25"), and a cost model fitted to a complexity
number said nothing about it — it priced 40 invoices without complaint. The
clamp I wrote read only the complexity limit; it would have allowed 48.

The same mistake was already in two queries that had never run, so had never
failed: the reconciler's `lineItems(first: 50)` — **one more reason the
reconciler's "Line items add up" check has never worked** — and the `sizes`
fallback shape. All three are now ≤ 25, behind one constant, with a test
over the whole file.

**One new thing to read in the logs.** With only 25 invoices allowed and the
API's default ordering unknown, "no line on the hero" is ambiguous: a quiet
week and a page of old invoices look identical. Each uncached fetch now logs

    PRESS ACTIVITY page: 25 invoices, newest 2026-10-19, oldest 2026-10-12, 14 inside the 7-day window

(dates and counts only). If "newest" is last year, the page is wrong and the
fix is the sort argument — whose enum is still unconfirmed; if it is
yesterday, the week really is quiet.

## Press line, tenth finding, 2026-10-23 17:03 UTC: the sort WORKED; the check was too strict

**Written 2026-10-23 from the production logs of `dpl_Hc6W16L9p2Q8N2nZVggk11Mcs8xu`
(#213, `cb5767b`).** The evidence line did its job. The 25 dates, in the order
Printavo returned them for `sortOn: VISUAL_ID, sortDescending: true`:

    2025-07-21 2025-12-10 2025-07-23 2025-07-22 2025-07-21 2025-07-21 2025-06-12 2024-09-16 | 2026-10-22 2026-10-22 2026-10-20 2026-10-14 2026-10-07 2026-10-05 2026-10-05 2026-09-29 2026-09-28 2026-09-27 2026-09-24 2026-09-23 2026-09-22 2026-09-22 2026-09-17 2026-09-16 2026-09-16

So the ninth finding was wrong about the cause. Eight OLD orders carry order
numbers higher than anything current (hand-numbered or imported), and after
them the page descends cleanly, newest first, down to mid-September. The sort
works; #212's first-row-versus-last-row check refused exactly the page it was
written to find. Nothing wrong was ever served.

**Fix:** `pageTrendsNewestFirst` judges the trend (at least three quarters of
dated steps not ascending: this page is 22 of 24; a page the wrong way round
scores 0), and the stop rule for a proxy sort reads the LAST row, so the old
stragglers at the top are not mistaken for "already past the window". The
rows are then sorted by date in code as before. Expect, after deploy, a
`PRESS ACTIVITY page:` line with newest 2026-10-22 and about 3 invoices inside
the 7-day window (22 Oct x2, 20 Oct). Whether the hero then shows a count
depends on the pieces in those (the line stays hidden under 50 pieces).

Other facts from the same line: `Invoice` has `startAt`, `dueAt`,
`customerDueAt`, `invoiceAt`, `timestamps`, `totalQuantity` and `status`;
`inProductionAfter`/`inProductionBefore` are `ISO8601DateTime`. A
production-window count remains possible later and is NOT being done: it
would change what the hero means.

## Press line, ninth finding, 2026-10-22 17:04 UTC: the order number is not creation order

**Written 2026-10-22 from the production logs of `dpl_94QVGq29t953sxVvzhKPrd3iDdMX`
(#212, `0bd6774`).** Printavo accepted `sortOn: VISUAL_ID, sortDescending: true`
(no schema error), and the newest-first check added for exactly this case
refused the page rather than serving it:

    PRESS ACTIVITY unavailable: Printavo: sorting invoices by VISUAL_ID descending (proxy for creation order) did not return newest-first (first row 2025-07-21, last row 2026-09-15)

So sorting by order number does NOT give newest-first here: the first row is
older than the last, and neither is recent (the newest row is 2026-09-15; the
shop's test orders of 19-21 October are quotes, which this `invoices`
connection may not include at all). Possible causes, not yet told apart: the
sort is textual rather than numeric, visual IDs were not issued in creation
order, or `sortDescending` is applied differently than assumed. **The guard
worked; the proxy did not.** Nothing wrong was served.

Rather than a fourth blind guess, the refusal now carries the evidence in the
log line itself: every row's date in the order returned, the fields an
`Invoice` really has, and the types of the `inProduction*` / `paymentStatus` /
`query` filters. A window on PRODUCTION (`inProductionAfter`) is arguably a
better definition of "on the press this week" than creation date, and needs
no sort, but its meaning and date format are unconfirmed and it would change
what the hero counts, so it is a decision for after this round's evidence.

## Press line, eighth finding, 2026-10-21 15:06 UTC: Printavo has no creation-date sort

**Written 2026-10-21 from the production logs of `dpl_6yGC8isr5A77JpVwUVrxCu9tgJWx`
(#211, `3434f85`).** (Vercel created that deployment about 13 minutes after the
merge; nothing was wrong, it was only late.) Schema discovery worked and
returned the facts both earlier rounds were missing:

    PRESS ACTIVITY unavailable: Printavo: cannot order invoices newest-first - no creation-date sort that runs newest-first was found. invoices arguments: excludeStatusIds, inProductionAfter, inProductionBefore, paymentStatus, query, sortDescending, sortOn, statusIds, tags, after, before, first, last; OrderSortField members: CUSTOMER_DUE_AT, CUSTOMER_NAME, STATUS, OWNER, TOTAL, VISUAL_ID

So: **no creation-date member exists** (`CREATED_AT_DESC` was never going to
work), `sortDescending` does, and there is no created-at filter. The nearest
thing to creation order is `VISUAL_ID`, the order number, which Printavo hands
out in creation order. `discoverInvoiceOrdering` now falls back to
`VISUAL_ID` (or `ORDER_NUMBER`) with `sortDescending: true`, flagged as a
PROXY; and because it is a proxy the fetch checks the first page really is
newest-first (first row not older than the last) and returns an error naming
what it saw instead of serving a wrong page. Still unverified until the
`PRESS ACTIVITY page:` line is read.

**Also on that build:** a health-check order placed at 15:05:22Z,
`GS-20261021-14R05UXE` (stickers, 100 x 3in circle, pickup, $85.00 pre-tax,
`billed=true deposit=false artwork=blob delivered=true`, live payment link
`https://gorilla-printing-768b75.printavo.com/invoice/ba3043e6380ab307437014ae0161a1d5`).
`NEWSLETTER NOT SENT … Vercel Blob: Failed to fetch blob: 400 Bad Request`
again, as expected until the Google Doc is set up. **Void it.**

## Press line, seventh finding, 2026-10-21 14:21 UTC: `last:` needs a cursor

**Written 2026-10-21 from the production logs of `dpl_CjYyVuN8d4Bu3xzSAD8a5Kt8w4Uv`
(#210, `4f0c03e`).** The `last:`/`before:` fix below was the first thing
tried and Printavo rejected it, on both `/api/press` calls at 14:21:45Z:

    PRESS ACTIVITY unavailable: Printavo: 'last' is only supported when used with the 'before' parameter

`last` cannot start at the end of the list: it needs a `before` cursor, and
there is no way to get a cursor that points at the end. So the answer has to
be a sort. The members of `OrderSortField` are still unknown from this side
(`CREATED_AT_DESC` was rejected in September), so the fix **reads them from
the live schema**: `discoverInvoiceOrdering` asks `__schema` for the
`invoices` field's arguments and `__type` for the `sortOn` enum's members
(names only), picks the creation-date member (a combined `..._DESC` member,
or a plain one plus `sortDescending: true`), and builds the clause from that.
The query then pages FORWARD from the newest (`first`/`after`) and stops when
a page reaches past the 7-day window.

If nothing usable is found it does NOT fall back to the default order (that
is the 2021 page, which looks like a quiet week); it returns an error that
names the real arguments and enum members, so the next round starts from
facts:

    PRESS ACTIVITY unavailable: Printavo: cannot order invoices newest-first - no creation-date sort that runs newest-first was found. invoices arguments: ...; OrderSortField members: ...

Unverified against the live account until that log line is read.

## Press line, sixth finding, 2026-10-20 09:31 UTC: right query, wrong 25

**Written 2026-10-20 from the production logs of `dpl_4PksS6sU8uR29CHYCezrtQWPhnF1`
(#209, `f1b62c4`).** The `'first' must not be greater than 25` error is GONE
and the query succeeds. The only `/api/press` calls in the hour (09:08:52 and
09:08:53Z, deployment URL) logged:

    PRESS ACTIVITY page: 25 invoices, newest 2021-08-23, oldest 2021-07-29, 0 inside the 7-day window

So the hero still cannot show a line, and for a new reason: Printavo's
`invoices` connection is **oldest-first by default**, and `first: 25` returns
the 25 OLDEST invoices (July-August 2021). Sorting a page in code cannot make
it the right page, and the argument that would reverse the order (`sortOn`)
takes an enum nobody has confirmed.

**First fix (REJECTED 2026-10-21, see above):** `fetchRecentInvoicesForPress`
now reads from the END with `invoices(last: $last, before: $before)` and
`pageInfo { hasPreviousPage startCursor }`, stepping back one page at a time
(`PRESS_MAX_PAGES` = 4 at most) and stopping as soon as a page reaches past
the 7-day window. `last` is standard Relay and needs no enum. A first-page
failure is an error; a later-page failure keeps what was read and says so.

**What to read after the next deploy:** the log line now also says how many
pages were read and why a walk stopped early, e.g.

    PRESS ACTIVITY page: 25 invoices, newest 2026-10-20, oldest 2026-10-13, 14 inside the 7-day window, 1 page read

If Printavo rejects `last` or `before`, the error names the argument in a
`PRESS ACTIVITY unavailable:` line. If `newest` is still years old, the
ordering assumption is wrong. Add a row to "facts that do not expire" once
this has been seen working.

## Health-check run, 2026-10-19 ~16:45 UTC — two orders on the #206 build

**Written 2026-10-19 by the interactive session, from the logs.** Build
`dpl_FgyCT2X2UD74pCQVSWMvpGg7hRtj` = `b4c0846` (#206); #207 (press
complexity) was still unmerged. I could not tell which run placed them. The
scheduled session fired 12:55 UTC reads `REQUIRES_ACTION` since 13:11, but
**these session records cannot be used to say who placed an order or whether
a run is really stuck**: they report 0 tokens used on sessions that plainly
did work, and the 16:55 session read `REQUIRES_ACTION` at 17:01:45 while an
order arrived at 17:02:30. (The 13 October run did the same: blocked at
21:07:46, banner order at 21:08:31.) The app's own logs are the only
reliable witness. Nobody read the Printavo invoices back, so
every comparison below has two legs, not three, and no `## Reconciled` row
is written.

| Quote | Flow | Ordered | App total (pre-tax) | Independent check |
|---|---|---|---|---|
| `GS-20261019-1GWQ0QVL` | signs | 10 × 48"×96" rigid, Dibond 1/8", rounded corners, pickup | **$4,865.00** | 10×32 sqft×$15 = 4,800 + 10×$5 = 50 + setup 15 = **4,865** ✓ |
| `GS-20261019-UN6FXF5F` | stickers | 100 × 3" circle (named "Canal St Test Run") + 50 × 2" die cut, `FIPPY`, pickup | **$122.50** | 100×$0.70 = 70 + 50×($0.50×1.2) = 30 + setup 15 + 7.50 = **122.50** ✓ |

**Proved:**

- **The deposit path, in production, for the first time.** The signs order is
  $4,865.00 pre-tax but **$5,165.00 charged** (4,800 × 6.25% = 300 tax), over
  the $4,999.99 ceiling, so `deposit=true` — **correct**, and the deposit is
  50% of Printavo's `amountOutstanding`, **$2,582.50**. Confirmed by running
  `chargeableTotal`. The health-check docs said the ceiling was *pre-tax*;
  that was wrong and is corrected.
- **A two-design cart**: tapered setup ($15 + $7.50) and a per-design
  `designName` both reached the payload.
- **Idempotency**: `DUPLICATE SUBMIT GS-20261019-UN6FXF5F — returning the
  existing order, nothing created.`
- **Blob artwork** on both (`artwork=blob delivered=true`), including a
  12.2 KB file, so the path is not size-dependent.

**Found:**

1. **Every newsletter sign-up still fails — with a different reason now.**
   `NEWSLETTER NOT SENT … Vercel Blob: Failed to fetch blob: 400 Bad Request`
   on both orders. #206 made the store look configured, and the *write* then
   failed. The list is written as `access: "private"`; every blob write that
   works here is `access: "public"`, so the store is very probably public.
   **Gabe's call** — the list is customers' email addresses. Options: a
   second, private blob store for subscribers (needs its own token); or
   accept that sign-ups live only in the shop emails and backfill later.
   Public blobs for email addresses is the one option this repo was written
   to refuse.
2. **#206 made the shop email less honest, and that is fixed on this branch.**
   The email is built before the sign-up is attempted, so once the store
   looked configured it dropped its "NOT added to any list" warning while the
   add failed underneath. The sign-up now runs first, bounded to 4 s, and
   the email row carries the store's own error.
3. **`/api/press` still fails** — `complexity of 40962 … exceeds max
   complexity of 25000` — because #207 is not merged. Expected.

**Not exercised:** order tracking, the Printavo line titles, the print file
name, the reconciler. None of them is visible in a runtime log.

**Apparel, 17:02 UTC — `GS-20261019-2S8YACT9`, the P0 check: PASSED on the logs.**

    QUOTE_SUBMITTED … flow=apparel qty=48 total=1341.20 … billed=false deposit=false
    PRINTAVO QUOTE CREATED … /invoice/8bd7c631f328be735f61494e4dac6627
    CUSTOMER CONFIRMATION SENT for GS-20261019-2S8YACT9

An apparel order must never get a payment link. `billed=false`, and neither
`CHECKOUT READY` nor `CHECKOUT UNAVAILABLE` appears (the route logs those
only for the billed flows), so no link was raised. The customer got the
ordinary confirmation, which is expected: there is no Printavo payment email
carrying the number. **This is the log side only** — the definitive check is
the invoice in Printavo, which nobody has opened.

The cart was 30 × Basic Tee / White + 18 × Classic Hoodie / Black, Front 2
colours + Back 1, pickup. **Partly verified:** the tee line is 30 × $7.25 =
$217.50, which matches `garmentTotal`; the hoodie line and the $1,341.20 total
were cut off by the log's truncation, so they are not independently checked.
Apparel is an estimate and is never called a price. Same newsletter `400` as
above — and because this ran on the #206 build, its shop email will say a
plain "Opted in" over the failed add, which is the exact regression #207
fixes (inferred from the code; nobody has read that email).

**Gabe to void by hand:** `GS-20261019-1GWQ0QVL` (**a live $2,582.50 deposit
link — list this one first**), `GS-20261019-UN6FXF5F`, `GS-20261019-2S8YACT9`
(an apparel quote — no payment link, but still a test to decline), and the older
`GS-20261013-3OUQES6F`, `GS-20261013-KC4PRNVN`, `GS-20261006-1U4T5MZ2`.

## Health-check run, 2026-10-14 01:02 UTC — first run on the #206 build; placed no orders

**Written 2026-10-14 by the interactive session, from the logs.** Fired by
hand after #206 merged (`b4c0846`, `dpl_FgyCT2X2UD74pCQVSWMvpGg7hRtj`),
session `cse_01Wdvqv2fs3rbN9jneqpKeGw`. It entered `REQUIRES_ACTION` at
01:04:51 — **two and a half minutes in, before placing any order.** No
`QUOTE_SUBMITTED` line exists for the window, so there is nothing new to void,
and none of #206's order-path fixes (newsletter, tracking, line names, print
file names) has been exercised in production yet.

**What it changes about the stall.** The 13 October run stalled AFTER
ordering, which read like a void problem. This one stalled before doing
anything that touches Printavo, so whatever needs approval comes early — and
a run on 8 October completed cleanly in 7½ minutes, so it is not every run.
What it is waiting for is visible only inside the session.

**The press line's second error — found by a real visitor, not the run:**

    01:31:23Z GET /api/press  PRESS ACTIVITY unavailable:
    Printavo: Query has complexity of 40962, which exceeds max complexity of 25000

That settles two things. The `quantity` fix works: Printavo now validates the
query and objects only to its cost. And read-side `sizes` is a plain list:
validation runs before cost analysis, and the shape ladder only moves on a
shape complaint, so `sizes { size count }` passed. The query asked for 40
invoices × 10 groups × 25 lines; a cost model fitted exactly to 40962 now sets
the page sizes (groups 10 → 5, cost 20,562) and clamps the invoice page to
what fits. See `PRESS_PAGE` in `lib/printavo.ts`.

## Health-check run, 2026-10-13 ~21:05 UTC — recorded from the logs, because the run did not

**Written 2026-10-13 by the interactive session, not by the run.** The run
(fired 20:54 UTC, trigger `trig_01CDHJYQF4Ypdoq7eXP6UQLA`) stopped in
`REQUIRES_ACTION` at 21:07, after placing both orders and before voiding
them. Everything below came out of Vercel's runtime logs inside their
one-hour retention window, on `dpl_2YBJ28P65YNNTFYDGCMqBZJ7af6D` = `4a7c6e9`
(#205) — **not** the #206 branch, which is still unmerged.

| Quote | Flow | What was ordered | App total (pre-tax) |
|---|---|---|---|
| `GS-20261013-3OUQES6F` | stickers | 30 × 1.5" circle, gloss white, `FAMFRE`, pickup | **$27.00** |
| `GS-20261013-KC4PRNVN` | banners | 1 × 48"×24" 18 oz, no hem, wind slits, pickup | **$91.00** |

**Proved, from the logs:**

- **Banners auto-bill end to end** — `SIGNS CHECKOUT READY` with a live
  Printavo invoice. The first banner order any run has left evidence of.
- **The under-minimum path with a percent code** — the one path nothing
  else automated covers. List $12.90 + setup $15.00 + minimum $17.10 =
  $45.00; FAMFRE 40% → **$27.00**, exactly as logged. A discounted minimum
  is deliberate (Gabe, 2026-09-15: a code is "off the order", and the floor
  is part of the order) — see the comment in `quoteStickerCart`.
- **Idempotency** — `DUPLICATE SUBMIT GS-20261013-3OUQES6F — returning the
  existing order, nothing created.` Fresh 8-character derived numbers on
  both orders.
- **Blob artwork, twice more** — `artwork=blob delivered=true` on both
  (9.3 MB file on the banner).
- Banner arithmetic: 8 sqft × $12.50 = $100, no-hem credit 12 lin ft ×
  $2.50 = −$30, wind slits +$6, setup +$15 → $91.00. ✓

**NOT proved:** the Printavo side. Nobody read either invoice back, so the
three-way comparison has one leg. No `## Reconciled` row is written for
this run on purpose.

**Found:**

1. **Every newsletter opt-in in production was being dropped.** Both orders
   logged `NEWSLETTER NOT SENT … No subscriber store configured.` in the
   same request that uploaded artwork to that same store.
   `isSubscriberStoreConfigured` checked `BLOB_READ_WRITE_TOKEN` only;
   production authenticates by OIDC. Unsubscribe and the subscriber export
   were dark for the same reason. **Fixed on this branch** by asking
   `readBlobCredential()`. Consent was recorded on every affected order, so
   the list can be backfilled from the shop emails marked "Opted in — NOT
   added to any list".
2. **`PRESS ACTIVITY unavailable: … Field 'quantity' doesn't exist on type
   'LineItem'`** — unchanged, because the fix is in #206 and #206 is not
   deployed.
3. **The run stalled after ordering and before voiding.** Two live payable
   invoices are sitting under the test identity until someone voids them by
   hand. It is the second run in a week to stop that way.

**Gabe to void by hand:** `GS-20261013-3OUQES6F`, `GS-20261013-KC4PRNVN`,
and `GS-20261006-1U4T5MZ2` from the week before, which was still reading as
"Quote" on 7 October.

## Session index — 2026-09-25 to 26, #190 through #203

Fourteen merges in one session. Written down as an index because the
substance lives in fourteen PR descriptions and nothing pointed at all of
them at once, which is the same drift this session spent its time undoing.

**Session:** `session_01UZqzEScWFbGsR7h1K2aYtD` ("Gorilla Labs beta"),
tagged `gorilla-order-app` / `gorilla-labs` / `salemgorilla`.

### Money defects found and fixed

- **#196 — an apparel-shaped order could auto-bill as stickers.**
  `{ type: "Custom Sticker Apparel" }` cleared the sticker gate while being
  SHAPED as apparel: $99.00 charged against a chargeable $104.25, the $15
  setup row and the 6.25% both absent from the invoice, and a prepress brief
  reading "100x Apparel / Color: TBD". #192 had given the signs gate this
  bail and not the sticker one. `/api/quote` is public and every field is
  caller-supplied.
- **#196 — a sixth flow classifier.** #192 claimed "one flow classifier";
  `lib/tax.ts`'s `chargeableTotal` had its own, testing signs before
  stickers with no sticker bail — 94c between the number the ceiling gate
  reads and the number the card is charged.
- **#192 — a signs order carrying a garment field could acquire a payment
  link**, which AGENTS.md forbids outright. Found by the fuzz sweep.
- **#192 — `lib/email.ts` never received #186's fix**, so a sticker-priced,
  sticker-billed order was still described to the shop as a sign.
- **#199 — `/api/quote` had no idempotency key.** A retried submit became a
  second Printavo order and a second live payable link. Unlike the rest,
  this needed no crafted payload: bad wifi was enough.

### Tools that were lying, and now are not

- **#190/#197 — `npm run reconcile:debt`.** Counts what the Reconciled table
  owes instead of remembering it. Its own first version dropped #186 (a
  keyword `contentTest` could not see a billing change made by
  classification) and could not see #187 at all (every rule anchored
  `^lib/`). Both fixed; the regression test drives real `git show` output.
- **#193/#198 — assertions that could not fail.** The confirmation test
  checked money by membership across the whole page, so swapping the
  headline with the correction notice kept the suite green while the
  customer read the wrong figure. Now anchored to `data-money` nodes.
- **#196 — two fuzz invariants were vacuous**, one unfalsifiable by
  construction and one a tautology `tsc` already enforced. The generator
  also omitted "apparel", so the invariant about apparel was asserted over a
  space containing no apparel payloads.
- **#195 — this repo's verification skill went stale in a day**, claiming
  `npm run lint` did not exist and shipping a test glob that silently
  skipped `.test.tsx` files.

### What an adversarial review changed

A fresh reviewer that saw the output and not the reasoning found ten issues
in work that had passed 2,467 tests, and was right about every one I
checked. #196, #197 and #198 exist because of it. **The pattern is worth
keeping: hand customer-facing claims to a reviewer that did not write
them.**

It also left a mutation in the working tree, which is why the rule now reads
"confirm the revert" rather than "revert".

### Standing arrangements set up

- `PRODUCTION-HEALTH-CHECK-HANDOFF.md` — what a production test run owes,
  self-contained, re-read by the health-check agent every run.
- Trigger `trig_01CDHJYQF4Ypdoq7eXP6UQLA`, every 4 hours, plus AGENTS.md's
  rule to fire it after every merge rather than waiting for the tick.

### Still open at the end of the session

- **Nine `**owed**` reconciliation rows.** Everything above is a test, a
  script or a doc. None of it is a real order checked against a real
  invoice.
- **The artwork upload has never once completed in production.**
- **`ADMIN_SECRET` is not in the repo's Actions secrets**, so the nightly
  blob self-test cannot run.
- **The independent oracle covers one term of four** — not the $45 order
  minimum, multi-design setup, non-square sizes, shipping or discounts.
- **Customer PII logging** at `app/api/quote/route.ts` is still Gabe's call.

## One submit, one order — 2026-09-26

`/api/quote` had no idempotency key. Its own rate-limiter comment said so:
*"NOT an idempotency key. A retried submit still creates a second quote —
that is a separate defect."* The quote number came from `Math.random()` on
every request, so a retry became a second Printavo order and, for stickers,
signs and banners, **a second live payable link** — two "ready to pay"
emails for one job, both payable.

Unlike every classification defect fixed on 25 Sep, this one needs no
crafted payload. `isSubmitting` guards the button and does nothing for the
case that matters: the request SUCCEEDS and the response is lost, so the
customer sees a failure that was not one and presses submit again.

**How it works.** The browser mints a key once per quote build
(`lib/submission-key.ts`) and sends it with every attempt. The key DERIVES
the quote number (`lib/idempotency.ts`), so a retry asks Printavo about the
number the first attempt already created. Printavo is the store because it
is the only one this app has that is shared across instances —
`lib/rate-limit.ts` is in-process and says so, and a retry landing on a
second serverless instance would find no key at all. No new infrastructure,
no new Printavo field, and it reuses the one search proven against the live
account (`orders(query:)`, confirmed by the nickname carrying the number).

**Three decisions worth knowing before changing any of this:**

- **It FAILS OPEN.** If Printavo cannot be asked, the order goes through and
  logs `IDEMPOTENCY CHECK UNAVAILABLE`. Refusing would turn a Printavo blip
  into "no orders can be placed"; the risk carried instead is a duplicate,
  which is what every submit carried before. Same trade
  `lib/artwork-upload.ts` makes, for the same reason.
- **Eight characters, not five.** A random collision means two orders share
  a label. A DERIVED collision means the second customer's submit finds the
  first customer's order and is told "already received" — their order
  silently never placed, which is worse than a duplicate. Eight is the top
  of the range `lib/dropoff.ts` already validates, so nothing else had to
  learn a new shape.
- **A payload with no key still works.** An older tab, the kiosk before it
  updates, a direct API caller — all get the random number and no dedupe,
  exactly as today. A new guarantee must not become a new way to refuse an
  order.

**The window it does NOT close:** the date stamp is today, so the same key
either side of midnight derives two numbers and a retry across that boundary
still duplicates. Deliberate — the stamp is the order date and the shop
reads it, and a retry twelve hours later is a different submission by any
reasonable reading.

**Not yet proven against a real Printavo.** The duplicate branch is covered
against a stubbed one (`tests/idempotency-dedupe.test.ts` counts the GraphQL
operations and asserts only the two lookups run), and the browser really
does mint and send the key (asserted in the e2e against a real Chromium).
What no test can show is that Printavo's search finds the order reliably
within seconds of it being created — if its index lags, a fast double-click
still duplicates. **The check: place one order, then resubmit the same tab,
and confirm Printavo holds exactly one.**

## The independent audit, closed out — 2026-09-25

Nine items behind `GORILLA-INDEPENDENT-AUDIT-2026-09-25.md`. Status, with
what each one actually turned up.

| # | Item | Status |
|---|---|---|
| P0-1 | Reconciliation debt, computed not remembered | **done** — `npm run reconcile:debt`, wired into CI as a warning (#190) |
| P0-2 | Standing test on the real `QuoteConfirmation` | **done** — `tests/confirmation-render.test.tsx` (#191) |
| P0-3 | Regression test on the pre-tax vs tax-inclusive class | **done, and mostly pre-existing** — see below (#191) |
| P1-4 | Collapse the flow classifiers | **done** — `lib/order-flow.ts` (#192) |
| P1-5 | Fuzzed classifier test | **done** — and it found a live defect (#192) |
| P1-6 | Extend e2e to signs, banners and apparel review | **done** |
| P2-7 | Commit the independent oracle | **done, freshly derived** — see below |
| P2-8 | `Invoice line:` on the customer-facing Review screen | **confirmed intentional, no change** — see below |
| P2-9 | HANDOFF's "Live right now" heading goes stale | **done** — replaced, below |

**P0-3 was already mostly done and is recorded as such.** `reconcile-tax.
test.ts` (#185) pins the bug class inside `reconcileQuote` and `lib/
reconcile.ts` sits at 98% line coverage. What nothing covered was the step
AFTER the verdict: the single integer `npm run reconcile` exits with, which
is the whole merge gate and lived in a script where no `node:test` looks.
`reconcileExitCode()` now holds it and a test asserts the script calls it.

**P1-5 found a live defect, which is the argument for sweeping over
sampling.** `{ type: "Vinyl Banners", signType: "Banner", garmentType:
"Tee" }` was SHAPED as apparel — apparel invoice rows, apparel email
sections — and still cleared the signs auto-bill gate, so an apparel-shaped
invoice acquired an automatic payment link. AGENTS.md forbids that in as
many words. `/api/quote` is public and every one of those fields is
caller-supplied. Same shape as #186's sticker bail, in the pair nobody had
put side by side. The same work found that `lib/email.ts` never received
#186's fix at all.

**P2-7 could not be done as written and was done differently.** The audit's
`oracle-test.mts` is not in this repo — it was scratch in the auditor's own
session — so there was nothing to trim and commit. `verification/
independent-oracle.ts` is a fresh derivation of the sticker total from the
business rules as stated in prose: Gabe's quoted figures, the constants'
own documentation, the reconciled invoices. It imports exactly one thing
from `lib/` — the function under audit — and every other number is typed
out again on purpose. `npm run audit:oracle`; 1,625 configurations agree to
the cent. **Not in `tests/` and not in CI, deliberately**: a test that
shares the repo's assumptions cannot catch a shared mistake, and a gate
that goes red on every intended re-rate gets deleted. After a repricing,
update its constants FROM THE DECISION — copying them out of
`lib/pricing.ts` is the one move that makes the file worthless.

It earned its keep on the first run: it disagreed by a cent on three
configurations, and it was the oracle that was wrong both times — once
missing the 4dp line rounding that mirrors how Printavo stores a unit
price, once folding three modifiers into one multiplication. The second is
worth remembering: **the sticker unit sits close enough to a 4dp boundary
that multiplication ORDER moves a cent**, so a future refactor tidying
those three multiplications into one constant is not the no-op it looks.

**P2-8: intentional, and already tested.** `Invoice line: GORILLA-DECAL`
(and `GORILLA-SIGN-VINYL-BANNER`, and the apparel codes) is on the review
screen on purpose, so a customer can lay that screen beside the Printavo
invoice and match it line for line. `tests/sku-agreement.test.ts` drives
the real payload through `buildPrintavoQuotePlan` and holds the two equal,
so the code shown is provably the code billed. No change made; recorded
here so the next audit does not re-raise it.

**Still owed, and not closed by any of this:** the `**owed**` rows in the
Reconciled table above. Every item here is a test, a script or a doc. None
of them is a real order checked against a real invoice, and AGENTS.md is
unchanged about which one counts.

The count is deliberately not written here. It said "six" while the same
PR's own script printed seven, because a number copied into prose stops
tracking the thing it describes the moment anything changes — the same
failure as the "Live right now" heading two sections down. Run
`npm run reconcile:debt`; it prints the current count and the rows.

## How production is set up — facts that do not expire

**This heading used to name a date and a commit, and both went a month
stale** (2026-08-25, `954686e`, "1,171 tests passing") while the reader had
no way to tell. A doc stating stale facts confidently is worse than no doc,
because the next session acts on them. The fix is not a fresher number — it
is not writing down a number that has somewhere better to live.

So: **nothing in this section is a snapshot.** Every figure that moves has
been replaced by where to ask for it.

| Question | Where the live answer is |
|---|---|
| Which commit is production serving? | `/api/printavo-test` or `/api/artwork-upload` — both report it, derived from Vercel's env. Never a typed-in string; see the 08-23 entry on the build stamp for what that cost. |
| How many tests pass? | `cd v2 && npm test`. CI runs it on every PR. |
| What will Printavo's API refuse? | **Two independent limits, both learned in production, each hidden behind the other.** (1) A connection's `first:` may not exceed **25** — `'first' must not be greater than 25`. (2) A whole query may not exceed a complexity of **25,000**, and the cost multiplies down nested connections (`lib/printavo.ts` → `pressQueryComplexity`, fitted to a real 40,962). Fixing the second only revealed the first. `PRINTAVO_MAX_PAGE` / `PRINTAVO_MAX_COMPLEXITY` hold the numbers; `tests/press-complexity` fails on any literal `first:` over 25. The list-size limit was written in the morning-brief routine's prompt the whole time. |
| Lint, types, build? | `.github/workflows/ci.yml` runs all three on every PR and push to `main`. |
| Which billed figures are unreconciled? | `npm run reconcile:debt`, and the `## Reconciled` table above. |
| Is production healthy right now? | `/api/health?secret=`, and the daily canary in `.github/workflows/canary.yml`. |

What does NOT move, and is therefore written here:

- `main` is deployed to https://labs.gorillasalem.com — Vercel, production
  branch `main`, root directory `v2`.
- The custom domain is wired correctly. **Do NOT touch the `@` or `www` DNS
  records for gorillasalem.com** — those are Squarespace, and repointing
  them took the main site down once already. Only the `labs` record is ours.

Working and verified:

- **Quote vs invoice is a property of the STATUS — answered, nothing to
  build** — 2026-09-17. Gabe: *"I want new app orders to appear in invoices
  list"* / *"Can you make all paid lab orders show as invoices?"*

  In Printavo every status has a checkbox in `My Account > Customize Invoice
  Statuses`: checked means a job in that status is a **Quote**, unchecked
  means it is an **Invoice**. Moving a job from a checked status to an
  unchecked one moves it from the Quotes page to the Invoices page. There is
  no `invoiceCreate` and no convert action, because an invoice is not a
  different object — it is the same order wearing an invoice-flagged status.

  App orders sit in Quotes because `quoteCreate` sets no status (deliberately
  — every web order lands `#Unconfirmed` for review), so they take Printavo's
  default and nothing has ever moved them off it.

  **Gabe's three September questions are therefore one job, all in Printavo:**
  `Lab Order Placed` unchecked in Customize Invoice Statuses, plus one
  automation — trigger *paid in full*, action *change status to Lab Order
  Placed*, skipping `#Apparel` (the tag added in #166). That one rule sets the
  status, moves the order into Invoices, and, if the same rule can assign a
  task list, puts it on Power Scheduler.

  **Deliberately NOT built:** an app-side sweep calling `statusUpdate`. It
  duplicates a native automation, mutates the money path on a timer, and needs
  a status id nobody here has. Details and the mutation list in
  PRINTAVO-PROBE.md; `/api/printavo-schema` (#168) confirms them against the
  live account.

- **Every Printavo order says which pipeline it is** — 2026-09-17. Gabe,
  asking to automate "paid in full" into the **Lab Order Placed** status:
  *"For all but the apparel products."*

  Printavo's automations are account-wide — one trigger, every order — so
  "all but apparel" needs something ON the order naming the pipeline.
  Nothing did: a sticker quote, a banner and a 24-shirt run were tagged
  identically (`#GorillaOrder`, `#WebQuote`, `#Unconfirmed`). Every quote
  now also carries exactly one of **`#Stickers` / `#Signs` / `#Apparel`**,
  from the same flow test the line items and the note already use, so the
  tag cannot disagree with the invoice it is on. A test pins "exactly one,
  always present" — a missing tag on some third case is a filter with a
  silent hole, and the hole would be an apparel order swept into the lab
  workflow by an automation written to skip it.

  **The automation itself is Gabe's to set, in Printavo, not code.** Its
  suite has a "paid in full" trigger and a "change status" action. Whether
  a trigger can be CONDITIONED on a tag is unverified — Printavo's support
  site and API docs are both blocked by this sandbox's egress proxy, so
  nobody here has read the page. If it can, the tag is the filter. If it
  cannot, the fallback is app-side and is NOT built: a scheduled sweep of
  recently-paid orders calling a status mutation. Do not build that until
  the UI question is answered — the setting is five minutes and the sweep
  is a moving part forever.

  **Why apparel is the exception it is:** it is the one flow this app never
  bills (`lib/auto-bill.ts` — apparel must not acquire a payment link), so
  every apparel payment is one Gabe invoiced by hand, and those should not
  be swept into the lab workflow.

  **Also worth knowing before setting it:** orders over **$4,999.99** are
  asked for a 50% deposit (`DEPOSIT_FRACTION`), which will not fire a "paid
  in full" trigger. And the customer tracker already maps "Lab Order
  Placed" to "Order received", step 1 of 4 — so `/track` starts showing it
  the day the automation is switched on, with no change here.

- **The artwork drop-off station — `/dropoff`, NOT `/kiosk`** — 2026-09-17,
  from Gabe's kiosk brief. A single-purpose counter screen where somebody who
  has already ordered looks the order up and sends artwork for it, from a USB
  stick or from their own phone.

  **It is not at `/kiosk`, and that is the one place it departs from the
  brief.** `/kiosk` is the ORDER DESK: the full quote flow with a staff PIN
  gate, running at the counter, taking orders today (lib/kiosk.ts). The brief
  asked for `/kiosk` because it was written without knowing that route was
  occupied — it also asked the app to "use the existing Printavo MCP tools",
  which are Claude's tooling and not something a deployed Next.js app can
  call. Putting this at `/kiosk` would have deleted a working terminal to
  build a different appliance. Both exist; the Pi is pointed at whichever URL
  that device is for, which is one word in the Chromium launch command on
  hardware that is not built yet.

  **The identity check is `/track`'s, deliberately.** Order number AND the
  email on the order, through `lookupOrderStatus`, with wrong-number and
  wrong-email answering identically so the screen cannot be used as an oracle
  for whether an order exists. The brief proposed last-4-of-phone as
  "lightweight": it is weaker, not lighter — four digits is ten thousand
  values on a screen any passer-by can touch, a phone number is not a secret,
  and the order lookup does not even fetch one today. Worth revisiting after
  Gabe has used it at the counter; not a default.

  **It brings its own keyboard** (`components/dropoff/TouchKeyboard.tsx`).
  Chromium `--kiosk` on a Pi has no on-screen keyboard — that is an OS
  component nobody would maintain on a machine no one logs into — and the
  brief's "numeric keypad" could not have typed a single real order number,
  which has letters in it (GS-20260914-T6JBK). Two layouts, one component:
  A-Z/0-9 for the number, lower-case plus @ and .com for the email.

  **The session is a signed token** (`lib/dropoff-token.ts`), naming one
  order, expiring in 20 minutes, with no server-side record — the counter
  screen and the customer's phone are two devices talking to stateless
  functions, and the token is the only thing they can both hold. Unsigned, it
  would be forgeable into any order number, which is the lookup gate defeated
  by typing a URL. Secret is `DROPOFF_SECRET`, falling back to `ADMIN_SECRET`
  (safe here and not for unsubscribe: these die in 20 minutes, those live in
  inboxes for years). With neither set the screen says "hand it to the
  counter" rather than pretending to work.

  Files land in blob storage under `dropoff/<token>/`, a THIRD named shape in
  `isAllowedUploadPath` — same one-segment rule, same traversal ban, token
  shape asked of the module that mints it. On "Done" the shop gets one email
  naming the order and linking each file; the files are NOT pushed onto the
  Printavo record, because whether that API takes a file upload is still an
  open question in PRINTAVO-PROBE.md and a customer must not be told "sent"
  on the strength of an unproven call. `QUOTE_SUBMITTED`'s sibling line is
  `DROPOFF_COMPLETED order= files= notified=`.

  **A real bug this found, worth more than the feature:** the phone page
  imported the token module for one regex, and that module imports
  `node:crypto` — so the page died at build time with "Reading from
  node:crypto is not handled by plugins". `tsc` passes on that happily; only
  loading the page finds it. The same import had gone into
  `lib/upload-limits.ts`, which `lib/artwork-upload.ts` imports, which EVERY
  quote in the app uploads through — one line from taking stickers, signs and
  apparel uploads down at once. The shape check now lives in the client-safe
  `lib/dropoff.ts`, and a test walks the client-reachable modules and their
  imports one hop out looking for `node:` builtins.

  Also: the in-process rate limiter that `/api/order-status` grew inline is
  now `lib/rate-limit.ts`, used by both, bucketed so the two endpoints never
  spend each other's budget.

  Verified in Chromium at 1024×600, 1280×800 and 1920×1080 — the three
  plausible Pi screens: no page overflows, and "Start over" is on screen at
  every size (at 600px the keyboard drops to exactly 48px keys, the floor,
  which is its own test). Zero links anywhere in the flow, also a test.
  Refusal path exercised against a real (unconfigured) Printavo; the
  confirmed screen, QR, polling and phone page exercised end to end.

  **`/api/health` reports it** (2026-09-17, added right after): `off` with
  no signing secret — the station refuses every lookup — and `degraded`
  with a secret but no blob store, which is the state worth naming, because
  the screen looks up orders perfectly well and then has nowhere to put a
  file, with the customer standing there. A boolean would have called that
  "live".

  **Owed before it works in the shop:** (1) `DROPOFF_SECRET` or
  `ADMIN_SECRET` set in Vercel; (2) **the blob store connected** — it is
  still throwing "This store does not exist" in production, and this whole
  appliance is an upload appliance, so it is dead until that is fixed;
  (3) the hardware. Untested against a real USB stick on a real Pi — the
  brief flags the native picker as a build-time decision and it still is.

- **Discount codes on the review step — stickers only; four codes live**
  — 2026-09-15. Gabe: *"can we add a discount code section at the
  checkout page? I could give you a list of codes that are always working,
  and invent more as we go."* / *"code would discount before it gets to
  printavo, or it could be added as a line item with negative money."*
  Then the list: **FAMFRE 40%, DOUBLEDIME 20%, DIME 10% — "off order not
  including shipping" — and FIPPY = free shipping.** Same day: **SOCIALPATH
  5%**, *"a social media code"*.

  BEFORE Printavo, by decision. "Off the order" means stickers, setup AND
  the $45 minimum top-up all take the percent; shipping never does. The
  stickers take it inside each design's four-decimal unit price
  (`applyDiscountToUnit`, lib/discount.ts); setup and the minimum are fee
  rows at count 1 and take it to the cent (`quoteStickerCart`). So the
  invoice uses the arithmetic that already reconciles to the cent, MA tax
  follows the discounted stickers on its own, and Printavo shows NO
  discount row — its rows are net, marked "— net of code DIME". The site
  and the shop email show the receipt the other way round: the three
  goods lines at LIST (`stickerListPrice`, `setupListPrice`,
  `minimumListPrice`) and "Discount (DIME, 10% off) −$8.50" as a real
  subtraction; same total. No negative line item: unverified against
  Printavo's API, and a rejected line fails a live quote. A flat "$5
  off" waits on a Printavo probe. Shipping tiers on the LIST goods, so a
  code never buys a cheaper tier. The minimum is measured at list, so a
  $45-floored order with FAMFRE on it is $27 — the code is off the
  order, and the floor is part of the order.

  **Where codes live — server only, never in the page.** `BUILT_IN_CODES`
  in lib/discount-codes.ts (the four above, one line each) plus the
  `DISCOUNT_CODES` env var, `CODE=10%,CODE2=shipping`, env winning on a
  duplicate, malformed entries skipped and logged. The browser asks
  `/api/discount-code` whether one code is good and applies what it is
  told; **submit looks the code up AGAIN** in `repriceStickers` and bills
  what the code is really worth — a fabricated `percent: 90` on DIME
  bills at 10%, an unknown code bills at list, sets `discountRejected`,
  warns in the log (`DISCOUNT CODE REJECTED`) and puts a "Discount code:
  NOT a configured code" line beside the total in the shop email.

  Surfaces: review-step card (`features/DiscountCodeCard.tsx`), summary
  rows, sticky bar and preview "each" net of the code, shop email
  "Discount:" line, Printavo customer note, `QUOTE_SUBMITTED … code=X`.
  `Pricing.discountPrice` / `discountCode` / the three list prices,
  `Order.discount` (null on signs/apparel).

  Reference figures with DIME on 100 × 3" gloss circle, pickup: Stickers
  $70 → $63 (unit $0.63), Setup $15 → $13.50, discount $8.50, pre-tax
  $76.50, tax $3.94, total $80.44. FAMFRE: $51 pre-tax. **Owed: a
  Reconciled row the first time a real coded order bills** — same
  arithmetic path as every other sticker figure, but it has not met a
  real invoice yet.

- **Rigid signs: +$4/sqft on every material** — 2026-09-14. Gabe: *"Can
  you change dibond price to $15 per sq ft?"* → *"The 1/8" — and add $4
  to all the rigid sign materials per sq ft."* Dibond 1/8" $11 → $15 was
  the first of them; the same +$4 went on the other ten. The three bands
  are now $13 / $15 / $17.50 (were $9 / $11 / $13.50), in
  `signsPricingConfig.rigid.perSqftByMaterial`. #160 had briefly put
  BOTH Dibond gauges at $15; this supersedes it — Dibond 1/4" is $17.50.
  Double-sided follows the second-side rule, so PVC 1/8" is $21.67 both
  sides and Dibond 1/4" $29.17. Note the engine rounds that per-sqft
  rate to the cent before multiplying, so a 2 × 96×48 double-sided PVC
  quote reads $1,401.88 rather than the exact $1,401.67 — consistent with
  the rate it shows, and signs are hand-invoiced, so left as is. All 30
  rigid sheet rows regenerated (24×18 PVC 1/8" with holes: $54, was $42).
  No Reconciled row owed.

- **USPS Ground Advantage shipping — the engine, the ZIP field, and the
  fallback; the USPS tables are EMPTY and owed by Gabe** — 2026-09-12.
  Gabe: *"We need to figure out how much each order weighs and get cost
  by weight and dimensions of commonly used packages or packing bags."* /
  *"I have a business account with usps"* / *"Ground advantage works."*

  `lib/shipping.ts` is the one entry point, `quoteStickerShipping()`:
  estimates the parcel from the cart's designs (`VINYL_LB_PER_SQFT = 0.1`,
  `WASTE = 1.25`, three `PACKAGES` by the vinyl they hold, DIM weight at
  /166 over a cubic foot), reads the zone from the destination ZIP, and
  looks up the Commercial rate. `lib/usps-data.ts` holds the two tables
  it needs — **both are `[]`**. USPS's sites were egress-blocked from the
  build environment, so they ship empty and a test pins that. While
  either is empty, or the order has no ZIP, it returns the old dollar
  tiers ($8/$12/$18/$25) byte-for-byte: **nothing about live shipping
  changed with this merge.** `SHIPPING_TIERS`/`DECAL_SHIPPING_PRICE`/
  `getShippingPrice` are re-exported from `lib/pricing.ts`, so imports
  did not move. `quoteStickerCart` takes optional `items` + `destZip` and
  returns `shippingNote` — "Shipping (tiered on order size) — est. 1.23
  lb, small box" today; "USPS Ground Advantage to 02116 (zone 2), small
  box at ~1.2 lb" once the tables are in. The note goes on the shop
  email ("Shipping basis") and the Printavo customer note; never to the
  customer.

  **The ZIP field**: `production.shipZip`, shown under the delivery
  cards only when "Ship It" is selected, digits only, 5 max, required
  when shipping (`FieldKey "shipZip"`, step `details`). Shown on the
  review summary ("Ship to 02116") and in the copyable quote. The "Ship
  It" card now reads "from $8 — USPS Ground Advantage, priced by weight
  and ZIP" instead of "+$12".

  **Trap found and fixed in the same PR**: the first browser drive
  submitted a 4-digit ZIP and reached the confirmation screen. The rule
  was in `getOrderFieldErrors` (the red box) but not in
  `getOrderValidationErrors` (the list SUBMIT reads) — two lists, hand-
  copied. `tests/shipping.test.ts` now asserts the two agree for every
  key the sticker flow can raise; a new FieldKey that reaches only one
  of them fails there.

  **To turn it on, Gabe supplies two tables** (instructions at the top of
  `lib/usps-data.ts`): the USPS Domestic Zone Chart for origin 019 as
  `[fromPrefix, toPrefix, zone]` triples, and his account's Commercial
  Ground Advantage rate card, one row per weight step, nine zone prices
  each. Plus **one weighed order** to correct `VINYL_LB_PER_SQFT`, which
  is a spec-sheet guess (100 × 3" ≈ 1.2 lb boxed). Filling the tables
  changes a billed figure, so it gets its own PR and its own Reconciled
  row.

- **$45 sticker order minimum** — 2026-09-12 (#158). Gabe: *"Let's have a
  minimum of $45 for stickers."* Before this, one 3" sticker quoted $15.70
  and auto-billed.

  `STICKER_ORDER_MINIMUM = 45` on the GOODS (stickers + setup), before
  shipping. When goods fall short, `quoteStickerCart` adds
  `minimumPrice` — the top-up — and it is **its own line on every
  surface**: the on-screen summary, the shop email, and a Printavo fee
  row `GORILLA-DECAL-MINIMUM` ("Minimum order ($45 for stickers)"),
  untaxed like setup. A row, not a quietly inflated unit price: "$4.29
  each" for seven stickers invites a complaint; "Minimum order $19.96" is
  a policy the customer can read. The taxable base is still `stickerPrice`
  only, so estimate and invoice agree to the cent by construction.
  Shipping tiers on goods including the top-up. 62 sheet rows lifted to
  $45 (everything that was under it).

  `Pricing.minimumPrice` is optional on the type because quotes from
  before today do not carry it; every reader treats absent as 0.

- **Two volume curves, so every size holds its margin** — 2026-09-12
  (#157). Gabe, on the size drift: *"can you fix that so the profit
  margins stay where they need to be or higher?"*

  The single `keep` curve was fitted to 3×3 and let the rest drift against
  his old table: 2×2 ran 8–15% UNDER at volume, 4×4/5×5 7–14% OVER. The
  drift is structural — the unit is per-piece + per-area and one
  multiplier discounts both at the same rate, but his old table discounted
  small stickers less than big ones. `STICKER_VOLUME_TIERS` now carries
  `{piece, area}` pairs, solved per tier so **every v1 size (2×2, 3×3,
  4×4, 5×5) prices at or above the re-anchored old table with the least
  overshoot**: 250 .96/.60, 500 .85/.47, 1000 .80/.39, 2500 .69/.39,
  5000 .62/.36. Small came up to it, big came down to it, 3×3 sits 1–4%
  over. 100 stays (1,1) — the $85 anchor. A test sweeps all four sizes ×
  five tiers for `0.995 ≤ ours/v1 ≤ 1.06`.

  | 1,000 pcs | was | now | v1 |
  |---|---|---|---|
  | 2×2 | $295 | **$349** | $348 |
  | 3×3 | $407 | **$427** | $410 |
  | 5×5 | $765 | **$677** | $674 |

  The floor anchors rose again: 5,000 × 1" is **$1,141** and 5,000 × ½"
  $1,087 — the handling term keeps 62% of itself at volume, and on a tiny
  sticker handling is most of the price. That's about 22¢ a sticker for
  five thousand one-inch stickers. 88 sheet rows moved.

- **50" cap and die-cut 20%** — 2026-09-12 (#156). Gabe's answers to the
  matrix audit: *"My max print size is 50"."* and *"Die cut should be more
  cost than the others - add 20% remove kiss cut. Oval at 5% is good.
  Square and rounded corners is 0%."*

  `MAX_STICKER_SIZE_INCHES = 50` in `lib/units.ts`, held in THREE places
  that read the one constant: the width/height inputs (`max`), the
  sticker validator ("Stickers go up to 50" — for anything bigger, use
  Signs & Banners or email us"), and `repriceStickers`, which flags an
  over-size design `unpriceable` so no payment link is raised even if the
  form is bypassed. Stickers only — signs and banners are not capped.
  Before this, 1 × 48"×96" quoted $200 and auto-billed.

  Die-cut ×1.18 → **×1.20**. Kiss-cut was never a shape the app offered;
  nothing to remove. The reference pack ("100 die-cut 3" stickers", hero
  and cross-sell) is **$99.00 = $0.99 each**. Gloss circle still $85.

  Also answered, no code: chrome/holographic stay ×1.30/×1.35 ("keep as
  is"); matte ×1.05 ("correct as is").

- **The old site's modifiers, restored** — 2026-09-12 (#155). Asked which
  gaps in the matrix to close, Gabe: *"Use my hand quote for what makes
  sense."* The v1 table (`data/sticker-pricing.js`) is his pricing, and it
  charged for three things the engine had been giving away or guessing:

  | | v1 | engine had | now |
  |---|---|---|---|
  | die-cut | ×1.18 | free | ×1.18 → **×1.20** (#156) |
  | oval | ×1.05 | free | **×1.05** |
  | matte | ×1.05 | free | **×1.05** |
  | chrome | ×1.30 | ×1.6 (a guess) | **×1.30** |
  | holographic | ×1.35 | ×1.6 (a guess) | **×1.35** |
  | shipping | $8/$12/$18/$25 by goods | flat $12 | **tiered** |

  All on the whole unit, never on setup. Kiss-cut (v1 ×1.12) is not a shape
  the app offers. Clear Vinyl (×1.15) kept for old quotes only.

  **The default shape is Die Cut, so +18% is the common case.** The public
  reference pack — hero and cross-sell strip, "100 die-cut 3" stickers" —
  is **$97.60 = $0.98 each**, on top of Gabe's $1.00 hand quote for 3×3.
  Lexi's exact spec (matte circle) is now **$88.50**; a gloss circle is
  $85. So the "$85" anchor is a gloss circle from here on, and the copy
  was left saying die-cut rather than changed to hit a number.

  **Chrome and holographic came DOWN** (100 × 3" chrome $127 → $110.50):
  the 60% was never his figure.

  Shipping is stepped on stickers + setup: a typical single order (~$85
  of goods) still pays the old $12; small orders pay $8; 5,000 × 6" now
  pays $25 instead of $12 for ~1,250 sq ft of vinyl. 146 sheet rows moved.

  **Answered the same day** (#156 and following): max size is the 50"
  roll; a $45 order minimum is coming; the size drift at volume is being
  fixed on a two-curve discount; shipping is to move to weight and
  package size once Gabe supplies the carrier and packaging.

- **A per-sticker term: $0.34 + $0.04/sq in** — 2026-09-12 (#154). Gabe:
  *"How can we fix that $0.46 for 100 - 2x2 stickers to keep same if not
  higher profit margins to make up for less profitability at smaller
  quantity and scale of sticker?"*

  Pure area pricing can only be right at ONE size. His hand quotes (2×2
  $0.75, 3×3 $1.00, 5×6 $1.75) are not proportional to area — 7.5× the
  area costs 2.3× — because every sticker is cut, weeded and packed
  whatever its size. Fitted: ~$0.63/sticker + $0.038/sq in. The v1 site's
  table had the same shape (2×2 column = 83% of 3×3, not 44%).

  Now `unit = ($0.34 + area × $0.04) × keep(qty)`, calibrated so 100 × 3"
  is still exactly $85. At 100: **2×2 $0.65** (was $0.46, hand $0.75),
  3×3 $0.85 (unchanged), **5×6 $1.69** (was $2.48, hand $1.75). Both ends
  within 15% now, one under, one over. Premium markup still on the whole
  unit so chrome stays "60% more" (100 × 3" chrome $127, unchanged).

  **This is also the price floor** the code has said was missing since it
  was written. A 1" sticker cannot price below $0.34 of handling, so
  **5,000 × 1" went from $198 to $908** and 5,000 × 0.5" to $837.50. Gabe
  asked for margins on small stickers; this is what that costs a bulk
  order of tiny ones. 168 price-sheet rows moved; the 3" column did not.

  **One guard nearly went.** `unpriceable` is "priced at zero", which used
  to fall out of area × rate when a design had no dimensions. The
  per-sticker term is NOT zero when the area is — the first suite run had
  a design with no size pricing at $0.34 each and BILLING. Now
  `getStickerUnitMaterialPrice` returns 0 for area ≤ 0 explicitly, and the
  four tests that hold that guard pass again. Lesson written into the
  function: no size, no price, not $0.34.

- **Setup $15, rate 70/900 — and a one-cent Printavo bug found on the way**
  — 2026-09-12 (#153). Gabe: *"Can we make the set up lower and the sq
  inch price higher? I want the same total but less on set up. Maybe $15
  or $20."* He chose $15 with the consequences in front of him: a flat
  fee and a rate do not move together, so small stickers and small runs
  got cheaper and big stickers dearer (2×2 at 100: $60 → $46 against his
  $75 hand quote; 5×6: $190 → $248 against $175). `STICKER_VOLUME_TIERS`
  re-derived so the 3" column is unchanged at every quantity from 100 up.
  Extra designs $7.50.

  **Collected amount rose $1.57 on the reference order** — $85.00 pre-tax
  is unchanged, but setup is untaxed and stickers are not, so moving $25
  from setup to stickers moves it into the taxed line: **$87.81 → $89.38**.

  **THE CENT.** The rebalance made the test `three designs, shipped:
  Printavo total === website total` fail by one cent — $470.56 quoted,
  $470.57 billed. Printavo stores a unit price to FOUR decimals and
  multiplies; the app was summing cent-rounded lines and then dividing a
  rounded line back into a unit for Printavo. Two arithmetics, and the
  fractional rate (70/900 × tier × premium) finally produced a figure they
  disagreed on. Fixed by construction: `getStickerUnitMaterialPrice()`
  quantises the per-sticker price to 4 decimals FIRST; every line is that
  unit × qty, exact; `quoteStickerCart` sums exact lines and rounds ONCE
  (Printavo's arithmetic); `repriceStickers` writes `lineUnitPrice` onto
  each item and `lib/printavo.ts` sends exactly that. `linePrice` (cents)
  is display only. Every quote === invoice test passes by construction
  now, not by luck of the numbers.

  **What the 4-decimal unit costs, measured and bounded:** a sliding unit
  steps down 0.0001 every so often, paid on every sticker in the run, so
  above `quantity = 10,000 × unit` one MORE sticker can come out slightly
  cheaper — worst case 4,940 one-inch stickers cost 46¢ more than 4,941.
  `tests/sticker-volume` sweeps 1–6,000 and holds the true bound
  (0.0001 × qty) plus "any 100-sticker stretch rises". A stepped table
  would trade this for dollar cliffs; Printavo has no fifth decimal.

- **Stickers re-rated ~58%** — 2026-09-11 (#149). Gabe: "The sticker quote
  system is not accurate. The cost of Lexi order is $55 approximately.
  Should be closer to $85."

  He was right, and his own sent mail proves it. Boston Children's Hospital,
  2025-05-15, verbatim: *"2x2 = $0.75 each, 3x3 = $1.00 each, 5x6 = $1.75
  each."* The app was charging **$0.38, $0.54 and $1.21** — a little over
  half — because `MATERIAL_RATE_PER_SQ_IN` was $0.032, roughly the cost of
  the vinyl with no labour or margin on it.

  `$0.032 → $0.05/sq in` and `setup $25 → $40` (`$12.50 → $20` per extra
  design). **100 × 3" pickup — Lexi's exact spec, and the public cross-sell
  anchor — is now $85.00 pre-tax, $87.81 collected.**

  **BOTH constants moved by the same factor, and that is the whole design.**
  Gabe: *"There was already a volume break with how the pricing went, if you
  aren't increasing the pricing across the board, those discounts should
  still be active."* The setup fee amortising IS this formula's only volume
  break — a 3" sticker is $1.29 each at 25 and $0.29 at 5,000, a 4.4×
  spread. Raising the material rate alone (or adding a flat per-sticker
  charge, which was tried first) leaves the setup fee where it is and
  crushes that spread to **2.6×**: the small run barely moves while a
  5,000-piece order more than doubles — a rise aimed at exactly the
  customers who were already paying the right price. Scaling both terms
  keeps the spread at 4.48× and lifts every quantity from 25 to 5,000 by
  56–59%.

  All 199 rows of `tests/price-sheet.test.ts` regenerated. Its old outside
  anchors are retired and replaced with two better ones: Lexi's $85.00, and
  a BAND check against Gabe's own hand-quoted per-each prices (0.7–1.2× —
  wide enough for a negotiated quote, narrow enough to catch the "half
  price" bug it exists for).

  **Then the volume curve, same day (#151).** Gabe, a second time: *"if
  you are increasing the pricing across the board, those discounts should
  still be active."* The formula's only discount was the setup fee
  amortising, spent by ~500 pieces. The v1 site (`data/sticker-pricing.js`,
  repo root — the "dead" one) had a real quantity table whose 3×3 column
  kept falling to 5,000. Its SHAPE is restored as `STICKER_VOLUME_TIERS`,
  re-anchored so 100 × 3" is still $85: material pays 100/97/89/82/78/72%
  of the rate at 100/250/500/1000/2500/5000, **linearly interpolated** so
  249 never costs more than 250 (the cliff the seven-rung table had). Every
  quantity 1–6,000 is swept for "total never falls" and "each never rises".
  5,000 × 3" is now $1,660 (was $2,290 for one morning; v1-anchored target
  $1,648).

  The missing price floor is still missing — 5,000 × 0.5" quotes $85, and
  auto-bills with nobody in the loop.

- **The list is visible, exportable and importable** — 2026-09-10 (#148).
  #147 made the list private and permanent and also made it INVISIBLE:
  nothing could say how many people were on it, who they were, or whether
  the store was working at all. A list nobody can see is a list nobody
  trusts, and that is how it ends up back at a company that charges
  monthly for the privilege of showing it to you.

  `GET /api/subscribers?secret=…` — the counts, whether a send is legal
  right now (`canSend`), and the ten most recent sign-ups. **This is the
  check after the blob store is connected**: it answers with a number.
  `&format=csv` downloads the whole list, leavers included, never cached.

  `POST /api/subscribers` with a CSV body imports a list that already
  exists. Columns are found by NAME, so a file that has been opened and
  sorted still imports. Two rules it holds: it **invents no consent date**
  (a row with no date is stored with an empty one and a source saying it
  was imported — stamping today would be the app writing a consent record
  for an agreement it did not witness), and it **cannot resurrect
  anybody**, because it goes through `recordSubscription` and the sticky
  unsubscribe applies. Export → edit → re-import is exactly how a shop
  re-mails everyone who ever left.

  CSV both directions is one file (`lib/subscriber-csv.ts`) so the round
  trip is a test rather than a hope. `name` and `company` are typed by
  CUSTOMERS on a public form, and a field starting with `=`, `+`, `-` or
  `@` is a FORMULA to Excel — those go out apostrophe-prefixed and come
  back unprefixed. A BOM so Excel does not turn "Beyoncé" into "BeyoncÃ©".

  The handlers live in `lib/subscriber-admin.ts`, not in the route: Next
  forbids extra exports from a route file, so a handler written there is a
  handler no test can reach — and the arithmetic the shop reads off a
  phone would be the untested half.

- **The shop keeps its own newsletter list** — 2026-09-10 (#147). Gabe:
  "I quit constant contact. Is there an app you can build that works on my
  website but behind the scenes?"

  Every sign-up this app ever took went to a Zapier hook and then to
  Constant Contact. **The app itself kept nothing** — a customer could tick
  the box, the shop email could say "Opted in", and the record existed
  nowhere either party controlled. That path is gone.

  `lib/subscribers.ts` keeps the list as **one PRIVATE blob per
  subscriber**, keyed by a SHA-256 of the lowercased address. One-per-
  subscriber, not one list file: a single `subscribers.json` needs
  read-modify-write and two quotes in the same second silently drop one —
  a loss nobody notices for months, because it looks exactly like "not
  many people signed up". Private, not public-but-unguessable: what is
  stored is a list of customers' email addresses, and the difference is
  one leaked pathname. The pathname is a hash so listings and logs never
  carry an address.

  **The rule that matters most: an unsubscribe is STICKY.** The box
  arrives pre-ticked, so without it somebody who unsubscribes and orders
  again is silently re-added by a control they never touched — and the
  second time they do not unsubscribe, they press "spam". Gmail throttles
  a sending domain at a complaint rate of 0.3%: three people in a
  thousand, and it takes the QUOTE emails down with the newsletter. The
  attempt is recorded (`resubscribeAttemptedAt`) so the shop can ask them
  properly, which is the only way back on.

  Also kept: the FIRST `optedInAt` (never restated as today by a later
  order — when they agreed is what answers a complaint) and the strongest
  consent (`preChecked` can go false and never back to true). Deliberately
  NOT kept: the phone number. PII with no use is PII kept for a breach.

  `/unsubscribe` + `POST /api/unsubscribe` are the opt-out. **The endpoint
  has no GET, on purpose** — mail clients, link scanners and preview
  generators fetch URLs found in a message with no human involved, so an
  unsubscribe that acts on GET is one that happens to people who never
  clicked. The emailed link opens a page with one button; RFC 8058
  one-click (the header Gmail and Yahoo require from bulk senders) is a
  POST for the same reason and lands on the same route. Tokens are an HMAC
  of the address under `NEWSLETTER_SECRET` — no state, no expiry, and not
  forgeable, so nobody can walk the list removing people.

  The confirmation email now carries the link, because "you can
  unsubscribe from any email" has to be true of the email it appears in.

  **GABE'S TO-DO, and the list does not exist until both are done:**

  1. **Vercel → Storage → connect a Blob store, then redeploy.** Sets
     `BLOB_READ_WRITE_TOKEN`. Until then every sign-up is skipped and the
     shop email says so on each order. (This is the same store the artwork
     uploads have been waiting on.)
  2. **Set `NEWSLETTER_SECRET`** (a long random string) in all three
     environments, then redeploy. Without it there is no working
     unsubscribe, so nothing may be sent. Never change it once mail has
     gone out — every link already in an inbox is signed with it.

  `/api/health?secret=` reports all three states: `off` (nowhere to keep a
  list), `degraded` (**keeping a list it must not mail** — no secret), and
  `live`.

  **Not built yet, and deliberately:** sending. No campaign composer, no
  admin list view, no export. The list has to be real, and the opt-out has
  to work, before anything can be sent to it.

  **Not verified against a real store.** Everything here is driven against
  a Map, and the browser drive covers the page, the token, the refusal of
  a forged one, the 405 on GET and the one-click POST — but `BLOB_READ_WRITE_TOKEN`
  is unset in this sandbox, so `lib/subscriber-store.ts` (the only file
  that touches the Vercel SDK) has never run. **First real sign-up after
  the store is connected is the check**: submit one quote with the box
  ticked, then unsubscribe from the link in the confirmation email.

  Local dev: `.env.local` holds `NEWSLETTER_SECRET=local-test-secret` so
  the page can be driven. It is gitignored.

- **The customer gets their own copy of the consent** — 2026-09-09 (#146).
  Gabe: "Have the email say they have joined our newsletter and also add
  that we assure you we will not sell your info or spam you with marketing
  messages."

  The confirmation email now ends, when they left the box ticked:

  > You've also joined our newsletter — shop news, seasonal offers and new
  > products.
  > We will not sell your information, and we won't spam you with
  > marketing messages. You can unsubscribe from any email.

  Until this the only party told about a sign-up was the SHOP. The
  customer ticked a box that arrived already ticked and got nothing in
  writing — the wrong way round, since the consent record exists to
  protect them and they were the one person who could not see it.

  Nothing about who gets an email changed. It rides along with a
  confirmation and is never a reason to send one, so the customers this
  email already skips still do not get it: **a kiosk order** (they are at
  the counter) and **any auto-billed sticker or sign order**, where
  Printavo emails the payment request and ours would be the second message
  about one order in one minute. Those customers see the confirmation
  SCREEN and no newsletter wording at all — worth putting the same two
  sentences on `QuoteConfirmation.tsx` if Gabe wants everyone covered.

- **The shop email says when a sign-up went nowhere** — 2026-09-09 (#144).
  With no `ZAPIER_NEWSLETTER_HOOK_URL` set, a customer ticks the box, the
  shop email says "Opted in", the consent record is written, and nobody is
  ever added to Constant Contact. `lib/config-health.ts` has said so since
  it was written — on the admin health page, behind a secret, which nobody
  reads on an ordinary Tuesday. The row now says it where the claim is
  made: *"Opted in (box shipped pre-ticked) — NOT added to any list: no
  newsletter hook is configured on this deployment. The consent is
  recorded, so the list can be backfilled."*

  **ANSWERED — Gabe, 2026-09-09: "Don't hide the box."** The audit's B8
  asked for the checkbox to be HIDDEN when the hook is unset. It is not,
  and it will not be. Do not re-open this: a future session reading
  "nobody is added to any list" and reaching for the obvious fix would be
  undoing a decision the shop has already made.

  The box keeps asking, the consent record keeps being written, and the
  shop email keeps saying plainly that the sign-up went nowhere — which is
  exactly the state the backfill needs. config-health.ts, on the same
  failure: "Consent is recorded, so the list can be backfilled from past
  quote emails."

  Still Gabe's to do, and now the only thing left on this: set
  `ZAPIER_NEWSLETTER_HOOK_URL` and redeploy. Sign-ups start flowing, the
  warning disappears by itself, and everyone who ticked the box in the
  meantime can be backfilled from the consent records.

- **The funnel, for the people who never submit** — 2026-09-09,
  `lib/analytics.ts` + `<Analytics />` in the root layout (#143).

  The submission log answers everything about the people who pressed the
  button and nothing about the people who did not: this app is entirely
  client-side until submit, so somebody can configure a run, read an
  estimate and close the tab without the server hearing a word. Five
  events close that: `product_selected`, `step_reached`, `estimate_shown`,
  `submit_ok`, `upload_failed`.

  **IT SHIPS DARK.** Vercel Web Analytics is a per-project toggle in the
  dashboard. Until Gabe turns it on the script is not served, `window.va`
  is undefined and every call is a no-op — no data, no cookie, nothing to
  consent to. It is on his list, not a code change.

  No PII, and no exact money: totals go as a BAND
  (`under_100` … `over_5000`, with the top boundary at the $4,999.99
  deposit ceiling the app already thinks in), the quote number is
  deliberately absent even though the server log carries it, and the
  upload reason is CLASSIFIED onto five words rather than forwarded —
  the SDK's own sentence has carried store ids and signed URLs.

  **`estimate_shown` does not fire on the product step, and that is the
  whole difficulty of the event.** Every flow arrives with a working
  default configuration, so the first drive of this code fired
  `estimate_shown flow=stickers band=under_100` on a page nobody had
  touched — which would have made the metric a synonym for "opened the
  page". It now counts a priced estimate the customer *reached*.

- **One grep-able line per submission** — 2026-09-09, `lib/submission-log.ts`
  (#141). Every usage report this project has produced was reconstructed by
  reading the shop's inbox. Nobody could say how many people take the "not
  listed here" door instead of the priced one, how often artwork falls back
  to the email path, or how often a need-by date lands exactly on the floor
  the picker would not let them go under.

  `/api/quote` now logs ONE line per submission, same fields, same order,
  no PII:

  ```
  QUOTE_SUBMITTED quote=GS-20260909-Q19VW flow=apparel door=priced qty=24
  total=461.12 needBy=2026-12-08 earliest=2026-09-29 atFloor=false
  artwork=form delivered=false billed=false deposit=false kiosk=false
  ```

  (one line in reality — wrapped here). Filter the Vercel log viewer on
  `QUOTE_SUBMITTED` and `grep door=special | wc -l` is an answer rather
  than a research project.

  **Two things the first draft got wrong, both caught by driving real
  quotes through the real route rather than by a test.** It was emitted
  beside the success response — and produced NO lines at all, because with
  neither email nor Printavo configured the route returns 502 UNDELIVERED
  first. That is the submission most worth counting, so the line now sits
  before that gate and carries `delivered=`. And every apparel line read
  `why="not a signs order"`: the signs gate's answer borrowed by a flow
  that has no gate. The reason now comes from the gate that applies, and
  apparel carries none.

  `atFloor` is documented as a PROXY, in the file, at length: it counts how
  often the answer and the floor coincide, which is not proof anyone wanted
  sooner. It is the number that says how often Stuart Hinton's question is
  worth asking.

- **One figure per garment, not one average for the cart** — 2026-09-09,
  Gabe: "I want the price per item to show for each item. If there are two
  different items in the print run, they each need the cost per item shown
  separately."

  The quote's `unitPrice` is total ÷ pieces. On 24 tees and 12 hoodies that
  is **$16.12 — and every tee costs $10.43 while every hoodie costs $27.50.**
  A figure describing neither garment, on a screen a customer quotes back at
  the shop. The sticker cart and the signs cart were both fixed for exactly
  this shape already ("an average of things that do not average").

  `lib/apparel-per-line.ts` gives each garment its own. When the figures
  differ, the blended one is not printed anywhere — the block lists a figure
  per garment instead; when they do not differ (one garment, or two whose
  blanks cost the same) the single figure is honest and the list would be
  noise. Same block on the summary, the review card and the confirmation,
  derived ONCE in page.tsx so the three cannot disagree.

  **THE BUG THIS SHIPPED WITH FOR AN HOUR, and how it was caught.** The
  obvious formula for the shared part is `printUnitPrice + (setup + rush) ÷
  pieces`. It is wrong: `printTotal` is `printUnitPrice × printTierQuantity`,
  NOT × quantity. Never-pay-more charges a 36-piece run at the 48-piece rate
  when that costs less — so the per-garment figures summed **$72.12 under
  the total on screen** ($842.40 against $914.52). Every unit test passed;
  the first real cart driven through a browser failed on the first try.

  The shared part is now `(total − garments) ÷ pieces`, which is exhaustive
  by construction: whatever the engine charged and did not put on a garment
  is shared across the run, whatever it was and whatever gets added later.
  Σ(each × count) = the total exactly, before display rounding. The fixture
  that missed it now exercises the tier bump explicitly (two inks on a
  coloured garment, so the underbase makes three, over 36 pieces), and the
  apparel audit sums the on-screen figures against the payload total — the
  check that would have caught it in the first place.

  No per-line TOTAL is shown anywhere: the order has one total, from the
  engine. A per-line total would be a column that does not quite add up,
  which is worse than the problem being fixed.

  Verified in Chromium at 1300px and 390px on a real tee + hoodie cart,
  across the summary, review card and confirmation. 2,051 tests pass (14
  new), tsc clean, eslint clean, smoke and apparel audit green.

- **The per-piece figure, where a garment order is actually decided** —
  2026-09-09, Gabe: "For the apparel section, when the final cost and
  breakdown of the quote, the price per item does not appear. I think that
  should be very noticeable and highlighted."

  He was right twice. On the REVIEW card — the screen headed "Check
  everything before submitting" — the per-piece figure **was not there at
  all**; it showed one row, `Estimate $523.32`. And where it did appear (the
  summary panel, the confirmation) it was `text-fine` muted furniture under
  a total four times its size, in the same weight as "Needed By".

  Backwards for this product. A team order is negotiated per shirt: "what's
  it each?" is the question every customer asks, and it is the number they
  carry to the next quote. The total is what they pay; the each is what they
  DECIDE on.

  `features/apparel/ApparelMoney.tsx` is one block, mounted by all three
  surfaces, showing both figures as PEERS at `text-head` — 28px against the
  12px caption it replaced. Deliberately not larger than the total: a
  customer who reads $16.02 and remembers $16.02 on a $384.52 order has been
  misled by a type scale just as surely.

  Details worth keeping:

  - **"Estimated each", not "price".** Apparel is an estimate — the smoke
    test asserts the review card contains no "Price" — and "each" is already
    the shop's word on the sticker bar and the signs summary. It also stays
    true when the cart holds hoodies as well as tees.
  - **The count is printed beside the total** ("24 PIECES · TOTAL"). An each
    with no divisor beside it is a figure the reader has to take on trust.
  - **A container query, not a viewport one.** The block sits in a
    full-width review card and a third-width confirmation column at the same
    viewport, so `sm:` was true in both and the total right-aligned itself
    into the middle of a 280px card. `@container` / `@sm:` fixes it.
  - Thousands separators, matching the estimate bar: `$7,027.00`.
  - The summary card's "First garment priced from your sizes; added garments
    use an assumed size mix" is gone — true only before #134 gave added
    garments a size grid.

  The smoke and the audit both asked only for "an estimated dollar figure",
  which a lone total satisfied — which is how this shipped with no per-piece
  figure at all. They now check for both, and the audit asserts
  `each × pieces` comes back to the total so the screen cannot disagree with
  itself.

  Verified in Chromium at 1300px and 390px, on the summary, review and
  confirmation, and on a 600-piece order ($11.71 each / $7,027.00) for
  overflow. 2,037 tests pass, tsc clean, eslint clean, smoke and audit green.

- **Signs got an escape hatch, eleven hours too late for Jake Pardee** —
  2026-09-08.

  #122 made signs and banners auto-bill on the morning of 7 Sep. That night
  the first real one arrived: a Rigid Sign, 6" x 7", PVC, rounded corners,
  $60.00 — with the notes *"Looking to do a clear acrylic version of this
  design for my recording console… Would like to discuss how to make this
  happen!"* The list has no acrylic. He picked PVC to get through the form,
  and the app raised a live payment link for a sign he does not want.

  The engine priced it perfectly. **A correct price for the wrong product**
  — the failure `isStickerOrder()` was hardened against, which is why this
  is a refusal and not a cap.

  `components/SpecialOrderEscape.tsx` is now the one control, mounted by
  apparel (which has had one since it was a hand-quote flow) and by signs.
  An EXPLICIT control, never a heuristic on the notes field: scanning for
  "acrylic" withholds a link from someone who mentions a material in
  passing and charges the one who describes something impossible in words
  nobody listed. Default off — a flow where it starts ticked stops taking
  payments and nobody notices.

  Ticked: `decideSignsAutoBill` refuses with a reason naming it, the shop
  email says "NOT charged — special order" from that same decision (#123's
  rule), the payload carries `total: 0, quoteRequired: true` exactly as
  apparel's does, and every screen says "Quoted by hand" via one derived
  `signsPriceable`. Stickers share the gate clause too — no sticker surface
  offers the control, so it changes nothing today, but the rule now belongs
  to lib/auto-bill.ts rather than to one flow.

  Also here: **the order minimum, on the screen with the pay button.**
  $37.37 of Jake's $60.00 was the minimum pad on a $22.63 sign, and the only
  place that was said was the shop's own email. The summary card explains it
  while you build; the confirmation now does too.

  **TWO REAL BUGS, both found by driving it and neither visible in a diff:**

  - `repriceSigns()` REBUILDS `product` from the design specs, so it erased
    the escape before lib/auto-bill.ts ever saw it. The whole feature would
    have shipped doing nothing. It now carries the flag through, with a note
    on why that one client-supplied field is safe to trust: it can only
    WITHHOLD a link, never cause a charge.
  - Four setters wrote `setSignsQuote({ designs: … })`, replacing the whole
    quote with an object that has only designs — fine while `designs` was
    all a quote had, fatal for the first order-level answer. The symptom was
    maddening: the flag survived stepping between 02 and 04 and died on an
    artwork upload, because THAT setter rebuilt the quote. All four spread
    the quote now, and a test greps for the shape.

  Verified in Chromium, Jake's exact configuration, both ways: without the
  escape it prices at $60 and the confirmation names the minimum; with it,
  the payload carries the flag and his words, `total: 0`, and no dollar
  figure appears anywhere on the confirmation. 2,037 tests pass (17 new),
  tsc clean, eslint clean, smoke and apparel audit green.

- **`npm run reconcile` — the Printavo comparison as one command** —
  2026-09-08.

  AGENTS.md has always said a pricing change ends with one real order
  reconciled against the Printavo invoice, never with a passing test. That
  was honoured by hand — open the shop email, open Printavo, read across —
  and it is slow enough that between 4 and 8 Sep SEVEN billed-figure changes
  shipped without one (#108 fee tax basis, #112 minimums, #113 services,
  #114 second side, #122 signs billing at all, #129 ceiling, #133 deposit).
  It did not stop being important; it stopped being cheap.

  `npm run reconcile -- GS-XXXXXXXX-XXXXX` reads the order back out of
  Printavo and prints its total beside the app's own figure, exiting
  non-zero on any drift. **There is no database** — so the app's figure
  comes from the "WEBSITE ESTIMATE / Total:" line createPrintavoQuote writes
  into the Printavo customer note. One record carries both sides, and one
  API call fetches them. READ ONLY: no quote created, no payment requested,
  nothing voided.

  Checks, in the order they cost money: total, outstanding (the field
  createPaymentRequest actually bills), shipping, whether the line items sum
  above the total, and whether garment rows carry real size counts (the
  thing #134 fixed, which only a read-back can prove).

  **A blind spot reports `????` and exits 0.** `total` and
  `amountOutstanding` are proven fields — createPaymentRequest bills them
  live — but `customerNote` and the line-item shape on a READ are not. A
  harness that failed on its own unproven query would be muted inside a
  week, which is exactly how the manual reconciliation stopped happening.
  `--raw` dumps Printavo's reply so the first real run settles the shape.

  HANDOFF gained a `## Reconciled` table with the merge rule: no PR that
  changes a billed figure merges until the previous one has a row. The rows
  are empty on purpose.

  Verified by running the real command against a stubbed Printavo: a
  matching invoice passes and exits 0; two cents of drift fails both the
  total and the outstanding check, names which way, and exits 1. 2,020 tests
  pass (28 new), tsc clean, eslint clean.

  **It has never been run against the live account.** The first real run is
  also the test of its query shape.

- **"Configured" now means an upload will actually work** — 2026-09-08.

  `/api/artwork-upload` reported `configured: Boolean(BLOB_READ_WRITE_TOKEN)`.
  On 1 Sep that answered TRUE while production logged, on Stuart Hinton's
  real submission: `ARTWORK DIRECT UPLOAD FAILED in the customer's browser:
  "IMG_0528.jpeg" — Vercel Blob: This store does not exist.` The token was
  set. The store it named was gone.

  **That boolean is customer-facing.** The browser reads it to choose which
  ceiling the upload box advertises — 100 MB when configured, 3.5 MB when
  not — and the box's oversized warning is keyed to the same number. So a
  dead store made the app promise 100 MB while the real ceiling was 3.5 MB
  AND switched off the warning that would have said so. Anything over
  3.5 MB is dropped from the quote (reported to the shop, never blocking the
  order). Stuart's file was 204 KB and fit. That is luck, not design.

  `lib/blob-health.ts` probes the store (`list({ limit: 1 })`) and
  `configured` is now `hasToken && reachable`. The endpoint also reports
  `reachable` and the SDK's own error sentence separately, because "no
  token" and "token, dead store" have different fixes and look identical
  from the dashboard. The canary gained the same probe — blob is a
  credential like the S&S key and rots on its own schedule.

  Two things found by running it rather than reading it:

  - **The SDK talks through `undici.fetch`, not `globalThis.fetch`.**
    Stubbing the global does nothing; the "stubbed" test hits the real API
    and hangs. The probe is injected into `checkBlobStore` instead.
  - **`abortSignal` alone does not bound it.** Measured: `list` with
    `AbortSignal.timeout(3000)` had not returned 45 seconds later against a
    black-holed network (the SDK retries ten times with backoff). The
    deadline is now a race in our own code — 5s — because this call is on
    the page-load path for every visitor. Verified against a genuinely
    unreachable store: the endpoint answers in 5,003 ms with
    `configured:false`.

  Verified in Chromium both ways: with the store dead the box says "Files up
  to 3.5 MB" and a 6 MB file is flagged BEFORE submit naming the 3.5 MB
  limit; with it live the box says 100 MB and the same file passes without a
  warning. 1,992 tests pass (11 new), tsc clean, eslint clean.

  **This does not fix the store** — that is Gabe in Vercel → Storage. It
  stops the app lying about it in the meantime, and makes the canary say so
  every morning until it is fixed.

- **The ceiling now governs what the card is charged** — 2026-09-25.
  **Gabe's decision.**

  Both auto-bill gates tested `serverTotal`, which is PRE-TAX. But
  `createPaymentRequest` sends no amount, so Printavo bills its own
  `amountOutstanding`, which INCLUDES tax.

  So an order quoting **$4,999.00 was charged $5,308.38 in full,
  unattended** — $308 over a ceiling whose entire purpose is to stop an
  unattended charge getting that big. Every order quoting roughly
  **$4,705–$4,999.99 pre-tax** sat in that band.

  Asked which figure the $4,999.99 governs, Gabe chose **"the amount
  charged (incl. tax)"**. Nothing is auto-charged above the ceiling.

  `chargeableTotal()` lives in `lib/tax.ts` and is the **one** derivation,
  called by both the Printavo note and the ceiling. Deriving it twice is
  precisely the defect that shipped earlier the same day.

  **The fallback is conservative by construction.** When the taxed figure
  cannot be derived it uses `serverTotal`, and a pre-tax total is never
  LARGER than the taxed one — so an order that would clear the ceiling on
  the real number cannot be let through. At worst it takes a deposit it did
  not need.

  **The deposit AMOUNT was never wrong** — it is a fraction of Printavo's
  own `amountOutstanding`, per AGENTS.md. Only the DECISION used the wrong
  unit, and only the decision moved.

  Swept the whole boundary band rather than sampling it: every pre-tax
  total from $4,700 to $4,999 whose charged figure clears the ceiling now
  deposits. The reference pack and an ordinary $1,035 order are untouched.

- **I taxed a fee I had just excluded** — 2026-09-25, same day, one change
  later.

  The tax lines added to the `WEBSITE ESTIMATE` block read
  `pricing.signsFeeTotal` for the signs base. **Nothing writes that field** —
  the name exists only as a React prop in `app/page.tsx`. So it resolved to
  `undefined`, `num()` made it `0`, and the whole signs total became the
  taxable base, taxing the setup fee the invoice sends `taxed: false`.

  Measured on a 25-yard-sign order: the note claimed **$20.47 of tax on a
  $327.50 base** where the truth is **$19.53 on $312.50**. Ninety-four cents
  overstated — and because the reconciler now PREFERS the note's
  tax-inclusive line, that was a fresh false MISMATCH on every signs order,
  introduced by the change that removed the previous one.

  The base now comes from `signsFeeTotal(pricing.lines)` — the single
  definition of what a fee is, and the same set `isSignsFeeLine` uses to
  mark those rows untaxed on the invoice, so the estimate and the invoice
  cannot disagree.

  **The suite was green throughout.** It was caught by pricing a real signs
  cart and comparing the note to `getSignsTotals`, which
  `tests/reconcile-tax.test.ts` now does on every run for both flows.
  Mutation-verified. A field that nothing writes fails SILENTLY as a wrong
  number rather than an error, so the guard also names the dead field
  directly.

- **The confirmation showed the browser's total; the two public endpoints
  had no ceiling** — 2026-09-25.

  **The screen and the invoice could disagree.** `QuoteConfirmation` derived
  its total from client React state while Printavo emailed a payable link
  for the server's repriced figure. The route has always returned that
  figure as `quote.pricing` and always logged the disagreement —

      PRICE MISMATCH on GS-…: browser said $53.80, server computed $85.00.
      Charging the server figure.

  — but nothing reached the customer, and the same screen printed two
  different numbers, because the pay button's amount comes from Printavo
  and was right. A tab opened before a pricing deploy and submitted after
  is all it takes, and stickers were re-rated four times in two days.

  The screen now renders `serverPricing`, falling back to client state when
  the server did not reprice that flow. When the two differ it says so
  plainly — *"Our prices changed while you were building this quote…"* —
  because a customer who agreed to a number is entitled to learn it moved
  here rather than on a payment screen.

  **`/api/quote` had no rate limit.** The one public endpoint that writes a
  Printavo record, creates a contact and emails a live payment request. An
  unauthenticated loop with a valid $45 payload and a victim's address had
  the shop's own Printavo account mailing them "ready to pay" without
  limit, and created a contact per address. Now 8 per caller per minute —
  generous, because a real customer may retry a failed submit.

  **`/api/discount-code` was an unthrottled oracle.** It answers whether an
  arbitrary string is a live discount, and the codes are short words,
  permanent and unlimited-use. A wordlist found `FAMFRE` — 40% off every
  order thereafter — in minutes. Now 12 guesses per caller per minute, and
  a throttled guess returns the SAME shape as a wrong code so it learns
  nothing. Verified against a running server: 12 × 200, then 429.

  **NOT changed, deliberately:** the codes themselves. Permanent
  unlimited-use codes are Gabe's decision ("codes that are always
  working"); expiry and usage caps are his call, not a defect.

  **Still open:** `/api/quote` has no idempotency key, so a retried submit
  still creates a second quote and a second payment request. That needs a
  client-supplied key and is not half-solved here.

  One harness note: `requestKey` falls back to `"unknown"` without an
  `x-forwarded-for`, which every test request lacks, so
  `tests/quote-route.test.ts` resets the limiter between cases. Vercel
  always sets that header, so production is keyed per caller.

- **Three flow classifiers, two of which agreed** — 2026-09-25.

  The same question is decided in three places:

  | | |
  |---|---|
  | `isStickerOrder` (`sticker-repricing.ts`) | repricing AND billing |
  | `isSignsOrder` (`auto-bill.ts`) | the signs auto-bill |
  | `isSigns` (`printavo.ts`) | which INVOICE rows exist |

  The first two bail on `"sticker"`. The third did not. So
  `type: "Custom Sticker Banners"` was **both**: priced against the sticker
  table and auto-billed, then handed to `buildPrintavoQuotePlan` as signs —
  which empties `stickerItems` and skips the setup-fee and order-minimum
  rows entirely.

  Verified before the fix: the reference pack **priced $99.00, invoiced
  $84.00** — the $15 setup silently gone. On a small order the $45 minimum
  goes the same way, so one sticker bills $0.84 instead of $45.00.
  `serverTotal`, the ceiling gate and the log line all still said $99; only
  `amountOutstanding` was short, and that is the number the card is charged.
  `/api/quote` is public, so the type string is caller-supplied.

  `isSigns` now mirrors `isSignsOrder` exactly rather than inventing a
  fourth rule — a genuine signs payload carries `signType` and never says
  "sticker".

  **The guard is on the class, not the string.**
  `tests/flow-classifiers-agree.test.ts` asserts that no type string can
  make the invoice fall short of the price, over a matrix of ambiguous
  names. Mutation-verified: removing the exclusion fails exactly the two
  money assertions.

- **`npm run reconcile` was crying wolf on every taxable order** —
  2026-09-25.

  `Total:` in the Printavo customer note is PRE-TAX — it is `pricing.total`,
  and tax is Printavo's to compute. `printavoTotal` and `amountOutstanding`
  both INCLUDE it. So the headline check compared a pre-tax figure against a
  tax-inclusive one and reported a **mismatch of exactly the sales tax on
  every sticker and signs order**.

  The same file already knew better: its line-sum check explicitly allows
  the line sum to sit under the total *"because tax and shipping are added
  on top of them"*. The headline check contradicted it.

  **This is why it matters more than a wrong label.** AGENTS.md makes a
  green reconciliation the merge gate for any PR that changes a billed
  figure. So either the gate blocked healthy orders, or the operator learned
  to ignore a red Total — and an ignored gate is the state in which a real
  mismatch ships. One did: the forged-quantity defect above was billing $45
  for $2,057 of stickers.

  **The note was also recording a figure nobody agreed to.** The customer
  never saw $99.00 — every customer-facing surface renders `estimatedTotal`
  from `lib/tax.ts`, and the reference pack reads **$104.25** on screen. The
  note now carries `Tax (6.25% on $84.00): $5.25` and
  `Total incl. tax: $104.25`, derived by the same helper the screen uses.
  Never a second formula — a second derivation of the taxable base is the
  class of bug being fixed one layer up. Omitted entirely on apparel, so an
  exempt flow does not print a $0.00 tax line.

  `readNoteTotal()` prefers the tax-inclusive line and says which it found.
  **Orders quoted before this change are not abandoned** — reconciling those
  is what the tool is for — they report `unknown` with the arithmetic spelled
  out, rather than a mismatch. A pre-tax note that happens to match exactly
  (an untaxed order) is still OK.

  Verified end to end: the reference pack reconciles **green** where it
  previously reported a $5.25 mismatch, a real $10 discrepancy is still
  caught, and a legacy note reports unknown.

- **The server priced what was ordered but did not SAY what was ordered** —
  2026-09-25. **The most serious defect found in this project.**

  `repriceStickers` priced `items[]` and copied `product` through untouched.
  For a SINGLE-DESIGN order, every shop-facing and invoice-facing surface
  reads `product.quantity`, not the item — `lib/printavo.ts` for the decal
  row's quantity and `sizes[].count`, `lib/email.ts` for the subject line
  and the Quantity row. Nothing reconciled the two.

  Reproduced against the real code before the fix:

      product.quantity 5000, items[0].quantity 1
        -> server prices ONE sticker, total $45.00 (the order minimum)
        -> Printavo row reads "5000x Custom Stickers" at $0.0002 each
        -> the shop prints 5,000 and collects $45. Correct price: ~$2,057.

  `/api/quote` is public and unauthenticated and stickers auto-bill with no
  human in the loop, so that was one crafted payload away. The true ordered
  quantity appeared on **no** shop-facing surface for a single-design order
  — the only tell anywhere was an "Each: $0.01" line in the customer note.

  **Invariant 2 was enforced on the PRICE and not on WHAT WAS ORDERED.**
  `product` is a client-supplied synthesis. The server now restates its
  `quantity` and `designCount` from the same array it priced, the way
  `repriceSigns` rebuilds its product wholesale. A forged quantity is
  overwritten rather than detected — there is nothing to salvage in a number
  that disagrees with the cart it arrived with.

  Size, shape, material and finish are deliberately NOT touched: they
  describe the design and are already read from the item on the row that
  matters. Quantity is the one field passed to `describeStickerSpec` as an
  explicit argument, so the item spread could not correct it.

  Found by an adversarial money-path review, reproduced by hand before a
  line was changed, and confirmed fixed the same way. The 199 committed
  totals in `tests/price-sheet.test.ts` are unchanged, so no honest price
  moved and no reconciliation is owed.

- **The press query now answers its own next question** — 2026-09-25.

  Removing the invalid `sortOn` worked — that error is gone from
  production. The query got one step further and hit the next unproven
  thing:

      PRESS ACTIVITY unavailable:
      Printavo: Field 'quantity' doesn't exist on type 'LineItem'

  Which is the shape this file always warned about: the press query is the
  one place the app READS a Printavo shape it never wrote, and the
  published schema has been wrong for this integration before.

  **The loop was the problem.** Each round cost a deploy to learn one field
  name, and every error said precisely which thing was wrong and nothing
  about what to use instead. `describePrintavoSchema` can answer that — it
  is what `/api/printavo-schema` serves — but reaching it needs
  `ADMIN_SECRET` and a person.

  `explainPrintavoFieldError()` closes it. When an error matches
  `Field 'x' doesn't exist on type 'Y'`, it asks the live schema for Y's
  fields and puts them in the same log line. Read-only, only on failure,
  only on that shape, and it swallows everything — a diagnostic that turns
  a dark hero line into a failed endpoint has made things worse.

  **Still unresolved:** what `LineItem` actually calls the quantity. The
  next `/api/press` failure in the log will name it. `lib/press-activity.ts`
  needs a real piece count, so dropping the field would turn "1,200
  stickers this week" into "3 line items" — worse than no line.

- **A ticked add-on is a row on the quote now, and still never a charge** —
  2026-09-25.

  Gabe, after a test order (GS-20260925-A87QL): *"I checked to add a banner
  but when I completed the quote, neither the banner nor the cost was added
  to the bill."* Both halves were true and only one was a defect.

  **Nothing was lost.** A browser drive confirmed `order.addOns` reached the
  server intact — right label, $177 — and it was written into the Printavo
  customer note. The estimate deliberately excluded it, exactly as
  `lib/addons.ts` says: *"Add-ons are quote requests, not purchases."*

  **What was wrong:** a note is not something anyone reads off an invoice at
  a glance, and the shop had no row to work from. Each ticked add-on is now
  a real line item — `GORILLA-ADDON-REQUEST`, described
  `REQUESTED - <label>` with the website figure underneath — positioned
  after the product rows and tagged `#Upsell`.

  **THE ROW IS PRICED AT $0, AND MUST STAY THERE.**
  `createPaymentRequest` sends no amount, so Printavo bills its own
  `amountOutstanding` — the sum of these rows — and stickers, signs and
  banners auto-bill with no human in the loop. A priced row here is not
  "showing the banner on the quote"; it is charging a card $177 for a banner
  with no artwork, no confirmed size and no proof, scoped by one checkbox on
  a checkout page. At zero the row is visible, itemised and filterable,
  the customer pays exactly what they were quoted, and the shop prices it
  once they have the spec.

  If add-ons ever need to bill, the change is NOT to price this row. It is a
  deliberate decision that an unspecced item may be auto-charged — a change
  to `lib/auto-bill.ts`, with a Printavo reconciliation behind it.

  Verified by driving a real browser through the sticker flow with the
  banner ticked, then feeding the captured payload to the real
  `buildPrintavoQuotePlan`: the row appears, and the summed total is
  **identical** with and without it. Nine new tests, including the invariant
  across all three row arrays.

  **Still open, and Gabe's call:** the card shows **ADDED TO THIS QUOTE:
  $177.00** in bold spec type above a muted grey line explaining the
  estimate does not change. The disclaimer is accurate and outranked. It
  misled the person who built the shop; it will mislead customers.

- **An adversarial review of the blob work found eight things** — 2026-09-24.

  A fresh reviewer was given the whole `845d4c9..d169a97` range and the SDK
  source, with no knowledge of the reasoning behind any of it. Everything
  below passed 2,357 tests before it was found.

  **The self-test lied in two ways, both only reachable in production.**

  - It picked the failing step's NAME from `steps.length`, with three arms
    for four steps. A throw in step 4 — a slow `head()`, a 404 from
    read-after-write lag, a transient 5xx — was recorded as *"PUT to
    presigned url"* a second time with `ok:false`, beside the `ok:true`
    entry that step had already written, and the summary then blamed the
    PUT for a failure that happened after it succeeded. Naming the leg is
    the entire reason the endpoint exists. It is tracked by name now.
  - A 200 PUT whose body did not parse as `{url}` returned early, **past
    the cleanup block**, leaving an object in the store forever — and
    because the leak warning keyed off `storedPathname`, null in exactly
    that case, it said nothing. There is now a `wrote` flag, cleanup is on
    every path, and an unnamed leak is still reported.

  **It also overstated its own fidelity.** The comment claimed everything
  but the pathname was "identical" to the customer's path. The PUT was a
  bare `fetch` missing every header `requestApi` sends, and the
  `access: "public"` passed to `presignUrl` is inert for a put. A
  self-test that overstates itself produces a FALSE red, which is the
  failure it exists to prevent from the other side. The headers are set
  explicitly and the three real differences are now written down.

  **`isAllowedUploadPath` validated a string the caller never wrote.** It
  trimmed, then checked prefix, traversal, control characters and length
  against the trimmed value — while the route signed and wrote the
  ORIGINAL. `" quote-artwork/x.png"`, one leading space, passed a guard
  whose only job is to confine a public endpoint to two prefixes, and
  produced a presigned PUT for a key in neither. Whitespace is now
  **refused, not trimmed**: trimming would leave the caller to normalise
  identically, which is the split that opened the hole.

  **The public POST minted unlimited 100 MB grants.** Per-request scope
  bounds what one grant does; it is not a bound on how many exist, and
  with `addRandomSuffix` every anonymous POST writes a NEW object. Now
  rate-limited to 30 per caller per minute through the shared limiter —
  generous enough for a multi-design cart with retries, and honest about
  being per-instance.

  **The public GET was an unauthenticated infrastructure inventory.** No
  credential material — that was checked more than once — but every
  anonymous page load received both store ids, every `BLOB*` variable
  name, the upstream API's verbatim error and a multi-sentence operational
  runbook. The browser reads exactly one field, `configured`. `detail` is
  behind `ADMIN_SECRET` now, degrading open when no admin secret is
  configured at all so a bare deployment is not locked out of its own
  diagnostics.

  **Two smaller ones.** `creditFor` credited a working read-write token to
  OIDC on hosts with no OIDC runtime, because `readTokenStoreId` is strict
  enough to return null for a valid token whose store id contains a hyphen
  — and then told the reader that token "is not involved". Gated on OIDC
  actually being available. And the POST's 501 — the status the client
  reads as "fall back inline" — was only returned for `credential ===
  "none"`; with a store connected but `BLOB_WEBHOOK_PUBLIC_KEY` missing it
  fell through to a 400 instead. It now gates on the same condition the
  GET reports as `configured`.

  Verified against a running server: `detail` absent publicly, present
  with the secret, absent with a wrong one; POST 501 with no credential;
  exactly 30 POSTs allowed before 429; Chromium smoke green.

  **Two findings were examined and deliberately not changed.** The
  `undecodable` preview key is sound — `URL.createObjectURL` returns a
  fresh URL per call, so no valid image can match a stale key. And
  `MULTIPART_THRESHOLD_BYTES = Infinity` breaks nothing: the stall guard
  still fires on a single 100 MB PUT, because `createPutMethod` passes
  `onUploadProgress` through on the single-PUT branch.

- **The press hero line had never once worked** — 2026-09-24.

  Production logged this on every single call to `/api/press`:

      Printavo: Argument 'sortOn' on Field 'invoices' has an invalid value
      (CREATED_AT_DESC). Expected type 'OrderSortField'.

  So `fetchRecentInvoicesForPress` returned an error string every time and
  "on the press this week" has been silently absent since it shipped.
  Nothing broke loudly, because the feature withholds itself rather than
  failing — correct behaviour, and exactly why nobody noticed.

  **The argument is removed, not replaced.** The valid members of
  `OrderSortField` are not knowable from here (the live schema is
  unreachable from CI and the sandbox) and guessing an enum is how this
  broke the first time. Ordering moved into `sortNewestFirst`, which is
  testable, sorts a copy, and puts rows with an unparseable `createdAt`
  last rather than discarding them.

  **One thing still unproven:** whether `invoices(first:)` returns newest
  or oldest first. If oldest, the window filter in `lib/press-activity.ts`
  drops everything and the hero renders exactly as it does today — no worse
  than the error it replaces. `/api/press?secret=` returns the raw
  response, so one look settles it.

- **The canary watched the wrong boolean** — 2026-09-24.

  It checked `reachable` on `/api/artwork-upload`. Between 21 and 24 Sep
  that stayed **true** through three separate outages in which no customer
  could upload anything — the store answered every probe while the
  credential the CLIENT path needed did not work. A green canary said so
  every morning.

  It now checks `configured` (`reachable && clientUploadsReady`), which is
  the boolean the browser actually reads to choose between advertising
  100 MB and 3.5 MB, and it reports `credential` and `clientUploadsReady`
  in the failure text.

  A fifth step runs `/api/blob-selftest` end to end, skipped unless
  `ADMIN_SECRET` is in the repository's Actions secrets. **Add it to turn
  the deepest check on** — without it the canary still runs, just without
  proof that an upload completes.

  `secrets` is NOT available in a step-level `if`, so the secret is bound
  at job level and the step tests `env.ADMIN_SECRET`. Testing
  `secrets.ADMIN_SECRET` directly evaluates to empty and the step silently
  never runs, which is worse than no check.

  Both node snippets were extracted from the YAML and run against real
  payloads: today's production JSON passes, the three-day-outage state
  fails, the 1 Sep dead-store state fails, and a self-test that passed but
  could not delete its object warns without failing.

- **The app tests its own upload path now** — 2026-09-24.

  `/api/blob-selftest?secret=…` runs the four legs a customer's browser
  runs, against the real store: **issue a delegation → presign a PUT → PUT
  bytes → confirm the object exists**, then deletes what it wrote.

  **Why.** Between 21 and 24 Sep client uploads broke three times for three
  unrelated reasons — a truncated read-write token; the health probe
  passing that token explicitly so it tested a credential nothing else
  used; and `readBlobCredential` returning `"none"` once the token was
  deleted, which made the upload route answer 501 to every customer. All
  three were found by Gabe dropping a file and reporting back, and
  `/api/artwork-upload` called the store healthy throughout — because
  **listing a blob and uploading one are different questions** and only the
  first was ever asked.

  It also closes the gap that made this slow to diagnose: egress from the
  agent sandbox is blocked to `*.vercel.app`, `blob.vercel-storage.com` and
  the live domain, so the browser's PUT could never be exercised from here.
  This runs it server-side instead, including `addRandomSuffix` under a
  path-scoped delegation — the one part of the presigned path that was
  shipped unverified.

  - **Admin-guarded, fails closed**, like `/api/health` and
    `/api/printavo-schema`. It performs a real write, so a public version
    would be a free way to run up the shop's bill.
  - **Writes to `_selftest/`**, a prefix `isAllowedUploadPath()` refuses, so
    a self-test object can never be taken for artwork and a customer can
    never aim a file at it. Pinned by a test.
  - **Cleans up, and says so when it could not.** A self-test that leaks
    objects is worse than none.
  - **Reports per step**, so a failure names which leg broke. "Upload
    failed" is the sentence that cost three days; "PUT to presigned url:
    HTTP 403" ends it in a minute.
  - **200 even on failure** — it is a report; a non-2xx makes it look like
    the endpoint broke rather than the thing it measures.
  - The delegation cap is 1 KB, deliberately tight: a generous cap would
    make a passing run silent about whether `maximumSizeInBytes` is
    enforced at all, and that cap is the only thing between a public upload
    endpoint and 100 MB writes.

  Verified locally: 401 without the secret, 401 with a wrong one, and a
  `"nothing to test"` 503 with no blob credential.

- **20 MB artwork needed no new ceiling** — 2026-09-24.

  `MAX_BLOB_ARTWORK_BYTES` has been 100 MB throughout. What stood in the
  way was that above 8 MB the client switched to **multipart**, and
  multipart does not survive the presigned route in `@vercel/blob` 2.7.0:
  `handleUploadPresigned` takes the caller's flag, hands it to
  `getSignedToken`, and never passes it to `presign`, which always emits
  `operation: "put"` (`client.js:347`). `PresignPutUrlOptions` omits
  `operation`, so the presigned `POST` to `/mpu` the docs require cannot be
  produced.

  `MULTIPART_THRESHOLD_BYTES` is now `Infinity`. One code path for every
  size — which matters because a passing test at 5 MB used to say nothing
  about 20 MB.

- **Client uploads no longer need a static blob token** — 2026-09-23.

  The whole three-day saga had one cause, and it was not a bad paste.
  **Vercel does not issue a static read-write token for this store.** The
  store's own `.env.local` Quickstart tab hands out `BLOB_STORE_ID` and
  nothing else — it is an OIDC store. So `BLOB_READ_WRITE_TOKEN` was
  assembled by hand from the store id, came out as the 31-character
  `vercel_blob_rw_X548kEBykUffj6EJ`, and reproduced identically on the
  second attempt because it was constructed, not copied.

  **Two of our own bugs sat on top of that, and both were worse.**

  1. `checkBlobStore` probed with `list({ token })`. Nothing else in the app
     passes a token — every other call lets the SDK resolve, and the SDK
     prefers OIDC (`resolveBlobAuth`, `chunk-OYCIHDFF.js:161`). So the probe
     forced itself onto the one broken credential and reported the whole
     store dead. **The store was working the entire time.** Fixed in #172.
  2. Fixing that flipped `configured` to `true` — `reachable && a token
     exists` — while client uploads were still broken. For one deployment
     the box advertised 100 MB against a real 3.5 MB ceiling. That is the
     1 Sep failure again. Fixed in #173; `configured` is now
     `reachable && clientUploadsReady`.

  **The migration (#174).** `handleUpload` resolves through
  `getReadWriteBlobTokenFromOptionsOrEnv`, which has no OIDC branch — it
  reads `BLOB_READ_WRITE_TOKEN` and nothing else. So the route depended on
  a credential the platform had stopped providing. It now uses
  `handleUploadPresigned` + `issueSignedToken`, which resolve through
  `BlobCommandOptions` and prefer OIDC. **No static secret exists to paste,
  truncate, leak or revoke.**

  It is also a TIGHTER grant. The old client token authorised the browser
  against the store; a delegation authorises one pathname, one operation,
  under a size cap, until an expiry. `isAllowedUploadPath()` still gates it
  and the delegation is scoped to that exact path — never a `"*"` wildcard,
  which would hand a browser store-wide write.

  All four callers switched together (`lib/artwork-upload.ts`, the dropoff
  send page, the handoff page, `DropoffStation`) because the route now
  speaks a different protocol. A stale tab sending the old
  `blob.generate-client-token` gets a 400 and falls back inline.

  **`BLOB_WEBHOOK_PUBLIC_KEY` is now required** — `handleUploadPresigned`
  throws without it even with no completion callback. Vercel writes it when
  the store is connected.

  `lib/config-health.ts` kept three capabilities keyed to
  `BLOB_READ_WRITE_TOKEN` and would have reported a working OIDC store as
  missing. Now credential-based.

  **NOT VERIFIED FROM THE SANDBOX:** the browser's PUT to a presigned URL.
  Egress to `*.vercel.app`, `blob.vercel-storage.com` and
  labs.gorillasalem.com is blocked, so the one leg that cannot be exercised
  here is the real upload. Local smoke passes (23 checks, including the
  blob-failure fallback) and the 501 no-credential contract holds. **One
  file over 3.5 MB dropped into the live form settles it.**

- **The app now says WHICH store the token is for** — 2026-09-21.

  Four production checks in a row came back with the same sentence:

      Vercel Blob: Access denied, please provide a valid token for this resource.

  `BLOB_READ_WRITE_TOKEN` set, `BLOB_STORE_ID` set, store row healthy in the
  dashboard, deployment READY. That sentence is what the SDK says for a
  revoked token, a rotated one, a token belonging to a DIFFERENT store, and
  a paste that brought quotation marks with it — four different fixes, one
  string, and no way to tell them apart from the dashboard. Two days went
  into guessing: reconnecting a store that was never broken, and re-pasting
  a token that belonged to something else.

  **The answer was in the token the whole time.** A read-write token is
  `vercel_blob_rw_<storeId>_<secret>` — the store is in the clear, and the
  SDK itself reads it that way (`token.split("_")[3]`). The project names
  its store in `BLOB_STORE_ID`, which is written by the Connect-to-Project
  button. Two strings; comparing them is not hard. Nothing ever looked.

  `readTokenStoreId()` in `lib/blob-health.ts` reads the third segment and
  nothing else, and `/api/artwork-upload` reports `tokenStoreId` and
  `projectStoreId` beside the error. `describeBlobHealth()` then names the
  action instead of a status:

  - ids disagree → *"That token belongs to store A, but this project is
    connected to store B. The store is fine — the token is from a different
    one."*
  - ids agree → the credential is the suspect; generate a fresh token.
  - no `BLOB_STORE_ID` → says there was nothing to check against, rather
    than claiming a match it never made.
  - token not shaped like a token → names quotation marks, a trailing
    newline and a truncated paste, all three invisible in the Vercel UI,
    which renders the value as dots.

  **`store_` is not a mismatch.** Vercel writes `BLOB_STORE_ID` as
  `store_X548kEBykUffj6EJ`; the token embeds the same store with no prefix.
  A raw comparison calls a correct pair wrong and sends someone to replace a
  token that was fine — the exact loop this is meant to end. Normalised the
  way the SDK normalises it, with a test pinning it.

  **Store ids, never the secret.** The id is public — a plain environment
  variable, visible in the dashboard. Everything after it is the credential,
  and this endpoint is read by the customer's browser on page load. A test
  asserts the secret half appears in neither the health object nor the
  advice.

  **First production run, same afternoon: `tokenStoreId: null`.** So the
  value sitting in `BLOB_READ_WRITE_TOKEN` is not a blob token at all —
  which is a real finding, and immediately raised the next question. Not a
  blob token HOW? Quotation marks from a pasted `.env` line, the variable
  name pasted along with the value, a truncated copy, a leading newline:
  four causes, four fixes, all invisible in a UI that renders the value as
  dots, all reported as "Access denied".

  `describeTokenShape()` answers it without reading the value — a length, a
  segment count and four booleans, none of which can be run backwards into a
  credential, reported ONLY when the token fails to parse. `nextAction()`
  then names ONE defect rather than listing candidates, because a list of
  four maybes is how a diagnostic gets skimmed past.

  2,322 tests pass (16 new), tsc clean, eslint at the 13-warning baseline.

- **Every garment gets a size breakdown, not just the first one** —
  2026-09-08, Gabe: "When I added another garment in the apparel button,
  there was no way to enter the size breakdown. Can you make sure that each
  step is consistent."

  The configurator asked for sizes with a grid; an added garment asked for a
  rough count and nothing else. One question, two answers, on one screen —
  and it cost more than tidiness:

  - The hoodies were priced on the ASSUMED size mix while the tees were
    priced from real SKUs, so one order stood on two footings.
  - **Every garment row on a cart's Printavo invoice was filed under
    `size_other`** — including the tees, whose breakdown the customer HAD
    typed. The multi-line branch reads sizes off the line, and no line had
    any. Enter S/M/L/XL, add a second garment, watch those rows vanish.

  The grid is now ONE component (`features/apparel/SizeBreakdownGrid.tsx`)
  mounted by the configurator and by every added garment, so the two cannot
  drift apart again. A line holds its own `sizeQuantities`, and
  `extraLineQuantity()` is the single spelling of "the grid wins once it
  holds anything" — the same rule the first garment has followed since its
  grid became its quantity. A colour or garment change prunes counts the new
  colour is not stocked in (`applyExtraLineUpdate`); that mattered more here
  than for the first garment, because the LINE'S COUNT IS THE GRID TOTAL, so
  a stranded row would silently order shirts nobody can buy.

  Everything downstream now carries sizes per garment: the Printavo row, the
  shop email's All Garments line, the customer's copyable record, the review
  card, the summary card and the confirmation. The single "Size Breakdown"
  row is hidden on a cart rather than showing the first garment's counts
  under a label that reads as the whole order's — the shop orders blanks off
  that email.

  Three related things found by driving it, all fixed here:

  - The pricing note asserted "added garments use an assumed size mix" on
    every cart. It is derived from the lines now (`describeQuoteSizeBasis`),
    and can say exact, assumed, or which garments are which.
  - Set the configured garment to 0 and put 12 hoodies on a line: the review
    card described the TEE, at quantity 0, beside a $397 estimate for
    hoodies. `shouldListGarments()` replaces the `lines.length > 1` test on
    all three surfaces. The count rule also names the garment it wants
    ("Enter how many Premium Soft Tee you need") instead of "Enter roughly
    how many you need" at someone who had just typed 12.
  - The size grid sat three sections below the rough count it overrides,
    after the print questions. It now sits directly under it, which is the
    layout an added garment always had.

  Verified in Chromium: a real two-garment order built through the UI, sizes
  entered on both, driven to the payload and the confirmation; the
  zero-primary case; 390px with no overflow and no undersized targets.
  1,981 tests pass (35 new in tests/per-line-sizes.test.ts), tsc clean,
  eslint clean, smoke and apparel audit green.

  **NOT yet done: one real cart order reconciled against the Printavo
  invoice** — specifically that each garment row carries its own S/M/L
  counts. The size rows are the part no test can prove, because the shape
  Printavo stores is only visible in Printavo.

- **Over $4,999.99 asks for a 50% deposit, not a refusal** — 2026-09-07,
  Gabe: "All orders over $4999.99 should ask for 50% deposit, and the
  remaining balance is due before or upon shipping or pickup."

  This replaced, the same day, a ceiling that WITHHELD the payment link and
  left the shop to invoice by hand (itself a replacement for a $1,500
  signs-only one set that morning). That had the incentives backwards: the
  biggest jobs got the least automation and the slowest cash. Now they still
  pay online — they pay half, and the rest is settled before the job leaves
  the building, which is already the shop's rule for pickup and shipping.

  `FULL_PAYMENT_CEILING` (4999.99) and `DEPOSIT_FRACTION` (0.5) in
  lib/auto-bill.ts, read by BOTH gates — `decideSignsAutoBill()` and
  `decideStickersAutoBill()` — so neither number can drift between the flows.
  The ceiling is written as Gabe's figure rather than $5,000 on purpose: the
  rule it replaced was `> 5000`, which let an order of exactly $5,000.00
  through at FULL price, a one-cent band on the wrong side of what he said.

  **The half is a FRACTION of Printavo's own `amountOutstanding`**, never of
  a total this app computed — `createPaymentRequest({ fraction })`. Half of
  the shop's number is still the shop's number; half of ours would be the app
  billing a figure it derived itself, which is the one thing that function
  has never done. Printavo computes the balance as what is left outstanding,
  so the two halves cannot add up to more than the invoice.

  Everything above the ceiling clause is still a flat refusal: a total the
  server did not reprice, a total nothing could price, a kiosk session, a
  quote Printavo never got. A deposit is a smaller ask, not a weaker check.

  Said in three places, because a customer who pays what looks like the
  invoice and then gets a second bill has been misled even when the second
  bill was always the deal: the payment email's subject and body, the
  confirmation screen ("Deposit to get started" / "Pay 50% deposit — $X" /
  the balance paragraph), and the shop's own email, which now says a deposit
  was taken and there is a balance to collect rather than "NOT charged".

  Verified in Chromium, both branches: a real 40 × 96"x48" banner order
  ($12,255.00) built in the UI, its posted payload run through the real
  `repriceSigns()` + `decideSignsAutoBill()` → `{bill: true, deposit: true}`;
  the confirmation rendered from a deposit response shows the deposit copy
  and no "Pay now", and from an ordinary response shows "Pay now — $X" with
  the word "deposit" nowhere on the page. tests/deposit.test.ts drives the
  real `createPaymentRequest` against a stubbed Printavo and reads the amount
  off the MUTATION — including that a fraction of `amountOutstanding` is not
  a fraction of `total`. 1,946 tests pass (9 new), tsc clean, eslint clean, smoke and
  apparel audit green.

  **NOT yet done: one real order over the ceiling reconciled against the
  Printavo invoice to the cent** — the deposit raised, then the balance —
  plus the sticker and signs reconciliations already owed below (never pay
  one; void it after). Per AGENTS.md the money path is not trusted until a
  human has compared two numbers. Also still open: the proofing gate in
  CART-PLAN.md, and an apparel payment link, which needs Gabe's explicit
  decision because tests/product-fulfilment.test.ts enforces that apparel
  never says "pay online".

- **Ink is a question per placement now** — 2026-09-07, Gabe: "Each
  location should offer options for print color amount. An order could be:
  Front is 2 color, back is 1." One count covered the whole order, so a
  two-colour front FORCED the back to two colours: the customer paid for a
  screen nobody burned ($25) and a print rate one column too far along the
  matrix, on every job with an uneven design.

  `inkColorsByLocation` is a SPARSE map on the quote — a location with no
  entry uses the order-level `inkColors`, so an order that never touches
  this prices exactly as before and a payload written before the field
  existed still prices correctly. `locationColorCounts()` resolves it;
  `priceApparelRun` now takes `colorsByLocation: number[]` in place of
  `locationCount` + `colors`.

  **The generalisation is exact, not approximate.** The old engine computed
  `perPiece(colors) × locations` and `colors × locations × $25`; the new one
  sums per location, which is the same arithmetic when the counts match.
  471 money tests — the 66-row price sheet, the invariants, money-path and
  the invoice sweep — passed UNCHANGED, and tests/per-location-ink asserts
  the equivalence directly rather than trusting it.

  The underbase is per placement, because a dark shirt printed front and
  back burns two of them. Capped per location, which is what
  maxColorsPerLocation always meant. Note "5+ colors" parses to 5, so with
  an underbase that is 6, NOT the cap — the cap is only reachable from a
  payload.

  Driven in Chromium: front only $328.60, both at 1 colour $461.60, front 2
  / back 1 $538.20, both at 2 colours $614.80. The mixed order sits between
  and saves $76.60 against the old forced-uniform price. The payload,
  review card, summary and Printavo description read "Front 2 colors · Back
  1 color" when placements differ and the exact old string when they do
  not. 1,920 tests, smoke 28/28, audit 49/49.

- **Every product card says how it ships** — 2026-09-07, Gabe: "We offer
  shipping on all products, so you can include that detail for all 4
  buttons." `shipping` is now a REQUIRED field on ProductCategory, in a
  fixed slot above the fulfilment line, so a new product cannot ship
  without saying how.

  The offer is universal; the TERMS are not, and the card is where somebody
  decides what they are committing to. Stickers price delivery in the total
  ($12 flat, interpolated from DECAL_SHIPPING_PRICE — never typed, so a
  rate change cannot leave a stale figure on the card). Signs and banners
  offer it in the flow and quote it separately; neither engine ever puts a
  shipping figure on the total, and the test asserts their lines carry no
  "$". Those two are word-for-word identical on purpose: a spec line
  repeated is not the same defect as an explanation repeated, and the
  fulfilment line is already identical on three cards.

  **APPAREL HAS NO DELIVERY STEP AT ALL** — this is what the request
  surfaced. Stickers get one in DecalBuilder, signs in SignsDelivery,
  apparel gets none, so an apparel order silently defaults to Pickup and a
  customer wanting 48 shirts shipped has no box to say so in. The card
  therefore says delivery is "confirmed with your estimate", which is true
  and is how that flow already works, rather than promising a choice the
  form never offers. Flagged to Gabe; if he wants the choice in the form it
  is the SignsDelivery pattern and the card's line changes with it.

  `note` is gone — its only use was the banner's delivery caveat, which
  became `shipping`. The old "band explains its caveat once per segment"
  rule went with it: right while shipping was one department's caveat,
  wrong once the shop ships everything. Measured in Chromium at 1300 and
  390: four identical widths, status line 21px above the bottom on all
  four. 1,901 tests, smoke 28/28, audit 49/49.

- **The four product cards are one component** — 2026-09-07, Gabe: "Make
  the 'INSTANT PRICE · PAY ONLINE' consistent colour and placement across
  all options. Also, make the format similar to keep them looking uniform."
  They were two hand-built shapes: stickers/apparel a two-up grid with the
  status line LAST and green when the flow takes payment; banners/signs
  full-width bands with the line TOP-RIGHT beside the SELECTED badge and
  always muted — so after #122 the same words were green on one card and
  grey on two. components/ProductCard.tsx now draws all four; the
  large-format pair keeps its "Large format" rule-label (a real department
  split) but sits in the same two-up grid with the same frame, the status
  line last and `mt-auto` so the four lines share a baseline. Green means
  "takes a card", muted means "the shop confirms first", on every card.
  Measured in Chromium at 1300 and 390: identical widths, status line 21px
  above the bottom on all four, three lines at #2e7d32 and apparel muted.
  tests/product-segments now asserts page.tsx carries no hand-built card.

- **Choosing a garment colour now looks like something happened** —
  2026-09-07, Gabe: "when I press a color there is no indication, or not
  one very visible, for me to know that the color has been chosen." The
  whole selected state was a 1px border changing colour and the fill going
  `bg-white/70` → `bg-white`: two signals, both colour, one of them a 30%
  opacity step on an off-white page, across a grid of up to 84 cells. No
  `aria-pressed` either, so assistive tech was told nothing — and
  DESIGN-SYSTEM §2 says colour is never the only signal.

  A colour swatch is the hard case for the house move: the cell IS a
  colour, so a green border competes with the thing being chosen and a
  green swatch would wear a green ring invisibly. So the state is now
  carried by the product cards' own treatment — green border, SURFACE OK
  tint fill, an explicit SELECTED badge — plus an ink-black ring on the
  swatch itself, drawn as an `outline` so a 28px chip cannot nudge its row.
  The badge takes the slot "Available" was in, so selecting cannot reflow
  the grid. `cursor-pointer` was missing entirely, so every swatch read as
  a control that does nothing.

  tests/garment-color-selected.test.ts pins all of it, including that the
  ring is ink rather than the brand green and that it is an outline rather
  than a border. Verified in Chromium at 1300 and 390.

  **Then the same for the garment cards and the size buttons** — Gabe, same
  day: "do the same highlight method for the garment choices too." All three
  controls lived in ApparelBuilder.tsx with the IDENTICAL weak state, so a
  sweep for `border-[var(--gorilla-green)] bg-white` found them together and
  the test now fails if that pattern returns anywhere in the file. The
  category filter chips gained `aria-pressed` as well.

  Two deliberate differences from the swatch. The garment card gets no ring
  on its thumbnail: the swatch IS the thing being chosen, while the
  photograph only illustrates a card, and ringing it would point at the
  wrong object. And the size buttons carry their badge in a RESERVED,
  always-rendered slot — they sit in a grid, so a word appearing in one cell
  would grow every cell in its row and shuffle the sizes under the pointer.
  Same trick StepNav uses for its status glyph. Measured in the browser: the
  grid's height moved 0px on selection.

- **The hero carries one live number** — 2026-09-07, Gabe, choosing between
  a randomised headline and a real one: "Make it real rather than random."
  The hero now ends with "ON THE PRESS THIS WEEK · 1,240 stickers · 96
  garments · 45 signs", counted from the shop's own invoiced work.

  **lib/press-activity.ts holds the honesty rules and its tests.** Invoices
  only, never quotes — a quote is a conversation. Fees, rush, shipping and
  order minimums are not pieces; the first cut matched fees by substring,
  missed GORILLA-APPAREL-PRINT and counted the print charge as 48 more
  garments, which is why the fee list is now explicit AND why
  tests/press-activity drives the REAL Printavo plans: a new fee kind fails
  the test rather than quietly inflating the hero. Under 50 pieces the line
  is withheld entirely — there is no quiet-week copy, because a shop
  announcing three stickers reads worse than one saying nothing. Nothing
  identifies a customer: counts and nouns, and the summary object is
  asserted to carry no other field.

  **It can never break the page.** Fetched after mount, because page.tsx is
  a client component Next prerenders at build and a value differing between
  the two renders is a hydration error. /api/press answers 200 with
  `{ line: null }` on every failure and logs the reason; the hero treats a
  quiet week, an unconfigured Printavo and an outage identically. Cached 15
  minutes in module scope so the hero does not call Printavo per visit.

  **ONE THING IS NOT PROVEN AND NEEDS GABE.** `lineItemGroups { lineItems }`
  is the shape createPrintavoQuote WRITES, and the orders connection is
  proven live — but `createdAt` and the line-item field names on a READ are
  not, and the house rule (see the note above lookupOrderStatus) is that
  Printavo shapes get confirmed, not guessed. So the line will show nothing
  until confirmed. **`/api/press?secret=<ADMIN_SECRET>`** returns what
  Printavo actually answered plus what the aggregation made of it — one look
  settles it. 1,881 tests, smoke 28/28, audit 49/49.

- **"The items are not added to the quote"** — 2026-09-07, Gabe, on the
  apparel cart. They WERE added: every extra garment was in the total. What
  was wrong was every word around it. The sticky estimate bar took its
  label and its per-piece divisor from `apparelQuote.quantity` — the
  configurator's own count, the FIRST garment alone — while taking the
  total from the whole cart. A 42-piece order across three garments read
  "24 × Basic Tee · $32.90 each" against $789.70. The correct per-piece is
  $18.80; $32.90 is the whole cart divided by the first line. Adding twelve
  hoodies and still reading "24 × Basic Tee" leaves one honest conclusion,
  which is the one Gabe drew.

  The bar now names the cart the way the sticker and signs branches either
  side of it already did ("3 garments · 42 pieces") and takes the per-piece
  from `apparelPricing.unitPrice` — total ÷ the run, the same figure the
  confirmation and the copied quote print, so the three cannot disagree.
  The copied quote had the same shape of bug in its header: quantity and
  garment named the first line only. It now carries the run and an
  "All Garments" line, matching the shop email.

  tests/estimate-bar-cart.test.ts pins the arithmetic (and asserts the two
  divisors differ by enough that the bug could not hide). Verified by
  re-driving the exact reproduction: 24 tees + 12 hoodies + 6 tees now
  reads "3 garments · 42 pieces · $18.80 each".

- **"Starter Tee" is now "Basic Tee"** — 2026-09-07, Gabe. One string:
  `label` in lib/apparel-catalog.ts, which the /api/ss-catalog route maps to
  `customerLabel`, so every surface follows from there. No SKU moved — the
  invoice codes key on the S&S style ("39"), not the label, so a Gildan 2000
  still files under GORILLA-APPAREL-39 and Printavo history stays continuous.
  Swept through the tests, the committed catalog fixture and the smoke's
  inline one so they stay faithful snapshots. Verified in Chromium: the
  garment catalogue reads Basic Tee and no surface still says Starter.

  **Entries above this one still say "Starter Tee" and are left alone** —
  they are a dated record of what happened, and rewriting them would make
  the reconciliations they quote unverifiable. Same garment throughout:
  Gildan 2000 Ultra Cotton, S&S style 39.

- **The shop email says whether the customer was charged** — 2026-09-07,
  found by pressure-testing the change above rather than by a report. The
  shop email is built and sent BEFORE Printavo is called and before any
  payment link is raised, so it cannot report what happened. That was
  survivable while stickers were the only self-billing flow — they bill on
  every ordinary order, so "sticker order" meant "will be paid". Signs
  ended it: a banner over the $1,500 ceiling raises no link, and its email
  looked exactly like the one that did, so the shop would be waiting on a
  payment nobody had been asked for on a job it had already started.

  `shopPaymentNote()` in lib/auto-bill.ts writes the line, from the SAME
  decision the route bills from — one decision, two surfaces, so the email
  and the link cannot disagree. Signs always get a line ("Charged
  automatically", or "NOT charged — <reason>. Invoice this one by hand.");
  stickers get one only when they are the exception (a design with no usable
  size); apparel gets none, because nothing changed for it and a line on
  every estimate is noise. A kiosk order keeps its own more precise line and
  never renders two.

  The decision moved above the shop email to make this possible. It is
  called once with `printavoCreated: true` — not a claim that Printavo
  answered, but "nothing about the ORDER stops this" — and the real Printavo
  result is ANDed in at the checkout call. Verified against the REAL route
  in Chromium, no stub: a 10-sign order logged "no payment link: the quote
  never reached Printavo" (dev has no credentials, so the AND worked), and a
  400-sign order logged "$4415.00 is over the $1500 auto-bill ceiling —
  invoice this one by hand". 1,851 tests, smoke 28/28, audit 49/49.

- **SIGNS AND BANNERS PAY ONLINE** — 2026-09-07, Gabe: "I want signs and
  banners to have the same action as the stickers button. All 3 should be
  'instant price - pay online'." They now raise a live payment link on
  submit, with no human in the loop, exactly as stickers have. Apparel
  does NOT and must not — it is an estimate off a supplier catalogue.

  **`lib/auto-bill.ts` is the whole decision** and is a SECOND gate, not a
  widening of `isStickerOrder()` — widening that one would reprice a banner
  against the sticker table. Two clauses matter most: it bills only what the
  SERVER repriced (`repriceSigns()` passes an old spec-less payload through
  untouched, which would mean billing the browser's own number), and it
  stops at a **$1,500 ceiling** (Gabe, same day, asked directly). Over the
  ceiling the quote, the shop email and the Printavo record all still go
  out; only the link is withheld and the shop invoices by hand. Every
  refusal logs its reason against the GS- number.

  **Shipping is the one thing the price does not cover.** Signs never carry
  a shipping figure — the delivery step says "quoted separately". Asked
  whether that was safe to bill against, Gabe: "Pickup and shipped items
  will be paid in full before pickup or shipping out." So a shipped order
  pays for its goods online and settles delivery before it leaves the shop.
  Said in three places so nobody is surprised by a second bill: the banner
  card, the confirmation screen, and Printavo's payment email.

  Verified in Chromium: a yard-sign order reaches READY TO PAY on both
  pickup and shipping, the shipped one carrying the delivery note, and all
  three cards read "Instant price · pay online". 1,842 unit tests, smoke
  28/28, apparel audit 49/49. NOT yet done: a real signs order reconciled
  against the Printavo invoice — the money path changed, so per AGENTS.md
  that reconciliation is owed before this is trusted (task #21).

- **The apparel confirmation lists every garment** — 2026-09-07. Found
  by checking the class of the sticker bug fixed in #120: the apparel
  confirmation read `selectedGarmentLabel` + `apparelQuote.quantity`, so
  a cart of 24 tees and 20 hoodies was confirmed back as "44 Starter
  Tee" — on the only copy an apparel customer gets. It now takes
  `garmentLines` (the same list the review card shows) and prints each
  garment with its count, colour and invoice code; the shared print spec
  once, under a hairline. Driven in Chromium with a two-line cart:
  review, confirmation and payload all carry both lines.
  tests/confirmation-garment-lines.test.ts holds the prop rendered AND
  passed. Note for the next person: tests/apparel-request-truth slices
  QuoteConfirmation.tsx on the literal "isApparelSubmitted ? (", so the
  cart branch's condition is written `garmentLines.length > 1 &&
  isApparelSubmitted` to keep that string last.

- **The Republic register, applied — MERGED as #120, live** —
  2026-09-07, Gabe: "Use this design guide to influence the look ui and
  UX for our app" (the tDR aesthetic agent definition). Built as PR #120
  on `claude/order-form-progress-steps-qq0itz`, held unmerged while Gabe
  was mid-test on production, then merged on his "Ok" the same day and
  confirmed READY on Vercel. What it is: the guide's move for a real print shop is the
  WipEout one — the institution's own data as the design — and the app's
  real data is its SKU grammar, its address and its pricing config, so
  the change puts those on screen and invents nothing. `lib/sku.ts` now
  owns every `GORILLA-*` code (lib/printavo.ts builds its item numbers
  from it, byte-identical — the 87 money tests did not move) and the
  review card and confirmation ticket print the exact code each line will
  carry on the invoice; `tests/sku-agreement.test.ts` holds the two equal
  through the real payload composition, and fails on any hand-typed
  `"GORILLA-` in a component. `lib/shop.ts` is the address, read by the
  header ("Quote desk / 47 Canal Street · Salem, MA"), the hero eyebrow,
  the footer and the pickup notice. Hero copy is two facts in place of
  "Custom print quotes made simple": "Priced as you build it. Printed on
  Canal Street." with a lede that says the estimate comes from the engine
  that writes the invoice. The three marketing chips are three terms read
  live from config (setup included; signs from $60 / banners from $45;
  MA tax 6.25% on stickers and signs, never on setup or rush). The footer
  is left-aligned, carries the address and a "Track an order" link to
  /track. Four alarm-ink holdouts the system's own "never decorative"
  rule forbade are fixed: LABS in the wordmark, the submit button, the
  confirmation eyebrows and its Gmail button are GORILLA GREEN or ink
  now. Also fixed on the way: the confirmation confirmed only the FIRST
  sticker design of a cart. Verified in Chromium at 1300 and 390 (no
  horizontal scroll), smoke 28/28. NAICS is on the footer as 323111 —
  Gabe, 2026-09-07, from the filings, NOT the guide's 323113 guess. The
  footer eyebrow reads "est. 2003" (Gabe, same day). Both in lib/shop.ts.
  The hero and lede wording is his to edit.

- **THE PRINTAVO MATRIX IS THE APP'S PRICE** — 2026-09-06, Gabe: "I need
  to use the latest matrix we created for Printavo as the source of our
  app pricing" — the 22 Aug corrected matrix, markup included. This
  REVERSES the morning's D9 ("app pricing is the default for now") and
  REPRICES EVERY APPAREL FIGURE on a flow that went live the same day:
  runbook Order 0 is $282.52 now (was $252.76); Stacey's 20 black 3c
  $434.80 (was $341.20); Kurt's single shirt $99.30 (was $64.60); the
  Gildan 2000 White blank $6.23 at 150% (was $3.49 at 40%).
  lib/apparel-pricing-config.ts IS the matrix, cell for cell, with a
  blank markup per row; lib/apparel-pricing.ts holds the rules beside
  it — step-down, never-pay-more (kept), each placement its own matrix
  pass, the underbase as one more colour, $25 a screen. The catalogue
  serves every size at 150/140/130% (`priceByRow` since 2026-12-29, computed
  server-side from the unrounded S&S price; SS_MARKUP_RATE is no longer
  read); page.tsx stopped adding the underbase to the ink count because
  the engine adds it now. The committed catalog fixture was re-expressed
  at the matrix's markups from its recovered cost (a cent's slack on
  some sizes — fixtures only). 318 price-sheet literals regenerated
  (115/120 grid rows, 191/191 blends), every hand pin rewritten with the
  reason. Audit driver 49/49 and smoke 28/28 against the flipped build.
  The "Printavo Screen-Print Matrix" artifact from the morning is
  superseded — nothing to enter in Printavo; PRICING.md §4.

- **Printavo's matrix now follows the app** — 2026-09-06, Gabe: "switch
  to website pricing." The screen-print matrix in Printavo is to be
  re-entered from the app's table so hand quotes equal the website:
  rows at the app's breaks (1/24/50/100/250), each colour +$0.65,
  product markup 40%, and five entry rules — never-pay-more done by hand
  at the tier minimums, screens $25 per colour per location as a
  separate line, a second location as $2.50/pc + screens (NOT a second
  matrix hit), dark garments as +1 colour AND +$0.75/pc. Generated from
  calculateApparelPricing, not typed; PRICING.md §4b, with the old matrix
  retired to §4c for the record. Gabe enters it in Printavo; the "Printavo
  Matrix" artifact is the page to type from.

- **APPAREL IS LIVE** — 2026-09-06, Gabe: "Yes flip." lib/products.tsx
  status "request" → "active": the priced configurator replaces the
  three-question hand-quote form on production. The fulfilment line reads
  "Instant estimate · we confirm, then invoice" — ESTIMATE, never price
  (the handoff's language rule), and never "pay online" (no payment link;
  tests/product-fulfilment.test.ts checks the claim against isStickerOrder
  itself). CI's smoke now drives the configurator (Starter Tee → artwork →
  contact → review → submit; real SKU and a priced total in the payload;
  still never auto-bills); the sign-off audit driver runs without a local
  flip. Rollback is the one word back — the request form is still in the
  tree and page.tsx routes on the status.
  WHAT GABE OWES THE FLIP: one apparel test order reconciled against
  Printavo — 24 Starter Tees, White, front, 1 colour, M-24: $252.76 on
  screen, three Printavo lines (garments 24 × $3.49 = $83.76, printing
  $144.00, screens $25.00), no tax line, Total Due $252.76. Void it after.

- **D9 decided: app pricing is the default for now** — 2026-09-06, Gabe.
  The in-repo apparel print table ($8/$6/$4.75/$4/$3.25 by run, +$0.65 a
  colour, +$2.50 a location, $25 a screen, garment at S&S × 1.4, with
  never-pay-more at the breaks) is what the app quotes; the Printavo
  screen-print matrix is the shop's own record and is now the stale side.
  This was the last thing gating the apparel flip in the readiness report.
  STILL DORMANT until Gabe says flip: `status: "request"` in
  lib/products.tsx → "active" is the whole change, and the rollback is one
  revert. After the flip: one apparel test order reconciled ($252.76 —
  24 Starter Tees, White, front, 1 colour, M-24; three Printavo lines, no
  tax line).

- **Rigid signs: the second side at a third less** — 2026-09-05, Gabe.
  Double-sided rigid was a flat +$8/sqft whatever the material; it is now
  the material's rate × (1 + 2/3) — PVC 1/8" $9 → $15.00 both sides,
  Dibond 1/4" $13.50 → $22.50. Rigid only: 18 oz banners keep the flat
  surcharge, 13 oz stays sewn, yard signs keep their column.
  `signsPricingConfig.rigid.secondSideFactor`; tests/rigid-second-side.
  test.ts pins every material's ratio and the banner non-change; the
  quote-invoice sweep gained a double-sided rigid shape. Four price-sheet
  rows moved (PVC 1/8" double: $17 → $15/sqft), listed in the commit.
  Also confirmed by Gabe the same day: on custom size, double-sided and
  step stakes, "app is the right prices" — the website's three figures
  are the ones to update (task #42).

- **The website's adders are services now** — 2026-09-05, Gabe: "if the
  user selects that service, that cost should be added, and non-taxable";
  per sign; velcro by placement; and for the three that collide with
  earlier rulings, "the app's, right now". Built: ROUNDED CORNERS and
  HOLES at $5 per sign on yard and rigid signs (checkboxes, unticked by
  default — rigid used to default to a free "Drilled Holes" finishing,
  which is gone so the service is never charged for a default nobody
  chose); VELCRO on banners at $1.50 per linear foot of the edges chosen
  (chips: top / middle / bottom / sides / all — width, width, width,
  2 × height, 3 × width + 2 × height). Every line is kind "addOn", so
  untaxed on the estimate and taxed:false on the invoice, on both Printavo
  paths. The spec carries `signAddOns` and `velcro`, so the server
  reprices the same sign (tests/signs-services.test.ts round-trips it).
  NOT built, deliberately: custom size $20, double-sided $7 flat, step
  stake $2 — the app's $0 / per-sqft / $2.50 stand. Verified in Chromium:
  ten yard signs with corners +$50; a 3' x 6' banner with velcro all
  round +$36 (24 ft), the line untaxed.

- **Order minimums on signs and banners** — 2026-09-05, Gabe's numbers:
  sign orders start at $60, banner orders at $45. Applied ONCE to the whole
  quote (lib/signs-cart.ts) after designs and setup, before rush and tax,
  as a "Minimum order" line that makes up the difference — kind
  "minimum", which is deliberately NOT in SIGNS_FEE_KINDS: the top-up is
  the price of the goods and is taxed like them. Cart-level, so two $46
  yard-sign designs clear it and one is lifted. THIS CHANGES LIVE PRICES:
  one 18" x 24" yard sign was $46 and is $60; a 1' x 2' banner was $33
  and is $45. Carried to Printavo on BOTH paths — the cart path had to be
  told, because the per-design sweep never sees a cart-level line (the
  gap that dropped rush, #107). tests/signs-minimum.test.ts pins the
  figures, the cart rule, both invoice paths and the tax base. The
  per-design price sheet does not move (the rule is per order).
  Gabe's answer to D10; the 2' x 3' 18 oz inversion sits above the floor
  and remains an observation in PRICING.md.

- **The pricing invariants are tests, and they found a cliff** —
  2026-09-04. Gabe uploaded the 22 Aug pricing handoff; its §10 asked for
  four checks in CI ("fail the build on a monotonicity violation, do not
  warn"). tests/pricing-invariants.test.ts runs them against the real
  engines — totals never fall as quantity rises (ALL pairs), ladder
  direction, tier coverage, setup derived from position — and on its
  first run the apparel print tiers failed: 23 shirts printed for $184,
  24 for $144, the same step-down cliff at 50, 100 and 250. Corrected
  with the rule the shop already applies to yard signs: NEVER PAY MORE
  THAN FOR MORE SHIRTS (lib/apparel-pricing.ts, `printTierQuantity`).
  The customer buys only their blanks; the PRINT is charged at the better
  tier, the summary card and the Printavo line both say so. 40 of the
  120 committed grid totals moved, all just under a break, all down;
  Stacey's 20-shirt anchors went $352.00 → $341.20 and $276.00 → $260.00
  (the 24-shirt ones did not move). Audit driver 49/49 against the live
  page with the rule in. Dormant flow — nothing customer-facing changed.
  PRICING.md is the 22 Aug document rewritten first-hand from the repo
  and re-dated. THE FINDING THAT MATTERS (D9): the app's print table is
  NOT the Printavo matrix — $6.00 vs $4.50 a print at 24 pieces, the
  colour adder $0.65 vs $2.15, garment markup 40% vs 130–150% — two
  systems, one product, different answers. Blocks the apparel flip until
  Gabe says which is Gorilla's price. Also reconciled: the website's sign
  adders are stale on five of seven (D7); an unhemmed 18 oz banner prices
  below a hemmed 13 oz at small sizes (D10).

- **The apparel cart has its UI** — 2026-09-04. Under the configurator (which
  still configures ONE garment in full — catalogue, colour, the size grid)
  there is now "More garments, same print": add a line, pick a garment and a
  colour from the live catalogue, type a count. lib/apparel-cart.ts prices
  the lot as one run — combined count for the print tier, setup once — and
  lib/printavo.ts bills each garment as its own row at its own price (#109).
  Browser-driven end to end with the cart section added to
  tests/e2e/apparel-configurator-audit.mjs (15 checks): 24 Starter Tees +
  12 Classic Hoodies reads $535.60 on the summary, lists both garments and
  "36 pieces", reaches review as two lines, and the payload's total equals
  the engine recomputed from the payload's own lines. A blank added line
  prices NOTHING (no phantom garment) and blocks submit with "Finish or
  remove the added garment" — verified: 0 POSTs.
  THREE STATED DECISIONS, each in the file header where it can be argued
  with: (1) a line is a GARMENT sharing the one print, not a second design
  (lib/apparel-cart.ts); (2) added garments stand on the ASSUMED size mix
  even when line one has exact sizes — the basis note on screen and in the
  payload says so (lib/apparel-cart-lines.ts); (3) a mixed run with any dark
  garment is priced WITH the underbase on every piece — errs high on the
  white tees, never low on the black hoodies, on a hand-confirmed flow
  (anyGarmentNeedsUnderbase). The audit's first run recomputed with the
  flag off and read a $27.00 gap — 36 × $0.75 — which is that rule working.
  STILL DORMANT: apparel is `status: "request"` in production, so none of
  this is customer-visible until Gabe flips it (see the readiness report).
  Verified by flipping locally and reverting; the flip is not in the diff.

- **All fees are non-taxable, on screen and on the invoice** — 2026-09-04.
  Gabe's ruling, generalised from rush the same day: setup, screens,
  finishing add-ons and rush are labour and services stated separately from
  the goods, and Massachusetts does not tax separately stated labour. THIS
  CHANGES WHAT CUSTOMERS ARE CHARGED on the auto-billing flow — a 100 x
  3"x3" pickup sticker order goes $57.16 -> $55.60 (tax $3.36 -> $1.80),
  and the canonical two-design order $77.24 -> $74.90 (tax $4.54 -> $2.20).
  Task #20's reconciliation now validates those figures.
  Both sides moved together, which is the whole point: `getStickerTotals`
  drops setup from the base, `getSignsTotals` takes a REQUIRED `feeTotal`
  (optional would let one of four surfaces forget and show a different tax
  than the review card), and every Printavo fee line now carries a REQUIRED
  `taxed` flag rather than defaulting to the quote's rate. What a fee IS has
  one definition — `SIGNS_FEE_KINDS` in lib/signs-pricing.ts — read by the
  estimate and by the invoice, and `tests/fee-tax.test.ts` asserts the two
  bases are equal to the cent rather than asserting the rule twice.
  NOT everything Printavo files as a fee line is a fee: on a one-design
  signs quote the fee list is "every row after the product", which sweeps
  up step stakes and sewn construction. Those are goods and stay taxed.
  ONE THING FOR THE ACCOUNTANT, written down rather than decided: MA
  distinguishes services from FABRICATION. Screens and rush are plainly
  service; a pole pocket sewn into a banner is arguably fabrication and
  arguably taxable. Every fee line is untaxed today per the instruction —
  lib/tax.ts names the one place to change it if the accountant disagrees.
- **Signs rush reached Printavo wrong, both ways** — 2026-09-04. The rush
  fee travelled on the apparel payload (it spreads the whole pricing
  object) and NOT on the signs payload, which builds its pricing block
  field by field. One design: the untagged rush row was swept into
  `lines.slice(1)` and invoiced as GORILLA-SIGN-RUSH-SCHEDULING **with tax**
  ($25.59 against the $20.47 quoted). A cart: rush was in no list at all —
  $655.00 invoiced against $818.75 quoted, $163.75 short. Neither was
  visible on screen; the website total was right in both cases. Found by
  driving the real payload builder and the real Printavo plan. The row is
  tagged `kind: "rush"` now and `SignsCartQuote` declares `rushFee`, so it
  bills once, under GORILLA-RUSH, untaxed.

- **The apparel cart, engine first** — 2026-09-03. lib/apparel-cart.ts
  prices SEVERAL GARMENT LINES in one quote (24 tees + 12 hoodies), the
  thing Stacey needed and signs got in #51. TWO MODEL DECISIONS, both
  stated as reversible data rather than buried: the print tier is read
  from the COMBINED count (20+20 is a 40-piece run at the 24+ rate, which
  is what the press does), and SETUP IS CHARGED ONCE per quote, not per
  line — the same screens print both garments, and billing twice would
  charge for screens nobody burned (apparelCartRules.shareSetupAcrossLines
  flips it). THE INVARIANT, pinned across the whole tier grid: a ONE-LINE
  cart prices exactly as the single-garment configurator did, to the cent
  — so the committed price sheet and the audit driver still describe the
  product. The live flow is already routed through it as a cart of one,
  so the engine is load-bearing, not inventory; audit still 37/37 green
  with the flip. A defect the tests caught: an empty cart quoted $33 (a
  phantom shirt plus a full set of screens) because the engine floors
  quantity at 1 — nothing ordered is now nothing owed.
  STILL TO COME: the UI for adding lines. The shape assumption is in the
  file header — a line is a GARMENT (one design across several garments),
  not a design; say the word if a team order at Gorilla means the other
  thing.
- **Reorder links** — 2026-09-03. The customer confirmation email for a
  sticker order now carries "Need these again?" — a link that rebuilds
  the builder from that order's spec (lib/reorder.ts, readable format:
  `?reorder=1&d=100@3x3:gloss-white-vinyl:die-cut`). TWO SAFETY
  PROPERTIES, both pinned by name: a link carries the SPEC and NEVER a
  price (today's engine prices it, so a March link quotes September's
  prices in September), and a link PREFILLS BUT NEVER SUBMITS (stickers
  auto-bill, so a URL that could order would be a URL that could take
  money). Decoding is tolerant — junk, an unknown version, a
  discontinued material or an absurd count all prefill nothing rather
  than half a cart. A prefilled cart says so on screen. Verified in the
  browser: the two-design link rebuilds 3x3x100 + 2x2x50, reprices to
  $81.32, lands on step 1, zero submit attempts.
- **Rush is a product now, and the counter may say today** — 2026-09-03.
  RUSH (lib/rush.ts, spec as data — 5 business days, 25% of goods, Gabe's
  figures): apparel, yard and rigid signs can buy their way from the
  14-business-day floor down to 5. Rush is DERIVED FROM THE DATE, never a
  checkbox — one fact, one copy, and the server can recompute it. The
  offer replaces "call or email us" under the picker (the sentence Kurt's
  job left through), and a chosen rush date names its fee on the same
  screen. Its own GORILLA-RUSH line in Printavo, its own line in the shop
  email. DELIBERATELY NOT ON STICKERS/BANNERS: the fast lane already
  promises next business day, and same-day there would issue a live
  payment link for a date nobody at the shop agreed to — that needs the
  payment-link change AND the reconciliation task #20 still owes. Pinned
  by a named invariant test. Verified in the browser: yard signs $46
  goods → +$11.50 rush → $61.09 with tax.
  WALK-IN (turnaround "walkin" lane): the kiosk may promise TODAY on
  fast-lane work — staff is standing there to agree to it. Kiosk apparel
  and kiosk yard/rigid signs keep the 14-day floor; blanks and screens do
  not care who is at the counter.
  TAX, ANSWERED (Gabe, 2026-09-04): the rush fee is LABOUR and is NOT
  taxed. It stays in the total the customer pays and comes out of the
  taxable base — the same treatment separately stated shipping already
  gets — and the Printavo line carries taxed:false so the invoice agrees
  with the estimate rather than merely resembling it. Verified on
  screen: $46 of yard signs taxes $2.88 rushed or not; rushed total
  $60.38.
- **Apparel has a price sheet** — 2026-09-01, the second line for the new
  engine, exactly as tests/price-sheet.test.ts is for stickers: 318 rows
  of LITERAL figures (all 191 catalog colours' blended units, a 120-cell
  engine grid pinning every quantity-tier boundary from both sides, and
  the session's browser-verified anchors — Stacey $352/$276/$359.40,
  Kurt $64.60, the audit's $252.76/$337.76). Any edit that moves an
  apparel price is now a readable diff. Regenerate deliberately and say
  why in the commit; never fix a row to make it pass.
- **Apparel has a number** — 2026-08-31, the "give apparel a number"
  handoff, built after its Task 1 probe reported in writing (verdict:
  wiring plus one model change; the priced configurator behind
  status:"request" already worked to the cent). The garment component is
  now a BLENDED per-shirt price until sizes exist — base + Σ share ×
  size difference from the LIVE catalog SKUs, mix = ASSUMED_EXTENDED_MIX
  in lib/apparel-blend.ts (Gabe 29 Aug: 9% 2XL + 6% 3XL), ceil to 5¢
  (stated low-bias lean) — with the assumption ON SCREEN next to the
  figure and the promise "Enter your sizes and this becomes exact."
  Entering sizes prices every size from its own SKU, quantized to a 2dp
  per-shirt unit (ceil — Printavo multiplies a stored unit, and raw
  division re-opens the documented 4dp drift), and the screen says
  "Priced from your sizes." The rough count came back for this: THE GRID
  WINS, the count only fills the gap, nothing reconciles, sizes are now
  OPTIONAL at estimate time (quantity is the required thing). LANGUAGE
  (Task 3): no markup/vendor words on any customer surface — builder
  copy swept, and the shop email's supplier block (style/SKU/sample/
  blank price) moved ENTIRELY to the Printavo internal note (Gabe's
  call, 31 Aug); the customer copy-text's vendor section is gone.
  Verified by running: Stacey's quote ($352 → $276 ink lever → tier at
  24 → $374.04 exact from her real mix) and Kurt's ($64.60, visible
  before the form), every figure to the cent; audit driver now 36
  checks. isStickerOrder(priced apparel) = false, pinned BY NAME in
  tests/apparel-blend.test.ts. **status stays "request"** — flipping
  waits on Gabe's one real reconciled order (three Printavo lines),
  per Task 5.
- **The need-by date has turnaround floors now** — 2026-08-31, Gabe's
  numbers, set in this session: stickers and vinyl banners can promise the
  NEXT BUSINESS DAY; apparel, yard signs and rigid signs 14 business days.
  Before this there was no floor at all — every flow accepted TODAY, and
  stickers auto-bill, so an impossible date could be paid for unseen. THE
  SPEC IS DATA in lib/turnaround.ts (the reference-quote pattern — change
  the day counts there, nowhere else); the lanes key on the banners/signs
  hard split's families. Enforcement is block-with-an-out: the picker's
  min, the validator (all three flows, lane REQUIRED on the signs one so a
  default can't pick the wrong family's promise), and copy offering phone/
  email rush. Verified in Chromium on all four flows, floors landing on
  Tue Sep 1 / Fri Sep 18 from a Monday.
- **The dormant ApparelBuilder is audited and one defect down** —
  2026-08-31, task: make flipping apparel to "active" a ten-minute
  decision. The configurator was driven end to end against the real
  production catalog (3 styles, 191 colours, captured 2026-08-25, now a
  committed fixture) with the status flipped locally: summary, sticky bar,
  review and payload all equal calculateApparelPricing to the cent;
  repricing follows a second print location; the payload carries the true
  SKU/colour/breakdown; a configured order never classifies as
  auto-billing; 390px has no overflow. ONE wiring defect found and fixed:
  switching colour kept size counts for sizes the new colour doesn't come
  in — invisible, still totalling, still submittable (M-12/L-12 "24
  shirts" on a colour stocked only in XS/3XL/4XL). Colour changes now
  prune to the offered sizes (lib/size-quantities.ts). The whole drive is
  re-runnable: tests/e2e/apparel-configurator-audit.mjs (manual, needs the
  local flip — header has the three steps). Sign-off items that are
  GABE'S, not code: the sample-size price bills every size (a 2XL order
  is estimated at the M price; the size row shows the real upcharges),
  and the pricing config itself. Both in the readiness report.
- **Weight is a step now** — 2026-08-31, DESIGN-SYSTEM §6's oldest open item.
  The rule (now in DESIGN-SYSTEM "Weight is a step, not a default"): 700 for
  values/headings/CTAs/eyebrows, 600 for field labels, 500 for pair
  micro-labels and muted captions. ~24 files. Measured on the rendered
  sticker details step: 90×700/15×600/0×500 before, 69/19/17 after — labels
  and values are no longer typographically identical. Eyebrows deliberately
  keep 700 (see the doc for why). Verified by rendered-page measurement
  (computed font-weight census), not by grepping classes.
- **A dropped artwork file is loud now, everywhere** — 2026-08-31, from the
  Kurt Sletten handoff (25 Aug: a 10.6 MB apparel file silently dropped, the
  customer never told, the month's one lost job). THE DIAGNOSIS, so nobody
  re-litigates it: the apparel flow HAS used the direct-to-blob path since
  6 Aug; isAllowedUploadPath accepts quote-artwork/<file> and the real route
  minted a token for exactly that pathname when bench-driven; and
  vercel.com/api/blob answers CORS with allow-origin * including every
  multipart header (probed from CI). The failing leg was browser→blob-API in
  the customer's own environment, unattributable six days later because
  nothing recorded the reason anywhere — the silence was the defect. Now:
  the fallback names its failure and the reason rides with the quote
  (artworkUploadFailures → server log + shop email); the customer is told on
  the confirmation screen (role=alert, names the file, one action, "nothing
  else is missing"), in their copied record, and in a confirmation email
  that now SENDS even when Printavo's payment email went (which never
  mentions the file); and a progress-keyed stall guard bounds the SDK's
  retry storm at 30s — it must count only NEW bytes, because the SDK fires
  a 0% event at the start of every retry and a naive guard is re-armed by
  the storm it exists to end (found by running the black-hole case). All
  three paths driven in Chromium with a real 10.4 MB PNG: happy multipart
  (create/upload×2/complete, blob URL in payload), dead API (instant loud
  fallback), black hole (fallback at exactly 30s). Other affected quotes:
  the pre-#64 42 MB signs file; earlier ones unknowable — logs expired,
  which is precisely what the server-side failure log fixes. STILL OWED:
  one real >8 MB upload against production (task #19 covers it).
  asked** — 2026-08-25 evening (#86, #87). The key going live was itself a
  breaking change: selectedSs* pin the first catalog product/colour/size for
  the CONFIGURATOR, and the moment they stopped being null, every
  request-mode surface reading them said "Starter Tee · White" for a
  customer who picked Hats — review card, confirmation, the payload's
  supplier SKU, and the catalog-load effect even wrote the pinned name into
  quote state. chosenSs* (null in request mode) now feed every non-builder
  surface; the request branch of review/confirmation shows garment, count
  and the notes verbatim; the copy text finally carries "Your Request:"
  (the customer's notes had reached the shop email but never their own
  record); and the payload sends colour/locations/ink EMPTY in request mode
  so the shop email says "Not specified" and the Printavo note says TBD
  instead of presenting form defaults as answers. Found and verified by
  driving the flow in Chromium against the production catalog JSON;
  mutation-tested via tests/apparel-request-truth.test.ts. THE RULE THIS
  LEAVES BEHIND: a fallback chain that ends in customer words must never
  gain an earlier link that a config change can light up.

- **The S&S catalog is LIVE in production** — 2026-08-25. Gabe rotated the
  key; /api/ss-catalog serves 3 styles / 191 colors and the apparel card
  shows real garments. The 60-error/44-user 401 cluster is closed. The
  catalog's photo hosts (www./cdn.ssactivewear.com — those two only, or the
  optimizer becomes an open image proxy) are allowed through /_next/image
  (#81), which is both the incremental next/image path for the bare <img>s
  and the canvas-safe (same-origin, untainted) source the compositor needs.

- **/calibrate — the garment-zone tape measure** — 2026-08-25 (#83).
  Kiosk-PIN-locked staff page (nothing links to it): pick style/side/colour,
  drag a box over the print area on the REAL photo, watch the composite
  re-render through the production composeGarmentMockup, copy the
  paste-ready garmentZones block. The zones stay placeholders until Gabe
  runs it — the page is a tape measure, not a control panel; numbers still
  land in a reviewed commit. Arithmetic pinned in tests/zone-calibration.
  When the first zone flips verified, ApparelPreview must ALSO switch its
  garmentImage to the same-origin /_next/image URL or toDataURL taints.

- **The type system has a real hierarchy** — 2026-08-25 (#82, a four-patch
  series authored in a sandboxed design session, applied via git am).
  --text-hero/--text-section/--text-wordmark exist; 230 raw Tailwind text
  sizes moved onto the semantic tokens (deliberate exceptions documented in
  place: Chip, StaffGate, StickerShape); 39 hand-rolled eyebrows share
  tracking-eyebrow. Measured with real fonts: h1 84px/48px, wordmark
  30px/22px, and the price anchor still outweighs the hero. DESIGN-SYSTEM
  §6 records the weight problem as known and NOT fixed; §7 records the
  ticket-grammar idea as decided against.

- **The entry screen says what stickers cost** — 2026-08-24 (#80). A
  step-1-only price anchor: "100 die-cut 3" stickers from $53.80", computed
  by getReferenceStickerPrice() through the SAME engine that bills — never
  a typed-in figure (lib/reference-quote.ts). From step 2 the sticky bar's
  own estimate takes over; two prices on one screen is how the wrong one
  gets read.

- **Signs and banners reprice on the SERVER** — 2026-08-23 (#76), with
  Gabe's go-ahead. Each payload design carries `spec` (its raw pricing
  inputs); lib/signs-repricing.ts rebuilds the designs and re-synthesises
  product, per-design money and pricing through the SAME
  buildSignsPayloadParts + quoteSignsCart the browser used. Display
  re-derives from the same spec as the charge. Design ids and file names
  survive from the client; a pre-spec payload passes through; mismatches
  reach the shop via the same describeRepricing email note stickers use.
  No honest price moves (equivalence matrix + the untouched 120-row sheet
  + a live no-mismatch submit at $150.00 for 10 yard signs). The owed
  signs reconciliation below validates this change too — nothing new owed.

- **Apparel mockup compositing, scaffolded and DORMANT** — 2026-08-23
  (#77), regenerated from a sandboxed session's handoff.
  lib/garment-zones.ts (all six zones verified:false — the fallback
  trigger), lib/garment-composite.ts (sticker-proof's null-not-throw
  contract), ApparelPreview composites only from a verified zone. Dormant
  twice over: apparel is a request flow (ApparelPreview does not mount)
  AND no zone is verified. Both branches proven in a browser with
  temporary flips, reverted before commit. **2026-08-25 update:** the key
  works and /calibrate (#83, above) is the verification tool — the zones
  now wait on Gabe's calibration pass, not on infrastructure.

- **isStickerOrder/repriceStickers moved to lib/sticker-repricing.ts** —
  2026-08-23. Next's route typegen rejects non-handler exports from route
  files, so `tsc --noEmit` failed whenever `next dev` had generated
  `.next/dev/types` (which tsconfig deliberately includes) — every session
  hit it, cleared the folder, and it came back. The functions are
  unchanged; ten test files import them from the lib now; typegen and tsc
  verified coexisting. AGENTS.md's isStickerOrder invariants apply to the
  new file.

- **Banners and signs are separate products with separate pipelines** —
  2026-08-23, Gabe's call, the HARD split. Two cards in the LARGE FORMAT
  band: "Vinyl Banners" (one product, so its flow shows no type picker) and
  "Signs" (yard, rigid, poster, window graphics — never a banner). One cart
  per family (`largeFormatQuotes` in page.tsx); `signsQuote`/`setSignsQuote`
  present the ACTIVE family's cart so the old call sites still work, and
  switching cards keeps both carts. The machinery underneath is shared ON
  PURPOSE — every design prices by its own product, so the 120-row signs
  price sheet held to the cent across the split. `product.type` is the
  family label with `product.family` beside it; classification never keyed
  on the string (isSigns() wants `signType`, isStickerOrder() wants
  "sticker"), so old "Banners & Signs" payloads keep working and NEITHER
  pipeline can self-check-out — asserted against the real classifier.
  Printavo now reads "3 Banners / 2 designs" / heading BANNERS for banner
  orders. tests/large-format-split.test.ts pins the partition.

- **The confirmation screen stopped contradicting the customer** —
  2026-08-23, three PRs (#70–#72), all found by driving every flow end to
  end in a browser and reading what each surface claimed.
  1. The signs confirmation showed the PRE-TAX total ($177.00) one second
     after review said $188.06 with a tax line. Signs are invoiced later, so
     that screenshot would read as the shop marking the price up.
     getSignsTotals() everywhere now.
  2. "Copy Quote Details" / the Gmail draft named ONE file for a multi-design
     quote (the order-level slot holds the last upload) and omitted ticked
     add-ons entirely, in every flow. Per-design Artwork lines and an
     ADD-ONS REQUESTED section now.
  3. The compact review card — "Check everything before submitting" —
     rendered order.items[0] as the whole sticker cart ("Quantity 100" on a
     200 run) and read order.artwork for its Artwork row, WHICH STICKER
     UPLOADS NEVER WRITE, so every sticker quote ever reviewed as "Artwork:
     Not uploaded". Per-design blocks in all flows now; the order-level row
     is apparel's alone.
  4. A special-order apparel quote showed the engine's figure ($169.00, with
     garments at $0.00 inside it because S&S was dark) on FOUR surfaces
     while the payload said quoteRequired. All four say "Quoted by hand"
     now; a priced quote still shows its figure, pinned.

- **Signs artwork delivery + the kiosk phone hand-off reach every flow** —
  2026-08-23 (#64, #65). The shop email now carries a per-design Delivery
  line for signs carts (a dropped 42 MB file used to arrive as a bare
  filename with no "go collect it"), and ArtworkHandoff — kiosk QR upload —
  is wired into signs and apparel, per design, not just stickers. Blob
  storage IS connected in production; the 15 Aug "ships dark" note is stale.

- **Printavo describes a signs cart as the order it is** — 2026-08-23
  (#66, #67). The note used to print design 1's spec under the combined
  count ("11x Vinyl Banner" for a banner and ten yard signs). Per-design
  blocks now, each naming its own artwork file; cart line items file under
  the product SKU (GORILLA-SIGN-VINYL-BANNER), not the cart position, so
  the same sign always lands in the same place across one- and multi-design
  quotes.

- **The build stamp is derived, never typed** — 2026-08-23 (#68). The old
  hand-typed constant ("2026-08-07-yardsign-material") went two weeks stale
  and was BELIEVED — it produced a confident, wrong report that the phone
  hand-off was off in production. Now from VERCEL_GIT_COMMIT_SHA, honest
  ("unidentified build — …") when the platform doesn't say, and reads
  exactly three named env vars so the public endpoint can never leak a
  token. Do not reintroduce a written version string anywhere; a test greps
  the routes for one.

- **The add-on catalogue's stated rules are enforced now** — 2026-08-23
  (#69). lib/addons.ts names two load-bearing rules (engine-computed prices;
  ASCII labels with no ": ") and had zero tests. The sticker-pack offer also
  gained the guard bannerPrice already had — an unresolvable size made the
  engine price material at $0 and the offer would have read "100 stickers,
  $25.00": the setup fee alone. It degrades to a hand quote instead.

- **Four defects the signs cart brought with it** — 2026-08-22, all found by
  rendering or driving the thing rather than reading the diff.
  1. **A new quote showed the last customer's artwork.** `startNewQuote`
     reused the module constant, whose design id is fixed for the life of the
     page, and reset never cleared the signs preview map — so the fresh
     design's id still matched a stale entry. Worst at the kiosk. The sticker
     cart fixes this two lines above and says so.
  2. **The shop email broke every dollar amount** one character per line on a
     phone. `white-space: nowrap` was on the LABEL cell, so one long label
     starved the value column for the whole table. Third time this shipped;
     each earlier fix shortened a string. The rule is now which cell may
     break — a label may, a number may not.
  3. **Printavo filed the same charge under a different SKU per order.**
     Item numbers were derived from label text. Setup is now
     `GORILLA-SIGN-SETUP` at any design count, add-ons `GORILLA-SIGN-ADDON-*`.
  4. **Add-ons vanished from a multi-design invoice**, folded into the unit
     price while a one-design quote itemised them. Each is its own fee line
     now, named by design.
  None of these moved a cent; (3) and (4) were checked against a ten-case
  matrix proving Printavo still sums to the quote exactly.

- **A signs quote can hold several designs** — 2026-08-22, Gabe's goal. Same
  shape as the sticker cart, deliberately: a list of designs, each with its
  own id, its own artwork and its own price. The $15 setup is PER DESIGN and
  `calculateSignsPricing` already prices one design including its own setup,
  so `quoteSignsCart` is a sum — there is no cart-level arithmetic to drift.
  (The sticker cart is not like this: its setup tapers $25 then $12.50, so it
  cannot be summed one design at a time. Different because the shop prices
  them differently — do not "make them consistent".)
  One design is byte-identical to before: same total, same line wording, no
  numbering. Several get numbered lines and ONE collapsed setup row.
  **The money trap**: each design's total includes its own setup AND the cart
  emits a collapsed setup row, so the payload sends each design's SUBTOTAL and
  setup goes to Printavo as a single fee line. Line items plus fees reconcile
  to the website total, asserted in tests/signs-cart-payload.test.ts.
  `buildSignsPayloadParts` lives in `lib/signs-payload.ts` rather than inside
  the component, because the first version of that test rebuilt the payload
  and therefore proved nothing — mutation showed the double-charge passing
  every assertion.

- **Step 01 is split into decoration and large format** — 2026-08-22, per
  `gorillalabsbannerssplit.md`. Presentation only, no pricing touched. The
  Banners card used to say "Beta" and "Instant price · we invoice" at the same
  time — unfinished and trustworthy in one breath, on the one card that
  already returns a real price. Gabe confirmed the Banners pricing is real, so
  both badges are gone (`Beta`, `By request`), the card grid is two-up, and
  Banners is a full-width band under a LARGE FORMAT rule-label. The split is
  stored as `segment` on ProductCategory rather than an `id === "signs"` check
  in the view. Verified in a browser at 1180px and 390px: no horizontal
  scroll, tab reaches all three options in reading order, and the focus ring
  is visible on the band both unselected (2px ink on white) and selected (2px
  green on --surface-ok).

- **The shop is told the size the customer actually typed** — 2026-08-22.
  `getSignSizeLabel` returned `quote.size`, a preset LABEL left over from the
  days of a size dropdown. Since sizes became typed, that string was whatever
  `getSizeOptions(product)[0]` happened to be: a rigid sign entered at
  25" x 37" priced correctly off 6.42 sqft and reported itself as 12" x 18",
  a banner as 2' x 4', a poster as 18" x 24". It reaches the shop email and
  the Printavo payload as `product.size`, so the shop would have cut the wrong
  sign from the right price. It now derives from `getSignDimensions` — the
  function the PRICE derives from — so the two cannot disagree, and the tests
  assert that by comparing the label's square footage against what the engine
  billed.
  The same root cause had also silently switched off the width/height
  requirement, which was gated on the dead `CUSTOM_SIZE` sentinel: a banner
  could be submitted with no size at all, degrade quietly into a hand-quote,
  and the shop got a preset the customer never chose. That rule is now keyed
  on whether the product types its size, so deleting a UI control cannot
  disable it again.

- **One $15 setup fee per design on signs, and no size fee at all** —
  2026-08-22, Gabe's decision, and it MOVES MONEY. Replaces a $16.50
  order-level fee plus the $22 custom size fee. Every row on the signs price
  sheet fell by exactly $1.50 and by nothing else, which is the whole reason
  that sheet exists. The $22 fee could never be charged anyway — `isCustomSize`
  came from a size selector that no longer exists — so removing it settles the
  copy/price disagreement in the direction customers were already being
  charged, and `SignsBuilder` no longer promises a fee. "Per design" and "per
  order" are the same figure today: the signs builder takes ONE artwork or
  template per quote. Stickers are the multi-design flow and keep their own
  fee in `lib/pricing.ts`.

- **Yard-sign totals never go backwards now** — 2026-08-22, and this one
  MOVES MONEY. The board is a per-unit tier table, so at every tier boundary
  a smaller run cost more than a larger one: five 18" x 24" signs were
  $144.00 and six were $109.50; 29 signs cost $32.50 more than 30.
  `getYardSignPrice` now charges the better of the customer's own rate and
  what the next tier's minimum would cost — they keep the quantity they asked
  for and pay the lower figure. **Six sheet rows fell, none rose**, and the
  summary card says which rate was applied and that the extra signs are free.
  Gabe chose this on 22 Aug over the alternative (leave the rates, drop the
  claim). Still owed: one real yard-sign order reconciled against the Printavo
  invoice — see below.

- **Signs have a committed price sheet now** — 2026-08-22.
  `tests/signs-price-sheet.test.ts`, 120 literal totals across yard, banner,
  poster and rigid, generated once from `calculateSignsPricing` and pasted.
  Signs were formula-tested in three files and the actual dollars appeared
  nowhere, so a repricing was not a reviewable diff — which matters on a
  file that just moved 10%. Covers only what the builder can reach: the yard
  table is frozen at 18" x 24" by `getSignDimensions`, so the `24" x 36"`
  tiers in `signs-pricing-config.ts` are unreachable and are off the sheet.
  Mutation-checked: a 2% nudge to the 18 oz rate fails 26 tests, moving the
  setup fee inside the per-unit loop fails 74.

- **The background-removal gate is testable now** — 2026-08-20. `readBorder`
  decides whether we touch a customer's artwork at all — below
  `MIN_BORDER_UNIFORMITY` the file is a photo or a gradient and is refused
  rather than flood-filled. It was private and untested, and the two errors
  are not symmetric: too strict costs a convenience, too permissive destroys
  the file somebody was about to print. Exported and covered by 11 tests
  built from real pixel buffers — no canvas needed.
- **One sticker total, called by both sides** — 2026-08-20.
  `quoteStickerCart` in `lib/pricing.ts`. The primitives were always shared;
  the ARITHMETIC that adds them up was written twice — `recalculateOrder` in
  the browser and `repriceStickers` on the server — so the figure a customer
  is shown and the figure they are charged were two separate compositions.
  Pure refactor: all 203 price-sheet rows unchanged, and a browser run of
  100 x 3"x3" pickup shows $57.16 against the server's $53.80 + MA tax =
  $57.16. This is the prerequisite the step-01 brief calls non-negotiable for
  its price anchor; the anchor itself still needs a reference SKU and a
  Printavo reconciliation. **A reconciliation is still owed** — see the PR.
- **Product cards say what happens after submit (PR 2 of the brief)** —
  2026-08-20. Stickers and signs were both `active`, so both cards read
  "Available now" while only one of them takes payment. Each product now
  carries a `fulfilment` line — "Instant price · pay online", "Instant price ·
  we invoice", "Quoted by hand" — and `tests/product-fulfilment.test.ts`
  asserts the pay-online claim against `isStickerOrder()` itself, so a card
  can never promise a payment link for a flow that cannot raise one. Also:
  `aria-pressed` plus a visible SELECTED marker (selection was colour-only),
  `cursor-pointer` restored on the selected card, the hover lift replaced with
  a border step, and `.eyebrow` off `--rush-red`. **Items 2.3's badge deletion
  and the "hide Banners" suggestion were NOT applied** — `lib/products.tsx`
  says the Beta badge is live ("that one really is still settling").
- **Step 1 accessibility pass (PR 1 of the step-01 brief)** — 2026-08-20.
  `--rule` was 1.51:1 on paper — the token that draws every card, tile and
  section sat below the 3:1 WCAG floor for a boundary. Split into `--rule`
  (`#8e8674`, container edges) and `--rule-faint` (the old value, separators
  inside a container). Also: one `<h1>` instead of two, the current step tile
  no longer announces itself as "done", the disabled CTA reads as dormant
  rather than absent, and the hero claim pills are bordered and muted instead
  of borderless green. `tests/token-contrast.test.ts` now measures the tokens
  from `globals.css` so a colour cannot be nudged back under the floor.
  **Item 1.4 of that brief was NOT applied** — see the note in the PR: the
  step bar is deliberately not a gate.
- **The die-cut border is one function, not three** — 2026-08-20.
  `getBorderPx` in `lib/die-cut.ts`. StickerShape computed it twice (to draw
  the border, and to quote it in inches beside the slider) and rounded to
  whole pixels; `sticker-proof` computed it a third time and did NOT round, so
  the emailed proof drew a border that was not the width the customer had been
  quoted. Sub-visual — a few thousandths of an inch on a 3" sticker — but
  `lib/die-cut.ts` opens by insisting the two renderers cannot differ, and a
  third copy of a rule is how they come to. Verified in a browser: uploaded
  artwork, drove the slider 0→100, preview renders and quotes 0.19" at full
  margin, which is 16px on a 256px card at 3".
- **The sticker estimate in the shop email now adds up** — 2026-08-20. The
  breakdown listed material and shipping and stopped: on the reference cart
  the shop read `$110.30` with `$60.80` and `$12.00` beneath it and no account
  of the missing `$37.50` setup. Apparel had a "Setup / Screens" line and
  signs itemise from the engine; stickers — the flow that bills unattended —
  did not. Found by rendering the whole email and reading it, which nothing
  had done. Four tests now assert the lines sum to the total, one of them
  against figures `repriceStickers` actually produced.
- **A price disagreement now reaches the shop email** — 2026-08-20.
  `repriceStickers` has always refused the browser's total and charged its
  own. The disagreement went to one `console.error` and nowhere else. It is
  now a line beside Estimated Total in the quote email, with the DIRECTION
  called out: server higher than browser means the submission asked to pay
  less than the job is worth, which is the direction that costs money. Silent
  when the two agreed — a line on every order is a line nobody reads.
- **One rule decides whether the tracker is offered** — 2026-08-19.
  `canOfferTracker` in `lib/order-status.ts`. /track queries Printavo and
  nothing else, and `createPrintavoQuote` is best-effort, so a real GS- number
  can exist with nothing for the tracker to match. Three surfaces ask now and
  they had disagreed: the kiosk card drew its QR unconditionally, so a counter
  customer whose quote missed Printavo would scan it seconds after paying and
  be told no such order exists. The website confirmation screen also gained
  the tracker link it never had — the number was on that screen from the
  start and the way to use it was only ever in an email.
- **`/api/email-test` is admin-guarded** — 2026-08-19. It was a public GET
  that SENDS MAIL to the shop, built by `sendQuoteEmail`, so every hit looked
  like a real submission in the inbox. A GET needs no attacker: a crawler, a
  link preview or a prefetch would fire it. Now 503 with no ADMIN_SECRET and
  401 without it, same shape as `/api/health`. Proven by running all four
  paths locally. `/api/printavo-test` stays public — it reports config and
  sends nothing.
- **The artwork upload endpoint now scopes its token to a path** —
  2026-08-19. `/api/artwork-upload` mints a blob write token and has to be
  public: a customer uploading artwork has no account and no session. It was
  scoped to a size and nothing else — `onBeforeGenerateToken` receives the
  requested pathname and the route ignored it, so it would authorise writing
  anywhere in the store, 100 MB at a time, into a publicly served bucket. Two
  shapes are legitimate now and nothing else is: `quote-artwork/<file>` and
  `handoff/<token>/<file>`. The quote form was uploading to a bare filename,
  which is why there was nothing to check against; it is prefixed now.
- **It's a quote until money changes hands** — 2026-08-19. Apparel and signs
  are hand-quoted, and the app was still heading their screens "Order Summary"
  and "Quote & Order Builder" and asking when they needed "this order" in hand.
  Copy only, no logic. `lib/order-status.ts`, `/track` and the Printavo
  nickname are deliberately untouched: their "order" is post-payment, load
  bearing, or both. Walked all three flows in a browser afterwards — the only
  lines still saying "order" are "Pick what you're ordering" and "Special
  order", both correct.
- **Every customer now gets an email with their order number** — 2026-08-19.
  Until today exactly one customer-facing email existed and it was not ours:
  Printavo's payment request, created only for a sticker order that billed.
  A signs or apparel customer got NOTHING — they saw their `GS-` number on the
  confirmation screen, closed the tab, and had no way back to it and no way to
  use `/track`, which needs that number. Same silence when a sticker order's
  payment link failed to generate. `lib/order-confirmation.ts` decides who is
  owed one; the send sits after the `reachedShop` gate in the quote route, so
  it can never claim an order landed when nothing did. Kiosk is excluded on
  purpose — same rule as the payment request.

  **Not yet seen in an inbox.** The decision logic is covered by 13 tests and
  three mutations, but no confirmation has been sent through a real provider —
  this environment has no mail transport, so a local submit dies at
  `UNDELIVERED` before it gets that far. Place one signs order on production
  and check the address it goes to.
- **Staff see whether the customer was matched or created** — 2026-08-19.
  Printavo matches on email alone, so a returning customer using a different
  address silently becomes a second record. `lib/customer-record.ts` turns the
  submit result into one line on the kiosk confirmation, in rush red when it
  needs a question asked. Kiosk only.
- **A counter customer leaves with their order number.** A kiosk order gets no
  email — the server suppresses the payment request deliberately — and that
  email was also the only place anyone was ever told their `GS-` number, so
  walk-ins could not use `/track` at all. The kiosk confirmation screen now
  shows the number, the tracker URL, a QR to it with the number prefilled, and
  which address they will need. Website orders are untouched.
- **The form remembers a returning customer's contact details** — name,
  company, email, phone — on their own device, and says so with a way out.
  Contact fields only: `toRememberedContact` in `lib/remembered-contact.ts`
  builds a new object from four named fields, so handing it the whole customer
  record still cannot write notes, attribution or the newsletter tick. **Never
  at the kiosk**, gated on `kiosk.enabled` — the same signal every other kiosk
  behaviour reads, verified in a browser with a record present.
- **Reconciled again on 19 Aug**, after the pricing work of 17–18 Aug: a real
  sticker order placed on production, checked against the Printavo invoice,
  and voided. That is the `AGENTS.md` gate for a pricing change, and it is the
  thing 199 committed price rows cannot substitute for.
- **Stickers self-checkout, and the invoice matches the site.** Verified live
  on 15 Aug against a real three-design order: `$136.40` goods, `$50.00` setup,
  `$144.93` due — Printavo to the cent. Sticker orders can arrive already paid.
- Sticker pricing is `(width x height x $0.032) + setup`, where setup is `$25`
  for the first design and `$12.50` for each one after, charged once per cart
  rather than per design. Chrome and holographic are +60% on the material
  portion only.
- **Apparel invoices as three separate lines** — garments,
  `GORILLA-APPAREL-PRINT`, `GORILLA-APPAREL-SETUP` — rather than one blended
  unit price that the shop could not review.
- Signs: 13oz / 18oz / mesh, sewn double-sided on 13oz, no-hem credit on 18oz,
  MA 6.25% tax. Apparel is tax exempt (clothing).
- **The art slider caps per shape** at the scale where art actually reaches the
  cut — 141 circle / 113 rounded / 104 square — with an opt-in bleed mode that
  restores the old 150 ceiling and shows the overflow honestly instead of
  clipping it. Derived from the safe-area factors in `lib/sticker-geometry.ts`,
  which the canvas proof now reads too.
- Signs and apparel validation live in `lib/validation.ts` and have test
  coverage. They used to be closures inside `app/page.tsx` that nothing could
  test, which is how signs came to be missing a quantity check.
- Order Desk design system throughout, sticky estimate bar, aspect-correct
  sticker proof.
- **`/track` finally has a door.** Printavo's payment request — the only
  message a sticker customer receives from this system — now carries
  `labs.gorillasalem.com/track?order=GS-…`, and `/track` seeds the order
  number from that param. The email field is deliberately NOT prefillable
  from the URL: it is the only thing between a guessed order number and
  someone else's order status.

### Repeat customers — where the spec stands

**2026-08-19.** `GORILLA-SPEC-repeat-customer.md` has four phases.

- **Phase 0 (artwork URLs findable and parseable) — SHIPPED.** See the ARTWORK
  FILES block and `ARTWORK_LINKS_JSON` in the Printavo customer note.
- **Phase 1 (remember the customer on their device) — SHIPPED.** Above.
- **Phases 2 and 3 (`/my-orders`, reorder) — BLOCKED**, on the probe below.
  Not started, deliberately. Both assume a contact's orders can be listed in
  one Printavo query and nobody has checked.

### Open question — can we list one contact's orders in one query?

**2026-08-19. NOT ANSWERED. See `PRINTAVO-PROBE.md`, which is the probe ready
to paste.** Phases 2 and 3 of the repeat-customer spec both assume yes and
nobody has checked. It cannot be answered from a coding session: there are no
Printavo credentials in that environment and no endpoint that runs arbitrary
GraphQL, and shipping one to production to answer a research question is not a
trade worth making. Five minutes for anyone with a Printavo login.

**If the answer turns out to be no, that is a finding, not a failure** — it
means those phases need a database and the decision goes back to Gabe. Do not
route around it by adding storage.

Mind the rate limit while probing: 10 requests per 5 seconds, account-wide, and
one submitted quote costs 3. A probe loop can take live checkout down.

### Printavo may already do some of what we are about to build

**2026-08-19. UNVERIFIED — check before building anything in Phase 2.** Gabe
pointed out that Printavo puts a QR on each invoice; chasing that turned up
three more native features that overlap the repeat-customer spec. Written up in
`PRINTAVO-PROBE.md`, which is now the one place to look before starting that
work. Printavo's own docs are blocked by the coding sandbox's egress proxy, so
these came from search summaries, not pages anybody read.

The headline: **Printavo has a Customer Public Profile** — a shareable URL where
a customer sees all their quotes and invoices and where each is in the workflow.
If that is what it sounds like, it IS Phase 2, it removes the need for the
magic-link and `ORDER_ACCESS_SECRET` work, and it stops the contact-orders probe
gating anything except Phase 3's reorder.

Also worth two minutes each: whether Printavo's invoice privacy setting (a
3-day link, then an email challenge) is on for 23070, and whether
`PaymentRequestCreateInput` accepts SMS delivery — the second would remove the
only reason the kiosk cannot take payment the way the website does.

### Half-built on purpose — status emails have no trigger

**2026-08-19.** `/api/status-email` sends a customer "your order is ready"
message: admin-guarded, verifies the order with `lookupOrderStatus` (so it can
only ever mail an address that already belongs to the order), translates the
Printavo status through `toCustomerStatus`, and sends through
`sendCustomerEmail`, which FAILS CLOSED and never falls back to
`QUOTE_TO_EMAIL`.

**Nothing calls it.** There is no watcher on Printavo, and that half cannot be
built here:

- **Webhooks** — unknown whether Printavo offers them for status changes.
  Nobody has checked, and it needs a login.
- **Polling** — needs somewhere to remember the last status seen per order, or
  it re-sends on every tick. Printavo itself could hold that (a tag, or a line
  in the note), which keeps the "no database" rule — but the query to list
  orders to poll is the same one `PRINTAVO-PROBE.md` is waiting on.

So: **answer the probe first**, then choose. Wiring a schedule to the endpoint
is one HTTP call once that decision is made. Until then the shop can trigger it
by hand and it works.

Only `ready`, `done` and `hold` stages email at all — see the reasoning in
`lib/status-email.ts`. That is a promise about how often the shop writes to
people, and it should change deliberately.

### Known broken — do not re-diagnose these

- **S&S catalogue returns 401.** `Style 39 failed with 401: "Authorization has
  been denied for this request."` Eliminated as causes: env scoping (both vars
  are present — a missing one throws before any HTTP call), stale build (three
  genuine rebuilds), and surrounding whitespace (`getRequiredEnv` now trims,
  and the 401 survived it). What remains is the credential pair itself for
  account `00424`, or API access not being enabled on that account. **Waiting
  on S&S, not on code.** Re-checked 19 Aug against production after two more
  redeploys — `/api/ss-catalog` returns the same 401. Nothing about this has
  moved, and nothing in the repo will move it. `/api/health?secret=` reports both credentials'
  character counts so a wrong value can be spotted without printing it.
- **`ZAPIER_NEWSLETTER_HOOK_URL` unset.** Opt-ins write a consent record and
  reach no list. Backfillable from past quote emails once a hook exists — the
  consent wording is in `buildCustomerLines` and is shared by both the text and
  HTML renderings, so the record cannot disagree with itself.
- **Artwork blobs never expire, as far as the code is concerned.** Checked
  2026-08-19: `handleUpload` passes no TTL and no expiry, and nothing in the
  repo calls `del()` — only `upload`, `handleUpload` and `list` are imported
  from `@vercel/blob` anywhere. So the artwork links now surfaced in the
  Printavo note are permanent, and reorder has retroactive coverage over every
  past order. The one thing a coding session cannot see is a lifecycle rule set
  on the store itself in the Vercel dashboard; worth one glance to close it off.
- **`PRINTAVO_CUSTOMER_ID` unset.** Optional fallback for a quote whose
  customer email cannot be resolved. Silent when it fires.
- Apparel is `status: "request"` deliberately, because of the S&S 401. The full
  `ApparelBuilder` is not rendered — choosing apparel pins `specialOrder` and
  routes to `ApparelRequestBuilder`, because the menu flow's pricing is not
  signed off.

### Decided — signs and apparel customers get no email, for now

**2026-08-19. Gabe chose option 1. This is settled; do not re-litigate it.**

Signs and apparel are hand-quoted, so no payment request fires, so those
customers receive NOTHING from the app: no confirmation, no order number, no
tracking link. Only sticker customers who self-checkout get an email, and that
email is Printavo's payment request — which carries the /track link. Nothing is
sent AFTER payment either; a sticker customer pays and hears nothing until a
proof arrives by hand.

Both gaps are known and accepted. A human is already in the loop on signs and
apparel and can paste the tracking link, and tracking only pays off where a
customer has a number to track — today only stickers issue one automatically.

**Revisit when apparel goes live**, which is the point at which a second flow
starts issuing order numbers on its own. The option then is a real confirmation
email on submit for every flow, carrying the quote number and the tracking
link.

THE TRAP FOR WHOEVER BUILDS THAT. Its real cost is not the template. A
customer-facing send must NOT inherit `sendShopEmail`'s fallback chain, which
drops through `QUOTE_TO_EMAIL` to a hardcoded address when the target is
missing or malformed. Silently delivering a customer's confirmation to the shop
inbox is worse than not sending it, so it needs its own delivery path with its
own failure behaviour.

### Branch state

`main` and `develop` share history and ordinary PRs work. **The
unrelated-histories problem is over — don't re-derive it.** `develop` is fully
contained in `main`; branch off `main`.

## Session addendum — 2026-08-09/10

Read this before the older sections below; where they disagree, this wins.

### Read `.claude/agents/app-support.md` first

It loads automatically in Claude Code on this repo and carries the invariants
that have actually cost something. The one to internalise: **`isStickerOrder()`
in `app/api/quote/route.ts` decides which submissions auto-bill through
Printavo with no human in the loop.** It used to classify by *absence*, so any
new flow that forgot a field became a sticker order and charged someone a
price nobody set. It now also requires the product type to say "sticker".

### In flight: nothing — 2026-08-17

**Both claims that used to sit here are false and have been removed.** PR #2
merged long ago, and the phone number is not live on production. They are noted
only so nobody finds them in the history and acts on them: a stale "highest-value
action available" is exactly the kind of line a fresh session will trust.

PRs #1 through #6 are all merged. Nothing is waiting on a branch.

Shipped since this section was last true: the sticker cart, the step-based form,
apparel as a hand-quote request, abandoned-quote lead capture, the kiosk mode
and its PIN rate limiting, the order tracker, per-shape slider caps with bleed
mode, and test coverage for signs, apparel, the attachment budget and the admin
guard.

### Env vars added, NOT yet set in Vercel

```
LEAD_TO_EMAIL              # where INCOMPLETE-quote notices go; falls back to QUOTE_TO_EMAIL
ZAPIER_NEWSLETTER_HOOK_URL # Zapier catch hook -> Constant Contact. Unset = sign-ups skipped, quote unaffected
```

### Cart (CART-PLAN.md) — one piece done, the big one not started

`5a12f10` split setup from material: `getStickerMaterialPrice()` + one fee,
which IS a one-design cart, so today's prices are arithmetic-identical.
`getCartSetupFee(n)` = $25 + $12.50 per extra design, verified against the
plan's table ($197.40 / $173.40 / $148.40). **It is not wired to anything yet.**

Not started: `order.product` -> `order.items[]`. That is **88 references
across 8 files**, 61 in `app/page.tsx`, ending in the money path. Draft types
were written and reverted rather than leave the tree unbuildable.

**The trap:** `buildQuotePayload` must still SYNTHESISE a `product` saying
"Custom Stickers". Drop it and `isStickerOrder()` returns false and stickers
silently stop generating payment links — no error, just no money.

### Order tracker — built, live, and now linked (was: nothing built)

Gabe added eight custom Printavo statuses on 2026-08-10.
`ORDER-TRACKING-SPEC.md` says show them verbatim, with an override map in
`lib/order-status.ts` for any that are internal shorthand. Two leak, so the
agreed map is:

```ts
const CUSTOMER_FACING: Record<string, string> = {
  "Order on Hold (Issue)": "On hold — we need to check something with you",
  "Lab Order Placed": "Order received",
  "Lab Order Pre-Press": "Preparing your artwork",
  "Lab Order Printing": "Printing",
  "Lab Order Completed - Ready For Local Pickup": "Ready for pickup in Salem",
  "Lab Order Completed - Picked Up": "Picked up — thank you",
  "Lab Order Completed - Ready To Ship": "Ready to ship",
  "Lab Order Completed - Shipped": "Shipped",
};
```

Why: "(Issue)" reads to a customer as *something is wrong and it may be your
fault*, with no idea what to do. The "Lab Order " prefix is shop taxonomy for
separating app orders from walk-ins — keep it in Printavo, strip it on the
customer's screen. "Pre-Press" is trade jargon.

**That deferral is spent — the tracker shipped.** The map above is live in
`lib/order-status.ts`, `/track` is verified against real Printavo orders, and
as of `b289d4a` it is reachable from the payment email. The only piece left is
Gabe's Squarespace footer button. The paragraph that used to sit here told you
to start the build after PR #2; it is kept only so nobody finds it in the
history and re-does finished work.

### Owed on the signs repricing — 2026-08-22

THREE changes landed on the signs money path today and NONE has been
reconciled against a real Printavo invoice, which `AGENTS.md` requires and
which cannot be done from a coding session:

1. yard-sign totals made monotonic (only quantities 5, 9, 19, 29 moved);
2. setup fee $16.50 per order + $22 size fee -> $15 per design (every signs
   total fell $1.50);
3. a quote can now hold SEVERAL designs, so Printavo receives one line item
   per design plus a single combined setup row.

TWO orders are needed, not one. A yard-sign order at a bumped quantity covers
(1) and (2); only a two-design quote exercises (3), and that is the one where
a mistake would be structural rather than a rounding error — sending each
design's full total instead of its subtotal would charge setup twice, once in
the line item and once in the fee row. `lib/signs-payload.ts` sends the
subtotal and says so, and a test pins it, but nothing has yet compared it to
an actual invoice.

`AGENTS.md` is explicit that a pricing change ends with one real order
reconciled against the Printavo invoice, to the cent, and never with a passing
test. That has NOT happened for this change; it cannot be run from a coding
session. **One yard-sign order at a bumped quantity — 5, 9, 19 or 29 — is the
one that matters**, because it exercises both changes at once. 5 signs,
18" x 24", single-sided, local pickup should invoice at $93.00 + $15.00 setup
= $108.00 before tax, $114.75 with MA 6.25%.

For the two-design order, the figures to check on the invoice are: one line
item per design at each design's own PRODUCT cost, ONE setup row at $15 x the
number of designs, and — if either design took a finishing add-on — that
add-on as its own row named for its design. Nothing should be buried inside a
line item: a unit price that looks high for the size is the symptom.

Signs do not auto-bill, so a human sees the figure before money moves — which
is why this was safe to ship ahead of the reconciliation, not a reason to skip
it.

### Still Gabe's call, not code

- **The server does not reprice signs.** `repriceStickers` returns early for
  anything that is not a sticker order, so the signs total that reaches the
  shop email and Printavo is whatever the browser computed. Stickers are
  repriced server-side because they self-check-out; signs are invoiced by a
  human who sees the figure first, so this is a defensible line rather than an
  oversight — written down so the next session does not re-derive it and
  "fix" it speculatively. Making the server authoritative there touches the
  money path and would need a real order reconciled against the invoice.

- Apparel's full configurator is blocked on **pricing sign-off**, not the
  preview — that port is done (`e41e49a`).
- "Gorilla Salem" appears ~50 times across 19 files including the customer
  quote email and the Printavo push; the brand guide calls the business
  Gorilla Printing. That is a rename decision.
- Nobody has run a real sticker order end to end since `isStickerOrder()`
  changed. Worth doing once on the preview before trusting the payment path.

---

## On `develop`, NOT deployed — awaiting Gabe's test

- **Sticker size and quantity are now three typed number fields** (width,
  height, how many). All preset chips removed. Shape and material keep chips
  because they are choices, not numbers.
- **Apparel Pass A fixes** (all still behind "Coming Soon"):
  - default garment colour Black -> White. Black triggered an underbase
    charge, so every customer opened apparel with a surcharge they had not
    chosen.
  - catalogue pre-select pinned to the Starter Tee instead of `products[0]`,
    which was an alphabetical accident.
  - removed the status pill whose idle branch read "Ready" — a customer takes
    that as a promise about their order.
  - apparel quantity is now DERIVED from the size grid. The separate quantity
    picker is gone and the "size breakdown must total 24" error with it.
- Die-cut proof edge is `#e6e4de` rather than white, so it is visible against
  the white proof stage.

## Next work, in order

1. ~~**`ApparelPreview` Order Desk pass.**~~ **Done.** Rebuilt on the
   `SignsPreviewCard` pattern. The CSS garment was deleted rather than
   restyled: the real S&S photograph already covered it, and the artwork
   overlays were pinned to the drawn body's coordinates, so a customer was
   shown their art at an arbitrary spot on a real garment and told it was a
   proof. Garment and artwork are now two framed items side by side with the
   locations as text — a composite needs placement derived from the
   photograph, which is its own job.

   Apparel is no longer blocked on this. It ships today as a hand-quote
   request (`status: "request"` in `lib/products.tsx`); the remaining blocker
   for the full configurator is sign-off on S&S and screen-print pricing, not
   the preview.
2. **Sticker cart + proof attachment** — fully specced in `CART-PLAN.md`.
   Build them together; they land on the same submit path.

## Gabe's to-do, not code

- **Rotate the S&S Activewear API key.** Exposed in screenshots earlier, never
  rotated. The one real security item.
- **Reprint the in-shop price boards.** Signs prices rose ~11-13% and the
  printed boards still show the old rates, so anyone quoting from the board
  undercuts the app. 2026-08-23: no price moved since, but if a board says
  "Banners & Signs" as one menu it now disagrees with the site's structure —
  banners and signs are separate products.
- **Reconcile one real signs order and one real sticker order against
  Printavo, to the cent** (tasks #20/#21). The signs one now arrives with a
  BANNERS or SIGNS heading and "N Banners / M designs" nicknames — that is
  the 08-23 split working, not a bug.

## Things worth not re-learning

- **`HARD_TOLERANCE` in background removal is a EUCLIDEAN RGB distance, not a
  per-channel delta.** 42 means one channel may be off by 42, or all three by
  about 24 (42 / sqrt(3)). Reasoning about it per-channel is wrong by a factor
  of sqrt(3), and it caught me writing a test. `tests/background-border.test.ts`
  pins both readings.


- **Render the shop email and LOOK at it.** `buildQuoteEmail` returns `text`
  and `html`; only the text had ever been read. The first version of the
  price-check row read perfectly as text and was unusable as HTML on a phone —
  the label cell is `white-space: nowrap`, so the longest label sets the
  column width for its whole section and a 27-character label left the value
  about sixty pixels to wrap in. Write the html to a file, open it in
  Chromium at 390px, and look. That is how the shop reads it.


- **A warning nobody reads is not a warning.** `getDesignNumbers` was
  imported into the quote route and never called — the route rebuilt the same
  Map by hand, so the six tests protecting the design-number rule were
  guarding a copy while the running code went unwatched. eslint had been
  saying so the whole time, buried in 25 warnings, 11 of which were
  deliberate `_`-prefixed discards. The config now ignores `^_`, the dead
  symbols are gone, and the count is 8 — all of them the deliberate `<img>`
  ones. Keep it that way; the next real signal has to be visible.


- **The quote route can be imported and driven under `tsx --test`.** `POST`
  from `app/api/quote/route.ts` takes a plain `Request` with a `FormData`
  body and runs the entire pipeline in-process — no dev server, no Next
  runtime. `tests/quote-route.test.ts` does this. With nothing configured it
  ends at the 502 undelivered path, so everything up to delivery is
  exercised and delivery is not. The checkout branch that creates a payment
  link is NOT reachable this way and that file does not pretend otherwise.

- **Verify by running, not by reading.** Nearly every real bug this session
  was found by executing something — building an email, measuring the DOM,
  running the pricing engine — not by reviewing code. Several scripted
  patches silently matched nothing and reported success.
- **A comment asserting a fix is not evidence the fix works.**
  `priceStickerItem` carried a careful paragraph explaining that quantity is
  deliberately not clamped into state, so that a cleared "How many" could fail
  validation. That fix was real and it was one layer too low: `NumberField`'s
  blur still snapped the empty box up to 1 before state ever saw 0, so the
  behaviour the comment described had never held. Clearing the box and tabbing
  away submitted an order for ONE. Found by driving the form in a browser, not
  by reading the comment that said it was handled.
- **The live Printavo schema beats the published docs.** `lineItems` is a FLAT
  list; the docs render it nested.
- `asciiSafe()` in `lib/printavo.ts` DELETES characters outside
  `\x20-\x7E`. Keep anything bound for Printavo plain ASCII.
- `lib/email.ts` splits every row on the first `": "` — never put that
  sequence in a label.
- `printavo.ts` filters line items to `amount > 0`, so $0 and negative lines
  vanish. Credits are netted into the product line for this reason.
- Colours that are NOT UI tokens and must never be swept into the palette:
  garment blanks in `ApparelPreview`, the vinyl border and checkerboard in
  `StickerShape`, and `--cut-line` which must stay RGB 255,0,255 because
  `isMagentaPixel()` requires blue > 190.
