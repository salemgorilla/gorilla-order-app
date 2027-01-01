/**
 * The 50 Hoodie Special — Gabe, 2026-11-23: "a flat fee, nothing will change
 * the end price as it's a fixed rate ... as long as it's 2 colors or under,
 * there should be 2 pricing outcomes."
 *
 * Pins the two prices, that nothing else moves them, the 2-colour cap, the
 * 50-piece floor, the Dec 1 cut-off on Salem's clock, and what reaches the
 * shop: one Printavo row at the flat price, no printing or setup rows, and
 * never a sticker order.
 *
 * Gabe, 2026-11-23, later the same day: "Cutter and Buck is the only option
 * for the 50 hoodie" and "there's the limit of two colors printing, so
 * there's no breaking that rule." Pinned below too.
 */
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

import {
  HOODIE_SPECIAL,
  clampHoodieSpecialInk,
  hoodieSpecialArtRule,
  hoodieSpecialPhotos,
  hoodieSpecialShopArtLine,
  hoodieSpecialFieldErrors,
  hoodieSpecialNote,
  hoodieSpecialSubmissionProblem,
  hoodieSpecialTurnaroundNote,
  isHoodieSpecialOpen,
  quoteHoodieSpecial,
  shopTodayIso,
} from "../lib/hoodie-special";
import { getVerifiedGarmentZone } from "../lib/garment-zones";
import { getApparelFieldErrors, getApparelValidationSummary } from "../lib/validation";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { buildQuoteEmail } from "../lib/email";
import { isStickerOrder } from "../lib/sticker-repricing";

const MIXED = "XS-2, S-6, M-12, L-12, XL-8, 2XL-5, 3XL-3, 4XL-1, 5XL-1"; // 50

describe("two prices, and nothing else moves them", () => {
  test("front only is $21 a piece, front and back $28", () => {
    const front = quoteHoodieSpecial({
      quantity: 50,
      colorName: "Black",
      printLocations: ["Front"],
      sizeBreakdown: MIXED,
    });
    assert.equal(front.unitPrice, 21);
    assert.equal(front.total, 1050);

    const both = quoteHoodieSpecial({
      quantity: 50,
      colorName: "Black",
      printLocations: ["Front", "Back"],
      sizeBreakdown: MIXED,
    });
    assert.equal(both.unitPrice, 28);
    assert.equal(both.total, 1400);
  });

  test("size mix, colour, placement and ink cannot change the figure", () => {
    const totals = new Set<number>();
    for (const colorName of HOODIE_SPECIAL.colors.map((c) => c.name)) {
      for (const front of HOODIE_SPECIAL.frontPlacements) {
        for (const sizeBreakdown of [MIXED, "M-50", "5XL-50", "XS-50"]) {
          totals.add(
            quoteHoodieSpecial({
              quantity: 50,
              colorName,
              printLocations: [front],
              sizeBreakdown,
            }).total
          );
        }
      }
    }
    assert.deepEqual([...totals], [1050]);
  });

  test("no printing, setup, underbase or rush is ever added", () => {
    const quote = quoteHoodieSpecial({
      quantity: 64,
      colorName: "Dark Navy",
      printLocations: ["Left Chest", "Upper Back"],
      sizeBreakdown: "M-32, L-32",
    });
    assert.equal(quote.printTotal, 0);
    assert.equal(quote.setupTotal, 0);
    assert.equal(quote.underbaseFeePerPiece, 0);
    assert.equal(quote.rushFee, 0);
    assert.equal(quote.total, 64 * 28);
    assert.equal(quote.garmentTotal, quote.total);
  });
});

describe("the special's rules", () => {
  const base = {
    quantity: 50,
    sizeQuantityTotal: 50,
    colorName: "Black",
    printLocations: ["Front"],
    inkColors: "2 colors",
    inkColorsByLocation: { Front: "2 colors" },
    today: "2026-11-23",
  };

  test("a 2-colour front and a 2-colour back pass", () => {
    assert.deepEqual(
      hoodieSpecialFieldErrors({
        ...base,
        printLocations: ["Front", "Back"],
        inkColorsByLocation: { Front: "2 colors", Back: "2 colors" },
      }),
      {}
    );
  });

  test("3 colours on any side is refused, and the menu clamps to 2", () => {
    const errors = hoodieSpecialFieldErrors({
      ...base,
      printLocations: ["Front", "Back"],
      inkColorsByLocation: { Front: "1 color", Back: "3 colors" },
    });
    assert.match(errors.printLocations ?? "", /up to 2 ink colors per side/);
    assert.equal(clampHoodieSpecialInk("3 colors"), "2 colors");
    assert.equal(clampHoodieSpecialInk("5+ colors / Full color / Not sure"), "2 colors");
    assert.equal(clampHoodieSpecialInk("1 color"), "1 color");
  });

  test("50 is the floor; more is fine at the same rate", () => {
    assert.match(
      hoodieSpecialFieldErrors({ ...base, sizeQuantityTotal: 49 }).quantity ?? "",
      /add 1 more/
    );
    assert.match(
      hoodieSpecialFieldErrors({ ...base, sizeQuantityTotal: 0 }).quantity ?? "",
      /Enter your sizes/
    );
    assert.deepEqual(hoodieSpecialFieldErrors({ ...base, sizeQuantityTotal: 80 }), {});
    // Where the regular price drops under it: tests/hoodie-special-vs-regular.test.ts.
  });

  test("a colour outside the eight is refused", () => {
    assert.ok(hoodieSpecialFieldErrors({ ...base, colorName: "Maroon" }).printLocations);
    // Gildan's names are not the Stockholm's.
    assert.ok(hoodieSpecialFieldErrors({ ...base, colorName: "Sport Grey" }).printLocations);
  });

  test("two prints on one side are refused: that would be 4 inks on it", () => {
    assert.ok(
      hoodieSpecialFieldErrors({
        ...base,
        printLocations: ["Front", "Back", "Upper Back"],
        inkColorsByLocation: { Front: "2 colors", Back: "2 colors", "Upper Back": "2 colors" },
      }).printLocations
    );
    assert.ok(
      hoodieSpecialFieldErrors({
        ...base,
        printLocations: ["Front", "Left Chest"],
        inkColorsByLocation: { Front: "2 colors", "Left Chest": "2 colors" },
      }).printLocations
    );
    assert.ok(
      hoodieSpecialFieldErrors({
        ...base,
        printLocations: ["Front", "Left Sleeve"],
        inkColorsByLocation: { Front: "1 color", "Left Sleeve": "1 color" },
      }).printLocations
    );
    // Regular hoodies take a $50 oversize back (Gabe, 2027-01-01); the special
    // has none, and its one price still covers a back up to 14" wide.
    assert.ok(
      hoodieSpecialFieldErrors({
        ...base,
        printLocations: ["Front", "Oversize Back"],
        inkColorsByLocation: { Front: "1 color", "Oversize Back": "1 color" },
      }).printLocations
    );
    assert.deepEqual(HOODIE_SPECIAL.backPlacements, ["Back", "Upper Back"]);
    assert.match(HOODIE_SPECIAL.placementSizes.Back, /10–14" wide/);
  });

  test("art that reads busier than 2 needs the customer's own tick", () => {
    const busy = { ...base, artworkColorCount: 4 };
    assert.match(hoodieSpecialFieldErrors(busy).artwork ?? "", /about 4 colors/);
    assert.equal(hoodieSpecialFieldErrors({ ...busy, artConfirmed: true }).artwork, undefined);
    assert.equal(hoodieSpecialFieldErrors({ ...base, artworkColorCount: 2 }).artwork, undefined);
  });

  // Gabe, 2026-12-01: "The special does not end today, the deadline for Xmas
  // delivery ends today." No end date; the customer is told the turnaround.
  test("it has no end date, so it stays open past December 1", () => {
    assert.equal(HOODIE_SPECIAL.lastDay, null);
    assert.equal(isHoodieSpecialOpen("2026-12-01"), true);
    assert.equal(isHoodieSpecialOpen("2026-12-02"), true);
    assert.equal(isHoodieSpecialOpen("2027-03-01"), true);
    assert.equal(hoodieSpecialFieldErrors({ ...base, today: "2026-12-02" }).quantity, undefined);
  });

  test("giving it an end date again closes it the day after, on Salem's clock", () => {
    const original = HOODIE_SPECIAL.lastDay;
    try {
      HOODIE_SPECIAL.lastDay = "2026-12-01";
      assert.equal(isHoodieSpecialOpen("2026-12-01"), true);
      assert.equal(isHoodieSpecialOpen("2026-12-02"), false);
      // 10 PM on Dec 1 in Salem is already Dec 2 in UTC.
      assert.equal(shopTodayIso(new Date("2026-12-02T03:00:00Z")), "2026-12-01");
      assert.match(
        hoodieSpecialFieldErrors({ ...base, today: "2026-12-02" }).quantity ?? "",
        /ended December 1/
      );
    } finally {
      HOODIE_SPECIAL.lastDay = original;
    }
  });

  test("customers are told it is a 2 to 3 week turnaround, on the screen and on the quote", () => {
    assert.equal(hoodieSpecialTurnaroundNote(), "Turnaround is 2 to 3 weeks.");
    assert.match(hoodieSpecialNote(["Front"]), /Turnaround is 2 to 3 weeks\./);

    const builder = readFileSync(new URL("../features/apparel/HoodieSpecial.tsx", import.meta.url), "utf8");
    assert.match(builder, /data-testid="hoodie-special-turnaround"/);
    assert.match(builder, /\{hoodieSpecialTurnaroundNote\(\)\}/);
  });
});

describe("the regular apparel rules are untouched", () => {
  const order = {
    customer: { customerName: "Test", email: "test@example.com" },
    artwork: { file: {} },
    production: { needBy: "2027-03-01" },
  };

  test("without the promo, the colour minimum still applies", () => {
    const errors = getApparelFieldErrors(
      {
        specialOrder: false,
        specialOrderNotes: "",
        quantity: 30,
        printLocations: ["Front"],
        inkColors: "3 colors",
        hasUnderbase: false,
      },
      order,
      30,
      "2026-11-23"
    );
    assert.match(errors.quantity ?? "", /48/);
  });

  test("with the promo, the special's rules replace the matrix's", () => {
    const errors = getApparelFieldErrors(
      {
        specialOrder: false,
        specialOrderNotes: "",
        quantity: 50,
        printLocations: ["Front"],
        inkColors: "2 colors",
        // 2 inks + underbase on black is 3 colours: 48 under the regular
        // rule, which 50 clears anyway — and the special does not count it.
        hasUnderbase: true,
        promo: HOODIE_SPECIAL.id,
        garmentColor: "Black",
        // Pinned: the special ends Dec 1, and CI also runs the suite with
        // the clock moved forward (npm run test:future).
        promoToday: "2026-11-23",
      },
      order,
      50,
      "2026-11-23"
    );
    assert.deepEqual(errors, {});
  });
});

describe("busy-reading art can still be sent (Nov 28 test run)", () => {
  // Rhea, 50 black hoodies front and back: a plain 2-colour file read as
  // 5 colours, the tick sat only on Details, and Review said "Upload your
  // artwork" beside the uploaded file. Request Quote never appeared.
  const order = {
    customer: { customerName: "Test", email: "test@example.com" },
    artwork: { file: {} },
    production: { needBy: "2026-12-19" },
  };
  const rhea = {
    specialOrder: false,
    specialOrderNotes: "",
    quantity: 50,
    printLocations: ["Front", "Back"],
    inkColors: "Front 2 colors · Back 1 color",
    inkColorsByLocation: { Front: "2 colors", Back: "1 color" },
    hasUnderbase: true,
    promo: HOODIE_SPECIAL.id,
    garmentColor: "Black",
    promoToday: "2026-11-28",
    promoArtworkColorCount: 5,
  };

  test("before the tick, Review names the colour check, not a missing upload", () => {
    const summary = getApparelValidationSummary(
      { ...rhea, promoArtConfirmed: false },
      order,
      50,
      "2026-11-28"
    );
    const text = summary.join(" ");
    assert.match(text, /about 5 colors/);
    assert.doesNotMatch(text, /Upload your artwork/);
  });

  test("the customer's tick clears it, and nothing else blocks the order", () => {
    const errors = getApparelFieldErrors(
      { ...rhea, promoArtConfirmed: true },
      order,
      50,
      "2026-11-28"
    );
    assert.deepEqual(errors, {});
  });

  test("with no file at all it still asks for the upload", () => {
    const summary = getApparelValidationSummary(
      { ...rhea, promoArtConfirmed: false },
      { ...order, artwork: { file: null } },
      50,
      "2026-11-28"
    );
    assert.match(summary.join(" "), /Upload your artwork/);
  });

  test("the cap still holds: a third ink on a side is refused even with the tick", () => {
    const errors = getApparelFieldErrors(
      {
        ...rhea,
        promoArtConfirmed: true,
        inkColorsByLocation: { Front: "3 colors", Back: "1 color" },
      },
      order,
      50,
      "2026-11-28"
    );
    assert.match(errors.printLocations ?? "", /up to 2 ink colors per side/);
  });
});

describe("one blank only: Cutter & Buck", () => {
  test("the special is the Clique Stockholm Pullover Hoodie, MQK00107", () => {
    assert.equal(HOODIE_SPECIAL.supplier, "Cutter & Buck");
    assert.equal(HOODIE_SPECIAL.catalogStyle, "MQK00107");
    assert.match(HOODIE_SPECIAL.supplierProductName, /Stockholm Pullover Hoodie/);
    assert.equal(HOODIE_SPECIAL.colors.length, 8);
  });
});

describe("the quote endpoint holds the rules too", () => {
  const product = (overrides: Record<string, unknown> = {}) => ({
    promo: HOODIE_SPECIAL.id,
    quantity: 50,
    garmentColor: "Black",
    printLocations: ["Front", "Back"],
    inkColors: "Front 2 colors · Back 1 color",
    ...overrides,
  });
  const pricing = (unitPrice = 28, total = 1400) => ({ unitPrice, total });

  test("a clean special passes", () => {
    assert.equal(hoodieSpecialSubmissionProblem(product(), pricing()), null);
  });

  test("a third ink is refused however it arrives", () => {
    for (const inkColors of [
      "3 colors",
      "Front 2 colors · Back 3 colors",
      "5+ colors / Full color / Not sure",
      "",
    ]) {
      assert.match(
        hoodieSpecialSubmissionProblem(product({ inkColors }), pricing()) ?? "",
        /up to 2 ink colors/,
        inkColors
      );
    }
  });

  test("a second print on a side, another colour, too few, or another price is refused", () => {
    assert.ok(
      hoodieSpecialSubmissionProblem(
        product({ printLocations: ["Front", "Back", "Upper Back"] }),
        pricing()
      )
    );
    assert.ok(hoodieSpecialSubmissionProblem(product({ garmentColor: "Maroon" }), pricing()));
    assert.ok(hoodieSpecialSubmissionProblem(product({ quantity: 49 }), pricing(28, 1372)));
    assert.ok(hoodieSpecialSubmissionProblem(product(), pricing(21, 1050)));
    assert.ok(hoodieSpecialSubmissionProblem(product(), undefined));
  });
});

describe("what reaches the shop", () => {
  const order = (printLocations: string[]) => {
    const pricing = quoteHoodieSpecial({
      quantity: 50,
      colorName: "Grey Melange",
      printLocations,
      sizeBreakdown: MIXED,
    });

    return {
      customer: { customerName: "Test Customer", email: "test@example.com" },
      production: { needBy: "2026-12-18" },
      product: {
        type: "T-Shirts & Apparel",
        garmentType: HOODIE_SPECIAL.garmentLabel,
        quantity: 50,
        garmentColor: "Grey Melange",
        printLocations,
        inkColors: "2 colors",
        sizeBreakdown: MIXED,
        specialOrder: false,
        specialOrderNotes: "",
        promo: HOODIE_SPECIAL.id,
        promoName: HOODIE_SPECIAL.name,
        supplier: {
          source: HOODIE_SPECIAL.supplier,
          productName: `Hoodie Special (${HOODIE_SPECIAL.garmentLabel})`,
          supplierProductName: HOODIE_SPECIAL.supplierProductName,
          catalogStyle: HOODIE_SPECIAL.catalogStyle,
          colorName: "Grey Melange",
          sampleSize: "Not applicable (flat rate)",
          sku: "Not applicable (flat rate)",
          markedUpGarmentPrice: 0,
        },
      },
      artwork: { fileName: "logo.png" },
      pricing: {
        ...pricing,
        quoteRequired: false,
        promo: HOODIE_SPECIAL.id,
        note: hoodieSpecialNote(printLocations),
      },
    };
  };

  test("never a sticker order, so never a payment link", () => {
    assert.equal(isStickerOrder(order(["Front"])), false);
  });

  test("Printavo gets one row at the flat price and no printing or setup rows", () => {
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261123-TEST1",
      order: order(["Front", "Back"]),
      artworkAnalysis: null,
    });

    assert.equal(plan.lineItems.length, 1);
    assert.equal(plan.lineItems[0].price, 28);
    assert.equal(plan.lineItems[0].quantity, 50);
    // XS through 5XL map to Printavo's own size columns.
    const sizes = Object.fromEntries(
      (plan.lineItems[0].sizes ?? []).map((s: { size: string; count: number }) => [s.size, s.count])
    );
    assert.equal(sizes.size_xs, 2);
    assert.equal(sizes.size_5xl, 1);
    assert.equal(
      plan.feeLineItems.filter((row: { itemNumber?: string }) =>
        /PRINT|SETUP/i.test(String(row.itemNumber))
      ).length,
      0
    );
    assert.match(plan.lineItems[0].description, /50 Hoodie Special: flat \$28\.00 each/);
    // Shop-only lines ride in the production note: the customer note and the
    // row description are both on the quote the customer opens to pay.
    assert.match(plan.productionNote, /HARD LIMIT: 2 ink colors per side/);
    assert.match(plan.productionNote, /Blank: Clique Stockholm Pullover Hoodie .*order from Cutter & Buck/);
    assert.doesNotMatch(plan.customerNote, /S&S style|Blank: /);
    assert.doesNotMatch(plan.lineItems[0].description, /S&S style|Blank: |HARD LIMIT/);
    assert.match(
      plan.nickname,
      /GS-20261123-TEST1 - 50 Hoodie Special \(Stockholm Pullover Hoodie\)/
    );
  });

  test("the shop email names the promo and the flat rate", () => {
    const email = buildQuoteEmail({
      quoteNumber: "GS-20261123-TEST1",
      receivedAt: "2026-11-23T14:00:00Z",
      order: order(["Front"]),
      artworkAnalysis: null,
    });
    const body = email.text;
    assert.match(body, /PROMO \*\*\*: 50 Hoodie Special/);
    assert.match(body, /Flat rate: 50 x \$21\.00 = \$1,?050\.00/);
    assert.match(body, /Printing \/ Setup: Included in the flat rate/);
    assert.doesNotMatch(body, /Setup \/ Screens: \$0\.00/);
    assert.match(body, /INK LIMIT \*\*\*: HARD LIMIT: 2 ink colors per side/);
    assert.match(body, /order from Cutter & Buck/);
  });

  // Gabe, 2026-11-30: one uploaded image on a front-and-back order prints on
  // both sides. The app draws the one file at every placement already; this
  // says so to the customer and to the shop.
  test("one file on a front-and-back order is said to print on BOTH sides", () => {
    assert.match(hoodieSpecialArtRule(["Front", "Back"]) ?? "", /one file, it prints on both the front and the back/i);
    assert.equal(hoodieSpecialArtRule(["Front"]), null);
    assert.equal(hoodieSpecialShopArtLine(["Left Chest"]), null);

    const email = buildQuoteEmail({
      quoteNumber: "GS-20261130-TEST2",
      receivedAt: "2026-11-30T14:00:00Z",
      order: order(["Front", "Back"]),
      artworkAnalysis: null,
    });
    assert.match(email.text, /ART \*\*\*: ART: one file uploaded\. Print it on BOTH the front and the back/);

    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261130-TEST2",
      order: order(["Front", "Back"]),
      artworkAnalysis: null,
    });
    assert.match(plan.productionNote, /ART: one file uploaded\. Print it on BOTH the front and the back/);
    // Shop-only: never on the customer's page or the row description.
    assert.doesNotMatch(plan.customerNote, /Print it on BOTH/);
    assert.doesNotMatch(plan.lineItems[0].description, /Print it on BOTH/);
  });

  test("a front-only order carries no art rule anywhere", () => {
    const email = buildQuoteEmail({
      quoteNumber: "GS-20261130-TEST3",
      receivedAt: "2026-11-30T14:00:00Z",
      order: order(["Front"]),
      artworkAnalysis: null,
    });
    assert.doesNotMatch(email.text, /BOTH the front and the back/);
  });
});

// Gabe, 2026-11-30: "add separate upload per location" and "include the hoody
// images for an instant mock up ... front and back for each color ... without
// model".
describe("a separate back file, and the hoodie's own photos", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const order = (printLocations: string[], product: Record<string, unknown> = {}) => ({
    customer: { customerName: "Test", email: "t@example.com", company: "", phone: "", notes: "" },
    product: {
      type: "Apparel",
      garmentType: "Stockholm Pullover Hoodie",
      garmentColor: "Black",
      quantity: 50,
      printLocations,
      inkColors: "2 colors",
      sizeBreakdown: "M-50",
      promo: HOODIE_SPECIAL.id,
      promoName: HOODIE_SPECIAL.name,
      supplier: { source: "Cutter & Buck", supplierProductName: HOODIE_SPECIAL.supplierProductName },
      ...product,
    },
    production: { deliveryMethod: "Pickup", needBy: "2026-12-20", deadlineType: "Flexible" },
    pricing: {
      quoteRequired: false,
      unitPrice: 28,
      total: 1400,
      promo: HOODIE_SPECIAL.id,
      note: hoodieSpecialNote(printLocations),
    },
  });

  test("the screen and the shop know whether a back file came", () => {
    assert.match(hoodieSpecialArtRule(["Front", "Back"], false) ?? "", /separate back file on the Artwork step/);
    assert.match(hoodieSpecialArtRule(["Front", "Back"], false) ?? "", /one file, it prints on both/i);
    assert.match(hoodieSpecialArtRule(["Front", "Back"], true) ?? "", /front file prints on the front and your back file on the back/);
    assert.equal(hoodieSpecialArtRule(["Front"], true), null);

    const withBack = hoodieSpecialShopArtLine(["Front", "Back"], "back-design.png") ?? "";
    assert.match(withBack, /two files/);
    assert.match(withBack, /"back-design\.png" goes on the BACK/);
    assert.doesNotMatch(withBack, /Print it on BOTH/);
    assert.equal(hoodieSpecialShopArtLine(["Front"], "back-design.png"), null);
  });

  test("the shop email and the Printavo production note name the back file", () => {
    const o = order(["Front", "Back"], { backArtworkFileName: "back-design.png" });
    const email = buildQuoteEmail({ quoteNumber: "GS-20261130-TEST4", receivedAt: "2026-11-30T14:00:00Z", order: o, artworkAnalysis: null });
    assert.match(email.text, /ART \*\*\*: ART: two files\. The FRONT file goes on the front, "back-design\.png" goes on the BACK/);

    const plan = buildPrintavoQuotePlan({ quoteNumber: "GS-20261130-TEST4", order: o, artworkAnalysis: null });
    assert.match(plan.productionNote, /two files\. The FRONT file goes on the front, "back-design\.png" goes on the BACK/);
    assert.doesNotMatch(plan.customerNote, /goes on the BACK/);
  });

  test("Printavo's artwork links say which side each file is for", () => {
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261130-TEST5",
      order: order(["Front", "Back"], { backArtworkFileName: "b.png" }),
      artworkAnalysis: null,
      artworkLinks: [
        { design: 1, name: "f.png", url: "https://example.com/f.png", side: "Front art" },
        { design: 2, name: "b.png", url: "https://example.com/b.png", side: "Back art" },
      ],
    });
    assert.match(plan.customerNote, /^Front art: f\.png$/m);
    assert.match(plan.customerNote, /^Back art: b\.png$/m);
    assert.doesNotMatch(plan.customerNote, /Design 1: f\.png/);

    // Everything else keeps "Design n".
    const plain = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261130-TEST6",
      order: order(["Front"]),
      artworkAnalysis: null,
      artworkLinks: [{ design: 1, name: "f.png", url: "https://example.com/f.png" }],
    });
    assert.match(plain.customerNote, /^Design 1: f\.png$/m);
  });

  test("the form sends the back file as its own part, only while a back is printed, and the route labels them", () => {
    const page = read("../app/page.tsx");
    const route = read("../app/api/quote/route.ts");

    assert.match(page, /sendsBackArtwork && backArtwork\s*\? \[\{ id: "back", file: backArtwork\.file \}\]/);
    assert.match(page, /isHoodieSpecial &&\s*hoodieSpecialSides\(apparelQuoteState\.printLocations\) === "frontAndBack"/);
    assert.match(page, /backArtworkFileName: backArtwork\.file\.name/);
    assert.match(route, /part\.id === "back"\s*\? "Back art"/);
    assert.match(route, /"Front art"/);
  });

  test("every colour has a front and a back photo, on our own origin, and a verified zone for every placement", () => {
    for (const color of HOODIE_SPECIAL.colors) {
      const photos = hoodieSpecialPhotos(color.name);
      assert.ok(photos, color.name);
      for (const url of [photos.front, photos.back]) {
        assert.match(url, /^\/hoodie-special\/[a-z-]+-(front|back)\.jpg$/);
        assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), `${color.name}: public${url} is missing`);
      }
    }
    assert.equal(hoodieSpecialPhotos("Neon Pink"), null);

    for (const placement of [...HOODIE_SPECIAL.frontPlacements, ...HOODIE_SPECIAL.backPlacements]) {
      assert.ok(getVerifiedGarmentZone(HOODIE_SPECIAL.catalogStyle, placement), `no verified zone for ${placement}`);
    }
  });

  test("the preview shows both sides for the special and the front alone everywhere else", () => {
    const page = read("../app/page.tsx");
    const preview = read("../components/preview/ApparelPreview.tsx");

    assert.match(page, /garmentImage=\{hoodieSpecialPhotos\(apparelQuote\.garmentColor\)\?\.front \?\? null\}/);
    assert.match(page, /garmentBackImage=\{hoodieSpecialPhotos\(apparelQuote\.garmentColor\)\?\.back \?\? null\}/);
    assert.match(page, /showBothSides\s+backArtworkPreview=\{backArtwork\?\.previewUrl \?\? null\}/);
    // The regular preview never passes it, so its front-wins behaviour is unchanged.
    assert.equal((page.match(/showBothSides/g) ?? []).length, 1);
    assert.match(preview, /art: backArtworkPreview \?\? artworkPreview/);
  });
});
