/**
 * EVERY WORD THE PAPER PROOF SAYS, SWEPT.
 *
 * Three rules, each one that has cost the shop something somewhere else:
 *
 *   1. No maker, no cost, no price, no markup. Gabe's rule: the supplier's
 *      name stays off every customer surface, and this feature carries no
 *      money (it raises no payment link and prices nothing).
 *   2. Never "approved", never "print-ready". It is a LAYOUT preview: fonts,
 *      colour mode and text near the edge are not checked, and a green row
 *      must not be readable as a promise.
 *   3. The shop's words are built from codes. The data the shop needs (the
 *      layout, the template, what was read) must stay there, because the way
 *      to satisfy a language rule is never to delete the data.
 *
 * Copy is swept by rendering it, for every product that has guides, in both
 * layouts, for every code: the customer's rows, the legend, the caption, the
 * guidance rows on the artwork step, and the shop's lines.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import ArtworkGuidance from "../components/upload/ArtworkGuidance";
import { BUSINESS_CARD_SIZE, RACK_CARD_SIZE, RACK_CARD_SIZE_LARGE } from "../lib/paper";
import {
  CODE_LEVEL,
  PROOF_DELIVERIES,
  evaluateProof,
  type ProofCheck,
  type ProofCode,
  type ProofDelivery,
} from "../lib/paper-proof-checks";
import {
  ALL_PROOF_CODES,
  BACK_UPLOAD_COPY,
  DELIVERY_LABEL,
  LAYOUT_FROM_ART,
  LAYOUT_LABEL,
  LAYOUT_SAME_PRICE,
  NO_ART_COPY,
  PROOF_CAPTION,
  PROOF_EYEBROW,
  SHOP_NOT_CHECKED,
  checkCopy,
  deliveryCopy,
  deliveryHeading,
  deliverySideWord,
  legendCopy,
  noBackFileCopy,
  paperGuidanceCopy,
  paperGuidanceGeneric,
  proofAriaLabel,
  proofCopyContext,
  proofHeading,
  proofSpecRow,
  readingCopy,
  receivedStripCopy,
  shopProofLines,
  shopProofNote,
  summaryCopy,
} from "../lib/paper-proof-copy";
import { paperProofGeometry, paperProofNoun } from "../lib/paper-proof-geometry";
import { buildPaperProofPayload } from "../lib/paper-proof-payload";
import { SHOP } from "../lib/shop";

const MAKER = ["4", "o", "v", "e", "r"].join("");
const POSTCARD_SIZE = '4" x 6"';

const SIZES = [
  { productId: "business-cards", size: BUSINESS_CARD_SIZE },
  { productId: "rack-cards", size: RACK_CARD_SIZE },
  { productId: "rack-cards", size: RACK_CARD_SIZE_LARGE },
  { productId: "postcards", size: POSTCARD_SIZE },
] as const;

/** What no customer surface may say. */
const BANNED: [string, RegExp][] = [
  ["the maker", new RegExp(MAKER, "i")],
  ["a supplier", /supplier|vendor|trade partner|print partner/i],
  ["a cost", /\bcosts?\b|\bcharge[ds]?\b|\bfee\b|wholesale|markup|margin/i],
  ["a price", /\bprice|\bpriced|\$|\bUSD\b|dollars?|\bquote total/i],
  ["an approval", /approved|\bapproval\b|print-ready|print ready|press-ready|ready to print|guarantee/i],
];

function assertClean(text: string, where: string) {
  for (const [name, pattern] of BANNED) {
    assert.doesNotMatch(text, pattern, `${where} mentions ${name}: ${text}`);
  }
}

/** Sentence case, direct: no shouting, no exclamation, no canned support phrasing. */
function assertVoice(text: string, where: string) {
  assert.doesNotMatch(text, /!/, `${where} shouts: ${text}`);
  assert.doesNotMatch(text, /\b[A-Z]{4,}\b/, `${where} has an all-caps word: ${text}`);
  assert.doesNotMatch(
    text,
    /needs attention|an error occurred|something went wrong|please try again|oops/i,
    `${where} sounds like canned support: ${text}`
  );
}

describe("the customer's words, rendered for every product, layout and code", () => {
  for (const { productId, size } of SIZES) {
    for (const layout of ["wide", "tall"] as const) {
      const geometry = paperProofGeometry({ productId, size } as never, layout);
      assert.ok(geometry);

      it(`${geometry.templateId}`, () => {
        const context = proofCopyContext(geometry, {
          ppi: 123,
          px: { w: 1050, h: 600 },
          format: "pdf",
        });

        for (const code of ALL_PROOF_CODES) {
          const check = { id: "sharpness", code } as ProofCheck;
          const copy = checkCopy(check, context);
          const where = `${geometry.templateId} / ${code}`;

          assertClean(`${copy.lead} ${copy.body}`, where);
          assertVoice(`${copy.lead} ${copy.body}`, where);
          assert.ok(copy.lead.endsWith("."), `${where}: a bold lead ends in a full stop`);
          assert.equal(copy.level, CODE_LEVEL[code]);
        }

        for (const delivery of PROOF_DELIVERIES) {
          for (const side of ["front", "back"] as const) {
            for (const printsBack of [true, false]) {
              const word = deliverySideWord(side, printsBack);
              const where = `${geometry.templateId} / ${delivery} / ${word}`;

              assertClean(`${DELIVERY_LABEL[delivery]} ${deliveryHeading(word)}`, where);
              assertVoice(`${DELIVERY_LABEL[delivery]} ${deliveryHeading(word)}`, where);

              if (delivery !== "upload") {
                const said = deliveryCopy(delivery, word);
                assertClean(`${said.lead} ${said.body}`, where);
                assertVoice(`${said.lead} ${said.body}`, where);
                assert.ok(said.lead.endsWith("."), `${where}: a bold lead ends in a full stop`);
              }
            }
          }
        }

        for (const line of legendCopy(context)) {
          assertClean(`${line.name} ${line.says}`, `${geometry.templateId} legend ${line.id}`);
          assertVoice(`${line.name} ${line.says}`, `${geometry.templateId} legend ${line.id}`);
        }

        const rows = paperGuidanceCopy(geometry);
        for (const [key, text] of Object.entries(rows)) {
          assertClean(text, `${geometry.templateId} guidance ${key}`);
          assertVoice(text, `${geometry.templateId} guidance ${key}`);
        }

        for (const text of [
          proofHeading(paperProofNoun(geometry.productId)),
          proofSpecRow(geometry),
          noBackFileCopy(paperProofNoun(geometry.productId)),
          proofAriaLabel({
            side: "front",
            noun: paperProofNoun(geometry.productId),
            geometry,
            hasArt: true,
            summary: "Looks right from here.",
          }),
        ]) {
          assertClean(text, `${geometry.templateId} chrome`);
        }
      });
    }
  }

  it("the fixed strings", () => {
    for (const [where, text] of Object.entries({
      PROOF_CAPTION,
      PROOF_EYEBROW,
      LAYOUT_FROM_ART,
      NO_ART_COPY,
      reading: readingCopy(),
      received: receivedStripCopy("logo.pdf"),
      back: BACK_UPLOAD_COPY.body,
      backHeading: BACK_UPLOAD_COPY.heading,
      remove: BACK_UPLOAD_COPY.remove,
      wide: LAYOUT_LABEL.wide,
      tall: LAYOUT_LABEL.tall,
      genericGood: paperGuidanceGeneric().good,
      genericBleed: paperGuidanceGeneric().bleed,
      genericSafe: paperGuidanceGeneric().safe,
      summaryOne: summaryCopy([{ side: "front", kind: "image", checks: [{ id: "bleed", code: "stops-at-cut" }] }]) ?? "",
      summaryMany: summaryCopy([{ side: "front", kind: "image", checks: [{ id: "bleed", code: "stops-at-cut" }, { id: "sharpness", code: "small" }] }]) ?? "",
      summaryGood: summaryCopy([{ side: "front", kind: "image", checks: [{ id: "sharpness", code: "sharp" }] }]) ?? "",
    })) {
      assertClean(text, where);
      assertVoice(text, where);
    }
  });
});

describe("what the words promise, and what they own up to", () => {
  const geometry = paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "wide");
  assert.ok(geometry);
  const context = proofCopyContext(geometry, { ppi: 300 });

  it("the caption says it is a layout preview and lists what it did not look at", () => {
    assert.match(PROOF_CAPTION, /^Layout preview only\./);
    for (const word of ["fonts", "color mode", "text near the edge"]) {
      assert.ok(PROOF_CAPTION.includes(word), `the caption must say it does not check ${word}`);
    }
    assert.match(PROOF_CAPTION, /by hand/);
    assert.match(PROOF_CAPTION, /don't draw these lines in your file/i);
  });

  it("asks for bleed in so many words, because the shop does not add it", () => {
    // Gabe, 2026-12-16: customers send art WITH bleed; the shop will not
    // extend edges. The ask is in the legend, the stops-at-cut row and the
    // spec sheet, in the same words.
    const legend = legendCopy(context).find((line) => line.id === "bleed");
    assert.match(legend?.says ?? "", /Extend your art to this line, 1\/16 inch past the cut line/);

    assert.match(
      checkCopy({ id: "bleed", code: "stops-at-cut" }, context).body,
      /Extend it 1\/16 inch past the cut line on every side/
    );

    assert.match(paperGuidanceCopy(geometry).bleed, /Extend your art 1\/16 inch past the cut line on every side/);
    assert.match(paperGuidanceCopy(geometry).bleed, /We don't add it for you/);
  });

  it("the safe area is 1/16 inch, as Gabe decided, with no 1/8 tier", () => {
    assert.match(paperGuidanceCopy(geometry).safe, /1\/16 inch inside the cut line/);
    for (const text of [PROOF_CAPTION, ...Object.values(paperGuidanceCopy(geometry))]) {
      assert.doesNotMatch(text, /1\/8/);
    }
  });

  it("a green row never claims more than the layout", () => {
    for (const code of ["sharp", "match-trim", "match-bleed", "reaches"] as ProofCode[]) {
      const text = checkCopy({ id: "sharpness", code }, context);
      assert.doesNotMatch(`${text.lead} ${text.body}`, /approved|ready|perfect|guarantee|will print (right|well|perfect)/i);
    }
  });

  it("'looks right' is only ever said about a file that was drawn", () => {
    assert.equal(summaryCopy([{ side: "front", kind: "received", format: "pdf", checks: [{ id: "file", code: "cannot-draw" }] }]), null);
    assert.equal(summaryCopy([{ side: "front", kind: "none", checks: [] }]), null);
    assert.equal(summaryCopy([{ side: "front", kind: "image", checks: [{ id: "sharpness", code: "sharp" }] }]), "Looks right from here.");
    assert.equal(
      summaryCopy([{ side: "front", kind: "image", checks: [{ id: "sharpness", code: "soft" }] }]),
      "1 thing worth a look."
    );
  });

  it("each row names the figure it is about", () => {
    assert.match(checkCopy({ id: "sharpness", code: "sharp" }, { ...context, ppi: 301 }).body, /About 301 pixels per inch/);
    assert.match(checkCopy({ id: "shape", code: "mismatch" }, { ...context, art: { w: 1000, h: 1000 } }).body, /1000 x 1000 pixels; this business card is 3\.5" x 2"/);
    assert.match(checkCopy({ id: "file", code: "cannot-draw" }, { ...context, format: "eps" }).body, /can't draw EPS files/);
    assert.match(checkCopy({ id: "file", code: "cannot-draw" }, { ...context, format: "other" }).body, /can't draw this kind of file/);
  });
});

describe("sending a side another way: what the words promise", () => {
  const WORD = "back art";

  it("the four choices read as plain words, in the order the customer is offered them", () => {
    assert.deepEqual(
      PROOF_DELIVERIES.map((choice) => DELIVERY_LABEL[choice]),
      [
        "Upload it here",
        "I'll email it or send a link",
        "I'll send it later",
        "I have a different file type or size and will send it separately",
      ]
    );
  });

  it("names the side: front art, back art, or plain art where one side prints", () => {
    assert.equal(deliverySideWord("front", true), "front art");
    assert.equal(deliverySideWord("back", true), "back art");
    assert.equal(deliverySideWord("front", false), "art");
    assert.equal(deliveryHeading("front art"), "How will you send your front art?");
  });

  it("every calm line shows the shop's address as the rest of the app does, and asks for the quote number", () => {
    for (const delivery of ["email", "later", "other"] as const) {
      const said = deliveryCopy(delivery, WORD);

      assert.ok(said.body.includes(SHOP.email), `${delivery}: the shop's address`);
      assert.equal(SHOP.email, "quote@gorillasalem.com", "the one address the footer and the confirmation show");
      assert.match(said.body, /put your quote number in the message\./, delivery);
      // The number is something they GET, from this request, not something they make up.
      assert.match(said.body, /You get the number when you send this request\./, delivery);
    }
  });

  it("each choice is its own line, so the confirmation says what was picked", () => {
    assert.equal(deliveryCopy("email", WORD).lead, "You'll email it.");
    assert.equal(deliveryCopy("later", WORD).lead, "You'll send it later.");
    assert.equal(deliveryCopy("other", WORD).lead, "You'll send it separately.");

    assert.match(deliveryCopy("email", WORD).body, /^Send your back art or a link to /);
    assert.match(deliveryCopy("later", WORD).body, /^That's fine\. When you have your back art, send it to /);
    assert.match(deliveryCopy("other", WORD).body, /whatever file type or size you have/);
  });

  it("is calm: no alarm, no deadline, no promise about what happens next", () => {
    for (const delivery of ["email", "later", "other"] as const) {
      const said = deliveryCopy(delivery, WORD);
      const text = `${said.lead} ${said.body}`;

      assert.doesNotMatch(text, /\b(must|required|deadline|urgent|immediately|asap|warning|problem|missing|fail)\b/i, delivery);
      assert.doesNotMatch(text, /\b(guarantee|promise|will be ready|we will print)\b/i, delivery);
    }
  });

  it("the back warning stays, and now points at the choices under it", () => {
    const warn = checkCopy({ id: "back", code: "no-back" }, proofCopyContext(paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "wide")!));

    assert.equal(warn.lead, "Back not added.");
    assert.equal(warn.level, "warn");
    assert.match(warn.body, /pick another way to send it below/);
    assert.match(warn.body, /tell us in the notes what goes on the back/);
  });

  it("the shop's words say it plainly, built from the code", () => {
    const geometry = paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "wide");
    assert.ok(geometry);
    const spec = { productId: "business-cards", size: BUSINESS_CARD_SIZE } as never;
    const lines = (delivery: ProofDelivery) =>
      shopProofLines(
        buildPaperProofPayload({
          templateId: geometry.templateId,
          layout: "wide",
          layoutBy: "choice",
          sides: evaluateProof({
            geometry,
            front: { kind: "image", w: 1050, h: 600, edgeInk: 1 },
            back: { kind: "none" },
            delivery: { back: delivery },
          }),
        }),
        spec
      );

    assert.equal(lines("upload")[2].value, "no file added");
    assert.equal(lines("email")[2].value, "no file yet, customer will email it or send a link");
    assert.equal(lines("later")[2].value, "no file yet, customer will send it later");
    assert.equal(lines("other")[2].value, "no file yet, customer has a different file type or size and will send it separately");

    for (const delivery of PROOF_DELIVERIES) {
      assertClean(lines(delivery).map((line) => line.value).join(" "), `shop / ${delivery}`);
    }
  });
});

describe("the one sentence about price", () => {
  it("is 'Same price either way.' (Gabe's), states no amount, and is the only place the word appears", () => {
    assert.equal(LAYOUT_SAME_PRICE, "Same price either way.");

    // The sweep above bans the word everywhere else. This is the one exception,
    // allowed by name and by nothing looser.
    assert.doesNotMatch(LAYOUT_SAME_PRICE, /\$|\d/);
    for (const text of [PROOF_CAPTION, PROOF_EYEBROW, LAYOUT_FROM_ART, NO_ART_COPY, BACK_UPLOAD_COPY.body]) {
      assert.doesNotMatch(text, /\bprice/i);
    }
  });
});

describe("the artwork rows for a paper product with no guides", () => {
  const generic = paperGuidanceGeneric();

  it("ask for bleed in so many words, with no pixel count and no sticker advice", () => {
    assert.match(generic.good, /PNG or JPG at 300 pixels per inch at the finished size, with the bleed\./);
    assert.match(generic.bleed, /Extend your art past the cut line on every side/);
    assert.match(generic.bleed, /We don't add it for you/);
    assert.match(generic.safe, /at least 1\/16 inch inside the cut line/);

    for (const text of Object.values(generic)) {
      assert.doesNotMatch(text, /sticker|vinyl|magenta|die-cut|#FF00FF/i);
      assert.doesNotMatch(text, /\d,\d{3}|×/, "no measured pixel count for a size nobody measured");
    }
  });

  it("render in the sheet with the paper labels, and leave the rows true of every flow alone", () => {
    const html = renderToStaticMarkup(<ArtworkGuidance paper={generic} />);

    assert.match(html, />Bleed</);
    assert.match(html, />Safe area</);
    assert.doesNotMatch(html, />Cut line<|>Background<|#FF00FF|white vinyl/);
    for (const row of ["Best", "Avoid", "Color"]) assert.ok(html.includes(row), row);
  });
});

describe("the artwork spec sheet", () => {
  const geometry = paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "wide");
  assert.ok(geometry);

  it("keeps every row it always had, for every flow that has no proof", () => {
    const html = renderToStaticMarkup(<ArtworkGuidance />);

    assert.match(html, />Cut line</);
    assert.match(html, /#FF00FF/);
    assert.match(html, />Background</);
    assert.match(html, /Stickers print on white vinyl/);
    assert.doesNotMatch(html, />Bleed<|>Safe area</);
  });

  it("swaps only the rows that are about stickers where the paper proof is drawn", () => {
    const html = renderToStaticMarkup(<ArtworkGuidance paper={paperGuidanceCopy(geometry)} />);

    // The row LABELS are upper case; the paper rows legitimately say "cut line".
    assert.doesNotMatch(html, /CUT LINE|BACKGROUND|#FF00FF/);
    assert.doesNotMatch(html, /white vinyl|sticker/i);
    assert.match(html, />Bleed</);
    assert.match(html, />Safe area</);
    assert.match(html, /3\.5&quot; x 2&quot; business card with bleed is 1,088 × 638 pixels/);
    // The rows that are true of every flow are untouched.
    for (const row of ["Best", "Avoid", "Color"]) assert.ok(html.includes(row), row);
  });

  it("the pixel count is the sheet at 300 per inch, and turns with the layout", () => {
    const tall = paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "tall");
    assert.ok(tall);

    assert.match(paperGuidanceCopy(geometry).good, /1,088 × 638 pixels/);
    assert.match(paperGuidanceCopy(tall).good, /638 × 1,088 pixels/);
  });
});

describe("the shop's words", () => {
  const geometry = paperProofGeometry({ productId: "business-cards", size: BUSINESS_CARD_SIZE } as never, "wide");
  assert.ok(geometry);
  const spec = { productId: "business-cards", size: BUSINESS_CARD_SIZE } as never;

  const proof = (reads: Parameters<typeof evaluateProof>[0]["front"][]) =>
    buildPaperProofPayload({
      templateId: geometry.templateId,
      layout: "wide",
      layoutBy: "choice",
      sides: evaluateProof({ geometry, front: reads[0], back: reads[1] ?? { kind: "none" } }),
    });

  it("say the layout, why it is that layout, each side and what was not checked", () => {
    const lines = shopProofLines(proof([{ kind: "image", w: 1050, h: 600, edgeInk: 1 }]), spec);

    assert.deepEqual(
      lines.map((line) => line.label),
      ["Layout", "Front", "Back", "On screen"]
    );
    assert.equal(lines[0].value, "Business card, 3.5 x 2 in, wide (the customer chose it)");
    assert.equal(lines[1].value, "sharp, 300 pixels per inch at the cut size, right shape, stops at the cut line, no bleed");
    assert.equal(lines[2].value, "no file added");
    assert.ok(lines[3].value.includes(SHOP_NOT_CHECKED));
  });

  it("name the exact trouble for each kind of file", () => {
    const cases: [Parameters<typeof evaluateProof>[0]["front"], RegExp][] = [
      [{ kind: "image", w: 350, h: 200, edgeInk: 1 }, /TOO SMALL, 100 pixels per inch/],
      [{ kind: "image", w: 1000, h: 1000, edgeInk: 1 }, /different shape, fitted to fill/],
      [{ kind: "image", w: 1088, h: 638, edgeInk: 1 }, /runs past the cut line/],
      [{ kind: "image", w: 1050, h: 600, edgeInk: 0 }, /white edges, no bleed needed/],
      [{ kind: "image", w: 1050, h: 600, edgeInk: null }, /bleed unclear/],
      [{ kind: "received", format: "pdf" }, /not drawn here \(PDF\)/],
      [{ kind: "none" }, /^no file added$/],
    ];

    for (const [read, expected] of cases) {
      const front = shopProofLines(proof([read]), spec)[1].value;
      assert.match(front, expected);
    }
  });

  it("the production note keeps the data the shop needs: layout, template, trim and what was read", () => {
    const note = shopProofNote(proof([{ kind: "image", w: 1050, h: 600, edgeInk: 1 }]), spec).join("\n");

    for (const needle of [
      "PAPER PROOF (shop only)",
      "Layout: Business card, 3.5 x 2 in, wide",
      "Template: business-cards-3.5x2-wide",
      "Trim 3.5 x 2 in, bleed 0.0625 in per side, safe area 0.0625 in inside the trim",
      "Browser read: front 1050x600 px, fitted to the cut size, 300 ppi",
      SHOP_NOT_CHECKED,
    ]) {
      assert.ok(note.includes(needle), `the note lost: ${needle}`);
    }
  });

  it("carry no maker, no money and no approval, whatever the file", () => {
    const reads: Parameters<typeof evaluateProof>[0]["front"][] = [
      { kind: "none" },
      { kind: "image", w: 350, h: 200, edgeInk: 1 },
      { kind: "image", w: 1000, h: 1000, edgeInk: 0 },
      { kind: "received", format: "eps" },
      { kind: "received", format: "svg" },
    ];

    for (const read of reads) {
      const text = [
        ...shopProofLines(proof([read]), spec).map((line) => `${line.label}: ${line.value}`),
        ...shopProofNote(proof([read]), spec),
      ].join("\n");

      assertClean(text, JSON.stringify(read));
    }
  });

  it("are empty for a payload whose size has no guides, rather than guessing", () => {
    const nothing = { productId: "flyers", size: '8.5" x 11"' } as never;
    assert.deepEqual(shopProofLines(proof([{ kind: "none" }]), nothing), []);
    assert.deepEqual(shopProofNote(proof([{ kind: "none" }]), nothing), []);
  });
});
