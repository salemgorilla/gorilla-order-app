"use client";

import { stickerBankSaving } from "../lib/bank-saving";
import { describePrint } from "../lib/dtf";
import Header from "../components/Header";
import KioskPickupCard from "../components/kiosk/KioskPickupCard";
import KioskRegister from "../components/kiosk/KioskRegister";
import { useKiosk } from "../components/kiosk/KioskProvider";
import type { Order } from "../types/order";
import type { ApparelQuote } from "../lib/apparel";
import { describeAssumedMix } from "../lib/apparel-blend";
import { digitizingNote, isEmbroideryQuote } from "../lib/embroidery";
import { isOneSize } from "../lib/one-size";
import type { ApparelPricingResult } from "../lib/apparel-pricing";
import type { QuoteConfirmation, SsCatalogColor } from "./types";
import { SALES_TAX, getSignsTotals, getStickerTotals } from "../lib/tax";
import { BankTransferNote } from "./BankTransferNote";
import { PayInPersonCard, PayLessNote } from "./PayInPersonCards";
import NextOffers from "./NextOffers";
import { HOODIE_SPECIAL } from "../lib/hoodie-special";
import { hoodieSpecialSaving } from "../lib/pay-less";
import { formatBytes } from "../lib/upload-limits";
import { canOfferTracker, getTrackUrl } from "../lib/order-status";
import {
  getSignProduct,
  getSignSizeLabel,
  type SignsQuote,
} from "../lib/signs";
import { apparelLineSku, apparelSku, decalSku, paperSku, signSku } from "../lib/sku";
import { paperProductById, type PaperSpec } from "../lib/paper";
import { formatPaperPrice, paperSellPrice } from "../lib/paper-pricing";
import { shouldListGarments } from "../lib/apparel-cart-lines";
import ApparelMoney from "./apparel/ApparelMoney";
import type { ApparelLineEach } from "../lib/apparel-per-line";
import type { UnpricedGarmentCopy } from "../lib/garment-cost";

type Props = {
  quoteConfirmation: QuoteConfirmation | null;
  order: Order;
  /** Paper printing: confirmed as the spec asked for, quoted by hand. */
  isPaperSubmitted?: boolean;
  paperSpec?: PaperSpec | null;
  isApparelSubmitted: boolean;
  /** Request-flow submissions confirm the three questions asked, not the
      configurator fields the flow never showed. */
  isApparelRequest: boolean;
  /**
   * What the apparel figure stands on, unchanged from the review screen:
   * the handoff's rule is that the assumption lives on the same screen as
   * the number, and this screen still shows the number.
   */
  apparelEstimateBasis: "assumed" | "exact";
  isSignsSubmitted: boolean;
  signsQuote: SignsQuote;
  /** Null when the signs job could not be priced online. */
  signsTotal: number | null;
  /**
   * The order minimum, when it padded this quote — $37.37 of Jake Pardee's
   * $60.00 was the pad on a $22.63 sign, and the only place that was said
   * was the shop's own email. He was looking at a pay button.
   */
  signsMinimumApplied?: number;
  /** Setup, add-ons and rush — fees, so untaxed. See QuoteReviewCard. */
  signsFeeTotal: number;
  /** What bank transfer, check or cash saves on it (lib/bank-saving.ts). */
  signsSaving: number;
  apparelQuote: ApparelQuote;
  selectedGarmentLabel: string;
  selectedSsColor: SsCatalogColor | null;
  /** The configured garment's S&S style — its invoice code (lib/sku.ts). */
  catalogStyle?: string;
  /**
   * Every garment in the apparel quote, the same list the review card
   * shows. A cart of two garments used to be confirmed back as its FIRST
   * garment carrying the COMBINED count — "44 Basic Tee" for 24 tees and
   * 20 hoodies — on a screen that, for apparel, is the customer's only
   * copy of what they sent.
   */
  /**
   * Each garment's own per-piece figure — apparelLineEach(). Handed down
   * rather than derived here: one derivation, read by three surfaces, so
   * they cannot disagree.
   */
  apparelEach?: ApparelLineEach[];
  garmentLines?: Array<{
    garmentLabel: string;
    colorName: string;
    quantity: number;
    catalogStyle?: string;
    /** "M-12, L-6" — this garment's own sizes, when it has them. */
    sizeBreakdown?: string;
  }>;
  apparelPricing: ApparelPricingResult;
  /** Set when a garment has no price: say this, show no figure. */
  unpricedGarment?: UnpricedGarmentCopy | null;
  unitPrice: number;
  copyStatus: "idle" | "copied" | "error";
  emailHref: string;
  onCopy: () => void;
  onStartNew: () => void;
  onBackToBuilder: () => void;
};

export default function QuoteConfirmationScreen({
  quoteConfirmation,
  order,
  isPaperSubmitted = false,
  paperSpec = null,
  isApparelSubmitted,
  isApparelRequest,
  apparelEstimateBasis,
  isSignsSubmitted,
  signsQuote,
  signsMinimumApplied,
  signsTotal,
  signsFeeTotal,
  signsSaving,
  apparelQuote,
  selectedGarmentLabel,
  selectedSsColor,
  catalogStyle,
  apparelEach = [],
  garmentLines = [],
  apparelPricing,
  unpricedGarment = null,
  unitPrice,
  copyStatus,
  emailHref,
  onCopy,
  onStartNew,
  onBackToBuilder,
}: Props) {
  // A business card price Gabe set for this exact spec, or null (quote).
  const paperListed = paperSpec ? paperSellPrice(paperSpec) : null;

  /**
   * THE FIGURE THE CUSTOMER IS CHARGED, NOT THE ONE THEIR TAB REMEMBERS.
   *
   * This read `order.pricing` — client React state — while Printavo emailed
   * a payable link for the server's repriced figure. The route logs the
   * disagreement ("PRICE MISMATCH … Charging the server figure") and
   * nothing reached the customer, so this screen could print $53.80 above a
   * pay button that says $85.00. The pay button was right.
   *
   * A tab opened before a pricing deploy and submitted after is all it
   * takes, and this repo re-rated stickers four times in two days.
   *
   * Falls back to client state when the server did not reprice this flow or
   * an older response carried no pricing — the previous behaviour, kept for
   * the cases where there is nothing better to show.
   */
  const billedPricing = quoteConfirmation?.serverPricing ?? order.pricing;

  // One derivation, shared with the review card, the Order Summary and the
  // sticky estimate bar. See getQuoteTotals in lib/tax — four surfaces showed
  // this figure and only one of them had tax.
  const stickersBilled = billedPricing as unknown as {
    stickerPrice: number;
    setupPrice: number;
    minimumPrice?: number;
    total: number;
  };
  const stickerTotals = getStickerTotals(stickersBilled);

  /**
   * Did the price move between what they saw and what they are charged?
   *
   * Said out loud, once, in plain words. The customer agreed to a number;
   * if a different one is on the invoice they are entitled to know before
   * they meet it on a payment screen. Cents of float drift are not worth a
   * sentence — the threshold matches the route's own mismatch test.
   */
  const quotedTotal = Number(order.pricing?.total);
  const billedTotal = Number(
    (billedPricing as unknown as { total?: unknown })?.total
  );
  const priceMoved =
    Number.isFinite(quotedTotal) &&
    Number.isFinite(billedTotal) &&
    Math.abs(billedTotal - quotedTotal) > 0.01;

  /** List the garments, or describe the configured one — shouldListGarments. */
  const listGarments = shouldListGarments(garmentLines, apparelQuote.quantity);

  /**
   * Pieces across the whole apparel quote — the divisor behind the per-piece
   * figure. Summed from the priced lines, because apparelQuote.quantity is
   * the configured garment's count alone and a cart has more.
   */
  const runQuantity =
    garmentLines.reduce((sum, line) => sum + line.quantity, 0) ||
    apparelQuote.quantity;

  /**
   * Tax-inclusive, like every other surface — and like the sticker branch
   * directly below, whose comment already names showing the pre-tax figure
   * here as "the whole defect".
   *
   * This showed `signsTotal` raw. The estimate bar and the review card both
   * say $188.06 with a tax line; the customer pressed Request Quote on that
   * number and this screen immediately answered $177.00 — an $11.06 drop
   * that reads as a discount until the invoice arrives at $188.06, at which
   * point the confirmation they screenshotted reads as the shop marking the
   * price up. Signs are invoiced rather than paid on the spot, so this
   * screen is the LAST number they hold until that invoice.
   */
  const signsTotals =
    signsTotal !== null
      ? getSignsTotals({ total: signsTotal, feeTotal: signsFeeTotal })
      : null;

  /**
   * Read here rather than threaded in as a prop, so there is one way of
   * knowing this is a kiosk — the same context every other kiosk behaviour
   * uses. The default is the WEBSITE, so a screen that forgets to consider
   * the counter behaves exactly as it always has.
   */
  const kiosk = useKiosk();

  /**
   * Only offer the tracker when there is something for it to find.
   *
   * /track queries Printavo, and createPrintavoQuote is best-effort — it
   * returns { created: false } rather than failing the submission, so a real
   * order can exist in the shop's email with nothing for /track to match.
   * Same predicate the confirmation email and the kiosk card ask.
   */
  const showTracker = canOfferTracker({
    quoteNumber: quoteConfirmation?.quoteNumber,
    printavoCreated: Boolean(quoteConfirmation?.printavoCreated),
  });

  // Absent for signs and apparel, and absent for stickers whenever Printavo
  // was unreachable — in every one of those cases the screen falls back to
  // "we'll be in touch", which is still a real, submitted order.
  const checkout = quoteConfirmation?.checkout;
  // Narrowed to a real URL rather than a boolean, so the pay block cannot
  // render without somewhere to send the customer.
  const payUrl = checkout?.ready ? checkout.payUrl : undefined;
  const payAmount = checkout?.amount;
  const canPayNow = Boolean(payUrl);

  /**
   * They chose to pay at the shop (lib/pay-in-person.ts), so the server raised
   * no link and this is what to bring. The order is in, and it is not paid:
   * the heading says both, because "ready to pay" would send them hunting for
   * a button and "quote received" would have them wait for an email.
   */
  const payInPerson = quoteConfirmation?.payInPerson ?? null;

  /**
   * Half now, the rest before it leaves the shop — Gabe, 2026-09-07, on
   * orders over $4,999.99.
   *
   * Said on this screen as well as in the payment email, because this is
   * where the figure is first seen. Someone who pays what looks like the
   * invoice and then gets a second bill has been misled, even when the
   * second bill was always the arrangement.
   */
  const isDeposit = canPayNow && Boolean(checkout?.deposit);

  /**
   * A signs order that is being SHIPPED pays for its goods here and settles
   * delivery afterwards — lib/signs-cart.ts never prices shipping, and the
   * delivery step says as much ("shipping quoted separately").
   *
   * Saying so on this screen is not decoration. Gabe's rule is that nothing
   * leaves the shop until it is paid in full (2026-09-07), so there IS a
   * second bill; a customer who pays and then receives one they were never
   * warned about is a dispute. Only shown when there is actually something
   * to pay — on an invoiced order the whole total is still to come.
   */
  const shippedSignsPayment =
    canPayNow &&
    isSignsSubmitted &&
    String(order.production.deliveryMethod || "") === "Ship";

  return (
    // Marks "the order is sent" in the DOM. The kiosk watches for this to
    // switch to its shorter clear-down timer; the flow itself stays unaware a
    // kiosk exists, which is what keeps the website and the kiosk on one
    // shared code path rather than two that drift.
    <main data-quote-confirmed="true" className="min-h-screen bg-[var(--shirt-blank)]">
      <Header />

      <div className="mx-auto grid min-h-[80vh] max-w-5xl place-items-center px-4 py-10 sm:px-8 sm:py-16">
        <div className="w-full border border-[var(--rule)] bg-white p-6 sm:p-10">
          <div className="text-center">
            <div className="mx-auto grid h-20 w-20 place-items-center bg-[var(--gorilla-green)] text-display text-white">
              ✓
            </div>

            <p className="mt-8 text-fine font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
              {isDeposit
                ? "Deposit to get started"
                : canPayNow
                ? "Ready to pay"
                : payInPerson
                ? "Pay at the shop"
                : "Quote Received"}
            </p>

            <h1 className="mt-3 text-hero font-bold tracking-display text-[var(--ink-black)]">
              {canPayNow
                ? "Your quote is priced and ready."
                : payInPerson
                ? "Your order is in. Pay when you stop by."
                : "Your request was sent to Gorilla Salem."}
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-lede leading-8 text-[var(--ink-muted)]">
              {canPayNow
                ? "Your price is set, so there's nothing to wait for. Pay below and we'll send a proof before anything goes to print."
                : payInPerson
                ? "There's nothing to pay online. We start once it's paid, and we'll send a proof before anything goes to print."
                : "We received your quote request. Gorilla Salem will review your artwork, timeline, and details before production."}
            </p>
          </div>

          {payUrl && (
            <div className="mt-8 border-2 border-[var(--ink-black)] bg-[var(--surface-ok)] p-6 text-center">
              <a
                href={payUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block w-full border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-8 py-5 text-lede font-bold text-white transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--gorilla-green)] sm:w-auto"
              >
                {isDeposit ? "Pay 50% deposit" : "Pay now"}
                {typeof payAmount === "number" && payAmount > 0
                  ? ` — $${payAmount.toFixed(2)}`
                  : ""}
              </a>

              <p className="mt-4 text-fine font-bold leading-6 text-[var(--ink-black)]">
                Includes {SALES_TAX.label}. We&rsquo;ll send a proof before
                printing — if we can&rsquo;t print your artwork, you get a full
                refund.
              </p>

              {isDeposit && (
                <p className="mt-3 text-fine font-medium leading-6 text-[var(--ink-muted)]">
                  This is a 50% deposit to get your job started. The balance is
                  due before your order ships or is collected — we&rsquo;ll
                  send it once the work is ready.
                </p>
              )}

              {shippedSignsPayment && (
                <p className="mt-3 text-fine font-medium leading-6 text-[var(--ink-muted)]">
                  This covers the signs themselves. Delivery is quoted
                  separately — we&rsquo;ll work out the shipping and send that
                  before anything leaves the shop.
                </p>
              )}

              <p className="spec mt-2 text-spec text-[var(--ink-muted)]">
                Payment link also emailed to you
              </p>

              {quoteConfirmation?.payLess && (
                <PayLessNote plan={quoteConfirmation.payLess} />
              )}
            </div>
          )}

          {payInPerson && <PayInPersonCard plan={payInPerson} />}

          {/* Artwork that did NOT travel with this quote. Above everything
              else that is merely informational, because on 25 Aug a customer
              walked away from this exact screen believing his 10.6 MB file
              had been sent — it had been silently dropped, the recovery note
              went only to the shop, and the job was lost to the deadline.
              For signs and apparel this screen is the customer's ONLY
              channel; there is no email to repeat it in.

              The copy does three things on purpose: names the file so they
              know which one, gives the fix in one action, and says the rest
              arrived so they do not resubmit the whole order. */}
          {(quoteConfirmation?.droppedArtwork?.length ?? 0) > 0 && (
            <div
              role="alert"
              className="mt-8 border-l-4 border-[var(--rush-red)] bg-[var(--surface-warn)] p-6"
            >
              <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--rush-red)]">
                One more step — your artwork
              </p>

              {quoteConfirmation!.droppedArtwork!.map((file) => (
                <p
                  key={file.id}
                  className="mt-3 text-body font-bold leading-7 text-[var(--ink-black)]"
                >
                  We couldn&rsquo;t bring{" "}
                  <span className="spec">{file.name}</span>
                  {" along with the quote — it’s "}
                  {formatBytes(file.size)}, more than this form can carry.
                </p>
              ))}

              <p className="mt-3 text-fine font-bold leading-6 text-[var(--ink-black)]">
                Email the file to{" "}
                <a
                  className="underline decoration-1 underline-offset-2"
                  href="mailto:quote@gorillasalem.com"
                >
                  quote@gorillasalem.com
                </a>{" "}
                with your quote number &mdash; the Open Gmail Draft button
                below starts that message for you. Everything else arrived:
                don&rsquo;t resubmit the order.
              </p>
            </div>
          )}

          {/**
            * SAID OUT LOUD, ONCE — this was a retry.
            *
            * The server recognises a repeated submit and creates nothing, but
            * until this notice existed it said so only to itself: the customer
            * saw an ordinary confirmation and had no way to know whether they
            * now had one order or two. Somebody in that position presses
            * submit a third time, or spends the afternoon assuming they have
            * been charged twice.
            *
            * In ink rather than muted, because it answers a question the
            * customer is actively worried about. Not an error panel — nothing
            * went wrong, and the order is fine.
            */}
          {quoteConfirmation?.duplicate && (
            <div className="mt-8 border-2 border-[var(--ink-black)] p-5">
              <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-black)]">
                Already received
              </p>

              <p className="mt-2 text-fine font-medium leading-5 text-[var(--ink-black)]">
                You pressed submit more than once, so we checked — this is the
                same order you already sent, not a new one. Nothing was
                duplicated and you have not been charged twice. The quote
                number below is the original.
              </p>
            </div>
          )}

          <div className="mt-8 bg-[var(--shirt-blank)] p-6 text-center">
            <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
              Quote Number
            </p>

            <p className="mt-2 text-section font-bold tracking-display text-[var(--gorilla-green)]">
              {quoteConfirmation?.quoteNumber || "Pending"}
            </p>

            <p className="mt-2 text-fine font-medium text-[var(--ink-muted)]">
              Submitted{" "}
              {quoteConfirmation?.receivedAt
                ? new Date(quoteConfirmation.receivedAt).toLocaleString()
                : "just now"}
            </p>

            {/* The number was on this screen from the start and the way to
                USE it was not. Every other surface had it — the payment
                email, our confirmation email, the kiosk card — so the one
                place the customer is definitely looking, at the moment they
                definitely have the number, was the only one that made them
                go and find an email instead.

                Not shown at the kiosk: KioskPickupCard says all of this
                already, in a form built to be read across a counter. */}
            {!kiosk.enabled && showTracker && (
              <p className="mt-5 text-fine font-medium leading-6 text-[var(--ink-muted)]">
                <a
                  className="underline decoration-1 underline-offset-2 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
                  href={getTrackUrl(quoteConfirmation?.quoteNumber)}
                >
                  Check on this quote any time
                </a>{" "}
                &mdash; it asks for this number and your email address.
              </p>
            )}
          </div>

          {/* The counter customer gets no email from this system — not the
              payment request (suppressed on the server for kiosk sessions)
              and not the confirmation (same rule, lib/order-confirmation.ts).
              So this is the only moment they can be handed their order number
              and the tracker.

              Website orders are untouched: a sticker order that billed gets
              both in the Printavo payment request, and every other order now
              gets them in our own confirmation email. */}
          {/* The register comes first: at the counter, paying is the next
              thing that happens. Kiosk only — the server never sends one
              for a website order. */}
          {kiosk.enabled && quoteConfirmation?.quoteNumber && (
            <KioskRegister
              register={quoteConfirmation.register ?? null}
              mode={kiosk.mode}
              quoteNumber={quoteConfirmation.quoteNumber}
            />
          )}

          {kiosk.enabled && quoteConfirmation?.quoteNumber && (
            <KioskPickupCard
              quoteNumber={quoteConfirmation.quoteNumber}
              email={order.customer.email}
              customerRecord={quoteConfirmation.customerRecord}
              printavoCreated={Boolean(quoteConfirmation.printavoCreated)}
            />
          )}

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className=" border border-[var(--rule)] p-5">
              <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Customer
              </p>

              <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                {order.customer.customerName}
              </p>

              <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                {order.customer.email}
              </p>

              {order.customer.company && (
                <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                  {order.customer.company}
                </p>
              )}
            </div>

            <div className=" border border-[var(--rule)] p-5">
              <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                {isPaperSubmitted
                  ? "Paper Details"
                  : isApparelSubmitted
                  ? "Apparel Details"
                  : isSignsSubmitted
                  ? "Signs Details"
                  : "Sticker Details"}
              </p>

              {isPaperSubmitted && paperSpec ? (
                <>
                  <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                    {paperSpec.quantity.toLocaleString("en-US")}{" "}
                    {paperProductById(paperSpec.productId)?.label}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    {paperSpec.size} • {paperSpec.stock}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    {paperSpec.sides}
                    {paperSpec.finishing.length
                      ? ` • ${paperSpec.finishing.join(", ")}`
                      : ""}
                  </p>
                  <p className="spec mt-1 text-spec text-[var(--ink-muted)]">
                    {paperSku(paperSpec.productId)}
                  </p>
                </>
              ) : isSignsSubmitted ? (
                // Every design, not just the first. A customer who ordered a
                // banner and two yard signs has to see all three back, or the
                // confirmation is confirming something they did not send.
                <div className="mt-2 space-y-4">
                  {signsQuote.designs.map((design, index) => (
                    <div key={design.id}>
                      {signsQuote.designs.length > 1 && (
                        <p className="spec text-spec uppercase tracking-eyebrow text-[var(--ink-muted)]">
                          Design {String(index + 1).padStart(2, "0")}
                        </p>
                      )}
                      <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                        {design.quantity.toLocaleString()}{" "}
                        {getSignProduct(design.productId).label}
                      </p>
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        {getSignSizeLabel(design)} • {design.material}
                      </p>
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        {design.finishing} •{" "}
                        {design.doubleSided ? "Double-sided" : "Single-sided"}
                      </p>
                      {/* The code this line carries on the invoice — the
                          same one the review screen showed, from the same
                          function. */}
                      <p className="spec mt-1 text-spec text-[var(--ink-muted)]">
                        {signSku(getSignProduct(design.productId).label)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : isApparelSubmitted && isApparelRequest ? (
                <>
                  {/* The request flow asked for a garment, a count and a
                      description — so the confirmation repeats those, not the
                      colour/ink/location DEFAULTS the flow never asked about.
                      A customer whose notes said "black hats, embroidery"
                      was being confirmed as "White • 1 color • Front". */}
                  <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                    {apparelQuote.quantity.toLocaleString()}{" "}
                    {apparelQuote.garmentType}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-fine font-medium text-[var(--ink-muted)]">
                    {apparelQuote.specialOrderNotes.trim() ||
                      "Details to be confirmed with Gorilla Salem"}
                  </p>
                </>
              ) : // Condition order matters to tests/apparel-request-truth,
                // which slices this file on "isApparelSubmitted ? (" to find
                // the request branch above; keep that string at the end.
                listGarments && isApparelSubmitted ? (
                // A cart: every garment with its own count and code, the
                // way the review card lists them and the invoice rows them.
                // The print spec is shared, so it is stated once below.
                <div className="mt-2 space-y-3">
                  {garmentLines.map((line, index) => (
                    <div key={`${line.garmentLabel}-${line.colorName}-${index}`}>
                      <p className="text-value font-bold text-[var(--ink-black)]">
                        {line.quantity.toLocaleString()} {line.garmentLabel}
                      </p>
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        {line.colorName}
                        {/* This garment's own sizes, confirmed back beside
                            the garment they were entered for. */}
                        {(line.sizeBreakdown || "").trim()
                          ? ` • ${line.sizeBreakdown}`
                          : ""}
                      </p>
                      <p className="spec mt-1 text-spec text-[var(--ink-muted)]">
                        {apparelLineSku(line, index)}
                      </p>
                    </div>
                  ))}
                  <p className="border-t border-[var(--rule-faint)] pt-3 text-fine font-medium text-[var(--ink-muted)]">
                    {describePrint(apparelQuote)} • {apparelQuote.printLocations.join(", ")}
                  </p>
                </div>
              ) : isApparelSubmitted ? (
                <>
                  <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                    {apparelQuote.quantity.toLocaleString()}{" "}
                    {selectedGarmentLabel}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    {selectedSsColor?.colorName || apparelQuote.garmentColor} •{" "}
                    {describePrint(apparelQuote)}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    {apparelQuote.printLocations.join(", ")}
                  </p>
                  {catalogStyle && (
                    <p className="spec mt-1 text-spec text-[var(--ink-muted)]">
                      {apparelSku(catalogStyle)}
                    </p>
                  )}
                </>
              ) : (
                // Every design, as the signs branch above already does. This
                // read order.items[0] alone, so a three-design sticker cart
                // was confirmed back as its first design — on the screen
                // whose job is to say what was sent.
                <div className="mt-2 space-y-4">
                  {order.items.map((item, index) => (
                    <div key={item.id}>
                      {order.items.length > 1 && (
                        <p className="spec text-spec uppercase tracking-eyebrow text-[var(--ink-muted)]">
                          Design {String(index + 1).padStart(2, "0")}
                        </p>
                      )}
                      <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                        {item.quantity.toLocaleString()} stickers
                      </p>
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        {item.size} • {item.shape}
                      </p>
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        {item.material}
                      </p>
                      <p className="spec mt-1 text-spec text-[var(--ink-muted)]">
                        {decalSku(index, order.items.length)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className=" border border-[var(--rule)] p-5">
              <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Estimate
              </p>

              {isPaperSubmitted ? (
                <>
                  <p className="mt-2 text-head font-bold text-[var(--ink-black)]">
                    {paperListed === null ? "Quoted by hand" : formatPaperPrice(paperListed)}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    {paperListed === null
                      ? "Gorilla Salem will reply with your price"
                      : "Not charged yet. Gorilla Salem checks your art and sends the invoice"}
                  </p>
                </>
              ) : isSignsSubmitted ? (
                signsTotals !== null ? (
                  <>
                    <p
                      data-money="order-total"
                      className="mt-2 text-head font-bold text-[var(--ink-black)]"
                    >
                      ${signsTotals.estimatedTotal.toFixed(2)}
                    </p>
                    {signsTotals.estimatedTax > 0 && (
                      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                        Includes estimated {SALES_TAX.label}
                      </p>
                    )}
                    {!payInPerson && (
                      <BankTransferNote refund={signsSaving} />
                    )}
                    {/* The order minimum, where the money is. The summary
                        card explains it while they are building; this screen
                        is the one with a pay button on it, and a customer
                        paying $60 for a $22 sign should see why BEFORE they
                        pay, not when they ask. */}
                    {signsMinimumApplied !== undefined &&
                      signsMinimumApplied > 0 && (
                        <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                          Includes our ${signsMinimumApplied.toFixed(2)} order
                          minimum — adding to this order costs nothing until
                          you pass it.
                        </p>
                      )}
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      Estimate — confirmed before production
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-head font-bold text-[var(--ink-black)]">
                      Quoted by hand
                    </p>
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      Gorilla Salem will reply with your price
                    </p>
                  </>
                )
              ) : isApparelSubmitted ? (
                apparelQuote.specialOrder ? (
                  /**
                   * The payload for a special order says { total: 0,
                   * quoteRequired: true }. This screen was showing the
                   * engine's figure anyway — printing and screens over a
                   * garment the catalogue could not price, $169.00 with the
                   * garments at $0.00 on the day it was caught — so the
                   * customer kept a "confirmation" at a number the shop never
                   * saw and will never bill. Signs already say "Quoted by
                   * hand" here.
                   */
                  <>
                    <p className="mt-2 text-head font-bold text-[var(--ink-black)]">
                      Quoted by hand
                    </p>
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      Gorilla Salem will reply with your price
                    </p>
                  </>
                ) : unpricedGarment ? (
                  <div data-testid="garment-unpriced">
                    <p className="mt-2 text-head font-bold text-[var(--ink-black)]">
                      {unpricedGarment.title}
                    </p>
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      {unpricedGarment.short}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Both figures, as peers. The per-piece one was
                        "$21.81 each estimated" in muted text a third the
                        size of the total — on the record a customer keeps of
                        an order they negotiate per shirt. Gabe, 9 Sep.
                        The assumption travels with the number past submit,
                        so ApparelMoney carries the basis note. */}
                    <div className="mt-2">
                      <ApparelMoney
                        compact
                        total={apparelPricing.total}
                        unitPrice={apparelPricing.unitPrice}
              lines={apparelEach}
                        quantity={runQuantity}
                        basisNote={
                          isEmbroideryQuote(apparelQuote)
                            ? digitizingNote(apparelQuote)
                            : isOneSize(selectedSsColor)
                            ? null
                            : apparelEstimateBasis === "exact"
                            ? "Priced from your sizes"
                            : `${describeAssumedMix(selectedSsColor)} We'll confirm sizes with you.`
                        }
                      />
                    </div>
                    {apparelQuote.promo === HOODIE_SPECIAL.id && !payInPerson && (
                      <BankTransferNote refund={hoodieSpecialSaving(apparelPricing.total)} />
                    )}
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      Final pricing reviewed by Gorilla Salem
                    </p>
                  </>
                )
              ) : (
                <>
                  {/* THE figure that mattered most, and the one the tax line
                      on the review screen originally missed. This is the
                      screen a sticker customer lands on AFTER submitting —
                      the moment a payable link is issued — so showing the
                      pre-tax total here meant they agreed to one number and
                      were billed another, which is the whole defect. */}
                  {/* data-money marks THE figure — the one the card is
                      charged. A test that reads every dollar sign on this
                      screen cannot tell the headline from the correction
                      notice below it, and an adversarial review used exactly
                      that: swapping the two left both numbers on the page and
                      the whole suite green while the customer's stale figure
                      sat in the headline. Read this node, not the page. */}
                  <p
                    data-money="order-total"
                    className="mt-2 text-head font-bold text-[var(--ink-black)]"
                  >
                    ${stickerTotals.estimatedTotal.toFixed(2)}
                  </p>
                  <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                    ${unitPrice.toFixed(2)} each
                  </p>
                  {stickerTotals.estimatedTax > 0 && (
                    <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                      Includes estimated {SALES_TAX.label}
                    </p>
                  )}
                  {!payInPerson && (
                    <BankTransferNote refund={order.deal ? 0 : stickerBankSaving(stickersBilled)} />
                  )}
                  {/**
                   * SAID OUT LOUD, ONCE.
                   *
                   * The figure above is now the server's — what Printavo
                   * bills — and it can differ from the one this tab was
                   * showing before submit. A customer who agreed to a
                   * number is entitled to learn it moved here, not on the
                   * payment screen.
                   *
                   * Not an error panel: nothing has gone wrong, a stale
                   * price was corrected. Rendered in ink so it is read,
                   * because the muted rows above it are furniture.
                   */}
                  {priceMoved && (
                    <p className="mt-3 border-t border-[var(--rule)] pt-3 text-fine font-medium leading-5 text-[var(--ink-black)]">
                      Our prices changed while you were building this quote,
                      so your total was recalculated — you were seeing $
                      <span data-money="quoted-before">
                        {quotedTotal.toFixed(2)}
                      </span>
                      . This figure is what your invoice asks for.
                    </p>
                  )}
                </>
              )}

              {/* The figures above are the regular price; this is the one they
                  were promised for bringing cash or a check. */}
              {payInPerson && payInPerson.saving > 0 && (
                <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">
                  ${payInPerson.total.toFixed(2)} by cash or check
                </p>
              )}

              <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                Needed: {order.production.needBy || "Not entered"}
              </p>
            </div>
          </div>

          <div className="mt-6 bg-[var(--surface-warn)] p-5">
            <p className="text-fine font-medium leading-6 text-[var(--ink-muted)]">
              This is an estimate, not a final invoice. Gorilla Salem will
              confirm pricing, timeline, and artwork readiness before
              production starts.
            </p>

            <p className="mt-3 text-fine font-bold leading-6 text-[var(--ink-muted)]">
              Use Copy Quote Details as a backup, or click Open Gmail Draft to
              open a pre-filled Gmail compose window addressed to Gorilla Salem.
            </p>
          </div>

          {/**
           * THE PAY BUTTON AGAIN, AT THE BOTTOM.
           *
           * Gabe, 2026-09-11: "the signs, stickers and banner buttons do not
           * end with a pay button. They end with a white button."
           *
           * Nothing had regressed — production logs for his own two tests
           * that afternoon both read `billed=true` with a live Printavo link,
           * and the block above renders correctly from that response. The
           * problem is where it SITS. Between it and the end of the page are
           * the quote number, three detail cards, a disclaimer, and then a
           * row whose first button is a white "Copy Quote Details". On a
           * phone the last thing under the customer's thumb is a backup
           * action, and the one thing the shop needs them to do is four
           * scrolls back up.
           *
           * So the page ends with it too. Only when there IS a link — on an
           * apparel quote, or a sticker order Printavo could not bill, this
           * renders nothing and the row below is the honest ending.
           */}
          {payUrl && (
            <a
              href={payUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 block w-full border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-8 py-5 text-center text-lede font-bold text-white transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--gorilla-green)]"
            >
              {isDeposit ? "Pay 50% deposit" : "Pay now"}
              {typeof payAmount === "number" && payAmount > 0
                ? ` — $${payAmount.toFixed(2)}`
                : ""}
            </a>
          )}

          {/* The backup actions. Demoted below the pay button when there is
              one: they are what somebody reaches for when the main thing did
              not work, and they were reading as the end of the flow. */}
          <div
            className={`grid gap-3 sm:grid-cols-3 ${payUrl ? "mt-4" : "mt-8"}`}
          >
            <button
              type="button"
              onClick={onCopy}
              className=" border border-[var(--gorilla-green)] bg-white px-6 py-4 font-bold text-[var(--gorilla-green)] transition hover:bg-[var(--shirt-blank)]"
            >
              Copy Quote Details
            </button>

            <a
              href={emailHref}
              target="_blank"
              rel="noopener noreferrer"
              // INK BLACK with the house inversion, not RUSH RED: an email
              // draft is not an alarm, and the alarm ink on a button teaches
              // the customer it means "press me" instead of "late".
              className="border-2 border-[var(--ink-black)] bg-[var(--ink-black)] px-6 py-4 text-center font-bold text-[var(--paper)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--ink-black)]"
            >
              Open Gmail Draft
            </a>

            <button
              type="button"
              onClick={onStartNew}
              className=" bg-[var(--gorilla-green)] px-6 py-4 font-bold text-white transition hover:bg-[var(--gorilla-green-dark)]"
            >
              Start New Quote
            </button>
          </div>

          {copyStatus === "copied" && (
            <p className="mt-3 text-center text-fine font-bold text-[var(--gorilla-green)]">
              Quote details copied to your clipboard.
            </p>
          )}
          {copyStatus === "error" && (
            <p className="mt-3 text-center text-fine font-bold text-[var(--rush-red)]">
              Couldn&apos;t copy automatically — use Open Gmail Draft instead.
            </p>
          )}

          <button
            type="button"
            onClick={onBackToBuilder}
            className="mt-4 w-full bg-[var(--shirt-blank)] px-8 py-4 font-bold text-[var(--ink-muted)] transition hover:bg-[var(--shirt-blank)]"
          >
            Back to Builder
          </button>

          {/* Last. Never at the counter, where the next customer is waiting,
              and never under an order whose own price is still to come: the
              only dollar figures on that screen would be somebody else's. */}
          {!kiosk.enabled && !(isApparelSubmitted && unpricedGarment) && (
            <NextOffers
              flow={
                isApparelSubmitted
                  ? "apparel"
                  : isSignsSubmitted
                  ? "signs"
                  : isPaperSubmitted
                  ? "paper"
                  : "stickers"
              }
            />
          )}
        </div>
      </div>
    </main>
  );
}
