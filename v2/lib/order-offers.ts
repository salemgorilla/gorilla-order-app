/**
 * WHAT ELSE THIS ORDER COULD BE: the upsells and the lower-cost routes the
 * details step shows under the builder (components/OrderOffers.tsx).
 *
 * Gabe, 2026-12-30: "can we better display the offers? I want to use the
 * strategy of upselling, down selling and whatever the other selling
 * strategies and apply them to our app".
 *
 * ── THE RULES ─────────────────────────────────────────────────────────────
 * 1. EVERY FIGURE IS A REAL PRICE. A row prices the changed order through
 *    the same engine that prices the order on screen and says the
 *    difference. No price, discount or saving is written in this file.
 * 2. THE DIFFERENCE IS THE ONE THE CUSTOMER WILL SEE. `delta` is what the
 *    estimate bar moves by when they take the row, tax included where the bar
 *    includes it. tests/order-offers.test.ts takes every row and checks.
 * 3. IF THIS FILE AND THE SCREEN DISAGREE, SAY NOTHING. Each builder is given
 *    the figure on the estimate bar and returns no rows unless it gets the
 *    same one for the order as it stands.
 * 4. NO STEP UP THAT ONE OF OUR DEALS BEATS. "24 tees instead of 12" is not
 *    offered at the regular price while the same 24 are a set-price deal for
 *    less; the deal is named instead, or the step is left out.
 * 5. NOTHING IS TAKEN FOR THE CUSTOMER. A row does something only when
 *    pressed. Nothing is added in advance, nothing counts down, and nothing
 *    claims that others bought it.
 *
 * "more" rows are worth spending on; "less" rows bring the total down and sit
 * behind a closed heading, so a customer who is happy with the price is not
 * talked out of it, and one who is not does not have to leave.
 */

import {
  nextRunBreak,
  quoteApparelCart,
  withApparelRush,
  type ApparelCartLine,
  type ApparelCartQuote,
} from "./apparel-cart";
import {
  apparelPrintSpec,
  resolveExtraGarmentLines,
  type ExtraGarmentLine,
} from "./apparel-cart-lines";
import { garmentPriceByRow } from "./apparel-blend";
import { getInkColorCount } from "./apparel-pricing";
import type { ApparelQuote } from "./apparel";
import { nextDtfBreak, isDtfQuote } from "./dtf";
import { isEmbroideryQuote, nextEmbroideryBreak } from "./embroidery";
import {
  HOODIE_SPECIAL,
  hoodieSpecialSides,
  hoodieSpecialUnitPrice,
  isHoodieSpecialOpen,
  regularBeatsHoodieSpecial,
  type HoodieSpecialSides,
} from "./hoodie-special";
import { isLightGarment } from "./light-garments";
import { designColorCount, EMBROIDERY_MINIMUM, screenPrintMinimum } from "./print-minimums";
import {
  garmentFamily,
  getPrintPlacement,
  placementsFor,
  togglePlacement,
} from "./print-placements";
import {
  getStickerMaterialPrice,
  quoteStickerCart,
} from "./pricing";
import {
  allowsDoubleSided,
  getFinishingOptions,
  getSignProduct,
  type SignsDesign,
} from "./signs";
import { quoteSignsCart, withSignsRush, type SignsCartQuote } from "./signs-cart";
import { signsPricingConfig } from "./signs-pricing-config";
import { STICKER_DEAL, stickerDealProblem } from "./sticker-deal";
import { SHOP } from "./shop";
import { getSignsTotals, getStickerTotals } from "./tax";
import { openTeeDeals, TEE_DEAL_FRONTS, teeDealTotal, type TeeDeal } from "./tee-deal";
import { firstDateWithoutRushFee } from "./rush";
import { formatNeedByDate, type TurnaroundLane } from "./turnaround";
import { snapQuantity } from "./units";
import type { Discount } from "./discount";
import type { SsCatalogColor, SsCatalogProduct } from "../features/types";

/** What pressing a row does. The page carries it out (app/page.tsx). */
export type OfferChange =
  | { type: "sticker-quantity"; quantity: number }
  | { type: "sticker-material"; material: string }
  | { type: "sticker-deal" }
  | { type: "pickup" }
  | { type: "sign-quantity"; quantity: number }
  | { type: "sign-update"; updates: Partial<SignsDesign> }
  | { type: "need-by"; needBy: string }
  | { type: "apparel-quantity"; quantity: number }
  | { type: "apparel-print"; updates: Partial<ApparelQuote> }
  | { type: "apparel-garment"; productId: string; colorName: string }
  | { type: "hoodie-special"; sides: HoodieSpecialSides }
  | { type: "tee-deal"; deal: TeeDeal; printLocation: string; inkColors: string };

export type OfferRow = {
  /** Lower case letters, digits and "_": it goes to analytics as is. */
  id: string;
  kind: "more" | "less";
  title: string;
  detail: string;
  /** Dollars the estimate moves by. Never rounded away, never hidden. */
  delta: number;
  /**
   * True when the figure rests on an assumption the row states: more shirts
   * in the sizes already entered.
   */
  approximate?: boolean;
  /** The button. Null when only the customer can do it (which sizes to add). */
  action: string | null;
  change: OfferChange;
};

const cents = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => `$${n.toFixed(2)}`;
const count = (n: number) => n.toLocaleString("en-US");
const same = (a: number, b: number) => Math.abs(a - b) < 0.005;

/** At least this much off before a lower-cost row is worth reading. */
const WORTH_SAYING = 1;

/* ----------------------------- Stickers ----------------------------- */

type StickerItem = {
  quantity: number;
  widthInches: number;
  heightInches: number;
  size: string;
  material: string;
  shape: string;
};

export type StickerOrderState = {
  items: readonly StickerItem[];
  deliveryMethod: string;
  shipZip?: string;
  discount?: Discount | null;
  deal?: string | null;
};

/** The sticker cart as the page prices it (recalculateOrder in app/page.tsx). */
function priceStickers(state: StickerOrderState) {
  const onDeal =
    state.deal === STICKER_DEAL.id && !stickerDealProblem(state.items);
  const discount = onDeal ? null : state.discount ?? null;
  const priceOf = (item: StickerItem, code: Discount | null) =>
    getStickerMaterialPrice(
      snapQuantity(item.quantity),
      item.material,
      item.size,
      { widthInches: item.widthInches, heightInches: item.heightInches },
      item.shape,
      code
    );

  const pricing = quoteStickerCart({
    materialPrices: onDeal
      ? [STICKER_DEAL.price]
      : state.items.map((item) => priceOf(item, discount)),
    listPrices: onDeal
      ? [STICKER_DEAL.price]
      : state.items.map((item) => priceOf(item, null)),
    deliveryMethod: state.deliveryMethod,
    items: state.items.map((item) => ({
      quantity: item.quantity,
      widthInches: item.widthInches,
      heightInches: item.heightInches,
    })),
    destZip: state.shipZip,
    discount,
    deal: onDeal,
  });

  return {
    pricing,
    /** Without shipping: what the stickers themselves cost. */
    goods: cents(pricing.stickerPrice + pricing.setupPrice + pricing.minimumPrice),
    shown: getStickerTotals(pricing).estimatedTotal,
  };
}

/** The pack sizes a bigger order steps to. */
const STICKER_STEPS = [50, 100, 250, 500, 1000, 2500, 5000];

export function stickerOffers(
  state: StickerOrderState,
  shownTotal: number
): OfferRow[] {
  const now = priceStickers(state);
  if (!same(now.shown, shownTotal)) return [];

  const rows: OfferRow[] = [];
  const [item] = state.items;
  const single = state.items.length === 1;
  const sized = single && item.widthInches > 0 && item.heightInches > 0;
  const quantity = single ? Math.floor(item.quantity) : 0;
  const onDeal = state.deal === STICKER_DEAL.id;

  const withItem = (updates: Partial<StickerItem>) =>
    priceStickers({ ...state, items: [{ ...item, ...updates }] });

  if (sized && quantity > 0 && !onDeal) {
    // The flat deal, for an order this size or smaller. While it covers the
    // same sticker, a regular-price step up starts past its count.
    const deal = priceStickers({
      ...state,
      deal: STICKER_DEAL.id,
      items: [{ ...item, quantity: STICKER_DEAL.quantity, material: STICKER_DEAL.material }],
    });
    const fits =
      quantity <= STICKER_DEAL.quantity &&
      item.widthInches <= STICKER_DEAL.maxInches &&
      item.heightInches <= STICKER_DEAL.maxInches;
    const dealIsLower =
      fits && item.material === STICKER_DEAL.material && deal.shown <= now.shown;

    // UPSELL 1: under the order minimum, more stickers cost next to nothing.
    // The most the minimum already covers, in tens.
    let covered = quantity;
    if (now.pricing.minimumPrice > 0 && !dealIsLower) {
      for (let q = Math.floor(quantity / 10) * 10 + 10; q <= 5000; q += 10) {
        if (withItem({ quantity: q }).goods > now.goods) break;
        covered = q;
      }
    }
    if (covered > quantity) {
      const then = withItem({ quantity: covered });
      rows.push({
        id: "sticker_fill_minimum",
        kind: "more",
        title: `${count(covered)} stickers at the same ${money(now.goods)} minimum`,
        detail: `Your order is at our minimum, which covers up to ${count(covered)} at this size. Only the tax moves.`,
        delta: cents(then.shown - now.shown),
        action: `Make it ${count(covered)}`,
        change: { type: "sticker-quantity", quantity: covered },
      });
    }

    // UPSELL 2: the next pack size, with what each one drops to.
    const next = STICKER_STEPS.find(
      (step) => step > (dealIsLower ? STICKER_DEAL.quantity : covered)
    );
    if (next) {
      const then = withItem({ quantity: next });
      const each = now.goods / quantity;
      const nextEach = then.goods / next;
      if (nextEach < each) {
        rows.push({
          id: "sticker_next_pack",
          kind: "more",
          title: `${count(next)} stickers instead of ${count(quantity)}`,
          detail: `${money(nextEach)} each, down from ${money(each)}. Same art, one setup.`,
          delta: cents(then.shown - now.shown),
          action: `Make it ${count(next)}`,
          change: { type: "sticker-quantity", quantity: next },
        });
      }
    }

    // DOWNSELL 1: the flat sticker deal, when this order would fit it.
    if (fits && now.shown - deal.shown >= WORTH_SAYING) {
      const changes = [
        quantity === STICKER_DEAL.quantity ? "" : `exactly ${STICKER_DEAL.quantity}`,
        item.material === STICKER_DEAL.material ? "" : `on ${STICKER_DEAL.material}`,
      ].filter(Boolean);
      rows.push({
        id: "sticker_deal",
        kind: "less",
        title: `The ${STICKER_DEAL.quantity} sticker deal, ${money(STICKER_DEAL.price)}`,
        detail: `Your size and shape${changes.length ? `, ${changes.join(", ")}` : ""}. Setup included. Paid in full, no codes.`,
        delta: cents(deal.shown - now.shown),
        action: "Use the deal",
        change: { type: "sticker-deal" },
      });
    }

    // DOWNSELL 2: the standard vinyl instead of a dearer one.
    if (item.material !== STICKER_DEAL.material) {
      const then = withItem({ material: STICKER_DEAL.material });
      if (now.shown - then.shown >= WORTH_SAYING) {
        rows.push({
          id: "sticker_standard_vinyl",
          kind: "less",
          title: `${STICKER_DEAL.material} instead of ${item.material}`,
          detail: "Our standard outdoor vinyl. Same size, shape and count.",
          delta: cents(then.shown - now.shown),
          action: "Switch vinyl",
          change: { type: "sticker-material", material: STICKER_DEAL.material },
        });
      }
    }
  }

  // DOWNSELL 3: pickup costs nothing.
  if (now.pricing.shippingPrice > 0) {
    const then = priceStickers({ ...state, deliveryMethod: "Pickup" });
    if (now.shown - then.shown >= WORTH_SAYING) {
      rows.push({
        id: "sticker_pickup",
        kind: "less",
        title: "Pick up in Salem instead of shipping",
        detail: `Free at ${SHOP.street}.`,
        delta: cents(then.shown - now.shown),
        action: "Pick up",
        change: { type: "pickup" },
      });
    }
  }

  return rows;
}

/* ------------------------ Signs, banners, posters ------------------------ */

export type SignsOrderState = {
  designs: readonly SignsDesign[];
  needBy: string;
  lane: TurnaroundLane;
};

function priceSigns(state: SignsOrderState): SignsCartQuote & { shown: number } {
  const quote = withSignsRush(quoteSignsCart([...state.designs]), {
    needBy: state.needBy,
    lane: state.lane,
  });
  return { ...quote, shown: quote.priceable ? getSignsTotals(quote).estimatedTotal : 0 };
}

const SIGN_NOUNS: Record<string, [string, string]> = {
  "vinyl-banner": ["banner", "banners"],
  poster: ["poster", "posters"],
};

export function signsOffers(state: SignsOrderState, shownTotal: number): OfferRow[] {
  const now = priceSigns(state);
  if (!now.priceable || !same(now.shown, shownTotal)) return [];

  const rows: OfferRow[] = [];

  if (state.designs.length === 1) {
    const [design] = state.designs;
    const product = getSignProduct(design.productId);
    const quantity = Math.floor(design.quantity);
    const [one, many] = SIGN_NOUNS[design.productId] ?? ["sign", "signs"];
    const withDesign = (updates: Partial<SignsDesign>) =>
      priceSigns({ ...state, designs: [{ ...design, ...updates }] });

    if (quantity > 0) {
      // UPSELL 1: the minimum, or a price break just ahead, already pays for
      // more than they asked for (never-pay-more in lib/signs-pricing.ts).
      let covered = quantity;
      for (let q = quantity + 1; q <= quantity + 25; q += 1) {
        const then = withDesign({ quantity: q });
        if (!then.priceable || then.shown > now.shown + 0.005) break;
        covered = q;
      }
      if (covered > quantity) {
        rows.push({
          id: "sign_same_price",
          kind: "more",
          title: `${count(covered)} ${many} for the price of ${count(quantity)}`,
          detail: now.minimumApplied
            ? `Your order is at the ${money(now.minimumApplied)} minimum, and that covers ${count(covered)}.`
            : `${count(covered)} is where the price per ${one} drops.`,
          delta: cents(withDesign({ quantity: covered }).shown - now.shown),
          action: `Make it ${count(covered)}`,
          change: { type: "sign-quantity", quantity: covered },
        });
      }

      // UPSELL 2: the next step on the yard sign board, or one more of
      // anything sold by the square foot, which shares the setup.
      const steps =
        product.pricingMethod === "yard"
          ? Object.values(signsPricingConfig.yardSigns.sizes)
              .flatMap((size) => size.tiers.map((tier) => tier.minQuantity))
              .sort((a, b) => a - b)
          : [covered + 1];
      const each = now.unitPrice;
      for (const step of steps) {
        if (step <= covered) continue;
        const then = withDesign({ quantity: step });
        if (!then.priceable || then.unitPrice >= each) continue;
        rows.push({
          id: "sign_next_step",
          kind: "more",
          title: `${count(step)} ${many} instead of ${count(quantity)}`,
          detail: `${money(then.unitPrice)} each, down from ${money(each)}. Same art, one setup.`,
          delta: cents(then.shown - now.shown),
          action: `Make it ${count(step)}`,
          change: { type: "sign-quantity", quantity: step },
        });
        break;
      }

      // UPSELL 3: a yard sign with nothing to stand it up.
      if (product.allowStakes && design.finishing !== "With Step Stakes") {
        const then = withDesign({ finishing: "With Step Stakes" });
        if (then.priceable) {
          const each = signsPricingConfig.yardSigns.stepStakePerSign;
          const delta = cents(then.shown - now.shown);
          // Under the order minimum the stakes are partly or wholly paid for
          // already, and "$2.58 each" beside "No extra cost" reads as a mistake.
          const detail =
            Math.abs(delta) < 0.005
              ? "Ready to push into the lawn. Our order minimum already covers it."
              : delta < each * quantity
                ? "Ready to push into the lawn. Our order minimum covers part of it."
                : `${money(each)} each, ready to push into the lawn.`;
          rows.push({
            id: "sign_stakes",
            kind: "more",
            title: quantity === 1 ? "Add a step stake" : `Add step stakes for all ${count(quantity)}`,
            detail,
            delta,
            action: "Add stakes",
            change: { type: "sign-update", updates: { finishing: "With Step Stakes" } },
          });
        }
      }

      // DOWNSELL 1: the lowest-priced material that takes the same job.
      const cheapest = product.materials
        .filter(
          (material) =>
            material !== design.material &&
            getFinishingOptions(product, material).includes(design.finishing) &&
            (!design.doubleSided || allowsDoubleSided(product, material))
        )
        .map((material) => ({ material, then: withDesign({ material }) }))
        .filter(({ then }) => then.priceable && now.shown - then.shown >= WORTH_SAYING)
        .sort((a, b) => a.then.shown - b.then.shown)[0];
      if (cheapest) {
        rows.push({
          id: "sign_material",
          kind: "less",
          title: `${cheapest.material} instead of ${design.material}`,
          detail: "Same size, same print.",
          delta: cents(cheapest.then.shown - now.shown),
          action: "Switch material",
          change: { type: "sign-update", updates: { material: cheapest.material } },
        });
      }

      // DOWNSELL 2: one printed side.
      if (design.doubleSided) {
        const then = withDesign({ doubleSided: false });
        if (then.priceable && now.shown - then.shown >= WORTH_SAYING) {
          rows.push({
            id: "sign_one_side",
            kind: "less",
            title: "Print one side only",
            detail: "Fine against a wall or a fence, where nobody sees the back.",
            delta: cents(then.shown - now.shown),
            action: "One side",
            change: { type: "sign-update", updates: { doubleSided: false } },
          });
        }
      }
    }
  }

  const rush = rushRow(now.shown, now.rushFee ?? 0, state.lane, (needBy) =>
    priceSigns({ ...state, needBy }).shown
  );
  if (rush) rows.push(rush);

  return rows;
}

/** DOWNSELL, any flow with a rush fee: the first date that does not carry it. */
function rushRow(
  shown: number,
  rushFee: number,
  lane: TurnaroundLane,
  priceAt: (needBy: string) => number
): OfferRow | null {
  if (!(rushFee > 0)) return null;
  const needBy = firstDateWithoutRushFee(lane);
  const saving = shown - priceAt(needBy);
  if (saving < WORTH_SAYING) return null;
  return {
    id: "drop_rush",
    kind: "less",
    title: `Move the date to ${formatNeedByDate(needBy)}`,
    detail: "The first date with no rush fee.",
    delta: cents(-saving),
    action: "Move the date",
    change: { type: "need-by", needBy },
  };
}

/* ------------------------------ Apparel ------------------------------ */

export type ApparelOrderState = {
  quote: ApparelQuote;
  product: SsCatalogProduct | null;
  color: SsCatalogColor | null;
  /** Null until sizes are entered: the estimate is then on the usual mix. */
  sizes: Record<string, number> | null;
  extraLines: ExtraGarmentLine[];
  products: SsCatalogProduct[];
  needBy: string;
  lane: TurnaroundLane;
};

function priceApparel(
  state: ApparelOrderState,
  changes: {
    quote?: Partial<ApparelQuote>;
    color?: SsCatalogColor;
    quantity?: number;
    needBy?: string;
  } = {}
): ApparelCartQuote {
  const quote = { ...state.quote, ...changes.quote };
  const color = changes.color ?? state.color;
  const line: ApparelCartLine = {
    id: "line-1",
    garmentLabel: "",
    colorName: color?.colorName ?? "",
    // A garment on the tee list has its own print prices (hasTeePrintPrices).
    catalogStyle: state.product?.catalogStyle,
    // The blank per piece comes from the count as entered; a bigger count is
    // that same mix of sizes, more of it.
    garmentPriceByRow: garmentPriceByRow(color, state.sizes, state.quote.quantity),
    quantity: changes.quantity ?? state.quote.quantity,
  };
  return withApparelRush(
    quoteApparelCart(
      [line, ...resolveExtraGarmentLines(state.extraLines, state.products)],
      apparelPrintSpec(
        { ...quote, garmentColor: color?.colorName ?? quote.garmentColor },
        state.extraLines
      )
    ),
    { needBy: changes.needBy ?? state.needBy, lane: state.lane }
  );
}

const inkLabel = (n: number) => `${n} color${n === 1 ? "" : "s"}`;
const placementName = (id: string) =>
  id === "Front" ? "front" : id === "Back" ? "back" : id.toLowerCase();

/** The two tees, plainer first. A step either way is the same print. */
const TEE_STEPS = { basic: "39", soft: "NL3600" } as const;

export function apparelOffers(
  state: ApparelOrderState,
  shownTotal: number
): OfferRow[] {
  const { quote, product, color, sizes } = state;
  if (quote.promo || quote.specialOrder || !product || !color) return [];

  const now = priceApparel(state);
  if (now.quantity <= 0 || now.priceByHand || !same(now.total, shownTotal)) return [];

  const rows: OfferRow[] = [];
  const single = state.extraLines.length === 0;
  const isDtf = isDtfQuote(quote);
  const isEmbroidery = isEmbroideryQuote(quote);
  const print = apparelPrintSpec(quote, state.extraLines);
  const screens = isDtf ? 0 : designColorCount(print);
  const underMinimum =
    !isDtf && now.quantity < (isEmbroidery ? EMBROIDERY_MINIMUM : screenPrintMinimum(screens));
  const inksAt = (location: string) =>
    getInkColorCount(quote.inkColorsByLocation?.[location] || quote.inkColors);
  const locations = quote.printLocations;
  const family = garmentFamily({ catalogStyle: product.catalogStyle });

  /* ---- worth adding ---- */

  // SAVE THE ORDER: too few pieces for this many screens. As a transfer it
  // can be ordered today, so say what that costs before they give up.
  if (underMinimum && !isEmbroidery) {
    const then = priceApparel(state, { quote: { printMethod: "dtf" } });
    rows.push({
      id: "apparel_dtf_no_minimum",
      kind: "more",
      title: `Print all ${count(now.quantity)} as DTF transfers`,
      detail: "Full color, no minimum. Priced at our usual print size; you can change it.",
      delta: cents(then.total - now.total),
      action: "Use DTF",
      change: { type: "apparel-print", updates: { printMethod: "dtf" } },
    });
  }

  // Hoodies that fit the 50 Hoodie Special, priced on it at a given run.
  // Never one that costs more than the same count here.
  const onSpecial = (pieces: number) => {
    const special = hoodieSpecialCost(state, inksAt, pieces);
    return special && priceApparel(state, { quantity: special.quantity }).total < special.total
      ? null
      : special;
  };
  let specialBeatsNextRun = false;

  // UPSELL 1: the next run size. When the run is already charged at a bigger
  // step (never pay more, lib/apparel-pricing.ts), that is the step to name.
  if (single && !underMinimum) {
    const target = isDtf
      ? nextDtfBreak(now.quantity)
      : now.printTierQuantity > now.quantity
        ? now.printTierQuantity
        : isEmbroidery
        ? nextEmbroideryBreak(now.quantity)
        : nextRunBreak(now, now.quantity);
    if (target) {
      const then = priceApparel(state, { quantity: target });
      const more = target - now.quantity;
      // Never "48 for $1,073" when the special is 50 for $1,050.
      const special = onSpecial(target);
      specialBeatsNextRun = special !== null && special.total <= then.total;
      // Nor 24 of the tee our 24 tee deal is on, for more than the deal.
      const teeDeal =
        product.catalogStyle === TEE_STEPS.basic ? teeDealFor(state, inksAt, target) : null;
      const beaten =
        specialBeatsNextRun || (teeDeal !== null && teeDealTotal(teeDeal) <= then.total);
      if (
        !then.priceByHand &&
        then.unitPrice < now.unitPrice &&
        then.total > now.total &&
        !beaten
      ) {
        rows.push({
          id: "apparel_next_run",
          kind: "more",
          title: `${count(target)} pieces instead of ${count(now.quantity)}`,
          detail: `${money(then.unitPrice)} each, down from ${money(now.unitPrice)}.${
            sizes ? ` Add ${count(more)} more in the sizes above.` : " Same art, one setup."
          }`,
          delta: cents(then.total - now.total),
          ...(sizes ? { approximate: true } : {}),
          action: sizes ? null : `Make it ${count(target)}`,
          change: { type: "apparel-quantity", quantity: target },
        });
      }
    }
  }

  // THE 50 HOODIE SPECIAL, when these hoodies would fit it.
  const special = hoodieSpecialMatch(state, now, onSpecial(now.quantity), specialBeatsNextRun);
  if (special) rows.push(special);

  // UPSELL 2: a back print.
  const canPrintBack = placementsFor(family).some((placement) => placement.id === "Back");
  if (
    !underMinimum &&
    canPrintBack &&
    locations.length === 1 &&
    getPrintPlacement(locations[0])?.side === "front"
  ) {
    const updates: Partial<ApparelQuote> = {
      printLocations: togglePlacement(locations, "Back"),
      inkColorsByLocation: { ...quote.inkColorsByLocation, Back: inkLabel(1) },
      // Like the front: a base on the back alone would double their minimum.
      ...(quote.whiteBaseOff.includes(locations[0])
        ? { whiteBaseOff: [...quote.whiteBaseOff, "Back"] }
        : {}),
    };
    const then = priceApparel(state, { quote: updates });
    rows.push({
      id: "apparel_back_print",
      kind: "more",
      title: isDtf ? "Add a full back print" : "Add a 1-color back print",
      detail: `${money((then.total - now.total) / now.quantity)} more a piece, setup included.${
        updates.whiteBaseOff ? " No white base, like the front." : ""
      }`,
      delta: cents(then.total - now.total),
      action: "Add the back",
      change: { type: "apparel-print", updates },
    });
  }

  // UPSELL 3 / DOWNSELL: the other tee, in the same colour.
  if (single) {
    const softer = product.catalogStyle === TEE_STEPS.basic;
    const otherStyle = softer
      ? TEE_STEPS.soft
      : product.catalogStyle === TEE_STEPS.soft
        ? TEE_STEPS.basic
        : null;
    const other = otherStyle
      ? state.products.find((candidate) => candidate.catalogStyle === otherStyle)
      : undefined;
    const otherColor = other?.colors.find(
      (candidate) =>
        candidate.colorName.toLowerCase() === color.colorName.toLowerCase() &&
        candidate.isAvailable &&
        Object.entries(sizes ?? {}).every(
          ([name, pieces]) =>
            !(pieces > 0) ||
            candidate.sizes.some((size) => size.sizeName === name && size.isAvailable)
        )
    );
    if (other && otherColor) {
      const then = priceApparel(state, { color: otherColor });
      const delta = cents(then.total - now.total);
      const priced = then.lines.every((line) => line.garmentUnitPrice > 0);
      const label = other.customerLabel || other.displayName;
      const change: OfferChange = {
        type: "apparel-garment",
        productId: other.id,
        colorName: otherColor.colorName,
      };
      if (priced && softer && delta > 0) {
        rows.push({
          id: "apparel_softer_tee",
          kind: "more",
          title: `The ${label}, in ${otherColor.colorName}`,
          detail: `A softer, retail-style shirt for ${money(delta / now.quantity)} more each.`,
          delta,
          action: "Upgrade",
          change,
        });
      } else if (priced && !softer && delta <= -WORTH_SAYING) {
        rows.push({
          id: "apparel_basic_tee",
          kind: "less",
          title: `The ${label}, in ${otherColor.colorName}`,
          detail: `Same print, ${money(-delta / now.quantity)} less each.`,
          delta,
          action: "Switch tee",
          change,
        });
      }
    }
  }

  /* ---- bringing it down ---- */

  const deal = single ? teeDealMatch(state, now, inksAt) : null;
  if (deal) rows.push(deal);

  const lower = (id: string, title: string, detail: string, action: string, updates: Partial<ApparelQuote>) => {
    const then = priceApparel(state, { quote: updates });
    if (now.total - then.total < WORTH_SAYING) return;
    rows.push({
      id,
      kind: "less",
      title,
      detail,
      delta: cents(then.total - now.total),
      action,
      change: { type: "apparel-print", updates },
    });
  };

  if (!isDtf && !isEmbroidery && !underMinimum) {
    // One ink fewer, on the busiest placement.
    const busiest = [...locations].sort((a, b) => inksAt(b) - inksAt(a))[0];
    const inks = busiest ? inksAt(busiest) : 1;
    if (busiest && inks > 1) {
      lower(
        "apparel_fewer_inks",
        `${inkLabel(inks - 1)} on the ${placementName(busiest)} instead of ${inks >= 5 ? "5 or more" : inks}`,
        "One less screen to make and print.",
        `Use ${inkLabel(inks - 1)}`,
        { inkColorsByLocation: { ...quote.inkColorsByLocation, [busiest]: inkLabel(inks - 1) } }
      );
    }
    lower(
      "apparel_dtf_instead",
      "DTF transfers instead of screen printing",
      "Full color, pressed on. Priced at our usual print size; you can change it.",
      "Use DTF",
      { printMethod: "dtf" }
    );
  }

  if (locations.length > 1) {
    const keep = locations.find((id) => getPrintPlacement(id)?.side === "front") ?? locations[0];
    lower(
      "apparel_one_print",
      `Print the ${placementName(keep)} only`,
      "One placement instead of " + locations.length + ".",
      "One print",
      { printLocations: [keep] }
    );
  }

  const rush = rushRow(now.total, now.rushFee ?? 0, state.lane, (needBy) =>
    priceApparel(state, { needBy }).total
  );
  if (rush) rows.push(rush);

  return rows;
}

/**
 * What these hoodies cost on the 50 Hoodie Special at `pieces`, or at its
 * smallest run if that is more. Null when the order does not fit the special,
 * or when regular pricing is lower at that count.
 */
function hoodieSpecialCost(
  state: ApparelOrderState,
  inksAt: (location: string) => number,
  pieces: number
): { quantity: number; unit: number; total: number } | null {
  const { quote, product, color } = state;
  if (
    !isHoodieSpecialOpen() ||
    product?.catalogStyle !== HOODIE_SPECIAL.catalogStyle ||
    state.extraLines.length > 0 ||
    isDtfQuote(quote) ||
    !HOODIE_SPECIAL.colors.some((known) => known.name === color?.colorName)
  ) {
    return null;
  }
  const { frontPlacements, backPlacements, minPieces, maxInksPerSide } = HOODIE_SPECIAL;
  const locations = quote.printLocations;
  const fronts = locations.filter((id) => frontPlacements.includes(id));
  const backs = locations.filter((id) => backPlacements.includes(id));
  if (fronts.length !== 1 || backs.length > 1 || fronts.length + backs.length !== locations.length) {
    return null;
  }
  if (locations.some((id) => inksAt(id) > maxInksPerSide)) return null;

  const quantity = Math.max(minPieces, pieces);
  if (
    regularBeatsHoodieSpecial({
      quantity,
      colorName: color?.colorName ?? "",
      printLocations: locations,
      inks: locations.map(inksAt),
    })
  ) {
    return null;
  }

  const unit = hoodieSpecialUnitPrice(locations);
  return { quantity, unit, total: cents(unit * quantity) };
}

/** These hoodies on the 50 Hoodie Special, when they fit it and it pays. */
function hoodieSpecialMatch(
  state: ApparelOrderState,
  now: ApparelCartQuote,
  special: ReturnType<typeof hoodieSpecialCost>,
  /** The special costs no more than the regular run this would step up to. */
  beatsNextRun: boolean
): OfferRow | null {
  if (!special) return null;
  const { quantity, unit } = special;
  const locations = state.quote.printLocations;
  const delta = cents(special.total - now.total);
  const change: OfferChange = { type: "hoodie-special", sides: hoodieSpecialSides(locations) };

  if (quantity === now.quantity) {
    return delta <= -WORTH_SAYING
      ? {
          id: "hoodie_special_same_count",
          kind: "less",
          title: `The same hoodies on the ${HOODIE_SPECIAL.name}`,
          detail: `${money(unit)} each, flat, setup included. Paid in full up front.`,
          delta,
          action: "Use the special",
          change,
        }
      : null;
  }

  // Half way there or more, or the next run costs as much anyway. Someone
  // after a dozen is not after fifty.
  if (now.quantity * 2 < HOODIE_SPECIAL.minPieces && !beatsNextRun) return null;
  return {
    id: "hoodie_special_step_up",
    kind: "more",
    title: `${quantity} hoodies on the ${HOODIE_SPECIAL.name}`,
    detail: `${money(unit)} each instead of ${money(now.unitPrice)}, setup included. You enter the ${quantity} sizes next. Paid in full up front.`,
    delta,
    action: "Use the special",
    change,
  };
}

/** The set-price tee deal whose rules this art fits, for a run of `pieces`. */
function teeDealFor(
  state: ApparelOrderState,
  inksAt: (location: string) => number,
  pieces: number
) {
  const { quote, color, product } = state;
  if (
    garmentFamily({ catalogStyle: product?.catalogStyle }) !== "tee" ||
    isDtfQuote(quote) ||
    quote.printLocations.length !== 1 ||
    !TEE_DEAL_FRONTS.includes(quote.printLocations[0])
  ) {
    return null;
  }
  const inks = inksAt(quote.printLocations[0]);
  const dark = !isLightGarment(color?.colorName ?? "");

  return (
    openTeeDeals().find(
      (candidate) =>
        pieces <= candidate.quantity &&
        inks <= candidate.maxInks &&
        inks + (dark ? 1 : 0) <= candidate.maxScreens
    ) ?? null
  );
}

/** That deal as a row, when it costs less than the order as it stands. */
function teeDealMatch(
  state: ApparelOrderState,
  now: ApparelCartQuote,
  inksAt: (location: string) => number
): OfferRow | null {
  const deal = teeDealFor(state, inksAt, now.quantity);
  if (!deal) return null;
  const [printLocation] = state.quote.printLocations;
  const inks = inksAt(printLocation);

  const delta = cents(teeDealTotal(deal) - now.total);
  if (delta > -WORTH_SAYING) return null;
  return {
    id: "tee_deal",
    kind: "less",
    title: `The ${deal.quantity} tee deal, ${money(teeDealTotal(deal))}`,
    detail: `Exactly ${deal.quantity} on the ${deal.blank} ${deal.garment}, ${inkLabel(inks)} on the front. Your shirt color, or the closest it comes in. You enter the sizes again. Paid in full up front.`,
    delta,
    action: "Use the deal",
    // The order's own print goes along, so nothing on it changes by itself.
    change: { type: "tee-deal", deal, printLocation, inkColors: inkLabel(inks) },
  };
}
