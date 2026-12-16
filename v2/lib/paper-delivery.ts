/**
 * WHEN A PAPER ORDER ARRIVES, AND WHETHER THAT BEATS THE CUSTOMER'S DATE.
 *
 * Gabe, 2026-12-15: "check turnaround times, and shipping times so that when
 * the user inputs their due dates the system can inform them whether or not
 * the order will reach them in time".
 *
 * Read from 4over on 2026-12-15 (the shop's account, read only):
 *
 *   Turnaround   Every product the order page sells is on 4over's standard
 *                "4 Business Days" (the price we list). Booklets and
 *                calendars need a digital proof approved first, which 4over
 *                says can take up to one more business day.
 *   Cutoff       1:00 PM in the production facility's time zone starts the
 *                4-day clock that day; later starts it the next business day.
 *                Jobs ship by 5 PM on the last day.
 *   Facility     Moonachie, NJ (the pickup option shown on every quote).
 *   Ground       4over's ground transit map from Moonachie (source date
 *                2025-07-01), 1 to 6 business days. A state is listed at the
 *                SLOWEST band that covers a real part of it, so the estimate
 *                errs late rather than early.
 *   Air          Next day air is the next business day; 2-day air is two.
 *   Holidays     4over is closed Thursday Dec 24 and Friday Dec 25, 2026,
 *                and open New Year's Day (its own site banner). Carriers do
 *                not deliver on New Year's Day.
 *
 * One assumption that is the shop's, not 4over's: SHOP_HANDLING_DAYS. The
 * shop checks the art and places the order with 4over; this counts that as
 * one business day, so an order sent today goes to 4over the next business
 * day. Change it here if the shop places orders the same day.
 */

import type { PaperProductId } from "./paper";
import type { PaperShipMethod } from "./paper-shipping";
import { stateFromZip } from "./us-zip-state";

/** The shop's own step: check the art, place the 4over order. */
export const SHOP_HANDLING_DAYS = 1;

/** 4over's standard turnaround, in business days. */
export const PRODUCTION_DAYS = 4;

/** Products 4over holds for a digital proof before printing. */
const PROOF_PRODUCTS: ReadonlySet<string> = new Set(["booklets", "calendars"]);

/**
 * Days no work moves: 4over closed or carriers not delivering. Weekends are
 * handled separately. Dates the shop learns of later go here.
 */
export const CLOSED_DAYS: ReadonlySet<string> = new Set([
  "2026-12-24",
  "2026-12-25",
  "2027-01-01",
  "2027-05-31",
  "2027-07-05",
  "2027-09-06",
  "2027-11-25",
  "2027-12-24",
  "2027-12-31",
]);

/**
 * Ground business days from Moonachie, NJ, by state (4over's map, slowest
 * band covering a real part of the state). DC reads Maryland's band.
 */
export const GROUND_DAYS: Readonly<Record<string, number>> = {
  NJ: 1, CT: 1, RI: 1, MA: 1, VT: 1, NH: 1, DE: 1,
  NY: 2, PA: 2, ME: 2, MD: 2, DC: 2, VA: 2, WV: 2, OH: 2, MI: 2, IN: 2,
  IL: 2, KY: 2, TN: 2, NC: 2, SC: 2,
  GA: 3, FL: 3, AL: 3, MS: 3, LA: 3, AR: 3, MO: 3, IA: 3, WI: 3, KS: 3,
  NE: 3, AZ: 3,
  MN: 4, OK: 4, TX: 4, NM: 4, CO: 4, UT: 4, WY: 4, SD: 4, ND: 4, AK: 4,
  CA: 5, NV: 5, MT: 5, WA: 5, HI: 5,
  OR: 6, ID: 6,
};

/** Business days in transit for a method to a state, or null if not offered. */
export function transitDays(method: PaperShipMethod, state: string): number | null {
  const ground = GROUND_DAYS[state];
  if (ground === undefined) return null;
  if (method === "ground") return ground;
  if (method === "2day") return state === "AK" || state === "HI" ? 3 : 2;
  // No next day by 5pm to Alaska or Hawaii (4over's own quotes).
  return state === "AK" || state === "HI" ? null : 1;
}

/** 4over's turnaround for this product, proof day included. */
export function productionDays(productId: PaperProductId | string): number {
  return PRODUCTION_DAYS + (PROOF_PRODUCTS.has(String(productId)) ? 1 : 0);
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isWorkDay(date: Date): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !CLOSED_DAYS.has(iso(date));
}

/** The `n`th working day after `fromIso` (n = 0 is `fromIso` if it is one). */
function workDayAfter(fromIso: string, n: number): string {
  const date = new Date(`${fromIso}T00:00:00Z`);
  while (!isWorkDay(date)) date.setUTCDate(date.getUTCDate() + 1);
  let remaining = n;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isWorkDay(date)) remaining -= 1;
  }
  return iso(date);
}

/** Today in Salem (Eastern time), as YYYY-MM-DD. */
export function shopTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export type PaperArrival = {
  /** The day the shop places the 4over order. */
  orderedOn: string;
  /** The day 4over ships it. */
  shipsOn: string;
  /** The day it should arrive (at the customer, or at the shop for pickup). */
  arrivesOn: string;
};

/**
 * When the run should arrive. Pickup arrives at the shop by ground to MA.
 * Null when the method does not reach that state.
 */
export function estimatePaperArrival(input: {
  productId: PaperProductId | string;
  method: PaperShipMethod;
  /** Two-letter state, or "MA" for pickup at the shop. */
  state: string;
  today?: string;
}): PaperArrival | null {
  const transit = transitDays(input.method, input.state);
  if (transit === null) return null;
  const today = input.today ?? shopTodayIso();
  // The shop places the order SHOP_HANDLING_DAYS working days from today,
  // before 4over's 1 PM cutoff, so 4over's day 1 is that same day.
  const orderedOn = workDayAfter(today, SHOP_HANDLING_DAYS);
  const shipsOn = workDayAfter(orderedOn, productionDays(input.productId) - 1);
  const arrivesOn = workDayAfter(shipsOn, transit);
  return { orderedOn, shipsOn, arrivesOn };
}

export type PaperDateCheck =
  | { kind: "no-date"; arrival: PaperArrival }
  | { kind: "on-time"; arrival: PaperArrival }
  | {
      kind: "late";
      arrival: PaperArrival;
      /** The first faster method that makes the date, if any. */
      faster: { method: PaperShipMethod; arrival: PaperArrival } | null;
    };

/**
 * The arrival for the chosen delivery, checked against the need-by date.
 * Null when there is nothing to estimate yet (no ZIP on a shipped order).
 */
export function checkPaperDate(input: {
  productId: PaperProductId | string;
  deliveryMethod: string;
  shipZip?: string;
  method?: PaperShipMethod;
  needBy?: string;
  today?: string;
}): PaperDateCheck | null {
  const pickup = input.deliveryMethod !== "Ship";
  const state = pickup ? "MA" : stateFromZip(input.shipZip);
  if (!state) return null;
  const method: PaperShipMethod = pickup ? "ground" : input.method ?? "ground";
  const arrival = estimatePaperArrival({
    productId: input.productId,
    method,
    state,
    today: input.today,
  });
  if (!arrival) return null;

  const needBy = String(input.needBy ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(needBy)) return { kind: "no-date", arrival };
  if (arrival.arrivesOn <= needBy) return { kind: "on-time", arrival };

  // Pickup cannot go faster by changing speed here; only shipping can.
  const order: PaperShipMethod[] = ["ground", "2day", "nextday"];
  const faster = pickup
    ? null
    : order
        .slice(order.indexOf(method) + 1)
        .map((m) => ({
          method: m,
          arrival: estimatePaperArrival({
            productId: input.productId,
            method: m,
            state,
            today: input.today,
          }),
        }))
        .find(
          (option): option is { method: PaperShipMethod; arrival: PaperArrival } =>
            option.arrival !== null && option.arrival.arrivesOn <= needBy
        ) ?? null;

  return { kind: "late", arrival, faster };
}

/**
 * The earliest date any paper order can arrive: next day air from 4over on
 * the shortest turnaround. The date picker's floor for paper.
 */
export function earliestPaperArrival(today?: string): string {
  return workDayAfter(
    today ?? shopTodayIso(),
    SHOP_HANDLING_DAYS + PRODUCTION_DAYS - 1 + 1
  );
}

/** Working days between today and the earliest arrival, for the picker. */
export const PAPER_MIN_BUSINESS_DAYS = SHOP_HANDLING_DAYS + PRODUCTION_DAYS;

const METHOD_WORDS: Record<PaperShipMethod, string> = {
  ground: "Ground",
  "2day": "2-day air",
  nextday: "Next day air",
};

/** "Mon, Dec 28" — UTC so the label matches the ISO date. */
function day(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The sentence the customer reads under the date and in the shipping box.
 * `ok: false` when the chosen delivery misses their date. `priceOf` gives a
 * faster method's shipping price for the suggestion, or null.
 */
export function paperDateMessage(
  check: PaperDateCheck | null,
  input: {
    pickup: boolean;
    method: PaperShipMethod;
    needBy?: string;
    priceOf?: (method: PaperShipMethod) => string | null;
  }
): { text: string; ok: boolean } | null {
  if (!check) return null;
  const arrives = day(check.arrival.arrivesOn);
  const what = input.pickup ? "Ready to pick up in Salem" : `${METHOD_WORDS[input.method]} delivery`;

  if (check.kind === "no-date") {
    return { text: `${what}: about ${arrives}.`, ok: true };
  }
  const yours = day(String(input.needBy));
  if (check.kind === "on-time") {
    return { text: `On time for ${yours}. ${what}: about ${arrives}.`, ok: true };
  }
  if (check.faster) {
    const price = input.priceOf?.(check.faster.method);
    return {
      text: `${what} is about ${arrives}, after your ${yours}. ${METHOD_WORDS[check.faster.method]}${
        price ? ` (${price})` : ""
      } gets it there by ${day(check.faster.arrival.arrivesOn)}.`,
      ok: false,
    };
  }
  return {
    text: input.pickup
      ? `${what} is about ${arrives}, after your ${yours}. Shipping straight to you may be faster, or call or email us about a quicker print.`
      : `${what} is about ${arrives}, after your ${yours}, and no faster shipping makes it. Call or email us about a quicker print.`,
    ok: false,
  };
}
