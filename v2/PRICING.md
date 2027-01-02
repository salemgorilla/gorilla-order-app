# Pricing — every product, where its price comes from, what must stay true

**Re-dated 2026-09-04.** This replaces the 22 Aug handoff of the same name.
That document said, in its own §0: "if you have repo access and this file does
not, fix that first — replace §2 and §3 with what they actually say, and
re-date this file." Done, and more moved than those two sections: apparel
pricing now exists in the codebase (dormant), every fee stopped being taxed,
and the invariant checks the old document asked for are tests that run on
every change. Where a figure below is second-hand it says so; everything else
was read from the file named beside it.

The one sentence to carry: **the sticker path bills customers with no human in
the loop.** Everything here is downstream of that.

---

## 0 · Provenance

| Section | Source | Status |
|---|---|---|
| Stickers (§2) | `lib/pricing.ts`, `lib/tax.ts` | First-hand, 2026-09-04 |
| Signs (§3) | `lib/signs-pricing-config.ts`, `lib/signs-pricing.ts` | First-hand, 2026-09-04 |
| Signs adders on the website (§3) | `gorillasalem.com`, fetched 2026-08-22 | Second-hand (carried from the 22 Aug doc), **stale — see D7** |
| Apparel, in the app (§4) | `lib/apparel-pricing-config.ts`, `lib/apparel-pricing.ts`, `lib/apparel-blend.ts`, `lib/ss-activewear.ts` | First-hand, 2026-09-04 |
| Apparel, in Printavo (§4, §5, §6) | Printavo matrix exports, 2026-08-22 | Carried verbatim from the 22 Aug doc; not re-read |
| Tax (§7) | `lib/tax.ts`, Gabe's rulings of 4 Sep | First-hand |
| Product markup (§8) | The matrix exports + `lib/garment-markup.ts` | Mixed — marked inline |

---

## 1 · The map — which product is priced where

| Product | In the app | Price source | Bills how |
|---|---|---|---|
| Custom Stickers | Instant price | `lib/pricing.ts` (server reprices: `lib/sticker-repricing.ts`) | **Auto-bills. No human.** |
| Vinyl Banners / Signs | Instant price | `lib/signs-pricing-config.ts` via `lib/signs-pricing.ts` | Instant quote, shop invoices |
| T-Shirts & Apparel | **Hand quote today** (`status: "request"`); a priced configurator exists behind the flag | `lib/apparel-pricing-config.ts` + the private `GARMENT_COSTS` setting (SanMar first, S&S next, since 2026-12-29) | Manual — **never a payment link** (pinned by name in `tests/apparel-blend.test.ts`) |

What changed since 22 Aug:

1. **Apparel pricing now exists in this codebase.** The 22 Aug doc's first
   consequence — "there is no code path" — is no longer true. `lib/apparel-
   pricing.ts` prices printing and screens from an in-repo table, and the
   garment from the garment catalogue. It is behind `status: "request"` and
   nothing customer-facing shows it until Gabe flips it (readiness report).
   **But the in-repo print table is not the Printavo matrix** — see §4 and D9.
   That is the load-bearing finding of this rewrite.
2. Stickers and signs: code is authoritative, unchanged.
3. Only stickers auto-bill, unchanged.

### The money path

```
quote  →  Printavo invoice  →  payment link  →  customer's card
```

Unattended, for stickers. Nothing new may sit on this path; anything added
decorates or informs, never gates or alters a price, and completes the order
if it throws. House rule, unchanged.

**New since 22 Aug: the two ends of that path are now tested against each
other.** `tests/quote-invoice-sweep.test.ts` drives every flow's REAL payload
composition into the real Printavo plan builder and asserts the invoice equals
the quote to the cent, across rush / carts / shipping / add-ons.
`tests/fee-tax.test.ts` asserts both ends tax the same base. Both exist
because the previous tests hand-built the payload and agreed with themselves
while a rushed signs cart invoiced $163.75 short (#107).

---

## 2 · Stickers and decals — first-hand

`lib/pricing.ts`, read 2026-09-04:

```ts
MATERIAL_RATE_PER_SQ_IN      = 0.032
STICKER_SETUP_FEE            = 25
STICKER_SETUP_FEE_ADDITIONAL = 12.5
DECAL_SHIPPING_PRICE         = 12
PREMIUM_MATERIAL_MARKUP      = 1.6
PREMIUM_MATERIALS            = ["Chrome", "Holographic"]

getCartSetupFee(n) = 25 + 12.50 × (n − 1)
```

The 22 Aug transcription was correct on every value.

| Rule | Value |
|---|---|
| Material | `width × height (sq in) × $0.032 × quantity`, per design |
| Premium material (Chrome, Holographic) | ×1.6 **on material only** |
| Setup | $25 first design, $12.50 each additional — **derived from cart position** |
| Shipping | $12, or $0 local pickup — once per order, **untaxed** |
| Sales tax | MA 6.25% **on the decals only** — setup is a fee, fees are untaxed (4 Sep) |

Both invariants from the 22 Aug doc are tests now (`tests/pricing-invariants.
test.ts`): setup derived from position — remove the first of three designs and
the survivors pay $37.50, not $25 — and the premium markup staying off the setup
line.

### The canonical reference order — REPRICED 4 Sep

```
D1   3"×3"  gloss white vinyl  ×100
D2   2"×2"  gloss white vinyl  × 50
Delivery: Local Pickup

D1   3 × 3 × 0.032 × 100 = $28.80  material
                         + $25.00  setup (first)
                         = $53.80
D2   2 × 2 × 0.032 ×  50 = $ 6.40  material
                         + $12.50  setup (additional)
                         = $18.90
                    subtotal          $72.70   ← Review screen
                    MA tax 6.25%      $ 2.20   ← on the $35.20 of decals ONLY
                    Pay now           $74.90   ← Printavo Total Due
```

**Was $4.54 tax / $77.24 due** while setup was taxed. Gabe ruled all fees
non-taxable on 4 Sep (#108); the estimate and the `GORILLA-DECAL-SETUP` line's
`taxed:false` moved together. Per-line unit prices in Printavo: `$0.288` and
`$0.128`, dividing exactly.

### Failure signatures for that order — recomputed

| Checkout shows | Diagnosis |
|---|---|
| `$37.40` | setup missing entirely — material plus tax on material (unchanged: $35.20 × 1.0625) |
| `$72.70` | tax never applied at checkout |
| `$87.40` | both designs charged $25 — the ladder isn't laddering (was $90.53) |
| `$55.60` | one design dropped from the cart (was $57.16) |
| **`$77.24`** | **the invoice is still taxing setup** — the flag on the fee line did not take |

Subtract the material lines from the Printavo item total and read what the
remainder says about setup. Unchanged advice; it has found every sticker
defect on this project.

### Review screen vs Pay now

- **Review** = goods + setup + shipping, pre-tax.
- **Pay now / Total Due** = that, plus 6.25% on **decals only**.

A shipped order is still the better test — it checks shipping is untaxed AND,
now, that setup is.

---

## 3 · Banners and signs — first-hand

`lib/signs-pricing-config.ts`, read 2026-09-04. Basis is per unit for yard
signs and per square foot for everything else. Values were raised 10% and
rounded to the nearest $0.50 on 2026-08-02 (config header).

### Yard signs — per unit, by tier

```
18" × 24"   single at qty 1: $31.00
   2+   $25.50 single / $44.00 double
   6+   $15.50 / $22.00
  10+   $13.50 / $20.00
  20+   $12.50 / $19.00
  30+   $11.00 / $18.00

24" × 36"   single at qty 1: $35.50
   2+   $34.50 / $55.00
   6+   $32.00 / $43.00
  10+   $24.50 / $30.00
  20+   $16.50 / $21.00
  30+   $15.00 / $18.50
  40+   $14.00 / $16.50

Step stakes   $2.50 per sign
```

The 22 Aug figures "6 signs $109.50, 10 $151.50, 20 $266.50, 30 $346.50"
were a PR message's transcription; the sheet above is what the code reads.
(6 × $15.50 + $15 setup = $108.00 today, for example.)

### The capping rule — `getYardSignPrice`

Unchanged and now under test. The raw table goes backwards at every boundary
by design; **you are never charged more than you would be for more signs** —
if a bigger tier's minimum is cheaper, the order prices there and the
customer keeps their quantity. `tests/pricing-invariants.test.ts` sweeps 1–60
signs, both sizes, both sides, all pairs, through the engine (not the table).
Keep the rule; adjust rates, never the rule, if a trough under a break ever
prices below target.

**The same rule now applies to apparel printing** — §4.

### Order minimums — Gabe, 2026-09-05

| | |
|---|---|
| Sign orders (yard, rigid, window) | **$60** |
| Poster orders (own card under Paper Printing since 2026-12-08) | **$60** |
| Banner orders | **$45** |

Applied once to the whole quote after designs and setup, before rush and
tax. A quote under the floor is priced at it, with a "Minimum order" line
making up the difference — **taxed as goods**, because it is the price of
the signs, not a separately stated service. Cart-level: two $46 yard-sign
designs are a $92 order and clear it; one is lifted to $60. Chosen as the
answer to D10 (a 1′×2′ banner was $33 all in). `signsPricingConfig.
minimumOrder`; `tests/signs-minimum.test.ts`.

### Everything else

| | |
|---|---|
| Setup | **$15 per design**, flat, no 3% since 2027-01-01 (replaced a $16.50 order fee + $22 custom-size fee, Gabe 2026-08-22). Charged once per design in a cart. |
| Custom size | **no charge** — a custom size costs the same as a standard one on every sign type |
| Banner, single sided, per sqft of ONE banner | 13 oz $9.00 up to 12 sqft · $7.00 over 12 and under 24 · $6.00 from 24 — 18 oz $12.00 · $9.50 · $8.00 on the same breaks (Gabe, 2027-01-01, `singleSidedBySize`). In between, never under the 12 sqft price or over the 24 sqft price. Mesh $9.00 at any size. Hems and standard grommets included |
| Banner, double sided, built on | 13 oz $9.00 · 18 oz $12.50, as before 2027-01-01 (`perSqftByMaterial`) |
| No-hem credit | 18 oz only: −$2.50 per linear ft of perimeter |
| Double-sided | 18 oz: +$8.00/sqft · 13 oz: **sewn** — two panels + $11.00/linear ft · **rigid: the second side at two thirds of the material's rate** (Gabe, 2026-09-05 — PVC ⅛″ $21.67/sqft both sides, Dibond ¼″ $29.17; replaced a flat +$8) · yard signs: own column |
| Banner add-ons | pole pockets $15 flat · wind slits $6 flat · webbing/D-rings/rope $6/linear ft (Gorilla's own rates, excluded from the 2 Aug raise on purpose) |
| Poster | $5.50/sqft — own card under Paper Printing since 2026-12-08, same price, no lamination |
| Rigid, per sqft | PVC ⅛" / Corrugated ¼" $13.00 · Dibond ⅛", PVC ¼", AlumaCorr 0.2", Aluminum 040, Corrugated ½" $15.00 · PVC ½", AlumaCorr 0.4", Aluminum 080, Dibond ¼" $17.50 (Gabe, 2026-09-14: +$4 on every rigid material) |
| Discount codes (stickers) | `NN%` off the ORDER not including shipping — stickers (folded into each design's 4-dp unit price), setup and the $45 minimum top-up all take it, to the cent, before Printavo; or `shipping` = $0 shipping. Shipping tiers on list goods. Live: FAMFRE 40%, DOUBLEDIME 20%, DIME 10%, SOCIALPATH 5% (social media), FIPPY free shipping (Gabe, 2026-09-15). More via `DISCOUNT_CODES` env (`CODE=15%,CODE2=shipping`). |
| Rigid finishing | "Drilled Holes" / "No Holes" — **no charge either way** |

### D7 — the website's adders, reconciled and (partly) built

The 22 Aug doc listed what `gorillasalem.com` publishes and said "worth
reconciling." Gabe's ruling, 5 Sep: **"if the user selects that service,
that cost should be added, and non-taxable"** — per sign; velcro by
placement (top, middle, bottom, sides, all). And on the three that collide
with earlier rulings: **"the app's, right now."**

| Website says | App, since 5 Sep | |
|---|---|---|
| Setup fee $15.00 | $15 per design | ✓ |
| Rounded corners $5.00 | **$5 per sign**, yard and rigid, opt-in | built — untaxed fee line |
| Holes $5.00 | **$5 per sign**, yard and rigid, opt-in | built — was a free "Drilled Holes" finishing on rigid; now a service, unticked by default |
| Velcro $1.50/ft | **$1.50 per linear ft** of the edges chosen, banners | built — top/middle/bottom = width; sides = 2 × height; all = 3 × width + 2 × height |
| Custom size $20.00 | $0 | app stands (Gabe removed it 22 Aug) |
| Double sided $7.00 | banners +$8.00/sqft; rigid second side at ⅔ of the first; yard-sign column | app stands (Gabe, 5 Sep: "app is the right prices") |
| Step stake $2.00 | $2.50 | app stands (the 2 Aug raise) |

`signsPricingConfig.signAddOns` / `.velcro`; `tests/signs-services.test.ts`
pins the figures, the untaxed treatment on both Printavo paths, and the
server repricing the same selections. The website still needs its three
stale figures corrected (task #42), alongside the price boards (#16).

### D10 — one thing the invariant sweep noticed

An unhemmed 18 oz banner prices **below** a hemmed 13 oz at small sizes:
24"×36" is $65 vs $69. The $2.50/ft credit outruns the $3.50/sqft premium
when perimeter is large relative to area; by 36"×72" it has crossed back
($195 vs $177). Not a monotonicity defect — different products — but the
heavier, dearer stock should probably not be the cheap option at any size.
Gabe's call whether the credit needs a floor.

Since the banner prices went by size (2027-01-01) it reaches further: the credit
did not move and the 18 oz rates came down, so an unhemmed 18 oz prices below a
hemmed 13 oz at 3' × 6' ($144.69 vs $144.78 by card), 4' × 4' and 3' × 8' too.

---

## 4 · Apparel — one system, the Printavo matrix

### 4a · The price — the shop's screen-print matrix, in the app

Gabe, 6 Sep: **"I need to use the latest matrix we created for Printavo as
the source of our app pricing."** Confirmed markup included. So the 22 Aug
corrected Printavo matrix IS `lib/apparel-pricing-config.ts` now, cell for
cell, and the two-day-old formula table (§4c) is retired. Live since #118.

**The 2027 matrix — print per piece, one location, before the 3%** (2026-12-29;
the shop's contract sheet + 10%, x 1.5, the file made for Printavo; 1 to 11
pieces keep the 22 Aug row because the new file starts at 12):

| Qty | 1c | 2c | 3c | 4c | 5c | 6c | 7c | Blank |
|---|---|---|---|---|---|---|---|---|
| 1 | 21.00 | 41.00 | 61.00 | 71.00 | 80.00 | 91.00 | 101.00 | 150 |
| 12 | 9.90 | 10.73 | 11.55 | 12.38 | 13.20 | 14.03 | 14.85 | 150 |
| 24 | 7.85 | 8.58 | 9.24 | 9.90 | 10.56 | 11.22 | 11.88 | 150 |
| 48 | 6.77 | 7.10 | 7.43 | 7.92 | 8.25 | 8.67 | 8.91 | 150 |
| 72 | 6.44 | 6.77 | 7.10 | 7.35 | 7.59 | 7.85 | 8.10 | 150 |
| 144 | 3.96 | 4.29 | 4.62 | 4.95 | 5.28 | 5.61 | 5.94 | 140 |
| 360 | 3.30 | 3.63 | 3.96 | 4.29 | 4.62 | 4.95 | 5.28 | 140 |
| 840 | 2.81 | 2.97 | 3.14 | 3.30 | 3.47 | 3.63 | 3.80 | 140 |
| 2496 | 2.48 | 2.57 | 2.64 | 2.73 | 2.81 | 2.90 | 2.97 | 130 |
| 5001 | 1.65 | 1.74 | 1.82 | 1.91 | 1.98 | 2.07 | 2.15 | 130 |

Ten cells have no contract price and are estimates (12 at 4-7c, 24 at 5-7c,
48 at 6-7c, 72 at 7c). No 288 row: 288 to 359 price at the 144 row, or at the
360 row's minimum once that is less (300 pieces for one colour).

The 22 Aug matrix it replaced is `tests/fixtures/printavo-screen-print-matrix-2026-09-06.csv`.

**Tees have a list of their own** (2027-01-02, draft). T-shirts, long sleeve
tees and tanks, youth and toddler included. Print per piece, before the 3%:

| Front | 1c | 2c | 3c | 4c | 5c | 6c | 7c |
|---|---|---|---|---|---|---|---|
| 12 | 9.95 | 10.53 | 11.12 | 11.70 | 12.28 | 12.86 | 13.45 |
| 24 | 5.58 | 6.16 | 6.75 | 7.33 | 7.91 | 8.49 | 9.08 |
| 48 | 4.66 | 5.24 | 5.83 | 6.41 | 6.99 | 7.57 | 8.16 |
| 72 | 4.37 | 4.85 | 5.34 | 5.83 | 6.31 | 6.80 | 7.28 |
| 144 | 3.64 | 4.03 | 4.42 | 4.81 | 5.19 | 5.58 | 5.97 |
| 360 | 2.91 | 3.30 | 3.69 | 4.08 | 4.47 | 4.85 | 5.24 |
| 840 | 2.18 | 2.57 | 2.96 | 3.35 | 3.74 | 4.13 | 4.51 |

| Back, beside a front print | 1c | 2c | 3c | 4c | 5c | 6c | 7c |
|---|---|---|---|---|---|---|---|
| 12 | 4.37 | 4.95 | 5.53 | 6.12 | 6.70 | 7.28 | 7.86 |
| 24 | 3.16 | 3.74 | 4.32 | 4.90 | 5.49 | 6.07 | 6.65 |
| 48 | 2.67 | 3.25 | 3.83 | 4.42 | 5.00 | 5.58 | 6.16 |
| 72 | 2.18 | 2.67 | 3.16 | 3.64 | 4.13 | 4.61 | 5.10 |
| 144 | 2.18 | 2.57 | 2.96 | 3.35 | 3.74 | 4.13 | 4.51 |
| 360 | 1.70 | 2.09 | 2.48 | 2.86 | 3.25 | 3.64 | 4.03 |
| 840 | 1.21 | 1.60 | 1.99 | 2.38 | 2.77 | 3.16 | 3.54 |

- Each side pays its own table at its own colour count. A back with nothing on
  the front pays the front table. A sleeve pays the front table plus its $1.00.
  A second print on the same side (a collar print beside a full back) stays on
  the matrix.
- A tee's blank is the smallest run's price at every count.
- **Hoodies, zips and crewnecks use the same two tables** (Gabe, 2027-01-02:
  "Use them"). Their blank keeps its own price and its drops at 144 and 2,496.
  Polos, transfers, embroidery and the 50 Hoodie Special do not use them.
  `tests/sweatshirt-prices.test.ts` holds 34 worked orders.
- Under 12 the list has no row of its own: a tee pays the lower of the matrix
  and a later row at its minimum.
- By bank, cash or check a tee lands on these prices exactly: the 3% comes off
  price by price (`bankPart`, `lib/bank-saving.ts`).
- Mixed orders: one tier from the combined count. Tees and hoodies print at one
  price, and a polo beside them prints at the matrix.
- **From 2,000 pieces an order with tees in it shows no total** and the shop
  prices it (Gabe, 2027-01-02: "Yes to both"; `lib/price-by-hand.ts`). Every
  piece on the order counts, DTF tees too. Hoodies alone keep their price.

`tests/tee-print-prices.test.ts` holds every cell and 27 worked orders.

**The rules beside it** (`lib/apparel-pricing.ts`), each a decision the
matrix's own basis implies rather than a number invented here:

| | |
|---|---|
| Tier lookup | step-down: 200 pieces price at the 144 row |
| Never pay more | kept from 4 Sep: a bigger row's minimum never costs more than your count at your row; the blank markup follows the charged row |
| Locations | each placement is its own pass through the matrix at the design's colour count — "cost is based on colour per print placement" |
| Sleeves | left, right or both, each its own print location with its own screens: the same print on the front plus **$1.00 a shirt**, before the 3% ($1.03 by card), on the shirts ordered, at every count (`sleeveExtraPerPiece`, Gabe, 2027-01-01: "$1 more a shirt"). Both sleeves pay it twice ("Add both sleeves"). Screen printing only: DTF, embroidery and the flat-price deals do not change |
| Underbase | a white underbase on a dark garment is **one more colour**, nothing else. On a dark tee with 1 ink colour it can be turned off, print by print: that print is then 1 colour (Gabe, 2027-01-02, `lib/white-base.ts`) |
| Screens | $25 per colour per location, on top (the published adder), flat: no 3% on any fee (Gabe, 2027-01-01) |
| Oversize screens | $50 per colour **in place of** the $25, on the Oversize Front and Oversize Back placements (`setupFeePerOversizeColor`, `oversizeLocations`). A back is oversize over 12" wide, like the front, on every adult shirt, hoodies, zips and polos included; a regular back stays at $25. Not on DTF, the tee deals or the hoodie special |
| Ink changes | $30 for each ink colour swapped part way through a run, chosen by the customer or staff, none by default (`inkChangeFee`, `lib/ink-changes.ts`). Screen printing only |
| Rush | 25% on a date under 10 business days out (`rushRules.feeUnderBusinessDays`, 2027-01-01; it ran to the 14-day standard before). Earliest is still 5. A flat fee: 25% of the price **before** the 3%, the same by card, bank, cash or check |
| The blank | The shop's cost (SanMar's regular price, S&S's where SanMar has none: the private `GARMENT_COSTS` setting, 2026-12-29) × the row's column, as Printavo reads it: **150 is cost × 1.5**, 140 × 1.4, 130 × 1.3 (Gabe, 2026-12-29: "Match Printavo, x 1.5"; it was × 2.5 / 2.4 / 2.3 from 6 Sep). The catalogue serves every size at each (`priceByRow`, keyed by the run size it starts at), computed server-side (`lib/garment-markup.ts`), so the browser gets finished prices. `SS_MARKUP_RATE` is no longer read. |
| Above 250 | the matrix keeps stepping down to 5001; the app follows it |

**What moved, 6 Sep** — every apparel figure. The reference order and the
browser-verified anchors:

| job | formula table (4–6 Sep) | matrix (now) |
|---|---|---|
| 24 Starter Tees, White, front 1c, M-24 — **runbook Order 0** | $252.76 | **$282.52** — 24 × $6.23 + $108.00 + $25.00 |
| same, front + back | $337.76 | $415.52 |
| Stacey: 20 black, 3c front | $341.20 | $434.80 |
| Kurt: 1 white, front + back, 1c | $64.60 | $99.30 |
| the blank: Gildan 2000 White M | $3.49 | $6.23 (150%) · $5.98 (140%) · $5.73 (130%) |

**What moved, 29 Dec** — the blank (cost × 1.5, was × 2.5) and the printing
(the 2027 matrix) together, retail (3%) included. Screens and the
never-pay-more rule did not move:

| job | before | after |
|---|---|---|
| 12 white Basic Tees, front 1c | $190.51 | $202.75 |
| 12 black Basic Tees, front 1c + underbase | $312.98 | $244.70 |
| 24 white Basic Tees, front 1c | $318.31 | $329.11 |
| 24 black Basic Tees, front 1c + underbase | $417.50 | $384.86 |
| 48 black Basic Tees, front 1c + underbase | $701.90 | $644.78 |
| 48 black Basic Tees, front + back 1c + underbase | $1,000.60 | $1,047.16 |
| 48 white Basic Tees, front + back 1c | $809.42 | $939.02 |
| 144 black Basic Tees, front 1c + underbase | $1,803.98 | $1,364.78 |
| 50 black Cutter & Buck hoodies, front 1c + underbase | $1,545.00 | $1,158.50 |

**What went UP:** one-colour work, most of all on two sides. The new sheet
charges far more for a first colour and less for each one after it. The worst
common case is 72 white tees with one colour front and back, +24%.

The 50 Hoodie Special moved with it, to $21 and $28 (§ lib/hoodie-special.ts;
front and back is $23 in the 2027-01-02 draft),
and the tee deals' struck-through regular prices were reworked
(lib/tee-deal.ts). The gross margin on a blank goes from 60% to 33%.

Every one is pinned in `tests/apparel-price-sheet.test.ts` (318 literals,
regenerated) and re-verified on screen the same day.

### 4b · Printavo — nothing to enter

The matrix in Printavo is the source now, so the "five-row matrix to type
in" from the morning of 6 Sep is **superseded** — do not enter it. A hand
quote from Printavo and the website agree by construction, provided the
hand quote follows the same rules: never-pay-more at the row minimums,
each placement its own matrix pass, the underbase counted as a colour,
$25 a screen.

### 4c · Retired — the formula table, for the record

The app's price from 21 Aug to 6 Sep (confirmed "the default for now" on
the 4th, replaced two days later):

```
Print per piece by run:  1+ $8.00 · 24+ $6.00 · 50+ $4.75 · 100+ $4.00 · 250+ $3.25
+$2.50 each extra location · +$0.65 each extra colour · +$0.75 underbase
$25 per screen · blank at S&S × 1.4
```

Do not quote from it. Kept so a quote from that fortnight can be explained.

---

## 5 · DTF — by print size, in the app

Gabe, 18 Dec: price DTF by square inches and run size. 29 Dec: "I need to add
a DTF section to our quoting app" and "Use new pricing", repriced the same
afternoon. `lib/dtf-pricing-config.ts` holds the finished prices; how they are
worked out is in the shop's own pricing workbook, not here, because this
repository and the page can be read by anyone. The quantity-only Printavo
matrix of 22 Aug (D4) is not used here.

**One print, per piece, before the 3% retail:**

| Qty | to 16 sq in | 17-36 | 37-64 | 65-100 | 101-154 | 155-204 | 205-260 | 261-330 |
|---|---|---|---|---|---|---|---|---|
| 1 | 15.00 | 16.75 | 19.50 | 23.00 | 28.00 | 32.50 | 38.00 | 44.25 |
| 2 | 8.75 | 10.50 | 13.25 | 16.75 | 21.75 | 26.25 | 31.75 | 38.00 |
| 6 | 4.50 | 6.50 | 9.00 | 12.50 | 17.50 | 22.00 | 27.50 | 34.00 |
| 12 | 3.50 | 5.50 | 8.00 | 11.50 | 16.50 | 21.00 | 26.50 | 32.75 |
| 24 | 3.00 | 4.50 | 7.00 | 10.25 | 14.75 | 19.00 | 24.00 | 29.75 |
| 48 | 3.00 | 4.25 | 6.25 | 9.50 | 13.75 | 17.75 | 22.50 | 28.00 |
| 96 | 3.00 | 4.00 | 6.00 | 9.00 | 13.25 | 17.00 | 21.50 | 26.75 |
| 192 | 3.00 | 3.75 | 6.00 | 9.00 | 13.00 | 16.75 | 21.50 | 26.75 |
| 350 | 3.00 | 3.75 | 6.00 | 9.00 | 13.00 | 16.75 | 21.50 | 26.75 |

| Rule | |
|---|---|
| Prints | each placement is its own size and its own cell; a left chest plus a full back is two cells added |
| Tier lookup, never pay more | as screen printing (§4a) |
| Setup | $20 per image, flat, no 3% since 2027-01-01, none on a repeat (Gabe, 2026-12-29: "let's just do $20 per image", replacing $45 per quote). One image per placement unless the customer says the same art goes in more than one. `setupFeePerImage` |
| The blank | the smallest run's price at every quantity (Gabe, 2026-12-29). `garmentRow` |
| Colours, underbase, garment colour | change nothing |
| Minimum | none stated; the table prices from one piece, and the ink-colour minimums do not apply |
| Bigger than 330 sq in | special order |

`tests/dtf-pricing.test.tsx` pins every cell and the Printavo rows.

## 6 · Embroidery — hats and beanies

`lib/embroidery-pricing-config.ts`. **A test draft, not live.** Gabe,
2027-01-02: "Write them out", and "Use $20 a piece" for 6 to 11. One design in
one place, up to 5,000 stitches, on the four items on the short lists (dad hat,
pigment-dyed dad hat, snapback, cuffed beanie):

| Pieces | Before the 3% | By card | Hat |
|---|---|---|---|
| 6 to 11 | $20.00 | $20.60 | row 1 |
| 12 to 23 | $11.50 | $11.85 | row 1 |
| 24 to 47 | $9.25 | $9.53 | row 1 |
| 48 to 143 | $7.25 | $7.47 | row 1 |
| 144 and up | $6.50 | $6.70 | row 144 |

Plus $35.00 once for a new design, nothing on one the shop has on file, never
with the 3%. Never pay more, hats included: 8 to 11 never cost more than 12.
Bank, cash or check gives the 3% back price by price, as on tees (§4a).

**Over 5,000 stitches shows no total** and the shop replies with the price.
Gabe, 2027-01-02: "Yes to both" (`lib/price-by-hand.ts`). A second place, a side, a back or a patch,
and embroidery on any other garment, are still estimates by hand.

`tests/embroidery-prices.test.ts` pins 37 whole orders. This table replaces the
stitch-count matrix of 22 Aug, which Printavo still has: D5 and D6 are its.

---

## 7 · Tax — settled, first-hand

`lib/tax.ts`:

| | | |
|---|---|---|
| Stickers / decals | 6.25% | ordinary tangible goods |
| Signs and banners | 6.25% | ordinary tangible goods — the 22 Aug "confirm" is confirmed |
| Apparel | **exempt** | MA clothing exemption (all garments far under the $175 threshold) |
| **Every fee line** | **exempt** | labour and services stated separately — setup, screens, finishing add-ons, rush, shipping. **Gabe, 2026-09-04.** |

Printavo computes the tax from the rate and a per-line `taxed` flag; the app
never computes a figure that could drift from the invoice. The flag is
**required** on every fee line (`lib/printavo.ts`) so a new charge cannot be
added without someone deciding. Not everything Printavo files as a fee line
is a fee: on a one-design signs quote the list is "every row after the
product", which sweeps up step stakes and sewn construction — those are goods
and stay taxed. `SIGNS_FEE_KINDS` in `lib/signs-pricing.ts` is the one
definition, read by the estimate and the invoice alike.

**For the accountant, written down not decided:** MA distinguishes services
from *fabrication* — labour that becomes part of the article. Screens and
rush are plainly service; a pole pocket sewn into a banner is arguable.
Everything is untaxed today per instruction; `lib/tax.ts` names the one place
to change it.

---

## 8 · Product markup

The Printavo matrices carry `Product Markup %` on the blank (150 / 140 / 130).
Printavo multiplies the cost by that column, so 150 is cost × 1.5: a 33.3%
margin on the blank; 140 is 28.6%, 130 is 23.1%. This section read it as
150% on top of cost (60.0% margin, a stated 60% floor) until 2026-12-29,
when Gabe chose to match Printavo.

The app charges the same (§4a). `SS_MARKUP_RATE` is no longer read.

---

## 9 · Defect register

| # | Where | Severity | Status |
|---|---|---|---|
| D1 | Printavo screen print, qty 360 | Critical — was live | Corrected 2026-08-22 |
| D2 | Printavo screen print, qty 840 (3c+) | Critical — was live | Corrected 2026-08-22 |
| D3 | Printavo screen print, 12→24 | Minor | Corrected 2026-08-22 |
| D4 | DTF size blindness | Structural | **Closed 2026-12-29**: priced by print size (§5) |
| D5 | Embroidery stitch-tier gaps | Coverage | **Open** in Printavo; the app no longer reads it (§6) |
| D6 | Embroidery qty 6 backwards cell | Minor | **Open** in Printavo; the app no longer reads it (§6) |
| D7 | Signs priced from two sources | Drift | **Built 2026-09-05** — corners, holes, velcro are selectable untaxed services; custom size / double-sided / stakes stay as the app has them ("the app's, right now"). Website still to update on those three. |
| D8 | App apparel print tiers: step-down cliff at 24/50/100/250 | Critical — dormant flow | **Corrected 2026-09-04** (never-pay-more) |
| D9 | App print table ≠ Printavo matrix; app garment markup 40% vs matrix 130–150% | Was blocking the flip | **Decided 2026-09-06: app pricing is the default for now.** The matrix is the stale side. |
| D10 | 18 oz no-hem banner below hemmed 13 oz at small sizes | Observation | **Answered 2026-09-05 with order minimums** ($60 signs / $45 banners). The 2′×3′ inversion ($50 vs $54) still exists above the floor; Gabe chose the minimum over a credit clamp. |
| D11 | Signs rush dropped from the Printavo payload (cart) / mis-SKU'd and taxed (one design) | Critical — was live 1 day | Corrected 2026-09-04 (#107) |
| D12 | Apparel cart: one blended garment row, $0.41 short on a mixed cart | Latent — unreachable until the cart UI | Corrected 2026-09-04 (#109) |
| D13 | Fees taxed on estimate and invoice | Ruling | Repriced 2026-09-04 (#108) — reference order $77.24 → $74.90 |

---

## 10 · Invariants — now tests, not habits

`tests/pricing-invariants.test.ts` runs on every change, against the real
engines:

1. **Totals, not rates** — the total never falls as quantity rises, checked
   across **all pairs** of quantities: apparel print (every colour count ×
   locations × underbase, every tier boundary from both sides), yard signs
   1–60 through the never-pay-more rule, stickers at four sizes × four
   materials. Equal is allowed just under a break; lower is the defect.
2. **Ladder direction** — more colours, a second location, double-sided, a
   bigger size, premium material: never cheaper.
3. **Tier coverage** — quantity 1 prices on every ladder; yard-sign tiers
   start at 2 with a single-unit price beneath.
4. **Setup derived, never stored** — remove the first of three sticker
   designs; the survivors pay $37.50.

Plus the sheets and sweeps: `tests/price-sheet.test.ts` (stickers, 199
literal totals), `tests/signs-price-sheet.test.ts` (120), `tests/apparel-
price-sheet.test.ts` (318), `tests/quote-invoice-sweep.test.ts` (invoice ==
quote, 29 real compositions), `tests/fee-tax.test.ts` (both ends tax the
same base). **Convert markup before judging margin** (§8) remains a habit —
nothing in the repo displays margin.

Fail the build on a monotonicity violation; do not warn. (It does.)

---

## 11 · Verification — what "tested" means here

Unchanged in substance: **the check is running an order, not reading a
diff.** The full procedure is the `gorilla-release-check` skill and the
Morning Runbook. The canonical figures it reconciles against are §2's —
**$74.90, not $77.24** — and the runbook was updated the day the ruling
landed.

Test quotes: never pay one, always void it. Environment variables bake at
build time; redeploy, never "promote".

---

# What would move apparel from estimate to app-quoted

Proposal, not current state. Nothing here is committed to.

- **S1 — the matrices as data.** The app already has its own model (step-down
  tiers + never-pay-more + per-piece adders). Importing Printavo's matrix
  shape is a *replacement*, not an addition — gated on D9.
- **S2 — DTF size tiers.** Unchanged; four tiers matching the vendor's nesting
  (to 4×4, 5×5, 8×10, 11×14). Done differently: eight square-inch bands (§5).
- **S3 — invariant checks in CI.** Done (§10).
- **S4 — does the matrix include the blank?** Answered: no, on both sides
  now — §4b's matrix is print only, with screens and the blank as their own
  lines, exactly as the app composes it.
- **S5 — what must not happen.** Holds and is pinned: no apparel payment link
  (`isStickerOrder(priced apparel) === false`, by name); cost data server-side
  (the S&S markup is applied in the catalog route; the browser sees marked-up
  prices only); no margin gate.

## Open questions, in order of what they block

1. ~~D9~~ — decided: the app's table, for now. What remains is the flip
   itself (readiness report) and one apparel test order reconciled after it.
2. S4 for Printavo — does the matrix price include the blank? (Only matters
   if the matrix ever becomes the app's source.)
3. D7 — update the website's three stale adders (and the price boards, #16).
4. D5 / D6 — embroidery gaps and the qty-6 cell.
5. The flat 288→840 ladder — keep, or redesign the colour adder?

*Sticker, sign and app-apparel figures read from the repo 2026-09-04. Printavo
matrices and the website's adder list carried from the 22 Aug document and not
re-read; treat those as of that date.*
