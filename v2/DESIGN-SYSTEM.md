# Order Desk — as built

The house design system, as it actually exists in this repo.
Supersedes `DESIGN-BRIEF.md`, which described the app *before* this work and
is kept only for its history of what was wrong.

**Register:** Republic — cold, systematic, print-shop-as-institution.
**Held constraint:** *every panel is a print ticket.* Hairline 1px frames,
mono spec furniture, radius 0 everywhere, borders not shadows.

---

## 1. Where the system lives

`app/globals.css` is the single source of truth. Every colour, the radius,
the motion duration and the two font faces are declared there as CSS custom
properties and mapped into the Tailwind v4 theme.

**Change an ink there and it changes everywhere.** Do not reintroduce raw hex
into a component — add a token instead.

### Inks

| Token | Value | Use |
|---|---|---|
| `--ink-black` | `#111111` | Text, rules, frames |
| `--ink-muted` | `#5f594e` | Secondary text (4.5:1 on the blank) |
| `--ink-warn` | `#6b4e0f` | Caution text on `--surface-warn` |
| `--shirt-blank` | `#f4f1ea` | Page ground, panel tint |
| `--paper` | `#ffffff` | Panel fill above the ground |
| `--rule` | `#8e8674` | 1px hairline frame — **container edges**. 3.61:1 on paper, 3.20:1 on blank. Was `#d8d2c4` (1.51:1), below the 3:1 WCAG floor for a UI boundary. Held by `tests/token-contrast.test.ts`. |
| `--rule-faint` | `#d8d2c4` | Hairline **inside** an already-bordered container. Exempt from 3:1 on purpose — the container edge carries the structure. Never a container edge. |
| `--gorilla-green` | `#2e7d32` | Brand. Never replace. |
| `--gorilla-green-dark` | `#1b5e20` | Hover/pressed step |
| `--green-bright` | `#5dbb63` | Ink-on-black surfaces only |
| `--rush-red` | `#b23a2e` | Rush, late, error. Never decorative. Section eyebrows and product availability lines used to carry it and no longer do — an alarm ink on every section is not an alarm. On 2026-09-07 the last four holdouts went too: LABS in the wordmark, the submit button, the confirmation eyebrows and its Gmail button. The alarm ink now appears only where something is late, wrong, or about to be removed. |
| `--rush-red-dark` | `#8c2c22` | Hover/pressed step |
| `--surface-ok` / `--surface-warn` / `--surface-rush` | pale tints | Status panels |

### Type

- **Space Grotesk** — display and UI (`--font-display`)
- **JetBrains Mono** — spec furniture *only* (`--font-spec`), via `.spec`

Use `.spec` for things that are **real values**: quantities, ticket numbers,
timestamps, sizes, counts. Mono is a signal that a number means something.
Never decorative.

### The scale is the only scale

Ten steps, all in `@theme` in `globals.css`: `spec · fine · body · value ·
lede · head · section · display · hero · price`.

**Do not reach for Tailwind's default ramp.** `text-sm`, `text-xs`, `text-base`
and `text-lg` were exact shadows of `fine`, `spec`, `body` and `value`, and
232 sites used them — so the scale governed about a quarter of the app and
editing a token moved almost nothing. Three sites stay on the raw ramp on
purpose and say why in place (two mono controls sized by their touch target,
and the GS mark inside the drawn sticker, which is product art).

`--text-display` and `--text-hero` are not the same job. `display` is also the
glyph size inside the fixed 4rem/5rem badge squares in `UploadBox`,
`QuoteConfirmation` and the handoff page; `hero` is the page headline and is
fluid. Scaling `display` overflows three boxes.

Letterfit is a token too: `tracking-display` for headings, `tracking-eyebrow`
for section markers. 39 eyebrows had once been hand-rolled across six
different tracking values.

> Historical note: the app rendered in **Arial** for its entire life. Geist was
> loaded in `layout.tsx` and thrown away by a `font-family: Arial` line in
> `globals.css` on the very next file. Do not put a `font-family` on `body`.

### Weight is a step, not a default

Space Grotesk carries 300–700, and the app uses four of those as roles:

| Weight | Role |
|---|---|
| **700** `font-bold` | The answer: values (the right side of label/value pairs, option and product names, prices, filenames), headings, CTAs, eyebrows and uppercase section markers, warn/ok/alert panels, the wordmark |
| **600** `font-semibold` | The question: form field labels and legends |
| **500** `font-medium` | Furniture: muted pair micro-labels (Shape / Material / Each…), hint and caption sentences, secondary metadata |
| **400** | Running prose |

The test is on the rendered page, not the class list: in a label/value pair
the value must be heavier than its label, or bold has stopped meaning
anything. Before this rule the sticker details step rendered 90 elements at
700 against 15 at 600 and none at 500 — question and answer typographically
identical on an accessibility-critical form. After: 69 / 19 / 17, with 700
left to things that are genuinely the point.

Two deliberate exceptions. Eyebrows and uppercase section markers keep 700
even when muted — they are headings, and dropping them to 500 would collide
with the pair micro-labels that share their `text-spec uppercase
tracking-eyebrow` costume; the muted colour already separates them. And
inside parent blocks that set `font-medium` for the label column, values
re-add `font-bold` per span rather than relying on inheritance.

### Structure

Radius `0`. Borders, not shadows — a hard offset `3px 3px 0` is permitted,
blur never. Motion is 120ms linear and functional only.

---

### Seasons

Gabe, 2026-11-23: fall Thanksgiving colours through November, Christmas
colours from 1 December. `lib/season.ts` holds the dates (month-day ranges on
the shop's clock, so they recur every year): **Thanksgiving 1-30 Nov,
Christmas 1-31 Dec, house inks from 1 Jan.** A tiny inline script in
`<head>` sets `html[data-theme]` before first paint; the page is static, so
choosing on the server would freeze the season to the last deploy.

A season **recolours only**: `globals.css` overrides inks under
`html[data-theme="<id>"]`, plus three seasonal slots (`--badge-fill`,
`--badge-ink`, `--season-band`) that default to house inks. It never
touches `--rush-red` (alarm) or `--cut-line` (functional), and
`tests/season.test.ts` holds every season to the same contrast floors as
the house palette. Preview with `?theme=thanksgiving`, `?theme=christmas` or
`?theme=default`.

**New Year's Eve** (Gabe, 2026-12-28) runs 26 Dec to 1 Jan and takes over from
Christmas. Its countdown (`decor.countdown: "new-year"`,
`components/NewYearBall.tsx`) runs to midnight in Salem, with a ball that drops once
a minute. The dates in `lib/theme-calendar.ts` win over any written here.

**Snow Day in Salem** (Gabe, 2026-12-28) runs 2 Jan to 6 Feb, over the plain
Winter theme and in its inks. Its countdown (`"spring"`,
`components/SpringSnowman.tsx`) is the days until the calendar's Spring, under
a snowman who goes up a piece at a time each minute.

## 2. Affordances

`components/ui/Chip.tsx` is the canonical selection control and carries the
house rules once. `OptionSelector` and `QuantitySelector` are most of the
form, and both delegate to it.

| State | Treatment |
|---|---|
| Hover | **Ink inversion** (fill/text swap), 120ms linear |
| Focus | 2px `--gorilla-green` outline, 2px offset — **never removed** |
| Active | 2px translate |
| Disabled | 40% opacity + `not-allowed`, no hover. Never a grey fill. |
| Loading | Mono label. No spinner. |

Selected chips also carry a **heavier border**, so the state survives
greyscale and colour-blindness. Colour is never the only signal.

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

- **Sentence case** on labels and errors. No all-caps body text.
  (Section eyebrows may stay caps — they are section markers, not labels.)
- Every input has a real `<label>` with `htmlFor`. **A placeholder is not a
  label** — it disappears on typing and is not reliably announced.
- Correct `type` and `inputMode` so phones raise the right keyboard, plus
  `autocomplete` so autofill works.
- Required state is carried by the word "(required)", not by colour alone.
- 44px minimum touch targets. Checkboxes are small, so they are wrapped in a
  label that supplies the hit area.
- Focus indication is never removed.

---

## 6. Still open

- 39 eyebrows now share `tracking-eyebrow`, but most still hand-roll
  `text-spec font-bold uppercase` instead of the `.eyebrow` class, because
  `.eyebrow` hard-sets `color: var(--ink-muted)` and several of them are
  deliberately `--rush-red` or `--gorilla-green`. Consolidating needs a colour
  variant decided first.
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

## 8. Republic, applied — 2026-09-07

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
| The address, the industry code, the year | `lib/shop.ts` | Header ("Quote desk / 47 Canal Street · Salem, MA"), hero eyebrow, footer ("est. 2003", NAICS 323111), pickup notice |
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

