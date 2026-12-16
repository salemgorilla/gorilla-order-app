import { MAX_STICKER_SIZE_INCHES } from "./units";
import { looksLikeEmailAddress } from "./email-address";
import { todayIso, type TurnaroundLane } from "./turnaround";
// The floor the FORM enforces is the rush floor where rush is offered
// (lib/rush.ts) — picking a rush date is allowed and priced, not refused.
// Below even that, the answer is still the phone.
import { isNeedByRefused, needByRefusedError } from "./rush";
import { orderProblemsByStep, type FieldProblem } from "./steps";
import { Order, StickerItem } from "../types/order";
import { validatePaperSpec, type PaperSpec } from "./paper";
import { designColorCount, screenPrintMinimumMessage } from "./print-minimums";
import { HOODIE_SPECIAL, hoodieSpecialFieldErrors } from "./hoodie-special";
import { teeDealFor, teeDealProblem } from "./tee-deal";

/**
 * The email rule, once, for all three flows.
 *
 * ── WHAT THE OLD RULE LET THROUGH ─────────────────────────────────────────
 * All three flows checked `!email.trim()` and nothing else, so the single
 * character "x" was a valid email address as far as this app was concerned.
 * So were "dana@", "@example.com", "no at sign" and — the one a real customer
 * actually types — "dana@gmailcom".
 *
 * Nothing downstream caught it, because everything downstream assumed this
 * layer had. The address became the Printavo contact, the recipient of a live
 * payment link, and the second half of the /track lookup, and the customer
 * got a green confirmation screen for an order nobody could ever reach them
 * about. For stickers that means an unpayable invoice; for signs and apparel
 * it means a quote request the shop cannot answer.
 *
 * Three copies of an insufficient rule is how it survived this long, so there
 * is now one copy, and it is the same predicate lib/email.ts uses before it
 * hands an address to a mail provider. The two layers cannot disagree.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function getEmailError(email: string) {
  if (!email.trim()) return "Enter your email.";

  if (!looksLikeEmailAddress(email)) {
    // Names the fix rather than just the failure: "invalid" tells someone
    // staring at an address that looks fine to them precisely nothing.
    return "Check your email address — it needs an @ and a domain, like name@example.com.";
  }

  return null;
}

/** Five digits, nothing else. ZIP+4 is accepted by taking the first five. */
export function isUsZip(value: unknown): boolean {
  return /^\d{5}$/.test(String(value ?? "").trim().slice(0, 5)) && String(value ?? "").trim().length >= 5;
}

/** The subset of FieldKey that belongs to one design rather than the order. */
export type ItemFieldKey = "artwork" | "width" | "height" | "quantity";

// Names the limit and the way round it, in one line: this is read by
// somebody who has just typed a number the shop cannot print.
const OVER_MAX_STICKER_SIZE = `Stickers go up to ${MAX_STICKER_SIZE_INCHES}" — for anything bigger, use Signs & Banners or email us.`;

export type ItemFieldErrors = Partial<Record<ItemFieldKey, string>>;

/**
 * Per-design failures.
 *
 * Split out from the order-level rules so the cart can mark the card that is
 * actually wrong. With one design this returns exactly what the old
 * single-product checks returned, which is what makes the cart migration a
 * no-op for a single-design order.
 */
export function getItemFieldErrors(item: StickerItem): ItemFieldErrors {
  const errors: ItemFieldErrors = {};

  if (!item.artwork.file) {
    errors.artwork = "Upload your artwork before submitting.";
  }

  // A blank width or height is not harmless. getAreaSqIn falls back to parsing
  // the legacy preset label when dimensions are 0, and that label defaults to
  // 3" — so clearing a box silently repriced the design as a 3" square and,
  // for stickers, auto-generated a payment link at that price. Blocking submit
  // is the fix; the fallback stays for old quotes that still carry presets.
  if (!(item.widthInches > 0)) {
    errors.width = "Enter a width.";
  } else if (item.widthInches > MAX_STICKER_SIZE_INCHES) {
    errors.width = OVER_MAX_STICKER_SIZE;
  }

  if (!(item.heightInches > 0)) {
    errors.height = "Enter a height.";
  } else if (item.heightInches > MAX_STICKER_SIZE_INCHES) {
    errors.height = OVER_MAX_STICKER_SIZE;
  }

  if (!(item.quantity > 0)) {
    errors.quantity = "Enter how many you need.";
  }

  return errors;
}

/**
 * Every input any flow can mark as invalid.
 *
 * One union across stickers, signs and apparel rather than three: only one
 * builder is mounted at a time, so the keys cannot collide, and the page can
 * hold a single errors object instead of switching shape per flow.
 */
export type FieldKey =
  | "artwork"
  | "needBy"
  | "customerName"
  | "customerEmail"
  | "width"
  | "height"
  | "quantity"
  | "printLocations"
  | "specialOrderNotes"
  /** The apparel cart's extra garment lines — see lib/apparel-cart-lines. */
  | "garmentLines"
  /** Stickers, when shipped: the ZIP that decides the USPS zone. */
  | "shipZip"
  /** Paper printing: the product/stock/size/quantity choice (lib/paper.ts). */
  | "paperSpec";

/** Field key -> the short message shown under that field. */
export type FieldErrors = Partial<Record<FieldKey, string>>;

/**
 * Per-field messages for the sticker flow.
 *
 * Deliberately shorter than the summary strings below: these sit directly
 * under a labelled box, so repeating the label in the message is noise.
 * Sentence case, never mono — mono is spec furniture, not prose.
 */
export function getOrderFieldErrors(
  order: Order,
  /** Injectable so tests do not depend on the day they run. */
  today: string = todayIso()
): FieldErrors {
  const errors: FieldErrors = {};

  // Walks the cart and reports the FIRST design with a problem.
  //
  // FieldErrors is one flat map because only one builder is mounted at a
  // time, and that still holds — what changed is that a flow can now have
  // several designs. Reporting the earliest failure keeps submit's "jump to
  // the first thing wrong" behaviour honest in reading order. Per-design
  // marks need a per-item error map; see getItemFieldErrors below, which is
  // what the cart UI uses to mark the right card.
  const firstBroken = order.items.find(
    (item) => Object.keys(getItemFieldErrors(item)).length > 0
  );

  if (firstBroken) {
    Object.assign(errors, getItemFieldErrors(firstBroken));
  }

  // Only when shipping, and only stickers come through here. The ZIP is
  // what the USPS zone — and so the shipping price — is read from, and a
  // shipped order with no ZIP is one the app cannot price honestly.
  if (order.production.deliveryMethod === "Ship") {
    if (!isUsZip(order.production.shipZip)) {
      errors.shipZip = "Enter the 5-digit ZIP code we're shipping to.";
    }
  }

  if (!order.production.needBy) {
    errors.needBy = "Enter the date you need this in hand.";
  } else if (isNeedByRefused(order.production.needBy, "fast", today)) {
    // Stickers ride the fast lane (lib/turnaround.ts) — and of the three
    // flows this is the one where the floor really matters: stickers
    // auto-bill, so an impossible in-hand date could be PAID for before
    // anyone at the shop reads it.
    errors.needBy = needByRefusedError("fast", today);
  }

  if (!order.customer.customerName.trim()) {
    errors.customerName = "Enter your name.";
  }

  const emailError = getEmailError(order.customer.email);
  if (emailError) {
    errors.customerEmail = emailError;
  }

  // Phone is optional (matches the apparel flow) — collected but not required.

  return errors;
}

/**
 * The same failures as a summary list, for the checklist panel and the
 * submit message.
 *
 * Derived from the field map rather than re-running the rules, so the list
 * and the per-field marks can never disagree about what is missing. Width and
 * height collapse back into one sentence here because the summary reads as
 * prose; beside two adjacent boxes they need their own short messages.
 */
export function getOrderValidationErrors(order: Order) {
  const fields = getOrderFieldErrors(order);
  const problems: FieldProblem[] = [];

  if (fields.artwork) {
    problems.push({ field: "artwork", message: "Upload your artwork." });
  }

  if (fields.width || fields.height) {
    problems.push({
      field: "width",
      message: "Enter the width and height of your sticker.",
    });
  }

  if (fields.quantity) {
    problems.push({ field: "quantity", message: fields.quantity });
  }

  if (fields.needBy) {
    problems.push({ field: "needBy", message: fields.needBy });
  }

  // The field list above is what SUBMIT reads. The ZIP rule was in
  // getOrderFieldErrors for a day before it was here, and in that day a
  // shipped order with a four-digit ZIP went straight through to the
  // payment link — the box turned red on the details step and nothing
  // else cared. Every key in FieldKey that can fail has to be in this list.
  if (fields.shipZip) {
    problems.push({ field: "shipZip", message: fields.shipZip });
  }

  if (fields.customerName) {
    problems.push({ field: "customerName", message: fields.customerName });
  }

  if (fields.customerEmail) {
    problems.push({ field: "customerEmail", message: fields.customerEmail });
  }

  // Sorted by the step that owns each field, so this list and the form ask in
  // the same order. See orderProblemsByStep.
  return orderProblemsByStep(problems);
}

export function isOrderReady(order: Order) {
  return getOrderValidationErrors(order).length === 0;
}

/**
 * Sign and banner failures.
 *
 * Lived inside app/page.tsx as a closure over component state, which meant the
 * one flow that quotes large-format work had rules nothing could test. That is
 * how the quantity check came to be missing in the first place: stickers and
 * apparel both had one, signs did not, and there was no suite to notice the
 * gap. Pure function, same shape as the sticker rules above, so it can be.
 *
 * Takes only what it reads. `order` supplies the customer, the artwork file
 * and the date; `signsQuote` supplies everything about the sign itself.
 */
export type SignsDesignInput = {
  /** null when the customer is uploading their own art rather than using a template. */
  templateId: string | null;
  quantity: number;
  customWidthInches: number;
  customHeightInches: number;
  artwork: { file: unknown };
  /**
   * False only for products whose size is fixed by the shop — yard signs are
   * made at one size and show no width or height field.
   */
  needsTypedSize: boolean;
};

/**
 * One design's own failures.
 *
 * Split out when signs grew a design list, for the same reason
 * getItemFieldErrors exists for stickers: the flat map below can only name
 * ONE artwork problem, and with three designs on screen the customer needs to
 * know WHICH one is missing a file.
 */
export function getSignsDesignFieldErrors(
  design: SignsDesignInput
): ItemFieldErrors {
  const errors: ItemFieldErrors = {};

  // A template IS the artwork. Choosing one replaces the upload rather than
  // adding to it, so requiring a file as well would make a finished design
  // unsubmittable.
  if (!design.templateId && !design.artwork.file) {
    errors.artwork = "Upload your artwork, or start from one of our templates.";
  }

  if (!(design.quantity > 0)) {
    errors.quantity = "Enter how many you need.";
  }

  // Every size is typed now except the yard sign, which is frozen at
  // 18" x 24" and shows no width or height field at all.
  if (design.needsTypedSize) {
    if (!(design.customWidthInches > 0)) {
      errors.width = "Enter a width.";
    }

    if (!(design.customHeightInches > 0)) {
      errors.height = "Enter a height.";
    }
  }

  return errors;
}

export function getSignsFieldErrors(
  designs: SignsDesignInput[],
  order: {
    customer: { customerName: string; email: string };
    production: { needBy: string };
  },
  /**
   * Required, not defaulted: this validator serves both halves of the
   * banners/signs hard split, and they sit in different turnaround lanes —
   * banners next-business-day with stickers, yard and rigid signs on
   * apparel's 14-business-day floor. A default would silently pick one
   * family's promise for the other.
   */
  lane: TurnaroundLane,
  today: string = todayIso(),
  /**
   * The quote's own "my material / size / finish isn't listed", when it is
   * ticked. Optional so every existing caller is unchanged.
   */
  special: { specialOrder?: boolean; specialOrderNotes?: string } = {}
): FieldErrors {
  const errors: FieldErrors = {};

  if (!order.customer.customerName.trim()) {
    errors.customerName = "Enter your name.";
  }

  const emailError = getEmailError(order.customer.email);
  if (emailError) {
    errors.customerEmail = emailError;
  }

  if (!order.production.needBy.trim()) {
    errors.needBy = "Enter the date you need this in hand.";
  } else if (isNeedByRefused(order.production.needBy, lane, today)) {
    errors.needBy = needByRefusedError(lane, today);
  }

  /**
   * A special order with an empty box is the worst of both worlds: the
   * payment link is withheld AND the shop has nothing to quote from, so the
   * customer waits on a reply nobody can write. The same rule apparel has.
   */
  if (special.specialOrder && !String(special.specialOrderNotes || "").trim()) {
    errors.specialOrderNotes = "Tell us what you need.";
  }

  /**
   * Walks the designs and reports the FIRST with a problem, exactly as
   * getOrderFieldErrors does for the sticker cart.
   *
   * FieldErrors is one flat map because only one builder is mounted at a
   * time, and that still holds — what changed is that signs can now have
   * several designs. Reporting the earliest failure keeps submit's "jump to
   * the first thing wrong" behaviour honest in reading order; the per-design
   * marks come from getSignsDesignFieldErrors above.
   *
   * The quantity rule in particular used to be unreachable, and its comment
   * said so and treated it as fine: "NumberField snaps to a minimum of 1 on
   * blur, so a customer typing in the box cannot get a zero past this today."
   * That spring-back WAS the bug — clearing "How many" silently sold the
   * customer one sign. NumberField now leaves a cleared box cleared, so this
   * fires for the ordinary typing customer, which is who it was always for.
   */
  for (const design of designs) {
    const designErrors = getSignsDesignFieldErrors(design);

    for (const [key, message] of Object.entries(designErrors) as Array<
      [keyof ItemFieldErrors, string]
    >) {
      if (!errors[key]) {
        errors[key] = message;
      }
    }
  }

  return errors;
}

/**
 * The signs problem list, as sentences.
 *
 * ── WHY THIS IS NOT IN THE COMPONENT ──────────────────────────────────────
 * It was, and AGENTS.md says why that is a mistake: "the rules nothing could
 * test were the ones with gaps." This one proved it. Template wording errors
 * were named by design — "Design 2: Enter the address" — while artwork,
 * quantity and size were read off the flat FieldErrors map, which reports the
 * first design with a problem and drops which one it was.
 *
 * So a three-design quote missing a file on design 2 said "Upload your
 * artwork." and nothing more. The customer looked at design 1, found a file
 * on it, and had nowhere to go — the exact dead end the step mapping exists
 * to prevent, arrived at from a different direction.
 *
 * Order-level problems stay unqualified: there is one name, one address and
 * one date however many designs the quote holds.
 */
export function getSignsValidationSummary(
  designs: Array<SignsDesignInput & { templateTextErrors?: Record<string, string> }>,
  order: {
    customer: { customerName: string; email: string };
    production: { needBy: string };
  },
  lane: TurnaroundLane,
  today: string = todayIso(),
  special: { specialOrder?: boolean; specialOrderNotes?: string } = {}
): string[] {
  const fields = getSignsFieldErrors(designs, order, lane, today, special);
  const problems: FieldProblem[] = [];

  // Order-level: one name, one address, one date, however many designs.
  if (fields.customerName) {
    problems.push({ field: "customerName", message: fields.customerName });
  }
  if (fields.customerEmail) {
    problems.push({ field: "customerEmail", message: fields.customerEmail });
  }
  if (fields.needBy) {
    problems.push({ field: "needBy", message: fields.needBy });
  }
  if (fields.specialOrderNotes) {
    problems.push({
      field: "specialOrderNotes",
      message: "Tell us what you need for your special order.",
    });
  }

  const many = designs.length > 1;

  designs.forEach((design, index) => {
    const own = getSignsDesignFieldErrors(design);
    const prefix = many ? `Design ${index + 1}: ` : "";

    if (own.artwork) {
      problems.push({
        field: "artwork",
        message: `${prefix}Upload your artwork.`,
      });
    }

    if (own.quantity) {
      problems.push({ field: "quantity", message: `${prefix}${own.quantity}` });
    }

    // One sentence for two boxes: the summary reads as prose, the fields get
    // their own short messages.
    if (own.width || own.height) {
      problems.push({
        field: "width",
        message: `${prefix}Enter the width and height.`,
      });
    }

    for (const message of Object.values(design.templateTextErrors || {})) {
      // No FieldKey of their own — template fields are per-template and would
      // have to join the union for every template anyone adds. They live on
      // the details step regardless.
      problems.push({ step: "details", message: `${prefix}${message}` });
    }
  });

  return orderProblemsByStep(problems);
}

/**
 * Apparel failures.
 *
 * Extracted from app/page.tsx for the same reason as the sign rules above: as
 * a closure over component state, nothing could test them. Apparel is the
 * flow with the most conditional structure of the three — a special order
 * skips half the rules — which makes it the one least safe to leave untested.
 *
 * `sizeQuantityTotal` is passed in rather than derived here. It is the sum of
 * the size grid, and the component already computes it and syncs `quantity` to
 * it; recomputing it from the breakdown string in a second place is exactly
 * the kind of duplicate arithmetic that drifts.
 */
/**
 * The apparel problem list, as sentences.
 *
 * Lived in app/page.tsx until signs proved why that is a bad place for it:
 * a list nothing can test is a list with a gap in it, and apparel was the
 * last flow still assembling one there. It is also the flow with the most
 * conditional structure, so it had the most to get wrong.
 *
 * Ordered by FIELD_STEP like the other two, so all three checklists ask in
 * the same sequence the form does.
 */
export function getApparelValidationSummary(
  apparelQuote: Parameters<typeof getApparelFieldErrors>[0],
  order: Parameters<typeof getApparelFieldErrors>[1],
  sizeQuantityTotal: number,
  today: string = todayIso(),
  extraLineErrors: Record<string, string> = {}
): string[] {
  const fields = getApparelFieldErrors(
    apparelQuote,
    order,
    sizeQuantityTotal,
    today,
    extraLineErrors
  );
  const problems: FieldProblem[] = [];

  // Pushed straight from the field map, as stickers and signs already do.
  // These used to be re-worded here into passive spec voice ("Customer name
  // is required.") while the other two flows said "Enter your name." — one
  // checklist panel speaking differently depending on which product the
  // customer happened to pick.
  if (fields.customerName) {
    problems.push({ field: "customerName", message: fields.customerName });
  }
  if (fields.customerEmail) {
    problems.push({ field: "customerEmail", message: fields.customerEmail });
  }
  if (fields.artwork) {
    // With a file in, the artwork problem is about the file (the hoodie
    // special's colour check), not a missing upload; saying "Upload your
    // artwork" beside an uploaded file sends the customer in a circle.
    problems.push({
      field: "artwork",
      message: order.artwork.file ? fields.artwork : "Upload your artwork.",
    });
  }
  if (fields.needBy) {
    problems.push({ field: "needBy", message: fields.needBy });
  }
  if (fields.specialOrderNotes) {
    problems.push({
      field: "specialOrderNotes",
      message: "Tell us what you need for your special order.",
    });
  }
  if (fields.quantity) {
    problems.push({ field: "quantity", message: fields.quantity });
  }
  if (fields.printLocations) {
    problems.push({ field: "printLocations", message: fields.printLocations });
  }
  if (fields.garmentLines) {
    problems.push({ field: "garmentLines", message: fields.garmentLines });
  }
  // No sizeBreakdown rule any more: sizes are optional at estimate time —
  // the blend covers them and the quantity rule above owns the count.

  return orderProblemsByStep(problems);
}

export function getApparelFieldErrors(
  apparelQuote: {
    specialOrder: boolean;
    specialOrderNotes: string;
    quantity: number;
    printLocations: string[];
    /**
     * The print's ink colours, for the colour-based minimum (lib/print-
     * minimums.ts). Optional so a caller that only checks the contact rules
     * need not build a print spec; page.tsx always passes the real quote,
     * so the live form always checks the minimum.
     */
    inkColors?: string;
    inkColorsByLocation?: Record<string, string>;
    /** A white underbase under the print: one more colour (Gabe, 2026-11-21). */
    hasUnderbase?: boolean;
    /**
     * Pieces across EVERY garment line on the quote. The minimum is per
     * design and a quote is one design, so 12 tees and 12 hoodies count as
     * 24. Defaults to `quantity` (a quote of one garment).
     */
    totalQuantity?: number;
    /**
     * The configured garment's customer-facing name, when the catalogue has
     * answered — "Premium Soft Tee". Optional: the fallback garment list and
     * the request flow have no catalogue label, and the message falls back
     * to the words it has always used.
     */
    garmentLabel?: string;
    /**
     * A flat-rate offer the customer chose — "hoodie-50" is the 50 Hoodie
     * Special (lib/hoodie-special.ts). Its own rules replace the matrix's
     * count, minimum and placement rules; contact, date and artwork are
     * checked exactly as for any apparel quote.
     */
    promo?: string;
    garmentColor?: string;
    /**
     * Salem's date for the offer's cut-off, when a caller pins it (tests).
     * Left out, the special reads the shop's own clock — not `today` below,
     * which is the UTC date and turns over at 7 PM in Salem.
     */
    promoToday?: string;
    /** The special's art tick (lib/hoodie-special.ts). */
    promoArtConfirmed?: boolean;
    /** What the artwork reader counted, for the special's 2-colour rule. */
    promoArtworkColorCount?: number | null;
    /** The tee deals (lib/tee-deal.ts): the S&S style and added garments. */
    catalogStyle?: string;
    extraLineCount?: number;
    sizeBreakdown?: string;
  },
  order: {
    customer: { customerName: string; email: string };
    artwork: { file: unknown };
    production: { needBy: string };
  },
  /** Total across the size grid. Quantity IS this sum, so the two cannot disagree. */
  sizeQuantityTotal: number,
  today: string = todayIso(),
  /**
   * The extra garment lines, ALREADY CHECKED against the catalogue —
   * extraGarmentLineErrors() in lib/apparel-cart-lines.ts, keyed by line
   * id. Passed in resolved rather than raw because this module does not
   * know the catalogue, and should not: the rule here is only that no
   * line may be submitted half-filled. The per-line messages render in
   * the rows; this surfaces the first one at the field level so the step
   * bar and the checklist can point at it.
   */
  extraLineErrors: Record<string, string> = {}
): FieldErrors {
  const errors: FieldErrors = {};

  if (!order.customer.customerName.trim()) {
    errors.customerName = "Enter your name.";
  }

  const emailError = getEmailError(order.customer.email);
  if (emailError) {
    errors.customerEmail = emailError;
  }

  if (!order.production.needBy.trim()) {
    errors.needBy = "Enter the date you need this in hand.";
  } else if (isNeedByRefused(order.production.needBy, "slow", today)) {
    // Apparel always rides the slow lane: blanks ordered in, screens
    // burned. The rule applies to special orders too — a hand quote can
    // still not beat the calendar.
    errors.needBy = needByRefusedError("slow", today);
  }

  // A special order is priced by hand, so the strict menu rules (print
  // locations, matching size breakdown) don't apply — we just need to know
  // what they want.
  if (apparelQuote.specialOrder) {
    if (!apparelQuote.specialOrderNotes.trim()) {
      errors.specialOrderNotes = "Tell us what you need.";
    }

    if (!(apparelQuote.quantity > 0)) {
      errors.quantity = "Enter roughly how many you need.";
    }

    // Artwork is deliberately NOT required here. This is the apparel request
    // flow, and a customer asking what 40 hoodies cost usually has no
    // print-ready file yet — demanding one turns the shop's highest-value
    // enquiry into an upload problem and loses the lead outright. The shop
    // collects artwork in the reply; the quote email already renders "No file
    // uploaded" without complaint.
    return errors;
  }

  if (!order.artwork.file) {
    errors.artwork = "Upload your artwork before submitting.";
  }

  if (apparelQuote.promo === HOODIE_SPECIAL.id) {
    const special = hoodieSpecialFieldErrors({
      quantity: apparelQuote.quantity,
      sizeQuantityTotal,
      colorName: apparelQuote.garmentColor || "",
      printLocations: apparelQuote.printLocations,
      inkColors: apparelQuote.inkColors || "",
      inkColorsByLocation: apparelQuote.inkColorsByLocation,
      // NOT `today`: that is the UTC date, and the offer ends on Salem's
      // clock — at 8 PM on Dec 1 in Salem it is already Dec 2 in UTC.
      today: apparelQuote.promoToday,
      artworkColorCount: apparelQuote.promoArtworkColorCount,
      artConfirmed: apparelQuote.promoArtConfirmed,
    });
    return {
      ...errors,
      ...special,
      // A missing file is the first thing to fix; the colour check reads it.
      ...(errors.artwork || special.artwork
        ? { artwork: errors.artwork || special.artwork }
        : {}),
    };
  }

  if (apparelQuote.printLocations.length === 0) {
    errors.printLocations = "Choose at least one print location.";
  }

  /**
   * A BLACK FRIDAY TEE DEAL (lib/tee-deal.ts): 24 tees, one front print,
   * never more than 2 screens with the underbase. Said once, under the
   * question it is about. The regular minimum below does not run for a
   * deal: the deal's own count is its floor.
   */
  const teeDeal = teeDealFor(apparelQuote.promo);
  if (teeDeal) {
    const problem = teeDealProblem(teeDeal, {
      sizeBreakdown: apparelQuote.sizeBreakdown || "",
      catalogStyle: apparelQuote.catalogStyle,
      garmentColor: apparelQuote.garmentColor || "",
      printLocations: apparelQuote.printLocations,
      inkColors: apparelQuote.inkColors || "",
      inkColorsByLocation: apparelQuote.inkColorsByLocation,
      extraLines: apparelQuote.extraLineCount,
    });
    if (problem) {
      if (/sizes|tees\./i.test(problem) && /add up|cover sizes/.test(problem)) errors.quantity = problem;
      else if (/added garment/.test(problem)) errors.garmentLines = problem;
      else errors.printLocations = problem;
    }
  }

  /**
   * Sizes are OPTIONAL at estimate time now — the blend (lib/apparel-
   * blend.ts) prices an assumed mix, states it on screen, and every real
   * apparel quote in the four-week readout submitted without sizes anyway.
   * What is required is a count: the rough quantity, or the grid total once
   * sizes exist (the grid wins — apparelQuote.quantity is already whichever
   * applies, see the memo in page.tsx). Apparel is hand-confirmed before
   * anything is charged, so the shop chases sizes exactly as it always has.
   */
  if (!(apparelQuote.quantity > 0)) {
    /**
     * Named when there are other garments on the quote.
     *
     * The count this rule reads is the CONFIGURED garment's — the one the
     * builder above configures — and added garments have their own. So a
     * customer who typed 12 hoodies on a line and left the tee at zero was
     * told "Enter roughly how many you need", pointed at a box they could
     * reasonably think they had already answered. The garment's name is
     * what makes it a different question rather than the same one asked
     * twice. (Found by driving it, 8 Sep, alongside the missing per-line
     * size grid.)
     */
    errors.quantity = apparelQuote.garmentLabel
      ? `Enter how many ${apparelQuote.garmentLabel} you need.`
      : "Enter roughly how many you need.";
  }

  /**
   * THE MINIMUM, by ink colours — Gabe, 2026-11-21: 1 colour 12, 2 colours
   * 24, 3 and up 48, per design, the white underbase counted as a colour
   * (lib/print-minimums.ts). Checked only once
   * there is a count, so an empty box still asks "how many" first. A
   * special order returned above: it is priced by hand, embroidery and
   * hats included, and the shop answers its minimum in the reply.
   */
  // A tee deal sets its own count (teeDealProblem above). The 12-tee deal
  // takes a dark tee's underbase at 12 (Gabe, 2026-11-28: "Same price, all
  // colors"), under the regular two-colour minimum of 24.
  if (!errors.quantity && !teeDeal && apparelQuote.quantity > 0 && apparelQuote.inkColors) {
    const short = screenPrintMinimumMessage(
      apparelQuote.totalQuantity ?? apparelQuote.quantity,
      designColorCount({
        printLocations: apparelQuote.printLocations,
        inkColors: apparelQuote.inkColors,
        inkColorsByLocation: apparelQuote.inkColorsByLocation,
        hasUnderbase: apparelQuote.hasUnderbase,
      }),
      { underbase: apparelQuote.hasUnderbase }
    );
    if (short) errors.quantity = short;
  }

  // A blank or half-filled extra garment: the customer pressed "add" and
  // then either meant it (finish the line) or did not (remove it). Either
  // way the quote cannot describe a garment it does not know.
  const firstLineProblem = Object.values(extraLineErrors)[0];
  if (firstLineProblem) {
    errors.garmentLines = `Finish or remove the added garment — ${firstLineProblem
      .charAt(0)
      .toLowerCase()}${firstLineProblem.slice(1)}`;
  }

  return errors;
}

/**
 * Paper printing failures.
 *
 * Paper is a quote request: no price, no payment link, and artwork is NOT
 * required, for the same reason apparel's request flow does not require it. A
 * customer asking what 500 menus cost often has no print-ready file yet, and
 * demanding one turns an enquiry into an upload problem. The shop collects
 * artwork in the reply.
 *
 * What it does need is a spec the catalogue actually sells, a name, a working
 * email and a date. The date rides the slow lane: paper is produced by a
 * trade partner and shipped in, so a next-day promise would be a lie.
 */
export function getPaperFieldErrors(
  spec: PaperSpec,
  order: {
    customer: { customerName: string; email: string };
    production: { needBy: string; deliveryMethod?: string; shipZip?: string };
  },
  today: string = todayIso()
): FieldErrors {
  const errors: FieldErrors = {};

  const specErrors = Object.values(validatePaperSpec(spec));
  if (specErrors.length > 0) {
    errors.paperSpec = String(specErrors[0]);
  }

  // Paper ships from 4over and its shipping is priced by state (Gabe,
  // 2026-12-15), so a shipped order needs the ZIP it goes to.
  if (order.production.deliveryMethod === "Ship" && !isUsZip(order.production.shipZip)) {
    errors.shipZip = "Enter the 5-digit ZIP code we're shipping to.";
  }

  if (!order.customer.customerName.trim()) {
    errors.customerName = "Enter your name.";
  }

  const emailError = getEmailError(order.customer.email);
  if (emailError) {
    errors.customerEmail = emailError;
  }

  if (!order.production.needBy.trim()) {
    errors.needBy = "Enter the date you need this in hand.";
  } else if (isNeedByRefused(order.production.needBy, "paper", today)) {
    errors.needBy = needByRefusedError("paper", today);
  }

  return errors;
}

/** The paper problem list, as sentences, in the order the form asks. */
export function getPaperValidationSummary(
  spec: PaperSpec,
  order: Parameters<typeof getPaperFieldErrors>[1],
  today: string = todayIso()
): string[] {
  const fields = getPaperFieldErrors(spec, order, today);
  const problems: FieldProblem[] = [];

  if (fields.paperSpec) problems.push({ field: "paperSpec", message: fields.paperSpec });
  if (fields.shipZip) problems.push({ field: "shipZip", message: fields.shipZip });
  if (fields.needBy) problems.push({ field: "needBy", message: fields.needBy });
  if (fields.customerName) problems.push({ field: "customerName", message: fields.customerName });
  if (fields.customerEmail) problems.push({ field: "customerEmail", message: fields.customerEmail });

  return orderProblemsByStep(problems);
}

/**
 * ── ARTWORK IS OPTIONAL ON THE PRO DESK ───────────────────────────────────
 *
 * Gabe, 2026-12-15: "no need to add art, unless we have it present. It's
 * optional." Staff at the counter price a job and write it up before the
 * customer has sent a file; the art follows by the phone QR or by email.
 *
 * Every flow's rule reads "is there a file?" off the thing it validates, so
 * the Pro Desk hands the rules a copy where a missing file reads as "to
 * follow". VALIDATION ONLY: the payload is always built from the real order,
 * so nothing is attached, uploaded or named that was not uploaded, and the
 * quote says "No file uploaded" exactly as the apparel request flow's does.
 *
 * Nothing after the form needs art: /api/quote accepts a quote with no file,
 * and the Pro Desk's price check and invoice approval (app/api/kiosk-invoice)
 * read only Printavo's total. A file that IS there is still checked — the
 * hoodie special's colour rule reads the art reader's count, which is null
 * with no file and so never fires on a waived one.
 */
export const ARTWORK_TO_FOLLOW = Object.freeze({ artworkToFollow: true });

export function waiveMissingArtwork<T extends { artwork: { file: unknown } }>(
  holder: T
): T {
  if (holder.artwork.file) return holder;
  // A stand-in, never a File: the rules only ask whether it is there.
  return {
    ...holder,
    artwork: { ...holder.artwork, file: ARTWORK_TO_FOLLOW },
  } as unknown as T;
}

/** The same, for a whole order: its own slot and every sticker design. */
export function waiveMissingArtworkOnOrder(order: Order): Order {
  return {
    ...waiveMissingArtwork(order),
    items: order.items.map((item) => waiveMissingArtwork(item)),
  };
}
