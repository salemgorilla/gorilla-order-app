/**
 * THE PAGE IS WIRED TO THE PAPER PROOF, AND ONLY AS FAR AS IT SHOULD BE.
 *
 * app/page.tsx is 6,000 lines and three of the checks in
 * tests/paper-validation.test.ts read its SOURCE, so the proof has to join it
 * in a shape those checks can still see through: the logic lives in lib/ and
 * features/, the page calls one hook, renders one card and spreads one field.
 * This holds that shape, and holds the hook's model (read off a server render,
 * where no browser is needed) to what the page and the shop are told.
 *
 * What a real browser does with it (the upload, the chips, the zoom, the
 * stubbed submit and the multipart body) is driven by tests/e2e/paper-proof.mjs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import { usePaperProof } from "../features/paper/usePaperProof";
import {
  RACK_CARD_SIZE,
  SINGLE_SIDED,
  defaultPaperSpec,
  type PaperSpec,
} from "../lib/paper";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
/** Block comments only, exactly as tests/paper-validation.test.ts reads it. */
const code = page.replace(/\/\*[\s\S]*?\*\//g, "");

describe("the page calls the hook once, and keeps the logic out of itself", () => {
  it("calls usePaperProof exactly once, switched on by the paper flow alone", () => {
    assert.equal((code.match(/usePaperProof\(/g) ?? []).length, 1);
    assert.match(code, /usePaperProof\(\{\s*enabled: isPaperSelected,\s*spec: paperSpec,\s*frontFile: order\.artwork\.file \?\? null,\s*\}\)/);
  });

  it("imports the hook, the card and the back box, and none of the proof's logic or words", () => {
    assert.match(code, /from "..\/features\/paper\/usePaperProof"/);
    assert.match(code, /from "..\/features\/paper\/PaperProofCard"/);
    assert.match(code, /from "..\/features\/paper\/PaperBackUpload"/);

    // IMPORTS, not mentions: a comment may point at the file that explains a line.
    // The words are not imported either: the artwork rows reach the page through
    // the hook (paperProof.guidance), so a sentence can change without the page.
    for (const logic of ["checks", "read", "payload", "geometry", "layout", "copy", "render", "attach"]) {
      assert.doesNotMatch(
        code,
        new RegExp(`from "[^"]*paper-proof-${logic}"`),
        `the page must not import paper-proof-${logic}: that logic belongs in lib/ and features/`
      );
    }
  });

  it("is declared after the paper flags it reads, and before anything that uses it", () => {
    const flags = code.indexOf('const isPaperSelected = selectedProductId === "paper";');
    const hook = code.indexOf("usePaperProof(");
    const firstUse = code.indexOf("paperProof.orderFields");

    assert.ok(flags > 0 && hook > flags, "the hook reads isPaperSelected");
    assert.ok(firstUse > hook);
  });
});

describe("the payload", () => {
  const start = code.indexOf("type: PAPER_PRODUCT_TYPE");
  const slice = code.slice(start, code.indexOf("if (isApparelSelected) {", start));

  it("spreads the proof as a sibling of artwork, from the hook, and builds nothing inline", () => {
    assert.ok(start > 0);
    assert.match(slice, /artwork: \{ fileName: order\.artwork\.file\?\.name \?\? "" \},[\s\S]*\.\.\.paperProof\.orderFields,/);
    assert.equal((slice.match(/paperProof/g) ?? []).length, 1, "one spread, nothing built here");
  });

  it("never puts the proof inside product, where the flow classifiers read", () => {
    const product = code.slice(code.lastIndexOf("product: {", start), code.indexOf("artwork:", start));
    assert.match(product, /^product: \{/);

    assert.doesNotMatch(product, /paperProof|layout/i);
    assert.match(product, /type: PAPER_PRODUCT_TYPE/);
  });

  it("still names none of the markers another flow reads (the check tests/paper-validation makes, on my line too)", () => {
    // Only BLOCK comments are stripped there, so a // comment in this slice is
    // read as code: it may not say any of these words either.
    assert.doesNotMatch(slice, /garmentType|supplier|signType|sticker/i);
    assert.match(slice, /quoteRequired: true/);
    assert.match(slice, /total: 0/);
  });

  it("changes no money: the paper branch still sends a total of zero and a hand quote", () => {
    assert.match(slice, /pricing: \{\s*total: 0,\s*quoteRequired: true,/);
  });
});

describe("the multipart body", () => {
  it("sends the back file only while the paper back prints, and independent of the front", () => {
    assert.match(
      code,
      /\.\.\.\(isPaperSelected && paperProof\.backFile\s*\?\s*\[\{ id: "back", file: paperProof\.backFile \}\]\s*:\s*\[\]\)/
    );
  });

  it("leaves the hoodie special's own back rule exactly as it was", () => {
    assert.match(
      code,
      /\.\.\.\(sendsBackArtwork && backArtwork\s*\?\s*\[\{ id: "back", file: backArtwork\.file \}\]\s*:\s*\[\]\)/
    );
    assert.match(code, /const sendsBackArtwork =\s*isHoodieSpecial &&/);
  });

  it("the front file is still the order-level part, and only when there is one", () => {
    assert.match(code, /\.\.\.\(order\.artwork\.file\s*\?\s*\[\s*\{ id: "order", file: order\.artwork\.file \}/);
  });
});

describe("the proof pictures", () => {
  it("come from the hook, within the room artwork left, and are appended as the parts the route already reads", () => {
    assert.match(code, /if \(isPaperSelected\) \{\s*const proofs = await paperProof\.proofParts\(proofBudget - proofBytesUsed\);/);
    assert.match(code, /for \(const part of proofs\.parts\) formData\.append\(part\.field, part\.blob, part\.filename\);/);
    assert.match(code, /if \(proofs\.leftOut\) formData\.append\("proofsDropped", "true"\);/);
  });

  it("are asked for after the artwork has claimed its room, never before", () => {
    const artwork = code.indexOf("const proofBudget = remainingInlineBudget(inlineBytesUsed);");
    const paper = code.indexOf("paperProof.proofParts(");
    const send = code.indexOf('const response = await fetch("/api/quote"');

    assert.ok(artwork > 0 && paper > artwork, "the budget is read after every artwork part is placed");
    assert.ok(send > paper, "and everything is in the body before it is sent");
  });
});

describe("the hook's own limits", () => {
  const hook = readFileSync(new URL("../features/paper/usePaperProof.ts", import.meta.url), "utf8");

  it("does not decode a huge picture a second time for a proof the shop did not ask for", () => {
    // Needs a loaded image to observe, so it is read from the source: the rule
    // itself (exceedsReadLimit) is tested at its boundary in paper-proof-read.
    assert.match(hook, /if \(px && exceedsReadLimit\(px\.w, px\.h\)\) continue;/);
  });

  it("draws a picture only for a side whose read landed as an image", () => {
    assert.match(hook, /loaded && loaded !== "reading" && loaded\.read\.kind === "image" \? loaded\.url : null/);
  });

  it("makes the picture's address from the very file it reads, and lets it go when the file changes", () => {
    assert.match(hook, /const url = URL\.createObjectURL\(file\);/);
    assert.match(hook, /URL\.revokeObjectURL\(url\);/);
    assert.match(hook, /if \(!stale\) setDone\(\{ file, url, read \}\);/);
  });

  it("lets a file on a side settle how that side is sent, and forgets every choice for a new quote", () => {
    // A choice about sending a side another way must go when a file lands on it,
    // and must not come back if the file is later taken off: so the reset is
    // done as soon as there is a file, and not in the setter that removes one.
    assert.match(hook, /if \(frontFile && deliveryState\.front !== "upload"\) \{\s*setDeliveryState\(\(state\) => \(\{ \.\.\.state, front: "upload" \}\)\);/);
    assert.match(hook, /if \(backFileState && deliveryState\.back !== "upload"\) \{\s*setDeliveryState\(\(state\) => \(\{ \.\.\.state, back: "upload" \}\)\);/);
    assert.match(hook, /reset: \(\) => \{[\s\S]*?setDeliveryState\(\{ front: "upload", back: "upload" \}\);/);
  });

  it("gives the checks the customer's choice, so the payload and the card say the same thing", () => {
    assert.match(hook, /evaluateProof\(\{\s*geometry,\s*front: frontRead,\s*back: printsBack \? backRead : null,\s*delivery: deliveryState,\s*\}\)/);
  });

  it("remembers a layout choice only for the product, size and front file it was made for", () => {
    assert.match(hook, /pin\.productId === spec\.productId && pin\.size === spec\.size && pin\.file === frontFile/);
  });
});

describe("the screens", () => {
  it("keeps `const previewCard = isPaperSelected` verbatim, with the proof where guides exist and today's card elsewhere", () => {
    assert.match(code, /const previewCard = isPaperSelected \? \(/);
    assert.match(code, /paperProof\.supported \? \(/);
    // Today's card, for every size with no guides.
    assert.match(code, /<p className="eyebrow">Your request<\/p>/);
    assert.match(code, /No artwork yet — that is fine\. Send the request and we will sort the\s+file out together\./);
  });

  it("folds the three-line key on the review step, where the next thing on a phone is the send button", () => {
    assert.match(code, /<PaperProofCard model=\{paperProof\} compact=\{currentStepId === "review"\} \/>/);
  });

  it("shows the proof under the upload boxes on a phone, and beside the step on a wide screen", () => {
    assert.match(code, /className=\{currentStepId === "artwork" \? "hidden lg:block" : undefined\}/);
    assert.match(code, /<div className="lg:hidden">\s*<PaperProofCard model=\{paperProof\} testId="paper-proof-phone" \/>/);
  });

  it("offers the back upload through its own component, which shows only where the back prints", () => {
    assert.match(code, /<PaperBackUpload proof=\{paperProof\} directUploadEnabled=\{directUploadEnabled\} \/>/);
    assert.equal((code.match(/<PaperBackUpload/g) ?? []).length, 1);
    // The box itself is not rebuilt in the page.
    assert.doesNotMatch(code, /data-testid="paper-back-upload"|BACK_UPLOAD_COPY/);
  });

  it("hands the artwork sheet the hook's paper rows: every paper product, and only paper", () => {
    assert.match(code, /<ArtworkGuidance\s+directUploadEnabled=\{directUploadEnabled\}\s+paper=\{paperProof\.guidance\}\s*\/>/);
    assert.doesNotMatch(code, /paperGuidance(Copy|Generic)/);
  });

  it("forgets the last quote's back file and layout when a new quote starts", () => {
    const start = code.indexOf("function startNewQuote()");
    const body = code.slice(start, code.indexOf("\n  }\n", start));

    assert.match(body, /paperProof\.reset\(\);/);
  });
});

/** The hook's model, read off a server render. */
function modelOf(input: Parameters<typeof usePaperProof>[0]) {
  let seen: ReturnType<typeof usePaperProof> | null = null;

  function Probe() {
    seen = usePaperProof(input);
    return null;
  }

  renderToStaticMarkup(<Probe />);
  assert.ok(seen);
  return seen as ReturnType<typeof usePaperProof>;
}

const png = () => new File(["x"], "card.png", { type: "image/png" });

describe("the hook's model", () => {
  const card = defaultPaperSpec("business-cards");

  it("does nothing at all unless the paper flow switched it on", () => {
    const off = modelOf({ enabled: false, spec: card, frontFile: png() });

    assert.equal(off.supported, false);
    assert.equal(off.geometry, null);
    assert.equal(off.printsBack, false);
    assert.equal(off.backFile, null);
    assert.deepEqual(off.orderFields, {});
    assert.equal(off.sides.front, null);
  });

  it("does nothing for a product with no guides, so its order is exactly what it was", () => {
    const flyer = modelOf({ enabled: true, spec: defaultPaperSpec("flyers"), frontFile: png() });

    assert.equal(flyer.supported, false);
    assert.deepEqual(flyer.orderFields, {});
    assert.equal(flyer.printsBack, false);
  });

  it("starts a business card wide, a rack card tall and a postcard wide, by default", () => {
    assert.equal(modelOf({ enabled: true, spec: card, frontFile: null }).layout, "wide");
    assert.equal(modelOf({ enabled: true, spec: defaultPaperSpec("rack-cards"), frontFile: null }).layout, "tall");
    assert.equal(modelOf({ enabled: true, spec: defaultPaperSpec("postcards"), frontFile: null }).layout, "wide");
    assert.equal(modelOf({ enabled: true, spec: card, frontFile: null }).layoutBy, "default");
  });

  it("sends the layout even with no art, so the shop can see which way round was meant", () => {
    const model = modelOf({ enabled: true, spec: defaultPaperSpec("rack-cards"), frontFile: null });
    const proof = model.orderFields.paperProof;

    assert.ok(proof);
    assert.equal(proof.layout, "tall");
    assert.equal(proof.layoutBy, "default");
    assert.equal(proof.templateId, "rack-cards-3.5x8.5-tall");
    assert.deepEqual(proof.sides.map((side) => [side.side, side.kind]), [["front", "none"], ["back", "none"]]);
  });

  it("has one side when the back is blank, and two when it prints", () => {
    const blank: PaperSpec = { ...card, sides: SINGLE_SIDED };
    const one = modelOf({ enabled: true, spec: blank, frontFile: null });
    const two = modelOf({ enabled: true, spec: card, frontFile: null });

    assert.equal(one.printsBack, false);
    assert.equal(one.sides.back, null);
    assert.deepEqual(one.orderFields.paperProof?.sides.map((side) => side.side), ["front"]);

    assert.equal(two.printsBack, true);
    assert.deepEqual(two.orderFields.paperProof?.sides.map((side) => side.side), ["front", "back"]);
  });

  it("uses the size the customer chose: a 4 x 9 rack card is its own drawing", () => {
    const large: PaperSpec = { ...defaultPaperSpec("rack-cards"), size: '4" x 9"' };
    const model = modelOf({ enabled: true, spec: large, frontFile: null });

    assert.equal(model.geometry?.templateId, "rack-cards-4x9-tall");
    assert.deepEqual(model.geometry?.sheet, { w: 4.125, h: 9.125 });

    const small: PaperSpec = { ...large, size: RACK_CARD_SIZE };
    assert.equal(modelOf({ enabled: true, spec: small, frontFile: null }).geometry?.templateId, "rack-cards-3.5x8.5-tall");
  });

  it("a file still being read goes out as received: the shop gets the file either way", () => {
    // A server render never runs effects, so the read never lands: this is the
    // moment between choosing a file and its numbers arriving.
    const model = modelOf({ enabled: true, spec: card, frontFile: png() });

    assert.equal(model.sides.front?.result.kind, "reading");
    assert.equal(model.sides.front?.url, null, "no picture is drawn from a read that has not landed");
    assert.deepEqual(model.orderFields.paperProof?.sides[0], {
      side: "front",
      kind: "received",
      format: "other",
      checks: [],
    });
  });

  it("the whole order payload is codes and numbers: no file name, no URL, no free text", () => {
    const model = modelOf({ enabled: true, spec: card, frontFile: new File(["x"], "secret-name.png", { type: "image/png" }) });
    const text = JSON.stringify(model.orderFields);

    assert.doesNotMatch(text, /secret-name|blob:|http|\.png/i);
    assert.deepEqual(Object.keys(model.orderFields), ["paperProof"]);
  });

  it("never puts a back file on a blank-back order", () => {
    const blank: PaperSpec = { ...card, sides: SINGLE_SIDED };
    assert.equal(modelOf({ enabled: true, spec: blank, frontFile: null }).backFile, null);
  });

  it("starts with every side set to upload, and sends no delivery key until a choice is made", () => {
    const model = modelOf({ enabled: true, spec: card, frontFile: null });

    assert.deepEqual(model.delivery, { front: "upload", back: "upload" });
    assert.doesNotMatch(JSON.stringify(model.orderFields), /delivery/);
  });

  it("hands every paper product paper rows for the upload sheet, and every other flow none", () => {
    // Measured size: the rows carry its own pixel count.
    const measured = modelOf({ enabled: true, spec: card, frontFile: null }).guidance;
    assert.match(measured?.good ?? "", /3\.5" x 2" business card with bleed is 1,088 × 638 pixels/);

    // A paper product with no guides: paper rows still, with no pixel count to give.
    for (const id of ["flyers", "brochures", "menus", "presentation-folders", "booklets", "greeting-cards", "magnets"] as const) {
      const generic = modelOf({ enabled: true, spec: defaultPaperSpec(id), frontFile: null }).guidance;

      assert.ok(generic, id);
      assert.match(generic.bleed, /Extend your art past the cut line on every side/);
      assert.match(generic.safe, /1\/16 inch inside the cut line/);
      assert.doesNotMatch(JSON.stringify(generic), /sticker|vinyl|magenta|die-cut|\d,\d{3} ×/i);
    }

    // Not the paper flow: nothing, so the sheet reads exactly as it always did.
    assert.equal(modelOf({ enabled: false, spec: card, frontFile: null }).guidance, null);
  });

  it("starts on the front, with no corner zoomed", () => {
    const model = modelOf({ enabled: true, spec: card, frontFile: null });
    assert.equal(model.side, "front");
    assert.equal(model.corner, null);
  });
});
