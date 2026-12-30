/**
 * What this deployment can actually do, given what is configured.
 *
 * ── WHY THIS EXISTS ───────────────────────────────────────────────────────
 * Every integration in this app degrades quietly on purpose, and that is the
 * right call individually: a missing Zapier hook must not fail somebody's
 * order, and an unreachable Printavo must not stop a quote being emailed.
 *
 * Together they add up to a system that cannot tell you what it is not doing.
 * The newsletter is the clearest case — with no hook configured, a customer
 * ticks the box, the shop's email says "Opted in", the consent record is
 * written, and nobody is ever added to the list. Nothing is broken anywhere.
 * Nothing is happening either.
 *
 * So this reports by CAPABILITY, not by variable: what works, what does not,
 * and what the consequence is in the shop's terms. A list of unset variable
 * names would need someone to already know what each one turns off.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { looksLikeEmailAddress } from "./email";
import { garmentCosts } from "./garment-price-list";
import { missingSanmarSettings, sanmarMode, sanmarPasswordTooLong } from "./sanmar-live";
import { readClientUploadsReady } from "./blob-health";
import { subscriberStoreKind } from "./subscriber-store";

export type CapabilityState = "live" | "degraded" | "off";

export type Capability = {
  key: string;
  /** What the shop calls this. */
  name: string;
  state: CapabilityState;
  /** What is true right now, in terms of what happens to an order. */
  summary: string;
  /** Exactly what to set to change it. Empty when nothing is needed. */
  fix: string[];
};

function has(name: string) {
  return Boolean(process.env[name]?.trim());
}

function value(name: string) {
  return process.env[name]?.trim() ?? "";
}

/**
 * A set variable is not a working one.
 *
 * The first version of this check reported LEAD_TO_EMAIL as "live" because it
 * was non-empty. It was set to an address containing TWO "@" signs, which
 * every mail provider rejects — so the notices had been going nowhere while
 * this file cheerfully said they were being delivered. A health check that
 * reports presence as correctness is worse than none, because it is trusted.
 */
function badAddress(name: string) {
  const set = value(name);
  return set && !looksLikeEmailAddress(set) ? set : null;
}

export function getConfigHealth(): {
  capabilities: Capability[];
  /** True when anything customer-visible is not working as intended. */
  needsAttention: boolean;
} {
  const capabilities: Capability[] = [];

  // ---- the shop finding out an order exists --------------------------------
  const resend = has("RESEND_API_KEY");
  const gmail = has("GMAIL_USER") && has("GMAIL_APP_PASSWORD");

  const badQuoteTo = badAddress("QUOTE_TO_EMAIL");

  capabilities.push({
    key: "quote-email",
    name: "Quote emails to the shop",
    state: !(resend || gmail) ? "off" : badQuoteTo ? "degraded" : "live",
    summary:
      badQuoteTo && (resend || gmail)
        ? `QUOTE_TO_EMAIL is "${badQuoteTo}", which is not a usable address — quotes are falling back to quote@gorillasalem.com. Fix the variable.`
        : resend || gmail
        ? `Sending via ${resend ? "Resend" : "Gmail"} to ${
            value("QUOTE_TO_EMAIL") || "quote@gorillasalem.com"
          }.`
        : // This is the one that matters most. Orders still submit and the
          // customer is still told it worked — the shop simply never hears.
          "NO EMAIL PROVIDER. Orders submit and customers get a confirmation, but the shop is never told an order came in.",
    fix: !(resend || gmail)
      ? ["RESEND_API_KEY", "or GMAIL_USER + GMAIL_APP_PASSWORD"]
      : badQuoteTo
      ? ["QUOTE_TO_EMAIL (currently unusable)"]
      : [],
  });

  // ---- abandoned quotes ----------------------------------------------------
  //
  // Two independent questions, and reporting only the second one is how a
  // health check misleads: with no provider at all these are not sent
  // anywhere, and saying "going to the main quote inbox" would describe a
  // fallback that never runs. The provider is named first because it is the
  // one that has to be fixed.
  capabilities.push({
    key: "lead-notices",
    name: "Abandoned-quote notices",
    state: !(resend || gmail)
      ? "off"
      : badAddress("LEAD_TO_EMAIL")
      ? "degraded"
      : "live",
    summary: !(resend || gmail)
      ? "Not sent — there is no email provider configured (see above)."
      : badAddress("LEAD_TO_EMAIL")
      ? `LEAD_TO_EMAIL is "${badAddress("LEAD_TO_EMAIL")}", which is not a usable address — note the character count of "@". These notices are falling back to the main quote inbox rather than being lost, but fix the variable.`
      : has("LEAD_TO_EMAIL")
      ? `Going to their own inbox (${value("LEAD_TO_EMAIL")}).`
      : // Not a fault. Worth saying because these arrive far more often than
        // real orders and will bury them in a shared inbox.
        "Going to the main quote inbox. They arrive far more often than real orders, so consider splitting them out.",
    fix: !(resend || gmail)
      ? ["RESEND_API_KEY", "or GMAIL_USER + GMAIL_APP_PASSWORD"]
      : badAddress("LEAD_TO_EMAIL")
      ? ["LEAD_TO_EMAIL (currently unusable)"]
      : has("LEAD_TO_EMAIL")
      ? []
      : ["LEAD_TO_EMAIL (optional)"],
  });

  // ---- Printavo ------------------------------------------------------------
  const printavo = has("PRINTAVO_EMAIL") && has("PRINTAVO_TOKEN");

  capabilities.push({
    key: "printavo",
    name: "Printavo quotes",
    state: printavo ? "live" : "off",
    summary: printavo
      ? "Quotes are pushed to Printavo as unconfirmed."
      : "Quotes are NOT reaching Printavo. The shop email is the only record, and sticker orders cannot generate a payment link.",
    fix: printavo ? [] : ["PRINTAVO_EMAIL", "PRINTAVO_TOKEN"],
  });

  // ---- the order tracker ---------------------------------------------------
  capabilities.push({
    key: "order-tracker",
    name: "Order tracker (/track)",
    state: printavo ? "live" : "off",
    summary: printavo
      ? "Customers can look up their order status."
      : "Every lookup answers 'we can't reach our order system'. Do not link to /track until Printavo is configured.",
    fix: printavo ? [] : ["PRINTAVO_EMAIL", "PRINTAVO_TOKEN"],
  });

  // ---- newsletter ----------------------------------------------------------
  //
  // Two separate things, and they fail separately. The STORE is where a
  // sign-up is kept; the SECRET is what makes an unsubscribe link work. A
  // deployment can keep a list it must not mail, and that is a real state
  // worth naming rather than rounding to "on" or "off".
  // NOT has("BLOB_READ_WRITE_TOKEN"). Vercel connects blob stores with OIDC
  // now and issues no static token, so a token check reports a perfectly
  // working store as missing — which is exactly the wrong turn that cost
  // three days on the artwork path. Server-side put/list resolve OIDC first.
  const listKind = subscriberStoreKind();
  const listStore = listKind !== "none";
  const unsubscribe = has("NEWSLETTER_SECRET");

  capabilities.push({
    key: "newsletter",
    name: "Newsletter list",
    state: listStore ? (unsubscribe ? "live" : "degraded") : "off",
    summary: !listStore
      ? // The dangerous kind of "off": it looks like it is working from every
        // angle except the list itself.
        "Customers can tick the box and the shop email says 'Opted in', but NOBODY is being added to any list — there is nowhere to keep one. The shop email says so on every order, and the consent is in those emails, so the list can be backfilled."
      : unsubscribe
      ? listKind === "google-doc"
        ? "Sign-ups are kept in a Google Doc in the shop's own Google account. Unsubscribe links work. Nothing is sent to a mailing service."
        : "Sign-ups are kept in the shop's own blob store. Unsubscribe links work. Nothing is shared with any third party."
      : // Keeping a list is fine. Mailing it without a working opt-out is
        // not: CAN-SPAM requires one, and Gmail and Yahoo require the
        // one-click header from bulk senders. Every link would 404.
        "Sign-ups are being kept, but DO NOT SEND: with no NEWSLETTER_SECRET there is no working unsubscribe link, which is both unlawful and the fastest way to get the sending domain throttled.",
    fix: listStore
      ? unsubscribe
        ? []
        : ["NEWSLETTER_SECRET"]
      : ["GOOGLE_SERVICE_ACCOUNT_JSON + SUBSCRIBER_DOC_ID (a Google Doc), or a connected private blob store", "NEWSLETTER_SECRET"],
  });

  // ---- kiosk ---------------------------------------------------------------
  capabilities.push({
    key: "kiosk-staff",
    name: "Kiosk staff mode",
    state: has("KIOSK_PIN") ? "live" : "off",
    summary: has("KIOSK_PIN")
      ? "Staff can sign in at /kiosk and write orders up for customers."
      : "Self-service works. Staff mode is unavailable — the PIN prompt refuses every attempt.",
    fix: has("KIOSK_PIN") ? [] : ["KIOSK_PIN"],
  });

  // ---- artwork uploads -----------------------------------------------------
  // The client-upload path needs a credential of either kind AND the
  // webhook public key — see lib/blob-health.ts, readClientUploadsReady.
  const blob = readClientUploadsReady();

  capabilities.push({
    key: "artwork-uploads",
    name: "Large artwork uploads",
    state: blob ? "live" : "degraded",
    summary: blob
      ? "Artwork goes straight to blob storage, up to 100 MB."
      : "Artwork rides in the request body, so the ceiling is 3.5 MB. Bigger files still submit the order — the shop is told to collect them by email.",
    fix: blob
      ? []
      : ["connect a blob store in Vercel → Storage (sets BLOB_STORE_ID and BLOB_WEBHOOK_PUBLIC_KEY), then redeploy"],
  });

  // ---- the drop-off station ------------------------------------------------
  /**
   * /dropoff needs BOTH halves, and they fail differently.
   *
   * Without a signing secret it cannot start a session at all — the screen
   * says "hand it to the counter" and that is the whole appliance. Without a
   * blob store it looks up orders perfectly well and then has nowhere to put
   * a file, which is worse than off: a customer stands there, taps their
   * artwork in, and it goes nowhere.
   *
   * So the states are earned separately rather than reported as one boolean,
   * and each says what a person standing at the screen would experience.
   */
  const dropoffSecret = has("DROPOFF_SECRET") || has("ADMIN_SECRET");

  capabilities.push({
    key: "dropoff-station",
    name: "Artwork drop-off station (/dropoff)",
    state: !dropoffSecret ? "off" : blob ? "live" : "degraded",
    summary: !dropoffSecret
      ? "The station refuses every lookup and tells the customer to hand their file to the counter. Nothing can be uploaded."
      : blob
      ? "A customer can look their order up and send artwork from a USB stick or their phone."
      : "Orders look up fine, but there is nowhere to put a file — an upload fails at the screen with the customer standing there. Connect the blob store before putting this on the counter.",
    fix: !dropoffSecret
      ? ["DROPOFF_SECRET (or ADMIN_SECRET)", ...(blob ? [] : ["a connected blob store"])]
      : blob
      ? []
      : ["a connected blob store"],
  });

  // ---- apparel -------------------------------------------------------------
  /**
   * The garment catalogue: SanMar first, S&S next (lib/garment-price-list.ts).
   *
   * GARMENT_COSTS prices every tee, and SanMar's live service, once it is
   * on, keeps its half fresh. So this says whether there is a price at all,
   * how old the figures are, and whether they are live. The date and the
   * names of settings only, never what they hold.
   */
  const sanmar = sanmarMode();
  const sanmarFix = [
    ...missingSanmarSettings(),
    ...(sanmarPasswordTooLong() ? ["SANMAR_PASSWORD (28 characters at most)"] : []),
    ...(sanmar === "checking" ? ["SANMAR_LIVE"] : []),
  ];
  const costs = garmentCosts();

  capabilities.push({
    key: "garment-prices",
    name: "Garment costs (SanMar, then S&S)",
    state: !costs ? "off" : sanmar === "on" ? "live" : "degraded",
    summary: !costs
      ? "GARMENT_COSTS is empty or cannot be read, so tees are priced from S&S's data feed alone, and have no price when it is down."
      : sanmar === "on"
      ? `SanMar's live prices and stock are asked for. The costs read ${costs.readOn} price any garment they do not answer for.`
      : sanmar === "checking"
      ? `SanMar is being asked and compared in the log, and prices nothing yet: tees are priced from the costs read on ${costs.readOn}. Set SANMAR_LIVE to on once the comparison has been read.`
      : `Tees are priced from the costs read off the shop's accounts on ${costs.readOn}. They have no stock, and do not follow a price change until somebody updates them.`,
    fix: [...(costs ? [] : ["GARMENT_COSTS"]), ...sanmarFix],
  });

  /**
   * S&S's own data feed, and, when it is dark, enough to tell WHY.
   *
   * No tee is priced from it while GARMENT_COSTS is filled in: S&S is the
   * second choice, from the same setting. It is asked only about a style that
   * has no cost there.
   *
   * S&S credentials are concatenated into a Basic auth token, so a trailing
   * newline on either value produces a 401 byte-identical to a wrong key.
   * That is invisible in the Vercel UI and invisible in the error, which
   * makes "re-paste the key" reproduce it exactly. The character counts below
   * are what distinguishes the two: a count one higher than the value you
   * pasted is whitespace, not a bad credential.
   *
   * Counts and a whitespace flag only, never content. Same rule as every
   * other secret here: whether it is SET is operational fact the shop needs;
   * what it is set TO is not something this endpoint will ever say.
   */
  const ssRawAccount = process.env.SS_ACCOUNT_NUMBER ?? "";
  const ssRawKey = process.env.SS_API_KEY ?? "";
  const ssPairComplete = has("SS_ACCOUNT_NUMBER") && has("SS_API_KEY");
  const ssHadWhitespace =
    ssRawAccount !== ssRawAccount.trim() || ssRawKey !== ssRawKey.trim();

  capabilities.push({
    key: "apparel-catalog",
    name: "S&S data feed (second choice)",
    state: ssPairComplete ? "degraded" : "off",
    summary: ssPairComplete
      ? [
          "Both credentials are set, so any failure is S&S rejecting them rather than a missing variable.",
          `Account number ${value("SS_ACCOUNT_NUMBER").length} characters, API key ${
            value("SS_API_KEY").length
          } characters.`,
          ssHadWhitespace
            ? "AT LEAST ONE CARRIED SURROUNDING WHITESPACE, which is now stripped before use — if the catalogue was 401ing, this was very likely why."
            : "Neither carries stray whitespace, so a 401 means the value itself is wrong or the account is not API-enabled.",
        ].join(" ")
      : "Tees with a cost in GARMENT_COSTS are not affected. The two values are a pair: setting one without the other fails exactly like setting neither.",
    fix: ssPairComplete ? [] : ["SS_ACCOUNT_NUMBER", "SS_API_KEY"],
  });

  capabilities.push({
    key: "admin-tools",
    name: "Admin endpoints",
    state: has("ADMIN_SECRET") ? "live" : "off",
    summary: has("ADMIN_SECRET")
      ? "Payment requests and diagnostics are reachable with the secret."
      : "Payment-request and diagnostic endpoints refuse every call. They fail closed, so this is safe — just unavailable.",
    fix: has("ADMIN_SECRET") ? [] : ["ADMIN_SECRET"],
  });

  return {
    capabilities,
    // "degraded" is a deliberate choice with a stated fallback, so it does not
    // raise the flag on its own. Only a capability that is OFF does.
    needsAttention: capabilities.some((c) => c.state === "off"),
  };
}
