import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import ApparelBuilder from "../features/apparel/ApparelBuilder";
import InkCountStepper, {
  inkLabel,
  maxArtColors,
} from "../features/apparel/InkCountStepper";
import { defaultApparelQuote } from "../lib/apparel";
import { locationColorCounts } from "../lib/apparel-pricing";
import { createStickerItem, defaultOrder } from "../lib/order";
import { designColorCount, screenPrintMinimum } from "../lib/print-minimums";
import {
  ARTWORK_TO_FOLLOW,
  getApparelFieldErrors,
  getItemFieldErrors,
  getOrderValidationErrors,
  getSignsDesignFieldErrors,
  waiveMissingArtwork,
  waiveMissingArtworkOnOrder,
} from "../lib/validation";

/**
 * The Pro Desk changes of 2026-12-15 (Gabe):
 *   - "no need to add art, unless we have it present. It's optional."
 *   - "the option to edit the print color count manually"
 * Client-last is a layout move in app/page.tsx and is checked on the preview.
 */

describe("art is optional on the Pro Desk", () => {
  test("a missing file reads as to-follow; a real file is left alone", () => {
    const file = { name: "art.png" };
    const withFile = { artwork: { file } };
    assert.equal(waiveMissingArtwork(withFile), withFile);
    assert.equal(
      waiveMissingArtwork({ artwork: { file: null } }).artwork.file,
      ARTWORK_TO_FOLLOW
    );
  });

  test("the waived order leaves the real order untouched", () => {
    const order = { ...defaultOrder, items: [createStickerItem()] };
    const waived = waiveMissingArtworkOnOrder(order);
    assert.equal(order.artwork.file, null);
    assert.equal(order.items[0].artwork.file, null);
    assert.equal(waived.items[0].artwork.file, ARTWORK_TO_FOLLOW);
  });

  test("stickers: no art problem once waived; the client is still required", () => {
    const order = {
      ...defaultOrder,
      items: [createStickerItem({ quantity: 50, widthInches: 3, heightInches: 3 })],
    };
    assert.ok(getItemFieldErrors(order.items[0]).artwork);
    assert.equal(getItemFieldErrors(waiveMissingArtwork(order.items[0])).artwork, undefined);

    const problems = getOrderValidationErrors(waiveMissingArtworkOnOrder(order));
    assert.ok(!problems.some((p) => /artwork/i.test(p)), problems.join(" | "));
    assert.ok(problems.includes("Enter your name."), problems.join(" | "));
  });

  test("apparel: no art problem once waived", () => {
    const apparel = {
      specialOrder: false,
      specialOrderNotes: "",
      quantity: 24,
      printLocations: ["Front"],
      inkColors: "1 color",
    };
    const order = {
      customer: { customerName: "", email: "" },
      artwork: { file: null },
      production: { needBy: "2099-01-01" },
    };
    assert.ok(getApparelFieldErrors(apparel, order, 24).artwork);
    const waived = getApparelFieldErrors(apparel, waiveMissingArtwork(order), 24);
    assert.equal(waived.artwork, undefined);
    assert.ok(waived.customerName);
    assert.ok(waived.customerEmail);
  });

  test("signs: no art problem once waived", () => {
    const design = {
      templateId: null,
      quantity: 2,
      customWidthInches: 24,
      customHeightInches: 18,
      artwork: { file: null },
      needsTypedSize: true,
    };
    assert.ok(getSignsDesignFieldErrors(design).artwork);
    assert.equal(
      getSignsDesignFieldErrors(waiveMissingArtwork(design)).artwork,
      undefined
    );
  });
});

describe("the typed print colour count", () => {
  test("labels the engine reads back", () => {
    assert.equal(inkLabel(1), "1 color");
    assert.equal(inkLabel(6), "6 colors");
  });

  test("the widest column less the underbase screen", () => {
    assert.equal(maxArtColors(false), 7);
    assert.equal(maxArtColors(true), 6);
  });

  test("a typed 6 on a dark shirt prices as 7 screens and needs 48 pieces", () => {
    const spec = {
      printLocations: ["Front"],
      inkColors: "1 color",
      inkColorsByLocation: { Front: inkLabel(6) },
      hasUnderbase: true,
    };
    assert.deepEqual(locationColorCounts(spec), [7]);
    assert.equal(screenPrintMinimum(designColorCount(spec)), 48);
  });

  test("a typed 1 on a white shirt is 1 screen and 12 pieces", () => {
    const spec = {
      printLocations: ["Front"],
      inkColors: "3 colors",
      inkColorsByLocation: { Front: inkLabel(1) },
      hasUnderbase: false,
    };
    assert.deepEqual(locationColorCounts(spec), [1]);
    assert.equal(screenPrintMinimum(designColorCount(spec)), 12);
  });

  test("the stepper says auto or by hand, and the screens", () => {
    const auto = renderToStaticMarkup(
      <InkCountStepper
        location="Front"
        value="2 colors"
        manual={false}
        autoValue="2 colors"
        artCount={2}
        hasUnderbase
        onSet={() => {}}
      />
    );
    assert.match(auto, /Print colors — Front/);
    assert.match(auto, /value="2"/);
    assert.match(auto, /\+1 white underbase = 3 screens/);
    assert.match(auto, /Auto: the art reads about 2 colors/);

    const manual = renderToStaticMarkup(
      <InkCountStepper
        location="Back"
        value="4 colors"
        manual
        autoValue="2 colors"
        artCount={2}
        hasUnderbase={false}
        onSet={() => {}}
        onUseAuto={() => {}}
      />
    );
    assert.match(manual, /Set by hand\./);
    assert.match(manual, /Use auto \(2\)/);
    assert.match(manual, /4 screens · no underbase/);
  });

  const noop = () => {};
  const builder = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
      <ApparelBuilder
        apparelQuote={{ ...defaultApparelQuote, printLocations: ["Front", "Back"], inkColorsByLocation: { Back: "3 colors" } }}
        artworkAnalysis={null}
        ssCatalogStatus="idle"
        hasSsProducts={false}
        filteredSsProducts={[]}
        apparelCategories={[]}
        selectedApparelCategory=""
        selectedSsProduct={null}
        selectedSsColor={null}
        selectedSsSize={null}
        sizeOptionsForBreakdown={["S", "M", "L"]}
        sizeQuantities={{}}
        onSelectCategory={noop}
        onSelectProduct={noop}
        onSelectColor={noop}
        onSelectSize={noop}
        onSelectGarmentType={noop}
        onSelectFallbackGarmentColor={noop}
        onTogglePrintLocation={noop}
        onSelectInkColors={noop}
        onSelectLocationInkColors={noop}
        onUpdateSpecialOrder={noop}
        onUpdateSizeQuantity={noop}
        onSetSizeQuantity={noop}
        onResetSizeBreakdown={noop}
        onSetRoughQuantity={noop}
        sizesEntered={false}
        {...(props as object)}
      />
    );

  test("the Pro Desk gets a box per spot; the website keeps its buttons", () => {
    const pro = builder({ inkCountTyped: true, onResetLocationInkColors: noop });
    assert.match(pro, /data-ink-count="Front"/);
    assert.match(pro, /data-ink-count="Back"/);
    assert.doesNotMatch(pro, /Ink Colors — Front/);

    const web = builder({});
    assert.doesNotMatch(web, /data-ink-count=/);
    assert.match(web, /Ink Colors — Front/);
  });

  test("a deal keeps its own ink buttons, even on the Pro Desk", () => {
    const deal = builder({
      inkCountTyped: true,
      fixedDeal: { quantity: 24, sizes: ["S"], placements: ["Front"], inks: ["1 color"] },
    });
    assert.doesNotMatch(deal, /data-ink-count=/);
  });
});

import CustomerForm from "../components/CustomerForm";
import NeedByDate from "../components/NeedByDate";

/** Gabe, 2026-12-16: fewer entry spots — 3, 5, 6 (and 7, 8, 9 in page.tsx). */
describe("fewer entry spots on the Pro Desk", () => {
  const noop = () => {};
  const customer = (collapseExtras: boolean) =>
    renderToStaticMarkup(
      <CustomerForm
        customerName=""
        company=""
        email=""
        phone=""
        notes=""
        heardAbout={[]}
        newsletterOptIn={false}
        onChange={noop}
        collapseExtras={collapseExtras}
      />
    );
  const date = (collapseDeadlineType: boolean) =>
    renderToStaticMarkup(
      <NeedByDate
        needBy=""
        deadlineType="Flexible"
        onNeedByChange={noop}
        onDeadlineTypeChange={noop}
        minDate="2026-12-20"
        turnaroundNote=""
        collapseDeadlineType={collapseDeadlineType}
      />
    );

  test("heard-about and newsletter go behind More options, still there", () => {
    const pro = customer(true);
    const at = pro.indexOf("data-more-options");
    assert.ok(at > -1);
    assert.ok(pro.indexOf("How did you hear about us?") > at);
    assert.ok(pro.indexOf("Email me occasional") > at);
    assert.doesNotMatch(customer(false), /data-more-options/);
  });

  test("how firm is the date goes behind More options, still there", () => {
    const pro = date(true);
    const at = pro.indexOf("data-more-options");
    assert.ok(at > -1);
    assert.ok(pro.indexOf("How firm is that date?") > at);
    assert.doesNotMatch(date(false), /data-more-options/);
  });
});
