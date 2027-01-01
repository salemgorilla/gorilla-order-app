# The Gorilla look, as built

The look of the order app, the kiosk, Pro Desk, order tracking and the two
start pages (`public/go`, `public/get-a-quote`). It follows Gorilla
Printing's brand sheet v1 (January 1, 2027), which covers every Gorilla app
and site. It replaced the "Order Desk" look (cream ground, hairline tickets,
two greens, typewriter labels) on January 1, 2027.

**Three rules come first:**

1. **Yellow only sits on black.**
2. **Round means press it. Square means read it.**
3. **One loud colour field per screen.** The rest is white, black and ash.

---

## 1. Where it lives

`app/globals.css` is the single source of truth: inks, type, buttons, chips,
panels, focus ring. **Change an ink there and it changes everywhere.** Do not
put raw hex in a component. The two start pages are plain HTML with their own
copy of the same inks; `tests/brand-look.test.ts` holds them to the list.

### Inks

| Token | Value | Use |
|---|---|---|
| `--ink-black` | `#080306` | Text, lines, header, footer, the main button |
| `--fur-purple` | `#c027dd` | Links on white, and the Selected tag (white words). Not for words on ash or a tinted ground: it drops under 4.5:1 |
| `--face-pink` | `#f759a7` | The loud field. Black words on it, never white |
| `--eye-yellow` | `#f4ee04` | Words on black. Nowhere else |
| `--paper` | `#ffffff` | Panels and fields |
| `--ash` | `#eceaee` | Quiet panels |
| `--hair` | `#cfcad3` | 1px between rows inside a panel. Never a panel's edge |
| `--ink-muted` | `#5a535e` | Second-level text |
| `--go-green` | `#2e7d32` | Paid and done marks only, always with a word |
| `--rush-red` | `#b23a2e` | Rush, late, error, delete. Never decorative |
| `--shirt-blank` | `#ffffff` | The page ground. A season may tint it |
| `--loud`, `--loud-ink` | pink, black | The one loud field. A season may change it |

`--gorilla-green`, `--rule`, `--surface-*` and friends are still defined, as
aliases to brand inks, only so branches written before this look do not lose
their colours. Nothing in the app uses them. Delete them once PRs 248 and 255
are in.

### The loud field

`.loud-field` runs the full width of the window. It is the top of the front
page, the running price on every later step, and the top of order tracking.
One per screen.

### Type

Sansita 800 and 900 for headings, Archivo for everything else, both through
`next/font`. No typewriter face: `.spec` now only lines up figures.

The scale is in `@theme` in `globals.css` and is the only scale. Do not reach
for `text-sm` or `text-lg`. Nothing a customer reads is under 14px.

Sentence case everywhere, headings included. No capitals with wide spacing,
no small label stacked above a headline, and no facts strung together with
dots: one fact to a line. Prices always show two decimals.

### The logo

`components/BrandLockup.tsx`: the gorilla's face (`public/brand`), then
**Gorilla Printing** in white, then the tool's name in yellow, on black. The
face is never under 40px, because under that the lettering in its mouth stops
reading, which is why the name sits beside it in type. Every tool uses the
same lockup with its own last word (Order, Pro Desk, Check in). The full-size
face stands alone at 96px and up. There is no initials logo.

The names GorillaLabs and Gorilla Salem are not used on screen. The web
addresses, the email addresses and the Instagram handle keep their spelling.

### Shape

Panels, fields and photos are square with a 2px black line. Buttons and chips
are fully round. No soft shadows, no gradients, no tints.

### Seasons

`lib/theme-calendar.ts` is the calendar and the only file to edit. A theme may
set **two colours**, `loud` and `shirt-blank`, plus the stripe along the
header, the drawings and the holiday cursor. Logo, fonts, black buttons, text
and status colours stay put all year (`tests/season.test.ts`). Words on a
season's loud field are white, so `loud` has to clear 4.5:1 with white. On a
tinted ground a link's words go black and its underline stays purple.

An inline script in `<head>` sets `html[data-theme]` before first paint, on
the shop's clock, because the page is static. Preview with `?theme=<id>`, or
`?theme=default` for the everyday look.

Holiday cursors are desktop only and must never get in the way of ordering
(Gabe, 2026-11-23).

**New Year's Eve** (Gabe, 2026-12-28) runs 26 Dec to 1 Jan, with a countdown
to midnight in Salem (`components/NewYearBall.tsx`). **Snow Day in Salem**
(same day) runs 2 Jan to 6 Feb, with the days until Spring under a snowman
(`components/SpringSnowman.tsx`).

## 2. Affordances

| What | Treatment |
|---|---|
| Main button `.btn .btn-main` | Black, yellow words. Hover: purple, white words. One per screen |
| Second button `.btn` | White, black words, 2px black line. Hover: black |
| Delete `.btn .btn-del` | Red words and line. Hover: red |
| Chip (`components/ui/Chip.tsx`) | Round. Selected: black with yellow words |
| Picker card `.pick` | Square. Selected: 4px black line **and** a purple "Selected" tag |
| Focus | 3px ring, 3px away: black on light, yellow on black. **Never removed** |
| Disabled | Ash with gray words, `not-allowed` |
| Loading | The button says what is happening. No spinner |
| Tap target | 48px or more |

Colour is never the only signal.

---

## 3. What is deliberately NOT tokenised

This is the important part. Three categories of colour in this app are
**material or print values, not interface tokens**, and sweeping them into
the palette would be a bug:

**`components/preview/ApparelPreview.tsx`** — the `garmentColors` map is the
colour of physical blanks. Design *onto* the blank; it is not a UI surface.
It now feeds only a swatch in the spec row, and the catalog's real `colorHex`
wins over it when the catalog has loaded. (The drawn garment that used to
carry these colours is gone — see §6.)

**`components/preview/StickerShape.tsx`** — the white vinyl border, the
transparency checkerboard, the die-cut contour, and the `rounded-full` /
`rounded-[36%]` shapes are the *product*. The holographic
(pink→yellow→blue) and chrome (zinc) gradients stay gradients because that
stock is genuinely iridescent.

**The cut line** — `--cut-line` is `#ff00ff` and must stay RGB 255,0,255.
`isMagentaPixel()` in `lib/artwork.ts` requires `blue > 190` to auto-detect
it, and the on-screen copy tells customers to use exactly that value.

> This was a live bug: the legend swatch rendered `#e6007e` (blue = 126), so
> a customer who colour-picked the swatch we showed them produced a cut line
> the detector could not see, and landed in the "we couldn't spot a magenta
> line" branch with no explanation. If you change this value, change all
> three: the token, the copy, and the detector threshold.

**The paper proof's two guide inks** — `--proof-bleed` (`#c62828`, the bleed
edge, dashed) and `--proof-safe` (`#1565c0`, the safe area, dotted), drawn by
`features/paper/PaperProofCard.tsx` over a customer's art. They are tokens, so
no component carries a raw hex, but they are functional like the cut line, not
palette: a season never recolours them (`tests/season.test.ts`), because the
customer is told which line is which, and `tests/token-contrast.test.ts` holds
them to 3:1 on `--paper` and `--shirt-blank`. The proof's own cut line is
`--ink-black`, solid. `--cut-line` magenta is the sticker die-cut colour and
never appears on paper. Colour is never the only signal there: each line has
its own dash, each is drawn twice (a paper halo, then the ink) so it reads on
dark art, and the legend repeats the dash.

**`lib/email.ts`** keeps literal hexes on purpose — email clients do not
support CSS custom properties. They derive from named constants at the top of
the file; keep them in sync with `globals.css` by hand.

---

## 4. Steps

The order form is five steps, not one scroll: **Product · Details · Artwork ·
Contact · Review**. `lib/steps.ts` is the only description of them.

The rule that keeps the step bar honest is `FIELD_STEP` — a **full**
`Record<FieldKey, StepId>`, not a `Partial`. `FieldKey` is the one union of
everything any flow can mark invalid, so adding a field in `lib/validation.ts`
without deciding which step owns it is a build error rather than a field that
submit can mark red but never navigate to.

Two things follow from that and must not be broken:

- **Submit navigates before it marks.** Submit lives on the last step, so the
  missing box is almost never on screen, and only the current step is mounted.
  `getFirstStepWithError()` picks the step in ORDER_STEPS order, `page.tsx`
  switches to it, *then* sets `showFieldErrors` — otherwise there is no
  `[data-invalid]` in the document for the scroll effect to find and pressing
  submit appears to do nothing.
- **Two scroll effects, two tokens.** `stepScrollToken` (top of a new step) and
  `scrollToInvalidToken` (onto the offending field) must never fire in the same
  commit. Customer-driven navigation bumps the first; a failed submit bumps
  only the second.

Steps do not gate. Every step is reachable at any time and "Continue" never
validates — same reasoning as the submit button being pressable rather than
disabled. Submit is the single gate, where it can name everything missing at
once instead of stopping the customer five times on the way down.

Completion is read from **live** errors, not marked ones: marks wait for a
submit attempt, but a step must stop claiming "done" the moment a box is
emptied. Steps owning no fields are handled explicitly — Product completes on
visit, Review is `terminal` and never completes, because "done" there would
claim the order was placed.

---

## 5. Accessibility floor (customer-facing forms)

This app is a form filled in by walk-in customers, often on a phone. The
following override the taste rules and are not negotiable:

- **Sentence case** everywhere.
- Every input has a real `<label>` with `htmlFor`. **A placeholder is not a
  label** — it disappears on typing and is not reliably announced.
- Correct `type` and `inputMode` so phones raise the right keyboard, plus
  `autocomplete` so autofill works.
- Required state is carried by the word "(required)", not by colour alone.
- 48px minimum touch targets. Checkboxes are small, so they are wrapped in a
  label that supplies the hit area.
- Focus indication is never removed.

---

## 6. Still open

- No KPI strip or status flow chips from the reference build. The step bar
  landed — see §4.
- A composite apparel proof — artwork placed on the garment photograph — is
  deliberately not built. The old one pinned artwork at constants tuned to a
  CSS drawing, so on an `object-contain` photo it landed nowhere in
  particular while calling itself a proof. Placement has to be derived from
  the photograph; until it is, garment and artwork are shown side by side and
  the caption promises nothing about position.

---

## 7. Decided against

### A `GP-[SCR|EMB|DTF|TBD]-[YY]-[RUN]` ticket grammar

§6 carried this as an open item. It should not be built, and the reason is
worth keeping so it does not get built later.

**The app already has a ticket grammar, and it is a real one.** Three layers,
each pointing at something that exists:

| Layer | Where it is made | Where the customer meets it |
|---|---|---|
| `GS-YYYYMMDD-XXXXX` | `generateQuoteNumber()`, quote route | Confirmation screen, both emails, and `/track` — the tracker keys on it |
| `DESIGN 01 / 02` | `DesignCard`, from cart position | The builder, whenever there is more than one design |
| `GORILLA-DECAL-1` · `-SETUP` · `GORILLA-APPAREL-{style}` · `GORILLA-SIGN-…` · `GORILLA-SHIPPING` | `lib/printavo.ts` | Every line of the Printavo invoice |

The middle and bottom rows are the same number: `GORILLA-DECAL-2` is
`DESIGN 02`, and both are the cart position that also names the
`design-2-*.png` attachment.

A fourth scheme would be a second name for a job that already has one, and
`[RUN]` is a run number nothing in this codebase generates or stores, on a
flow (stickers) that has no print method to put in `[SCR|EMB|DTF]`. The house
rule on spec furniture is that it has to point at a real value — a real SKU,
timestamp or count — and that invented furniture is costume. This would be
costume.

The SKU vocabulary above is also not decorative: it was rebuilt once because
sign setup fees derived their item number from the label text, so the same
charge filed under `GORILLA-FEE-SETUP-2-DESIGNS-15`,
`GORILLA-FEE-SETUP-FEE-PER-DESIGN` and others, and "how much setup did we bill
this quarter" had no answer. Adding a parallel numbering system is the same
mistake with better typography.

**What is genuinely missing** is nothing in the naming — it is that a job has
no identity at all until it is submitted, because `GS-` is minted server-side
in the quote route. Moving that earlier would put a number on screen from step
one, but it would also make the browser the source of a value Printavo keys
on, burn numbers on abandoned quotes, and touch the checkout path — which
means a Printavo reconciliation. Not worth it for furniture.

---

## 8. The shop's own data on screen — 2026-09-07

> The data below is still on screen. The way it was dressed (mono lines,
> dotted rows, eyebrows, "Republic") went with the brand sheet on 2027-01-01.

Gabe's tDR aesthetic guide (the "Republic desk" agent definition) was
applied to the app. Its rule for a real business is that the agent governs
craft and world-building around a fixed identity, never replacement, and
its rule for a print shop is the WipEout one: **the mark encodes a datum**,
and the institution's own data is the design. So the pass added no logo,
no new ink, no new type and no new ticket grammar — §7 still stands. It
put the real data on screen:

| Datum | Where it lives | Where the customer meets it |
|---|---|---|
| `GORILLA-*` item numbers | `lib/sku.ts` — the one spelling; `lib/printavo.ts` builds every invoice row from it | "Invoice line" on every design in the review card; a mono line under each design on the confirmation ticket; the family (`GORILLA-DECAL` / `-SIGN` / `-APPAREL`) as the review card's chip |
| The address, the industry code, the year | `lib/shop.ts` | Footer (address, phone, "since 2003", NAICS 323111), pickup notice |
| Minimums and the tax rate | `lib/signs-pricing-config.ts`, `lib/tax.ts` | The three terms under the price anchor and the footer's one line of terms — read live, so they cannot lag the config |
| The reference sticker's SKU and material | `lib/reference-quote.ts` + `SKU.DECAL` | The mono line inside the price anchor |

`tests/sku-agreement.test.ts` drives the real payload composition through
`buildPrintavoQuotePlan` and holds the review's codes equal to the invoice's
item numbers, and fails on a literal `"GORILLA-` in any component. The
review card is the one place the customer can lay the screen beside the
invoice and match it line for line; that is the whole point, and it is only
true while the codes come from one file.

**Era:** post-typographic. The number is the picture — the estimate stub,
the price anchor, the quote number — and type is the structure. Nothing
iconographic was added.

**Voice:** deadpan, first person plural, facts only. "Priced as you build
it. Printed on Canal Street." is two things the app can prove. Copy that
could head any quote tool in the category ("made simple") was the failure
the guide names first, and it is gone.

**The NAICS code is the filed one, not the guide's.** The guide guessed
323113 (screen printing); Gabe's paperwork says 323111, Commercial Printing
(except Screen and Books), and the paperwork wins (Gabe, 2026-09-07). The
founding year is 2003 (Gabe, same day) and sits in the footer eyebrow as
"est. 2003". Both live in `lib/shop.ts` — provenance is only furniture if
it is true, and these two were kept off screen until Gabe supplied them.

