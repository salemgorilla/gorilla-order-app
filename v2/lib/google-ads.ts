/**
 * GOOGLE ADS — ONE CONVERSION, AND NOTHING ABOUT THE CUSTOMER.
 *
 * Gabe is setting up a Google Ads search campaign for Gorilla Printing
 * ("Gorilla Printing - Search - North Shore"). Its ads send people to
 * gorillasalem.com/get-a-quote, which redirects here, so this app is the
 * only place that knows a quote was actually sent. The conversion action
 * "Gorilla quote request" counts one each time that happens.
 *
 * ── WHAT IS SENT ──────────────────────────────────────────────────────────
 * The conversion's send_to label and nothing else: no name, email, quote
 * number, product or total. Google matches it to the ad click through its
 * own click id, which is why the tag (app/layout.tsx) has to be on every
 * page, not only the confirmation.
 *
 * ── WHEN IT IS SENT ───────────────────────────────────────────────────────
 * Only from the branch where the quote route accepted the submission, the
 * same place `submit_ok` is sent (app/page.tsx). Not at the kiosk (a walk-in
 * at the counter did not come from an ad), not for a test identity, and not
 * for a retry the server recognised as a duplicate.
 *
 * Like lib/analytics.ts: never throws, never awaits. A blocked tag or an ad
 * blocker must never break the confirmation screen.
 */

/** The Google Ads account tag (Gorilla Printing's account). */
export const GOOGLE_ADS_ID = "AW-1026866959";

/** The "Gorilla quote request" conversion action. */
export const QUOTE_CONVERSION_SEND_TO = "AW-1026866959/U1QACNv5qcodEI_-0ukD";

type Gtag = (command: string, action: string, params?: Record<string, string>) => void;

/** Count one quote request in Google Ads, or do nothing. */
export function sendQuoteConversion(): void {
  try {
    if (typeof window === "undefined") return;
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    if (typeof gtag !== "function") return;
    gtag("event", "conversion", { send_to: QUOTE_CONVERSION_SEND_TO });
  } catch {
    // Deliberately silent, as in lib/analytics.ts.
  }
}

/** The inline bootstrap that the layout runs after the gtag.js loader. */
export function googleAdsBootstrapScript(): string {
  return [
    "window.dataLayer = window.dataLayer || [];",
    "function gtag(){dataLayer.push(arguments);}",
    "window.gtag = gtag;",
    "gtag('js', new Date());",
    `gtag('config', '${GOOGLE_ADS_ID}');`,
  ].join("\n");
}
