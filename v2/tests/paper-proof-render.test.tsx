/**
 * THE PAPER PROOF, RENDERED.
 *
 * The logic is held in the other paper-proof tests; this holds the drawing and
 * the card against the house rules that only show up on the page: three lines
 * that are told apart by more than colour, no raw hex in a component, a unique
 * pattern id for every copy of the drawing (two are on the page at once, and
 * one of them is display:none), and nothing a customer's file can inject.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import PaperProofSheet from "../components/preview/PaperProofSheet";
import PaperBackUpload from "../features/paper/PaperBackUpload";
import PaperProofCard from "../features/paper/PaperProofCard";
import type { PaperProofModel, PaperProofSideView } from "../features/paper/usePaperProof";
import { BUSINESS_CARD_SIZE, RACK_CARD_SIZE } from "../lib/paper";
import {
  PROOF_DELIVERIES,
  evaluateProof,
  type ProofDelivery,
  type ProofSideId,
  type ProofSideRead,
} from "../lib/paper-proof-checks";
import { DELIVERY_LABEL } from "../lib/paper-proof-copy";
import { SHOP } from "../lib/shop";
import { paperProofGeometry } from "../lib/paper-proof-geometry";
import { GUIDE_STYLE, coverRect, cornerView, proofDrawing } from "../lib/paper-proof-layout";

const MAKER = ["4", "o", "v", "e", "r"].join("");

const geometry = (layout: "wide" | "tall" = "wide", productId = "business-cards", size = BUSINESS_CARD_SIZE) => {
  const found = paperProofGeometry({ productId, size } as never, layout);
  assert.ok(found);
  return found;
};

describe("the drawing's layout, in inches", () => {
  const g = geometry();

  it("puts the bleed edge on the sheet, the cut 1/16 in, the safe line 1/8 in", () => {
    const drawing = proofDrawing(g, null);

    assert.deepEqual(drawing.sheet, { x: 0, y: 0, w: 3.625, h: 2.125 });
    assert.deepEqual(drawing.trim, { x: 0.0625, y: 0.0625, w: 3.5, h: 2 });
    assert.deepEqual(drawing.safe, { x: 0.125, y: 0.125, w: 3.375, h: 1.875 });
  });

  it("art that stops at the cut sits on the cut rectangle and the band is hatched", () => {
    const stops = proofDrawing(g, "trim");
    assert.deepEqual(stops.art, stops.trim);
    assert.equal(stops.hatch, true);
    assert.deepEqual(proofDrawing(g, "either").art, stops.trim);
  });

  it("art that reaches the bleed, or was scaled to fill, covers the sheet and nothing is hatched", () => {
    for (const fit of ["bleed", "cover"] as const) {
      const drawing = proofDrawing(g, fit);
      assert.deepEqual(drawing.art, drawing.sheet);
      assert.equal(drawing.hatch, false);
    }
  });

  it("no art at all is an empty sheet with a hatched band", () => {
    const drawing = proofDrawing(g, null);
    assert.equal(drawing.art, null);
    assert.equal(drawing.hatch, true);
  });

  it("leaves a margin around the sheet so an edge stroke is not clipped", () => {
    const { view, sheet } = proofDrawing(g, null);
    assert.ok(view.x < 0 && view.y < 0);
    assert.ok(view.w > sheet.w && view.h > sheet.h);
  });

  it("crops a picture to fill a box exactly as the SVG's slice does: centred, spilling on one axis", () => {
    const box = { x: 10, y: 20, w: 300, h: 200 };

    // Same shape: fills exactly.
    assert.deepEqual(coverRect({ w: 1500, h: 1000 }, box), box);

    // Taller than the box: matches the width, spills above and below, centred.
    const tall = coverRect({ w: 600, h: 1050 }, box);
    assert.equal(tall.w, 300);
    assert.equal(tall.h, 525);
    assert.equal(tall.x, 10);
    assert.equal(tall.y, 20 + (200 - 525) / 2);

    // Wider than the box: matches the height, spills left and right, centred.
    const wide = coverRect({ w: 2000, h: 1000 }, box);
    assert.equal(wide.h, 200);
    assert.equal(wide.w, 400);
    assert.equal(wide.x, 10 + (300 - 400) / 2);
    assert.equal(wide.y, 20);

    // Always at least the box, never less: no gap is left to show paper.
    for (const image of [{ w: 1, h: 1 }, { w: 9999, h: 3 }, { w: 3, h: 9999 }]) {
      const placed = coverRect(image, box);
      assert.ok(placed.w >= box.w - 1e-9 && placed.h >= box.h - 1e-9);
    }

    // No usable size: the box itself, rather than NaN.
    assert.deepEqual(coverRect({ w: 0, h: 0 }, box), box);
  });

  it("a corner zoom is a square window on that corner and stays inside the sheet", () => {
    for (const corner of ["top-left", "top-right", "bottom-left", "bottom-right"] as const) {
      const window = cornerView(g, corner);

      assert.equal(window.w, window.h);
      assert.ok(window.w <= Math.min(g.sheet.w, g.sheet.h) + 1e-9);
      assert.ok(window.x >= -0.06 && window.y >= -0.06);
      assert.ok(window.x + window.w <= g.sheet.w + 0.06 + 1e-9);
      assert.ok(window.y + window.h <= g.sheet.h + 0.06 + 1e-9);
    }

    // The bottom-right window shows the sheet's own far corner.
    const br = cornerView(g, "bottom-right");
    assert.ok(br.x + br.w >= g.sheet.w);
    assert.ok(br.y + br.h >= g.sheet.h);
  });
});

describe("the SVG", () => {
  const render = (props: Partial<Parameters<typeof PaperProofSheet>[0]> = {}) =>
    renderToStaticMarkup(
      <PaperProofSheet geometry={geometry()} fit={null} artUrl={null} corner={null} label="a drawing" {...props} />
    );

  it("is an image with a name, and draws the three lines each with its own dash", () => {
    const html = render();

    assert.match(html, /role="img"/);
    assert.match(html, /aria-label="a drawing"/);
    // Solid cut, dashed bleed, dotted safe: colour is never the only signal.
    assert.match(html, new RegExp(`stroke-dasharray="${GUIDE_STYLE.bleed.dash}"`));
    assert.match(html, new RegExp(`stroke-dasharray="${GUIDE_STYLE.safe.dash}"`));
    assert.equal(GUIDE_STYLE.cut.dash, undefined);
    assert.notEqual(GUIDE_STYLE.bleed.dash, GUIDE_STYLE.safe.dash);
  });

  it("draws each line twice: a paper halo underneath, the ink on top", () => {
    const html = render();

    assert.equal(html.split("stroke:var(--paper)").length - 1, 3);
    assert.match(html, /stroke:var\(--proof-bleed\)/);
    assert.match(html, /stroke:var\(--ink-black\)/);
    assert.match(html, /stroke:var\(--proof-safe\)/);
  });

  it("keeps the weight and the dash the same at every size", () => {
    const html = render();
    assert.equal(html.split('vector-effect="non-scaling-stroke"').length - 1, 6);
  });

  it("draws the customer's file only as an image source", () => {
    const html = render({ fit: "trim", artUrl: "blob:http://localhost/abc" });

    assert.match(html, /<image href="blob:http:\/\/localhost\/abc"/);
    assert.match(html, /preserveAspectRatio="xMidYMid slice"/);
    assert.doesNotMatch(html, /<foreignObject|<script|<iframe/i);
  });

  it("draws no picture when there is no file, and no picture for an address it was not given", () => {
    assert.doesNotMatch(render(), /<image/);
    assert.doesNotMatch(render({ fit: "trim", artUrl: null }), /<image/);
  });

  it("hatches the band only where no art reaches it, and always washes it", () => {
    assert.match(render({ fit: "trim", artUrl: "blob:x" }), /fill:url\(#proof-hatch-/);
    assert.doesNotMatch(render({ fit: "bleed", artUrl: "blob:x" }), /fill:url\(#proof-hatch-/);
    assert.match(render({ fit: "bleed", artUrl: "blob:x" }), /fill-opacity="0.55"/);
  });

  it("crops to a corner without changing the drawing", () => {
    const whole = render();
    const zoomed = render({ corner: "top-left" });

    assert.match(zoomed, /data-corner="top-left"/);
    assert.notEqual(whole.match(/viewBox="[^"]+"/)?.[0], zoomed.match(/viewBox="[^"]+"/)?.[0]);
    // Same rectangles either way.
    assert.equal(whole.match(/<rect /g)?.length, zoomed.match(/<rect /g)?.length);
  });

  it("gives every copy on a page its own pattern id", () => {
    // Two copies are on the page together (phone and wide). A pattern defined
    // in a display:none svg does not paint for the visible one, so a shared id
    // would quietly lose the hatching on whichever copy is shown.
    const html = renderToStaticMarkup(
      <>
        <PaperProofSheet geometry={geometry()} fit="trim" artUrl="blob:a" corner={null} label="a" />
        <PaperProofSheet geometry={geometry()} fit="trim" artUrl="blob:a" corner={null} label="b" />
      </>
    );

    const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, 2);
    assert.notEqual(ids[0], ids[1]);
    for (const id of ids) assert.match(id, /^[a-zA-Z0-9_-]+$/);
  });
});

describe("the card", () => {
  const noop = () => {};

  function model(
    overrides: Partial<PaperProofModel> & {
      front?: ProofSideRead;
      back?: ProofSideRead | null;
      /** What the customer said about each side with no file. */
      said?: Partial<Record<ProofSideId, ProofDelivery>>;
    } = {}
  ): PaperProofModel {
    const g = overrides.geometry === undefined ? geometry() : overrides.geometry;
    const front: ProofSideRead = overrides.front ?? { kind: "none" };
    const back = overrides.back === undefined ? { kind: "none" as const } : overrides.back;
    const results = g ? evaluateProof({ geometry: g, front, back, delivery: overrides.said }) : [];

    const view = (id: "front" | "back", read: ProofSideRead): PaperProofSideView | null => {
      const result = results.find((entry) => entry.side === id);
      return result
        ? { result, url: read.kind === "image" ? `blob:http://localhost/${id}` : null, fileName: read.kind === "none" ? null : `${id}.file` }
        : null;
    };

    return {
      supported: g !== null,
      geometry: g,
      layout: g?.layout ?? "wide",
      layoutBy: "default",
      printsBack: back !== null,
      side: "front",
      sides: { front: view("front", front), back: back ? view("back", back) : null },
      corner: null,
      backFile: null,
      delivery: { front: overrides.said?.front ?? "upload", back: overrides.said?.back ?? "upload" },
      guidance: null,
      orderFields: {},
      setLayout: noop,
      setSide: noop,
      setCorner: noop,
      setBackFile: noop,
      setDelivery: noop,
      proofParts: async () => ({ parts: [], bytes: 0, leftOut: false }),
      reset: noop,
      ...overrides,
    };
  }

  const html = (m: PaperProofModel) => renderToStaticMarkup(<PaperProofCard model={m} />);

  it("is a square black frame with one small label, the heading, and the spec row", () => {
    const out = html(model());

    assert.match(out, /Proof preview/);
    assert.match(out, /Your art on a business card/);
    assert.match(out, /Finished 3\.5&quot; x 2&quot; · bleed 1\/16&quot;/);
    assert.match(out, /border-2 border-\[var\(--ink-black\)\]/);
    assert.match(out, /class="spec mt-2/);
    assert.equal(out.split('class="eyebrow"').length - 1, 1);
    assert.doesNotMatch(out, /rounded|shadow|gradient/);
  });

  it("offers wide and tall as chips, with the current one pressed", () => {
    const out = html(model());

    assert.match(out, /aria-pressed="true"[^>]*>Wide</);
    assert.match(out, /aria-pressed="false"[^>]*>Tall</);

    const tall = html(model({ geometry: geometry("tall"), layout: "tall" }));
    assert.match(tall, /aria-pressed="true"[^>]*>Tall</);
    assert.match(tall, /Finished 2&quot; x 3\.5&quot;/);
  });

  it("says when the art decided the layout, and only then", () => {
    assert.match(html(model({ layoutBy: "art" })), /Matched to the shape of your art\./);
    assert.doesNotMatch(html(model({ layoutBy: "choice" })), /Matched to the shape/);
    assert.doesNotMatch(html(model({ layoutBy: "default" })), /Matched to the shape/);
  });

  it("shows the side chips only when two sides print", () => {
    assert.match(html(model()), />Front</);
    assert.match(html(model()), />Back</);

    const one = html(model({ back: null }));
    assert.doesNotMatch(one, />Back</);
    assert.doesNotMatch(one, />Side</);
  });

  it("with no art says so plainly, and draws the empty template", () => {
    const out = html(model());

    assert.match(out, /No artwork yet — that is fine\./);
    assert.match(out, /data-testid="paper-proof-sheet"/);
    assert.doesNotMatch(out, /<image/);
    // Nothing to speak about, so no verdict line and no rows.
    assert.doesNotMatch(out, /Looks right from here|worth a look/);
  });

  it("with a picture draws it, lists each side's rows under its own heading, and counts what is worth a look", () => {
    const out = html(model({ front: { kind: "image", w: 1050, h: 600, edgeInk: 1 }, layoutBy: "art" }));

    assert.match(out, /<image href="blob:http:\/\/localhost\/front"/);
    assert.match(out, /2 things worth a look\./);
    assert.match(out, /data-check="sharp"/);
    assert.match(out, /data-check="match-trim"/);
    assert.match(out, /data-check="stops-at-cut"/);
    assert.match(out, /data-check="no-back"/);
    assert.match(out, />Front<\/p>/);
    assert.match(out, />Back<\/p>/);
  });

  it("is polite to a screen reader: the verdict and each side's rows are live regions, the buttons are not", () => {
    const out = html(model({ front: { kind: "image", w: 1050, h: 600, edgeInk: 1 } }));

    // One for the verdict line, one per side's list.
    assert.equal(out.split('aria-live="polite"').length - 1, 3);
    assert.match(out, /<p aria-live="polite"[^>]*>2 things worth a look\./);
    assert.match(out, /<ul aria-live="polite"/);

    // A live region that held the choice buttons would read all of them out on
    // every change. The buttons sit outside every one.
    for (const region of out.matchAll(/<ul aria-live="polite".*?<\/ul>/g)) {
      assert.doesNotMatch(region[0], /<button/);
    }
  });

  it("a file it cannot draw is received, shown on a strip, and the template is empty", () => {
    const out = html(model({ front: { kind: "received", format: "pdf" } }));

    assert.match(out, /data-testid="paper-proof-received"/);
    assert.match(out, /Received: front\.file/);
    assert.match(out, /We can&#x27;t show this file here\./);
    assert.doesNotMatch(out, /<image/);
    assert.doesNotMatch(out, /Looks right from here/);
  });

  it("shows the legend with its three lines, and the caption", () => {
    const out = html(model());

    for (const name of ["Bleed edge", "Cut line", "Safe area"]) assert.ok(out.includes(name), name);
    assert.match(out, /Layout preview only\./);
    assert.match(out, /by hand/);
  });

  it("keeps the three-line key open on the working steps, and folds it into a disclosure on review", () => {
    const open = renderToStaticMarkup(<PaperProofCard model={model()} />);
    assert.match(open, /data-testid="paper-proof-key"/);
    assert.doesNotMatch(open, /<details|<summary/);

    const folded = renderToStaticMarkup(<PaperProofCard model={model()} compact />);
    assert.match(folded, /<details[^>]*data-testid="paper-proof-key"/);
    assert.match(folded, /<summary[^>]*min-h-\[48px\][^>]*>What the three lines mean</);

    // Folded, not removed: every line is still explained, and the caption stays.
    for (const text of ["Bleed edge", "Cut line", "Safe area", "Layout preview only."]) {
      assert.ok(folded.includes(text), text);
    }
  });

  it("offers a corner zoom, and the corner chips once it is on", () => {
    assert.match(html(model()), /Zoom in on a corner/);
    assert.doesNotMatch(html(model()), />Top left</);

    const zoomed = html(model({ corner: "top-right" }));
    assert.match(zoomed, /Show the whole business card/);
    assert.match(zoomed, />Top left</);
    assert.match(zoomed, />Bottom right</);
    assert.match(zoomed, /data-corner="top-right"/);
  });

  it("says rack card for a rack card", () => {
    const out = html(model({ geometry: geometry("tall", "rack-cards", RACK_CARD_SIZE), layout: "tall" }));

    assert.match(out, /Your art on a rack card/);
    assert.match(out, /We trim the rack card here\./);
  });

  it("renders nothing for a product with no guides", () => {
    assert.equal(html(model({ geometry: null, supported: false })), "");
  });

  it("names no maker and carries no price in anything it renders", () => {
    const out = [
      html(model()),
      html(model({ front: { kind: "image", w: 350, h: 200, edgeInk: 1 } })),
      html(model({ front: { kind: "received", format: "eps" } })),
    ].join("\n");

    assert.doesNotMatch(out, new RegExp(MAKER, "i"));
    assert.doesNotMatch(out, /\$|approved|print-ready/i);
  });

  it("says the layout is the same price either way, once, under the chips", () => {
    const out = html(model());

    assert.equal(out.split("Same price either way.").length - 1, 1);
    // Under the Wide / Tall chips, before the side chips.
    assert.ok(out.indexOf("Same price either way.") > out.indexOf(">Tall<"));
    assert.ok(out.indexOf("Same price either way.") < out.indexOf(">Front<"));
    // It states no amount.
    assert.doesNotMatch(out, /\$/);
  });

  describe("a side with no file can be sent another way", () => {
    const FRONT_ASKS = /How will you send your front art\?/;
    const BACK_ASKS = /How will you send your back art\?/;

    it("a side with no file asks four plain questions, 'Upload it here' being the one pressed", () => {
      const out = html(model());

      assert.match(out, FRONT_ASKS);
      for (const choice of PROOF_DELIVERIES) assert.ok(out.includes(DELIVERY_LABEL[choice].replace("'", "&#x27;")), choice);
      assert.match(out, /aria-pressed="true"[^>]*>Upload it here</);
      for (const other of ["email", "later", "other"] as const) {
        assert.match(out, new RegExp(`aria-pressed="false"[^>]*>${DELIVERY_LABEL[other].replace("'", "&#x27;")}<`));
      }
    });

    it("a side that has a file is not asked", () => {
      const out = html(model({ front: { kind: "image", w: 1050, h: 600, edgeInk: 1 } }));

      assert.doesNotMatch(out, FRONT_ASKS);
      // The back still has none, and the front has been dealt with, so the back asks.
      assert.match(out, BACK_ASKS);

      const both = html(model({ front: { kind: "image", w: 1050, h: 600, edgeInk: 1 }, back: { kind: "image", w: 1050, h: 600, edgeInk: 1 } }));
      assert.doesNotMatch(both, /How will you send/);
    });

    it("a received file is a file: the side is not asked", () => {
      assert.doesNotMatch(html(model({ front: { kind: "received", format: "pdf" } })), FRONT_ASKS);
    });

    it("an empty card asks about the front only, not two lists of four buttons", () => {
      const out = html(model());

      assert.match(out, FRONT_ASKS);
      assert.doesNotMatch(out, BACK_ASKS);
    });

    it("the back asks as soon as it is opened, or the front has been dealt with another way", () => {
      assert.match(html(model({ side: "back" })), BACK_ASKS);
      assert.match(html(model({ said: { front: "later" } })), BACK_ASKS);
    });

    it("one-sided products say 'your art', not 'your front art'", () => {
      const out = html(model({ back: null }));

      assert.match(out, /How will you send your art\?/);
      assert.doesNotMatch(out, /front art|back art/);
    });

    it("by email: the warning is replaced by a calm line that shows the shop's address as the footer does, and asks for the quote number", () => {
      const out = html(model({ front: { kind: "image", w: 1088, h: 638, edgeInk: 1 }, said: { back: "email" } }));

      assert.doesNotMatch(out, /Back not added/);
      assert.doesNotMatch(out, /data-check="no-back"/);
      assert.match(out, /data-delivery="email"/);
      assert.match(out, /You&#x27;ll email it\./);
      assert.match(out, new RegExp(`<a class="link" href="mailto:${SHOP.email}">${SHOP.email}</a>`));
      assert.match(out, /put your quote number in the message\. You get the number when you send this request\./);
      assert.match(out, /Send your back art or a link to/);
      // The verdict line follows: nothing is left that is worth a look.
      assert.match(out, /Looks right from here\./);
      assert.doesNotMatch(out, /thing(s)? worth a look/);
    });

    it("later, and a different type or size: each its own calm line, each with the address and the quote number", () => {
      for (const [choice, lead] of [["later", "You&#x27;ll send it later."], ["other", "You&#x27;ll send it separately."]] as const) {
        const out = html(model({ front: { kind: "image", w: 1088, h: 638, edgeInk: 1 }, said: { back: choice } }));

        assert.match(out, new RegExp(`data-delivery="${choice}"`));
        assert.ok(out.includes(lead), choice);
        assert.ok(out.includes(`href="mailto:${SHOP.email}"`), choice);
        assert.match(out, /quote number/);
        assert.doesNotMatch(out, /Back not added/);
      }
    });

    it("the confirmation is a calm note, not a pass and not a warning", () => {
      const out = html(model({ said: { front: "email" } }));
      const line = out.match(/<li data-delivery="email"[^>]*>/)?.[0] ?? "";

      assert.match(line, /bg-\[var\(--ash\)\]/);
      assert.doesNotMatch(line, /go-green|rush-red/);
    });

    it("choosing upload restores the checks: the warning is back and the confirmation is gone", () => {
      const said = html(model({ front: { kind: "image", w: 1088, h: 638, edgeInk: 1 }, said: { back: "later" } }));
      const restored = html(model({ front: { kind: "image", w: 1088, h: 638, edgeInk: 1 }, said: { back: "upload" } }));

      assert.doesNotMatch(said, /Back not added/);
      assert.match(restored, /Back not added\./);
      assert.doesNotMatch(restored, /data-delivery=/);
      assert.match(restored, /pick another way to send it below/);
    });

    it("a front sent another way is confirmed on the front, and warns the back it has not been dealt with", () => {
      const out = html(model({ said: { front: "email" } }));

      assert.match(out, /data-side="front"[\s\S]*data-delivery="email"/);
      assert.match(out, /data-check="no-back"/);
    });

    it("the choice group is not inside a live region, so a change reads the line and not every button", () => {
      const out = html(model({ front: { kind: "image", w: 1088, h: 638, edgeInk: 1 }, said: { back: "email" } }));

      for (const region of out.matchAll(/<ul aria-live="polite".*?<\/ul>/g)) {
        assert.doesNotMatch(region[0], /aria-pressed/);
      }
    });

    it("every choice is a round button, which is a 48px target", () => {
      const out = html(model());
      const buttons = [...out.matchAll(/<button[^>]*aria-pressed[^>]*>(Upload it here|I&#x27;ll [^<]+|I have a different[^<]+)</g)];

      assert.equal(buttons.length, 4);
      for (const button of buttons) assert.match(button[0], /class="btn chip /);
    });

    it("names no maker, no price and no approval", () => {
      const out = [
        html(model({ said: { front: "email" } })),
        html(model({ said: { front: "later", back: "other" }, side: "back" })),
      ].join("\n");

      assert.doesNotMatch(out, new RegExp(MAKER, "i"));
      assert.doesNotMatch(out, /\$|approved|print-ready|cost/i);
    });
  });

  it("puts a file's name on the page as text, never as markup", () => {
    const out = html(
      model({
        front: { kind: "received", format: "pdf" },
        sides: {
          front: {
            result: { side: "front", kind: "received", format: "pdf", checks: [{ id: "file", code: "cannot-draw" }] },
            url: null,
            fileName: '"><img src=x onerror=alert(1)>.pdf',
          },
          back: null,
        },
      })
    );

    assert.doesNotMatch(out, /<img src=x/);
    assert.match(out, /&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;\.pdf/);
  });
});

describe("the optional back box", () => {
  const baseModel = (overrides: Partial<PaperProofModel>): PaperProofModel => ({
    supported: true,
    geometry: geometry(),
    layout: "wide",
    layoutBy: "default",
    printsBack: true,
    side: "front",
    sides: { front: null, back: null },
    corner: null,
    backFile: null,
    delivery: { front: "upload", back: "upload" },
    guidance: null,
    orderFields: {},
    setLayout: () => {},
    setSide: () => {},
    setCorner: () => {},
    setBackFile: () => {},
    setDelivery: () => {},
    proofParts: async () => ({ parts: [], bytes: 0, leftOut: false }),
    reset: () => {},
    ...overrides,
  });

  it("is offered, as optional, where the back prints", () => {
    const out = renderToStaticMarkup(<PaperBackUpload proof={baseModel({})} directUploadEnabled={false} />);

    assert.match(out, /data-testid="paper-back-upload"/);
    assert.match(out, /Back artwork \(optional\)/);
    assert.match(out, /Your back is printed\./);
    assert.match(out, /Upload your artwork/);
    assert.doesNotMatch(out, /Remove back file/);
  });

  it("is not there at all where the back is blank, or the size has no proof", () => {
    assert.equal(renderToStaticMarkup(<PaperBackUpload proof={baseModel({ printsBack: false })} directUploadEnabled={false} />), "");
  });

  it("names the file once there is one, and offers to take it back, as a 48px target", () => {
    const out = renderToStaticMarkup(
      <PaperBackUpload
        proof={baseModel({ backFile: new File(["x"], "back-side.png", { type: "image/png" }) })}
        directUploadEnabled={false}
      />
    );

    assert.match(out, /back-side\.png/);
    assert.match(out, /Artwork received/);
    assert.match(out, /min-h-\[48px\][^>]*>Remove back file</);
  });
});

describe("house rules, read from the source", () => {
  const files = [
    "../components/preview/PaperProofSheet.tsx",
    "../features/paper/PaperProofCard.tsx",
    "../features/paper/usePaperProof.ts",
    "../features/paper/PaperBackUpload.tsx",
    "../lib/paper-proof-render.ts",
  ];

  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    const code = strip(source);

    it(`${file.split("/").pop()} has no raw hex, no shadow and no radius`, () => {
      assert.doesNotMatch(code, /#[0-9a-fA-F]{3,8}\b/, "raw hex: add a token");
      assert.doesNotMatch(code, /\brounded|shadow|gradient/i);
    });

    it(`${file.split("/").pop()} names no maker`, () => {
      assert.doesNotMatch(source, new RegExp(MAKER, "i"));
    });

    it(`${file.split("/").pop()} never removes focus`, () => {
      assert.doesNotMatch(code, /outline-none|outline:\s*none|focus:outline-0/);
    });
  }

  it("the card's buttons are 48px targets", () => {
    const source = readFileSync(new URL("../features/paper/PaperProofCard.tsx", import.meta.url), "utf8");
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    assert.match(source, /min-h-\[48px\]/);
    assert.match(css, /\.btn \{[^}]*min-height: 48px;/);
  });

  it("the two guide inks are tokens, drawn by name", () => {
    assert.equal(GUIDE_STYLE.bleed.ink, "var(--proof-bleed)");
    assert.equal(GUIDE_STYLE.safe.ink, "var(--proof-safe)");
    assert.equal(GUIDE_STYLE.cut.ink, "var(--ink-black)");
  });
});
