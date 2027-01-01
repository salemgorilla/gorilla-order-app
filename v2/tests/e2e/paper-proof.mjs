/**
 * Browser check for the paper proof — the wiring the unit suite cannot see.
 *
 * The unit tests hold the numbers, the words and the payload; THIS drives the
 * real page: upload a file on a paper business card, rack card and postcard,
 * at 1280 and 360 pixels, tap Wide and Tall, add a back file, zoom a corner,
 * and submit with /api/quote STUBBED — then read the multipart body the browser
 * actually sent.
 *
 * NEVER A REAL QUOTE. AGENTS.md invariant 3: a real submit emails the shop and
 * files a Printavo quote. `**\/api/quote` is fulfilled here and never reaches
 * the server, and every flow asserts the stub caught exactly one request.
 *
 * Runs against a served app:   npm run test:e2e:paper   (tsx, for the lib imports)
 *   SMOKE_URL        target origin        (default http://localhost:3100)
 *   SMOKE_CHROMIUM   chromium executable  (default: playwright's own)
 *   PROOF_NO_SANDBOX set to 1 when running as root
 *   PROOF_SHOTS      a directory: screenshots of the proof are written there
 *   PROOF_WIDTHS     "1280,360" by default; one width is enough to re-check a fix
 */

import { chromium } from "playwright";

import { buildQuoteEmail } from "../../lib/email";
import { cleanPaperProofOrder, sanitizePaperProof } from "../../lib/paper-proof-payload";
import { paperQuoteOrder, paperSpecFromProduct } from "../../lib/paper";
import { buildPrintavoQuotePlan } from "../../lib/printavo";
import { isStickerOrder } from "../../lib/sticker-repricing";

const BASE = process.env.SMOKE_URL || "http://localhost:3100";
const SHOTS = process.env.PROOF_SHOTS || "";

/** Always legal on the slow lane, whatever day this runs. */
const NEED_BY = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const QUOTE_RESPONSE = {
  success: true,
  message: "Quote received by Gorilla Printing.",
  quoteNumber: "GS-PROOF-STUB",
  receivedAt: new Date().toISOString(),
  quote: {},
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

/** The multipart body as parts, by name. Latin-1 keeps every byte, so sizes are exact. */
function parseMultipart(buffer, contentType) {
  const boundary = /boundary=([^;]+)/.exec(contentType)?.[1];
  if (!boundary) return [];
  const parts = [];

  for (const chunk of buffer.toString("latin1").split(`--${boundary}`)) {
    const split = chunk.indexOf("\r\n\r\n");
    const name = /name="([^"]+)"/.exec(chunk.slice(0, split))?.[1];
    if (split < 0 || !name) continue;
    parts.push({
      name,
      filename: /filename="([^"]*)"/.exec(chunk.slice(0, split))?.[1] ?? null,
      body: chunk.slice(split + 4).replace(/\r\n$/, ""),
    });
  }

  return parts;
}

const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: process.env.PROOF_NO_SANDBOX ? ["--no-sandbox"] : [],
});

/** A fresh page with every edge that could reach a real system stubbed. */
async function openPage(width) {
  const state = { quotes: [], errors: [] };
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 } });
  const page = await context.newPage();

  await page.route("**/api/quote", (route) => {
    const request = route.request();
    state.quotes.push({ contentType: request.headers()["content-type"] || "", body: request.postDataBuffer() });
    route.fulfill({ json: QUOTE_RESPONSE });
  });
  // The blob upload failing is the path the submit must survive: the file then
  // rides in the request itself, which is what the assertions below read.
  await page.route("**/api/artwork-upload", (route) => route.abort());
  await page.route("**blob.vercel-storage.com/**", (route) => route.abort());
  await page.route("**/api/ss-catalog*", (route) => route.fulfill({ json: { products: [] } }));
  await page.route("**/api/press", (route) => route.fulfill({ json: {} }));
  page.on("pageerror", (error) => state.errors.push(String(error)));

  await page.goto(BASE, { waitUntil: "networkidle" });
  return { page, context, state };
}

/** A real decodable PNG of an exact size, drawn in the page. */
async function png(page, w, h, { color = "#1b5e20", text = "GORILLA", edge = true } = {}) {
  const base64 = await page.evaluate(
    ({ w, h, color, text, edge }) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, w, h);
      x.fillStyle = color;
      if (edge) x.fillRect(0, 0, w, h);
      else x.fillRect(w * 0.12, h * 0.12, w * 0.76, h * 0.76);
      x.fillStyle = "#ffffff";
      x.font = `bold ${Math.round(Math.min(w, h) * 0.14)}px sans-serif`;
      x.textAlign = "center";
      x.fillText(text, w / 2, h / 2);
      return c.toDataURL("image/png").split(",")[1];
    },
    { w, h, color, text, edge }
  );
  return Buffer.from(base64, "base64");
}

const file = (name, buffer, mimeType = "image/png") => ({ name, mimeType, buffer });

async function startPaper(page, product, size) {
  await page.getByRole("button", { name: /^Paper Printing/ }).click();
  await page.getByRole("button", { name: /Continue to details/ }).click();
  await page.getByRole("button", { name: product, exact: true }).click();
  if (size) await page.getByRole("button", { name: size, exact: true }).click();
  await page.locator("input[type=date]").first().fill(NEED_BY);
}

async function toArtwork(page) {
  await page.getByRole("button", { name: /Continue to artwork/ }).click();
}

/** The one proof card that is on screen: the other copy is display:none. */
const CARD = '[data-testid="paper-proof"], [data-testid="paper-proof-phone"]';
const visibleCard = (page) => page.locator(CARD).locator("visible=true");

async function rows(card) {
  return card.locator("[data-check]").evaluateAll((els) => els.map((el) => el.getAttribute("data-check")));
}

async function pressed(card, name) {
  return (await card.getByRole("button", { name, exact: true }).getAttribute("aria-pressed")) === "true";
}

/**
 * The card, clipped out of a full-page capture. An element screenshot scrolls
 * the card into view, and the sticky estimate bar then lies across its top.
 */
async function shot(card, name) {
  if (!SHOTS) return;
  const page = card.page();
  const box = await card.boundingBox();
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  // From the top of the page: scrolled, the sticky bar sits wherever the
  // viewport happens to be and a full-page capture lays it across the card.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `${SHOTS}/${name}.png`,
    fullPage: true,
    clip: { x: box.x + scroll.x, y: box.y + scroll.y, width: box.width, height: box.height },
  });
}

/** The pixel size of a PNG, from its header, and its first bytes as a check it is one. */
function pngInfo(part) {
  const bytes = Buffer.from(part.body, "latin1");
  const isPng = bytes.length > 24 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return { isPng, w: isPng ? bytes.readUInt32BE(16) : 0, h: isPng ? bytes.readUInt32BE(20) : 0, size: bytes.length, bytes };
}

async function saveProof(part, name) {
  if (SHOTS && part) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(`${SHOTS}/${name}.png`, pngInfo(part).bytes);
  }
}

const SHOP_EMAIL = "quote@gorillasalem.com";

/** The four ways to send a side with no file: the group for one side, and a choice in it. */
const asks = (card, word) => card.getByRole("group", { name: `How will you send your ${word}?` });
const choose = (card, word, label) => asks(card, word).getByRole("button", { name: label, exact: true });

const UPLOAD = "Upload it here";
const EMAIL = "I'll email it or send a link";
const LATER = "I'll send it later";
const OTHER = "I have a different file type or size and will send it separately";

/** Contact details, review, and the stubbed submit. Returns the parts the browser sent. */
async function submit(page, state) {
  await page.getByRole("button", { name: /Continue to contact/ }).click();
  await page.locator("input[id*=ame], input[name*=ame]").first().fill("Proof Test");
  await page.locator("input[type=email]").first().fill("proof@example.com");
  await page.getByRole("button", { name: /Continue to review/ }).click();
  await page.waitForTimeout(300);

  const review = visibleCard(page);
  const onReview = await review.count();

  await page.getByRole("button", { name: "Request quote" }).click();
  await page.waitForTimeout(1800);

  return { onReview, parts: state.quotes.length ? parseMultipart(state.quotes[0].body, state.quotes[0].contentType) : [] };
}

const orderOf = (parts) => JSON.parse(parts.find((part) => part.name === "order")?.body ?? "null");

/**
 * What the SERVER would keep of the browser's proof, and the classifiers' verdict on the order.
 * `pending` is whether the customer said a side's art is still to come: then the shop email's
 * subject says ART PENDING and the Printavo quote carries #ArtPending, and otherwise neither does.
 */
function contract(label, order, pending = false) {
  const spec = paperSpecFromProduct(order.product);
  const clean = sanitizePaperProof(order.paperProof, spec);

  // The order as the route would hand it to the builders, and what the shop would see.
  const seen = cleanPaperProofOrder(paperQuoteOrder(order));
  const subject = buildQuoteEmail({ quoteNumber: "GS-E2E", receivedAt: new Date().toISOString(), order: seen, artworkAnalysis: null }).subject;
  const tags = buildPrintavoQuotePlan({ quoteNumber: "GS-E2E", order: seen, artworkAnalysis: null }).tags;
  check(
    `${label}: ${pending ? "the shop is told the art is pending, in the subject and the tag" : "no art-pending flag in the subject or the tags"}`,
    /^NEED TO QUOTE — /.test(subject) && /ART PENDING/.test(subject) === pending && tags.includes("#ArtPending") === pending,
    `${subject} | ${tags.join(" ")}`
  );

  check(`${label}: the server keeps the browser's proof exactly as sent (nothing dropped, nothing invented)`, JSON.stringify(clean) === JSON.stringify(order.paperProof), JSON.stringify(order.paperProof));
  check(`${label}: still a paper order, NOT a sticker order, to the real isStickerOrder()`, isStickerOrder(order) === false);
  check(`${label}: product.type stays "Paper Printing"`, order.product?.type === "Paper Printing");
  check(`${label}: no supplier, garmentType or signType on the product`, !("supplier" in order.product) && !("garmentType" in order.product) && !("signType" in order.product));
  check(`${label}: the proof is a sibling of artwork, never inside product`, "paperProof" in order && !("paperProof" in order.product) && "artwork" in order);
  check(`${label}: no money rides the payload`, order.pricing?.total === 0 && order.pricing?.quoteRequired === true && order.discount === null);
}

try {
  for (const width of (process.env.PROOF_WIDTHS || "1280,360").split(",").map(Number)) {
    const at = `${width}px`;

    // ── The upload tips are still the sticker ones for stickers ────────────
    {
      const { page, context } = await openPage(width);
      await page.click("text=Custom Stickers");
      await page.click('nav[aria-label="Quote steps"] button:has-text("03")');
      const text = await page.locator("body").innerText();
      check(`${at} stickers: the upload tips keep the die-cut line and the white vinyl, exactly as before`, /CUT LINE/.test(text) && /#FF00FF/.test(text) && /Stickers print on white vinyl/.test(text) && !/SAFE AREA/.test(text));
      await context.close();
    }

    // ── Business card: upload, wide and tall, a back file, zoom, submit ────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Business Cards");

      let card = visibleCard(page);
      check(`${at} card: the proof is on the details step with nothing uploaded`, (await card.count()) === 1);
      check(`${at} card: a business card starts Wide`, (await pressed(card, "Wide")) && !(await pressed(card, "Tall")));
      check(`${at} card: the empty template says there is no artwork yet`, (await card.innerText()).includes("No artwork yet"));
      check(`${at} card: Finished 3.5" x 2" · bleed 1/16"`, (await card.getByTestId("paper-proof-spec").innerText()) === 'Finished 3.5" x 2" · bleed 1/16"');
      check(`${at} card: "Same price either way." sits under the Wide / Tall chips`, (await card.innerText()).split("Same price either way.").length === 2);
      check(`${at} card: with nothing on it, only the front asks how it will be sent`, (await asks(card, "front art").count()) === 1 && (await asks(card, "back art").count()) === 0);
      check(`${at} card: Upload it here is the one chosen`, (await choose(card, "front art", UPLOAD).getAttribute("aria-pressed")) === "true");

      await toArtwork(page);
      const inputs = page.locator('input[type="file"]');

      check(`${at} artwork: exactly one proof card is visible (phone copy or aside copy, never both)`, (await visibleCard(page).count()) === 1);
      check(`${at} artwork: the paper spec rows replace the die-cut and white-vinyl rows`, /BLEED/.test(await page.locator("body").innerText()) && !/Stickers print on white vinyl/.test(await page.locator("body").innerText()));

      // Art exactly at the cut size: sharp, right shape, but nothing past the cut.
      await inputs.nth(0).setInputFiles(file("card-trim.png", await png(page, 1050, 600)));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      let got = await rows(card);
      check(`${at} 1050x600: sharp, matches the cut size, stops at the cut line`, ["sharp", "match-trim", "stops-at-cut"].every((code) => got.includes(code)), got.join());
      check(`${at} 1050x600: the back is a printed back with no file, so it is noted`, got.includes("no-back"));
      check(`${at} 1050x600: the layout follows the art, and says so`, (await pressed(card, "Wide")) && (await card.innerText()).includes("Matched to the shape of your art."));
      check(`${at} 1050x600: the picture is drawn in the SVG`, (await card.locator("svg image").count()) === 1);
      await shot(card, `bc-trim-${width}`);

      // Tall by hand: the same file is now the wrong shape.
      await card.getByRole("button", { name: "Tall", exact: true }).click();
      card = visibleCard(page);
      got = await rows(card);
      check(`${at} Tall: pressed, the "matched to your art" line goes, the spec row turns`, (await pressed(card, "Tall")) && !(await card.innerText()).includes("Matched to the shape") && (await card.getByTestId("paper-proof-spec").innerText()).includes('2" x 3.5"'));
      check(`${at} Tall: the wide art is now a different shape, shown filling the card`, got.includes("mismatch") && !got.includes("stops-at-cut"), got.join());
      await shot(card, `bc-pinned-tall-${width}`);

      // A new file is a new question: the layout follows the art again.
      await inputs.nth(0).setInputFiles(file("card-bleed.png", await png(page, 1088, 638)));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      got = await rows(card);
      check(`${at} 1088x638: a new file clears the pin; reaches the edge, right shape with bleed`, (await pressed(card, "Wide")) && ["sharp", "match-bleed", "reaches"].every((code) => got.includes(code)), got.join());

      // A back file, optional, on its own box.
      check(`${at} back: the optional back box is offered while the back prints`, (await page.getByTestId("paper-back-upload").count()) === 1);
      await inputs.nth(1).setInputFiles(file("card-back.png", await png(page, 1088, 638, { color: "#222222", text: "BACK" })));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      got = await rows(card);
      check(`${at} back: the "back not added" note is gone once a back is added`, !got.includes("no-back"), got.join());
      await card.getByRole("button", { name: "Back", exact: true }).click();
      card = visibleCard(page);
      check(`${at} back: the drawing switches to the back`, /back art/.test((await card.getByTestId("paper-proof-sheet").getAttribute("aria-label")) || ""));
      await shot(card, `bc-back-tab-${width}`);
      await card.getByRole("button", { name: "Front", exact: true }).click();

      // Zoom a corner.
      card = visibleCard(page);
      const before = await card.getByTestId("paper-proof-sheet").getAttribute("viewBox");
      await card.getByRole("button", { name: "Zoom in on a corner" }).click();
      card = visibleCard(page);
      const zoomed = await card.getByTestId("paper-proof-sheet").getAttribute("viewBox");
      check(`${at} zoom: the same drawing, cropped to a corner`, before !== zoomed && (await card.getByRole("button", { name: "Bottom right", exact: true }).count()) === 1, `${before} -> ${zoomed}`);
      await card.getByRole("button", { name: "Bottom right", exact: true }).click();
      await shot(visibleCard(page), `bc-zoom-${width}`);
      await visibleCard(page).getByRole("button", { name: /Show the whole business card/ }).click();

      // The step bar and Continue never block on the proof: advisory only.
      const { onReview, parts } = await submit(page, state);
      check(`${at} review: the proof is on the review step too`, onReview === 1);
      check(`${at} submit: the stub caught exactly one request, and nothing real was sent`, state.quotes.length === 1);

      const order = orderOf(parts);
      check(`${at} submit: the order rides the multipart body`, Boolean(order));
      if (order) {
        const proof = order.paperProof;
        contract(`${at} business card`, order);
        check(`${at} submit: paperProof carries the layout, why, and the template`, proof?.layout === "wide" && proof?.layoutBy === "art" && proof?.templateId === "business-cards-3.5x2-wide");
        check(`${at} submit: front 1088x638 read as bleed, 300 ppi, with its codes`, proof?.sides?.[0]?.fit === "bleed" && proof?.sides?.[0]?.ppi === 300 && proof?.sides?.[0]?.px?.w === 1088);
        check(`${at} submit: both sides are in the proof`, proof?.sides?.map((side) => side.side).join() === "front,back");
        check(`${at} submit: the proof holds codes and numbers only (no file name, no URL)`, !/card-bleed|card-back|blob:|\.png/.test(JSON.stringify(proof)));
      }

      const names = parts.map((part) => part.name);
      check(`${at} submit: artwork:order is in the body (the front)`, names.includes("artwork:order"));
      check(`${at} submit: artwork:back is in the body (the back)`, names.includes("artwork:back"), names.join());
      check(`${at} submit: the back's file name is the back's`, parts.find((part) => part.name === "artwork:back")?.filename === "card-back.png");

      // The picture the shop receives: one PNG per drawn side, on the existing proof: parts.
      const frontProof = parts.find((part) => part.name === "proof:front");
      const backProof = parts.find((part) => part.name === "proof:back");
      const front = frontProof && pngInfo(frontProof);
      const back = backProof && pngInfo(backProof);
      check(`${at} proof PNG: proof:front is a real PNG, named for the shop`, Boolean(front?.isPng) && frontProof.filename === "gorilla-proof-front.png", frontProof?.filename);
      check(`${at} proof PNG: proof:back is a real PNG too`, Boolean(back?.isPng) && backProof.filename === "gorilla-proof-back.png");
      check(`${at} proof PNG: sized to the drawing (3.725 x 2.225 in plus the caption), not the 1088px file`, front?.w > 400 && front?.w < 1100 && front?.h > front?.w * 0.5, `${front?.w}x${front?.h}`);
      check(`${at} proof PNG: small enough to ride beside the artwork`, front?.size < 400_000 && back?.size < 400_000, `${front?.size} / ${back?.size}`);
      await saveProof(frontProof, `proof-png-bc-front-${width}`);
      await saveProof(backProof, `proof-png-bc-back-${width}`);

      check(`${at} no page errors`, state.errors.length === 0, state.errors.join(" | "));
      await context.close();
    }

    // ── Business card with a blank back: a back file left behind must not ship ──
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Business Cards");
      await toArtwork(page);
      const inputs = page.locator('input[type="file"]');
      await inputs.nth(0).setInputFiles(file("front.png", await png(page, 1050, 600)));
      await inputs.nth(1).setInputFiles(file("left-behind.png", await png(page, 1050, 600, { color: "#222222" })));
      await page.waitForTimeout(900);

      await page.getByRole("button", { name: /Back to details/ }).click();
      await page.getByRole("button", { name: "Blank on back", exact: true }).click();
      await toArtwork(page);
      check(`${at} blank back: no back box is offered`, (await page.getByTestId("paper-back-upload").count()) === 0);
      check(`${at} blank back: the card has no side chips and says nothing about a back`, (await visibleCard(page).getByRole("button", { name: "Back", exact: true }).count()) === 0 && !(await rows(visibleCard(page))).includes("no-back"));

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} blank back: the back file left behind is NOT sent`, !parts.some((part) => part.name === "artwork:back"), parts.map((part) => part.name).join());
      check(`${at} blank back: the proof has the front only`, order?.paperProof?.sides?.length === 1 && order.paperProof.sides[0].side === "front");
      check(`${at} blank back: one proof PNG, the front's, and none for the back left behind`, parts.some((part) => part.name === "proof:front") && !parts.some((part) => part.name === "proof:back"), parts.map((part) => part.name).join());
      if (order) contract(`${at} blank back`, order);
      await context.close();
    }

    // ── Rack card: tall by default, two sizes ──────────────────────────────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Rack Cards");
      let card = visibleCard(page);
      check(`${at} rack: starts Tall`, (await pressed(card, "Tall")) && !(await pressed(card, "Wide")));
      check(`${at} rack: Finished 3.5" x 8.5"`, (await card.getByTestId("paper-proof-spec").innerText()).includes('3.5" x 8.5"'));

      await page.getByRole("button", { name: '4" x 9"', exact: true }).click();
      card = visibleCard(page);
      check(`${at} rack: the 4" x 9" size is its own drawing`, (await card.getByTestId("paper-proof-spec").innerText()).includes('4" x 9"'));

      await toArtwork(page);
      await page.locator('input[type="file"]').nth(0).setInputFiles(file("rack.png", await png(page, 1238, 2738, { color: "#b23a2e", text: "RACK" })));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      const got = await rows(card);
      check(`${at} rack 1238x2738 on 4x9: matches with bleed and reaches the edge`, ["sharp", "match-bleed", "reaches"].every((code) => got.includes(code)), got.join());
      await shot(card, `rack-9-bleed-${width}`);

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} rack submit: template rack-cards-4x9-tall, layout tall by art`, order?.paperProof?.templateId === "rack-cards-4x9-tall" && order.paperProof.layout === "tall" && order.paperProof.layoutBy === "art");
      if (order) contract(`${at} rack card`, order);
      check(`${at} rack: no real quote was sent`, state.quotes.length === 1);
      await context.close();
    }

    // ── Rack card with no art: the layout still goes to the shop ───────────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Rack Cards");
      await toArtwork(page);
      await visibleCard(page).getByRole("button", { name: "Wide", exact: true }).click();
      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} rack, no art: the customer's Wide choice reaches the shop`, order?.paperProof?.layout === "wide" && order.paperProof.layoutBy === "choice" && order.paperProof.templateId === "rack-cards-8.5x3.5-wide", JSON.stringify(order?.paperProof));
      check(`${at} rack, no art: no file parts and no proof PNG (nothing was drawn)`, !parts.some((part) => part.name.startsWith("artwork:") || part.name.startsWith("proof:")));
      await context.close();
    }

    // ── Postcard: tall art turns the layout ────────────────────────────────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Postcards");
      let card = visibleCard(page);
      check(`${at} postcard: starts Wide`, await pressed(card, "Wide"));
      await toArtwork(page);
      await page.locator('input[type="file"]').nth(0).setInputFiles(file("post.png", await png(page, 1237, 1837, { color: "#1565c0", text: "POSTCARD" })));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      const got = await rows(card);
      check(`${at} postcard 1237x1837: the layout turns Tall to follow the art`, (await pressed(card, "Tall")) && got.includes("match-bleed"), got.join());
      await shot(card, `post-tall-bleed-${width}`);

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} postcard submit: postcards-4x6-tall, by the art`, order?.paperProof?.templateId === "postcards-4x6-tall" && order.paperProof.layoutBy === "art");
      if (order) contract(`${at} postcard`, order);
      await context.close();
    }

    // ── A file the preview does not draw: received, shown on a strip ───────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Business Cards");
      await toArtwork(page);
      await page.locator('input[type="file"]').nth(0).setInputFiles({ name: "flyer.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
      await page.waitForTimeout(700);
      const card = visibleCard(page);
      check(`${at} PDF: received, on a strip, and the template stays empty`, (await card.getByTestId("paper-proof-received").innerText()).includes("flyer.pdf") && (await card.locator("svg image").count()) === 0);
      check(`${at} PDF: says it cannot show it, and never says it looks right`, (await rows(card)).includes("cannot-draw") && !(await card.innerText()).includes("Looks right"));
      await shot(card, `bc-pdf-${width}`);

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} PDF submit: the file still rides the body, the proof says received`, parts.some((part) => part.name === "artwork:order") && order?.paperProof?.sides?.[0]?.kind === "received" && order.paperProof.sides[0].format === "pdf");
      check(`${at} PDF submit: no proof PNG (an empty template proves nothing)`, !parts.some((part) => part.name.startsWith("proof:")));
      await context.close();
    }

    // ── The back sent another way: the warning is replaced, and upload restores it ──
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Business Cards");
      await toArtwork(page);
      const inputs = page.locator('input[type="file"]');
      await inputs.nth(0).setInputFiles(file("front.png", await png(page, 1088, 638)));
      await page.waitForTimeout(900);

      let card = visibleCard(page);
      check(`${at} choices: a front with a file is not asked, the back is`, (await asks(card, "front art").count()) === 0 && (await asks(card, "back art").count()) === 1);
      check(`${at} choices: Back not added is kept while the back is being uploaded`, (await rows(card)).includes("no-back"));

      await choose(card, "back art", EMAIL).click();
      card = visibleCard(page);
      let got = await rows(card);
      const confirmation = card.locator('[data-delivery="email"]');
      check(`${at} choices: email replaces the warning with a calm line`, !got.includes("no-back") && (await confirmation.count()) === 1, got.join());
      check(`${at} choices: the line shows the shop's address as a mailto link, as the footer does`, (await confirmation.locator(`a[href="mailto:${SHOP_EMAIL}"]`).innerText()) === SHOP_EMAIL);
      check(`${at} choices: it asks for the quote number, which they get on sending`, /quote number/.test(await confirmation.innerText()) && /You get the number when you send this request\./.test(await confirmation.innerText()));
      check(`${at} choices: nothing is left worth a look`, (await card.innerText()).includes("Looks right from here."));
      check(`${at} choices: the chosen one is pressed`, (await choose(card, "back art", EMAIL).getAttribute("aria-pressed")) === "true");

      // Laid out for the screen: one to a row on a phone, two across where there is room.
      const boxes = await Promise.all([UPLOAD, EMAIL, LATER, OTHER].map((label) => choose(card, "back art", label).boundingBox()));
      const cardBox = await card.boundingBox();
      const oneColumn = boxes.every((box) => Math.abs(box.x - boxes[0].x) < 1);
      const twoAcross = Math.abs(boxes[0].y - boxes[1].y) < 1 && boxes[2].y > boxes[0].y + 20;
      check(`${at} choices: ${width < 640 ? "one to a row on a phone" : "two across on a wide screen"}`, width < 640 ? oneColumn : twoAcross, JSON.stringify(boxes.map((box) => [Math.round(box.x), Math.round(box.y)])));
      check(`${at} choices: every one fits inside the card and is at least 44px tall`, boxes.every((box) => box.x >= cardBox.x - 1 && box.x + box.width <= cardBox.x + cardBox.width + 1 && box.height >= 44));
      await shot(card, `delivery-back-email-${width}`);

      await choose(card, "back art", UPLOAD).click();
      got = await rows(visibleCard(page));
      check(`${at} choices: Upload it here restores the warning and drops the line`, got.includes("no-back") && (await visibleCard(page).locator("[data-delivery]").count()) === 0, got.join());

      await choose(visibleCard(page), "back art", LATER).click();
      card = visibleCard(page);
      check(`${at} choices: later has its own line, with the address`, /You'll send it later\./.test(await card.locator('[data-delivery="later"]').innerText()) && (await card.locator(`[data-delivery="later"] a[href="mailto:${SHOP_EMAIL}"]`).count()) === 1);

      // A file on the side settles it: the choice goes, the checks come, and taking the file off does not bring the choice back.
      await inputs.nth(1).setInputFiles(file("back.png", await png(page, 1088, 638, { color: "#222222", text: "BACK" })));
      await page.waitForTimeout(900);
      card = visibleCard(page);
      check(`${at} choices: a back file settles it: no question, no confirmation, real checks`, (await asks(card, "back art").count()) === 0 && (await card.locator("[data-delivery]").count()) === 0 && !(await rows(card)).includes("no-back"));
      await page.getByRole("button", { name: "Remove back file" }).click();
      card = visibleCard(page);
      check(`${at} choices: after removing the file it asks afresh, upload chosen, warning back`, (await choose(card, "back art", UPLOAD).getAttribute("aria-pressed")) === "true" && (await rows(card)).includes("no-back") && (await card.locator("[data-delivery]").count()) === 0);

      // And the choice goes to the shop with the order.
      await choose(card, "back art", EMAIL).click();
      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} choices submit: the back's way of coming rides as one word on a side with no file`, order?.paperProof?.sides?.[1]?.kind === "none" && order.paperProof.sides[1].delivery === "email" && order.paperProof.sides[1].checks.length === 0, JSON.stringify(order?.paperProof?.sides));
      check(`${at} choices submit: the front file still rides, and no back file does`, parts.some((part) => part.name === "artwork:order") && !parts.some((part) => part.name === "artwork:back"), parts.map((part) => part.name).join());
      if (order) contract(`${at} back by email`, order, true);
      check(`${at} choices submit: the stub caught exactly one request`, state.quotes.length === 1);
      await context.close();
    }

    // ── Nothing to upload at all: the front later, the back a different type or size ──
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Business Cards");
      await toArtwork(page);

      let card = visibleCard(page);
      await choose(card, "front art", LATER).click();
      card = visibleCard(page);
      check(`${at} nothing yet: the front's line is shown, and now the back asks and warns`, (await card.locator('[data-side="front"] [data-delivery="later"]').count()) === 1 && (await asks(card, "back art").count()) === 1 && (await rows(card)).includes("no-back"));

      await choose(card, "back art", OTHER).click();
      card = visibleCard(page);
      check(`${at} nothing yet: the back's line says it will come separately`, /You'll send it separately\./.test(await card.locator('[data-side="back"] [data-delivery="other"]').innerText()) && !(await rows(card)).includes("no-back"));
      await shot(card, `delivery-front-later-back-other-${width}`);

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} nothing yet submit: both sides carry their choice`, order?.paperProof?.sides?.[0]?.delivery === "later" && order.paperProof.sides[1].delivery === "other", JSON.stringify(order?.paperProof?.sides));
      check(`${at} nothing yet submit: no file parts and no proof picture, and the order still goes`, !parts.some((part) => part.name.startsWith("artwork:") || part.name.startsWith("proof:")) && state.quotes.length === 1);
      if (order) contract(`${at} nothing yet`, order, true);
      await context.close();
    }

    // ── A one-sided order says "your art", and a blank back is never asked about ──
    {
      const { page, context } = await openPage(width);
      await startPaper(page, "Business Cards");
      await page.getByRole("button", { name: "Blank on back", exact: true }).click();
      await toArtwork(page);
      const card = visibleCard(page);
      check(`${at} one side: asks about "your art", never front or back`, (await asks(card, "art").count()) === 1 && (await card.innerText()).indexOf("front art") < 0 && (await card.innerText()).indexOf("back art") < 0);
      await choose(card, "art", EMAIL).click();
      check(`${at} one side: its line says "your art"`, /Send your art or a link to/.test(await visibleCard(page).locator('[data-delivery="email"]').innerText()));
      await context.close();
    }

    // ── A size with no guides keeps today's preview and sends no proof ─────
    {
      const { page, context, state } = await openPage(width);
      await startPaper(page, "Flyers");
      await toArtwork(page);
      const inputs = page.locator('input[type="file"]');
      await inputs.nth(0).setInputFiles(file("flyer.png", await png(page, 600, 800)));
      await page.waitForTimeout(700);

      check(`${at} flyers: no proof card, today's "Your request" preview`, (await page.locator(CARD).count()) === 0 && /your request/i.test(await page.locator("body").innerText()));
      check(`${at} flyers: no back box, and one file input`, (await page.getByTestId("paper-back-upload").count()) === 0 && (await inputs.count()) === 1);
      const sheet = await page.locator("section", { hasText: "Artwork Spec" }).last().innerText();
      check(`${at} flyers: the upload tips are paper tips (bleed, safe area), never the sticker die-cut and white-vinyl advice`, /BLEED/.test(sheet) && /SAFE AREA/.test(sheet) && !/CUT LINE|BACKGROUND|white vinyl|#FF00FF|sticker/i.test(sheet.replace(/cut line/g, "")), sheet.slice(0, 200));
      check(`${at} flyers: and they give no pixel count for a size nobody measured`, !/\d,\d{3} ×/.test(sheet));
      if (SHOTS) await page.locator("section", { hasText: "Artwork Spec" }).last().screenshot({ path: `${SHOTS}/flyers-upload-tips-${width}.png` });

      const { parts } = await submit(page, state);
      const order = orderOf(parts);
      check(`${at} flyers submit: no paperProof in the payload and no proof PNG`, order && !("paperProof" in order) && !parts.some((part) => part.name.startsWith("proof:")), JSON.stringify(order && Object.keys(order)));
      if (order) check(`${at} flyers submit: still a paper order with no money`, order.product?.type === "Paper Printing" && isStickerOrder(order) === false && order.pricing?.total === 0);
      await context.close();
    }
  }
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}

console.log("\npaper proof browser check passed");
