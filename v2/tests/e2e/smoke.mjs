/**
 * Browser smoke — the wiring check the unit suite cannot do.
 *
 * Every sweep in this repo's history found its defects the same way: drive
 * the real page in a real browser and read what the surfaces claim. The
 * node:test suite proves functions; THIS proves the wiring between them —
 * the class of break where every function is correct and the page still
 * shows the wrong thing (a review card reading order.items[0], a request
 * flow renamed by a catalog default, a fetch firing for visitors who never
 * needed it).
 *
 * The one that matters most: the STICKER SUBMIT. Stickers auto-bill with no
 * human in the loop, and AGENTS.md's core invariant is that a payload
 * without a product object — or with a type that stops saying "sticker" —
 * makes checkout silently stop, with no error and no log. So this script
 * submits a real sticker order from a real browser and feeds the captured
 * payload to the REAL isStickerOrder(): the exact classifier production
 * uses, asserting the exact decision production would make.
 *
 * Backends are stubbed at the network layer — this tests OUR wiring, not
 * S&S's uptime, and CI must never create a real quote or a real payment
 * link. The blob upload is left to fail on purpose: upload failure must
 * never cost the shop the order, so the submit is exercised down its
 * fallback path.
 *
 * Runs against a served build:   npm run test:e2e   (tsx, for the lib import)
 *   SMOKE_URL       target origin        (default http://localhost:3100)
 *   SMOKE_CHROMIUM  chromium executable  (default: playwright's own)
 */

import { chromium } from "playwright";

import { defaultSignsDesign, getSignProduct } from "../../lib/signs";
import { quoteSignsCart } from "../../lib/signs-cart";
import { cutterBuckHoodieProduct } from "../../lib/cutter-buck-catalog";
import { isStickerOrder } from "../../lib/sticker-repricing";
import { isSubmissionKeyShape } from "../../lib/submission-key";
import { getSignsTotals } from "../../lib/tax";

const BASE = process.env.SMOKE_URL || "http://localhost:3100";

/**
 * A need-by date that is always legal. The turnaround floors (PR #97)
 * refuse dates inside each flow's minimum, so a HARDCODED date here is a
 * time bomb: "2026-12-15" passes today and starts failing every CI run in
 * late November with no code change to blame. Ninety days clears the
 * 14-business-day slow-lane floor with room to spare, forever.
 */
const NEED_BY = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);


const CATALOG = {
  products: [
    {
      id: "39",
      brandName: "Gildan",
      styleName: "2000",
      displayName: "Gildan 2000 Ultra Cotton",
      customerLabel: "Basic Tee",
      customerCategory: "T-Shirts",
      catalogStyle: "39",
      catalogNotes: "",
      colors: [
        {
          colorName: "White",
          colorHex: "#FFFFFF",
          swatchImage: null,
          frontImage: null,
          backImage: null,
          sideImage: null,
          isAvailable: true,
          outOfStock: false,
          sizes: [
            {
              sku: "B00760004",
              sizeName: "M",
              // At the matrix's 150% base; the engine re-prices the blank
              // per run size from priceByRow.
              markedUpPrice: 15.18,
              priceByRow: { "1": 15.18, "144": 14.57, "2496": 13.96 },
              isAvailable: true,
              outOfStock: false,
            },
          ],
        },
      ],
    },
  ],
};

/** What /api/quote actually returns on success, minimally. checkout: null is
    the documented signs/apparel shape and the confirmation's fallback path. */
const QUOTE_RESPONSE = {
  success: true,
  message: "Quote received by Gorilla Printing.",
  quoteNumber: "GS-SMOKE",
  receivedAt: new Date().toISOString(),
  quote: {},
  // sent:true, or the client's belt-and-braces delivery check — correctly —
  // throws UNDELIVERED and never shows the confirmation. (Found by this very
  // smoke: an earlier stub omitted the field and tripped the guard.)
  notification: { sent: true },
  printavo: { created: false },
  checkout: null,
};

let failures = 0;

function check(name, condition, detail = "") {
  if (condition) {
    console.log(`ok    ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/** One field out of the multipart /api/quote body, boundary-delimited. */
function formField(raw, name) {
  const match = raw.match(
    new RegExp(`name="${name}"\\r?\\n\\r?\\n([\\s\\S]*?)\\r?\\n--`)
  );
  return match ? match[1] : null;
}

/** The review card's text, located by its heading. */
async function reviewText(page) {
  return page.evaluate(() => {
    const heading = [...document.querySelectorAll("p")].find(
      (p) => p.textContent === "Review your quote"
    );
    let el = heading;
    for (let i = 0; i < 5 && el; i += 1) {
      el = el.parentElement;
      if (el?.textContent?.includes("Estimate")) break;
    }
    return el ? el.innerText : "";
  });
}

const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
});

/**
 * The summary block's LABELS, as a stable snapshot.
 *
 * Not the values — those move with a rate change and would make this a
 * second price sheet maintained by hand. The labels are the structure: a row
 * that silently stops rendering is the defect this catches, and it is the
 * one that has actually happened. A cart of two garments was once confirmed
 * back as its FIRST garment carrying the COMBINED count.
 */
function summaryLabels(reviewBlock) {
  /**
   * A LABEL IS A LINE WITH A VALUE UNDER IT. That is the structure of this
   * block — `innerText` renders each spec row as the label on one line and
   * its value on the next — and it is the only thing that actually
   * distinguishes the two.
   *
   * The first version filtered on shape alone (short, letters and spaces),
   * which admits values exactly as readily as labels: it returned
   * "Vinyl Banner", "Basic Tee", "White", "Coroplast" and "Review your
   * quote" alongside the real labels, so the "stable snapshot of the
   * block's structure" it claimed to be was a list of whatever happened to
   * be wordy. A required-label check could in principle have been satisfied
   * by a VALUE with the same text.
   *
   * Pairs are taken from the known label vocabulary, so a genuinely new row
   * is reported as absent from the vocabulary rather than silently
   * accepted — this list is meant to be edited when a row is added.
   */
  const VOCABULARY = new Set([
    "Product",
    "Garment",
    "Color",
    "Quantity",
    "Size",
    "Sizes",
    "Material",
    "Finishing",
    "Sides",
    "Print locations",
    "Ink colors",
    "Artwork",
    "Invoice line",
    "Estimated total",
    "Estimated each",
    "Needed by",
  ]);

  const lines = reviewBlock.split("\n").map((line) => line.trim());

  return lines.filter(
    (line, index) =>
      VOCABULARY.has(line) &&
      index + 1 < lines.length &&
      lines[index + 1].length > 0
  );
}

/** Every dollar figure in the block, as numbers, in order. */
function moneyIn(text) {
  return [...text.matchAll(/\$\s*([\d,]+\.\d{2})/g)].map((m) =>
    Number(m[1].replace(/,/g, ""))
  );
}

/** Fresh page per flow, with the stubs and capture wired. */
async function openPage(state, path = "/", viewport = { width: 1300, height: 1600 }) {
  const page = await browser.newPage({ viewport });

  await page.route("**/api/ss-catalog*", (route) => {
    state.catalogRequests += 1;
    route.fulfill({ json: state.catalog ?? CATALOG });
  });
  await page.route("**/api/quote", (route) => {
    state.quoteRaw = route.request().postData() || "";
    route.fulfill({ json: { ...QUOTE_RESPONSE, ...(state.quoteResponse ?? {}) } });
  });
  // No external hosts: the smoke must pass with the internet dark, and the
  // blob upload failing is the fallback path the submit must survive.
  await page.route("**ssactivewear.com/**", (route) => route.abort());
  await page.route("**/api/artwork-upload", (route) => route.abort());
  await page.route("**blob.vercel-storage.com/**", (route) => route.abort());

  await page.goto(BASE + path, { waitUntil: "networkidle" });
  return page;
}

/** A real decodable PNG, drawn in the page — the analyzer reads its pixels. */
async function makePng(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 900;
    const x = c.getContext("2d");
    x.fillStyle = "#1b5e20";
    x.fillRect(0, 0, 900, 900);
    x.fillStyle = "#ffffff";
    x.font = "bold 200px sans-serif";
    x.textAlign = "center";
    x.fillText("GS", 450, 520);
    return c.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(b64, "base64");
}

try {
  // ── Flow 1: STICKERS, submitted — the auto-billing path ───────────────
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);

    const entry = await page.evaluate(() => document.body.innerText);
    check("entry: price anchor renders a dollar figure", /from\s*\$\d+\.\d{2}/i.test(entry));
    check("catalog: not fetched on page load", state.catalogRequests === 0);

    await page.click("text=Custom Stickers");
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.locator("input[type=date]").first().fill(NEED_BY);
    /**
      * NAME THE RUN — the field only a browser can prove exists.
      *
      * It titles the Printavo line item ahead of the file name, so if it
      * stops rendering or stops reaching the payload the shop silently goes
      * back to reading "Design 1" and nothing in the unit suite notices.
      */
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.waitForTimeout(400);
    const nameField = page.locator('input[placeholder="Fall Market Stickers"]').first();
    const hasNameField = await nameField.isVisible().catch(() => false);
    check("stickers: the design-name field is on the builder", hasNameField);
    if (hasNameField) await nameField.fill("Fall Market Stickers");

    await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-art.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await page.click('nav[aria-label="Quote steps"] button:has-text("04")');
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);

    const review = await reviewText(page);
    check("stickers: review card renders", review.includes("Check everything before submitting."));
    check(
      "stickers: review shows an estimated dollar total",
      /Estimate(d total)?\s*\$\d+\.\d{2}/.test(review.replace(/\n/g, " ")),
      JSON.stringify(review.slice(0, 120))
    );
    check("catalog: stickers never fetch it", state.catalogRequests === 0);
    check(
      "stickers: the review asks how to pay, online ticked to begin with",
      await page.locator('[data-pay-choice] input[value="online"]').isChecked()
    );

    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check("stickers: payload captured with an order field", Boolean(order));
    if (order) {
      check(
        "stickers: THE invariant — the real isStickerOrder() says auto-bill",
        isStickerOrder(order),
        `product.type=${JSON.stringify(order.product?.type)}`
      );
      check("stickers: a priced total rides the payload", Number(order.pricing?.total) > 0);
      check("stickers: a web order claims no kiosk", !order.kiosk);
      check(
        "stickers: left alone, the order pays online",
        order.payment?.method === "online",
        JSON.stringify(order.payment)
      );

      check(
        "stickers: the design name the customer typed rides the payload",
        order.items?.[0]?.designName === "Fall Market Stickers",
        `designName=${JSON.stringify(order.items?.[0]?.designName)}`
      );

      /**
       * ONE SUBMIT, ONE ORDER. The browser has to actually mint and send
       * the key — the server-side dedupe is inert without it, and nothing
       * in the unit suite can see whether the real page includes it.
       */
      check(
        "stickers: the payload carries a submission key for dedupe",
        isSubmissionKeyShape(order.submissionKey),
        `submissionKey=${JSON.stringify(order.submissionKey)}`
      );
      check(
        "stickers: the failed blob upload did not cost the order its file name",
        JSON.stringify(order).includes("smoke-art.png") ||
          (state.quoteRaw || "").includes("smoke-art.png"),
        "artwork vanished from the submission"
      );
    }
    await page.close();
  }

  // ── Flow 1b: STICKERS, PAID AT THE SHOP — on a phone ──────────────────
  // Gabe, 2026-12-29: cash or a check costs less, and they can submit now and
  // settle up in person. What only a browser can prove: the choice can be
  // tapped at 360px, its two prices are the ones the server will work out,
  // the choice rides the payload, and the last screen has nothing to pay.
  {
    const state = {
      catalogRequests: 0,
      quoteRaw: null,
      quoteResponse: {
        printavo: { created: true },
        payInPerson: { total: 104.41, due: 104.41, saving: 2.52, deposit: false },
      },
    };
    const page = await openPage(state, "/", { width: 360, height: 780 });

    await page.click("text=Custom Stickers");
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.locator("input[type=date]").first().fill(NEED_BY);
    await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "in-person-art.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await page.click('nav[aria-label="Quote steps"] button:has-text("04")');
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);

    const amount = async (method) =>
      moneyIn(await page.locator(`[data-pay-amount="${method}"]`).innerText())[0];
    const online = await amount("online");
    const cash = await amount("in-person");
    const review = await reviewText(page);
    check(
      "in person: the online price is the review card's total",
      moneyIn(review).includes(online),
      `online $${online}, card [${moneyIn(review).join(", ")}]`
    );
    check("in person: cash or check costs less", cash > 0 && cash < online, `$${cash} vs $${online}`);

    await page.click('[data-pay-choice] label:has-text("Pay at the shop")');
    check(
      "in person: tapping the row picks it",
      await page.locator('[data-pay-choice] input[value="in-person"]').isChecked()
    );
    const box = await page.locator("[data-pay-choice]").boundingBox();
    check(
      "in person: the choice fits a 360px phone",
      Boolean(box) && box.x >= 0 && box.x + box.width <= 360,
      JSON.stringify(box)
    );

    await page.click('button:has-text("Request Quote")');
    const arrived = await page
      .waitForSelector("[data-pay-in-person]", { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    check("in person: the last screen says what to bring", arrived);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(
      "in person: the choice rides the payload",
      order?.payment?.method === "in-person",
      JSON.stringify(order?.payment)
    );

    if (arrived) {
      const text = await page.evaluate(() => document.body.innerText);
      check(
        "in person: it names the amount and the address",
        text.includes("$104.41") && text.includes("47 Canal Street")
      );
      check("in person: there is no pay button", !/pay now|payment link/i.test(text));
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      check("in person: the last screen fits a 360px phone", wide <= 360, `${wide}px wide`);
    }
    await page.close();
  }

  // ── Flow 1c: THE 50 HOODIE SPECIAL — 3% off for cash, check or ACH ────
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);
    await page.click('[data-testid="hoodie-special-ad"]');
    await page.click('[data-testid="hoodie-special-color-Black"]');
    await page.locator('input[aria-label="Hoodie M quantity"]').fill("50");
    await page.waitForTimeout(200);
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);
    const shown = await page
      .locator("[data-pay-choice]")
      .innerText({ timeout: 4000 })
      .catch(() => "");
    const amounts = moneyIn(shown);
    check(
      "hoodie special: 50 with a front print is $1,050.00, or $1,018.50 in person",
      amounts[0] === 1050 && amounts.includes(1018.5),
      `saw ${JSON.stringify(shown.slice(0, 300))}`
    );
    await page.close();
  }

  // ── Flow 1d: THE SPECIAL'S TWO PRICES, behind all three doors ─────────
  for (const door of ["/", "/kiosk", "/kiosk/pro"]) {
    const page = await openPage({ catalogRequests: 0, quoteRaw: null }, door);
    const pro = door === "/kiosk/pro";
    if (pro) {
      await page.route("**/api/kiosk-auth", (route) => route.fulfill({ json: { ok: true } }));
      await page.fill("#staff-name", "Smoke Staff");
      await page.fill("#staff-pin", "0000");
      await page.click('button:has-text("Start writing up")');
    }
    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    if (!pro) await page.click('button:has-text("02")');
    await page.click('[data-testid="hoodie-special-start"]');
    const medium = page.locator('input[aria-label="Hoodie M quantity"]');
    const lower = page.locator('[data-testid="hoodie-special-regular-lower"]');
    const total = async () => {
      await page.waitForTimeout(250);
      return moneyIn(await page.locator("[data-estimate-bar] .sr-only").first().innerText())[0];
    };
    await page.click('[data-testid="hoodie-special-color-Black"]');
    await medium.fill("50");
    check(`special ${door}: 50 with a front print is $1,050`, (await total()) === 1050, `${await total()}`);
    check(`special ${door}: and it is the lower price`, (await lower.count()) === 0);
    await page.click('[data-testid="hoodie-special-color-White"]');
    await page.waitForTimeout(250);
    check(`special ${door}: a 1-color front on white is told regular is lower`, /At 50 hoodies our regular price is lower/.test(await lower.innerText()));
    await page.click('button:has-text("Front and back — $23.00 each")');
    check(`special ${door}: 50 front and back is $1,150`, (await total()) === 1150, `${await total()}`);
    check(`special ${door}: and it is the lower price again`, (await lower.count()) === 0);
    const old = await page.evaluate(() => /\$28\.00|\$1,400/.test(document.body.innerText));
    check(`special ${door}: the old price is nowhere`, !old);
    await page.close();
  }

  // ── Flow 2: BANNERS — the hard split's pipeline reaches review ────────
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);

    await page.click("text=Vinyl Banners");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);
    const review = await reviewText(page);
    check("banners: review shows the banner product", review.includes("Vinyl Banner"));
    check("catalog: banners never fetch it", state.catalogRequests === 0);

    /**
     * THE FIGURE, IN A REAL BROWSER, AGAINST THE SERVER'S OWN DERIVATION.
     *
     * The defect class this closes has shipped twice on this exact number.
     * The confirmation screen printed $177.00 — the PRE-TAX total — one
     * second after this card showed a tax-inclusive figure; then the fix
     * taxed the setup fee too and made it $188.06, 94c over what Printavo
     * bills. Both were correct arithmetic on the wrong input, and both
     * passed the whole suite.
     *
     * Expected is computed HERE from quoteSignsCart and getSignsTotals, so
     * a legitimate rate change moves both sides together and this does not
     * become a second price sheet maintained by hand.
     */
    const bannerCart = quoteSignsCart([defaultSignsDesign]);
    const bannerExpected = getSignsTotals({
      total: Number(bannerCart.total),
      feeTotal: Number(bannerCart.feeTotal),
    }).estimatedTotal;
    const bannerShown = moneyIn(review);

    check(
      "banners: review shows the TAX-INCLUSIVE total, from the same derivation",
      bannerShown.includes(Number(bannerExpected.toFixed(2))),
      `expected $${bannerExpected.toFixed(2)}, saw [${bannerShown.join(", ")}]`
    );
    check(
      "banners: the pre-tax figure is NOT on the review card",
      !bannerShown.includes(Number(Number(bannerCart.total).toFixed(2))),
      `pre-tax $${Number(bannerCart.total).toFixed(2)} is on screen`
    );

    const bannerLabels = summaryLabels(review);
    check(
      "banners: the summary block still renders every spec row",
      ["Product", "Quantity", "Size", "Material", "Finishing", "Sides", "Estimated total"].every(
        (label) => bannerLabels.includes(label)
      ),
      `saw [${bannerLabels.join(", ")}]`
    );
    console.log(`      banners summary: ${bannerLabels.join(" | ")}`);
    await page.close();
  }

  // ── Flow 2b: YARD SIGNS — the OTHER large-format pipeline ────────────
  // Banners and signs split in #122 and have priced separately since. The
  // suite drove only one of them, which is how the sibling that did not get
  // the fix keeps being the one that ships.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);

    await page.click("text=Yard Signs");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);
    const review = await reviewText(page);

    check("signs: review shows the yard sign product", review.includes("Yard Sign"));
    check("catalog: signs never fetch it", state.catalogRequests === 0);

    /**
     * THE SAME CHECK THE BANNER BRANCH GETS, because yard signs auto-bill
     * too and the pre-tax/tax-inclusive confusion is not banner-specific.
     *
     * This branch previously asserted only `every(v => v > 0)` — satisfied
     * by ANY positive dollar figure on the page, including the pre-tax one
     * this file spends a paragraph explaining. An assertion that cannot
     * distinguish the right answer from the defect is the sibling that did
     * not get the fix, which is the pattern the whole suite is about.
     *
     * The spec is READ OFF THE CARD rather than assumed, so if the flow's
     * defaults move, this fails loudly instead of silently pricing
     * something the customer is not looking at.
     */
    const specOf = (label) => {
      const match = review.match(new RegExp(`^${label}\\n(.+)$`, "m"));
      return match ? match[1].trim() : null;
    };
    const signSize = specOf("Size");
    const signMaterial = specOf("Material");

    check(
      "signs: the review states a size and a material to price from",
      Boolean(signSize && signMaterial),
      `size=${JSON.stringify(signSize)} material=${JSON.stringify(signMaterial)}`
    );

    if (signSize && signMaterial) {
      const signCart = quoteSignsCart([
        {
          ...defaultSignsDesign,
          productId: "yard-sign",
          size: signSize,
          material: signMaterial,
          finishing: getSignProduct("yard-sign").finishings?.[0] ?? "",
        },
      ]);
      const signExpected = getSignsTotals({
        total: Number(signCart.total),
        feeTotal: Number(signCart.feeTotal),
      }).estimatedTotal;
      const signShown = moneyIn(review);

      check(
        "signs: review shows the TAX-INCLUSIVE total, from the same derivation",
        signShown.includes(Number(signExpected.toFixed(2))),
        `expected $${signExpected.toFixed(2)} for ${signSize} ${signMaterial}, saw [${signShown.join(", ")}]`
      );
      check(
        "signs: the pre-tax figure is NOT on the review card",
        !signShown.includes(Number(Number(signCart.total).toFixed(2))),
        `pre-tax $${Number(signCart.total).toFixed(2)} is on screen`
      );
    }

    check(
      "signs: the review never calls the figure a price",
      !/\bPrice\b/.test(review),
      JSON.stringify(review.slice(0, 120))
    );

    const signLabels = summaryLabels(review);
    check(
      "signs: the summary block still renders every spec row",
      ["Product", "Quantity", "Size", "Material", "Estimated total"].every((label) =>
        signLabels.includes(label)
      ),
      `saw [${signLabels.join(", ")}]`
    );
    console.log(`      signs summary: ${signLabels.join(" | ")}`);
    await page.close();
  }

  // ── Flow 3: APPAREL, configured and submitted — priced, never billed ──
  // Live since the 6 Sep flip. The hand-quote form this used to drive is
  // one status word away (lib/products.tsx) and comes back with it; what is
  // pinned here is the configurator's money shape: a real estimate rides
  // the payload, and it still never classifies as auto-billing.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    check("catalog: fetched exactly once, on apparel selection", state.catalogRequests === 1, `${state.catalogRequests} requests`);

    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.waitForSelector("text=Garment Catalog");
    await page.click('button:has-text("Basic Tee")');
    await page.waitForTimeout(300);
    await page.locator("input[type=date]").first().fill(NEED_BY);
    await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-shirt.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await page.click('nav[aria-label="Quote steps"] button:has-text("04")');
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);

    const review = await reviewText(page);
    check("apparel: review shows the chosen garment", review.includes("Basic Tee"));
    /**
     * BOTH figures, since 9 Sep. This asked only for "an estimated dollar
     * figure" and the card answered with a total — which is how it went
     * live with no per-piece figure at all on the screen headed "Check
     * everything before submitting", for the one product customers
     * negotiate per shirt (Gabe: "the price per item does not appear").
     */
    check(
      "apparel: review shows the per-piece figure",
      /ESTIMATED EACH\s*\n*\s*\$[\d,]+\.\d{2}/i.test(review),
      JSON.stringify(review.slice(0, 200))
    );
    check(
      "apparel: review shows the run total beside it",
      /\d+ PIECES · TOTAL\s*\n*\s*\$[\d,]+\.\d{2}/i.test(review),
      JSON.stringify(review.slice(0, 200))
    );
    check(
      "apparel: an estimate has nothing to pay yet, so no pay question",
      (await page.locator("[data-pay-choice]").count()) === 0
    );
    check("apparel: review does not call it a price", !/\bPrice\b/.test(review));

    /**
     * Apparel must not acquire a payment link — AGENTS.md, in as many
     * words. It is an estimate off a supplier catalogue that can be stale,
     * so the shop confirms it first. Checked on the CARD, because the words
     * on the card are what a customer reads as a promise.
     */
    check(
      "apparel: the review offers no way to pay",
      !/pay now|pay online|payment link|pay deposit/i.test(review),
      JSON.stringify(review.slice(0, 160))
    );

    /**
     * Apparel's own rows — NOT the signs list. It names a Garment rather
     * than a Product, and its money row is "Estimated each", never
     * "Estimated total": the estimate language is the invariant, and this
     * is where it gets to be checked as structure rather than as prose.
     */
    const apparelLabels = summaryLabels(review);
    check(
      "apparel: the summary block still renders its spec rows",
      ["Garment", "Color", "Quantity", "Sizes", "Print locations", "Ink colors"].every(
        (label) => apparelLabels.includes(label)
      ),
      `saw [${apparelLabels.join(", ")}]`
    );
    check(
      "apparel: the money row is an ESTIMATE, not a total",
      /^Estimated each$/m.test(review) && !/^Estimated total$/m.test(review),
      JSON.stringify(review.slice(0, 160))
    );
    console.log(`      apparel summary: ${apparelLabels.join(" | ")}`);

    await page.click('button:has-text("Request Quote")');
    const confirmed = await page
      .waitForSelector("text=Quote Number", { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    check("apparel: confirmation renders after submit", confirmed);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check("apparel: payload captured", Boolean(order));
    if (order) {
      const product = order.product || {};
      check("apparel: garmentType is the catalog label", product.garmentType === "Basic Tee", product.garmentType);
      check("apparel: a configured order is not a special order", product.specialOrder === false);
      check("apparel: the real SKU rides the payload", product.supplier?.sku === "B00760004", String(product.supplier?.sku));
      check("apparel: a priced total rides the payload", Number(order.pricing?.total) > 0 && order.pricing?.quoteRequired === false);
      check(
        "apparel: THE invariant, inverted — a priced apparel order must never auto-bill",
        !isStickerOrder(order)
      );
    }
    await page.close();
  }

  // ── Flow 3c: THE SHORT LISTS, AND "IS THERE SOMETHING YOU DIDN'T SEE?" ──
  // Gabe, 2026-12-30. The search is the app's own, not stubbed: its answer
  // is what must never name a supplier.
  for (const viewport of [{ width: 1280, height: 1000 }, { width: 360, height: 800 }]) {
    const at = `quote-first at ${viewport.width}`;
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, "/", viewport);
    const step = (n) => page.click(`nav[aria-label="Quote steps"] button:has-text("${n}")`);
    const barText = () =>
      page.evaluate(() => document.querySelector("[data-estimate-bar]")?.innerText || "");
    const fits = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      );

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await step("02");
    await page.waitForSelector("text=Garment Catalog");
    check(`${at}: opens on the tee, priced`, /Basic Tee/.test(await barText()) && /\$\d/.test(await barText()), await barText());

    // A hat is offered as an estimate, and the tee's colors do not follow it.
    await page.click('button:text-is("Dad Hats")');
    await page.waitForSelector('[data-testid="quote-first-VC300A"]');
    check(`${at}: the hats show no tee colors`, (await page.locator("text=Garment Color").count()) === 0);
    check(`${at}: and say what the order still is`, /Basic Tee/.test(await page.innerText('[data-testid="still-on-garment"]')));
    check(`${at}: the hats fit the screen`, await fits());
    await page.click('[data-testid="quote-first-VC300A"]');
    await page.waitForSelector('[data-testid="garment-request"]');
    check(`${at}: the hat is on the request`, /VC300A/.test(await page.innerText('[data-testid="requested-garments"]')));
    check(`${at}: the bar names the hat and no price`, /VC300A/.test(await barText()) && !/\$\d|Basic Tee/.test(await barText()), await barText());

    // One search. The garment with an online price says so.
    const search = async (text) => {
      const answer = page.waitForResponse((r) => r.url().includes("/api/garment-search"));
      await page.fill("#garment-search", text);
      await answer;
      await page.waitForTimeout(150);
    };
    await search("dickies");
    const found = await page.innerText('[data-testid="garment-search-results"]');
    check(`${at}: a brand only S&S sells is found, and nobody says whose it is`, /Dickies/.test(found) && !/sanmar|activewear|s&s/i.test(found));
    check(`${at}: the results fit the screen`, await fits());
    await page.locator('button[aria-label^="Add Dickies"]').first().click();
    await search("gildan 2000");
    check(`${at}: a garment with a price offers it`, (await page.locator('button:has-text("Price it now")').count()) === 1);
    await search("zzzz9");
    await page.click('button:has-text("Ask us about")');
    check(`${at}: what the search misses goes in the notes`, /zzzz9/.test(await page.inputValue("#garment-request-notes")));
    await page.fill("#garment-request-notes", "Logo embroidered on the hats");
    await page.fill("#garment-request-quantity", "30");
    await page.locator("input[type=date]").first().fill(NEED_BY);

    await step("04");
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await step("05");
    await page.waitForTimeout(400);
    const review = await reviewText(page);
    check(
      `${at}: review repeats the request and none of the tee's answers`,
      /VC300A/.test(review) && /Dickies/.test(review) && /30/.test(review) && !/Basic Tee|Ink colors|\$\d/.test(review),
      JSON.stringify(review.slice(0, 300))
    );
    check(`${at}: no pay question`, (await page.locator("[data-pay-choice]").count()) === 0);
    check(`${at}: review fits the screen`, await fits());

    await page.click('button:has-text("Request Quote")');
    await page.waitForSelector("text=Quote Number", { timeout: 8000 });
    const done = await page.evaluate(() => document.body.innerText);
    check(`${at}: confirmation repeats it, with no way to pay`, /VC300A/.test(done) && !/pay now|pay deposit/i.test(done));

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(`${at}: payload is a hand quote`, order?.product?.specialOrder === true && order?.pricing?.total === 0 && order?.pricing?.quoteRequired === true);
    check(`${at}: payload names both garments`, order?.product?.requestedGarments?.length === 2);
    check(`${at}: payload carries no color, print or blank they never chose`, order?.product?.garmentColor === "" && order?.product?.printLocations?.length === 0 && order?.product?.supplier?.catalogStyle === "Not selected");
    await page.close();
  }

  // ── Flow 3d: A HAT WITH A PRICE ─────────────────────────────────────────
  // Embroidered, one size, one price up to 5,000 stitches (lib/embroidery.ts). The shirt's
  // answers must not follow it, and must be back when the customer goes back.
  for (const viewport of [{ width: 1280, height: 1000 }, { width: 360, height: 800 }]) {
    const at = `hat at ${viewport.width}`;
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, "/", viewport);
    const color = (colorName) => ({
      ...CATALOG.products[0].colors[0],
      colorName,
      // A made-up blank: $6.18, and $5.77 from 144.
      sizes: [{ sku: `VC300A-${colorName}-One size`, sizeName: "One size", markedUpPrice: 6.18, priceByRow: { "1": 6.18, "144": 5.77, "2496": 5.36 }, isAvailable: true, outOfStock: false }],
    });
    const hat = { ...CATALOG.products[0], id: "hat", brandName: "Valucap", styleName: "VC300A", displayName: "Valucap VC300A", customerLabel: "Classic Dad Hat", customerCategory: "Dad Hats", catalogStyle: "VC300A", colors: [color("Black"), color("Navy")] };
    await page.route("**/api/ss-catalog*", (route) =>
      route.fulfill({ json: { ...CATALOG, products: [...CATALOG.products, hat] } })
    );
    const step = (n) => page.click(`nav[aria-label="Quote steps"] button:has-text("${n}")`);
    const bar = () => page.evaluate(() => document.querySelector("[data-estimate-bar]")?.innerText || "");

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await step("02");
    await page.waitForSelector("text=Garment Catalog");
    const teeBar = await bar();
    await page.click('button:text-is("Dad Hats")');
    await page.waitForSelector('[data-testid="embroidery-options"]');
    const printing = await page
      .locator('[data-testid="print-method"], h3:has-text("Ink Colors"), p:text-is("Print locations"), p:text-is("Current breakdown")')
      .count();
    check(`${at}: asks about embroidery and nothing about printing`, printing === 0, `${printing} printing questions`);
    check(`${at}: says the price includes $35 digitizing`, /Includes a one-time \$35\.00/.test(await page.innerText('[data-testid="digitizing-note"]')));

    const count = page.locator('label:has-text("How many do you need?") input');
    await count.fill("5");
    await page.waitForTimeout(200);
    check(`${at}: 5 is under the minimum of 6`, /starts at 6 pieces/.test(await page.innerText('[data-testid="apparel-minimum-notice"]')));
    await count.fill("12");
    await page.waitForTimeout(200);
    check(`${at}: 12 hats of a new design are $251.36`, /251\.36/.test(await bar()), await bar());
    const reorder = page.locator('[data-testid="embroidery-options"] input[type="checkbox"]');
    await reorder.check();
    await page.waitForTimeout(200);
    check(`${at}: a design we have stitched before is $35 less`, /216\.36/.test(await bar()) && /No digitizing charge/.test(await page.innerText('[data-testid="digitizing-note"]')), await bar());
    await reorder.uncheck();
    await page.click('button:text-is("Over 5,000 stitches")');
    await page.waitForTimeout(200);
    check(`${at}: over 5,000 stitches shows no price`, /We'll confirm your price/.test(await bar()) && !/\$\d/.test(await bar()), await bar());
    await page.click('button:text-is("Up to 5,000 stitches")');
    check(
      `${at}: fits the screen`,
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
    );

    await page.locator("input[type=date]").first().fill(NEED_BY);
    await step("03");
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-hat.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await step("04");
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await step("05");
    await page.waitForTimeout(400);
    const review = await reviewText(page);
    check(`${at}: review says embroidered and the total`, /Embroidered, up to 5,000 stitches/.test(review) && /251\.36/.test(review) && /one-time \$35\.00 digitizing/.test(review) && !/Ink Colors/.test(review), JSON.stringify(review.slice(0, 400)));
    await page.click('button:has-text("Request Quote")');
    await page.waitForSelector("text=Quote Number", { timeout: 8000 });
    const done = await page.evaluate(() => document.body.innerText);
    check(`${at}: confirmation repeats it, with no way to pay`, /Embroidered/.test(done) && /251\.36/.test(done) && /one-time \$35\.00 digitizing/.test(done) && !/pay now|pay deposit/i.test(done));
    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(`${at}: payload is embroidery, priced, never auto-billed`, order?.product?.printMethod === "EMBROIDERY" && order?.product?.printLocations?.join() === "Front" && order?.pricing?.total === 251.36 && order?.pricing?.setupTotal === 35 && order?.product?.embroideryRepeatDesign === false && !isStickerOrder(order));
    await page.close();

    // Back to the shirt: exactly the order it was.
    const again = await openPage({ catalogRequests: 0, quoteRaw: null }, "/", viewport);
    await again.route("**/api/ss-catalog*", (route) =>
      route.fulfill({ json: { ...CATALOG, products: [...CATALOG.products, hat] } })
    );
    await again.click("text=T-Shirts & Apparel");
    await again.waitForTimeout(600);
    await again.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await again.click('button:text-is("Dad Hats")');
    await again.waitForSelector('[data-testid="embroidery-options"]');
    await again.click('button:text-is("T-Shirts")');
    await again.waitForSelector("text=Print Method");
    const back = await again.evaluate(() => document.querySelector("[data-estimate-bar]")?.innerText || "");
    check(`${at}: going back to the shirt is the same shirt order`, back === teeBar, `${back} vs ${teeBar}`);
    await again.close();
  }

  // The way back: "Price it now" returns to that garment, priced.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);
    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.click('[data-testid="garment-request-extra"]');
    await page.waitForSelector('[data-testid="garment-request"]');
    check("quote-first: opened from a garment, it brings the garment", /2000/.test(await page.innerText('[data-testid="requested-garments"]')));
    await page.fill("#garment-search", "gildan 2000");
    await page.locator('button:has-text("Price it now")').click();
    await page.waitForSelector("text=Garment Catalog");
    const bar = await page.evaluate(() => document.querySelector("[data-estimate-bar]")?.innerText || "");
    check("quote-first: Price it now is back on the priced tee", /Basic Tee/.test(bar) && /\$\d/.test(bar), bar);
    await page.close();
  }

  // ── Flow 3b: THE HOODIE SPECIAL, past the count where regular is lower ─
  // With the S&S list DOWN, because it was on the day this was found: the
  // switch has to price the hoodie itself, never the printing alone. The
  // hoodie comes from our own route, so only that one request is answered.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);
    await page.route("**/api/ss-catalog*", (route) => {
      const style = new URL(route.request().url()).searchParams.get("style");
      const hoodie = {
        ...cutterBuckHoodieProduct(),
        customerLabel: "Stockholm Pullover Hoodie",
        customerCategory: "Hoodies",
      };
      route.fulfill({
        json:
          style === "MQK00107"
            ? { products: [hoodie] }
            : { products: [], error: "down" },
      });
    });

    await page.click('[data-testid="hoodie-special-ad"]');
    await page.click('[data-testid="hoodie-special-color-Black"]');
    const medium = page.locator('input[aria-label="Hoodie M quantity"]');
    await medium.fill("50");
    check(
      "hoodie special: no oversize back",
      (await page.getByText(/^Oversize Back/).count()) === 0
    );
    await page.waitForTimeout(200);
    check(
      "hoodie special: nothing about the regular price at 50",
      (await page.locator('[data-testid="hoodie-special-regular-lower"]').count()) === 0
    );
    await medium.fill("100");
    await page.waitForSelector('[data-testid="hoodie-special-take-regular"]:not([disabled])');
    await page.click('[data-testid="hoodie-special-take-regular"]');
    await page.waitForSelector("text=Garment Catalog");
    await page.waitForTimeout(400);

    const body = await page.evaluate(() => document.body.innerText);
    check(
      "hoodie special: the switch keeps the 100 hoodies",
      /100 × Stockholm Pullover Hoodie/.test(body)
    );
    check("hoodie special: the switch keeps the size", /M-100/.test(body));
    const garments = /Garments\s*\$([\d,]+\.\d{2})/.exec(body)?.[1] || "0";
    check(
      "hoodie special: the regular price includes the hoodies",
      Number(garments.replace(/,/g, "")) > 0,
      `garments $${garments}`
    );
    const bar = body.slice(Math.max(0, body.indexOf("100 × Stockholm")));
    const each = Number(/\$([\d.]+) each/.exec(bar)?.[1]);
    check(
      "hoodie special: and is lower than the special",
      each > 0 && each < 21,
      `$${each} each`
    );
    // Gabe, 2027-01-01: "Yes, add it". The special itself has no oversize back.
    const wideBack = page
      .locator("button[aria-pressed]")
      .filter({ hasText: /^Oversize Back/ })
      .first();
    check(
      "hoodie: a regular hoodie takes a $50 oversize back",
      /Over 12" wide[\s\S]*\$50\.00 a screen/.test(await wideBack.innerText())
    );
    await page.close();
  }

  // ── Flow 3c: S&S DOWN, a regular garment — no total, and it still sends ─
  // Live from 23 Nov to 29 Dec 2026: the feed answered 500, the printing
  // still added up, and 24 tees were offered at $137.11 with the shirts at
  // $0.00. Website and counter are the same page, so both are walked.
  for (const path of ["/", "/kiosk"]) {
    const where = path === "/" ? "website" : "kiosk";
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, path);
    await page.route("**/api/ss-catalog*", (route) =>
      route.fulfill({ status: 500, json: { products: [], error: "down" } })
    );
    const barText = () =>
      page.evaluate(
        () => document.querySelector("[data-estimate-bar]")?.innerText || ""
      );
    const DOLLARS = /\$\d/;

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.waitForSelector("text=Garment Catalog");
    await page.waitForTimeout(400);

    const bar = await barText();
    check(
      `S&S down, ${where}: the bar shows no total`,
      /We.ll confirm your price/i.test(bar) && !DOLLARS.test(bar),
      JSON.stringify(bar)
    );
    const summary = await page
      .locator('[data-testid="garment-unpriced"]')
      .first()
      .innerText()
      .catch(() => "");
    check(
      `S&S down, ${where}: the summary says the shop will reply with the price`,
      /reply with your full price/i.test(summary) && !DOLLARS.test(summary),
      JSON.stringify(summary)
    );

    await page.locator("input[type=date]").first().fill(NEED_BY);
    await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-shirt.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await page.click('nav[aria-label="Quote steps"] button:has-text("04")');
    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);

    const review = await reviewText(page);
    check(
      `S&S down, ${where}: the review step shows no total`,
      /We.ll confirm your price/i.test(review) && !DOLLARS.test(review),
      JSON.stringify(review.slice(0, 400))
    );

    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);
    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(`S&S down, ${where}: the order still goes in`, Boolean(order));
    check(
      `S&S down, ${where}: it is sent unpriced and marked`,
      order?.pricing?.total === 0 &&
        order?.pricing?.quoteRequired === true &&
        order?.pricing?.garmentCostMissing === true,
      JSON.stringify(order?.pricing)
    );
    const done = await page
      .locator('[data-testid="garment-unpriced"]')
      .allInnerTexts();
    check(
      `S&S down, ${where}: the confirmation shows no total`,
      done.length > 0 && !DOLLARS.test(done.join(" ")),
      JSON.stringify(done)
    );
    await page.close();
  }

  // ── Flow 3d: S&S DOWN, leaving the special by its plain link ──────────
  // That link lands on Garments with nothing priced, which is the same low
  // total by another door.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state);
    await page.route("**/api/ss-catalog*", (route) =>
      route.fulfill({ status: 500, json: { products: [], error: "down" } })
    );
    await page.click('[data-testid="hoodie-special-ad"]');
    await page.waitForSelector('[data-testid="hoodie-special-leave"]');
    const special = await page.evaluate(
      () => document.querySelector("[data-estimate-bar]")?.innerText || ""
    );
    check(
      "S&S down: the hoodie special keeps its price",
      /\$\d/.test(special),
      JSON.stringify(special)
    );
    await page.click('[data-testid="hoodie-special-leave"]');
    await page.waitForTimeout(900);
    const bar = await page.evaluate(
      () => document.querySelector("[data-estimate-bar]")?.innerText || ""
    );
    check(
      "S&S down: switching to a regular quote shows no low total",
      /We.ll confirm your price/i.test(bar) && !/\$\d/.test(bar),
      JSON.stringify(bar)
    );
    await page.close();
  }

  // ── Flow 4: KIOSK self-service — the consent and no-payment-link path ─
  // The kiosk breaks every one-browser-one-person assumption at once, so
  // its invariants are their own class: the newsletter box must arrive
  // unticked (consent typed by staff is nobody's consent), and the payload
  // must carry the kiosk marker the SERVER reads to withhold the payment
  // link. Both were verified by hand once; this keeps them verified.
  {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, "/kiosk");

    await page.click("text=Custom Stickers");
    await page.click('nav[aria-label="Quote steps"] button:has-text("02")');
    await page.locator("input[type=date]").first().fill(NEED_BY);
    await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "kiosk-art.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await page.click('nav[aria-label="Quote steps"] button:has-text("04")');

    const newsletterTicked = await page.evaluate(() =>
      [...document.querySelectorAll("input[type=checkbox]")].some(
        (box) =>
          box.checked &&
          /news|offer|newsletter/i.test(box.closest("label")?.textContent || "")
      )
    );
    check("kiosk: the newsletter box arrives unticked", !newsletterTicked);

    await page.locator("input[id*=ame], input[name*=ame]").first().fill("Walk-in Customer");
    await page.locator("input[type=email]").first().fill("walkin@example.com");
    await page.click('nav[aria-label="Quote steps"] button:has-text("05")');
    await page.waitForTimeout(400);
    check(
      "kiosk: no pay question, staff take it at the counter",
      (await page.locator("[data-pay-choice]").count()) === 0
    );
    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check("kiosk: payload captured", Boolean(order));
    if (order) {
      check(
        "kiosk: the payload carries the marker the server withholds the payment link on",
        order.kiosk?.mode === "self",
        JSON.stringify(order.kiosk)
      );
      check("kiosk: consent was not invented", order.customer?.newsletterOptIn === false);
      check("kiosk: still classifies as a sticker order", isStickerOrder(order));
    }
    await page.close();
  }

  // ── Flow 4b: 2,000 TEES GO TO THE SHOP, behind all three doors ────────
  // Gabe, 2027-01-02: "Yes to both" (lib/price-by-hand.ts). 1,999 has a total,
  // 2,000 has none, on the order page, the kiosk and the Pro Desk.
  for (const door of ["/", "/kiosk", "/kiosk/pro"]) {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, door);
    const pro = door === "/kiosk/pro";
    if (pro) {
      await page.route("**/api/kiosk-auth", (route) => route.fulfill({ json: { ok: true } }));
      await page.fill("#staff-name", "Smoke Staff");
      await page.fill("#staff-pin", "0000");
      await page.click('button:has-text("Start writing up")');
    }
    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    if (!pro) await page.click('button:has-text("02")');
    await page.waitForSelector("text=Garment Catalog");
    await page.click('button:has-text("Basic Tee")');
    const count = page.getByLabel("How many do you need?");
    const bar = () => page.evaluate(() => document.querySelector("[data-estimate-bar]")?.innerText || "");
    await count.fill("1999");
    await page.waitForTimeout(250);
    check(`2,000 tees ${door}: 1,999 shows a total`, /\$[\d,]+\.\d{2}/.test(await bar()), await bar());
    await count.fill("2000");
    await page.waitForTimeout(250);
    check(`2,000 tees ${door}: 2,000 shows none`, /We'll confirm your price/.test(await bar()) && !/\$\d/.test(await bar()), await bar());
    await page.close();
  }

  // ── Flow 4c: THE WHITE BASE ON A DARK TEE, behind all three doors ─────
  // Gabe, 2027-01-02: "not all 1 color images on a dark tee need an underbase.
  // That should be optional" (lib/white-base.ts). On by default, off side by
  // side, and the pick reaches the summary, the review and the payload.
  for (const door of ["/", "/kiosk", "/kiosk/pro"]) {
    const state = { catalogRequests: 0, quoteRaw: null };
    const pro = door === "/kiosk/pro";
    const page = await openPage(state, door, door === "/" ? { width: 360, height: 780 } : undefined);
    const tee = CATALOG.products[0];
    await page.route("**/api/ss-catalog*", (route) =>
      route.fulfill({
        json: {
          ...CATALOG,
          products: [{ ...tee, colors: [{ ...tee.colors[0], colorName: "Black", colorHex: "#000000" }, ...tee.colors] }],
        },
      })
    );
    const step = async (number) => {
      if (!pro) await page.click(`button:has-text("${number}")`);
    };
    if (pro) {
      await page.route("**/api/kiosk-auth", (route) => route.fulfill({ json: { ok: true } }));
      await page.fill("#staff-name", "Smoke Staff");
      await page.fill("#staff-pin", "0000");
      await page.click('button:has-text("Start writing up")');
    }
    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await step("02");
    await page.waitForSelector("text=Garment Catalog");
    await page.click('button:has-text("Basic Tee")');

    const base = (placement) => page.locator(`[data-testid="white-base"][data-placement="${placement}"]`);
    const total = async () => {
      await page.waitForTimeout(250);
      return moneyIn(await page.locator("[data-estimate-bar] .sr-only").first().innerText())[0];
    };
    check(
      `white base ${door}: starts on, in plain words`,
      (await base("Front").locator('button[aria-pressed="true"]').innerText()) === "White base" &&
        /Dark or muted ink can go without it/.test(await base("Front").innerText())
    );
    const on = await total();
    await base("Front").locator("button", { hasText: "No white base" }).click();
    const off = await total();
    check(`white base ${door}: off takes a screen and a color off 24`, Math.abs(on - off - 39.16) < 0.005, `${on} ${off}`);

    const count = page.getByLabel("How many do you need?");
    await count.fill("12");
    await page.waitForTimeout(250);
    check(`white base ${door}: 12 is enough with it off`, (await page.locator('[data-testid="apparel-minimum-notice"]').count()) === 0);
    await base("Front").locator("button").first().click();
    await page.waitForTimeout(250);
    check(
      `white base ${door}: on, 12 is told why 24 and how to keep 12`,
      /starts at 24 pieces.*turn off the white base \(12 minimum\)/.test(await page.innerText('[data-testid="apparel-minimum-notice"]'))
    );
    await base("Front").locator("button", { hasText: "No white base" }).click();
    await count.fill("24");

    await page.locator("button[aria-pressed]").filter({ hasText: /^Back/ }).first().click();
    const inks = (placement) =>
      page.locator(`h3:text-is("Ink colors — ${placement}")`).locator("xpath=..");
    // Said per placement, so the art's own color count does not move them.
    for (const placement of ["Front", "Back"]) await inks(placement).getByRole("button", { name: "1 color", exact: true }).click();
    check(`white base ${door}: the back is its own choice`, (await base("Back").locator('button[aria-pressed="true"]').innerText()) === "White base");
    await inks("Back").getByRole("button", { name: "2 colors", exact: true }).click();
    await page.waitForTimeout(150);
    check(`white base ${door}: no choice for 2 colors`, (await base("Back").count()) === 0);
    await inks("Back").getByRole("button", { name: "1 color", exact: true }).click();
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    check(`white base ${door}: nothing runs off the side`, wide <= 1, `${wide}px`);

    await page.locator("input[type=date]").first().fill(NEED_BY);
    await step("03");
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-base.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await step("04");
    await page.locator("input[id*=ame]:not(#staff-name), input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await step("05");
    await page.waitForTimeout(400);
    const said = "Front 1 color, no white base · Back 1 color + white base";
    check(`white base ${door}: the review says each side`, (await reviewText(page)).includes(said));
    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);
    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(
      `white base ${door}: the shop gets the pick and three screens`,
      order?.product?.inkColors === said &&
        order?.product?.whiteBase === "Front: NO · Back: yes" &&
        order?.pricing?.setupTotal === 75,
      JSON.stringify([order?.product?.inkColors, order?.product?.whiteBase, order?.pricing?.setupTotal])
    );
    await page.close();
  }

  // ── Flow 5: DTF on the order page, the counter kiosk and the Pro Desk ──
  // One form behind three doors (Gabe, 2026-12-29: DTF in the quoting app,
  // the kiosk and Pro Desk). 24 tees, left chest plus full back, submitted
  // through each: the same two prints, the same setup, no payment link. The
  // staff PIN check is stubbed; no real PIN is in this file or needed.
  for (const door of ["/", "/kiosk", "/kiosk/pro"]) {
    const state = { catalogRequests: 0, quoteRaw: null };
    const page = await openPage(state, door);
    const pro = door === "/kiosk/pro";
    const step = async (number) => {
      if (!pro) await page.click(`button:has-text("${number}")`);
    };

    if (pro) {
      await page.route("**/api/kiosk-auth", (route) => route.fulfill({ json: { ok: true } }));
      await page.fill("#staff-name", "Smoke Staff");
      await page.fill("#staff-pin", "0000");
      await page.click('button:has-text("Start writing up")');
    }

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await step("02");
    await page.waitForSelector("text=Garment Catalog");
    await page.click('button:has-text("Basic Tee")');
    await page.locator('[data-testid="print-method"] button', { hasText: "DTF transfer" }).click();
    for (const placement of [/^Left Chest/, /^Back/]) {
      await page.locator("button[aria-pressed]").filter({ hasText: placement }).first().click();
    }
    const sizes = await page.locator('[data-testid="dtf-sizes"]').innerText();
    check(
      `dtf ${door}: asks for a size per print, each in its price band`,
      /Left Chest/.test(sizes) && /up to 16 sq in/.test(sizes) && /101 to 154 sq in/.test(sizes),
      JSON.stringify(sizes)
    );
    check(
      `dtf ${door}: the ink question is gone`,
      (await page.locator("h3", { hasText: "Ink Colors" }).count()) === 0
    );

    await page.locator("input[type=date]").first().fill(NEED_BY);
    await step("03");
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-dtf.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await step("04");
    await page.locator("input[id*=ame]:not(#staff-name), input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await step("05");
    await page.waitForTimeout(400);

    const review = await reviewText(page);
    check(
      `dtf ${door}: the review names both print sizes`,
      review.includes('Left Chest 4" x 4", Back 11" x 14"'),
      JSON.stringify(review.slice(0, 400))
    );
    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(`dtf ${door}: payload captured`, Boolean(order));
    if (order) {
      const pricing = order.pricing || {};
      check(`dtf ${door}: the shop is told it is DTF`, order.product?.printMethod === "DTF");
      // 24 x ($3.09 + $15.19), and two images' setup at a flat $20.
      check(
        `dtf ${door}: prints and setup at the table`,
        pricing.printTotal === 438.72 && pricing.setupTotal === 40,
        JSON.stringify([pricing.printTotal, pricing.setupTotal])
      );
      check(
        `dtf ${door}: the total is its parts`,
        pricing.garmentTotal > 0 &&
          Math.abs(pricing.total - pricing.garmentTotal - pricing.printTotal - pricing.setupTotal) < 0.005,
        JSON.stringify([pricing.garmentTotal, pricing.total])
      );
      check(`dtf ${door}: never auto-bills`, !isStickerOrder(order));
      check(
        `dtf ${door}: the kiosk marker`,
        order.kiosk?.mode === (door === "/" ? undefined : pro ? "staff" : "self"),
        JSON.stringify(order.kiosk)
      );
    }
    await page.close();
  }

  // ── Flow 5b: OVERSIZE FRONT AND AN INK CHANGE, behind the same three doors ─
  // Gabe, 2027-01-01: $50 oversize screens, $30 an ink change, flat. What only
  // a browser can prove: both can be picked, both show in the summary, and the
  // same two figures ride the payload from the order page, kiosk and Pro Desk.
  for (const door of ["/", "/kiosk", "/kiosk/pro"]) {
    const state = { catalogRequests: 0, quoteRaw: null };
    const pro = door === "/kiosk/pro";
    const page = await openPage(
      state,
      door,
      door === "/" ? { width: 360, height: 780 } : undefined
    );
    const step = async (number) => {
      if (!pro) await page.click(`button:has-text("${number}")`);
    };

    if (pro) {
      await page.route("**/api/kiosk-auth", (route) => route.fulfill({ json: { ok: true } }));
      await page.fill("#staff-name", "Smoke Staff");
      await page.fill("#staff-pin", "0000");
      await page.click('button:has-text("Start writing up")');
    }

    await page.click("text=T-Shirts & Apparel");
    await page.waitForTimeout(600);
    await step("02");
    await page.waitForSelector("text=Garment Catalog");
    await page.click('button:has-text("Basic Tee")');
    const oversize = page
      .locator("button[aria-pressed]")
      .filter({ hasText: /^Oversize Front/ })
      .first();
    check(
      `fees ${door}: the oversize card names its screen price`,
      /\$50\.00 a screen/.test(await oversize.innerText())
    );
    await oversize.click();
    const oversizeBack = page
      .locator("button[aria-pressed]")
      .filter({ hasText: /^Oversize Back/ })
      .first();
    check(
      `fees ${door}: the oversize back names the same price`,
      /\$50\.00 a screen/.test(await oversizeBack.innerText())
    );
    await oversizeBack.click();
    for (const arm of ["Left", "Right"]) {
      const sleeve = page
        .locator("button[aria-pressed]")
        .filter({ hasText: new RegExp(`^${arm} Sleeve`) })
        .first();
      check(
        `fees ${door}: the ${arm.toLowerCase()} sleeve names what it adds`,
        /\$1\.03 a shirt/.test(await sleeve.innerText())
      );
      await sleeve.click();
    }
    const changes = page.locator('[data-testid="ink-changes"]');
    check(`fees ${door}: ink changes start at none`, /\$30\.00/.test(await changes.innerText()) &&
      (await changes.locator('button[aria-pressed="true"]').innerText()) === "None");
    await changes.locator("button", { hasText: "1 ink change" }).click();
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    check(`fees ${door}: nothing runs off the side`, wide <= 1, `${wide}px`);

    await page.locator("input[type=date]").first().fill(NEED_BY);
    await step("03");
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "smoke-fees.png",
      mimeType: "image/png",
      buffer: await makePng(page),
    });
    await page.waitForTimeout(900);
    await step("04");
    await page.locator("input[id*=ame]:not(#staff-name), input[name*=ame]").first().fill("Smoke Test");
    await page.locator("input[type=email]").first().fill("smoke@example.com");
    await step("05");
    await page.waitForTimeout(400);
    await page.click('button:has-text("Request Quote")');
    await page.waitForTimeout(1500);

    const order = JSON.parse(formField(state.quoteRaw || "", "order") || "null");
    check(`fees ${door}: payload captured`, Boolean(order));
    if (order) {
      const pricing = order.pricing || {};
      check(
        `fees ${door}: both oversize placements and both sleeves`,
        JSON.stringify(order.product?.printLocations) ===
          '["Oversize Front","Oversize Back","Left Sleeve","Right Sleeve"]' && pricing.sleeveExtraUnit === 2.06,
        JSON.stringify(order.product?.printLocations)
      );
      check(
        `fees ${door}: $50 a screen and $30 for the ink change`,
        pricing.setupTotal === (2 * 50 + 2 * 25) * pricing.inkColorCount &&
          pricing.inkChangeTotal === 30,
        JSON.stringify([pricing.inkColorCount, pricing.setupTotal, pricing.inkChangeTotal])
      );
      check(
        `fees ${door}: the total is its parts`,
        Math.abs(
          pricing.total -
            pricing.garmentTotal -
            pricing.printTotal -
            pricing.setupTotal -
            pricing.inkChangeTotal
        ) < 0.005,
        JSON.stringify(pricing.total)
      );
      check(
        `fees ${door}: the shop reads the ink change`,
        /1 ink change/.test(order.product?.inkColors || ""),
        order.product?.inkColors
      );
      check(`fees ${door}: never auto-bills`, !isStickerOrder(order));
    }
    await page.close();
  }

  // ── Flow: THE DEALS PAGE — what a set price leaves out ─────────────────
  for (const viewport of [{ width: 1280, height: 1000 }, { width: 360, height: 800 }]) {
    const at = `deals page at ${viewport.width}`;
    const page = await openPage({ catalogRequests: 0, quoteRaw: null }, "/deals", viewport);
    for (const [id, price] of [["beanies-12", "$109.80"], ["hats-12", "$159.72"]]) {
      const card = await page.innerText(`[data-testid="deal-${id}"]`);
      check(`${at}: ${id} says digitizing is extra`, card.includes(price) && /Digitizing is extra: \$35\.00 one time for a new design/.test(card) && /Ordering opens soon/.test(card), card);
    }
    check(`${at}: the tee deals are gone`, (await page.locator('[data-testid^="deal-tees-"]').count()) === 0 && !/130\.32|187\.68|264\.24/.test(await page.innerText("main")));
    check(`${at}: only those two do`, (await page.locator('[data-testid="deal-extra"]').count()) === 2);
    check(`${at}: fits the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.close();
  }

  // ── Flow: OFFERS — the deals strip, the upsells, the lower-cost rows ───
  // Gabe, 2026-12-30: "can we better display the offers?" The unit suite
  // proves each row's arithmetic; only a browser can prove the button does
  // what the row says. So press every one, on a phone and on a desktop, and
  // hold the estimate bar to the figure the row showed.
  for (const viewport of [
    { width: 360, height: 780 },
    { width: 1300, height: 1600 },
  ]) {
    const at = `offers ${viewport.width}px`;
    const tee = CATALOG.products[0];
    // A second tee in the same colour, dearer, so the upgrade row shows.
    const softTee = {
      ...tee,
      id: "NL3600",
      customerLabel: "Soft Cotton Tee",
      displayName: "Soft Cotton Tee",
      catalogStyle: "NL3600",
      colors: tee.colors.map((color) => ({
        ...color,
        sizes: color.sizes.map((size) => ({
          ...size,
          sku: "SOFT-M",
          markedUpPrice: 18.4,
          priceByRow: { 1: 18.4, 144: 17.8, 2496: 17.1 },
        })),
      })),
    };
    const newState = () => ({
      catalogRequests: 0,
      quoteRaw: null,
      catalog: { products: [tee, softTee] },
    });
    const bar = async (page) =>
      moneyIn(await page.locator("[data-estimate-bar] .sr-only").first().innerText())[0];
    const fits = (page) =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    // The strip, and one deal started from it.
    {
      const page = await openPage(newState(), "/", viewport);
      const cards = page.locator('[data-testid="deal-strip"] button');
      check(`${at}: the first screen lists the sticker deal and no tee deal`, (await cards.count()) === 1 && !/tees/i.test(await page.innerText('[data-testid="deal-strip"]')));
      check(`${at}: the page has no sideways scroll`, await fits(page));
      check(
        `${at}: there is a way to the deals page`,
        (await page.locator('a[href="/deals"]').count()) >= 1
      );
      await page.click('[data-testid="deal-strip-stickers-50"]');
      await page.waitForSelector('[data-testid="sticker-deal-active"]');
      // $25.00 and 6.25% tax.
      check(`${at}: the sticker deal opens at its price`, (await bar(page)) === 26.56);
      check(
        `${at}: on a deal, nothing else is pushed`,
        (await page.locator('[data-testid="order-offers"]').count()) === 0
      );
      await page.close();
    }

    const orders = [
      { name: "25 stickers", path: "/?start=stickers", input: "#sticker-quantity", value: "25" },
      { name: "5 yard signs", path: "/?start=signs", input: "#sign-quantity", value: "5" },
      { name: "a banner", path: "/?start=banners" },
      { name: "24 tees", path: "/?start=apparel" },
    ];

    for (const order of orders) {
      const open = async () => {
        const page = await openPage(newState(), order.path, viewport);
        if (order.input) {
          await page.fill(order.input, order.value);
          await page.locator(order.input).blur();
        }
        await page.waitForSelector('[data-testid="order-offers"]');
        // Lower-cost rows sit behind a closed heading.
        const summary = page.locator('[data-testid="order-offers"] summary');
        if (await summary.count()) await summary.click();
        return page;
      };

      const first = await open();
      const ids = await first
        .locator('[data-testid="order-offers"] li:has(button)')
        .evaluateAll((rows) => rows.map((row) => row.dataset.testid));
      check(`${at}: ${order.name} has offers to press`, ids.length > 0);
      check(`${at}: ${order.name} fits the screen`, await fits(first));

      // Passed over: "No thanks" clears the upsells and the total stays put.
      const untouched = await bar(first);
      const noThanks = first.locator('button:has-text("No thanks")');
      if (await noThanks.count()) {
        await noThanks.click();
        check(`${at}: ${order.name}, declined, costs the same`, (await bar(first)) === untouched);
        check(
          `${at}: ${order.name}, declined, the upsells are gone`,
          (await first.locator('h3:has-text("Worth adding?")').count()) === 0
        );
      }
      await first.close();

      for (const id of ids) {
        const page = await open();
        const row = page.locator(`[data-testid="${id}"]`);
        const shown = await row.locator('[data-testid="offer-delta"]').innerText();
        const delta = (moneyIn(shown)[0] ?? 0) * (shown.includes("−") ? -1 : 1);
        const before = await bar(page);
        await row.locator("button").click();
        await page.waitForTimeout(250);
        const after = await bar(page);
        check(
          `${at}: ${order.name}, ${id} moves the total by exactly what it says`,
          Math.abs(after - before - delta) < 0.006,
          `$${before} to $${after}, row says ${shown}`
        );
        await page.close();
      }
    }

    // ── An old link to an ended tee deal ──
    // Gabe, 2027-01-02: "End them in the test." It opens the ordinary tee
    // order, at the ordinary price.
    {
      const plain = await openPage(newState(), "/?start=apparel", viewport);
      await plain.waitForSelector("text=Garment Catalog");
      await plain.waitForSelector('[data-testid="order-offers"]');
      const price = await bar(plain);
      await plain.close();
      for (const start of ["tees-12-1c", "tees-24-1c", "tees-24-2c"]) {
        const page = await openPage(newState(), `/?start=${start}`, viewport);
        await page.waitForSelector("text=Garment Catalog");
        await page.waitForSelector('[data-testid="order-offers"]');
        check(`${at}: an old ${start} link opens the ordinary tee order`, (await bar(page)) === price, `$${await bar(page)} vs $${price}`);
        check(`${at}: ${start} shows no deal`, (await page.locator('[data-testid="tee-deal-active"], [data-testid="offer-tee_deal"]').count()) === 0);
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`\n${failures} smoke check(s) failed`);
  process.exit(1);
}
console.log("\nsmoke: all checks passed");
