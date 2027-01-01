# Handoff: running a production health check on the Gorilla Order App

**Self-contained for the invariants and the failure modes.** The *figures*
are not: run `npm run audit:anchors` in `v2/` and use what it prints, because
it derives the rates, tiers, multipliers and reference totals from the code
that actually bills. A pricing table copied into a document — including this
one — is a number waiting to go stale. If you are also changing code, read
`AGENTS.md` and `HANDOFF.md` first; this file only covers *testing*.

Written 2026-09-26 against `main` @ `b0c8a26`. Recording rules and §7's
`LineItem` entry revised 2026-10-06.

---

## 1. What this app is, in one paragraph

A customer-facing quote builder at **https://labs.gorillasalem.com** (Vercel,
production branch `main`, root directory `v2`). It has five flows:

| Flow | Priced online? | Bills automatically? |
|---|---|---|
| **Stickers / decals** | yes, server-repriced | **YES — live payable link, no human** |
| **Signs** (yard, rigid, window) | yes | **YES** |
| **Posters** (own card in the Paper printing part of the menu since 2026-12-08; signs machinery, `product.family` `posters`, type `Signs - Posters`) | yes | **YES** |
| **Banners** (vinyl) | yes | **YES** |
| **Apparel** (garments) | estimate only | **NO — must never get a payment link** |
| **Paper printing** (business cards, rack cards, postcards, brochures, letterhead, menus; made through the shop's 4over account) | **no — hand quote** | **NO — must never get a payment link** |

**Four of the six flows take money with nobody in the loop.** A submitted
sticker/signs/banner/poster quote emails the shop and creates a Printavo payment
request the customer can pay immediately. Nothing between the browser and
someone's card is reviewed by a person. That is why a health check exists and
why its bar is "to the cent", not "looks about right".

Apparel is an estimate priced off a supplier catalogue that can go stale, so
the shop confirms it by hand. **If a run ever sees a payment link on an
apparel order, that is a P0 — stop and report it.**

Paper printing (added 2026-10-23) is the same: a quote request with NO price
and NO payment link. Gabe chose "instant price, pay online" for it, built from
4over cost plus his markup, but no 4over cost has ever been entered
(`lib/paper-pricing-config.ts` is empty and `pricesConfirmed` is false), so
until that changes **a payment link on a paper order is a P0 too**. What a run
should see: shop email subject `NEED TO QUOTE`, a `PAPER DETAILS` section,
`Estimated Total: NEEDS A HAND QUOTE`, Printavo tags `#Paper` and
`#NeedsPricing`, one line at $0 under `GORILLA-PAPER-<PRODUCT>`, and
`flow=paper` on the `QUOTE_SUBMITTED` line. Place a paper order only if a run
has time left over, and void it like any other test quote.

Money rules that apply everywhere:
- **MA sales tax 6.25%**, charged on **goods only**. Setup fees, rush fees
  and add-ons are **not taxed**.
- **Orders whose CHARGED total — tax included — exceeds $4,999.99 take a
  50% deposit** rather than full payment (Gabe, 2026-09-25: the ceiling
  governs "the amount charged (incl. tax)"). This file said *pre-tax* until
  19 October, which was wrong, and it made a correct result look like a
  defect: a signs order of $4,865.00 pre-tax is $5,165.00 charged
  (4,800 of signs × 6.25% = 300 tax; setup and add-ons untaxed), so it
  correctly logs `deposit=true`, and the deposit is 50% of Printavo's own
  `amountOutstanding` — $2,582.50. A run that aims just under the ceiling
  pre-tax and just over it with tax is testing exactly the right boundary.
  Under the ceiling, full payment.
- Discount codes exist and are re-validated server-side on submit:
  `FAMFRE` 40%, `DOUBLEDIME` 20%, `DIME` 10%, `SOCIALPATH` 5%, `FIPPY` free
  shipping. Stickers only.

---

## 2. READ THIS FIRST — the thing that will make a scheduled check pass while testing nothing

On 2026-09-26 (#199) `/api/quote` gained an idempotency key. The browser sends
`order.submissionKey`, and **the quote number is derived from it**:

```
GS-<YYYYMMDD>-<8 chars of sha256("gorilla-quote-number:" + date + ":" + key)>
```

Before creating anything the route searches Printavo for that number. If it
finds it, it **returns the existing order and creates nothing** — no quote, no
contact, no payment request, no email — and the response carries
`duplicate: true`.

### The trap

**A scheduled test that sends a FIXED `submissionKey` tests nothing after its
first run of the day.** Every later run that day derives the same number,
finds the first run's order, and returns `duplicate: true`. The run looks
like a pass while placing no order at all.

A health check that passes by doing nothing is worse than no health check —
it reports production healthy while looking at nothing.

**Requirements:**
1. **Mint a fresh `submissionKey` every run** (a UUID; `[A-Za-z0-9_-]{16,128}`),
   or omit the field entirely, which falls back to a random quote number and
   no dedupe.
2. **Treat `duplicate: true` on a run's MAIN order as a hard harness
   failure**, never a pass.
3. Only the deliberate retry step (§4b) should ever expect `duplicate: true`.

### The unknown only a real run can settle

After a run voids its quote, **is that quote still returned by Printavo's
`orders(query:)` search?** Nobody has observed this.

- If voided quotes stay searchable, a fixed key would dedupe against a
  *voided* order — the same silent failure, harder to spot.
- If voiding removes it from the index, retry protection stops applying to
  voided orders, which is fine in production and matters for the test.

**Record the answer in `HANDOFF.md`.** It is one observation and it decides
how §4b has to be written.

---

## 3. Fixed test identity, and the rules that are never negotiable

```
Name / Company : SCHEDULED TEST — DO NOT FULFILL
Email          : scheduled-test@gorillasalem.com
Delivery       : Local Pickup (keeps shipping out of the comparison)
```

- **NEVER pay a test quote.**
- **ALWAYS void it in Printavo afterwards — every run, pass or fail.** A
  failed void is the loudest thing in a run: it leaves a live payable link
  under the shop's own account.
- **Never run against a customer's real order.**
- Never "fix" a mismatch by editing the expected number.
- Never widen a classifier (`isStickerOrder`, `isSignsOrder`, `isSigns`) to
  make a test pass. Those gates decide who gets charged.

---

## 4. What a run must prove, in priority order

### (a) One submit → one order, and the money agrees — REQUIRED

Compare **three** figures, not two:

```
website total  ==  independently hand-computed total  ==  Printavo total
```

Line by line: per-design goods lines, the setup line, the order-minimum line
when it applies, and 6.25% tax **on goods but not on fees**.

**Every price is RETAIL since 2026-11-11 (Gabe: "we will increase our retail
price by 3% and discount those who pay via ACH").** The old price plus 3%, in
every rate and floor — so the minimum is $46.35 (was $45) and the shipping tiers
are $8.24 / $12.36 / $18.54 / $25.75. **The flat fees carry no 3% since
2027-01-01 ("add 3% to everything but the fees")**: setup is $15 / $7.50, not
the $15.45 / $7.73 it read before. A percent code takes its percent off the
retail figure (a minimum-floored order with FAMFRE is $27.81, was $27.00 —
deliberate, not drift). **There is NO card fee, surcharge or checkout add-on, ever** — if you
see one on any screen, invoice or email, that is a P0 (Massachusetts bans card
surcharges). Sales tax is on the retail price. The 50% deposit is judged on
the retail amount CHARGED (incl. tax).

**New, and required on every order you place: the bank-transfer refund.** A
customer who pays by bank transfer (ACH) is refunded the 3% afterwards. Check
that it is on all three surfaces and that they agree to the cent:
the confirmation screen ("Pay by bank transfer (ACH) and we refund $X once it
clears"), the shop email (an `If paid by bank transfer` row under the estimate)
and the Printavo customer note (`Pay by bank transfer (ACH) and save $X: refund
the 3% after payment clears.`). X is the 3% inside the PRE-TAX total and nothing
else: take the setup off, then that figure minus itself divided by 1.03, to the
cent ($102.97 of stickers plus $15 setup → $3.00). On an order lifted to the
minimum the setup stays in ($46.35 → $1.35). Setup and tax are never part of it
(Gabe, 2027-01-01: "No discount for fees").
Never pay a test quote, so you cannot exercise the refund — only read it.

**Check or cash saves the same amount (Gabe, 2026-12-29).** The review step
asks "How would you like to pay?" on every order that bills online, with
"Pay online" ticked. Place scheduled test orders that way, as before. The
email that carries the payment link, the last screen and the Printavo note
each say what check or cash comes to: the card total minus the refund above.
On the 50 Hoodie Special it is a straight 3% off the flat price (50 with a
front print: $1,050.00, or $1,018.50). An order that chose "Pay at the shop"
raises NO payment link, is named PAY AT SHOP in Printavo and holds the cash
price there; a pay link on one of those is a P0. See lib/pay-in-person.ts.

**Anchors (Local Pickup, no discount code), as of the flat setup fee,
2027-01-01:**

| Order | Goods | Setup | Minimum | Pre-tax | **With tax** |
|---|---|---|---|---|---|
| 100 × 3" Gloss White Vinyl, die cut | $86.52 | $15.00 | — | $101.52 | **$106.93** |
| 100 × 3" Matte White Vinyl, circle | $75.71 | $15.00 | — | $90.71 | **$95.44** |
| 25 × 2" Gloss, die cut | $15.45 | $15.00 | **$15.90** | $46.35 | **$47.32** |
| 150 × 4" + 50 × 2" Gloss (2 designs) | $190.47 | $22.50 | — | $212.97 | **$224.87** |

**The rules behind them:**

```
unit    = ($0.34/piece × pieceKeep + areaSqIn × $0.04 × areaKeep)
          × shapeMultiplier × materialMultiplier
retail  = round(round(unit, 4dp) × 1.03, 4dp)          # the 3%, 2026-11-11
line    = round(retail × quantity, 2dp), half a cent up # each ROW to the cent, then sum (2026-12-28)
setup   = $15 first design + $7.50 each additional design   # flat, no 3%
minimum = tops the ORDER up to $46.35 of goods+setup, as its own line
tax     = 6.25% on goods only — never on setup, minimum, rush or add-ons
```

Volume keep factors, interpolated between tiers and flat past the last:

| qty | piece | area |
|---|---|---|
| 100 | 1.00 | 1.00 |
| 250 | 0.70 | 0.60 |
| 500 | 0.50 | 0.50 |
| 1000 | 0.38 | 0.46 |
| 2500 | 0.28 | 0.38 |
| 5000 | 0.22 | 0.33 |

A sticker over about 51 sq in pays the lower of this table and the one before it
(`PREVIOUS_VOLUME_TIERS` in `lib/pricing.ts`). No anchor order is that big.

Multipliers: die cut ×1.2, oval ×1.05, matte ×1.05, chrome ×1.3,
holographic ×1.35, clear vinyl ×1.15. Anything else ×1.0.

**Compute these yourself from the rules — do not copy the table.** If your
computation and the table disagree, the table is stale and the run should say
so loudly. A table of expected numbers nobody recomputes is the next thing to
go quietly out of date.

> ### Better than any of the above: run the numbers, do not read them
>
> ```bash
> cd v2 && npm run audit:anchors          # human-readable
> cd v2 && npm run audit:anchors -- --json # machine-readable
> ```
>
> Prints every rate, tier, multiplier and anchor total **derived from
> `lib/pricing.ts` and `lib/tax.ts`**, with no literals except the anchor
> orders' specs — what to order, not what it costs. A run that executes this
> instead of reading the table above is correct the moment a rate changes,
> with nobody pinged and nothing refreshed.
>
> **If you are the scheduled health check, use this and delete the figures
> from your own prompt.** That is the whole fix for the staleness problem
> below.
>
> **This section is guarded, but the scheduled task is not.**
> `tests/health-check-handoff-current.test.ts` recomputes every anchor row,
> every rate, every volume tier and every multiplier above from
> `lib/pricing.ts` and fails if this file drifts — so a re-rate cannot land
> without someone being told.
>
> **It cannot reach the scheduled health check**, which baked these same
> figures into its own stored prompt. When that test fails it says so and
> names the trigger. Refreshing the task is a human step, and until it
> happens the next run will report *its own staleness* as a production
> mismatch.

**Include an order under $46.35 of goods every few runs.** The $46.35 order minimum
is the largest single distortion on a small order, it is the figure the #186
money story turns on, and the repo's own independent oracle
(`npm run audit:oracle`) does **not** cover it — nor multi-design setup,
non-square sizes, shipping, or discounts. Those five are on you.

### (b) A deliberate retry creates nothing — REQUIRED

After the main order succeeds, **post the same payload again with the same
`submissionKey`**. Expected:

- the **same** `quoteNumber` as the first attempt
- `duplicate: true` in the response
- **Printavo holds exactly ONE order with that number** — this is the whole
  assertion. The response body is not evidence on its own; the search result
  is.
- driving the real UI instead: a black-bordered **ALREADY RECEIVED** panel on
  the confirmation screen saying nothing was duplicated and the customer has
  not been charged twice

A **second** order in Printavo means the mechanism is broken in production
even though the full suite passes — which is exactly why this step exists.
No test can see whether Printavo's search index keeps up with its own writes.

If the retry returns a **different** quote number, the key is not surviving
the round trip and the whole mechanism is inert. Report that as a P0.

### (c) Artwork actually uploads — REQUIRED

**Attach a real file of 5–20 MB.** The direct-to-blob upload path **has never
once completed in production**. It broke three times between 21 and 24
September for three unrelated reasons, and every one was found by a human
dropping a file.

**Pass is NOT "the order went through."** The order goes through either way —
`lib/artwork-upload.ts` never throws, by design, because a lost attachment is
a nuisance and a lost order is not. Pass is:

- the payload carries a **blob URL**, not an inline attachment and not a
  `droppedArtwork` entry
- the customer email does **not** say "We couldn't accept &lt;file&gt;"
- no `Direct artwork upload unavailable (…)` line in the runtime logs

If it falls back, **the reason is now named** in the payload and the log —
report that string verbatim. It is precisely what three days of debugging
lacked.

Cheaper alternative if you only want the upload answer:
`GET /api/blob-selftest?secret=<ADMIN_SECRET>` uploads a 1 KB probe through
the real presigned path, confirms it, deletes it, and reports which of four
legs failed. **Note: `ADMIN_SECRET` may not be set in the repo's Actions
secrets yet — if it is unset the endpoint returns 503 and that is a
configuration gap, not a failure.**

### (d) The void succeeded — REQUIRED every run, pass or fail

Re-read the order from Printavo after voiding. Do not trust the void call's
own response.

---

## 5. Useful endpoints

| Endpoint | Auth | What it tells you |
|---|---|---|
| `/api/printavo-test` | public | what is configured, plus the **deployed commit SHA** |
| `/api/artwork-upload` (GET) | public | blob store reachable + client uploads ready |
| `/api/health?secret=…` | admin | per-capability health, credential char counts (never the values) |
| `/api/blob-selftest?secret=…` | admin | a real 1 KB round trip through the upload path |
| `/api/printavo-schema?secret=…` | admin | whether a Printavo field/type actually exists |

**Always confirm which build you are testing** via `/api/printavo-test` before
believing a result. A pass against yesterday's deployment is not a pass.

---

## 6. What counts as evidence

**Not "the page looked right."** Every pricing defect this project has shipped
passed a test suite and was caught by a human comparing two numbers.

| Claim | Acceptable evidence |
|---|---|
| totals agree | the figures, quoted, from **both** Printavo and the screen |
| exactly one order exists | the Printavo **search result**, not the response body |
| artwork uploaded | the **blob URL** in the payload |
| integration healthy | the **runtime log line**, verbatim |
| void happened | Printavo's state **re-read afterwards** |
| right build | the SHA from `/api/printavo-test` |

**A check you could not run is not a check that passed.** If Printavo was
unreachable, say so and mark the run **incomplete**. Never report a pass for
something you could not observe. Skipped ≠ passed.

---

## 7. Known blind spots — report as unproven, never as passing

- **Printavo search latency** (§2's unknown). Until settled, §4b measures an
  unknown alongside the thing it wants.
- **Signs and banners auto-bill too** and are far less exercised than
  stickers. A run that only ever does stickers leaves the two flows that
  drift most unchecked. Rotate them in.
- **`chargeableTotal()` vs what Printavo actually bills.** The deposit
  ceiling reads the first; the card is charged the second. They agreed for
  all four real flows as of `b0c8a26` — that is an assertion about code, not
  about Printavo.
- **Nine `owed` reconciliation rows** currently sit in `HANDOFF.md`, covering
  every billed-figure change back to #98. Run `npm run reconcile:debt` for
  the live list. **Writing a row records the debt; only a real invoice clears
  it.** A report saying "every commit has reached a row" is *not* a report
  saying nothing is owed — read both halves of that output.
- **The $46.35 order minimum, multi-design setup, non-square sizes, shipping and
  discount codes** are not covered by the repo's independent oracle.
- **The press line has failed five different ways, each hiding the next.**
  In order: `sortOn` was an invalid enum; `LineItem` has no `quantity`
  (fixed in #206 by summing `sizes[].count`); then `Query has complexity of
  40962, which exceeds max complexity of 25000` (fixed in #207); then, once
  that was gone, `'first' must not be greater than 25`. **Printavo has two
  independent limits** — no connection may ask for more than 25 items, and a
  whole query may not exceed a complexity of 25,000 — and passing one only
  shows you the other. The same page-size mistake was also in the
  reconciler's line-item query (`first: 50`), which is one more reason its
  "Line items add up" check has never returned a verdict. All are now ≤ 25.
  Settled along the way: read-side `sizes` is a **plain list**, because
  Printavo validates shape before cost and the plain-list query got past it.

  What to read now: a successful fetch logs one line,

      PRESS ACTIVITY page: 25 invoices, newest 2026-10-19, oldest 2026-10-12, 14 inside the 7-day window

  Quote it verbatim. It is what tells a quiet week from the wrong page.
  Printavo's invoices come back OLDEST-first, so on 20 October the query got
  the 2021 invoices ("newest 2021-08-23, 0 inside the 7-day window").
  `last:` was rejected on 21 October ("'last' is only supported when used
  with the 'before' parameter"), and Printavo has no creation-date sort at
  all (its `OrderSortField` is CUSTOMER_DUE_AT, CUSTOMER_NAME, STATUS, OWNER,
  TOTAL, VISUAL_ID). The code now reads the members from the live schema and
  sorts by order number, descending, as a proxy. A first version of the
  newest-first check refused that page on 22 October; the evidence line of
  23 October showed the sort WORKS (newest first from 2026-10-22 down to
  mid-September) but eight old orders with the highest order numbers sit on
  top, so the check now judges the trend instead. The line ends with the pages
  read (and "stopped early: …" if it did). All of this is unverified against
  the live account until a `PRESS ACTIVITY page:` line with a recent `newest`
  date has been seen. If `newest` is months old, the page is still wrong; if
  it is recent and the window count is low, the week really is quiet. Any
  `PRESS ACTIVITY unavailable` line, including a refusal that lists every
  row's date, the Invoice fields and the `inProduction*` filter types: quote
  it verbatim, numbers included.
- **The newsletter: fixed to the point of a new, real error.** Until 14
  October every order logged `NEWSLETTER NOT SENT … No subscriber store
  configured.` while the same request uploaded artwork to that same store;
  the check looked only for `BLOB_READ_WRITE_TOKEN` and production
  authenticates by OIDC. That is fixed (#206), and the first orders on that
  build, 19 October, logged the *different* reason this section predicted:

      NEWSLETTER NOT SENT for GS-20261019-UN6FXF5F: Vercel Blob: Failed to fetch blob: 400 Bad Request

  The subscriber list is written as `access: "private"`. The SDK reads it
  from a `<store>.private.blob.vercel-storage.com` host, and every other blob
  write that works in production is `access: "public"` — so the store is
  very probably a PUBLIC store, which cannot serve private reads. That is
  inference, not proof, and it is Gabe's decision, not a code change: the
  list is customers' email addresses, and switching it to public blobs is
  the exact thing `lib/subscriber-store.ts` was written not to do.

  What a run should expect now: the old "No subscriber store configured"
  reason is a regression; the `400 Bad Request` reason is the known state
  until a private store exists. And the **shop email now carries the real
  outcome** — `Opted in … — NOT added to any list: <reason>` — so a
  failed sign-up is visible in the inbox, not only in a log that expires in
  an hour. Check that row on the order's shop email if you can read it.

  **Update, 2026-10-20: the decision was a Google Doc**, built and waiting to
  be connected (`NEWSLETTER-GOOGLE-DOC-SETUP.md`). Until the two variables are
  set the 400 above is still the expected state. Once they are, the
  expected state is: no `NEWSLETTER NOT SENT` line, a plain "Opted in" in the
  shop email, and a new `SUBSCRIBED | ...` line at the bottom of the Doc
  within seconds. A reason from Google — `403 ... does not have permission`,
  `404 ... not found`, `invalid_grant` — is not a regression; it is the setup
  telling you which step is missing, so quote it verbatim. The old
  `No subscriber store configured` and the blob `400` both mean the Doc is
  not connected on that deployment.

---

## 8. Recording the result — the first step, not the last

Between 26 September and 13 October, every run that placed an order recorded
**nothing** in this repository: no branch, no PR, no `HANDOFF.md` entry. One
found a genuine P1 that then sat undiscovered for a week because it existed
only in a log line.

**Vercel keeps runtime logs for ONE HOUR on this plan** — not a day, which is
what this file said until 13 October. The API states it outright: *"Hobby
retains 1 hour."* A run that reads the logs and does not write them down has
about sixty minutes before the evidence is gone for good. Quote error strings
verbatim, as you read them.

### What the 13 October run taught about WHERE to write

Runs fire into a generic cloud environment, not this repo's. Its tool list
has **no GitHub tools** — no `create_pull_request` — and the session is
tagged `auto-create-pr:off`. So "open a draft PR" asked for something the run
had no tool for, and putting it first put the blocker first.

Write in this order, cheapest and most certain first:

1. **`/mnt/user-data/outputs/health-check-<UTC date>.md`** — the run's own
   outputs mount. It needs no approval and no credentials, and it survives
   the session. Create it **before placing any order** with a stub saying
   what you intend to test.
2. **Immediately after each order is placed, append its quote number and its
   Printavo invoice URL** (the `PRINTAVO QUOTE CREATED` line carries it).
   Do this BEFORE anything that might need approval — see §8a.
3. **After each required check**, append the result. Do not batch.
4. **At the close**, if you can push (attach the repo with `add_repo`,
   `access: "push"`), push the same text as a dated entry in `HANDOFF.md` on
   a branch named `health-check/<UTC date>-<short id>`. Do not try to open a
   PR — there is no tool for it; a pushed branch is enough. Never push to
   `main`, never merge.
5. **Your final message repeats the record in full.** It reaches Gabe as a
   push notification, which is the one channel every run so far has
   reliably reached.

A run that places a clean order and reports a pass with nothing written
anywhere has **failed**, however green the order was. Running short on time
or context is a reason to stop testing and finish writing, never the
reverse.

### 8a. A run that stalls must stall loudly

Two of the three runs inspected between 7 and 13 October stopped in
`REQUIRES_ACTION` — waiting for an approval nobody was there to give —
**after placing orders and before voiding them**. The 13 October run placed a
sticker order and a banner order, both with live payment links, then
stopped. A quote from 6 October was still reading as `"Quote"` in Printavo
the next day.

What it was waiting for is not visible from outside the session. But the
consequence is the same whatever it was: live payable invoices under the
shop's account, and no record of which ones.

So:

- The quote numbers and invoice URLs are written down (step 2 above) before
  any step that could need approval, so a stall still leaves the list.
- **If you cannot void without an approval you cannot get, say so in the
  FIRST line of your final message**, with every invoice URL, so Gabe can
  void them by hand in a minute. A run that waits silently is the failure
  this section exists for.
- If you notice which action is asking for approval, name it in the record.
  That is the one fact nobody outside the session has yet.

What the entry must carry: the UTC date and the deployed commit SHA that was
confirmed; the quote number(s), flow(s) and invoice URL(s); the three-way
total comparison **as three figures, not a verdict**; the retry/dedupe
result; the artwork-upload result; every log error string **verbatim**;
whether the void was confirmed by re-reading the order.

Two other things belong in the repo rather than in a reply:

- **Money verified against a real invoice** → a row in `HANDOFF.md`'s
  `## Reconciled` table. This is the merge gate for pricing changes, and it
  is the single most valuable output a run can produce.
  `npm run reconcile -- GS-XXXXXXXX-XXXXX` does the comparison **read-only**
  (no quote, no payment request, nothing voided) and exits non-zero on drift.
  It needs `PRINTAVO_EMAIL` and `PRINTAVO_TOKEN`.
- **Anything surprising about Printavo's behaviour** → a dated note in
  `HANDOFF.md`. The next session will act on what is written there, so a doc
  stating stale facts confidently is worse than no doc.

---

## 9. Escalate immediately, do not wait for the next tick

- a **failed void** — a live payable link is sitting under the shop's account
- **two Printavo orders** from one retry (§4b)
- a **payment link on an apparel order**
- website total **≠** Printavo total by any amount
- a run that placed **no order** but reported a pass (§2's trap)
- `PRINTAVO SKIPPED` / `PRINTAVO FAILED`, no Pay button on a sticker order,
  or an S&S catalog 401 in the logs
