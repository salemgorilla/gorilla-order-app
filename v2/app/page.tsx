"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { signsBankSaving, stickerBankSaving } from "../lib/bank-saving";
import { SALES_TAX, estimateSalesTax, getSignsTotals, getStickerTotals } from "../lib/tax";
import { getTrackUrl } from "../lib/order-status";
import { describePrint, dtfImageCount, isDtfQuote } from "../lib/dtf";
import {
  digitizingNote,
  EMBROIDERY_LOCATIONS,
  embroideryMinimumMessage,
  isEmbroideryQuote,
} from "../lib/embroidery";
import { ONE_SIZE, isOneSize } from "../lib/one-size";
import { designColorCount, screenPrintMinimumMessage } from "../lib/print-minimums";
import { SHOP } from "../lib/shop";
import { SKU } from "../lib/sku";
import { looksLikeEmailAddress } from "../lib/email-address";

import Header from "../components/Header";
import StepNav from "../components/StepNav";
import DesignCard from "../components/DesignCard";
import ProductCard from "../components/ProductCard";
import TemplateDesigner from "../components/TemplateDesigner";
import StepFooter from "../components/StepFooter";
import UploadBox from "../components/upload/UploadBox";
import { useKiosk } from "../components/kiosk/KioskProvider";
import {
  forgetCustomer,
  getCustomerServerSnapshot,
  getCustomerSnapshot,
  rememberCustomer,
  subscribeCustomer,
} from "../components/customerStore";
import {
  applyRememberedContact,
  shouldOfferRememberedContact,
  toRememberedContact,
} from "../lib/remembered-contact";
import BackgroundRemovalControl from "../components/upload/BackgroundRemovalControl";
import ArtworkHandoff from "../components/kiosk/ArtworkHandoff";
import ArtworkGuidance from "../components/upload/ArtworkGuidance";
import NeedByDate from "../components/NeedByDate";
import OrderOffers from "../components/OrderOffers";
import DealStrip, { useShopToday } from "../components/DealStrip";
import CustomerForm from "../components/CustomerForm";
import SubmitButton from "../components/SubmitButton";
import OrderSummary from "../components/summary/OrderSummary";
import EstimateBar from "../components/summary/EstimateBar";
import OrderValidation from "../components/summary/OrderValidation";
import ArtworkAnalysisCard from "../components/summary/ArtworkAnalysisCard";
import ApparelPreview from "../components/preview/ApparelPreview";
import AddOnsCard from "../features/addons/AddOnsCard";

import { defaultApparelQuote } from "../lib/apparel";
import {
  allowsDoubleSided,
  allowsReinforcement,
  REINFORCEMENT_ADD_ON_KEY,
  createSignsQuote,
  createSignsDesignForFamily,
  getFinishingOptions,
  getSignProduct,
  getSignSizeLabel,
  getSizeOptions,
  SIGN_FAMILIES,
  type SignFamily,
  type SignsDesign,
  type SignsQuote,
} from "../lib/signs";
import { quoteSignsCart, withSignsRush } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { signsPricingConfig } from "../lib/signs-pricing-config";
import {
  getReferenceStickerPrice,
  REFERENCE_STICKER,
} from "../lib/reference-quote";
import {
  flowForProduct,
  productCategories,
  productForStart,
  type ProductCategory,
} from "../lib/products";
import {
  getTemplate,
  getTemplateTextErrors,
} from "../lib/templates";
import { reviews } from "../lib/reviews";
import { createStickerItem, defaultOrder } from "../lib/order";
import { decodeReorder } from "../lib/reorder";
import { CUSTOM_STICKER_SIZE, stickerCatalog } from "../lib/catalog";
import { AddOnOffer, toAddOn } from "../lib/addons";
import {
  describeStickerSize,
  getStickerMaterialPrice,
  quoteStickerCart,
  STICKER_SETUP_FEE,
  STICKER_SETUP_FEE_ADDITIONAL,
} from "../lib/pricing";
import { quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import { apparelLineEach } from "../lib/apparel-per-line";
import {
  apparelPrintSpec,
  applyExtraLineUpdate,
  describeGarmentLines,
  describeQuoteSizeBasis,
  extraGarmentLineErrors,
  hasLeftOutGarmentLine,
  newExtraGarmentLine,
  resetExtraLineSizes,
  resolveExtraGarmentLines,
  setExtraLineSize,
  stepExtraLineSize,
  type ExtraGarmentLine,
} from "../lib/apparel-cart-lines";
import {
  describeAssumedMix,
  describeEstimateSizes,
  garmentPriceByRow,
} from "../lib/apparel-blend";
import { pruneSizeQuantities } from "../lib/size-quantities";
import { turnaroundLaneFor, turnaroundNote } from "../lib/turnaround";
import {
  earliestRushNeedBy,
  rushChosenNote,
  rushChosenUnpricedNote,
  rushOffer,
} from "../lib/rush";
import {
  UNPRICED_GARMENT_COPY,
  hasUnpricedGarment,
  unpricedGarmentPricing,
  type UnpricedGarmentCopy,
} from "../lib/garment-cost";
import {
  APPAREL_CATEGORIES,
  apparelCatalogStyles,
  byShortListOrder,
  quoteFirstCards as listQuoteFirstCards,
  type QuoteFirstCard,
} from "../lib/apparel-catalog";
import {
  garmentRequestLabel,
  garmentRequestNotes,
  MAX_REQUESTED_GARMENTS,
  type RequestedGarment,
} from "../lib/garment-request";
import { DEAL_PAYMENT_TERMS } from "../lib/deal-payment";
import { hoodieSpecialSaving, inPersonFigures } from "../lib/pay-less";
import { FULL_PAYMENT_CEILING } from "../lib/payment-ceiling";
import {
  garmentFamily,
  isHeadwear,
  keepOfferedPlacements,
  togglePlacement,
} from "../lib/print-placements";
import { sameOriginGarmentPhotoUrl } from "../lib/garment-photo";
import {
  getItemFieldErrors,
  getOrderFieldErrors,
  getApparelFieldErrors as getApparelFieldErrorsFor,
  getSignsFieldErrors as getSignsFieldErrorsFor,
  getSignsDesignFieldErrors,
  getSignsValidationSummary,
  getApparelValidationSummary,
  getPaperFieldErrors as getPaperFieldErrorsFor,
  getPaperValidationSummary,
  getOrderValidationErrors,
  type FieldErrors,
  type ItemFieldErrors,
} from "../lib/validation";
import {
  getFirstStepWithError,
  getStep,
  getStepsWithErrors,
  type StepId,
} from "../lib/steps";
import { analyzeArtworkFile, ArtworkAnalysis } from "../lib/artwork";
import {
  collectKnockoutCandidates,
  planKnockouts,
} from "../lib/attachment-plan";
import {
  formatBytes,
  isArtworkTooLargeToAttach,
  MAX_ATTACHED_ARTWORK_LABEL,
  MAX_INLINE_ARTWORK_TOTAL_BYTES,
  remainingInlineBudget,
} from "../lib/upload-limits";
import { uploadArtworkToBlob } from "../lib/artwork-upload";
import {
  classifyUploadFailure,
  estimateBand,
  sendAnalyticsEvent,
  type AnalyticsFlow,
} from "../lib/analytics";
import { sendQuoteConversion } from "../lib/google-ads";
import {
  flushUsage,
  isTestIdentity,
  recordUsagePick,
  recordUsageStep,
  suppressUsage,
} from "../lib/usage-beacon";
import { renderStickerProof } from "../lib/sticker-proof";
import {
  isRemovalFailure,
  removeBackground,
  type BackgroundRemovalResult,
} from "../lib/background-removal";
import {
  formatSizeLabel,
  sanitizeSizeInches,
  snapQuantity,
} from "../lib/units";
import { parseSizeInches } from "../components/preview/StickerShape";

import QuoteConfirmationScreen from "../features/QuoteConfirmation";
import QuoteReviewCard from "../features/QuoteReviewCard";
import PayChoice, { type PayMethod } from "../features/PayChoice";
import DiscountCodeCard from "../features/DiscountCodeCard";
import { applyDiscountToUnit } from "../lib/discount";
import DecalBuilder from "../features/decals/DecalBuilder";
import DecalPreviewCard from "../features/decals/DecalPreviewCard";
import ApparelBuilder from "../features/apparel/ApparelBuilder";
import ApparelCartLines from "../features/apparel/ApparelCartLines";
import GarmentRequest from "../features/apparel/GarmentRequest";
import ApparelRequestBuilder from "../features/apparel/ApparelRequestBuilder";
import PaperRequestBuilder from "../features/paper/PaperRequestBuilder";
import PaperBackUpload from "../features/paper/PaperBackUpload";
import PaperProofCard from "../features/paper/PaperProofCard";
import { usePaperProof } from "../features/paper/usePaperProof";
import {
  formatPaperPrice,
  paperSellPrice,
  paperShippingQuote,
} from "../lib/paper-pricing";
import { checkPaperDate, paperDateMessage } from "../lib/paper-delivery";
import { isPaperShipMethod } from "../lib/paper-shipping";
import {
  PAPER_PRODUCT_TYPE,
  defaultPaperSpec,
  describePaperSpec,
  paperProductById,
  paperSpecForProduct,
  type PaperProductId,
  type PaperSpec,
} from "../lib/paper";
import ApparelSummaryCard from "../features/apparel/ApparelSummaryCard";
import {
  HoodieSpecialAd,
  HOODIE_AD_PLACEMENT,
  DealsBurst,
  HoodieSpecialArtConfirm,
  HoodieSpecialBuilder,
  HoodieSpecialEntry,
} from "../features/apparel/HoodieSpecial";
import {
  HOODIE_SPECIAL,
  clampHoodieSpecialInk,
  hoodieSpecialNote,
  hoodieSpecialArtRule,
  hoodieSpecialPhotos,
  hoodieSpecialSides,
  hoodieSpecialUnitPrice,
  isDirectCatalogStyle,
  isHoodieSpecialOpen,
  quoteHoodieSpecial,
  type HoodieSpecialSides,
} from "../lib/hoodie-special";
import {
  TEE_DEAL_FRONTS,
  TEE_DEAL_SIZES,
  quoteTeeDeal,
  teeDealFor,
  teeDealNote,
  teeDealProblem,
  teeDealTotal,
  type TeeDeal,
} from "../lib/tee-deal";
import {
  STICKER_DEAL,
  STICKER_DEAL_UNIT,
  stickerDealProblem,
} from "../lib/sticker-deal";
import { DealActive } from "../components/DealActive";
import type { DealStart } from "../lib/deals";
import { productDealLine } from "../lib/featured-deals";
import {
  apparelOffers,
  signsOffers,
  stickerOffers,
  type OfferRow,
} from "../lib/order-offers";
import {
  garmentColorNote,
  matchGarmentColor,
  type GarmentColorNote,
} from "../lib/garment-color-match";
import { isLightGarment } from "../lib/light-garments";
import { THANKSGIVING_TAG } from "../lib/season";
import SignsBuilder from "../features/signs/SignsBuilder";
import SpecialOrderEscape from "../components/SpecialOrderEscape";
import SignsDelivery from "../features/signs/SignsDelivery";
import SignsSummaryCard from "../features/signs/SignsSummaryCard";
import SignsPreviewCard from "../features/signs/SignsPreviewCard";
import type {
  QuoteConfirmation,
  SsCatalogColor,
  SsCatalogProduct,
  SsCatalogResponse,
  SsCatalogSize,
} from "../features/types";
import { newSubmissionKey } from "../lib/submission-key";

/** One empty list, so a memo reading it does not see a new one each render. */
const NO_EXTRA_LINES: ExtraGarmentLine[] = [];

export default function Home() {
  /**
   * Kiosk mode. Defaults to "off" on the public website, so every behaviour
   * below reads as it always has unless this page is being served on the
   * machine in the shop. See lib/kiosk.ts for what changes and why.
   */
  const kiosk = useKiosk();

  /**
   * The contact details this browser remembers from a previous order.
   *
   * Read through an external store so the server renders "nothing" honestly
   * and the client has the real answer before paint — see
   * components/customerStore.ts.
   *
   * OFF AT THE KIOSK, and gated on `kiosk.enabled`, which is the same signal
   * every other kiosk behaviour reads. There is deliberately no second way of
   * knowing: a shared terminal showing the previous customer's name and
   * address to whoever walks up next is the exact failure kiosk mode exists to
   * prevent, and a prefill would survive the remount that throws the rest of
   * the state away.
   */
  const rememberedContact = useSyncExternalStore(
    subscribeCustomer,
    getCustomerSnapshot,
    getCustomerServerSnapshot
  );

  const offerRemembered = shouldOfferRememberedContact({
    isKiosk: kiosk.enabled,
    contact: rememberedContact,
  });

  // Applied once, and never over anything already typed. Somebody who has
  // started filling the form in is telling us something more recent than
  // storage is.
  const [rememberedApplied, setRememberedApplied] = useState(false);


  // Which step is on screen. The form is no longer one scroll — see
  // lib/steps.ts for the step list and the field-to-step map.
  const [currentStepId, setCurrentStepId] = useState<StepId>("product");
  // Steps the customer has actually landed on. Completion is only claimed for
  // visited steps: several fields ship with valid defaults, so "no errors
  // here" is not evidence anybody looked at them.
  const [visitedStepIds, setVisitedStepIds] = useState<StepId[]>(["product"]);
  // Bumped on customer-driven navigation only, so the scroll-to-top of a new
  // step and the scroll-to-first-invalid after a failed submit never fight
  // over the same commit. A failed submit bumps the other token.
  const [stepScrollToken, setStepScrollToken] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState("stickers");
  const [submittedProductId, setSubmittedProductId] = useState("stickers");
  // Paper printing: a quote request with its own spec (lib/paper.ts).
  const [paperSpec, setPaperSpec] = useState<PaperSpec>(() => defaultPaperSpec());
  // A retail price Gabe set for this exact spec (business cards), or null.
  const paperListedPrice = paperSellPrice(paperSpec);
  /**
   * The newsletter box ships pre-ticked on the website — defensible when the
   * person ticking it owns the address. On a kiosk it is not: in staff mode
   * somebody is typing on a customer's behalf, and in self-service a default
   * carried in from the shop is not a choice the customer made. Consent has to
   * be an action here, so a kiosk session starts unticked.
   *
   * Done in the initial state rather than an effect, so there is never a first
   * render in which the box is ticked.
   */
  const [order, setOrder] = useState(() =>
    kiosk.enabled
      ? {
          ...defaultOrder,
          customer: { ...defaultOrder.customer, newsletterOptIn: false },
        }
      : defaultOrder
  );
  // Shipping at 4over cost for the delivery chosen (lib/paper-shipping.ts).
  const paperShipping = paperShippingQuote(paperSpec, order.production);
  const paperShippingPrice = paperShipping.ok ? paperShipping.price : null;

  /**
   * Will the paper order arrive by the customer's date? (Gabe, 2026-12-15.)
   * 4over's turnaround and transit for the chosen delivery, worked out in
   * lib/paper-delivery.ts, with the faster speed named when the chosen one
   * misses. Shown under the date picker.
   */
  const paperPickup = order.production.deliveryMethod !== "Ship";
  const paperArrivalCheck = paperDateMessage(
    checkPaperDate({
      productId: paperSpec.productId,
      deliveryMethod: String(order.production.deliveryMethod ?? ""),
      shipZip: order.production.shipZip ?? "",
      method: isPaperShipMethod(paperSpec.shipMethod) ? paperSpec.shipMethod : "ground",
      needBy: order.production.needBy,
    }),
    {
      pickup: paperPickup,
      method:
        paperPickup || !isPaperShipMethod(paperSpec.shipMethod)
          ? "ground"
          : paperSpec.shipMethod,
      needBy: order.production.needBy,
      priceOf: (method) => {
        const quote = paperShippingQuote({ ...paperSpec, shipMethod: method }, order.production);
        return quote.ok ? formatPaperPrice(quote.price) : null;
      },
    }
  );

  const [apparelQuoteState, setApparelQuoteState] = useState(defaultApparelQuote);
  // Lazy, so the first quote gets its own design rather than sharing the
  // module constant's identity with anything else on the page.
  /**
   * Two large-format pipelines, two carts — the hard split (Gabe,
   * 2026-08-23). A banner quote holds only banners and a signs quote only
   * signs, and switching cards must not carry designs across or discard the
   * other flow's work. `signsQuote`/`setSignsQuote` below present the ACTIVE
   * family's cart under the names the rest of this file has always used, so
   * every existing update site keeps working and cannot write into the
   * inactive family.
   */
  const [largeFormatQuotes, setLargeFormatQuotes] = useState(() => ({
    banners: createSignsQuote("banners"),
    signs: createSignsQuote("signs"),
    posters: createSignsQuote("posters"),
  }));
  const [ssProducts, setSsProducts] = useState<SsCatalogProduct[]>([]);
  const [selectedSsProductId, setSelectedSsProductId] = useState("");
  const [selectedSsColorName, setSelectedSsColorName] = useState("");
  /** Set when a change of garment could not keep the customer's own color. */
  const [shirtColorNote, setShirtColorNote] = useState<GarmentColorNote | null>(null);
  const [selectedSsSizeName, setSelectedSsSizeName] = useState("");
  const [selectedApparelCategory, setSelectedApparelCategory] = useState<string>(APPAREL_CATEGORIES[0]);
  const [sizeQuantities, setSizeQuantities] = useState<Record<string, number>>({});
  /**
   * The garments ADDED under the configurator — "and 12 of these as
   * hoodies". The configurator's own garment is line one; these are the
   * rest, priced together as one run. See lib/apparel-cart-lines.ts.
   */
  const [extraGarmentLines, setExtraGarmentLines] = useState<ExtraGarmentLine[]>([]);

  /**
   * What the shop actually printed this week — Gabe, 2026-09-07, choosing
   * this over a randomised headline: "Make it real rather than random."
   *
   * Fetched AFTER mount, never during render. This page is a client component
   * that Next prerenders to static HTML at build, so a value that differs
   * between the server's HTML and the browser's first render is a hydration
   * error. Rendering nothing until the number arrives sidesteps that
   * completely, and costs nothing: the line is additive, so its absence is
   * the page as it already looks.
   *
   * Null forever on a quiet week, an unconfigured Printavo, or an outage —
   * /api/press decides which, and treats all three the same on purpose.
   */
  const [pressLine, setPressLine] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/press")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        const line = typeof data?.line === "string" ? data.line.trim() : "";
        if (line) setPressLine(line);
      })
      // Swallowed deliberately. A decoration on the hero may never surface an
      // error to a customer trying to buy stickers.
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);
  const [ssCatalogStatus, setSsCatalogStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >("idle");
  // Signs and apparel are single-file flows and keep the singular slots.
  const [artworkPreview, setArtworkPreview] = useState<string | null>(null);
  /**
   * The 50 Hoodie Special's separate BACK file (Gabe, 2026-11-30: "add
   * separate upload per location"). The order-level file stays the front
   * (or the one file for both sides); this is only read on a special that
   * prints front and back, so a file left behind after switching to
   * front-only never ships.
   */
  const [backArtwork, setBackArtwork] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  // Stickers are a cart, so preview and analysis are per design, keyed by
  // item id. Not by index — removing a middle design would re-point every
  // later preview at the wrong artwork.
  const [itemPreviews, setItemPreviews] = useState<Record<string, string>>({});
  // Signs are a cart now too, so their previews are per design and keyed by
  // design id for the same reason — removing a middle design must not
  // re-point every later preview at the wrong artwork.
  const [signsDesignPreviews, setSignsDesignPreviews] = useState<
    Record<string, string>
  >({});
  const [itemAnalyses, setItemAnalyses] = useState<
    Record<string, ArtworkAnalysis | null>
  >({});
  /**
   * Background knocked out of a design's artwork, when the customer asked for
   * it. Keyed by design, and kept ALONGSIDE the original rather than replacing
   * it: unticking the box has to give them their file back untouched, and the
   * shop is sent both either way.
   */
  const [itemKnockouts, setItemKnockouts] = useState<
    Record<string, BackgroundRemovalResult>
  >({});
  /** Why a knockout could not be done, per design. */
  const [itemKnockoutErrors, setItemKnockoutErrors] = useState<
    Record<string, string>
  >({});
  /**
   * The customer's INTENT, tracked separately from the result.
   *
   * The checkbox is controlled, and the removal takes a moment. Binding the
   * box to the finished knockout meant ticking it appeared to do nothing until
   * the work landed — a control that ignores you is a broken control. This
   * flips immediately; the knockout catches up, and on failure this goes back
   * to false so the box never claims something we did not do.
   */
  const [knockoutWanted, setKnockoutWanted] = useState<Record<string, boolean>>(
    {}
  );
  const [knockoutBusyId, setKnockoutBusyId] = useState<string | null>(null);
  const [artworkAnalysis, setArtworkAnalysis] =
    useState<ArtworkAnalysis | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * ONE SUBMIT, ONE ORDER — the browser's half. See lib/submission-key.ts.
   *
   * Minted once for this quote build and sent with EVERY attempt, so the
   * server can tell a retry from a second order. Before this, a submit that
   * succeeded with a lost response — flaky wifi, a backgrounded tab — got
   * pressed again and became a second Printavo order with its own live
   * payment link.
   *
   * A ref, not state: it must not re-render anything, and it must not be
   * regenerated by a render. It is replaced only in startNewQuote(), which
   * is the one place a genuinely NEW order begins.
   */
  const submissionKeyRef = useRef<string>(newSubmissionKey());
  /**
   * Online, or at the shop with cash or a check (features/PayChoice.tsx).
   * Online until somebody says otherwise: it is what every order did before.
   */
  const [payMethod, setPayMethod] = useState<PayMethod>("online");
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [quoteConfirmation, setQuoteConfirmation] =
    useState<QuoteConfirmation | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Fields are marked only after a submit is attempted. Marking them on first
  // paint would meet a customer who has typed nothing with a page of red, and
  // the marks would be describing their own defaults back at them.
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  // Bumped on every failed submit rather than set, because the scroll must
  // repeat on the second attempt and a flag that is already true would not
  // re-run the effect.
  const [scrollToInvalidToken, setScrollToInvalidToken] = useState(0);
  // Percentage while artwork goes up to blob storage; null when not uploading.
  // A 60 MB file takes real time, and a submit button that just sits there
  // reads as a hang.
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  // Whether a blob store is connected. Starts false so the box advertises the
  // smaller, always-true limit until we know better — never the other way
  // round, which is how it ended up promising 100 MB it could not deliver.
  const [directUploadEnabled, setDirectUploadEnabled] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle"
  );

  const isApparelSelected = selectedProductId === "apparel";
  // Apparel currently ships as a hand-quote request rather than the
  // configurator. Kept as its own flag so the day the configurator is signed
  // off, flipping products.tsx back to "active" is the whole change.
  const apparelIsRequestFlow =
    productCategories.find((product) => product.id === "apparel")?.status ===
    "request";
  /**
   * "Is there something you didn't see?" (lib/garment-request.ts): garments
   * named or described, and an estimate from the shop before anything else.
   * The same rule as the request flow, so it shares every branch of it: none
   * of the configurator's answers may be read as the customer's.
   */
  const isQuoteFirst =
    isApparelSelected &&
    !apparelIsRequestFlow &&
    apparelQuoteState.quoteFirst &&
    apparelQuoteState.specialOrder;
  const isApparelRequest =
    isApparelSelected && (apparelIsRequestFlow || isQuoteFirst);
  /**
   * The 50 Hoodie Special is on (lib/hoodie-special.ts). Its own builder
   * replaces the catalogue and its own flat price replaces the matrix; every
   * other apparel surface reads the same quote shape it always has.
   */
  const isHoodieSpecial =
    isApparelSelected &&
    !apparelIsRequestFlow &&
    apparelQuoteState.promo === HOODIE_SPECIAL.id;
  /** Offered through the special's last day, on Salem's clock. */
  const hoodieSpecialOpen = isHoodieSpecialOpen();
  /** The shop's day, for the deals that end on one. "" until the browser has it. */
  const shopToday = useShopToday();
  /**
   * Does the back file ship? Only on the special, only while it prints a back.
   * Derived, not stored: switching to front-only hides the file without
   * having to remember to clear it.
   */
  const sendsBackArtwork =
    isHoodieSpecial &&
    hoodieSpecialSides(apparelQuoteState.printLocations) === "frontAndBack";
  /** The artwork reader counted more inks than the special allows a side. */
  const hoodieSpecialArtTooBusy =
    typeof artworkAnalysis?.estimatedColorCount === "number" &&
    artworkAnalysis.estimatedColorCount > HOODIE_SPECIAL.maxInksPerSide;
  /**
   * A Black Friday tee deal (lib/tee-deal.ts), chosen from the deals page.
   * The regular builder at the deal's one fixed price; null on every
   * regular quote, which then prices exactly as it always has.
   */
  const teeDeal =
    isApparelSelected && !apparelIsRequestFlow
      ? teeDealFor(apparelQuoteState.promo)
      : null;
  const isApparelSubmitted = submittedProductId === "apparel";
  const isBannersSelected = selectedProductId === "banners";
  /**
   * "The signs MACHINERY is active" — true for both large-format pipelines.
   * Banners and signs are separate products with separate carts, but they
   * share the design-list flow, the pricing engine and the payload shape, so
   * everything below that branches on this flag serves both. The family is
   * what tells them apart.
   */
  const isPostersSelected = selectedProductId === "posters";
  const isSignsSelected =
    selectedProductId === "signs" || isBannersSelected || isPostersSelected;
  // Paper printing (4over). Neither apparel nor signs, and NOT stickers: every
  // place below that falls through to the sticker branch has to name it.
  const isPaperSelected = selectedProductId === "paper";
  const isPaperSubmitted = submittedProductId === "paper";
  // The paper proof: reads the file, draws the guides, holds the layout and
  // the optional back file. Does nothing unless this is paper on a size with
  // measured guides, so no other flow decodes anything for it.
  const paperProof = usePaperProof({
    enabled: isPaperSelected,
    spec: paperSpec,
    frontFile: order.artwork.file ?? null,
  });

  /**
   * The four product ids, narrowed for lib/analytics.ts.
   *
   * Anything unrecognised falls back to "stickers" rather than being sent
   * as itself: the event's `flow` is a closed set on purpose, and a new
   * product id reaching a third party before anyone has decided it should
   * is exactly what the closed set is for. A new flow adds itself here.
   */
  const analyticsFlow: AnalyticsFlow =
    selectedProductId === "apparel"
      ? "apparel"
      : selectedProductId === "banners"
      ? "banners"
      : selectedProductId === "signs" || selectedProductId === "posters"
      ? // Posters count as signs here: the analytics flow is a closed set
        // (see above), and posters run on the signs machinery.
        "signs"
      : selectedProductId === "paper"
      ? "paper"
      : "stickers";
  const signsFamily: SignFamily = isBannersSelected
    ? "banners"
    : isPostersSelected
    ? "posters"
    : "signs";

  // Which turnaround floor this flow's need-by date sits on: stickers and
  // banners next business day, apparel and the signs pipeline 14 business
  // days. The lanes and the day counts live in lib/turnaround.ts.
  const turnaroundLane = turnaroundLaneFor({
    isApparel: isApparelSelected,
    isSigns: isSignsSelected,
    isPaper: isPaperSelected,
    signsFamily,
    // The shop's own terminal may promise today on fast-lane work: staff is
    // standing there to agree to it. Apparel and the signs pipeline keep
    // their floor either way — see lib/turnaround.ts.
    isKiosk: kiosk.enabled,
  });

  /**
   * Rush is DERIVED FROM THE DATE, never a checkbox — see lib/rush.ts. A
   * date inside the rush window buys its way forward and adds the fee; the
   * server recomputes the same thing from the same date, so there is no
   * flag to disagree about.
   *
   * Goods only: the fee is a share of what the shop is making (garments,
   * printing, screens / product and setup), not of itself.
   */
  const rushOfferNote = rushOffer(turnaroundLane, undefined, {
    // The apparel request flow prices nothing on screen, so its offer must
    // not promise an estimate that updates — see lib/rush.ts.
    priced: !isApparelRequest && !isPaperSelected,
    // The special's price is flat, rush date or not: no 25% to promise.
    flatPrice: isHoodieSpecial || Boolean(teeDeal),
  });

  const signsQuote = largeFormatQuotes[signsFamily];

  /** Writes go to the ACTIVE family's cart, in both call shapes. */
  function setSignsQuote(
    next: SignsQuote | ((previous: SignsQuote) => SignsQuote)
  ) {
    setLargeFormatQuotes((previous) => ({
      ...previous,
      [signsFamily]:
        typeof next === "function" ? next(previous[signsFamily]) : next,
    }));
  }
  const isSignsSubmitted =
    submittedProductId === "signs" ||
    submittedProductId === "banners" ||
    submittedProductId === "posters";

  /**
   * The garments the builder offers. On a tee deal, the deal's one blank
   * (the 24-tee deals' Gildan 5000 is loaded only for them); everywhere
   * else, the regular catalogue and nothing a deal brought in.
   */
  const teeDealStyle = teeDeal?.style ?? null;
  const visibleSsProducts = useMemo(
    () =>
      teeDealStyle
        ? ssProducts.filter((product) => product.catalogStyle === teeDealStyle)
        : ssProducts.filter((product) => apparelCatalogStyles.includes(product.catalogStyle)),
    [teeDealStyle, ssProducts]
  );

  const selectedSsProduct = useMemo(() => {
    return (
      visibleSsProducts.find((product) => product.id === selectedSsProductId) ||
      visibleSsProducts[0] ||
      null
    );
  }, [selectedSsProductId, visibleSsProducts]);

  const selectedSsColor = useMemo(() => {
    return (
      selectedSsProduct?.colors.find(
        (color) => color.colorName === selectedSsColorName
      ) ||
      selectedSsProduct?.colors[0] ||
      null
    );
  }, [selectedSsColorName, selectedSsProduct]);

  const selectedSsSize = useMemo(() => {
    return (
      selectedSsColor?.sizes.find((size) => size.sizeName === selectedSsSizeName) ||
      selectedSsColor?.sizes.find((size) => size.isAvailable) ||
      selectedSsColor?.sizes[0] ||
      null
    );
  }, [selectedSsColor, selectedSsSizeName]);

  /**
   * What the CUSTOMER actually chose, as opposed to what the catalog pins.
   *
   * selectedSs* above deliberately fall back to the first product, colour
   * and size so the CONFIGURATOR always has a live selection. The REQUEST
   * flow never asks any of those questions — so in request mode the pinned
   * defaults are nobody's choice. While the catalog was dark the difference
   * was invisible (selectedSs* were null and everything fell through to the
   * customer's own words); the day the key went live, every request-mode
   * surface reading them started claiming "Basic Tee · White" for a
   * customer who asked for hats. The review card, the confirmation, the
   * payload's supplier block and the quote-details text all read THESE;
   * ApparelBuilder keeps the raw values because pinning is its job.
   */
  const chosenSsProduct = isApparelRequest ? null : selectedSsProduct;
  const chosenSsColor = isApparelRequest ? null : selectedSsColor;
  const chosenSsSize = isApparelRequest ? null : selectedSsSize;

  const selectedGarmentPrice = chosenSsSize?.markedUpPrice || 0;
  const selectedGarmentImage = chosenSsColor?.frontImage || null;
  /**
   * What the SCREEN shows and the compositor draws — the same photo through
   * our own /_next/image, because a cross-origin canvas source without CORS
   * headers taints and the mockup silently dies (lib/garment-photo.ts).
   * The payload and the quote-details text keep the RAW S&S URL above: a
   * relative optimizer path is meaningless in an email or a Printavo note.
   */
  const selectedGarmentPhotoSrc = sameOriginGarmentPhotoUrl(selectedGarmentImage);
  /** The back photo, for a back-placement mockup (see ApparelPreview). */
  const selectedGarmentBackPhotoSrc = sameOriginGarmentPhotoUrl(
    chosenSsColor?.backImage || null
  );
  const selectedGarmentIsOutOfStock = chosenSsColor?.outOfStock || false;
  const selectedGarmentLabel = isHoodieSpecial
    ? // Read as "50 × Hoodie Special (Stockholm Pullover Hoodie)" in the
      // estimate bar and as "WEB QUOTE GS-… - 50 Hoodie Special (…)" in the
      // Printavo list, where the shop has to spot it.
      `Hoodie Special (${HOODIE_SPECIAL.garmentLabel})`
    : isQuoteFirst
    ? garmentRequestLabel(apparelQuoteState.requestedGarments)
    : chosenSsProduct?.customerLabel ||
      chosenSsProduct?.displayName ||
      apparelQuoteState.garmentType;

  /**
   * The special's catalogue colour, for the review cards. Always null: its
   * only blank is Cutter & Buck's (Gabe, 2026-11-23), which S&S does not
   * sell, so there is no catalogue photo. The preview draws the special's
   * own swatch, and the review cards name the colour from the quote. Never
   * the regular builder's selection, which may be a tee.
   */
  const hoodieSpecialPhoto: SsCatalogColor | null = null;

  const sizeOptionsForBreakdown = useMemo(() => {
    const sizes =
      selectedSsColor?.sizes
        .map((size) => size.sizeName)
        .filter(Boolean) || [];

    if (sizes.length === 0) {
      return ["S", "M", "L", "XL", "2XL"];
    }

    return Array.from(new Set(sizes));
  }, [selectedSsColor]);

  const sizeQuantityTotal = useMemo(() => {
    return Object.values(sizeQuantities).reduce(
      (total, quantity) => total + quantity,
      0
    );
  }, [sizeQuantities]);

  /**
   * The apparel quote as everything downstream should see it.
   *
   * Quantity is DERIVED from the size grid, never entered separately. Typing
   * M=4 L=6 2XL=2 is the order; there is no second number to disagree with it.
   * That is what removed this flow's only failure state — "Size breakdown must
   * total 24, current total is 22" — a reconciliation error the customer had
   * to solve because the form asked the same question twice.
   *
   * ── WHY THIS IS DERIVED AND NOT SYNCED ────────────────────────────────────
   * This used to be a useEffect that wrote sizeQuantityTotal back onto the
   * quote. That works, but it makes the total true only AFTER a render has
   * already been painted with the old one — and the two readerships had
   * drifted apart in exactly that gap: validation read sizeQuantityTotal
   * directly, while pricing, the Printavo push and the shop email all read
   * the synced copy. They agreed only because the effect kept them agreeing.
   *
   * Computing it during render removes the gap rather than narrowing it.
   * There is no frame in which a reader can see a stale quantity, because
   * there is no longer a second copy to be stale.
   *
   * Readers are deliberately untouched: they still say `apparelQuote`, and
   * still get the same number they got before in steady state. Writers go to
   * `setApparelQuoteState`, which holds everything the customer actually
   * typed.
   * ──────────────────────────────────────────────────────────────────────────
   */
  const apparelQuote = useMemo(() => {
    // The apparel REQUEST flow has no size grid — the customer types a rough
    // count — so the grid total must not touch it. Letting it through drove
    // that number straight back to the empty grid's 0, and the form then
    // complained "enter roughly how many you need" about a box the customer
    // had just filled in, with no way to clear it.
    if (isQuoteFirst) {
      // Written out once, here: the bar, the review, the email, Printavo and
      // the customer's copy all read these two fields already.
      return {
        ...apparelQuoteState,
        garmentType: garmentRequestLabel(apparelQuoteState.requestedGarments),
        specialOrderNotes: garmentRequestNotes(
          apparelQuoteState.requestedGarments,
          apparelQuoteState.specialOrderNotes
        ),
        sizeBreakdown: "",
      };
    }
    if (isApparelRequest) return apparelQuoteState;

    /**
     * THE GRID WINS; the rough count fills the gap before it exists.
     *
     * The configurator asks "how many, roughly?" so the estimate has a
     * quantity before any size is entered — that early number is the whole
     * point of the blend (lib/apparel-blend.ts). The moment the size grid
     * holds anything, ITS total is the quantity and the rough count is
     * discarded, never reconciled — so the old "size breakdown must total
     * 24" error stays dead: there is no comparison to fail, just a fact
     * replacing a guess.
     */
    const effectiveQuantity =
      // The special has no rough count: its sizes ARE the order, so an
      // empty grid is zero hoodies, never the regular builder's 24.
      teeDeal
        ? teeDeal.quantity
        : isHoodieSpecial || sizeQuantityTotal > 0
        ? sizeQuantityTotal
        : apparelQuoteState.quantity;

    /**
     * A HAT IS EMBROIDERED, and that follows from the garment, so it is
     * worked out here and never stored (lib/embroidery.ts). The method, the
     * placements and the inks the customer picked for a shirt stay in the
     * state, and are back the moment they pick a shirt again.
     */
    if (!isHoodieSpecial && !teeDeal && isHeadwear(chosenSsProduct?.catalogStyle)) {
      return {
        ...apparelQuoteState,
        quantity: effectiveQuantity,
        printMethod: "embroidery" as const,
        printLocations: EMBROIDERY_LOCATIONS,
        sizeBreakdown: ONE_SIZE,
      };
    }

    return apparelQuoteState.quantity === effectiveQuantity
      ? // Same object when nothing changed, so memo consumers downstream do
        // not see a new reference every render.
        apparelQuoteState
      : { ...apparelQuoteState, quantity: effectiveQuantity };
  }, [apparelQuoteState, isApparelRequest, isQuoteFirst, isHoodieSpecial, teeDeal, sizeQuantityTotal, chosenSsProduct?.catalogStyle]);

  const sizeBreakdownFromButtons = useMemo(() => {
    if (isOneSize(chosenSsColor)) return ONE_SIZE;
    return Object.entries(sizeQuantities)
      .filter(([, quantity]) => quantity > 0)
      .map(([size, quantity]) => `${size}-${quantity}`)
      .join(", ");
  }, [chosenSsColor, sizeQuantities]);

  // The short lists' garments with no price behind them. Not on a deal, which
  // is one garment, and not until the catalogue has said what it can price.
  const quoteFirstCards = useMemo(
    () =>
      teeDealStyle || ssProducts.length === 0
        ? []
        : listQuoteFirstCards(new Set(ssProducts.map((product) => product.catalogStyle))),
    [teeDealStyle, ssProducts]
  );

  const apparelCategories = useMemo(() => {
    const offered = new Set([
      ...visibleSsProducts.map((product) => product.customerCategory),
      ...quoteFirstCards.map((card) => card.category),
    ]);
    const known: string[] = APPAREL_CATEGORIES.filter((category) => offered.has(category));

    return [
      ...known,
      ...[...offered].filter((category) => category && !known.includes(category)),
    ];
  }, [quoteFirstCards, visibleSsProducts]);

  // A deal or a missing garment can leave the chosen kind with nothing in it.
  const activeApparelCategory = apparelCategories.includes(selectedApparelCategory)
    ? selectedApparelCategory
    : apparelCategories[0] ?? "";

  const filteredSsProducts = useMemo(
    () =>
      visibleSsProducts.filter(
        (product) => (product.customerCategory || "") === activeApparelCategory
      ),
    [activeApparelCategory, visibleSsProducts]
  );
  const filteredQuoteFirstCards = quoteFirstCards.filter(
    (card) => card.category === activeApparelCategory
  );

  // One quote, however many designs are in it. The $15 setup is per design,
  // so quoteSignsCart is a sum rather than a second pricing engine — see
  // lib/signs-cart.ts.
  const signsPricing = useMemo(
    () =>
      withSignsRush(quoteSignsCart(signsQuote.designs), {
        needBy: order.production.needBy,
        lane: turnaroundLane,
      }),
    [order.production.needBy, signsQuote, turnaroundLane]
  );

  /**
   * Which basis the apparel estimate stands on. "exact" the moment the size
   * grid holds anything — every size then prices from its own SKU and the
   * screen says "priced from your sizes". "assumed" before that: the
   * blended garment figure with the stated mix (lib/apparel-blend.ts).
   */
  const apparelEstimateBasis: "assumed" | "exact" =
    sizeQuantityTotal > 0 ? "exact" : "assumed";

  /** The added garments this quote counts: none while it is a request. */
  const quotedExtraLines = isApparelRequest ? NO_EXTRA_LINES : extraGarmentLines;

  /**
   * The print spec the PRICE, the MINIMUM and the validation all read — one
   * object, so they cannot disagree about the underbase (see
   * apparelPrintSpec). The garment decides it from the start; it no longer
   * waits for artwork to be read (23 Nov: 24 black tees at 1 colour were
   * priced $394.60 instead of $471.20 until art was uploaded). See
   * anyGarmentNeedsUnderbase for why a mixed cart errs high rather than low.
   */
  const apparelPrint = useMemo(
    () => apparelPrintSpec(apparelQuote, quotedExtraLines),
    [apparelQuote, quotedExtraLines]
  );
  const apparelNeedsUnderbase = apparelPrint.hasUnderbase;
  /** Printed as DTF transfers rather than screen printed (lib/dtf.ts). */
  const apparelIsDtf = isDtfQuote(apparelQuote);
  /** Hats and beanies (lib/embroidery.ts). */
  const apparelIsEmbroidery = isEmbroideryQuote(apparelQuote);
  /**
   * What can be added to this quote. One quote is one design made one way, so
   * hats go with hats and shirts with shirts.
   */
  const cartProducts = useMemo(
    () =>
      ssProducts.filter(
        (product) => isHeadwear(product.catalogStyle) === apparelIsEmbroidery
      ),
    [apparelIsEmbroidery, ssProducts]
  );

  /** Why the quote is not on its tee deal yet, said in the deal strip. */
  const teeDealLiveProblem = teeDeal
    ? teeDealProblem(teeDeal, {
        sizeBreakdown: sizeBreakdownFromButtons,
        catalogStyle: chosenSsProduct?.catalogStyle,
        garmentColor: apparelQuote.garmentColor,
        printLocations: apparelQuote.printLocations,
        inkColors: apparelQuote.inkColors,
        inkColorsByLocation: apparelQuote.inkColorsByLocation,
        extraLines: quotedExtraLines.length,
      })
    : null;
  /** The same for the sticker deal: the cart prices at list until it fits. */
  const stickerDealLiveProblem =
    order.deal === STICKER_DEAL.id ? stickerDealProblem(order.items) : null;

  const apparelPricing = useMemo(() => {
    // A Black Friday tee deal (lib/tee-deal.ts): one fixed price for exactly
    // 24, whatever is picked. The deal strip says what still has to change
    // before it can be sent; the figure itself never moves.
    if (teeDeal) {
      return quoteTeeDeal(teeDeal, {
        colorName: apparelQuote.garmentColor,
        sizeBreakdown: sizeBreakdownFromButtons,
      });
    }

    // The special's flat price, and nothing of the matrix: no garment
    // markup, no screens, no underbase, no rush, no added garments.
    if (isHoodieSpecial) {
      return quoteHoodieSpecial({
        quantity: sizeQuantityTotal,
        colorName: apparelQuote.garmentColor,
        printLocations: apparelQuote.printLocations,
        sizeBreakdown: sizeBreakdownFromButtons,
      });
    }

    /**
     * The garment component of the estimate, replacing the old model that
     * billed EVERY shirt at the sample size's price — a figure that ran
     * under the invoice for any order with 2XL+ in it, the direction
     * customers remember.
     *
     * exact:   every size priced from its own SKU (the grid), quantized to
     *          a clean 2dp per-shirt unit — see garmentUnitPriceFromSizes
     *          for why unit × quantity is the only safe shape near Printavo.
     * assumed: blended per-shirt price × the rough count, assumption
     *          stated on screen beside the number.
     * No catalogue colour (S&S dark, fallback garment list): garment
     * contributes 0 exactly as before — printing and screens still price,
     * the garment is quoted by hand.
     */
    // For EVERY stretch of run sizes: the engine picks the run's tier and,
    // with it, which of these the blank is charged at. Blended until sizes
    // exist, exact from the grid once they do; zero without a catalogue
    // colour, exactly as before (printing and screens still price, the
    // garment is quoted by hand).
    const garmentPrices = garmentPriceByRow(
      chosenSsColor,
      apparelEstimateBasis === "exact" ? sizeQuantities : null,
      apparelQuote.quantity
    );

    /**
     * Priced through the CART engine as a cart of one.
     *
     * The configurator quotes one garment today; a team order is rarely
     * one garment, and lib/apparel-cart.ts is where several will live.
     * Routing the single-garment case through it now means the cart
     * engine is load-bearing from the day it lands rather than inventory
     * waiting for a UI — and a one-line cart prices identically to the
     * old direct call, to the cent, pinned across the whole tier grid in
     * tests/apparel-cart.test.ts.
     */
    const base = quoteApparelCart(
      [
        {
          id: "line-1",
          garmentLabel: selectedGarmentLabel,
          colorName: apparelQuote.garmentColor,
          catalogStyle: chosenSsProduct?.catalogStyle,
          garmentPriceByRow: garmentPrices,
          quantity: apparelQuote.quantity,
          // The first garment's own sizes, carried on the LINE and not only
          // on the quote. In a cart, lib/printavo.ts files each row's size
          // counts from its line — a whole-quote field would spread the
          // tees' breakdown across the hoodies, so the primary's has to
          // ride here or the invoice loses it (which it did until 8 Sep).
          sizeBreakdown: sizeBreakdownFromButtons,
        },
        // The "and also" garments, resolved against the live catalogue so
        // the figure is always today's. Empty until the customer adds one,
        // which keeps the cart-of-one invariant exactly true.
        ...resolveExtraGarmentLines(quotedExtraLines, cartProducts),
      ],
      // The shared spec: locations, ink (per placement where the customer
      // set it) and the underbase, exactly as the minimum reads them.
      apparelPrint
    );

    return withApparelRush(base, {
      needBy: order.production.needBy,
      lane: turnaroundLane,
    });
  }, [
    teeDeal,
    apparelEstimateBasis,
    order.production.needBy,
    turnaroundLane,
    chosenSsColor,
    sizeQuantities,
    apparelQuote.quantity,
    apparelQuote.printLocations,
    apparelQuote.garmentColor,
    chosenSsProduct?.catalogStyle,
    sizeBreakdownFromButtons,
    quotedExtraLines,
    cartProducts,
    apparelPrint,
    isHoodieSpecial,
    sizeQuantityTotal,
  ]);

  /**
   * NO GARMENT PRICE, NO TOTAL (lib/garment-cost.ts). Asked of the garments
   * in the quote, never of ssCatalogStatus: the Cutter & Buck hoodie is
   * priced while the supplier is down. A special order already has no
   * estimate, and the fixed-price offers carry the garment in their price.
   */
  const apparelGarmentUnpriced =
    !teeDeal &&
    !isHoodieSpecial &&
    !apparelQuote.specialOrder &&
    (hasUnpricedGarment(apparelPricing.lines) ||
      hasLeftOutGarmentLine(quotedExtraLines, cartProducts) ||
      (apparelPricing.lines.length === 0 && !chosenSsColor));

  /** What the screens say in place of the total. Null when there is one. */
  const unpricedGarment: UnpricedGarmentCopy | null = !apparelGarmentUnpriced
    ? null
    : ssCatalogStatus === "idle" || ssCatalogStatus === "loading"
    ? UNPRICED_GARMENT_COPY.loading
    : kiosk.enabled && kiosk.mode === "staff"
    ? UNPRICED_GARMENT_COPY.staff
    : UNPRICED_GARMENT_COPY.customer;

  /**
   * The colour-based minimum, said while the customer is still choosing —
   * not only as a red error after they press submit. Gabe, 2026-11-21: 1
   * colour 12, 2 colours 24, 3 and up 48, per design, underbase counted
   * (lib/print-minimums).
   * Null for a special order: that is priced by hand.
   */
  const apparelMinimumNotice = useMemo(
    () =>
      // The special has its own floor, said in its own builder.
      !apparelQuote.specialOrder &&
      !isHoodieSpecial &&
      !teeDeal &&
      // The colour minimums pay for screens; DTF burns none (lib/dtf.ts).
      !apparelIsDtf &&
      apparelPricing.quantity > 0
        ? apparelIsEmbroidery
          ? embroideryMinimumMessage(apparelPricing.quantity)
          : screenPrintMinimumMessage(
            apparelPricing.quantity,
            designColorCount(apparelPrint),
            { underbase: apparelPrint.hasUnderbase }
          )
        : null,
    [apparelQuote, apparelIsDtf, apparelIsEmbroidery, apparelPricing.quantity, apparelPrint, isHoodieSpecial, teeDeal]
  );

  /**
   * Each garment's OWN per-piece figure.
   *
   * Derived once and read by the summary, the review card and the
   * confirmation, so the three cannot disagree — the same discipline as
   * signsPriceable. See lib/apparel-per-line.ts for why the quote's own
   * `unitPrice` cannot be shown on a mixed cart: it is a weighted average
   * that describes no garment in the order.
   */
  const apparelEach = useMemo(
    () => apparelLineEach(apparelPricing),
    [apparelPricing]
  );

  /**
   * The basis across the WHOLE quote, which a cart can answer three ways:
   * every garment on its own sizes, none of them, or some of each. Kept
   * separate from apparelEstimateBasis above, which is the FIRST garment's
   * basis and is what decides how that garment is priced.
   */
  const quoteSizeBasis = useMemo(
    () => describeQuoteSizeBasis(apparelPricing.lines),
    [apparelPricing.lines]
  );

  /**
   * Does this signs quote have a PRICE to show anyone?
   *
   * Two ways it does not, and every customer-facing surface has to agree
   * about both: the engine could not price the configuration, or the
   * customer said their material/size/finish is not on the list. The second
   * is Jake Pardee's order — a PVC sign the engine priced perfectly, for a
   * customer who wants clear acrylic. A correct price for the wrong product
   * is worse than no price, because he can pay it.
   *
   * One flag, read by the estimate bar, the review card, the summary card,
   * the copyable record and the confirmation — the same discipline as
   * shouldListGarments. Five surfaces reading `signsPricing.priceable`
   * directly is five chances for one of them to keep showing $60.
   */
  const signsPriceable = signsPricing.priceable && !signsQuote.specialOrder;

  /**
   * What is wrong with each added garment line, resolved against the
   * catalogue here because the validator does not know the catalogue.
   */
  const extraLineErrors = useMemo(
    () => extraGarmentLineErrors(quotedExtraLines, cartProducts),
    [quotedExtraLines, cartProducts]
  );

  /**
   * The rush fee actually on THIS quote, whichever flow is mounted — what
   * the date picker's confirmation line names and the payload carries.
   * Stickers never carry one: the fast lane does not sell rush (lib/rush.ts
   * says why, and the reason is that they auto-bill).
   */
  const activeRushFee = isApparelSelected
    ? apparelPricing.rushFee ?? 0
    : isSignsSelected
    ? signsPricing.rushFee ?? 0
    : 0;

  /**
   * What the sticky estimate stub shows. Pure selection over values the three
   * flows have already computed — deliberately no arithmetic of its own, so
   * the stub can never disagree with the summary card below it.
   */
  const estimateBar = useMemo(() => {
    if (isSignsSelected) {
      const designs = signsQuote.designs;
      const product = getSignProduct(designs[0].productId);

      return {
        label:
          designs.length > 1
            ? `${designs.length} designs · ${signsPricing.quantity} ${SIGN_FAMILIES[signsFamily].noun}`
            : `${designs[0].quantity} × ${product.label}`,
        // Tax-inclusive. Signs carry no shipping component, so the base is
        // the total less its fee lines — see getSignsTotals.
        total: signsPriceable
          ? getSignsTotals(signsPricing).estimatedTotal
          : 0,
        priceable: signsPriceable,
        detail: signsPriceable
          ? designs.length > 1
            ? `Setup $${(
                signsPricingConfig.setupFee * designs.length
              ).toFixed(2)} across ${designs.length} designs`
            : `${getSignSizeLabel(designs[0])} · $${signsPricing.unitPrice.toFixed(
                2
              )} each`
          : "Send it over and we'll price it",
      };
    }

    if (isPaperSelected) {
      const product = paperProductById(paperSpec.productId);

      return {
        label: `${paperSpec.quantity.toLocaleString()} × ${product?.label ?? "Paper"}`,
        // 2026-12-15: every paper product has a listed price, so the bar
        // shows it (with shipping once it is known) instead of "Priced by
        // hand". Nothing is charged here: the shop confirms, then invoices.
        // With tax: paper is a taxable flow, so the invoice the shop sends
        // carries MA sales tax on the printing (not on shipping).
        total:
          paperListedPrice === null
            ? 0
            : Math.round(
                (paperListedPrice +
                  (paperShippingPrice ?? 0) +
                  estimateSalesTax(paperListedPrice)) *
                  100
              ) / 100,
        priceable: paperListedPrice !== null,
        detail:
          paperListedPrice === null
            ? "Send it over and we'll price it"
            : paperShippingPrice !== null
            ? `${formatPaperPrice(paperListedPrice)} + ${formatPaperPrice(paperShippingPrice)} shipping + ${formatPaperPrice(estimateSalesTax(paperListedPrice))} tax · we confirm before charging`
            : `${formatPaperPrice(paperListedPrice)} + shipping + tax · we confirm before charging`,
      };
    }

    if (isApparelSelected) {
      /**
       * THE RUN, not the first garment.
       *
       * `apparelQuote.quantity` is the configurator's own count — the primary
       * garment alone. `apparelPricing` is the whole cart. Reading one against
       * the other made the bar describe a 42-piece order as "24 × Basic Tee ·
       * $32.90 each": the total was right, but the label named one garment and
       * the per-piece divided the WHOLE cart by the FIRST line's count.
       *
       * Reported as "the items are not added to the quote", which is exactly
       * how it read — a customer adds hoodies, the label still says 24 tees,
       * and the only honest conclusion is that the hoodies went nowhere. They
       * had not: every one of them was in the total.
       *
       * So the label names the cart, the way the sticker and signs branches
       * either side of this one already do, and the per-piece comes from the
       * engine — `unitPrice` is total ÷ the run, the same figure the
       * confirmation screen and the copied quote print, so the three cannot
       * disagree.
       */
      const lines = apparelPricing.lines.length;
      const run = apparelPricing.quantity;

      return {
        label:
          lines > 1
            ? `${lines} garments · ${run.toLocaleString()} pieces`
            : `${apparelQuote.quantity} × ${selectedGarmentLabel || "Apparel"}`,
        total: unpricedGarment ? 0 : apparelPricing.total,
        priceable: !apparelQuote.specialOrder && !unpricedGarment,
        unpricedTitle: unpricedGarment?.title,
        detail: apparelQuote.specialOrder
          ? isQuoteFirst
            ? "Estimate first. Nothing to pay until you approve it."
            : "Special order — we'll quote it"
          : unpricedGarment
          ? unpricedGarment.detail
          : isHoodieSpecial
          ? apparelPricing.quantity > 0
            ? `$${apparelPricing.unitPrice.toFixed(2)} each · flat rate`
            : `$${hoodieSpecialUnitPrice(apparelQuote.printLocations).toFixed(
                2
              )} each, flat · enter your sizes`
          : `$${apparelPricing.unitPrice.toFixed(2)} each`,
      };
    }

    const designs = order.items.length;
    const totalStickers = order.items.reduce(
      (sum, item) => sum + Math.max(0, item.quantity),
      0
    );

    // With one design the stub reads exactly as it always did. With several,
    // a per-sticker price across different sizes would be an average of
    // unlike things, so it names the cart instead of inventing a unit price.
    if (designs > 1) {
      return {
        label: `${designs} designs · ${totalStickers.toLocaleString()} stickers`,
        total: getStickerTotals(order.pricing).estimatedTotal,
        priceable: true,
        detail: `Setup $${order.pricing.setupPrice.toFixed(2)} across ${designs} designs`,
      };
    }

    const first = order.items[0];

    return {
      label: `${first.quantity} × ${describeStickerSize(first.size, {
        widthInches: first.widthInches,
        heightInches: first.heightInches,
      })} ${first.shape} stickers`,
      total: getStickerTotals(order.pricing).estimatedTotal,
      priceable: true,
      detail: `$${(
        (order.pricing.stickerPrice + order.pricing.setupPrice) /
        Math.max(1, first.quantity)
      ).toFixed(2)} each`,
    };
  }, [
    isSignsSelected,
    isApparelSelected,
    isPaperSelected,
    paperSpec,
    paperListedPrice,
    paperShippingPrice,
    // The noun in the cart label ("2 designs · 11 banners") reads this.
    signsFamily,
    signsQuote,
    signsPricing,
    // Whether there is a figure to show at all — a special order has none.
    signsPriceable,
    apparelQuote,
    isQuoteFirst,
    apparelPricing,
    unpricedGarment,
    selectedGarmentLabel,
    isHoodieSpecial,
    order.items,
    order.pricing,
  ]);

  useEffect(() => {
    /**
     * Fetch the catalog when apparel is SELECTED, not on mount.
     *
     * This used to run for every visitor, and with apparel shipping as a
     * request flow, nothing in production ever rendered a byte of the
     * response — sticker and signs customers paid ~30KB of wire and a JSON
     * parse of three garment lines and 191 colours for a panel that never
     * mounts. It also made every page load depend on S&S being up, which is
     * how their week-long 401 reached 44 visitors who never asked about
     * shirts. The status guard makes this one-shot: "idle" is the only
     * state that fetches, so re-selecting apparel neither refetches nor
     * retries a failure — exactly the behaviour the mount fetch had.
     */
    if (!isApparelSelected || ssCatalogStatus !== "idle") return;

    async function loadSsCatalog() {
      setSsCatalogStatus("loading");

      try {
        const styleQuery = encodeURIComponent(apparelCatalogStyles.join(","));
        const response = await fetch(`/api/ss-catalog?style=${styleQuery}`);

        if (!response.ok) {
          throw new Error("S&S catalog did not load.");
        }

        const data = (await response.json()) as SsCatalogResponse;

        if (data.error) {
          throw new Error(data.error);
        }

        // The short lists' own order, most-ordered first (lib/apparel-catalog.ts),
        // so the customer lands on the Basic Tee. The catalog comes sorted by
        // name, which opened on whichever garment happened to sort first.
        const products = [...data.products].sort(byShortListOrder);
        setSsProducts(products);
        setSsCatalogStatus("loaded");
        const firstProduct = products[0];

        // Prefer White for the same reason the default is White: every other
        // colour carries an underbase charge, so anything else is a surcharge
        // the customer did not ask for.
        const firstColor =
          firstProduct?.colors.find(
            (color) => /^white$/i.test(color.colorName) && color.isAvailable
          ) ||
          firstProduct?.colors.find((color) => color.isAvailable) ||
          firstProduct?.colors[0];
        const firstSize =
          firstColor?.sizes.find((size) => size.isAvailable) ||
          firstColor?.sizes[0];

        if (firstProduct) {
          setSelectedSsProductId(firstProduct.id);
        }

        if (firstColor) {
          setSelectedSsColorName(firstColor.colorName);
        }

        if (firstSize) {
          setSelectedSsSizeName(firstSize.sizeName);
        }

        // Sync the quote state's garment fields with the pinned default —
        // for the CONFIGURATOR, whose display and payload must agree with
        // the selection. The REQUEST flow asks its own garment question, so
        // this write would rename whatever the customer picks to the first
        // catalog product and hand them a colour nobody chose. (Invisible
        // while the catalog was dark; the day the key worked, every request
        // quote became a "Basic Tee".)
        //
        // Never over the 50 Hoodie Special: its garment and colour are its
        // own (Cutter & Buck, not S&S). The landing-page ad starts the
        // special in the same click that selects apparel, so this fetch
        // lands AFTER it, and without the guard it renamed the special's
        // hoodie a tee and swapped its colour for one the quote endpoint
        // refuses. The catalogue selection above still happens, so leaving
        // the special finds the regular builder as it always did.
        if (!apparelIsRequestFlow && (firstProduct || firstColor)) {
          setApparelQuoteState((current) =>
            current.promo === HOODIE_SPECIAL.id
              ? current
              : {
                  ...current,
                  garmentType:
                    firstProduct?.customerLabel ||
                    firstProduct?.displayName ||
                    current.garmentType,
                  garmentColor: firstColor?.colorName || current.garmentColor,
                }
          );
        }
      } catch (error) {
        console.error(error);
        // Status only. The raw upstream message is logged above and reported
        // by /api/health; it must never reach the customer-facing panel, which
        // used to render it verbatim.
        setSsCatalogStatus("error");
      }
    }

    loadSsCatalog();
    // apparelIsRequestFlow derives from the module-level product table, so
    // it can never change at runtime; the status guard above is what makes
    // the other two safe to depend on without re-firing the fetch.
  }, [apparelIsRequestFlow, isApparelSelected, ssCatalogStatus]);

  /**
   * The size grid's rows come from the selected COLOR's size run, but the
   * typed counts live in their own state — so a colour change must prune
   * counts for sizes the new colour does not offer, or they keep totalling
   * invisibly (M-12, L-12 "24 shirts" on a colour S&S stocks only in
   * XS/3XL/4XL, with no row left on screen to see or zero them). Sizes
   * that carry over survive, so comparing colours keeps the breakdown.
   * The why and the found-by live with pruneSizeQuantities.
   */
  function pruneSizeQuantitiesToColor(color: SsCatalogColor | undefined) {
    if (!color) return;
    const available = color.sizes.map((size) => size.sizeName);

    setSizeQuantities((current) => {
      const { quantities, breakdown } = pruneSizeQuantities(current, available);

      setApparelQuoteState((quote) =>
        quote.sizeBreakdown === breakdown
          ? quote
          : { ...quote, sizeBreakdown: breakdown }
      );

      return quantities;
    });
  }

  /**
   * A deal's blank that the regular catalogue does not carry (the 24-tee
   * deals' Gildan 5000) is fetched on its own once the catalogue has loaded,
   * and only while that deal is open.
   */
  const dealStyleFetched = useRef<string | null>(null);
  useEffect(() => {
    if (!teeDealStyle || ssCatalogStatus !== "loaded") return;
    if (ssProducts.some((p) => p.catalogStyle === teeDealStyle)) return;
    if (dealStyleFetched.current === teeDealStyle) return;
    dealStyleFetched.current = teeDealStyle;
    fetch(`/api/ss-catalog?style=${encodeURIComponent(teeDealStyle)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: SsCatalogResponse | null) => {
        const added = data?.products ?? [];
        if (added.length === 0) {
          dealStyleFetched.current = null;
          return;
        }
        setSsProducts((current) => [
          ...current.filter((p) => !added.some((a) => a.id === p.id)),
          ...added,
        ]);
      })
      .catch(() => {
        dealStyleFetched.current = null;
      });
  }, [teeDealStyle, ssCatalogStatus, ssProducts]);

  function handleSsProductSelect(product: SsCatalogProduct) {
    const firstColor =
      product.colors.find((color) => color.isAvailable) || product.colors[0];
    const firstSize =
      firstColor?.sizes.find((size) => size.isAvailable) || firstColor?.sizes[0];

    setSelectedSsProductId(product.id);
    if (product.customerCategory) setSelectedApparelCategory(product.customerCategory);
    setSelectedSsColorName(firstColor?.colorName || "");
    setShirtColorNote(null);
    setSelectedSsSizeName(firstSize?.sizeName || "");
    pruneSizeQuantitiesToColor(firstColor);

    setApparelQuoteState((current) => ({
      ...current,
      garmentType: product.customerLabel || product.displayName,
      garmentColor: firstColor?.colorName || current.garmentColor,
      // A hoodie cannot take an oversize front or a collar-back print.
      printLocations: keepOfferedPlacements(
        current.printLocations,
        garmentFamily({ catalogStyle: product.catalogStyle })
      ),
    }));
  }

  function handleApparelCategorySelect(category: string) {
    setSelectedApparelCategory(category);

    // Back to the kind the order is already on: leave its garment alone.
    if (selectedSsProduct?.customerCategory === category) return;

    const firstProduct = visibleSsProducts.find(
      (product) => product.customerCategory === category
    );

    if (firstProduct) {
      handleSsProductSelect(firstProduct);
    }
  }

  /** The quote-first path, with a garment already named when there is one. */
  function openGarmentRequest(from?: QuoteFirstCard | "selected") {
    const picked: RequestedGarment | null =
      from === "selected"
        ? selectedSsProduct
          ? {
              brand: selectedSsProduct.brandName,
              style: selectedSsProduct.styleName,
              name: selectedSsProduct.customerLabel || selectedSsProduct.displayName,
            }
          : null
        : from
        ? { brand: from.brand, style: from.styleName, name: from.label }
        : null;

    setShowFieldErrors(false);
    setApparelQuoteState((current) => ({
      ...current,
      quoteFirst: true,
      specialOrder: true,
      // The count they had already worked out, sizes included.
      quantity: apparelQuote.quantity || current.quantity,
      requestedGarments:
        picked &&
        !current.requestedGarments.some(
          (item) => item.brand === picked.brand && item.style === picked.style
        )
          ? [...current.requestedGarments, picked].slice(-MAX_REQUESTED_GARMENTS)
          : current.requestedGarments,
    }));
    setStepScrollToken((token) => token + 1);
  }

  /** Back to the garments with online prices, on `product` when one is named. */
  function closeGarmentRequest(product?: SsCatalogProduct) {
    setShowFieldErrors(false);
    setApparelQuoteState((current) => ({
      ...current,
      quoteFirst: false,
      specialOrder: false,
    }));
    if (product) handleSsProductSelect(product);
    setStepScrollToken((token) => token + 1);
  }

  /** A size with pieces in it: counted once per visit (lib/usage-beacon.ts). */
  function recordSizeEntered(sizeName: string) {
    recordUsagePick("apparel", { field: "size", value: sizeName });
    recordUsageStep("apparel", "garment_chosen");
    recordUsageStep("apparel", "sizes_entered");
  }

  function updateSizeQuantity(sizeName: string, change: number) {
    if (change > 0) recordSizeEntered(sizeName);
    setSizeQuantities((current) => {
      const nextQuantity = Math.max(0, (current[sizeName] || 0) + change);
      const next = {
        ...current,
        [sizeName]: nextQuantity,
      };

      if (nextQuantity === 0) {
        delete next[sizeName];
      }

      const nextBreakdown = Object.entries(next)
        .filter(([, quantity]) => quantity > 0)
        .map(([size, quantity]) => `${size}-${quantity}`)
        .join(", ");

      setApparelQuoteState((quote) => ({
        ...quote,
        sizeBreakdown: nextBreakdown,
      }));

      return next;
    });
  }

  function setSizeQuantity(sizeName: string, value: number) {
    if (Number.isFinite(value) && value >= 1) recordSizeEntered(sizeName);
    setSizeQuantities((current) => {
      const nextQuantity = Number.isFinite(value)
        ? Math.max(0, Math.floor(value))
        : 0;
      const next = {
        ...current,
        [sizeName]: nextQuantity,
      };

      if (nextQuantity === 0) {
        delete next[sizeName];
      }

      const nextBreakdown = Object.entries(next)
        .filter(([, quantity]) => quantity > 0)
        .map(([size, quantity]) => `${size}-${quantity}`)
        .join(", ");

      setApparelQuoteState((quote) => ({
        ...quote,
        sizeBreakdown: nextBreakdown,
      }));

      return next;
    });
  }

  function resetSizeBreakdown() {
    setSizeQuantities({});
    setApparelQuoteState((current) => ({
      ...current,
      sizeBreakdown: "",
    }));
  }

  function handleSsColorSelect(color: SsCatalogColor) {
    const firstSize =
      color.sizes.find((size) => size.isAvailable) || color.sizes[0];

    const estimatedInkCount = getEstimatedInkColorCount(
      artworkAnalysis,
      color.colorName
    );

    setSelectedSsColorName(color.colorName);
    setShirtColorNote(null);
    setSelectedSsSizeName(firstSize?.sizeName || "");
    pruneSizeQuantitiesToColor(color);

    // A colour the CUSTOMER chose — the one the product's default colour is
    // not. This is what the learned colour order counts as a click.
    if (selectedSsProduct?.catalogStyle) {
      recordUsagePick("apparel", {
        field: "color",
        style: selectedSsProduct.catalogStyle,
        color: color.colorName,
      });
    }
    recordUsageStep("apparel", "garment_chosen");

    setApparelQuoteState((current) => ({
      ...current,
      garmentColor: color.colorName,
      inkColors: formatInkColorOption(estimatedInkCount),
    }));
  }

  function handleSsSizeSelect(size: SsCatalogSize) {
    setSelectedSsSizeName(size.sizeName);
  }

  function getDecalFinishFromMaterial(material: string) {
    if (material.toLowerCase().includes("matte")) {
      return "Matte";
    }

    return "Gloss";
  }

  /**
   * Normalise one design and return it plus its material cost.
   *
   * Sanitising happens here rather than only in the input's blur handler.
   * Not a constraint on size — any dimension is allowed. It exists because
   * whatever is in state goes straight to the price, the payload and the
   * shop's cut spec, so normalising at the single point where price is
   * computed keeps the number shown, the number charged and the size cut
   * identical, and keeps float noise like 1.7500000000000002 out of the order.
   */
  function priceStickerItem(
    item: (typeof order.items)[number],
    discount: typeof order.discount = null
  ) {
    const finish = getDecalFinishFromMaterial(item.material);

    const widthInches = sanitizeSizeInches(item.widthInches);
    const heightInches = sanitizeSizeInches(item.heightInches);

    // Quantity is NOT clamped into state — only into the price.
    //
    // snapQuantity is Math.max(1, ...), and running it on state meant an empty
    // quantity box silently became 1. The validation rule for quantity could
    // therefore never fire, so a customer who cleared the field saw no
    // complaint and a quiet "1 x 3\" stickers: $25.29" estimate. Keeping the
    // real value in state is what lets the field mark itself as missing and
    // block submit; the price still uses the snapped figure, so no quote's
    // number changes.
    const quantityForPricing = snapQuantity(item.quantity);

    // Keep the label in step with the dimensions. Everything that shows a size
    // to the customer or to the shop — the review card, the proof card, the
    // quote email, the Printavo line — reads `size`, and nothing had updated
    // it since the size buttons were replaced by typed dimensions.
    const size =
      widthInches > 0 && heightInches > 0
        ? formatSizeLabel(widthInches, heightInches)
        : item.size;

    return {
      item: { ...item, finish, widthInches, heightInches, size },
      // Material only. Setup is charged once per CART, not per design — see
      // getCartSetupFee — so it cannot be folded in here.
      materialPrice: getStickerMaterialPrice(
        quantityForPricing,
        item.material,
        item.size,
        { widthInches, heightInches },
        item.shape,
        discount
      ),
      // The same line at list, so the discount row can say what came off.
      listPrice: getStickerMaterialPrice(
        quantityForPricing,
        item.material,
        item.size,
        { widthInches, heightInches },
        item.shape
      ),
    };
  }

  function recalculateOrder(nextOrder: typeof order) {
    const discount = nextOrder.discount ?? null;
    const pricedAtList = nextOrder.items.map((item) => priceStickerItem(item, discount));

    /**
     * The Black Friday sticker deal (lib/sticker-deal.ts), when the customer
     * chose it AND the cart fits it: $25 for the stickers, setup included,
     * no minimum, no code. When it does not fit, the cart prices at list as
     * usual and the deal strip says why; the server makes the same call.
     */
    const onDeal =
      nextOrder.deal === STICKER_DEAL.id &&
      !stickerDealProblem(pricedAtList.map((entry) => entry.item));
    const priced = onDeal
      ? pricedAtList.map((entry) => ({
          ...entry,
          materialPrice: STICKER_DEAL.price,
          listPrice: STICKER_DEAL.price,
        }))
      : pricedAtList;

    // The same call the SERVER makes in repriceStickers. Adding these up was
    // written out in both places; the browser showing one total while the
    // server bills another is the failure that costs money, so there is now
    // one composition — see quoteStickerCart in lib/pricing.ts.
    const pricing = quoteStickerCart({
      materialPrices: priced.map((entry) => entry.materialPrice),
      deliveryMethod: nextOrder.production.deliveryMethod,
      items: priced.map((entry) => ({
        quantity: entry.item.quantity,
        widthInches: entry.item.widthInches,
        heightInches: entry.item.heightInches,
      })),
      destZip: nextOrder.production.shipZip,
      listPrices: priced.map((entry) => entry.listPrice),
      discount: onDeal ? null : discount,
      deal: onDeal,
    });

    return {
      ...nextOrder,
      items: priced.map((entry) => entry.item),
      pricing: { ...nextOrder.pricing, ...pricing },
    };
  }

  /**
   * The review step's discount box. Asks the server whether the code is
   * good and applies what it is told; the server looks it up again on
   * submit (lib/sticker-repricing.ts), so this can show a price but never
   * set one.
   */
  async function applyDiscountCode(code: string): Promise<string | null> {
    if (order.deal === STICKER_DEAL.id) {
      return "Codes don't apply to the sticker deal. Switch to a regular quote to use one.";
    }
    try {
      const response = await fetch("/api/discount-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json()) as { valid?: boolean; discount?: typeof order.discount };
      if (!data.valid || !data.discount) return "That code isn't valid.";
      setOrder((prev) => recalculateOrder({ ...prev, discount: data.discount ?? null }));
      return null;
    } catch {
      return "Couldn't check that code just now — try again.";
    }
  }

  function removeDiscountCode() {
    setOrder((prev) => recalculateOrder({ ...prev, discount: null }));
  }

  /**
   * Add a design to the cart.
   *
   * Priced immediately through recalculateOrder, so the estimate stub moves
   * the moment the design appears — a customer adding a second design should
   * see the $12.50 land, not discover it at review.
   */
  /**
   * "Order these again" — a reorder link (lib/reorder.ts), applied once.
   *
   * PREFILLS, NEVER SUBMITS. Stickers auto-bill, so a URL that could place
   * an order would be a URL that could take money; this one rebuilds the
   * cart on step 1 and stops, exactly like a customer typing it in. The
   * link carries no price either — recalculateOrder prices it from the
   * engine, so a link mailed in March quotes March's prices in March and
   * September's in September.
   */
  const reorderApplied = useRef(false);
  /** Banner state: the cart was built from a link, so say so on screen. */
  const [reorderPrefilled, setReorderPrefilled] = useState(false);

  useEffect(() => {
    // Applied once. Re-applying would be harmless — the same link rebuilds
    // the same cart — but it would also stomp edits the customer had
    // already made to the prefilled quote.
    if (reorderApplied.current) return;
    reorderApplied.current = true;

    const spec = decodeReorder(window.location.search, {
      materials: stickerCatalog.materials,
      shapes: stickerCatalog.shapes,
    });
    if (!spec) return;

    /**
     * setState in an effect, deliberately, and scoped to this one case.
     *
     * The rule guards against cascading renders — state that sets state on
     * every pass. This runs ONCE on mount, behind the ref above, reading a
     * value the server cannot see (the browser's query string) into state
     * the whole builder derives from. Deriving it during render instead
     * would need window at render time, which is the hydration mismatch
     * this avoids.
     */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedProductId("stickers");
    setOrder((current) =>
      recalculateOrder({
        ...current,
        items: spec.designs.map((design) => {
          const item = createStickerItem();
          return {
            ...item,
            quantity: design.quantity,
            widthInches: design.widthInches,
            heightInches: design.heightInches,
            size: CUSTOM_STICKER_SIZE,
            material: design.material || item.material,
            shape: design.shape || item.shape,
          };
        }),
        production: {
          ...current.production,
          deliveryMethod:
            (spec.deliveryMethod as typeof current.production.deliveryMethod) ||
            current.production.deliveryMethod,
        },
      })
    );
    setReorderPrefilled(true);
  }, []);

  /**
   * `?start=` from the deals page (lib/deals.ts) and the product shortcuts:
   * open the builder already on the deal, or on that product's details step.
   * Read once on mount, like the reorder link above. Anything unknown leaves
   * the page as it opens normally.
   */
  const startApplied = useRef(false);
  useEffect(() => {
    if (startApplied.current) return;
    startApplied.current = true;
    const start = new URLSearchParams(window.location.search).get("start");
    if (start === "hoodie-special" && hoodieSpecialOpen) {
      startHoodieSpecialFromAd();
    } else if (start === "stickers-deal") {
      startStickerDeal();
    } else if (teeDealFor(start)) {
      startTeeDeal(teeDealFor(start) as TeeDeal);
    } else {
      // Every product shortcut: `?start=apparel`, `?start=signs`,
      // `?start=banners`, `?start=paper` and the rest (lib/products.tsx).
      const product = productForStart(start);
      if (!product) return;
      selectProduct(product);
      goToStep("details", flowForProduct(product.id));
    }
    // Mount only: these handlers are stable in effect for the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A deal pressed on the first step, the same way in as the deals page. */
  function startDeal(start: DealStart) {
    const tees = teeDealFor(start);
    sendAnalyticsEvent({
      name: "offer_taken",
      flow: start === "stickers-deal" ? "stickers" : "apparel",
      offer: `strip_${start.replace(/-/g, "_")}`,
    });
    if (start === "stickers-deal") startStickerDeal();
    else if (tees) startTeeDeal(tees);
    else if (hoodieSpecialOpen) startHoodieSpecialFromAd();
  }

  /**
   * Carry out one row of components/OrderOffers.tsx. Each branch is an edit
   * the customer could have made in the builder above it, made for them; what
   * it costs was worked out by the same engines in lib/order-offers.ts.
   */
  function takeOffer({ id, change }: OfferRow) {
    sendAnalyticsEvent({ name: "offer_taken", flow: analyticsFlow, offer: id });

    // A deal swaps the whole builder above the button, so start them at its
    // top instead of wherever the shorter or longer page happens to land.
    if (["sticker-deal", "hoodie-special", "tee-deal"].includes(change.type)) {
      setStepScrollToken((token) => token + 1);
    }

    switch (change.type) {
      case "sticker-quantity":
        return updateItem({ quantity: change.quantity });
      case "sticker-material":
        return updateItem({
          material: change.material,
          finish: getDecalFinishFromMaterial(change.material),
        });
      case "sticker-deal":
        // Their own design, moved onto the deal. startStickerDeal() begins a
        // fresh one, which here would throw away the size and the artwork.
        return setOrder((prev) =>
          recalculateOrder({
            ...prev,
            deal: STICKER_DEAL.id,
            discount: null,
            items: prev.items.slice(0, 1).map((item) => ({
              ...item,
              quantity: STICKER_DEAL.quantity,
              material: STICKER_DEAL.material,
            })),
          })
        );
      case "pickup":
        return updateProduction({ deliveryMethod: "Pickup" });
      case "sign-quantity":
        return updateSignsDesign({ quantity: change.quantity });
      case "sign-update":
        return updateSignsDesign(change.updates);
      case "need-by":
        return updateProduction({ needBy: change.needBy });
      case "apparel-quantity":
        return updateApparelQuote({ quantity: change.quantity });
      case "apparel-print":
        return updateApparelQuote(change.updates);
      case "apparel-garment": {
        const product = ssProducts.find((entry) => entry.id === change.productId);
        const color = product?.colors.find(
          (entry) => entry.colorName === change.colorName
        );
        if (!product || !color) return;
        handleSsProductSelect(product);
        setSelectedSsColorName(color.colorName);
        // handleSsProductSelect pruned the sizes to the product's FIRST
        // colour; theirs were checked against this one (lib/order-offers.ts).
        setSizeQuantities(sizeQuantities);
        setApparelQuoteState((current) => ({
          ...current,
          garmentColor: color.colorName,
          sizeBreakdown: sizeBreakdownFromButtons,
        }));
        return;
      }
      case "hoodie-special": {
        // The special opens on a full front with an empty size grid. This
        // order already has its placements, inks and sizes, so they come too.
        const { printLocations, inkColors, inkColorsByLocation } = apparelQuote;
        startHoodieSpecial();
        setSizeQuantities(sizeQuantities);
        setApparelQuoteState((current) => ({
          ...current,
          printLocations,
          inkColorsByLocation: Object.fromEntries(
            printLocations.map((location) => [
              location,
              clampHoodieSpecialInk(inkColorsByLocation[location] || inkColors),
            ])
          ),
          sizeBreakdown: sizeBreakdownFromButtons,
        }));
        return;
      }
      case "tee-deal":
        return startTeeDeal(change.deal, {
          colorName: apparelQuote.garmentColor,
          printLocation: change.printLocation,
          inkColors: change.inkColors,
        });
    }
  }

  /** The deals page's "50 stickers for $25": one design, 50 at 3" x 3". */
  function startStickerDeal() {
    const stickers = productCategories.find((product) => product.id === "stickers");
    if (stickers) selectProduct(stickers);
    setOrder((prev) =>
      recalculateOrder({
        ...prev,
        deal: STICKER_DEAL.id,
        discount: null,
        items: [
          createStickerItem({
            quantity: STICKER_DEAL.quantity,
            widthInches: STICKER_DEAL.maxInches,
            heightInches: STICKER_DEAL.maxInches,
            shape: "Die Cut",
            material: STICKER_DEAL.material,
            ...(stickers ? { type: stickers.title } : {}),
          }),
        ],
      })
    );
    goToStep("details", "stickers");
  }

  function leaveStickerDeal() {
    setOrder((prev) => recalculateOrder({ ...prev, deal: null }));
  }

  /** The shirt color to carry onto a tee deal's blank. Null starts on White. */
  const teeDealKeepColor = useRef<string | null>(null);

  /**
   * The deals page's tee deals: the regular builder, 24 tees, one front.
   * `keep` is the order it was pressed from: its color, placement and inks
   * stay as they were. Without it (the strip, the deals page) it starts fresh.
   */
  function startTeeDeal(
    deal: TeeDeal,
    keep?: { colorName: string; printLocation: string; inkColors: string }
  ) {
    const apparel = productCategories.find((product) => product.id === "apparel");
    if (!apparel || apparel.status !== "active") return;
    selectProduct(apparel);
    setSizeQuantities({});
    setExtraGarmentLines([]);
    setShirtColorNote(null);
    teeDealKeepColor.current = keep?.colorName || null;
    const ink = keep?.inkColors ?? (deal.maxInks === 1 ? "1 color" : "2 colors");
    setApparelQuoteState((current) => ({
      ...current,
      promo: deal.id,
      printMethod: "screen",
      quantity: 0,
      printLocations: [keep?.printLocation ?? "Front"],
      inkColors: ink,
      // Held on the placement: a pick of shirt color resets `inkColors`.
      inkColorsByLocation: keep ? { [keep.printLocation]: ink } : {},
      sizeBreakdown: "",
      specialOrder: false,
    }));
    goToStep("details", "apparel");
  }

  /**
   * On a tee deal the blank is the Basic Tee, and the 1-color deal a light
   * one. The catalogue loads after the deal starts and picks its own first
   * garment, so this puts the deal's back once it has.
   */
  const teeDealColorSet = useRef<string | null>(null);
  useEffect(() => {
    if (!teeDeal) {
      teeDealColorSet.current = null;
      return;
    }
    if (ssProducts.length === 0) return;
    const basic = ssProducts.find((p) => p.catalogStyle === teeDeal.style);
    if (!basic) return;
    if (selectedSsProductId !== basic.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one snap to the deal's blank after the catalogue loads
      handleSsProductSelect(basic);
      return;
    }
    const firstLook = teeDealColorSet.current !== teeDeal.id;
    teeDealColorSet.current = teeDeal.id;
    // Taken from an order: the color they had already picked, and a word
    // when this tee does not have it (lib/garment-color-match.ts).
    const wanted = teeDealKeepColor.current;
    teeDealKeepColor.current = null;
    if (firstLook && wanted) {
      if (keepShirtColor(basic, wanted)) return;
    }
    // Otherwise start on White once per deal: a light tee fits either deal's
    // art. After that only the 1-color deal keeps the tee light.
    if ((firstLook || teeDeal.maxScreens < 2) && !isLightGarment(apparelQuote.garmentColor)) {
      const white = basic.colors.find((c) => c.colorName === "White" && c.isAvailable);
      if (!white) return;
      setSelectedSsColorName(white.colorName);
      setApparelQuoteState((current) => ({ ...current, garmentColor: white.colorName }));
    }
    // handleSsProductSelect is a plain function of this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teeDeal?.id, ssProducts, selectedSsProductId]);

  /** The customer's color on `product`, after handleSsProductSelect. */
  function keepShirtColor(product: SsCatalogProduct, wanted: string): boolean {
    const match = matchGarmentColor(wanted, product.colors);
    if (!match) return false;
    setSelectedSsColorName(match.color.colorName);
    setApparelQuoteState((current) => ({
      ...current,
      garmentColor: match.color.colorName,
    }));
    setShirtColorNote(
      garmentColorNote(wanted, match, product.customerLabel || product.displayName)
    );
    return true;
  }

  function leaveTeeDeal() {
    setShirtColorNote(null);
    setApparelQuoteState((current) => ({ ...current, promo: "" }));
    // A deal-only blank (the 24-tee deals' Gildan 5000) is not in the
    // regular builder, so leaving the deal hands the customer the Basic Tee
    // rather than a garment the builder no longer lists.
    const current = ssProducts.find((p) => p.id === selectedSsProductId);
    if (current && !apparelCatalogStyles.includes(current.catalogStyle)) {
      const regular =
        ssProducts.find((p) => p.catalogStyle === apparelCatalogStyles[0]) ??
        ssProducts.find((p) => apparelCatalogStyles.includes(p.catalogStyle));
      if (regular) {
        const wanted = apparelQuote.garmentColor;
        handleSsProductSelect(regular);
        // That lands on the garment's first color. Theirs, wherever it has it.
        if (wanted) keepShirtColor(regular, wanted);
      }
    }
  }

  function addDesign() {
    setOrder(
      recalculateOrder({
        ...order,
        items: [...order.items, createStickerItem()],
      })
    );
  }

  function removeDesign(itemId: string) {
    // Never remove the last one. An empty cart has no price, no proof and no
    // way back, and the customer would be looking at a form with nothing in it.
    if (order.items.length <= 1) return;

    // Revoke this design's preview. Removing the item drops the only reference
    // to the object URL, so without this the blob is pinned for the life of
    // the page. (CART-PLAN bug 2.)
    const preview = itemPreviews[itemId];
    if (preview) {
      URL.revokeObjectURL(preview);
    }

    // Same for the knockout, which pins a second blob for this design.
    const knockout = itemKnockouts[itemId];
    if (knockout) {
      URL.revokeObjectURL(knockout.previewUrl);
    }

    setItemPreviews(({ [itemId]: _removed, ...rest }) => rest);
    setItemAnalyses(({ [itemId]: _dropped, ...rest }) => rest);
    setItemKnockouts(({ [itemId]: _knockout, ...rest }) => rest);
    setItemKnockoutErrors(({ [itemId]: _error, ...rest }) => rest);
    setKnockoutWanted(({ [itemId]: _wanted, ...rest }) => rest);

    setOrder(
      recalculateOrder({
        ...order,
        items: order.items.filter((item) => item.id !== itemId),
      })
    );
  }

  /** Edit one design. Defaults to the first, which is the only one today. */
  function updateItem(
    updates: Partial<(typeof order.items)[number]>,
    itemId?: string
  ) {
    const targetId = itemId ?? order.items[0]?.id;

    setOrder(
      recalculateOrder({
        ...order,
        items: order.items.map((item) =>
          item.id === targetId ? { ...item, ...updates } : item
        ),
      })
    );
  }

  function updateCustomer(updates: Partial<typeof order.customer>) {
    setOrder({
      ...order,
      customer: {
        ...order.customer,
        ...updates,
      },
    });
  }

  /**
   * Add-ons are quote requests, not purchases. Deliberately NOT routed
   * through recalculateOrder() — they must never move `pricing.total`, which
   * both the email and the Printavo note divide by the primary product's
   * quantity to get a per-unit price.
   */
  function toggleAddOn(offer: AddOnOffer, checked: boolean) {
    setOrder((prev) => ({
      ...prev,
      addOns: checked
        ? [...prev.addOns.filter((a) => a.id !== offer.id), toAddOn(offer)]
        : prev.addOns.filter((a) => a.id !== offer.id),
    }));
  }

  function updateProduction(updates: Partial<typeof order.production>) {
    // Recalculate: changing the delivery method changes the shipping total.
    setOrder(
      recalculateOrder({
        ...order,
        production: {
          ...order.production,
          ...updates,
        },
      })
    );
  }

  function updateApparelQuote(updates: Partial<typeof apparelQuote>) {
    // Functional form, and onto the RAW state. Spreading the rendered
    // `apparelQuote` would write the derived quantity back into state, giving
    // the value two homes again; and spreading a closed-over value loses the
    // first of two updates that batch in one tick.
    setApparelQuoteState((current) => ({
      ...current,
      ...updates,
    }));
  }

  function getEstimatedInkColorCount(
    analysis: ArtworkAnalysis | null,
    garmentColor: string
  ) {
    if (!analysis?.estimatedColorCount) {
      return null;
    }

    // The artwork's colours only. The white underbase a dark garment needs
    // is added by the ENGINE from `hasUnderbase` (one more colour, one more
    // screen — the matrix model, 6 Sep). Adding it here too, as the
    // pre-matrix engine wanted, would charge the same underbase twice.
    void garmentColor;

    return analysis.estimatedColorCount;
  }

  function formatInkColorOption(colorCount: number | null) {
    if (!colorCount) {
      return apparelQuote.inkColors;
    }

    if (colorCount <= 1) {
      return "1 color";
    }

    if (colorCount === 2) {
      return "2 colors";
    }

    if (colorCount === 3) {
      return "3 colors";
    }

    if (colorCount === 4) {
      return "4 colors";
    }

    return "5+ colors / Full color / Not sure";
  }

  /**
   * The 50 Hoodie Special's controls (lib/hoodie-special.ts).
   *
   * Starting it resets the size grid: the regular grid's rows come from the
   * catalogue colour, the special's are its own XS-5XL,
   * and counts carried across would total invisibly. Leaving resets it for
   * the same reason the other way. Everything else the customer chose is
   * kept, so stepping in and out costs them nothing but their sizes.
   */
  function startHoodieSpecial() {
    setShirtColorNote(null);
    setSizeQuantities({});
    setApparelQuoteState((current) => {
      // The busiest ink the customer had picked anywhere, clamped to the
      // special's two — a 3-colour front becomes 2, never silently 1.
      const busiest = Math.max(
        ...[
          current.inkColors,
          ...current.printLocations.map(
            (location) => current.inkColorsByLocation[location] || ""
          ),
        ].map((value) => Number(/^(\d+)/.exec(value)?.[1] ?? 1))
      );
      const ink = busiest <= 1 ? "1 color" : "2 colors";
      const colorName = HOODIE_SPECIAL.colors.some(
        (color) => color.name === current.garmentColor
      )
        ? current.garmentColor
        : HOODIE_SPECIAL.colors[0].name;

      return {
        ...current,
        promo: HOODIE_SPECIAL.id,
        // Every flat-rate offer is a screen print price.
        printMethod: "screen",
        garmentType: HOODIE_SPECIAL.garmentLabel,
        garmentColor: colorName,
        printLocations: ["Front"],
        inkColors: ink,
        inkColorsByLocation: { Front: ink },
        sizeBreakdown: "",
        // The special is a priced offer; the "not on the menu" escape is
        // the regular flow's, and its notes would otherwise mark the quote
        // as a hand quote.
        specialOrder: false,
        promoArtConfirmed: false,
      };
    });
  }

  function leaveHoodieSpecial() {
    setSizeQuantities({});
    setApparelQuoteState((current) => ({
      ...current,
      promo: "",
      // Back to the catalogue's own garment: the regular builder names
      // whatever product is selected there.
      garmentType:
        selectedSsProduct?.customerLabel ||
        selectedSsProduct?.displayName ||
        current.garmentType,
      garmentColor: selectedSsColor?.colorName || current.garmentColor,
      printLocations: keepOfferedPlacements(
        current.printLocations,
        garmentFamily({ catalogStyle: selectedSsProduct?.catalogStyle })
      ),
      sizeBreakdown: "",
    }));
  }

  /**
   * From the special to the regular price, when the regular price is the
   * lower one (lib/hoodie-special.ts regularIsLowerFrom). Unlike leaving,
   * this keeps the order: the same hoodie, color, sizes and print, because
   * the customer was just told that this very order is cheaper there.
   *
   * The hoodie is served by our own catalogue route without S&S, so when the
   * S&S list is down it is fetched alone. Without it the builder would price
   * the printing and leave the hoodie out.
   */
  async function takeRegularHoodiePrice() {
    let hoodie = ssProducts.find(
      (product) => product.catalogStyle === HOODIE_SPECIAL.catalogStyle
    );

    if (!hoodie) {
      try {
        const response = await fetch(
          `/api/ss-catalog?style=${encodeURIComponent(HOODIE_SPECIAL.catalogStyle)}`
        );
        const data = response.ok
          ? ((await response.json()) as SsCatalogResponse)
          : null;
        hoodie = data?.products?.find(
          (product) => product.catalogStyle === HOODIE_SPECIAL.catalogStyle
        );
      } catch (error) {
        console.error(error);
      }

      // Nothing to price it with: the plain way out, as it always was.
      if (!hoodie) {
        leaveHoodieSpecial();
        return;
      }

      const added = hoodie;
      setSsProducts((current) => [
        ...current.filter((product) => product.id !== added.id),
        added,
      ]);
    }

    const chosen = hoodie;
    setSelectedApparelCategory(chosen.customerCategory);
    setSelectedSsProductId(chosen.id);
    setSelectedSsColorName(apparelQuoteState.garmentColor);
    setSelectedSsSizeName(
      chosen.colors[0]?.sizes.find(
        (size) => (sizeQuantities[size.sizeName] || 0) > 0
      )?.sizeName || ""
    );
    setApparelQuoteState((current) => ({
      ...current,
      promo: "",
      garmentType: chosen.customerLabel || chosen.displayName,
      printLocations: keepOfferedPlacements(
        current.printLocations,
        garmentFamily({ catalogStyle: chosen.catalogStyle })
      ),
    }));
  }

  function selectHoodieSpecialSides(sides: HoodieSpecialSides) {
    setApparelQuoteState((current) => {
      const front =
        current.printLocations.find((location) =>
          HOODIE_SPECIAL.frontPlacements.includes(location)
        ) || HOODIE_SPECIAL.frontPlacements[0];
      const back =
        current.printLocations.find((location) =>
          HOODIE_SPECIAL.backPlacements.includes(location)
        ) || HOODIE_SPECIAL.backPlacements[0];
      const printLocations = sides === "frontAndBack" ? [front, back] : [front];

      return {
        ...current,
        printLocations,
        inkColorsByLocation: Object.fromEntries(
          printLocations.map((location) => [
            location,
            clampHoodieSpecialInk(
              current.inkColorsByLocation[location] || current.inkColors
            ),
          ])
        ),
      };
    });
  }

  function selectHoodieSpecialPlacement(side: "front" | "back", id: string) {
    recordUsagePick("apparel", { field: "placement", value: id });
    setApparelQuoteState((current) => {
      const onSide =
        side === "front"
          ? HOODIE_SPECIAL.frontPlacements
          : HOODIE_SPECIAL.backPlacements;
      const previous = current.printLocations.find((location) =>
        onSide.includes(location)
      );
      const ink = clampHoodieSpecialInk(
        (previous && current.inkColorsByLocation[previous]) || current.inkColors
      );
      const printLocations = current.printLocations.map((location) =>
        location === previous ? id : location
      );
      const inkColorsByLocation = { ...current.inkColorsByLocation };
      if (previous) delete inkColorsByLocation[previous];
      inkColorsByLocation[id] = ink;

      return { ...current, printLocations, inkColorsByLocation };
    });
  }

  function togglePrintLocation(location: string) {
    if (!apparelQuote.printLocations.includes(location)) {
      recordUsagePick("apparel", { field: "placement", value: location });
      recordUsageStep("apparel", "garment_chosen");
    }
    // Placements that overlap on the garment replace each other (a left
    // chest sits inside a full front) — lib/print-placements.ts.
    updateApparelQuote({
      printLocations: togglePlacement(apparelQuote.printLocations, location),
    });
  }

  /**
   * Accept a dropped file anywhere on the page.
   *
   * Without this, a drop that lands even slightly outside the dashed upload
   * box hits the browser default — Chrome OPENS the file and navigates away
   * from the app. To the customer that is indistinguishable from "drag and
   * drop is broken", and the upload box sits well down the form, so missing
   * it is easy.
   *
   * Listeners are on window and capture-phase so they win regardless of what
   * is under the cursor. A drop carrying no files (dragging selected text, or
   * an image from another tab) is swallowed rather than allowed to navigate.
   */
  useEffect(() => {
    let cancelled = false;

    fetch("/api/artwork-upload")
      .then((res) => (res.ok ? res.json() : { configured: false }))
      .then((data) => {
        if (!cancelled) setDirectUploadEnabled(Boolean(data?.configured));
      })
      .catch(() => {
        // Leave it false. The smaller limit is always safe to advertise.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const allowDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.types?.includes("Files")) return;
      event.preventDefault();
    };

    /**
     * Swallow drops that land OUTSIDE an upload box, and nothing more.
     *
     * Without this the browser navigates away to the dropped file and the
     * order in progress is gone. That is the whole job — this listener must
     * never upload anything, because it cannot know which design was aimed at.
     *
     * It used to call handleArtworkUpload(file) with no design id, on the
     * WINDOW in the capture phase, so it ran before the box that was actually
     * dropped on. Two things went wrong at once, and both were invisible:
     *
     *   No design id means design 1. Dropping artwork on design 2 assigned it
     *   to design 2 via the box AND to design 1 via this listener — silently
     *   replacing whatever design 1 already had. Verified in a browser: one
     *   drop on the second box, both boxes reporting the same file.
     *
     *   The handler was captured once, at mount, with an empty dependency
     *   list and a lint suppression claiming it was stable. It is not: it
     *   closes over `order` and the flow flags, so after "Start a new quote"
     *   it targeted a design id that no longer existed, and after switching
     *   to signs it still believed it was uploading a sticker.
     *
     * Each UploadBox owns its own onDrop and knows its own design. That is
     * the only place a dropped file can be routed correctly.
     */
    const swallowStrayDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.types?.includes("Files")) return;
      // Not inside a drop zone — the boxes call preventDefault themselves and
      // stop this from ever seeing their drops.
      event.preventDefault();
    };

    window.addEventListener("dragover", allowDrop);
    window.addEventListener("drop", swallowStrayDrop);

    return () => {
      window.removeEventListener("dragover", allowDrop);
      window.removeEventListener("drop", swallowStrayDrop);
    };
  }, []);

  function handleBackArtworkUpload(file: File) {
    recordUsageStep(analyticsFlow, "art_uploaded");

    if (backArtwork) {
      URL.revokeObjectURL(backArtwork.previewUrl);
    }

    setBackArtwork({ file, previewUrl: URL.createObjectURL(file) });
  }

  function removeBackArtwork() {
    if (backArtwork) {
      URL.revokeObjectURL(backArtwork.previewUrl);
    }
    setBackArtwork(null);
  }

  async function handleArtworkUpload(file: File, itemId?: string) {
    recordUsageStep(analyticsFlow, "art_uploaded");
    const isStickers = !isSignsSelected && !isApparelSelected && !isPaperSelected;
    /** Which design this file belongs to. Signs are a cart too now. */
    const targetId =
      itemId ??
      (isSignsSelected ? signsQuote.designs[0]?.id : order.items[0]?.id);

    // Revoke the URL we are replacing. createObjectURL pins the blob in memory
    // until revoked, and re-uploading repeatedly used to leak every previous
    // file for the life of the page. (CART-PLAN bug 2; removal and reset
    // revoke at their own call sites.)
    const replacing = isStickers
      ? itemPreviews[targetId]
      : isSignsSelected
      ? signsDesignPreviews[targetId]
      : artworkPreview;
    if (replacing) {
      URL.revokeObjectURL(replacing);
    }

    const previewUrl = URL.createObjectURL(file);

    if (isStickers) {
      setItemPreviews((prev) => ({ ...prev, [targetId]: previewUrl }));

      // A knockout belongs to the file it was cut from. Replacing the file
      // and keeping it would preview, proof and ship the OLD design's
      // silhouette against the new artwork's name.
      const staleKnockout = itemKnockouts[targetId];
      if (staleKnockout) {
        URL.revokeObjectURL(staleKnockout.previewUrl);
        setItemKnockouts(({ [targetId]: _stale, ...rest }) => rest);
      }
      setItemKnockoutErrors(({ [targetId]: _cleared, ...rest }) => rest);
      setKnockoutWanted(({ [targetId]: _wanted, ...rest }) => rest);
    } else if (isSignsSelected) {
      setSignsDesignPreviews((prev) => ({ ...prev, [targetId]: previewUrl }));
    } else {
      setArtworkPreview(previewUrl);
    }

    const analysis = await analyzeArtworkFile(file);

    if (isStickers) {
      setItemAnalyses((prev) => ({ ...prev, [targetId]: analysis }));
    }

    setArtworkAnalysis(analysis);

    if (isApparelSelected) {
      setApparelQuoteState((prev) => {
        const suggested = formatInkColorOption(
          getEstimatedInkColorCount(analysis, prev.garmentColor)
        );

        // On the special the menu stops at two a side, so the read only
        // pre-selects within it; a busier file gets the builder's notice
        // instead of a third colour the special does not sell.
        return prev.promo === HOODIE_SPECIAL.id
          ? {
              ...prev,
              // New art: the customer's word was about the old file.
              promoArtConfirmed: false,
              inkColors: clampHoodieSpecialInk(suggested),
              inkColorsByLocation: Object.fromEntries(
                prev.printLocations.map((location) => [
                  location,
                  clampHoodieSpecialInk(suggested),
                ])
              ),
            }
          : teeDealFor(prev.promo)
          ? // A tee deal's ink count is the deal's, not the reader's guess.
            // The count overreads (a plain 2-colour file reads as 5), and
            // switching a 1-colour deal to "5+" sent the order to Review to
            // be refused at the 48-piece minimum (Nov 24 and Nov 28 runs).
            prev
          : { ...prev, inkColors: suggested };
      });
    }

    // Functional form, not a spread of `order`.
    //
    // This runs after an await, so the `order` captured when the upload
    // started is stale by the time it lands — anything the customer changed
    // while the file was being analysed was silently reverted. (CART-PLAN
    // bug 1.)
    if (isSignsSelected) {
      // Signs artwork lives on the design, not on the order — an order with
      // three signs in it has three files. Functional form for the same
      // reason as setOrder below: this runs after an await.
      setSignsQuote((prev) => ({
        // SPREAD THE QUOTE, not just its designs. A signs quote carries
        // order-level answers too — the "my material isn't listed" escape —
        // and replacing the object with { designs } silently drops them.
        // That is how the escape came to survive step navigation and die on
        // an artwork upload, which is a bug nothing but running it finds.
        ...prev,
        designs: prev.designs.map((design) =>
          design.id === targetId ? { ...design, artwork: { file } } : design
        ),
      }));
    }

    setOrder((prev) => {
      if (!isStickers) {
        return { ...prev, artwork: { file } };
      }

      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === targetId
            ? {
                ...item,
                artwork: { file },
                // Auto-check the magenta cut line when one is detected, on
                // the design the file actually belongs to rather than on
                // "the product". Only ever turns it on; never overrides a
                // manual choice to off. (CART-PLAN bug 4.)
                magentaCutLine: analysis.magentaDetected
                  ? true
                  : item.magentaCutLine,
              }
            : item
        ),
      };
    });
  }

  /**
   * Knock the background out of one design's artwork, or put it back.
   *
   * The customer's ORIGINAL file is never replaced — the knockout is stored
   * beside it, so unticking the box returns them to exactly what they
   * uploaded, and the shop receives both regardless. See lib/background-
   * removal.ts for why this refuses more often than it tries.
   */
  /**
   * The artwork as the sticker will be made from it.
   *
   * Everything that depicts the finished product — the live preview, the
   * emailed proof — must read this rather than the raw upload, or the customer
   * approves one picture and the shop is briefed from another. The raw upload
   * is still what `itemPreviews` holds, and the before/after control shows it.
   */
  function getEffectivePreview(itemId: string) {
    return itemKnockouts[itemId]?.previewUrl ?? itemPreviews[itemId] ?? null;
  }

  async function toggleBackgroundRemoval(itemId: string, wanted: boolean) {
    const existing = itemKnockouts[itemId];

    setKnockoutWanted((prev) => ({ ...prev, [itemId]: wanted }));

    if (!wanted) {
      if (existing) URL.revokeObjectURL(existing.previewUrl);
      setItemKnockouts(({ [itemId]: _removed, ...rest }) => rest);
      setItemKnockoutErrors(({ [itemId]: _cleared, ...rest }) => rest);
      return;
    }

    const file = order.items.find((item) => item.id === itemId)?.artwork.file;
    if (!file) {
      setKnockoutWanted((prev) => ({ ...prev, [itemId]: false }));
      return;
    }

    setKnockoutBusyId(itemId);
    setItemKnockoutErrors(({ [itemId]: _cleared, ...rest }) => rest);

    const result = await removeBackground(file);

    setKnockoutBusyId(null);

    if (isRemovalFailure(result)) {
      // Back to unticked. Leaving it ticked beside an error would say we
      // removed a background we did not touch.
      setKnockoutWanted((prev) => ({ ...prev, [itemId]: false }));
      // Say which of the things went wrong. "Couldn't do it" gives the
      // customer nothing to act on; "the background isn't one flat colour"
      // tells them why their photo was never going to work.
      const message =
        result.reason === "background-not-flat"
          ? "The background isn't one flat colour, so we can't remove it cleanly here. Send us the file and we'll cut it out by hand before printing."
          : result.reason === "nothing-to-remove"
          ? "We couldn't find a background to remove around the edge of this file."
          : result.reason === "removed-everything"
          ? "Your design is too close in colour to its background, so removing the background would take the design with it. Send the file as it is and we'll cut it out by hand before printing."
          : result.reason === "not-an-image"
          ? "We can only do this on an image file (PNG or JPG). Send it over and we'll handle this one by hand."
          : "Something went wrong removing the background. Send the file as it is and we'll take care of it.";

      setItemKnockoutErrors((prev) => ({ ...prev, [itemId]: message }));
      return;
    }

    if (existing) URL.revokeObjectURL(existing.previewUrl);
    setItemKnockouts((prev) => ({ ...prev, [itemId]: result }));
  }

  /**
   * Edit one design. Defaults to the first, which is the only one on a
   * single-design quote — the same shape updateItem uses for the sticker cart.
   */
  function updateSignsDesign(
    updates: Partial<SignsDesign>,
    designId?: string
  ) {
    const targetId = designId ?? signsQuote.designs[0]?.id;

    // Spread the quote — see the note in the artwork setter. Order-level
    // answers must survive an edit to one design.
    setSignsQuote((quote) => ({
      ...quote,
      designs: quote.designs.map((design) =>
        design.id === targetId ? repairSignsDesign({ ...design, ...updates }) : design
      ),
    }));
  }

  /**
   * Keep a design internally consistent after an edit.
   *
   * Every rule here is a stale-value hazard: the control that offered the
   * option disappears, and without this the value it set keeps being charged
   * and keeps appearing on the summary, the review card and the shop email.
   */
  function repairSignsDesign(next: SignsDesign): SignsDesign {

    // Switching to a material that can't be printed double-sided (13 oz or
    // mesh) must clear the flag. The checkbox hides itself, but without this
    // the stale `true` would keep charging the surcharge and keep saying
    // "Double-sided" on the summary, the review card and the shop email.
    const product = getSignProduct(next.productId);
    if (next.doubleSided && !allowsDoubleSided(product, next.material)) {
      next.doubleSided = false;
    }

    // Same hazard for finishing: only 18 oz may skip the hem, so switching to
    // 13 oz or mesh must drop a stale "No Hem or Grommets" back to the default
    // rather than leaving an option the new material can't have.
    const validFinishing = getFinishingOptions(product, next.material);
    if (!validFinishing.includes(next.finishing)) {
      next.finishing = validFinishing[0];
    }

    // Same hazard for reinforcement: it is offered on 13 oz double-sided only,
    // so switching material or turning double-sided off must drop a stale
    // selection. Otherwise the checkbox disappears while the $6/linear-foot
    // charge stays on the quote.
    if (
      next.bannerAddOns.includes(REINFORCEMENT_ADD_ON_KEY) &&
      !allowsReinforcement(next.material, next.doubleSided)
    ) {
      next.bannerAddOns = next.bannerAddOns.filter(
        (key) => key !== REINFORCEMENT_ADD_ON_KEY
      );
    }

    return next;
  }

  /**
   * Add a design. Priced immediately, so the $15 setup lands in the estimate
   * the moment the design appears rather than surfacing at review.
   */
  function addSignsDesign() {
    setSignsQuote((quote) => ({
      ...quote,
      // The family's own default, never the bare one — "Add another" inside
      // the Signs pipeline must not hand the customer a banner.
      designs: [...quote.designs, createSignsDesignForFamily(signsFamily)],
    }));
  }

  function removeSignsDesign(designId: string) {
    // Never remove the last one. An empty quote has no price and no way back,
    // and the customer would be looking at a form with nothing in it.
    if (signsQuote.designs.length <= 1) return;

    const preview = signsDesignPreviews[designId];
    if (preview) {
      // Removing the design drops the only reference to this object URL, so
      // without the revoke the blob is pinned for the life of the page.
      URL.revokeObjectURL(preview);
    }

    setSignsDesignPreviews(({ [designId]: _removed, ...rest }) => rest);

    setSignsQuote((quote) => ({
      ...quote,
      designs: quote.designs.filter((design) => design.id !== designId),
    }));
  }

  function handleSignProductSelect(productId: string, designId?: string) {
    // Sizes/materials/finishing differ per sign type, so reset them to that
    // product's own defaults instead of keeping an invalid leftover choice.
    const product = getSignProduct(productId);
    const targetId = designId ?? signsQuote.designs[0]?.id;
    const current =
      signsQuote.designs.find((design) => design.id === targetId) ??
      signsQuote.designs[0];

    updateSignsDesign(
      {
        productId,
        size: getSizeOptions(product)[0],
        customSize: "",
        customWidthInches: 0,
        customHeightInches: 0,
        material: product.materials[0],
        finishing: product.finishing[0],
        doubleSided: allowsDoubleSided(product, product.materials[0])
          ? current.doubleSided
          : false,
        // Services belong to a product: holes on a banner or velcro on a
        // yard sign would be a stale key pricing work nobody offered.
        signAddOns: [],
        velcro: "",
      },
      targetId
    );
  }

  /**
   * Signs, per field.
   *
   * Same shape as the sticker rules in lib/validation.ts: this map is the
   * single source, and the summary list below is derived from it so the
   * checklist and the marked boxes can never name different problems.
   */
  /**
   * Required template fields the customer has not filled.
   *
   * Kept beside the sign rules rather than inside FieldErrors: these keys are
   * template-specific and would have to join the FieldKey union — and through
   * it FIELD_STEP — for every template anyone ever adds. They all live on the
   * details step regardless, so the step mapping is unaffected.
   */
  // LIVE — this decides whether the order can be submitted at all.
  //
  // Gating this on showFieldErrors was a real bug: validation saw no errors
  // until after a submit attempt, so an "OPEN HOUSE" sign with no address on
  // it reported itself ready and went through. Same distinction the cart
  // already draws — marks wait for a submit, readiness never does.
  // Per design, keyed by design id: a quote with three templated signs in it
  // has three sets of wording to fill in, and the customer has to be told
  // WHICH one is missing an address.
  const signsTemplateTextErrorsLive: Record<string, Record<string, string>> =
    Object.fromEntries(
      signsQuote.designs.map((design) => [
        design.id,
        getTemplateTextErrors(design.templateId, design.templateText),
      ])
    );

  const signsHasTemplateTextErrors = Object.values(
    signsTemplateTextErrorsLive
  ).some((errors) => Object.keys(errors).length > 0);

  // MARKED — what the designer actually paints red, held back until the
  // customer has tried to submit.
  const signsTemplateTextErrors: Record<string, Record<string, string>> =
    showFieldErrors ? signsTemplateTextErrorsLive : {};

  // The rules themselves live in lib/validation.ts so they can be tested;
  // this binds them to the component's state. See getSignsFieldErrors there.
  /** One design, in the shape the rules read. */
  function signsDesignInput(design: SignsDesign) {
    return {
      templateId: design.templateId,
      quantity: design.quantity,
      customWidthInches: design.customWidthInches,
      customHeightInches: design.customHeightInches,
      artwork: design.artwork,
      // Yard signs are frozen at one size and show no width/height field, so
      // they are the only product that does not owe dimensions.
      needsTypedSize:
        getSignProduct(design.productId).pricingMethod !== "yard",
    };
  }

  function getSignsFieldErrors(): FieldErrors {
    return getSignsFieldErrorsFor(
      signsQuote.designs.map(signsDesignInput),
      order,
      turnaroundLane,
      undefined,
      // A special order with an empty box withholds the link AND leaves the
      // shop nothing to quote from.
      {
        specialOrder: signsQuote.specialOrder,
        specialOrderNotes: signsQuote.specialOrderNotes,
      }
    );
  }

  /** Marks for one design's own card. Empty until a submit is attempted. */
  const signsDesignFieldErrors: Record<string, ItemFieldErrors> =
    showFieldErrors
      ? Object.fromEntries(
          signsQuote.designs.map((design) => [
            design.id,
            getSignsDesignFieldErrors(signsDesignInput(design)),
          ])
        )
      : {};

  function getSignsValidationErrors() {
    // The sentences themselves live in lib/validation.ts, for the reason
    // AGENTS.md gives: rules nothing can test are the ones with gaps, and
    // this list had one.
    return getSignsValidationSummary(
      signsQuote.designs.map((design) => ({
        ...signsDesignInput(design),
        templateTextErrors: signsTemplateTextErrorsLive[design.id] || {},
      })),
      order,
      turnaroundLane,
      undefined,
      {
        specialOrder: signsQuote.specialOrder,
        specialOrderNotes: signsQuote.specialOrderNotes,
      }
    );
  }

  // The rules themselves live in lib/validation.ts so they can be tested;
  // this binds them to the component's state. See getApparelFieldErrors there.
  function getApparelFieldErrors(): FieldErrors {
    return getApparelFieldErrorsFor(
      // The garment's NAME rides along so the count rule can say which
      // garment it means — a quote can carry several now, each with its own
      // count. See the quantity rule in lib/validation.ts.
      {
        ...apparelQuote,
        garmentLabel: selectedGarmentLabel,
        // Every garment line's pieces: the colour-based minimum is per
        // design, and a quote is one design (lib/print-minimums.ts).
        totalQuantity: apparelPricing.quantity,
        hasUnderbase: apparelNeedsUnderbase,
        promoArtworkColorCount: artworkAnalysis?.estimatedColorCount ?? null,
        catalogStyle: chosenSsProduct?.catalogStyle,
        extraLineCount: quotedExtraLines.length,
        colorToPick: shirtColorNote?.mustPick ? shirtColorNote.text : undefined,
      },
      order,
      sizeQuantityTotal,
      undefined,
      extraLineErrors
    );
  }

  function getApparelValidationErrors() {
    // The sentences live in lib/validation.ts, like the other two flows.
    return getApparelValidationSummary(
      {
        ...apparelQuote,
        garmentLabel: selectedGarmentLabel,
        // Every garment line's pieces: the colour-based minimum is per
        // design, and a quote is one design (lib/print-minimums.ts).
        totalQuantity: apparelPricing.quantity,
        hasUnderbase: apparelNeedsUnderbase,
        promoArtworkColorCount: artworkAnalysis?.estimatedColorCount ?? null,
        catalogStyle: chosenSsProduct?.catalogStyle,
        extraLineCount: quotedExtraLines.length,
        colorToPick: shirtColorNote?.mustPick ? shirtColorNote.text : undefined,
      },
      order,
      sizeQuantityTotal,
      undefined,
      extraLineErrors
    );
  }

  function getPaperFieldErrors(): FieldErrors {
    return getPaperFieldErrorsFor(paperSpec, order);
  }

  function getCurrentFieldErrors(): FieldErrors {
    if (isPaperSelected) {
      return getPaperFieldErrors();
    }

    if (isApparelSelected) {
      return getApparelFieldErrors();
    }

    if (isSignsSelected) {
      return getSignsFieldErrors();
    }

    return getOrderFieldErrors(order);
  }

  function getCurrentValidationErrors() {
    if (isPaperSelected) {
      return getPaperValidationSummary(paperSpec, order);
    }

    if (isApparelSelected) {
      return getApparelValidationErrors();
    }

    if (isSignsSelected) {
      return getSignsValidationErrors();
    }

    return getOrderValidationErrors(order);
  }

  function buildQuotePayload() {
    /**
     * Order-level fields, on every quote whatever the flow.
     *
     * These used to be typed out again in each branch. The sticker branch
     * spreads the whole order and so picked up add-ons for free; signs and
     * apparel enumerate their fields and simply never listed addOns or
     * addOnsNote — so the "Add to this quote" strip, which renders once for
     * ALL THREE flows, threw the customer's answer away on two of them. They
     * ticked a banner onto a signs order and the shop was never told.
     *
     * Naming the envelope once is the fix. The next order-level field is
     * added here and reaches every flow, instead of reaching whichever branch
     * the author happened to be looking at.
     */
    const orderEnvelope = {
      // Same key on a retry, so /api/quote can recognise the second attempt
      // as the same intent. See lib/submission-key.ts.
      submissionKey: submissionKeyRef.current,
      customer: order.customer,
      production: order.production,
      // How they said they will pay. The server acts on "in-person" only for
      // an order it would otherwise bill online; see lib/pay-in-person.ts.
      payment: { method: payMethod },
      addOns: order.addOns,
      addOnsNote: order.addOnsNote,
      // Stickers only — the other flows carry null. Re-validated on submit.
      discount:
        isSignsSelected || isApparelSelected || isPaperSelected
          ? null
          : order.discount ?? null,
      /**
       * Present only on the shop's own terminal. The SERVER reads this to
       * decide that no payment link is generated — see app/api/quote/route.ts.
       * Claiming it cannot get anyone a better outcome: the only thing it
       * buys is NOT being emailed a link to pay.
       */
      ...(kiosk.enabled
        ? { kiosk: { mode: kiosk.mode, staffName: kiosk.staffName } }
        : {}),
    };

    if (isSignsSelected) {
      // The mapping lives in lib/signs-payload.ts so a test can drive the
      // real one rather than rebuilding it — see the note at the top of that
      // file, and the double-charge it caught.
      return {
        ...orderEnvelope,
        ...buildSignsPayloadParts(signsQuote.designs, signsPricing, signsFamily, {
          // The customer's own "this isn't listed". lib/auto-bill.ts reads it
          // off the payload and withholds the payment link — see the Jake
          // Pardee note there for the order that made it necessary.
          specialOrder: signsQuote.specialOrder,
          specialOrderNotes: signsQuote.specialOrderNotes,
        }),
      };
    }

    if (isPaperSelected) {
      /**
       * A QUOTE REQUEST, and nothing in it is a price.
       *
       * `product.type` is PAPER_PRODUCT_TYPE and carries no field the sticker,
       * signs or apparel classifiers key on (lib/order-flow.ts), so this can
       * never be repriced or billed as one of them. The `pricing` stub is what
       * produces "NEEDS A HAND QUOTE" in the shop email and #NeedsPricing in
       * Printavo; the server replaces it regardless (paperQuoteOrder).
       */
      return {
        ...orderEnvelope,
        product: {
          type: PAPER_PRODUCT_TYPE,
          paperProductId: paperSpec.productId,
          size: paperSpec.size,
          stock: paperSpec.stock,
          quantity: paperSpec.quantity,
          sides: paperSpec.sides,
          finishing: paperSpec.finishing,
          paperNotes: paperSpec.notes,
          shipMethod: paperSpec.shipMethod ?? "ground",
        },
        artwork: { fileName: order.artwork.file?.name ?? "" },
        // What the customer's preview showed (lib/paper-proof-payload.ts): a
        // sibling of `artwork`, never a field of `product`, where the flow
        // classifiers read. Empty for any size with no guides.
        ...paperProof.orderFields,
        pricing: {
          total: 0,
          quoteRequired: true,
          note: "Paper printing is priced by hand.",
        },
      };
    }

    if (isApparelSelected) {
      return {
        ...orderEnvelope,
        product: {
          type: "T-Shirts & Apparel",
          garmentType: apparelQuote.garmentType,
          // The whole run when there is a cart — the subject line, the
          // Printavo nickname and the size check all read this. Equal to
          // the configurator's count until a second garment is added.
          quantity:
            apparelPricing.lines.length > 1
              ? apparelPricing.quantity
              : apparelQuote.quantity,
          // The cart, as the shop reads it. `pricing.lines` carries the
          // figures; this is the sentence. Absent on a one-garment order
          // so nothing downstream has to learn a new field to keep working.
          ...(apparelPricing.lines.length > 1
            ? {
                garmentLineCount: apparelPricing.lines.length,
                garmentLines: describeGarmentLines(apparelPricing.lines),
              }
            : {}),
          // Empty in request mode, deliberately: colour, locations and ink
          // are form DEFAULTS there — the flow never asked. Sent as values,
          // the shop email printed "Color: White · Front · 1 color" above
          // notes saying "black hats, embroidery", and the shop had to
          // guess which one the customer meant. Empty renders as
          // "Not specified" / "TBD" downstream, which is the truth.
          garmentColor: isApparelRequest ? "" : apparelQuote.garmentColor,
          printLocations: isApparelRequest ? [] : apparelQuote.printLocations,
          // The SUMMARY, so the shop email, the Printavo description and the
          // customer's copy all say "Front 2 colors · Back 1 color" when the
          // placements differ. Identical to the old string when they do not.
          inkColors: isApparelRequest ? "" : describePrint(apparelQuote),
          // DTF only: the shop orders transfers from the sizes in `inkColors`
          // above, and this is what the email and Printavo rows key on.
          ...(apparelIsDtf && !isApparelRequest
            ? {
                printMethod: "DTF",
                dtfImages: dtfImageCount(apparelQuote),
                dtfRepeatDesign: apparelQuote.dtfRepeatDesign,
              }
            : apparelIsEmbroidery && !isApparelRequest
            ? {
                printMethod: "EMBROIDERY",
                embroideryRepeatDesign: apparelQuote.embroideryRepeatDesign,
              }
            : {}),
          sizeBreakdown: apparelQuote.sizeBreakdown,
          specialOrder: apparelQuote.specialOrder,
          specialOrderNotes: apparelQuote.specialOrderNotes,
          // Who sells each one is added on the server, on the shop's own
          // note (lib/garment-search.ts). This page is never told.
          ...(isQuoteFirst
            ? { quoteFirst: true, requestedGarments: apparelQuote.requestedGarments }
            : {}),
          // The flat-rate offer, when the customer chose it. The shop email
          // and the Printavo note name it; absent on a regular quote.
          ...(isHoodieSpecial
            ? {
                promo: HOODIE_SPECIAL.id,
                promoName: HOODIE_SPECIAL.name,
                // Names the separate back file for the shop (the file itself
                // rides as part "back"); absent when one file does both.
                ...(sendsBackArtwork && backArtwork
                  ? { backArtworkFileName: backArtwork.file.name }
                  : {}),
              }
            : teeDeal
            ? { promo: teeDeal.id, promoName: teeDeal.name }
            : {}),
          // chosenSs*, not selectedSs*: a request-mode payload must say
          // "Not selected" — as it always did while the catalog was dark —
          // rather than name the pinned default product, colour and SKU the
          // customer never chose. The shop reads this block to order blanks.
          supplier: {
            // The Cutter & Buck hoodie is bought direct (lib/cutter-buck-catalog.ts);
            // the shop orders it from its brand. Every other blank is empty
            // here: the server knows who it was priced from and writes it on
            // the production note (lib/garment-price-list.ts). This page and
            // its script name no supplier.
            source:
              chosenSsProduct && isDirectCatalogStyle(chosenSsProduct.catalogStyle)
                ? chosenSsProduct.brandName
                : "",
            productName: selectedGarmentLabel || "Not selected",
            supplierProductName: chosenSsProduct?.displayName || "Not selected",
            catalogStyle: chosenSsProduct?.catalogStyle || "Not selected",
            colorName: chosenSsColor?.colorName || "Not selected",
            sampleSize: chosenSsSize?.sizeName || "Not selected",
            sku: chosenSsSize?.sku || "Not selected",
            markedUpGarmentPrice: selectedGarmentPrice,
            image: selectedGarmentImage,
            outOfStock: selectedGarmentIsOutOfStock,
          },
          // The special's blank REPLACES the block above — which describes
          // whatever the regular builder had selected, possibly a tee. No
          // sample size, SKU or garment price: the special is one price for
          // every size, and the shop orders the run from the sizes.
          ...(isHoodieSpecial
            ? {
                supplier: {
                  // Cutter & Buck direct: the special's only blank, and
                  // not an S&S product (Gabe, 2026-11-23).
                  source: HOODIE_SPECIAL.supplier,
                  productName: selectedGarmentLabel,
                  supplierProductName: HOODIE_SPECIAL.supplierProductName,
                  catalogStyle: HOODIE_SPECIAL.catalogStyle,
                  colorName: apparelQuote.garmentColor,
                  sampleSize: "Not applicable (flat rate)",
                  sku: "Not applicable (flat rate)",
                  markedUpGarmentPrice: 0,
                  image: null,
                  outOfStock: false,
                },
              }
            : {}),
        },
        artwork: {
          fileName: order.artwork.file?.name || null,
        },
        // A special order gets no online estimate — the menu pricing doesn't
        // describe what they're actually asking for.
        pricing: apparelQuote.specialOrder
          ? {
              total: 0,
              quoteRequired: true,
              note: "Special order — priced by hand by Gorilla Salem.",
            }
          : isHoodieSpecial
          ? {
              ...apparelPricing,
              quoteRequired: false,
              promo: HOODIE_SPECIAL.id,
              note: hoodieSpecialNote(apparelQuote.printLocations),
            }
          : teeDeal
          ? {
              ...apparelPricing,
              quoteRequired: false,
              promo: teeDeal.id,
              note: teeDealNote(teeDeal),
            }
          : apparelGarmentUnpriced
          ? // No garment price: no figure leaves this page. The shop email
            // and Printavo say what is missing (lib/garment-cost.ts).
            unpricedGarmentPricing(apparelPricing)
          : {
              ...apparelPricing,
              quoteRequired: false,
              /**
               * The shop reads this to know what the customer's figure
               * stood on: their entered sizes, an assumed mix, or — in a
               * cart — some of each, with the assumed ones NAMED.
               *
               * Derived from the lines, never asserted. It used to say
               * "added garments use an assumed size mix" on every cart,
               * which was true only while added garments had no size grid
               * (Gabe found the missing grid on 8 Sep). A note that states
               * a rule the code no longer follows is worse than none.
               */
              note: (() => {
                if (apparelIsEmbroidery) {
                  return "Priced by stitches. Final pricing reviewed by Gorilla Salem.";
                }

                const { basis, assumedGarments } = quoteSizeBasis;
                const assumption = describeAssumedMix(chosenSsColor).toLowerCase();
                const reviewed = "Final pricing reviewed by Gorilla Salem.";

                if (basis === "exact") {
                  return `Estimate priced from the customer's size breakdown. ${reviewed}`;
                }

                if (basis === "assumed") {
                  return `Estimate uses an assumed size mix — ${assumption} ${reviewed}`;
                }

                return `Estimate priced from the customer's size breakdown, except ${assumedGarments.join(
                  " and "
                )}, which use an assumed size mix — ${assumption} ${reviewed}`;
              })(),
            },
      };
    }

    // Stickers.
    //
    // `product` is SYNTHESISED here and must stay. isStickerOrder() in
    // app/api/quote/route.ts decides which submissions auto-generate a
    // Printavo payment link, and it reads product.type plus the absence of
    // supplier/garmentType/signType. Ship a payload without `product` and
    // stickers silently stop checking out — no error anywhere, just no money.
    //
    // It describes the ORDER, not one design: the type the classifier needs,
    // the combined quantity, and the first design's spec so single-design
    // quotes read exactly as they always have. `items` carries the truth.
    const firstItem = order.items[0];
    const totalQuantity = order.items.reduce(
      (sum, item) => sum + Math.max(0, item.quantity),
      0
    );

    return {
      ...order,
      // Redundant here — `...order` already carries these — but stated so all
      // three branches visibly guarantee the same envelope, and so this one
      // does not quietly become the only flow that works again.
      ...orderEnvelope,
      product: {
        ...firstItem,
        quantity: totalQuantity,
        designCount: order.items.length,
      },
      items: order.items.map((item) => ({
        id: item.id,
        type: item.type,
        quantity: item.quantity,
        size: item.size,
        widthInches: item.widthInches,
        heightInches: item.heightInches,
        shape: item.shape,
        material: item.material,
        finish: item.finish,
        artScale: item.artScale,
        artMargin: item.artMargin,
        magentaCutLine: item.magentaCutLine,
        // What the customer called this design, when they did. Titles the
        // Printavo line ahead of the file name — see lib/line-item-title.
        designName: item.designName || "",
        artworkFileName: item.artwork.file?.name || null,
        // Prepress has to know before it opens anything: a die cut off a solid
        // background is a rectangle until someone knocks the background out.
        // A knockout answers that question, so it reports as resolved.
        hasTransparentEdges: itemKnockouts[item.id]
          ? true
          : itemAnalyses[item.id]?.hasTransparentEdges ?? null,
        /** The customer asked us to knock the background out, and we did. */
        backgroundRemoved: Boolean(itemKnockouts[item.id]),
        backgroundRemovedColor:
          itemKnockouts[item.id]?.backgroundColor ?? null,
      })),
      // The order-level slot stays for the shop email's existing artwork
      // block; per-design files are named on each item above.
      artwork: { file: firstItem.artwork.file },
    };
  }

  /**
   * Take the customer to the first thing they still have to fix.
   *
   * Runs after the render that marked the fields, which is the only point at
   * which [data-invalid] exists to be found. Document order is the reading
   * order of the form, so the first match is the topmost problem.
   */
  useEffect(() => {
    if (scrollToInvalidToken === 0) return;

    const target = document.querySelector<HTMLElement>('[data-invalid="true"]');
    if (!target) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    target.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });

    // Focus the control, not the wrapper, so a keyboard or screen-reader user
    // lands in the box and hears its message rather than being told only that
    // something somewhere is wrong. The file input is skipped deliberately —
    // it is visually hidden, so the upload box's own button is the honest
    // place to land.
    const control = target.querySelector<HTMLElement>(
      "input:not([type='file']), textarea, select, button"
    );

    // preventScroll, or focus would jump the page and undo the smooth scroll.
    control?.focus({ preventScroll: true });
  }, [scrollToInvalidToken]);

  /**
   * Move to a step, recording that it has been seen.
   *
   * Never validates. Steps are orientation, not permission — see StepNav.
   */
  /**
   * `flow` defaults to the flow this render has selected. The landing-page
   * ad picks apparel and moves on in the same click, before that render
   * exists, so it passes the flow it just chose.
   */
  function goToStep(id: StepId, flow: AnalyticsFlow = analyticsFlow) {
    setCurrentStepId(id);
    setVisitedStepIds((seen) => (seen.includes(id) ? seen : [...seen, id]));
    setStepScrollToken((token) => token + 1);

    // The funnel. Every arrival, including the ones going backwards — a
    // customer who reaches Review and returns to Details is the shape worth
    // seeing, and de-duplicating here would hide it. Never throws; see
    // lib/analytics.ts.
    sendAnalyticsEvent({ name: "step_reached", flow, step: id });

    // The shop's own funnel. The health check's test identity is dropped
    // as soon as it has been typed: its visits are not customers.
    if (isTestIdentity(order.customer.email, `${order.customer.customerName} ${order.customer.company}`)) {
      suppressUsage();
    } else if (id === "review") {
      recordUsageStep(flow, "quote_viewed");
    }

    // Prefill the contact boxes when the customer arrives at the step that
    // has them, once, and never over anything already typed.
    //
    // On the NAVIGATION rather than in an effect, deliberately. Copying an
    // external store into React state with a synchronous effect is the shape
    // React's own guidance warns about, and the lint rule here treats it as
    // an error — rightly: it costs a second render on every mount to move a
    // value that only matters when somebody reaches this step. Arriving at
    // Contact is a real event, and it is exactly when the prefill is useful.
    if (id === "contact" && offerRemembered && !rememberedApplied) {
      applyRemembered();
    }
  }

  /**
   * Fill the empty contact boxes from what this device remembers.
   *
   * Only the four fields applyRememberedContact returns are spread in.
   * newsletterOptIn is not among them and never will be — consent is
   * re-asked, not remembered.
   */
  function applyRemembered() {
    if (!rememberedContact) return;

    setOrder((prev) => {
      const updates = applyRememberedContact(rememberedContact, prev.customer);
      if (!Object.keys(updates).length) return prev;

      return { ...prev, customer: { ...prev.customer, ...updates } };
    });

    setRememberedApplied(true);
  }

  /**
   * Put the customer at the top of the step they just moved to.
   *
   * Without this, pressing "Continue" from the bottom of a long step leaves
   * the viewport at that scroll position and the new step appears to open
   * halfway down itself.
   *
   * Deliberately keyed on its own token rather than on currentStepId: a
   * failed submit also changes the step, and there the scroll that matters is
   * the one onto the offending field, which the effect above owns.
   */
  useEffect(() => {
    if (stepScrollToken === 0) return;

    const anchor = document.getElementById("order-steps");
    if (!anchor) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    anchor.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });

    // Focus follows the step, not just the viewport. Without this, pressing
    // "Continue" dropped focus to <body>: a keyboard user re-tabbed through
    // the header and step nav on every one of the five steps, and a screen
    // reader heard nothing about the change. Landing on the heading reads
    // the new step's title aloud and puts the next Tab inside the step.
    // preventScroll, or the focus would fight the smooth scroll above.
    document
      .querySelector<HTMLElement>("[data-step-heading]")
      ?.focus({ preventScroll: true });
  }, [stepScrollToken]);

  /**
   * Tell the shop about a quote that was abandoned after an email was given.
   *
   * Read through a ref rather than closed over, so the listeners below are
   * registered once instead of being torn down and rebuilt on every keystroke
   * in the customer form.
   */
  const leadSnapshotRef = useRef<{
    name: string;
    email: string;
    phone: string;
    company: string;
    flow: string;
    step: StepId;
    summary: string;
    submitted: boolean;
  } | null>(null);

  // Synced in an effect, not written during render: a ref mutated mid-render
  /**
   * "How many people reached an estimate?" — the question the server cannot
   * answer, because nothing reaches the server until submit.
   *
   * ONCE PER FLOW per page life, not once per change. The estimate bar
   * recomputes on every drag of the quantity slider; counting each one
   * would report the fidgetiest customer as the whole funnel. Switching
   * products is a different answer to the same question, so the ref is
   * keyed by flow rather than being a single boolean.
   *
   * The BAND, never the figure — see lib/analytics.ts on why a per-cent
   * total is close enough to unique to identify the order it came from.
   */
  const estimateSeenRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    /**
     * NOT ON THE PRODUCT STEP, and this is the whole difficulty of the
     * event. Every flow arrives with a working default configuration, so a
     * browser that loads the page and touches nothing already has a
     * priceable figure in the estimate bar — the first drive of this code
     * fired `estimate_shown flow=stickers band=under_100` before the
     * customer had done anything at all, which would have made the metric
     * a synonym for "opened the page".
     *
     * So it counts a figure the customer reached: a priced estimate on a
     * step past the picker. That also keeps it worth having next to
     * `step_reached`, because the two differ exactly when somebody got to
     * the configurator and the app could NOT price what they asked for.
     */
    if (currentStepId === "product") return;
    if (!estimateBar.priceable) return;
    if (!(estimateBar.total > 0)) return;
    if (estimateSeenRef.current[analyticsFlow]) return;

    estimateSeenRef.current[analyticsFlow] = true;

    sendAnalyticsEvent({
      name: "estimate_shown",
      flow: analyticsFlow,
      band: estimateBand(estimateBar.total),
    });
  }, [analyticsFlow, currentStepId, estimateBar.priceable, estimateBar.total]);

  // is not safe under concurrent rendering, where a render can be thrown away
  // after the write. No dependency array on purpose — this must hold the
  // latest values on every commit, and it is a single object assignment.
  useEffect(() => {
    leadSnapshotRef.current = {
      name: order.customer.customerName,
      email: order.customer.email,
      phone: order.customer.phone,
      company: order.customer.company,
      flow: selectedProductId,
      step: currentStepId,
      summary: estimateBar.label,
      submitted: quoteSubmitted,
    };
  });

  // Once per page life. A customer who tabs away and back three times is one
  // lead, not three emails into the shop's inbox.
  const leadSentRef = useRef(false);

  useEffect(() => {
    // A kiosk is hidden every time somebody walks away from it, so this would
    // report an "abandoned quote" for every passer-by who touched the screen —
    // burying the real ones under half-typed strangers. On a shared machine
    // the walk-away is not a lead, it is the normal end of a session.
    if (kiosk.enabled) return;

    function reportAbandonedQuote() {
      const snapshot = leadSnapshotRef.current;

      if (!snapshot || leadSentRef.current) return;
      // They finished. The quote itself is the record; a second notice saying
      // they did not finish would be actively wrong.
      if (snapshot.submitted) return;
      // No address means nothing to follow up on. Asks the shared rule rather
      // than carrying a third copy of the regex — this gate and the one in
      // /api/lead had drifted apart from it already.
      if (!looksLikeEmailAddress(snapshot.email)) return;

      leadSentRef.current = true;

      const payload = JSON.stringify({
        name: snapshot.name,
        email: snapshot.email,
        phone: snapshot.phone,
        company: snapshot.company,
        flow: snapshot.flow,
        step: snapshot.step,
        summary: snapshot.summary,
      });

      // sendBeacon, not fetch: the page is being torn down, and a normal
      // request is cancelled with it. Beacons are queued by the browser and
      // survive the unload, which is the entire point.
      navigator.sendBeacon?.(
        "/api/lead",
        new Blob([payload], { type: "application/json" })
      );
    }

    // pagehide covers real navigation; visibilitychange covers the mobile
    // case that matters most — switching apps, where pagehide may never fire.
    // `unload` is deliberately not used: it suppresses the back/forward cache
    // and is ignored on iOS anyway.
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") reportAbandonedQuote();
    }

    window.addEventListener("pagehide", reportAbandonedQuote);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", reportAbandonedQuote);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [kiosk.enabled]);

  async function submitOrder() {
    const errors = getCurrentValidationErrors();

    setSubmitError(null);

    if (errors.length > 0) {
      // Name what is missing, rather than "complete the missing information".
      // The validator already knows each item; the message threw that away and
      // sent the customer hunting back up a long single-scroll form. The
      // strings are already sentence case, so they read as a list.
      setSubmitError(
        errors.length === 1
          ? errors[0]
          : `${errors.length} things left: ${errors.join(" ")}`
      );

      // Submit lives on the last step, so the thing that is missing is almost
      // never on screen. Move to the step that owns the first problem BEFORE
      // marking the boxes: only the current step is mounted, so marking alone
      // would leave no [data-invalid] in the document for the scroll effect
      // to find, and pressing submit would appear to do nothing at all.
      //
      // Not goToStep() — that bumps the step-scroll token, which would scroll
      // to the top of the step in the same commit the effect below is trying
      // to scroll onto the offending field. Recording the visit by hand keeps
      // the step bar honest without starting that fight.
      // Template text is validated outside FieldErrors (its keys are
      // per-template and cannot join the FieldKey union), so it has no entry
      // in FIELD_STEP and getFirstStepWithError cannot see it. Without this
      // fallback, an unfilled template field blocks submit and then leaves the
      // customer on Review with nothing marked and nowhere to go — the exact
      // dead end the field-to-step map exists to prevent.
      const firstBrokenStep =
        getFirstStepWithError(getCurrentFieldErrors()) ??
        // Keyed by design id and populated for EVERY design, so counting the
        // keys would be counting designs — always truthy, sending every
        // failed submit to Details whatever was actually wrong.
        (isSignsSelected && signsHasTemplateTextErrors
          ? ("details" as const)
          : null);

      if (firstBrokenStep) {
        setCurrentStepId(firstBrokenStep);
        setVisitedStepIds((seen) =>
          seen.includes(firstBrokenStep) ? seen : [...seen, firstBrokenStep]
        );
      }

      // Mark the individual boxes and take the customer to the first one.
      // The scroll itself cannot happen here: the marks are rendered from
      // state, so no [data-invalid] element exists in the DOM until React has
      // committed this update. The token drives an effect that runs after it.
      setShowFieldErrors(true);
      setScrollToInvalidToken((token) => token + 1);

      return;
    }

    setIsSubmitting(true);

    try {
      // Send as multipart so the actual artwork file rides along with the quote
      // (the server attaches it to the quote email). No Content-Type header —
      // the browser sets the multipart boundary automatically.
      const formData = new FormData();
      formData.append("order", JSON.stringify(buildQuotePayload()));
      formData.append("artworkAnalysis", JSON.stringify(artworkAnalysis));

      // Artwork over the platform body limit is deliberately LEFT OUT rather
      // than sent. Sending it gets the whole request killed at the edge with a
      // 413 the server never sees, which used to surface as "Please try again
      // in a moment" — advice that could never work, because the same file
      // failed identically every time. The quote goes through without the
      // attachment and the shop asks for the file directly.
      const isStickerFlow = !isSignsSelected && !isApparelSelected && !isPaperSelected;

      /**
       * Every design that has a file, in cart order.
       *
       * SIGNS ARE A CART TOO. This used to read "Signs and apparel are
       * single-file flows and keep the order-level slot", which stopped being
       * true the morning signs grew a design list — and the comment aged into
       * a lie that cost the customer their artwork. `order.artwork.file` is
       * still written on every signs upload, so it held whichever file was
       * uploaded LAST, and a two-design quote posted exactly one part:
       *
       *     artwork:order -> design-two.png
       *
       * Design 1's file was dropped in the browser, while the payload went on
       * listing both filenames. The shop got an email naming two files with
       * one attached. Verified by driving it and reading the multipart body.
       *
       * Apparel really is single-file and keeps the order-level slot.
       */
      const artworkParts = isStickerFlow
        ? order.items
            .filter((item) => item.artwork.file)
            .map((item) => ({ id: item.id, file: item.artwork.file! }))
        : isSignsSelected
        ? signsQuote.designs
            .filter((design) => design.artwork.file)
            .map((design) => ({ id: design.id, file: design.artwork.file! }))
        : [
            ...(order.artwork.file
              ? [
                  { id: "order", file: order.artwork.file },
                  // The special's back file, only while it is printing a back.
                  ...(sendsBackArtwork && backArtwork
                    ? [{ id: "back", file: backArtwork.file }]
                    : []),
                ]
              : []),
            // A paper card's back file, only while its back prints. Not tied to
            // the front: either side may be sent alone, and the route already
            // calls a "back" part "Back art".
            ...(isPaperSelected && paperProof.backFile
              ? [{ id: "back", file: paperProof.backFile }]
              : []),
          ];

      // Preferred path: straight to blob storage, bypassing the function and
      // its body limit entirely. Falls back on its own if no blob store is
      // connected, so the form keeps working either way.
      //
      // Parts are keyed by design id — NEVER appended to a shared "artwork"
      // key. form.getAll() on a shared key returns an array whose indices
      // silently shift when one design has no file, which misaligns every
      // later file with the wrong design (CART-PLAN §Per-item artwork).
      let inlineBytesUsed = 0;
      const droppedArtwork: { id: string; name: string; size: number }[] = [];
      // Why each direct upload failed, when one did. Rides with the quote so
      // the shop email and the server log carry the reason — the 25 Aug drop
      // was unattributable because nothing recorded this anywhere.
      const uploadFailures: { id: string; name: string; reason: string }[] = [];

      for (const part of artworkParts) {
        const uploaded = await uploadArtworkToBlob(part.file, setUploadProgress);

        if (uploaded.url) {
          formData.append(`artworkUrl:${part.id}`, uploaded.url);
          formData.append(`artworkName:${part.id}`, part.file.name);
          formData.append(`artworkSize:${part.id}`, String(part.file.size));
          continue;
        }

        if (uploaded.failure) {
          uploadFailures.push({
            id: part.id,
            name: part.file.name,
            reason: uploaded.failure,
          });

          // CLASSIFIED, never forwarded. The reason above is the SDK's own
          // sentence and can carry a store id or a signed URL; the shop
          // email and the server log want that, a third party must not have
          // it. See classifyUploadFailure in lib/analytics.ts.
          sendAnalyticsEvent({
            name: "upload_failed",
            flow: analyticsFlow,
            reason: classifyUploadFailure(uploaded.failure),
          });
        }

        // No blob store. The file has to ride in the request body, which the
        // platform kills above ~4.4 MB before the route ever runs — so the
        // budget is enforced here, where a drop costs an attachment instead of
        // the whole order.
        const wouldExceed =
          isArtworkTooLargeToAttach(part.file) ||
          inlineBytesUsed + part.file.size > MAX_INLINE_ARTWORK_TOTAL_BYTES;

        if (wouldExceed) {
          droppedArtwork.push({
            id: part.id,
            name: part.file.name,
            size: part.file.size,
          });
          continue;
        }

        formData.append(`artwork:${part.id}`, part.file, part.file.name);
        inlineBytesUsed += part.file.size;
      }

      /**
       * The knocked-out artwork, alongside the original it was made from.
       *
       * Sent so prepress has the file the customer actually approved rather
       * than having to redo the matting and hope it lands in the same place.
       * It is a HEAD START, never the deliverable — the original is always
       * there to work from, which is why this yields the budget to it and is
       * dropped first if the body is tight.
       */
      // Gated on the sticker flow, like the artwork loop above and the proof
      // loop below. It was not, and order.items keeps a sticker item in EVERY
      // flow — so a customer who knocked out a sticker and then switched to
      // signs sent that abandoned file along with their banner. See
      // collectKnockoutCandidates.
      const knockoutCandidates = collectKnockoutCandidates(
        isStickerFlow,
        order.items.map((item) => item.id),
        Object.fromEntries(
          Object.entries(itemKnockouts).map(([id, knockout]) => [
            id,
            { name: knockout.file.name, size: knockout.file.size },
          ])
        )
      );

      const knockoutPlan = planKnockouts(knockoutCandidates, inlineBytesUsed);

      for (const candidate of knockoutPlan.attached) {
        const knockout = itemKnockouts[candidate.id];
        if (!knockout) continue;

        formData.append(
          `knockout:${candidate.id}`,
          knockout.file,
          knockout.file.name
        );
      }

      inlineBytesUsed = knockoutPlan.bytesUsed;

      // Named, not silently missing. The shop needs to know which design's
      // file to chase, and the customer's quote still goes through.
      if (droppedArtwork.length) {
        formData.append("artworkDropped", JSON.stringify(droppedArtwork));
      }

      if (uploadFailures.length) {
        formData.append("artworkUploadFailures", JSON.stringify(uploadFailures));
      }

      setUploadProgress(null);

      /**
       * The proof the customer just approved, rendered to a PNG so the email
       * carries it alongside their raw art. Stickers only — it is the only
       * flow with a preview to prove.
       *
       * ONE PER DESIGN, keyed like the artwork. This used to render a single
       * proof from `artworkPreview`, which the cart stopped setting: sticker
       * previews moved to itemPreviews[id], so `isStickers && artworkPreview`
       * became permanently false and NO proof has been attached to a sticker
       * quote since. Verified by capturing a real two-design submission — the
       * body carried the order, the analysis and two files, and no proof at
       * all.
       *
       * Rendered from the design's own preview, so each proof shows that
       * design's art at that design's size, shape and border.
       */
      const isStickers = !isSignsSelected && !isApparelSelected && !isPaperSelected;
      let proofsAttached = 0;
      let proofBytesUsed = 0;
      // Proofs take what artwork left behind. Going over the body limit does
      // not lose a picture, it loses the order — see lib/upload-limits.
      const proofBudget = remainingInlineBudget(inlineBytesUsed);

      if (isStickers) {
        for (const [index, item] of order.items.entries()) {
          const preview = getEffectivePreview(item.id);
          if (!preview) continue;

          // Falls back to the preset label, which is a square, when the
          // customer used a size button instead of typing dimensions.
          const presetInches = parseSizeInches(item.size);

          const proof = await renderStickerProof({
            artworkUrl: preview,
            shape: item.shape,
            material: item.material,
            finish: item.finish,
            sizeLabel: item.size,
            quantity: item.quantity,
            widthInches: item.widthInches || presetInches,
            heightInches: item.heightInches || presetInches,
            artScale: item.artScale,
            artBleed: item.artBleed,
            artMargin: item.artMargin,
            magentaCutLine: item.magentaCutLine,
            // A knockout IS the transparency, so the proof must stop warning
            // about a background that is no longer there — it is rendering the
            // knocked-out art, and saying otherwise would contradict the
            // picture directly above the caption.
            hasTransparentEdges: itemKnockouts[item.id]
              ? true
              : itemAnalyses[item.id]?.hasTransparentEdges ?? null,
          });

          if (!proof) continue;

          if (proofBytesUsed + proof.size > proofBudget) {
            // Out of room. The shop still has the artwork and the written
            // spec, so a missing proof costs a picture — never the order.
            break;
          }

          formData.append(
            `proof:${item.id}`,
            proof,
            order.items.length > 1
              ? `design-${index + 1}-proof.png`
              : "gorilla-proof.png"
          );
          proofBytesUsed += proof.size;
          proofsAttached += 1;
        }

        // Named, so "Our proof" in the shop email can never imply every design
        // got one when the body ran out of room partway through.
        if (proofsAttached < order.items.filter((i) => getEffectivePreview(i.id)).length) {
          formData.append("proofsDropped", "true");
        }
      }

      // Paper: the preview the customer looked at, as a PNG per drawn side, so
      // the shop sees where the lines fell on their art. Artwork claimed the
      // body first; these take what is left, and one that does not fit costs
      // a picture and never the order (lib/paper-proof-attach.ts).
      if (isPaperSelected) {
        const proofs = await paperProof.proofParts(proofBudget - proofBytesUsed);

        for (const part of proofs.parts) formData.append(part.field, part.blob, part.filename);
        proofBytesUsed += proofs.bytes;
        if (proofs.leftOut) formData.append("proofsDropped", "true");
      }

      const response = await fetch("/api/quote", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        // 413 is the platform, not the app: the body never reached the route.
        // Say so plainly instead of suggesting a retry that cannot succeed.
        if (response.status === 413) {
          throw new Error("PAYLOAD_TOO_LARGE");
        }

        // 502 means the route ran but neither the email nor Printavo took the
        // quote. It carries a quote number, which the customer should keep.
        if (response.status === 502) {
          const failed = await response.json().catch(() => null);
          throw new Error(
            failed?.quoteNumber
              ? `UNDELIVERED:${failed.quoteNumber}`
              : "UNDELIVERED:"
          );
        }

        throw new Error("Server returned an error.");
      }

      const result = await response.json();

      console.log("QUOTE RESPONSE");
      console.log(result);

      // Belt and braces. The route now 502s when nothing landed, but it also
      // reports per-channel status, and claiming success while the quote sat
      // in nobody's inbox is the exact failure this guards against.
      if (result?.notification && result?.printavo) {
        const reachedShop =
          Boolean(result.notification.sent) || Boolean(result.printavo.created);

        if (!reachedShop) {
          throw new Error(`UNDELIVERED:${result.quoteNumber || ""}`);
        }
      }

      setQuoteConfirmation({
        quoteNumber: result.quoteNumber,
        receivedAt: result.receivedAt,
        message: result.message,
        // Files that did NOT travel with this quote. The confirmation screen
        // is the one surface the customer is guaranteed to see (signs and
        // apparel customers get no email), so this is where they learn their
        // artwork needs to be sent separately — instead of walking away
        // believing it was sent, which is what happened on 25 Aug.
        droppedArtwork,
        // Stickers only, and null whenever Printavo was unreachable.
        checkout: result.checkout ?? null,
        payInPerson: result.payInPerson ?? null,
        payLess: result.payLess ?? null,
        // The server recognised this as a retry and created nothing.
        duplicate: Boolean(result.duplicate),
        /**
         * Whether this joined an existing Printavo contact or made a new one.
         * The API has always returned it; nothing has ever shown it. Only the
         * counter renders it — see lib/customer-record.ts.
         */
        customerRecord: result.printavo
          ? {
              created: Boolean(result.printavo.created),
              skipped: Boolean(result.printavo.skipped),
              matchedExistingCustomer: Boolean(
                result.printavo.matchedExistingCustomer
              ),
              createdCustomer: Boolean(result.printavo.createdCustomer),
            }
          : null,
        printavoCreated: Boolean(result.printavo?.created),
        /**
         * The SERVER's repriced figure, which is what Printavo bills.
         *
         * The route has always returned this and nothing has ever read it,
         * so the confirmation screen rendered the browser's total beside a
         * pay button carrying Printavo's. See QuoteConfirmation.serverPricing.
         */
        serverPricing:
          (result.quote as { pricing?: Record<string, number> } | undefined)
            ?.pricing ?? null,
        // The counter register (lib/kiosk-register.ts). The server only
        // returns one for a kiosk order, so the website never sees it.
        register: kiosk.enabled ? result.register ?? null : null,
      });

      setSubmittedProductId(selectedProductId);
      setQuoteSubmitted(true);

      /**
       * Only on the branch that actually succeeded. The route answers 502
       * when nothing reached the shop, and that path throws above rather
       * than arriving here — so this counts deliveries, and the server's own
       * QUOTE_SUBMITTED line (lib/submission-log.ts) counts attempts. The
       * two are meant to differ; the gap between them is the failure rate.
       */
      sendAnalyticsEvent({
        name: "submit_ok",
        flow: analyticsFlow,
        door:
          apparelQuote.specialOrder || signsQuote.specialOrder
            ? "special"
            : "priced",
      });

      // Google Ads "Gorilla quote request". Not at the counter, not for a
      // test identity, and not for a retry the server already had.
      if (
        !kiosk.enabled &&
        !result.duplicate &&
        !isTestIdentity(order.customer.email, `${order.customer.customerName} ${order.customer.company}`)
      ) {
        sendQuoteConversion();
      }

      // Bottom of the shop's funnel, sent now rather than when the tab
      // closes: a finished visit is the one most worth not losing.
      if (isTestIdentity(order.customer.email, `${order.customer.customerName} ${order.customer.company}`)) {
        suppressUsage();
      } else {
        recordUsageStep(analyticsFlow, "submitted");
        flushUsage();
      }

      /**
       * Remember the contact details for next time — contact fields only.
       *
       * toRememberedContact builds a fresh object from four named fields, so
       * handing it the whole customer record cannot leak notes, attribution
       * or the newsletter tick. Never at the kiosk: see the note beside
       * `offerRemembered`.
       */
      if (!kiosk.enabled) {
        const contact = toRememberedContact(order.customer);
        if (contact) rememberCustomer(contact);
      }
    } catch (error) {
      console.error(error);

      if (error instanceof Error && error.message.startsWith("UNDELIVERED:")) {
        const reference = error.message.slice("UNDELIVERED:".length);

        setSubmitError(
          `We could not deliver your request${
            reference ? ` (reference ${reference})` : ""
          }. Nothing was sent to the shop. Use "Copy Quote Details" below and email or call Gorilla Salem directly — please do not assume this went through.`
        );
      } else if (
        error instanceof Error &&
        error.message === "PAYLOAD_TOO_LARGE"
      ) {
        setSubmitError(
          `Your artwork is too large to send through this form (the limit is ${MAX_ATTACHED_ARTWORK_LABEL}). ` +
            "Remove the file and submit the quote without it — we'll email you to collect the artwork."
        );
      } else {
        setSubmitError(
          "Unable to submit your quote right now. Please try again in a moment."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function getQuoteDetailsText() {
    const quoteNumber = quoteConfirmation?.quoteNumber || "Pending";
    const submittedAt = quoteConfirmation?.receivedAt
      ? new Date(quoteConfirmation.receivedAt).toLocaleString()
      : "Just submitted";

    const customerSection = `CUSTOMER
Name: ${order.customer.customerName}
Company: ${order.customer.company || "N/A"}
Email: ${order.customer.email}
Phone: ${order.customer.phone || "N/A"}
Heard about us via: ${
      order.customer.heardAbout.length
        ? order.customer.heardAbout.join(", ")
        : "Not answered"
    }`;

    const timelineSection = `TIMELINE
Needed In Hand: ${order.production.needBy || "Not entered"}
Deadline Type: ${order.production.deadlineType}
Delivery: ${
      order.production.deliveryMethod === "Ship"
        ? `Ship to customer${order.production.shipZip ? ` (ZIP ${order.production.shipZip})` : ""}`
        : "Local pickup in Salem"
    }`;

    const estimatedInkCount = getEstimatedInkColorCount(
      artworkAnalysis,
      apparelQuote.garmentColor
    );

    // A dropped file must not be listed as "Uploaded" three lines under the
    // section saying it still needs to be sent — one record, one story.
    const orderFileWasDropped = Boolean(
      order.artwork.file &&
        quoteConfirmation?.droppedArtwork?.some(
          (file) => file.name === order.artwork.file?.name
        )
    );

    const artworkSection = `ARTWORK
File ${orderFileWasDropped ? "Chosen (NOT sent — see above)" : "Uploaded"}: ${order.artwork.file ? order.artwork.file.name : "No file uploaded"}
File Type: ${artworkAnalysis?.fileType || "N/A"}
File Size: ${artworkAnalysis?.fileSize || "N/A"}
Image Dimensions: ${artworkAnalysis?.dimensions || "N/A"}
Estimated Artwork Colors: ${artworkAnalysis?.estimatedColorCount || "N/A"}
Underbase White Added: ${
      isApparelSubmitted && apparelNeedsUnderbase ? "Yes (+1)" : "No"
    }
Suggested Ink Count: ${
      isApparelSubmitted && estimatedInkCount
        ? formatInkColorOption(estimatedInkCount)
        : "N/A"
    }`;

    const notesSection = `NOTES
${order.customer.notes || "No customer notes"}`;

    /**
     * The add-ons the customer ticked, in the customer's own record.
     *
     * The shop email and the Printavo note both carry "ADD-ONS THE CUSTOMER
     * ASKED FOR"; this text — the one record the CUSTOMER keeps and would
     * forward to say "you forgot my banner" — mentioned them nowhere. Empty
     * string when nothing was ticked, so the quotes that never touch the
     * strip read exactly as they always have.
     */
    /**
     * Artwork that did not travel with the quote — in the customer's own
     * record, whatever the flow. The record they copy or email is the thing
     * they consult later; a record that reads complete while a file was
     * dropped re-creates 25 Aug on paper.
     */
    const artworkGapSection = quoteConfirmation?.droppedArtwork?.length
      ? `

STILL NEEDED — YOUR ARTWORK
${quoteConfirmation.droppedArtwork
  .map(
    (file) =>
      `${file.name} (${formatBytes(file.size)}) did not travel with this quote — email it to quote@gorillasalem.com with the quote number. Nothing else is missing.`
  )
  .join("\n")}`
      : "";

    const addOnsSection =
      order.addOns.length || order.addOnsNote
        ? `

ADD-ONS REQUESTED
${order.addOns
            .map(
              (addOn) =>
                `${addOn.label}: ${
                  addOn.quoteRequired
                    ? "Quote by hand"
                    : `$${addOn.amount.toFixed(2)}`
                }`
            )
            .join("\n")}${
            order.addOnsNote ? `\nAlso asked about: ${order.addOnsNote}` : ""
          }
(Not included in the estimate above.)`
        : "";

    if (isSignsSubmitted) {
      const designBlocks = signsQuote.designs
        .map((design, index) => {
          const signProduct = getSignProduct(design.productId);
          const heading =
            signsQuote.designs.length > 1
              ? `DESIGN ${index + 1}`
              : "SIGNS DETAILS";

          return `${heading}
Product: ${signProduct.label}
Quantity: ${design.quantity.toLocaleString()}
Size: ${getSignSizeLabel(design)}
Material: ${design.material}
Finishing: ${design.finishing}
Sides: ${design.doubleSided ? "Double-sided" : "Single-sided"}
Artwork: ${
            design.templateId
              ? `Our "${getTemplate(design.templateId)?.name || design.templateId}" template — wording supplied, no file owed`
              : design.artwork.file?.name || "No file uploaded"
          }`;
        })
        .join("\n\n");

      /**
       * The shared ARTWORK section reads order.artwork.file, which for signs
       * holds whichever file was uploaded LAST — so a two-design quote copied
       * itself with one filename presented as THE artwork, and design 1's
       * file named nowhere. The same last-writer-wins slot behind the #63
       * artwork bug, reaching a different surface. Each design now names its
       * own file in its block above; the analysis fields are omitted on a
       * cart for the same reason the shop email omits them — they describe
       * one file, and repeating them under a section headed ARTWORK states
       * the last file's type and dimensions as fact about every design.
       */
      const signsArtworkSection =
        signsQuote.designs.length > 1
          ? `ARTWORK
Each design's file is listed with that design above.`
          : artworkSection;

      return `GORILLA SALEM ${
        submittedProductId === "banners"
          ? "BANNERS"
          : submittedProductId === "posters"
          ? "POSTERS"
          : "SIGNS"
      } QUOTE REQUEST

Quote Number: ${quoteNumber}
Submitted: ${submittedAt}

${customerSection}

${designBlocks}

${timelineSection}

ESTIMATE
${
  signsPriceable
    ? `${signsPricing.lines
        .filter((l) => l.amount !== 0)
        .map((l) => `${l.label}: $${l.amount.toFixed(2)}`)
        .join("\n")}
Estimated ${SALES_TAX.label}: $${getSignsTotals(signsPricing).estimatedTax.toFixed(2)}
Estimated Total: $${getSignsTotals(signsPricing).estimatedTotal.toFixed(2)}${
        // One design only — across a cart this is an average of unlike
        // things and names a price no sign in the order actually costs.
        signsPricing.designs.length === 1 && signsPricing.quantity > 1
          ? `\nEstimated Each: $${signsPricing.unitPrice.toFixed(2)}`
          : ""
      }
${signsPricing.note}`
    : signsPricing.reason ||
      "Priced by hand. Gorilla Salem will reply with the price."
}${addOnsSection}${artworkGapSection}

${signsArtworkSection}

${notesSection}

This is a quote request. Gorilla Salem will confirm pricing, timeline, and artwork readiness before production starts.`;
    }

    if (isPaperSubmitted) {
      return `GORILLA SALEM PAPER PRINTING QUOTE REQUEST

Quote Number: ${quoteNumber}
Submitted: ${submittedAt}

${customerSection}

PAPER DETAILS
${describePaperSpec(paperSpec).join("\n")}

${timelineSection}

ESTIMATE
${
  paperListedPrice === null
    ? "Priced by hand. Gorilla Salem will reply with the price."
    : `Listed price: ${formatPaperPrice(paperListedPrice)}.${
        paperShipping.ok ? ` ${paperShipping.note}.` : " Shipping added at cost."
      } Estimated ${SALES_TAX.label}: ${formatPaperPrice(estimateSalesTax(paperListedPrice))}. Not charged until Gorilla Salem confirms it.`
}${addOnsSection}${artworkGapSection}

${artworkSection}

${notesSection}

This is a quote request, not an invoice. Gorilla Salem will confirm pricing, timeline, and artwork readiness before production starts.`;
    }

    if (isApparelSubmitted) {
      return `GORILLA SALEM APPAREL QUOTE REQUEST

Quote Number: ${quoteNumber}
Submitted: ${submittedAt}

${customerSection}

APPAREL DETAILS
Product: T-Shirts & Apparel
Garment Type: ${apparelQuote.garmentType}
Quantity: ${(apparelPricing.lines.length > 1
        ? apparelPricing.quantity
        : apparelQuote.quantity
      ).toLocaleString()}${
        // The request flow asks three questions: garment, count, and a free
        // notes box. Colour, locations and ink are form DEFAULTS there —
        // nobody answered them — and the notes are the request itself, so
        // this record carries the notes and not the defaults. The
        // configurator's copy still prints every field it actually asked.
        isApparelRequest
          ? `
Your Request: ${apparelQuote.specialOrderNotes.trim() || "Not provided"}`
          : // The customer's own record describes the garment and never
            // sources it. This block used to print a whole vendor section —
            // supplier name, style number, stock code, and the blank's cost
            // with the pricing method named outright — into the text a
            // customer copies and forwards. Ordering details are the shop's
            // business: they ride the supplier block into the Printavo
            // internal note, nowhere customer-reachable.
            `
Garment: ${selectedGarmentLabel || apparelQuote.garmentType}
Garment Color: ${apparelQuote.garmentColor}${
        // Every garment on a cart. Without it this record named the first
        // one and silently dropped the rest — the same way the estimate bar
        // did, and the shop pastes this into Printavo and into emails.
        apparelPricing.lines.length > 1
          ? `
All Garments: ${describeGarmentLines(apparelPricing.lines)}`
          : ""
      }
${apparelIsEmbroidery ? "Location" : "Print Locations"}: ${apparelQuote.printLocations.join(", ")}
${apparelIsEmbroidery ? "Decoration" : apparelIsDtf ? "Print" : "Ink Colors"}: ${describePrint(apparelQuote)}${
        // On a cart the sizes ride WITH each garment on the All Garments
        // line above, because every garment has its own grid now. A second
        // "Size Breakdown:" naming only the first one reads as the whole
        // order's and is how a customer forwards half their sizes to us.
        apparelPricing.lines.length > 1
          ? ""
          : `
Size Breakdown: ${apparelQuote.sizeBreakdown || "Not entered yet"}`
      }`
      }

${timelineSection}

ESTIMATE
${
        apparelQuote.specialOrder
          ? // What the payload says. The breakdown below is printing and
            // screens over a garment the catalogue could not price, and
            // copying it out gave the customer a number the shop never saw.
            "Special order — priced by hand by Gorilla Salem. We reply with your price."
          : isHoodieSpecial
          ? `${HOODIE_SPECIAL.name}: ${apparelPricing.quantity} x $${apparelPricing.unitPrice.toFixed(
              2
            )} = $${apparelPricing.total.toFixed(2)}
Printing and setup: included in the flat rate.`
          : unpricedGarment
          ? "Price to be confirmed. Gorilla Salem will reply with your full price."
          : `Estimated Apparel Total: $${apparelPricing.total.toFixed(2)}
Estimated Each: $${apparelPricing.unitPrice.toFixed(2)}
Garments: $${apparelPricing.garmentTotal.toFixed(2)}
${apparelIsEmbroidery ? "Embroidery" : "Printing"}: $${apparelPricing.printTotal.toFixed(2)}
${
              apparelIsEmbroidery
                ? `Digitizing: $${apparelPricing.setupTotal.toFixed(2)}
${digitizingNote(apparelQuote)}`
                : `${apparelIsDtf ? "DTF Setup" : "Setup / Screens"}: $${apparelPricing.setupTotal.toFixed(2)}${
                    (apparelPricing.inkChangeTotal ?? 0) > 0
                      ? `\nInk Changes: $${(apparelPricing.inkChangeTotal ?? 0).toFixed(2)}`
                      : ""
                  }`
            }
Locations: ${apparelQuote.printLocations.length}
${
              // The whole quote's footing, not the first garment's — a cart
              // can be exact on the tees and assumed on the hoodies, and
              // the customer's own copy has to say which.
              isOneSize(chosenSsColor)
                ? describeAssumedMix(chosenSsColor)
                : quoteSizeBasis.basis === "exact"
                ? "Priced from your sizes."
                : quoteSizeBasis.basis === "mixed"
                ? `Priced from your sizes, except ${quoteSizeBasis.assumedGarments.join(
                    " and "
                  )}. ${describeAssumedMix()} Enter those sizes and this becomes exact.`
                : describeEstimateSizes(chosenSsColor)
            }
Pricing Note: Final pricing reviewed by Gorilla Salem.`
      }${addOnsSection}${artworkGapSection}

${artworkSection}

${notesSection}

This is an estimate request, not a final invoice. Gorilla Salem will confirm pricing, timeline, and artwork readiness before production starts.`;
    }

    return `GORILLA SALEM STICKER QUOTE REQUEST

Quote Number: ${quoteNumber}
Submitted: ${submittedAt}

${customerSection}

STICKER DETAILS
Product: Custom Stickers
Designs: ${order.items.length}
${order.items
      .map((item, index) =>
        [
          order.items.length > 1 ? `--- Design ${index + 1} ---` : null,
          `Quantity: ${item.quantity.toLocaleString()}`,
          `Size: ${item.size}`,
          `Shape: ${item.shape}`,
          `Sticker Type: ${item.material}`,
          `Art Placement: ${item.artScale}% size, ${item.artMargin}% ${
            item.shape === "Die Cut" ? "cut border" : "margin"
          }`,
          `Magenta Cut Line: ${
            item.magentaCutLine ? "Yes — art includes a magenta cut line" : "No"
          }`,
          `Artwork File: ${item.artwork.file?.name || "No file uploaded"}`,
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n")}

${timelineSection}

ESTIMATE
Stickers: $${order.pricing.stickerPrice.toFixed(2)}
Setup: $${order.pricing.setupPrice.toFixed(2)}${
      order.items.length > 1
        ? ` ($${STICKER_SETUP_FEE} first design + $${STICKER_SETUP_FEE_ADDITIONAL.toFixed(2)} x ${order.items.length - 1})`
        : ""
    }
Shipping: ${
      order.pricing.shippingPrice > 0
        ? `$${order.pricing.shippingPrice.toFixed(2)}`
        : "Free (local pickup)"
    }
Estimated ${SALES_TAX.label}: $${getStickerTotals(order.pricing).estimatedTax.toFixed(2)}
Estimated Total: $${getStickerTotals(order.pricing).estimatedTotal.toFixed(2)}${
      order.items.length === 1
        ? `\nEstimated Each: $${unitPrice.toFixed(2)} per sticker`
        : ""
    }${addOnsSection}${artworkGapSection}

${artworkSection}

${notesSection}

This is an estimate, not a final invoice. Gorilla Salem will confirm pricing, timeline, and artwork readiness before production starts.`;
  }

  async function copyQuoteDetails() {
    try {
      await navigator.clipboard.writeText(getQuoteDetailsText());
      setCopyStatus("copied");
      setTimeout(() => setCopyStatus("idle"), 2500);
    } catch (error) {
      console.error(error);
      setCopyStatus("error");
      setTimeout(() => setCopyStatus("idle"), 4000);
    }
  }

  function getEmailQuoteLink() {
    const quoteNumber = quoteConfirmation?.quoteNumber || "Gorilla Salem Quote";
    const subject = encodeURIComponent(`Gorilla Salem Quote Request ${quoteNumber}`);
    const body = encodeURIComponent(getQuoteDetailsText());

    return `https://mail.google.com/mail/?view=cm&fs=1&to=quote@gorillasalem.com&su=${subject}&body=${body}`;
  }

  function startNewQuote() {
    // A NEW order, so a new key. Reusing it would make the next order look
    // like a retry of the last one and be refused as a duplicate — which is
    // the failure mode that matters most here, since it silently drops an
    // order rather than duplicating one.
    submissionKeyRef.current = newSubmissionKey();
    setPayMethod("online");

    if (artworkPreview) {
      URL.revokeObjectURL(artworkPreview);
    }

    // Every design's preview, not just the last one touched. Starting a new
    // quote used to strand one object URL per design for the life of the tab.
    // (CART-PLAN bug 2.)
    Object.values(itemPreviews).forEach((url) => URL.revokeObjectURL(url));
    // Knockouts hold an object URL each, on exactly the same terms.
    Object.values(itemKnockouts).forEach((knockout) =>
      URL.revokeObjectURL(knockout.previewUrl)
    );
    setItemPreviews({});
    setItemAnalyses({});
    setItemKnockouts({});
    setItemKnockoutErrors({});
    setKnockoutWanted({});

    // A fresh item, not the one baked into defaultOrder at import time —
    // reusing it would hand every reset order the same design id, and ids are
    // what submit keys artwork parts on.
    // Signs are a cart too now, and their previews leak on exactly the same
    // terms — one stranded object URL per design, for the life of the tab.
    Object.values(signsDesignPreviews).forEach((url) =>
      URL.revokeObjectURL(url)
    );
    setSignsDesignPreviews({});

    setOrder({ ...defaultOrder, items: [createStickerItem()] });
    setApparelQuoteState(defaultApparelQuote);
    setPaperSpec(defaultPaperSpec());
    // A fresh design, for the same reason as the sticker item above: reusing
    // the one baked in at import time hands every reset quote the same design
    // id, and the preview map is keyed on it. That is how a new customer ends
    // up looking at the last one's artwork.
    setLargeFormatQuotes({
      banners: createSignsQuote("banners"),
      signs: createSignsQuote("signs"),
      posters: createSignsQuote("posters"),
    });
    setSelectedProductId("stickers");
    setSubmittedProductId("stickers");
    setArtworkPreview(null);
    removeBackArtwork();
    paperProof.reset();
    setArtworkAnalysis(null);
    setSizeQuantities({});
    setQuoteConfirmation(null);
    setQuoteSubmitted(false);
    setIsSubmitting(false);
    setSubmitError(null);
    setShowFieldErrors(false);
    setCopyStatus("idle");
    setCurrentStepId("product");
    setVisitedStepIds(["product"]);
    setStepScrollToken(0);
    // A fresh quote is a fresh chance to abandon one.
    leadSentRef.current = false;
  }

  // Price per sticker, excluding shipping — shipping is shown as its own line.
  // Guarded, because quantity is no longer clamped in state — an empty box is
  // genuinely 0 now, and dividing by it renders "$Infinity each".
  /**
   * What one sticker of a given design costs.
   *
   * That design's material plus its OWN share of setup — the first design
   * carries $25 and each later one $12.50, which is exactly what that design
   * added to the bill. Dividing the whole cart's setup across one design's
   * quantity would make design 1 look dearer every time another was added.
   */
  function getItemUnitPrice(item: (typeof order.items)[number]) {
    // On the sticker deal the per-sticker figure is the deal's, setup included.
    if (order.deal === STICKER_DEAL.id && !stickerDealLiveProblem) {
      return STICKER_DEAL_UNIT;
    }
    const index = order.items.findIndex((entry) => entry.id === item.id);
    const share = index === 0 ? STICKER_SETUP_FEE : STICKER_SETUP_FEE_ADDITIONAL;

    const material = getStickerMaterialPrice(
      snapQuantity(item.quantity),
      item.material,
      item.size,
      { widthInches: item.widthInches, heightInches: item.heightInches },
      item.shape,
      // Net of a discount code, like every other figure on the page — the
      // sticky bar read $0.78 while this card still said $0.85.
      order.discount ?? null
    );

    return (material + applyDiscountToUnit(share, order.discount ?? null)) / Math.max(1, item.quantity);
  }

  const unitPrice = getItemUnitPrice(order.items[0]);
  const currentValidationErrors = getCurrentValidationErrors();
  // Every flow now routes through getCurrentValidationErrors(), which returns
  // the sticker rules for stickers, so one check covers all three.
  const readyToSubmit = currentValidationErrors.length === 0;

  // Recomputed from live state every render, so a field stops being marked the
  // moment it becomes valid — fixing one box does not require another submit
  // to find out it was accepted.
  const liveFieldErrors = getCurrentFieldErrors();
  const fieldErrors: FieldErrors = showFieldErrors ? liveFieldErrors : {};

  // The step bar reads the LIVE errors, not the marked ones. Marking is gated
  // on a submit attempt so nobody is met with red before they have typed
  // anything, but completion is a fact about the order and is true either
  // way — a step must stop claiming to be done the moment a box is emptied.
  const errorStepIds = getStepsWithErrors(liveFieldErrors);

  // Per-design marks. The flat map above reports the FIRST broken design, which
  // is what submit jumps to; this is what lets each card mark its own boxes so
  // a customer with three designs can see which one is short.
  const itemFieldErrors: Record<string, ItemFieldErrors> = showFieldErrors
    ? Object.fromEntries(
        order.items.map((item) => [item.id, getItemFieldErrors(item)])
      )
    : {};

  const step = getStep(currentStepId);
  const flowLabel = isPaperSelected && paperListedPrice !== null
    ? "Instant price"
    : isPaperSelected || isApparelRequest
    ? "Quoted by hand"
    : isApparelSelected && (teeDeal || isHoodieSpecial)
    ? "Pay in full"
    : isApparelSelected
    ? "Manual quote"
    : isSignsSelected
    ? "Quote request"
    : "Sticker estimate";

  if (quoteSubmitted) {
    return (
      <QuoteConfirmationScreen
        quoteConfirmation={quoteConfirmation}
        order={order}
        isPaperSubmitted={isPaperSubmitted}
        paperSpec={paperSpec}
        isApparelSubmitted={isApparelSubmitted}
        isApparelRequest={isApparelRequest}
        apparelEstimateBasis={apparelEstimateBasis}
        isSignsSubmitted={isSignsSubmitted}
        signsQuote={signsQuote}
        signsTotal={signsPriceable ? signsPricing.total : null}
        // Named on the screen with the pay button, not only in the
        // shop's email. See the prop's note in QuoteConfirmation.
        signsMinimumApplied={signsPricing.minimumApplied}
        signsFeeTotal={signsPricing.feeTotal}
        signsSaving={signsBankSaving(signsPricing)}
        apparelQuote={apparelQuote}
        selectedGarmentLabel={selectedGarmentLabel}
        // The special names its own blank; the regular selection may be a tee.
        selectedSsColor={isHoodieSpecial ? hoodieSpecialPhoto : selectedSsColor}
        catalogStyle={
          isHoodieSpecial
            ? HOODIE_SPECIAL.catalogStyle
            : chosenSsProduct?.catalogStyle
        }
        garmentLines={apparelPricing.lines}
        apparelEach={apparelEach}
        apparelPricing={apparelPricing}
        unpricedGarment={unpricedGarment}
        unitPrice={unitPrice}
        copyStatus={copyStatus}
        emailHref={getEmailQuoteLink()}
        onCopy={copyQuoteDetails}
        onStartNew={startNewQuote}
        onBackToBuilder={() => setQuoteSubmitted(false)}
      />
    );
  }

  // The live proof and the running summary are reference, not a step: they
  // stay pinned beside every step that can change them. Built once here rather
  // than inline, because the review step needs the same two cards in a
  // different column and duplicating the three-way flow ternary is how the
  // two copies drift apart.
  const previewCard = isPaperSelected ? (
    paperProof.supported ? (
      // The proof: the customer's art with the cut line, bleed and safe area
      // drawn over it (features/paper/PaperProofCard.tsx). On the artwork step
      // a phone shows its own copy under the upload box, so this one waits
      // for the wide layout there, where it sits beside the step.
      <div className={currentStepId === "artwork" ? "hidden lg:block" : undefined}>
        <PaperProofCard model={paperProof} compact={currentStepId === "review"} />
      </div>
    ) : (
    // No proof frame for this size: the print file is checked by hand. Show
    // what was chosen and the file they sent, nothing drawn on their behalf.
    <div className="border border-[var(--rule)] bg-[var(--paper)] p-6">
      <p className="eyebrow">Your request</p>

      <h3 className="mt-2 text-head font-bold tracking-display">
        {paperSpec.quantity.toLocaleString()} ×{" "}
        {paperProductById(paperSpec.productId)?.label ?? "Paper"}
      </h3>

      {artworkPreview ? (
        // A blob: URL from the customer's own file, which next/image cannot
        // optimise; the same reason the apparel request preview is a plain img.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artworkPreview}
          alt="Your uploaded artwork"
          className="mt-5 max-h-64 w-full border border-[var(--rule)] bg-[var(--shirt-blank)] object-contain p-4"
        />
      ) : (
        <p className="mt-5 border border-[var(--rule)] border-l-4 border-l-[var(--rule)] bg-[var(--shirt-blank)] p-4 text-fine font-medium text-[var(--ink-muted)]">
          No artwork yet — that is fine. Send the request and we will sort the
          file out together.
        </p>
      )}
    </div>
    )
  ) : isSignsSelected ? (
    // One proof per design. Showing a single frame for a three-design quote
    // would be showing one of them and implying it was all of them.
    <div className="space-y-6">
      {signsQuote.designs.map((design, index) => (
        <SignsPreviewCard
          key={design.id}
          design={design}
          artworkPreview={signsDesignPreviews[design.id] || null}
          label={
            signsQuote.designs.length > 1
              ? `Digital Proof · Design ${index + 1} of ${signsQuote.designs.length}`
              : null
          }
        />
      ))}
    </div>
  ) : isApparelRequest ? (
    // ApparelPreview draws a garment mock from the S&S colour and image. On a
    // hand-quote request none of that has been chosen, so it would be drawing
    // a shirt nobody specified. Show the file they actually sent instead.
    <div className="border border-[var(--rule)] bg-[var(--paper)] p-6">
      <p className="eyebrow">Your request</p>

      <h3 className="mt-2 text-head font-bold tracking-display">
        {apparelQuote.quantity > 0
          ? `${apparelQuote.quantity} × ${apparelQuote.garmentType}`
          : apparelQuote.garmentType}
      </h3>

      {artworkPreview ? (
        <img
          src={artworkPreview}
          alt="Your uploaded artwork"
          className="mt-5 max-h-64 w-full border border-[var(--rule)] bg-[var(--shirt-blank)] object-contain p-4"
        />
      ) : (
        <p className="mt-5 border border-[var(--rule)] border-l-4 border-l-[var(--rule)] bg-[var(--shirt-blank)] p-4 text-fine font-medium text-[var(--ink-muted)]">
          No artwork yet — that is fine for apparel. Send the request and we
          will sort the file out together.
        </p>
      )}
    </div>
  ) : isHoodieSpecial ? (
    // The special's own blank, drawn in the special's swatch colour (the
    // Cutter & Buck hoodie has no S&S photo). Never the regular builder's
    // selection, which may be a tee.
    <ApparelPreview
      artworkPreview={artworkPreview}
      garmentType={selectedGarmentLabel}
      garmentColor={apparelQuote.garmentColor}
      // The special's own mannequin photos, front and back, same-origin so the
      // compositor can draw on them (lib/hoodie-special.ts).
      garmentImage={hoodieSpecialPhotos(apparelQuote.garmentColor)?.front ?? null}
      garmentBackImage={hoodieSpecialPhotos(apparelQuote.garmentColor)?.back ?? null}
      showBothSides
      backArtworkPreview={backArtwork?.previewUrl ?? null}
      garmentColorHex={
        HOODIE_SPECIAL.colors.find(
          (color) => color.name === apparelQuote.garmentColor
        )?.hex
      }
      catalogStyle={HOODIE_SPECIAL.catalogStyle}
      printLocations={apparelQuote.printLocations}
      inkColors={describePrint(apparelQuote)}
      quantity={apparelQuote.quantity}
    />
  ) : isApparelSelected ? (
    <ApparelPreview
      artworkPreview={artworkPreview}
      garmentType={selectedGarmentLabel}
      garmentColor={selectedSsColor?.colorName || apparelQuote.garmentColor}
      garmentImage={selectedGarmentPhotoSrc}
      garmentBackImage={selectedGarmentBackPhotoSrc}
      garmentColorHex={selectedSsColor?.colorHex}
      catalogStyle={selectedSsProduct?.catalogStyle}
      printLocations={apparelQuote.printLocations}
      inkColors={describePrint(apparelQuote)}
      quantity={apparelQuote.quantity}
    />
  ) : (
    // One live proof per design. Showing only the first design's proof beside
    // a two-design cart is worse than showing none: the art placement sliders
    // on it edit that design, so a customer adjusting "the preview" would be
    // changing a design they are not looking at.
    <div className="space-y-6">
      {order.items.map((item, index) => (
        <div key={item.id}>
          {order.items.length > 1 && (
            <p className="spec mb-2 text-spec uppercase tracking-eyebrow text-[var(--ink-muted)]">
              Design {String(index + 1).padStart(2, "0")} /{" "}
              {String(order.items.length).padStart(2, "0")}
            </p>
          )}

          <DecalPreviewCard
            artworkPreview={getEffectivePreview(item.id)}
            product={item}
            production={order.production}
            unitPrice={getItemUnitPrice(item)}
            onUpdateProduct={(updates) => updateItem(updates, item.id)}
          />
        </div>
      ))}
    </div>
  );

  const summaryCard = isPaperSelected ? (
    <div className="border border-[var(--rule)] bg-[var(--paper)] p-6">
      <p className="eyebrow">What we&rsquo;ll quote</p>

      <dl className="mt-4 space-y-3 text-fine">
        {describePaperSpec({ ...paperSpec, notes: "" }).map((entry) => {
          const at = entry.indexOf(": ");

          return (
            <div
              key={entry}
              className="flex justify-between gap-4 border-b border-[var(--rule)] pb-3"
            >
              <dt className="font-medium text-[var(--ink-muted)]">
                {entry.slice(0, at)}
              </dt>
              <dd className="text-right font-bold text-[var(--ink-black)]">
                {entry.slice(at + 2)}
              </dd>
            </div>
          );
        })}

        <div className="flex justify-between gap-4">
          <dt className="font-medium text-[var(--ink-muted)]">Price</dt>
          <dd className="text-right font-bold text-[var(--ink-black)]">
            {paperListedPrice === null
              ? "Quoted by hand"
              : `${formatPaperPrice(paperListedPrice)} · not charged until we confirm`}
          </dd>
        </div>

        {paperListedPrice !== null && (
          <div className="flex justify-between gap-4">
            <dt className="font-medium text-[var(--ink-muted)]">Shipping</dt>
            <dd className="text-right font-bold text-[var(--ink-black)]">
              {paperShipping.ok
                ? `${formatPaperPrice(paperShipping.price)} · at our cost`
                : "Added at our cost"}
            </dd>
          </div>
        )}

        {paperListedPrice !== null && (
          <div className="flex justify-between gap-4">
            <dt className="font-medium text-[var(--ink-muted)]">{SALES_TAX.label}</dt>
            <dd className="text-right font-bold text-[var(--ink-black)]">
              {formatPaperPrice(estimateSalesTax(paperListedPrice))}
            </dd>
          </div>
        )}
      </dl>
    </div>
  ) : isSignsSelected ? (
    <SignsSummaryCard
      signsQuote={signsQuote}
      production={order.production}
      /**
       * A special order has no price to show, so the card is handed a
       * quote that says so rather than being asked to know about the
       * escape itself. `priceable: false` is a state it already renders —
       * "Priced by hand" — and reusing it keeps ONE way of saying that.
       */
      pricing={
        signsPriceable
          ? signsPricing
          : {
              ...signsPricing,
              priceable: false,
              reason:
                "Special order — Gorilla Salem will price this by hand and reply.",
            }
      }
    />
  ) : isApparelRequest ? (
    // ApparelSummaryCard is a price breakdown. There is no price here, and a
    // breakdown of zeros reads as a bug rather than as "we'll tell you".
    <div className="border border-[var(--rule)] bg-[var(--paper)] p-6">
      <p className="eyebrow">What we&rsquo;ll quote</p>

      <dl className="mt-4 space-y-3 text-fine">
        <div className="flex justify-between gap-4 border-b border-[var(--rule)] pb-3">
          <dt className="font-medium text-[var(--ink-muted)]">Garment</dt>
          <dd className="font-bold text-[var(--ink-black)]">
            {apparelQuote.garmentType}
          </dd>
        </div>

        <div className="flex justify-between gap-4 border-b border-[var(--rule)] pb-3">
          <dt className="font-medium text-[var(--ink-muted)]">Roughly</dt>
          <dd className="spec font-bold text-[var(--ink-black)]">
            {apparelQuote.quantity > 0 ? apparelQuote.quantity : "—"}
          </dd>
        </div>

        <div className="flex justify-between gap-4">
          <dt className="font-medium text-[var(--ink-muted)]">Price</dt>
          <dd className="font-bold text-[var(--ink-black)]">Quoted by hand</dd>
        </div>
      </dl>

      {apparelQuote.specialOrderNotes.trim() && (
        <p className="mt-4 whitespace-pre-wrap border-t border-[var(--rule)] pt-4 text-fine text-[var(--ink-muted)]">
          {apparelQuote.specialOrderNotes}
        </p>
      )}
    </div>
  ) : isApparelSelected ? (
    <ApparelSummaryCard
      apparelQuote={apparelQuote}
      garmentColor={chosenSsColor}
      apparelPricing={apparelPricing}
      unpricedGarment={unpricedGarment}
      apparelEstimateBasis={apparelEstimateBasis}
      artworkAnalysis={artworkAnalysis}
      garmentLines={apparelPricing.lines}
      apparelEach={apparelEach}
      underbase={apparelNeedsUnderbase && !isHoodieSpecial}
      flatRate={
        teeDeal
          ? {
              name: teeDeal.name,
              unitPrice: teeDeal.unitPrice,
              sides: "one front print",
              unit: "tees",
              note: `Fixed price for exactly ${teeDeal.quantity} tees, no setup fee. Color and sizes don\u2019t change it.`,
            }
          : isHoodieSpecial
          ? {
              name: HOODIE_SPECIAL.name,
              unitPrice: hoodieSpecialUnitPrice(apparelQuote.printLocations),
              sides:
                hoodieSpecialSides(apparelQuote.printLocations) === "frontAndBack"
                  ? "front and back"
                  : "front print",
            }
          : undefined
      }
    />
  ) : (
    <OrderSummary order={order} />
  );

  /**
   * Choosing a product. Extracted because the large-format band selects the
   * same way the cards do, and the brief's own acceptance criterion is that
   * selecting Banners produces the identical downstream state it did before.
   * Two copies of this would be two chances for that to stop being true.
   */
  function selectProduct(product: ProductCategory) {
    setSelectedProductId(product.id);
    updateItem({ type: product.title });

    // The id, never the title. "Yard signs, rigid signs & more" is copy that
    // changes; `signs` is the thing being counted.
    const chosenFlow = flowForProduct(product.id);
    sendAnalyticsEvent({ name: "product_selected", flow: chosenFlow });
    // The shop's own funnel (lib/usage-beacon.ts): the top of it.
    recordUsageStep(chosenFlow, "product_chosen");

    // Apparel is a hand-quote request, not the configurator. Pinning
    // specialOrder here routes it down the path that already exists for
    // "priced by hand": no online estimate, quoteRequired on the payload,
    // and — because that payload carries garmentType and supplier — never
    // classified as a sticker order, which is the only flow that self-bills.
    if (product.status === "request" && product.id === "apparel") {
      setApparelQuoteState((current) => ({ ...current, specialOrder: true }));
    }

    // Errors belong to the flow that produced them. Without this, failing
    // submit on stickers and then switching to signs carried the red marks
    // across to a form the customer had not tried to submit yet.
    setShowFieldErrors(false);
  }

  /**
   * The landing-page ad's button: T-Shirts & Apparel, the special started,
   * and straight on to its builder on the details step. Exactly what a
   * customer gets by picking apparel, continuing and pressing the special's
   * own button, so the quote it builds is the same one PR 224 prices.
   */
  function startHoodieSpecialFromAd() {
    const apparel = productCategories.find((product) => product.id === "apparel");
    if (!apparel || apparel.status !== "active") return;
    selectProduct(apparel);
    startHoodieSpecial();
    goToStep("details", "apparel");
  }

  /**
   * The upsell and lower-cost rows for the order as it stands
   * (lib/order-offers.ts). Each builder is handed the estimate bar's own
   * figure and returns nothing if it cannot reproduce it. Paper has none: its
   * builder already prints the price of every quantity side by side.
   */
  const offerRows: OfferRow[] =
    (kiosk.enabled && kiosk.layout === "pro") || !estimateBar.priceable
      ? []
      : isApparelSelected
      ? isHoodieSpecial || teeDeal
        ? []
        : apparelOffers(
            {
              quote: apparelQuote,
              product: chosenSsProduct,
              color: chosenSsColor,
              sizes: apparelEstimateBasis === "exact" ? sizeQuantities : null,
              extraLines: quotedExtraLines,
              products: ssProducts,
              needBy: order.production.needBy,
              lane: turnaroundLane,
            },
            estimateBar.total
          )
      : isSignsSelected
      ? signsOffers(
          {
            designs: signsQuote.designs,
            needBy: order.production.needBy,
            lane: turnaroundLane,
          },
          estimateBar.total
        )
      : isPaperSelected
      ? []
      : stickerOffers(
          {
            items: order.items,
            deliveryMethod: order.production.deliveryMethod,
            shipZip: order.production.shipZip,
            discount: order.discount,
            deal: order.deal,
          },
          estimateBar.total
        );

  /**
   * The ad shows on step 1 while the special is open on Salem's clock (the
   * same rule that hides the apparel step's button after its last day),
   * only while apparel is the live configurator the special lives in, and
   * not over a reorder the customer came back for.
   */
  const showHoodieSpecialAd =
    hoodieSpecialOpen && !apparelIsRequestFlow && !reorderPrefilled;

  const stepHeading = (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="eyebrow">{step.label}</p>

        <h2
          // Names the group that wraps all three options below. Only on the
          // product step: this heading is shared with every other step.
          id={currentStepId === "product" ? "product-heading" : undefined}
          // Focus target for step changes (the effect on stepScrollToken).
          // tabIndex -1: programmatically focusable, never in the tab order.
          data-step-heading
          tabIndex={-1}
          className="mt-2 text-head font-bold tracking-display text-[var(--ink-black)]"
        >
          {currentStepId === "details"
            ? isPaperSelected
              ? "Choose your paper options"
              : isQuoteFirst
              ? "Tell us what you want"
              : isApparelRequest
              ? "What do you need printed?"
              : isApparelSelected
              ? "Build your apparel quote"
              : isSignsSelected
              ? // Familied since the hard split: a customer on the Vinyl
                // Banners card was still headed "Build your signs quote" —
                // the one surface the split missed, found on the mobile
                // sweep. The pipelines share this machinery on purpose; the
                // words must not admit it.
                signsFamily === "banners"
                ? "Build your banner quote"
                : signsFamily === "posters"
                ? "Build your poster quote"
                : "Build your signs quote"
              : "Choose your sticker details"
            : step.title}
        </h2>

        <p className="mt-2 max-w-xl text-fine text-[var(--ink-muted)]">
          {/* The stock details blurb promises size options, which the apparel
              request flow does not collect. Naming fields that are not on the
              screen is how a form starts feeling broken. */}
          {currentStepId === "details" && isApparelRequest
            ? "Enough for us to price it by hand, and when you need it."
            : currentStepId === "details" && isPaperSelected
            ? "Product, quantity and delivery, and when you need it. Prices show as you choose."
            : step.blurb}
        </p>
      </div>

      {currentStepId !== "product" && (
        <div className="spec shrink-0 border border-[var(--rule)] bg-[var(--paper)] px-4 py-2 text-spec text-[var(--ink-muted)]">
          {flowLabel}
        </div>
      )}
    </div>
  );

  /*
   * The four working panels, lifted out of the stepped layout so the Pro
   * Desk (app/kiosk/pro) can lay them all out on one screen. The stepped
   * website renders each one exactly where it always did; nothing inside
   * them changed. ONE copy of each, so the two layouts cannot drift.
   */
  const detailsPanel = (
    <>
              {isSignsSelected ? (
                <>
                  {/* One card per design, all expanded — the same shape the
                      sticker cart uses. DesignCard renders nothing but its
                      children when there is only one, so a single-design quote
                      looks exactly as it did. */}
                  {signsQuote.designs.map((design, index) => (
                    <DesignCard
                      key={design.id}
                      index={index}
                      total={signsQuote.designs.length}
                      onRemove={() => removeSignsDesign(design.id)}
                    >
                      <div className="space-y-8">
                        <SignsBuilder
                          design={design}
                          family={signsFamily}
                          fieldErrors={
                            signsQuote.designs.length > 1
                              ? signsDesignFieldErrors[design.id] || {}
                              : fieldErrors
                          }
                          onUpdate={(updates) =>
                            updateSignsDesign(updates, design.id)
                          }
                          onSelectProduct={(productId) =>
                            handleSignProductSelect(productId, design.id)
                          }
                        />

                        {/* Sits on the details step, with the rest of what the
                            sign IS. The artwork step then either takes an
                            upload or shows that the template already covers
                            it. */}
                        <TemplateDesigner
                          productId={design.productId}
                          templateId={design.templateId}
                          values={design.templateText}
                          errors={signsTemplateTextErrors[design.id] || {}}
                          onSelectTemplate={(templateId) =>
                            updateSignsDesign(
                              {
                                templateId,
                                // Starting a different template must not carry
                                // the previous one's words into fields that do
                                // not exist on it.
                                templateText: {},
                              },
                              design.id
                            )
                          }
                          onChangeText={(fieldId, value) =>
                            updateSignsDesign(
                              {
                                templateText: {
                                  ...design.templateText,
                                  [fieldId]: value,
                                },
                              },
                              design.id
                            )
                          }
                        />
                      </div>
                    </DesignCard>
                  ))}

                  <button
                    type="button"
                    onClick={addSignsDesign}
                    className={[
                      "min-h-[44px] w-full cursor-pointer border border-dashed border-[var(--rule)]",
                      "bg-[var(--shirt-blank)] px-4 py-3 text-fine font-bold text-[var(--ink-black)]",
                      "transition-colors duration-[120ms] ease-linear",
                      "hover:border-[var(--ink-black)] hover:bg-white",
                      "active:translate-x-[2px] active:translate-y-[2px]",
                    ].join(" ")}
                  >
                    {/* The family's own noun: the poster page said "sign"
                        (Gabe, 2026-12-08: "fix the wording"). */}
                    + Add another{" "}
                    {signsFamily === "posters" ? "poster" : "sign"}
                    <span className="ml-2 font-normal text-[var(--ink-muted)]">
                      adds ${signsPricingConfig.setupFee} setup
                    </span>
                  </button>

                  {/* Once, not per design: the escape is about the ORDER.
                      A cart where one design bills and another does not
                      would raise a link for part of an order. */}
                  <SpecialOrderEscape
                    idPrefix="signs-special-order"
                    checked={Boolean(signsQuote.specialOrder)}
                    notes={signsQuote.specialOrderNotes || ""}
                    examples="A material we don't list (acrylic, aluminium, mesh), a size the form won't take, mounting or finishing that isn't here, or anything custom."
                    placeholder="e.g. clear acrylic, 6 x 7 inches, with a second matching piece to go over it"
                    consequence="Heads up: special orders don't get an online price or a payment link. Everything you filled in above still comes through — Gorilla Salem will price it and reply."
                    error={fieldErrors.specialOrderNotes}
                    onChange={(updates) =>
                      setSignsQuote((quote) => ({ ...quote, ...updates }))
                    }
                  />

                  {/* Once, not per design. Three signs in a quote still ship
                      together. */}
                  <SignsDelivery
                    deliveryMethod={order.production.deliveryMethod}
                    onSelect={(deliveryMethod) =>
                      updateProduction({ deliveryMethod })
                    }
                  />
                </>
              ) : isPaperSelected ? (
                <PaperRequestBuilder
                  spec={paperSpec}
                  fieldErrors={fieldErrors}
                  deliveryMethod={order.production.deliveryMethod}
                  shipZip={order.production.shipZip ?? ""}
                  shipZipError={showFieldErrors ? fieldErrors.shipZip : undefined}
                  onSelectDeliveryMethod={(deliveryMethod) => updateProduction({ deliveryMethod })}
                  onShipZipChange={(shipZip) => updateProduction({ shipZip })}
                  onSelectProduct={(productId: PaperProductId) =>
                    setPaperSpec((current) => paperSpecForProduct(current, productId))
                  }
                  onUpdate={(updates) =>
                    setPaperSpec((current) => ({ ...current, ...updates }))
                  }
                />
              ) : isQuoteFirst ? (
                <GarmentRequest
                  garments={apparelQuoteState.requestedGarments}
                  notes={apparelQuoteState.specialOrderNotes}
                  quantity={apparelQuoteState.quantity}
                  pricedProducts={visibleSsProducts}
                  fieldErrors={fieldErrors}
                  onChange={(updates) =>
                    setApparelQuoteState((current) => ({ ...current, ...updates }))
                  }
                  onPriceNow={closeGarmentRequest}
                  onClose={() => closeGarmentRequest()}
                />
              ) : isApparelRequest ? (
                // The full ApparelBuilder is deliberately not rendered. See
                // ApparelRequestBuilder — its pricing is not signed off, and
                // showing an unbacked number is worse than showing none.
                <ApparelRequestBuilder
                  garmentType={apparelQuote.garmentType}
                  quantity={apparelQuote.quantity}
                  notes={apparelQuote.specialOrderNotes}
                  fieldErrors={fieldErrors}
                  onUpdate={(updates) => updateApparelQuote(updates)}
                />
              ) : isApparelSelected ? (
                <>
                {(hoodieSpecialOpen || isHoodieSpecial) && (
                  <HoodieSpecialEntry
                    active={isHoodieSpecial}
                    onStart={startHoodieSpecial}
                    onLeave={leaveHoodieSpecial}
                  />
                )}
                {teeDeal && (
                  <DealActive
                    testId="tee-deal-active"
                    name={teeDeal.name}
                    terms={`$${teeDealTotal(teeDeal).toFixed(2)} (regular $${teeDeal.regularPrice.toFixed(2)}) for exactly ${teeDeal.quantity} ${teeDeal.garment}s (${teeDeal.blank}), sizes ${TEE_DEAL_SIZES[0]} to ${TEE_DEAL_SIZES[TEE_DEAL_SIZES.length - 1]}, one ${teeDeal.maxInks === 1 ? "1-color" : "1- or 2-color"} print on the front. ${teeDeal.maxInks === 1 ? (teeDeal.maxScreens < 2 ? "Light tees only." : "Any tee color, same price. Dark tees get the white underbase at no extra charge.") : "Dark tees take 1-color art (the white underbase is the 2nd color)."} Printing included, no setup fee. You add your artwork, color and sizes. ${DEAL_PAYMENT_TERMS}`}
                    problem={teeDealLiveProblem}
                    onLeave={leaveTeeDeal}
                  />
                )}
                {shirtColorNote && !isHoodieSpecial && (
                  <p
                    role="status"
                    data-testid="shirt-color-note"
                    data-invalid={fieldErrors.garmentColor ? "true" : undefined}
                    className="border border-[var(--ink-warn)] bg-[var(--surface-warn)] px-3 py-2 text-fine font-medium leading-5 text-[var(--ink-warn)]"
                  >
                    {shirtColorNote.text}
                  </p>
                )}
                {isHoodieSpecial ? (
                  <HoodieSpecialBuilder
                    garmentColor={apparelQuote.garmentColor}
                    printLocations={apparelQuote.printLocations}
                    inkColors={apparelQuote.inkColors}
                    inkColorsByLocation={apparelQuote.inkColorsByLocation}
                    sizeQuantities={sizeQuantities}
                    sizeTotal={sizeQuantityTotal}
                    artworkColorCount={artworkAnalysis?.estimatedColorCount ?? null}
                    artConfirmed={Boolean(apparelQuote.promoArtConfirmed)}
                    onConfirmArt={(promoArtConfirmed) =>
                      updateApparelQuote({ promoArtConfirmed })
                    }
                    fieldErrors={fieldErrors}
                    onSelectColor={(garmentColor) => {
                      recordUsagePick("apparel", {
                        field: "color",
                        style: HOODIE_SPECIAL.catalogStyle,
                        color: garmentColor,
                      });
                      updateApparelQuote({ garmentColor });
                    }}
                    onSelectSides={selectHoodieSpecialSides}
                    hasBackFile={sendsBackArtwork && Boolean(backArtwork)}
                    onSelectPlacement={selectHoodieSpecialPlacement}
                    onSelectInk={(location, inkColors) =>
                      updateApparelQuote({
                        inkColorsByLocation: {
                          ...apparelQuote.inkColorsByLocation,
                          [location]: clampHoodieSpecialInk(inkColors),
                        },
                      })
                    }
                    onStepSize={updateSizeQuantity}
                    onSetSize={setSizeQuantity}
                    onResetSizes={resetSizeBreakdown}
                    onLeave={leaveHoodieSpecial}
                    onTakeRegularPrice={takeRegularHoodiePrice}
                    regularPriceLoading={ssCatalogStatus === "loading"}
                  />
                ) : (
                <>
                <ApparelBuilder
                  apparelQuote={apparelQuote}
                  artworkAnalysis={artworkAnalysis}
                  ssCatalogStatus={ssCatalogStatus}
                  hasSsProducts={ssProducts.length > 0}
                  filteredSsProducts={filteredSsProducts}
                  quoteFirstCards={filteredQuoteFirstCards}
                  apparelCategories={apparelCategories}
                  selectedApparelCategory={activeApparelCategory}
                  selectedSsProduct={selectedSsProduct}
                  selectedSsColor={selectedSsColor}
                  selectedSsSize={selectedSsSize}
                  sizeOptionsForBreakdown={sizeOptionsForBreakdown}
                  sizeQuantities={sizeQuantities}
                  fieldErrors={fieldErrors}
                  onSelectCategory={handleApparelCategorySelect}
                  onSelectProduct={(product: SsCatalogProduct) => {
                    // The customer's own pick, unlike the first product a
                    // category opens on (handleApparelCategorySelect).
                    if (product.catalogStyle) {
                      recordUsagePick("apparel", {
                        field: "garment",
                        style: product.catalogStyle,
                      });
                    }
                    recordUsageStep("apparel", "garment_chosen");
                    handleSsProductSelect(product);
                  }}
                  onSelectColor={handleSsColorSelect}
                  onSelectSize={handleSsSizeSelect}
                  onSelectGarmentType={(garmentType) =>
                    updateApparelQuote({ garmentType })
                  }
                  onSelectFallbackGarmentColor={(garmentColor) => {
                    const estimatedInkCount = getEstimatedInkColorCount(
                      artworkAnalysis,
                      garmentColor
                    );

                    updateApparelQuote({
                      garmentColor,
                      inkColors: formatInkColorOption(estimatedInkCount),
                    });
                  }}
                  onTogglePrintLocation={togglePrintLocation}
                  onSelectInkColors={(inkColors) =>
                    updateApparelQuote({ inkColors })
                  }
                  onSelectLocationInkColors={(location, inkColors) =>
                    updateApparelQuote({
                      inkColorsByLocation: {
                        ...apparelQuote.inkColorsByLocation,
                        [location]: inkColors,
                      },
                    })
                  }
                  onUpdatePrintMethod={(updates) =>
                    updateApparelQuote(updates)
                  }
                  onOpenRequest={openGarmentRequest}
                  onUpdateSizeQuantity={updateSizeQuantity}
                  onSetSizeQuantity={setSizeQuantity}
                  onResetSizeBreakdown={resetSizeBreakdown}
                  onSetRoughQuantity={(quantity) =>
                    setApparelQuoteState((current) => ({
                      ...current,
                      quantity: Number.isFinite(quantity)
                        ? Math.max(0, Math.floor(quantity))
                        : 0,
                    }))
                  }
                  sizesEntered={sizeQuantityTotal > 0}
                  minimumNotice={apparelMinimumNotice}
                  fixedDeal={
                    teeDeal
                      ? {
                          quantity: teeDeal.quantity,
                          sizes: TEE_DEAL_SIZES,
                          placements: TEE_DEAL_FRONTS,
                          inks: teeDeal.maxInks === 1 ? ["1 color"] : ["1 color", "2 colors"],
                          lightOnly: teeDeal.maxScreens < 2,
                        }
                      : null
                  }
                />
                  {!teeDeal && (
                  <ApparelCartLines
                    isDtf={apparelIsDtf}
                    isEmbroidery={apparelIsEmbroidery}
                    lines={extraGarmentLines}
                    products={cartProducts}
                    lineErrors={extraLineErrors}
                    fieldErrors={fieldErrors}
                    primaryDescription={
                      apparelQuote.quantity > 0
                        ? `${apparelQuote.quantity} × ${selectedGarmentLabel || apparelQuote.garmentType} / ${apparelQuote.garmentColor}`
                        : `${selectedGarmentLabel || apparelQuote.garmentType}`
                    }
                    onAdd={() =>
                      setExtraGarmentLines((current) => [
                        ...current,
                        newExtraGarmentLine(),
                      ])
                    }
                    onUpdate={(id, updates) =>
                      setExtraGarmentLines((current) =>
                        current.map((line) =>
                          // Not a bare spread: a garment or colour change
                          // has to prune size counts the new colour is not
                          // stocked in, or the line silently orders shirts
                          // nobody can buy. See applyExtraLineUpdate.
                          line.id === id
                            ? applyExtraLineUpdate(line, updates, cartProducts)
                            : line
                        )
                      )
                    }
                    onRemove={(id) =>
                      setExtraGarmentLines((current) =>
                        current.filter((line) => line.id !== id)
                      )
                    }
                    onStepSize={(id, sizeName, change) =>
                      setExtraGarmentLines((current) =>
                        current.map((line) =>
                          line.id === id
                            ? stepExtraLineSize(line, sizeName, change)
                            : line
                        )
                      )
                    }
                    onSetSize={(id, sizeName, value) =>
                      setExtraGarmentLines((current) =>
                        current.map((line) =>
                          line.id === id
                            ? setExtraLineSize(line, sizeName, value)
                            : line
                        )
                      )
                    }
                    onResetSizes={(id) =>
                      setExtraGarmentLines((current) =>
                        current.map((line) =>
                          line.id === id ? resetExtraLineSizes(line) : line
                        )
                      )
                    }
                  />
                  )}
                </>
                )}
                </>
              ) : (
                <div className="space-y-6">
                  {order.deal === STICKER_DEAL.id && (
                    <DealActive
                      testId="sticker-deal-active"
                      name={STICKER_DEAL.name}
                      terms={`${STICKER_DEAL.quantity} stickers, one design, any shape up to ${STICKER_DEAL.maxInches}" x ${STICKER_DEAL.maxInches}", on ${STICKER_DEAL.material}. $${STICKER_DEAL.price.toFixed(2)} with setup included. Shipping and tax as usual. ${DEAL_PAYMENT_TERMS}`}
                      problem={stickerDealLiveProblem}
                      onLeave={leaveStickerDeal}
                    />
                  )}
                  {order.items.map((item, index) => (
                    <DesignCard
                      key={item.id}
                      index={index}
                      total={order.items.length}
                      onRemove={() => removeDesign(item.id)}
                    >
                      <DecalBuilder
                        product={item}
                        deliveryMethod={order.production.deliveryMethod}
                        hasArtwork={Boolean(item.artwork.file)}
                        magentaDetected={Boolean(
                          itemAnalyses[item.id]?.magentaDetected
                        )}
                        hasTransparentEdges={
                          itemAnalyses[item.id]?.hasTransparentEdges ?? null
                        }
                        fieldErrors={itemFieldErrors[item.id] || {}}
                        // Delivery is an order-level choice, so only the first
                        // card offers it — three "ship or pick up?" questions
                        // for one parcel is three chances to disagree.
                        showDelivery={index === 0}
                        onSelectDeliveryMethod={(deliveryMethod) =>
                          updateProduction({ deliveryMethod })
                        }
                        shipZip={order.production.shipZip ?? ""}
                        shipZipError={showFieldErrors ? fieldErrors.shipZip : undefined}
                        onShipZipChange={(shipZip) => updateProduction({ shipZip })}
                        deal={
                          order.deal === STICKER_DEAL.id
                            ? {
                                quantity: STICKER_DEAL.quantity,
                                maxInches: STICKER_DEAL.maxInches,
                                material: STICKER_DEAL.material,
                              }
                            : null
                        }
                        onUpdate={(updates) => updateItem(updates, item.id)}
                        onSelectMaterial={(material) =>
                          updateItem(
                            {
                              material,
                              finish: getDecalFinishFromMaterial(material),
                            },
                            item.id
                          )
                        }
                      />
                    </DesignCard>
                  ))}

                  {/* Says what it costs before they press it. The fee ladder
                      is the whole reason the cart exists, and finding out at
                      review that a design added $12.50 is the kind of surprise
                      that loses an order. */}
                  {order.deal !== STICKER_DEAL.id && (
                  <button
                    type="button"
                    onClick={addDesign}
                    className={[
                      "flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-3",
                      "border-2 border-dashed border-[var(--rule)] bg-[var(--paper)] p-4",
                      "text-fine font-bold text-[var(--ink-black)]",
                      "transition-colors duration-[120ms] ease-linear",
                      "hover:border-solid hover:border-[var(--ink-black)]",
                      "active:translate-x-[2px] active:translate-y-[2px]",
                    ].join(" ")}
                  >
                    + Add another design
                    <span className="spec text-spec font-normal text-[var(--ink-muted)]">
                      +${STICKER_SETUP_FEE_ADDITIONAL.toFixed(2)} setup
                    </span>
                  </button>
                  )}
                </div>
              )}

              {/* What else this order could be. Under the builder, where the
                  choices it changes are; the estimate bar above moves with
                  it. Not on the Pro Desk, which is staff pricing a job. */}
              {offerRows.length > 0 && (
                <OrderOffers
                  // A new product or a new deal is a new set of offers.
                  key={`${selectedProductId}-${order.deal ?? ""}`}
                  rows={offerRows}
                  taxIncluded={!isApparelSelected}
                  onTake={takeOffer}
                />
              )}

              <NeedByDate
                needBy={order.production.needBy}
                deadlineType={order.production.deadlineType}
                onNeedByChange={(needBy) => updateProduction({ needBy })}
                onDeadlineTypeChange={(deadlineType) =>
                  updateProduction({
                    deadlineType: deadlineType as "Firm" | "Flexible",
                  })
                }
                error={fieldErrors.needBy}
                // The rush floor where rush is offered: a rush date must be
                // SELECTABLE, or the offer under the picker is a lie.
                minDate={earliestRushNeedBy(turnaroundLane)}
                turnaroundNote={turnaroundNote(turnaroundLane)}
                rushOffer={rushOfferNote}
                rushChosen={
                  activeRushFee > 0
                    ? isApparelSelected && unpricedGarment
                      ? rushChosenUnpricedNote()
                      : rushChosenNote(activeRushFee)
                    : null
                }
                arrivalCheck={isPaperSelected ? paperArrivalCheck : null}
              />
    </>
  );

  const artworkPanel = (
    <>
              {isSignsSelected ? (
                // One box per design, bound to its design by closure — the
                // same rule the sticker cart follows, and for the same reason:
                // a `multiple` input gives an array with no reliable mapping
                // back to a design.
                <div className="space-y-6">
                  {signsQuote.designs.map((design, index) => (
                    <DesignCard
                      key={design.id}
                      index={index}
                      total={signsQuote.designs.length}
                      onRemove={() => removeSignsDesign(design.id)}
                    >
                      {design.templateId ? (
                        // A template already IS the artwork, so this design has
                        // nothing to ask for. Saying so beats leaving an upload
                        // box that looks required on a step already satisfied.
                        <div className="border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] p-5">
                          <p className="eyebrow">Artwork</p>
                          <h3 className="mt-2 text-lede font-bold text-[var(--gorilla-green-dark)]">
                            Covered — you&rsquo;re using our{" "}
                            {getTemplate(design.templateId)?.name.toLowerCase()}{" "}
                            template
                          </h3>
                          <p className="mt-2 text-fine font-bold text-[var(--gorilla-green-dark)]">
                            Nothing to upload. We set your wording into the
                            artwork and send a proof before printing. Changed
                            your mind? Go back to details and choose
                            &ldquo;I&rsquo;ll upload my own artwork&rdquo;.
                          </p>
                        </div>
                      ) : (
                        <>
                          <UploadBox
                            onFileSelected={(file) =>
                              handleArtworkUpload(file, design.id)
                            }
                            fileName={design.artwork.file?.name || null}
                            fileSizeBytes={design.artwork.file?.size ?? null}
                            directUploadEnabled={directUploadEnabled}
                            previewUrl={signsDesignPreviews[design.id] || null}
                            error={
                              signsQuote.designs.length > 1
                                ? signsDesignFieldErrors[design.id]?.artwork
                                : fieldErrors.artwork
                            }
                          />

                          {/* The same reason it exists on the sticker cart:
                              at the counter the artwork is on a phone the
                              kiosk cannot reach, and nobody logs into their
                              email on the shop's terminal. It was wired to
                              stickers only, which is the flow LEAST likely to
                              need it — a walk-in ordering one banner is the
                              archetypal counter job. Bound to this design, so
                              a two-design quote sends each file to the card
                              the customer is standing on. */}
                          {kiosk.enabled && !design.artwork.file && (
                            <ArtworkHandoff
                              onFileReceived={(file) =>
                                handleArtworkUpload(file, design.id)
                              }
                            />
                          )}
                        </>
                      )}
                    </DesignCard>
                  ))}
                </div>
              ) : isApparelSelected ? (
                <>
                  <UploadBox
                    onFileSelected={handleArtworkUpload}
                    // Without these the box can never show that a file arrived,
                    // which made a working drop look like a failed one.
                    fileName={order.artwork.file?.name || null}
                    fileSizeBytes={order.artwork.file?.size ?? null}
                    directUploadEnabled={directUploadEnabled}
                    previewUrl={artworkPreview}
                    error={
                      isHoodieSpecial && hoodieSpecialArtTooBusy
                        ? undefined
                        : fieldErrors.artwork
                    }
                  />

                  {/* The 50 Hoodie Special's separate BACK file. Optional:
                      with one file the same art prints front and back. */}
                  {sendsBackArtwork && (
                    <div className="space-y-2" data-testid="hoodie-special-back-upload">
                      <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                        Back artwork (optional)
                      </p>
                      <p className="text-fine font-medium leading-5 text-[var(--ink-muted)]">
                        {hoodieSpecialArtRule(
                          apparelQuote.printLocations,
                          Boolean(backArtwork)
                        )}
                      </p>
                      <UploadBox
                        onFileSelected={handleBackArtworkUpload}
                        fileName={backArtwork?.file.name || null}
                        fileSizeBytes={backArtwork?.file.size ?? null}
                        directUploadEnabled={directUploadEnabled}
                        previewUrl={backArtwork?.previewUrl ?? null}
                      />
                      {backArtwork && (
                        <button
                          type="button"
                          onClick={removeBackArtwork}
                          className="min-h-[44px] cursor-pointer text-fine font-bold underline underline-offset-2"
                        >
                          Remove back file (print the front file on both sides)
                        </button>
                      )}
                    </div>
                  )}

                  {/* The special's colour tick belongs where the file is
                      uploaded. Offered only on Details, a busy count left the
                      order stuck here with no way to clear it. */}
                  {isHoodieSpecial && hoodieSpecialArtTooBusy && (
                    <HoodieSpecialArtConfirm
                      artworkColorCount={artworkAnalysis?.estimatedColorCount ?? null}
                      artConfirmed={Boolean(apparelQuote.promoArtConfirmed)}
                      onConfirmArt={(promoArtConfirmed) =>
                        updateApparelQuote({ promoArtConfirmed })
                      }
                      error={fieldErrors.artwork}
                      testIdSuffix="-artwork-step"
                    />
                  )}

                  {/* Apparel is single-file, so no design id — the order-level
                      slot is the target, exactly as the box above uses. */}
                  {kiosk.enabled && !order.artwork.file && (
                    <ArtworkHandoff onFileReceived={handleArtworkUpload} />
                  )}
                </>
              ) : isPaperSelected ? (
                // Paper's front file is the order-level slot, like apparel's.
                // Artwork is OPTIONAL on a quote request (see
                // getPaperFieldErrors), so there is no error prop and the
                // kiosk phone hand-off is not offered here.
                <>
                  <UploadBox
                    onFileSelected={handleArtworkUpload}
                    fileName={order.artwork.file?.name || null}
                    fileSizeBytes={order.artwork.file?.size ?? null}
                    directUploadEnabled={directUploadEnabled}
                    previewUrl={artworkPreview}
                  />

                  {/* The back, when the back prints. Optional, like the front. */}
                  <PaperBackUpload proof={paperProof} directUploadEnabled={directUploadEnabled} />

                  {/* On a phone the proof sits in the aside, below the step
                      footer, so an upload would change nothing on screen. This
                      copy sits right under the boxes instead; the wide layout
                      keeps the one beside the step. */}
                  {paperProof.supported && (
                    <div className="lg:hidden">
                      <PaperProofCard model={paperProof} testId="paper-proof-phone" />
                    </div>
                  )}
                </>
              ) : (
                // One box per design, and the file is bound to its design by
                // closure. Deliberately NOT one multi-file input: `multiple`
                // gives an array with no reliable mapping back to a design,
                // which is the same class of bug as keying form parts by
                // index (CART-PLAN §Per-item artwork).
                <div className="space-y-6">
                  {order.items.map((item, index) => (
                    <DesignCard
                      key={item.id}
                      index={index}
                      total={order.items.length}
                      onRemove={() => removeDesign(item.id)}
                    >
                      <UploadBox
                        onFileSelected={(file) =>
                          handleArtworkUpload(file, item.id)
                        }
                        fileName={item.artwork.file?.name || null}
                        fileSizeBytes={item.artwork.file?.size ?? null}
                        directUploadEnabled={directUploadEnabled}
                        previewUrl={itemPreviews[item.id] || null}
                        error={itemFieldErrors[item.id]?.artwork}
                      />

                      {/* Kiosk only. On the website the customer is already on
                          the device holding their files; at the counter the
                          artwork is on a phone the kiosk cannot reach, which
                          is the whole reason this exists. */}
                      {kiosk.enabled && !item.artwork.file && (
                        <ArtworkHandoff
                          onFileReceived={(file) =>
                            handleArtworkUpload(file, item.id)
                          }
                        />
                      )}

                      {/* Under the box the file was just dropped into.
                          A die cut follows the edge of the ARTWORK, and that
                          edge comes from the file's transparency — so a JPEG,
                          or a PNG flattened onto white, cuts as a rectangle.
                          The customer finds out here, while they can still do
                          something about it, instead of from a proof that
                          looks nothing like the sticker they pictured. */}
                      {item.artwork.file &&
                        item.shape === "Die Cut" &&
                        itemAnalyses[item.id]?.hasTransparentEdges === false && (
                          <BackgroundRemovalControl
                            active={Boolean(knockoutWanted[item.id])}
                            ready={Boolean(itemKnockouts[item.id])}
                            busy={knockoutBusyId === item.id}
                            error={itemKnockoutErrors[item.id]}
                            originalUrl={itemPreviews[item.id] || null}
                            knockoutUrl={
                              itemKnockouts[item.id]?.previewUrl ?? null
                            }
                            onToggle={(wanted) =>
                              toggleBackgroundRemoval(item.id, wanted)
                            }
                          />
                        )}
                    </DesignCard>
                  ))}
                </div>
              )}

              {/* Paper products get paper rows (bleed, safe area), never the sticker
                  die-cut and white-vinyl ones; every other flow reads as before. */}
              <ArtworkGuidance
                directUploadEnabled={directUploadEnabled}
                paper={paperProof.guidance}
              />
    </>
  );

  /**
   * What this order would be billed online, or null when it would not be: a
   * hand quote, paper and regular garments all wait for the shop, so there is
   * nothing to choose a way to pay yet. The server decides again, from its own
   * price, with the same gates that raise the payment link (lib/auto-bill.ts).
   */
  const payOffer = (() => {
    if (kiosk.enabled || isPaperSelected) return null;

    if (isApparelSelected) {
      if ((!isHoodieSpecial && !teeDeal) || apparelQuote.specialOrder) return null;
      return {
        cardTotal: apparelPricing.total,
        saving: isHoodieSpecial ? hoodieSpecialSaving(apparelPricing.total) : 0,
        // A deal is paid in full at any size.
        deposit: false,
      };
    }

    if (isSignsSelected) {
      if (!signsPriceable) return null;
      const totals = getSignsTotals(signsPricing);
      return {
        cardTotal: totals.estimatedTotal,
        saving: signsBankSaving(signsPricing),
        deposit: totals.estimatedTotal > FULL_PAYMENT_CEILING,
      };
    }

    const totals = getStickerTotals(order.pricing);
    return {
      cardTotal: totals.estimatedTotal,
      saving: order.deal ? 0 : stickerBankSaving(order.pricing),
      deposit: totals.estimatedTotal > FULL_PAYMENT_CEILING,
    };
  })();

  const contactPanel = (
              <CustomerForm
                customerName={order.customer.customerName}
                company={order.customer.company}
                email={order.customer.email}
                phone={order.customer.phone}
                notes={order.customer.notes}
                heardAbout={order.customer.heardAbout}
                newsletterOptIn={order.customer.newsletterOptIn}
                onChange={(updates) => updateCustomer(updates)}
                errors={{
                  customerName: fieldErrors.customerName,
                  email: fieldErrors.customerEmail,
                }}
                prefilledFromLastOrder={offerRemembered && rememberedApplied}
                onClearRemembered={() => {
                  forgetCustomer();
                  // Clear the boxes too. Telling somebody "not you? clear it"
                  // and then leaving the previous person's name on screen
                  // would be the worst of both.
                  updateCustomer({
                    customerName: "",
                    company: "",
                    email: "",
                    phone: "",
                  });
                }}
              />
  );

  const reviewPanel = (
    <>
            {/* Rendered once, outside the three-way flow ternary, so
                stickers / signs / apparel all get it from one place. It sits
                after the price on both breakpoints — an add-on is a decision
                you make once you know what the order already costs. */}
            <AddOnsCard
              flow={selectedProductId}
              addOns={order.addOns}
              note={order.addOnsNote}
              onToggle={toggleAddOn}
              onNoteChange={(value) =>
                setOrder((prev) => ({ ...prev, addOnsNote: value }))
              }
            />

            <ArtworkAnalysisCard analysis={artworkAnalysis} />

            {/* Stickers only: the one flow with a price the code can come
                off. Signs and apparel are quoted by hand, and a code the
                shop applies by hand needs no box. */}
            {!isApparelSelected && !isSignsSelected && !isPaperSelected && (
              <DiscountCodeCard
                applied={order.discount ?? null}
                saving={order.pricing.discountPrice ?? 0}
                onApply={applyDiscountCode}
                onRemove={removeDiscountCode}
              />
            )}

            <QuoteReviewCard
              isPaperSelected={isPaperSelected}
              paperSpec={paperSpec}
              paperArtworkName={order.artwork.file?.name ?? null}
              isApparelSelected={isApparelSelected}
              isApparelRequest={isApparelRequest}
              isSignsSelected={isSignsSelected}
              order={order}
              apparelQuote={apparelQuote}
              apparelPricing={apparelPricing}
              unpricedGarment={unpricedGarment}
              garmentLines={apparelPricing.lines}
              apparelEach={apparelEach}
              signsQuote={signsQuote}
              signsTotal={signsPriceable ? signsPricing.total : null}
              signsFeeTotal={signsPricing.feeTotal}
              signsSaving={signsBankSaving(signsPricing)}
              selectedGarmentLabel={selectedGarmentLabel}
              // The special names its own blank; the regular selection may be a tee.
              selectedSsColor={isHoodieSpecial ? hoodieSpecialPhoto : selectedSsColor}
              catalogStyle={
                isHoodieSpecial
                  ? HOODIE_SPECIAL.catalogStyle
                  : chosenSsProduct?.catalogStyle
              }
              isReady={currentValidationErrors.length === 0}
            />

            {payOffer && payOffer.cardTotal > 0 && (
              <PayChoice
                onlineTotal={payOffer.cardTotal}
                inPerson={inPersonFigures(payOffer)}
                value={payMethod}
                onChange={setPayMethod}
              />
            )}

            {isApparelSelected || isSignsSelected || isPaperSelected ? (
              <div className=" border border-[var(--rule)] bg-white p-6">
                <p className="eyebrow">
                  Required Info
                </p>

                {currentValidationErrors.length === 0 ? (
                  <p className="mt-4 bg-[var(--surface-ok)] p-4 text-fine font-bold text-[var(--gorilla-green)]">
                    {isSignsSelected
                      ? "Signs quote is ready to submit."
                      : isPaperSelected
                      ? "Paper quote is ready to submit."
                      : "Apparel quote is ready to submit."}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-fine font-medium text-[var(--ink-muted)]">
                    {currentValidationErrors.map((error) => (
                      <li key={error}>• {error}</li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <OrderValidation order={order} />
            )}

            <div className="mt-6">
              {submitError && (
                <p
                  // Announced, not just seen — the field marks are up the page
                  // and a screen-reader user is standing at the button.
                  role="alert"
                  className="mb-3 bg-[var(--surface-rush)] p-4 text-fine font-bold leading-6 text-[var(--rush-red)]"
                >
                  {submitError}
                </p>
              )}
              {readyToSubmit ? (
                <SubmitButton
                  onSubmit={submitOrder}
                  isLoading={isSubmitting}
                  uploadProgress={uploadProgress}
                />
              ) : (
                // Pressable, not disabled. A disabled button is a dead end on a
                // form this long: it refuses without saying which box is empty,
                // and submitOrder — the only thing that marks the fields and
                // scrolls to the first one — could never run, so the marking
                // below would be unreachable code. Pressing this fails
                // validation and returns immediately; nothing is ever sent.
                //
                // Inverted ink rather than the 40% disabled treatment, because
                // white on 40% RUSH RED does not hold 4.5:1 and this is now a
                // real target the customer is meant to hit.
                <button
                  type="button"
                  onClick={submitOrder}
                  className="w-full cursor-pointer border-2 border-[var(--rush-red)] bg-[var(--paper)] py-5 text-lede font-bold text-[var(--rush-red)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--surface-rush)] active:translate-x-[2px] active:translate-y-[2px]"
                >
                  Show what&rsquo;s missing
                </button>
              )}
            </div>

    </>
  );

  /**
   * THE PRO DESK — every panel on one screen, for staff (app/kiosk/pro).
   *
   * Gabe, 2026-12-07: "more meat for the most usability and less pages".
   * Same panels as the stepped flow above (one copy of each, declared just
   * before this), same pricing, same payload, same submit. What changes is
   * only the arrangement: no hero, no step bar, no reviews, no footer, and
   * the type and spacing tightened by the [data-pro-desk] scope in
   * globals.css. Submit still names and marks whatever is missing; with
   * every panel mounted, the marks are always on screen to scroll to.
   */
  if (kiosk.enabled && kiosk.layout === "pro") {
    const proCard = "border border-[var(--rule)] bg-white p-4";

    return (
      <main data-pro-desk className="min-h-screen bg-[var(--shirt-blank)]">
        <div className="mx-auto max-w-[1920px] px-3 pb-10 pt-3">
          <div
            id="order-steps"
            role="group"
            aria-label="Product"
            className="mb-3 flex flex-wrap items-center gap-2 border border-[var(--rule)] bg-white p-2"
          >
            <span className="spec px-2 text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
              Product
            </span>
            {productCategories
              .filter((product) => product.status !== "coming-soon")
              .map((product) => {
                const chosen = selectedProductId === product.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => selectProduct(product)}
                    className={`min-h-[44px] cursor-pointer border-2 px-4 text-fine font-bold transition-colors duration-[120ms] ease-linear ${
                      chosen
                        ? "border-[var(--ink-black)] bg-[var(--ink-black)] text-[var(--paper)]"
                        : "border-[var(--rule)] bg-[var(--paper)] text-[var(--ink-black)] hover:border-[var(--ink-black)]"
                    }`}
                  >
                    {product.title}
                  </button>
                );
              })}
            <span className="spec ml-auto border border-[var(--rule)] px-3 py-1 text-spec text-[var(--ink-muted)]">
              {flowLabel}
            </span>
          </div>

          <EstimateBar
            label={estimateBar.label}
            total={estimateBar.total}
            priceable={estimateBar.priceable}
            unpricedTitle={estimateBar.unpricedTitle}
            detail={estimateBar.detail}
          />

          <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
            <section
              aria-labelledby="pro-spec"
              className={`${proCard} lg:col-span-5`}
            >
              <h2
                id="pro-spec"
                className="eyebrow mb-3"
              >
                Spec
              </h2>
              <div className="space-y-5">{detailsPanel}</div>
            </section>

            <div className="space-y-3 lg:col-span-3">
              <section aria-labelledby="pro-art" className={proCard}>
                <h2 id="pro-art" className="eyebrow mb-3">
                  Artwork
                </h2>
                <div className="space-y-4">{artworkPanel}</div>
              </section>

              <section aria-labelledby="pro-customer" className={proCard}>
                <h2 id="pro-customer" className="eyebrow mb-3">
                  Customer
                </h2>
                {contactPanel}
              </section>
            </div>

            <aside
              aria-label="Price and send"
              className="space-y-3 lg:sticky lg:top-24 lg:col-span-4 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
            >
              {summaryCard}
              {reviewPanel}
              {previewCard}
            </aside>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--shirt-blank)]">
      <Header />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
        {/* The masthead belongs to the decision to start, not to the work.
            Once a customer is building, it is a screen of marketing between
            them and the step they are on. */}
        {/* A cart that arrived prefilled has to say so. A customer who
            clicked "order these again" and lands on a form already full
            needs to know it is THEIR last order and not a mistake — and
            that the price is being worked out fresh, not carried over. */}
        {reorderPrefilled && currentStepId === "product" && (
          <div
            role="status"
            className="mb-6 border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] p-4"
          >
            <p className="text-fine font-bold text-[var(--gorilla-green-dark)]">
              We&rsquo;ve set this up from your last order.
            </p>
            <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
              Check the sizes and counts, add your artwork, and today&rsquo;s
              price is worked out as you go. Change anything you like.
            </p>
          </div>
        )}

        {currentStepId === "product" && (
        <div className="relative mb-10">
          {/* Same rule as .eyebrow above it in the cascade: this is a hand-
              rolled eyebrow and was the one bit of alarm ink on an otherwise
              monochrome hero. A location is not a warning. */}
          {/* Provenance as the section marker: the institution, its street,
              its city. The strings come from lib/shop.ts, so this, the
              header and the pickup notice cannot say three different
              addresses. */}
          <p className="eyebrow">
            {SHOP.name} · {SHOP.street} · {SHOP.city}, {SHOP.state}
          </p>

          {/* Two declaratives about how the shop works, in the shop's own
              voice, in place of "Custom print quotes made simple" — a line
              that could have headed any quote tool in the category. Both
              halves are facts about this app: the estimate updates as the
              form is filled, and the shop is on Canal Street. */}
          <h1
            className={`mt-3 max-w-4xl text-hero font-bold tracking-display text-[var(--ink-black)] ${
              // Room for the hoodie special's badge, pinned top-right at xl.
              showHoodieSpecialAd ? "xl:max-w-[calc(100%-22rem)]" : ""
            }`}
          >
            Priced as you build it. Printed on Canal&nbsp;Street.
          </h1>

          {/* The 50 Hoodie Special's starburst (Gabe, 2026-11-23: "could
              occupy the space to the right of the page"). Pinned in the
              empty space right of the headline at xl, under the headline
              below that. Gone after the special's last day. */}
          {showHoodieSpecialAd && (
            <div className={`relative ${HOODIE_AD_PLACEMENT}`}>
              <HoodieSpecialAd onStart={startHoodieSpecialFromAd} placed />
              {/* Thanksgiving only: the small black Black Friday burst on
                  its bottom right, which opens the deals page. */}
              <DealsBurst label={THANKSGIVING_TAG} />
            </div>
          )}

          {/* Deadpan and true. The pricing block the browser shows is the
              one buildPrintavoQuotePlan invoices from (tests/quote-invoice-
              sweep holds them equal), and every flow proofs before print. */}
          <p className="mt-5 max-w-2xl text-lede leading-8 text-[var(--ink-muted)]">
            Stickers, signs and garments, worked out by the same engine that
            writes the invoice. A person checks every proof before anything
            prints.
          </p>

          {/* The price anchor — the step-01 brief's highest-leverage item.
              Five steps of effort were being asked for against an invisible
              payoff; this answers "$60 or $600?" before the first click. The
              figure comes from the SAME engine that bills the invoice (see
              lib/reference-quote.ts for the brief's non-negotiable), and it
              shows only on step 1: from step 2 the sticky estimate bar
              carries the customer's OWN number, and two prices on one screen
              is how a customer reads the wrong one. */}
          {currentStepId === "product" && (
            <div className="mt-6 border border-[var(--rule)] bg-white px-5 py-4 sm:inline-block">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-fine font-semibold text-[var(--ink-black)]">
                  {REFERENCE_STICKER.label}
                </p>
                <p className="flex items-baseline gap-2">
                  <span className="spec text-spec uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    from
                  </span>
                  <span className="text-price font-bold leading-[0.85] text-[var(--gorilla-green)]">
                    ${getReferenceStickerPrice().toFixed(2)}
                  </span>
                </p>
              </div>
              {/* The line as the invoice will file it: the sticker SKU and
                  the material. Real furniture — GORILLA-DECAL is the item
                  number a one-design sticker order carries in Printavo. */}
              <p className="spec mt-3 text-spec text-[var(--ink-muted)]">
                {SKU.DECAL} &middot; {REFERENCE_STICKER.material}
              </p>
              <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                Setup included &middot; no art fees &middot; proof before print
              </p>
            </div>
          )}

          {/* Bordered, and in muted ink rather than green.
              These were the only unbordered boxes in a system where every
              other container has an edge, and they were set in
              --gorilla-green, which everywhere else in this UI means SELECTED
              or CONFIRMED. They are marketing claims, not states, and a
              customer learning the colour vocabulary from this screen was
              being taught it wrong before they reached a single control. */}
          {/* Terms, not claims. These were three marketing lines
              ("Hand-printed locally"); they are now three facts a customer
              would otherwise learn on step 5, each read live from the
              config that prices the order — the minimums from
              lib/signs-pricing-config.ts, the rate from lib/tax.ts — so the
              chip cannot say $50 after the minimum moves to $60. Mono,
              because they are values. */}
          <div className="mt-6 flex flex-wrap gap-3">
            {[
              "Stickers: setup included",
              `Signs from $${signsPricingConfig.minimumOrder.signs} · banners from $${signsPricingConfig.minimumOrder.banners}`,
              `${SHOP.stateCode} sales tax ${SALES_TAX.ratePercent}% on stickers, signs and paper · never on setup or rush`,
            ].map((term) => (
              <span
                key={term}
                className="spec border border-[var(--rule)] bg-white px-4 py-2 text-spec font-medium text-[var(--ink-muted)]"
              >
                {term}
              </span>
            ))}
          </div>

          {/* The one live number on the page.
              Last in the hero on purpose: it arrives after mount, so anything
              above it would shift as it lands. Here it pushes only the step
              bar, and the headline and the price never move under a reader.
              Absent entirely when there is nothing worth saying — there is no
              "quiet week" copy, because a shop announcing that it printed
              three stickers is worse than a shop saying nothing. */}
          {pressLine && (
            <p className="spec mt-6 text-spec text-[var(--ink-muted)]">
              <span className="font-bold uppercase tracking-eyebrow text-[var(--ink-black)]">
                On the press this week
              </span>
              {" · "}
              {pressLine}
            </p>
          )}
        </div>
        )}

        {/* The deals, on the first screen. From 1 December until this they were
            live with no way to reach them (lib/featured-deals.ts). Not over a
            reorder the customer came back for. */}
        {currentStepId === "product" && !reorderPrefilled && (
          <DealStrip onStart={startDeal} showAllLink={!kiosk.enabled} />
        )}

        {/* Scroll target for step changes. Above the estimate stub in document
            order, so landing here never puts the sticky bar over the heading. */}
        <div id="order-steps" className="scroll-mt-4">
          <StepNav
            currentStepId={currentStepId}
            visitedStepIds={visitedStepIds}
            errorStepIds={errorStepIds}
            showProblems={showFieldErrors}
            onSelect={goToStep}
          />
        </div>

        {/* Rendered ONCE, outside the flow ternaries and outside the grid, so
            it spans the page and pins on both breakpoints. Reads values that
            are already computed — it adds no pricing logic.

            Held back on the product step: there is nothing configured yet, so
            it would be quoting a default nobody chose. */}
        {currentStepId !== "product" && (
          <EstimateBar
            label={estimateBar.label}
            total={estimateBar.total}
            priceable={estimateBar.priceable}
            unpricedTitle={estimateBar.unpricedTitle}
            detail={estimateBar.detail}
          />
        )}

        {currentStepId === "product" && (
        <section className="border border-[var(--rule)] bg-white p-5 sm:p-8">
          {stepHeading}

          {/* All three options in one group, so the semantic set survives the
              visual split: the band below is a different SHAPE, not a
              different question. */}
          <div role="group" aria-labelledby="product-heading">
            {/* Every option is ONE component now — see components/ProductCard.
                Stickers/apparel and banners/signs used to be two hand-built
                shapes with the status line in two places and two colours;
                Gabe asked for them uniform (2026-09-07), and one component is
                how they stay that way. */}
            <div className="grid gap-4 md:grid-cols-2">
              {productCategories
                .filter((product) => product.segment === "decorated")
                .map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    dealLine={productDealLine(product.id, {
                      todayIso: shopToday,
                      hoodieSpecialOpen: hoodieSpecialOpen && !apparelIsRequestFlow,
                    })}
                    isSelected={selectedProductId === product.id}
                    onSelect={selectProduct}
                  />
                ))}
            </div>

            {/* A rule-label, in the system's existing hairline-as-structure
                vocabulary. Hoisted out of the map: the band now holds TWO
                products — banners and signs are separate pipelines — and one
                label heads the segment, not each card. */}
            <div className="mt-8 flex items-center gap-4">
              <p className="spec text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Large format
              </p>
              <span
                aria-hidden="true"
                className="h-px flex-1 bg-[var(--rule)]"
              />
            </div>

            {/* The same grid and the same card as the decorated pair above.
                These were full-width bands, which read as a different KIND of
                thing — but by 7 Sep they were not: signs and banners pay online
                exactly as stickers do, and the only thing the band shape still
                said was "these two are laid out differently". The segment
                label above keeps the true distinction (large format is a
                different department); the cards stop pretending to a second
                one. */}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {productCategories
                .filter((product) => product.segment === "large-format")
                .map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isSelected={selectedProductId === product.id}
                    onSelect={selectProduct}
                  />
                ))}
            </div>

            {/* Paper printing: a third department (business cards, postcards,
                menus — made through the shop's trade partner), so it gets its
                own rule-label and its own grid like the segment above.
                Posters sit here too since 2026-12-08 (Gabe: "Move it to
                paper printing"), on their own card with the instant price
                they had under Signs. */}
            <div className="mt-8 flex items-center gap-4">
              <p className="spec text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Paper printing
              </p>
              <span
                aria-hidden="true"
                className="h-px flex-1 bg-[var(--rule)]"
              />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {productCategories
                .filter((product) => product.segment === "paper")
                .map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isSelected={selectedProductId === product.id}
                    onSelect={selectProduct}
                  />
                ))}
            </div>
          </div>

          {/* The "not sure what to choose" reassurance also sits beside the
              price, but the hesitation it answers starts HERE — choosing
              between stickers, apparel and signs — not partway through a
              configurator the customer has already committed to. Splitting the
              form into steps took the aside off this screen entirely, so
              without this the product step lost it altogether. */}
          <p className="mt-6 border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] p-4 text-fine font-bold text-[var(--gorilla-green-dark)]">
            Not sure which one you need? Pick the closest and send it anyway.
            Gorilla Salem will confirm the best setup before anything prints.
          </p>

          <StepFooter currentStepId={currentStepId} onNavigate={goToStep} />
        </section>
        )}

        {currentStepId !== "product" && currentStepId !== "review" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className=" border border-[var(--rule)] bg-white p-5 sm:p-8 lg:col-span-7">
            {stepHeading}

            <div className="space-y-8">
              {currentStepId === "details" && detailsPanel}

              {currentStepId === "artwork" && artworkPanel}

              {currentStepId === "contact" && contactPanel}
            </div>

            <StepFooter currentStepId={currentStepId} onNavigate={goToStep} />
          </section>

          <aside className="space-y-6 lg:col-span-5">
            {previewCard}

            <div className=" border border-[var(--rule)] bg-white p-5 text-fine font-medium leading-6 text-[var(--ink-muted)] sm:p-6">
              Not sure what to choose? Send the quote anyway. Gorilla Salem will
              review the artwork and help confirm the best setup before anything
              goes to print.
            </div>

            {summaryCard}
          </aside>
        </div>
        )}

        {currentStepId === "review" && (
        <div>
          {stepHeading}

          {/* The review step is the one place the aside is not an aside. On
              phones the two columns stack in document order, so keeping the
              submit button in a right-hand rail would put it ABOVE the proof
              and the price it is meant to confirm. What you are buying comes
              first; what you can still change, then send, comes second. */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              {previewCard}
              {summaryCard}
            </div>

            <div className="space-y-6 lg:col-span-5">
            {reviewPanel}

            <StepFooter currentStepId={currentStepId} onNavigate={goToStep} />
            </div>
          </div>
        </div>
        )}

        {/* Renders only when there are real reviews to show. An empty array is
            a valid shipping state — see lib/reviews.ts. The site says nothing
            about what customers think until it can quote someone who actually
            said it. */}
        {reviews.length > 0 && (
          <section
            aria-labelledby="reviews-heading"
            className="mt-12 border border-[var(--rule)] bg-white p-6 sm:p-8"
          >
            <p className="eyebrow">What our customers say</p>

            {/* The shop's own words, from gorillasalem.com. Its confidence
                shows through competence rather than hype, so the heading
                claims nothing the reviews below do not already prove. */}
            <h2
              id="reviews-heading"
              className="mt-2 max-w-2xl text-head font-bold tracking-display text-[var(--ink-black)]"
            >
              Quality work, no drama.
            </h2>

            <p className="mt-2 max-w-2xl text-fine text-[var(--ink-muted)]">
              Printed in Salem for schools, bands, restaurants, museums and
              neighbours down the street — and reviewed by them afterwards.
            </p>

            {/* items-start so each card is the height of its own review.
                Stretching them to match the tallest in the row left a short
                review sitting in a mostly empty box, which reads as a
                rendering fault rather than as a short review. */}
            <ul className="mt-6 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.map((review) => (
                <li
                  key={`${review.author}-${review.quote.slice(0, 24)}`}
                  className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5"
                >
                  {review.rating !== undefined && (
                    <p className="mb-3 flex items-baseline gap-2">
                      {/* Mono figure first, so the rating is carried by a
                          value and not only by a row of glyphs. Stars in INK
                          BLACK rather than an invented gold — there is no
                          amber in the palette and this is not the place to
                          add one. */}
                      <span className="spec text-spec text-[var(--ink-muted)]">
                        {review.rating.toFixed(1)}
                      </span>
                      <span
                        aria-hidden
                        className="text-fine tracking-[0.1em] text-[var(--ink-black)]"
                      >
                        {"★".repeat(Math.round(review.rating))}
                      </span>
                      <span className="sr-only">
                        {review.rating} out of 5 stars
                      </span>
                    </p>
                  )}

                  {/* whitespace-pre-line: reviews are quoted exactly as
                      written, and some were written across several lines.
                      Collapsing them would be a small edit to someone else's
                      words, which is the one thing this section must not do. */}
                  <blockquote className="whitespace-pre-line text-fine leading-6 text-[var(--ink-black)]">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>

                  <figcaption className="mt-4 border-t border-[var(--rule)] pt-3">
                    <span className="block text-fine font-bold text-[var(--ink-black)]">
                      {review.author}
                    </span>
                    {/* Named, because an unsourced quote is marketing and a
                        sourced one is evidence. */}
                    <span className="spec mt-1 block text-spec uppercase tracking-eyebrow text-[var(--ink-muted)]">
                      via {review.source}
                    </span>
                  </figcaption>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* The colophon. Left-aligned like everything else in the register
            (it was the one centred block on the page), with the institution
            on the left and the one thing a returning customer wants on the
            right: the tracker. */}
        <footer className="mt-12 border border-[var(--rule)] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
            <div>
              <p className="eyebrow">
                {SHOP.name} · est. {SHOP.established}
              </p>
              <p className="mt-2 text-value font-bold text-[var(--ink-black)]">
                {/* Shown on every step in every flow — including step one,
                    where nothing has been ordered, quoted or paid for. Says
                    "every job" rather than naming a transaction stage it
                    cannot know, and keeps the promise it was making: a
                    human looks at the work. */}
                Custom printing, local service, real people reviewing every job.
              </p>
              <p className="spec mt-3 text-spec text-[var(--ink-muted)]">
                {SHOP.street} · {SHOP.city}, {SHOP.state} · NAICS {SHOP.naics}{" "}
                ·{" "}
                <a
                  className="underline decoration-1 underline-offset-2 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
                  href={`mailto:${SHOP.email}`}
                >
                  {SHOP.email}
                </a>
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
            {/* On every step, like the tracker. Off the kiosk, whose page a
                link to /deals would leave. */}
            {!kiosk.enabled && (
              <a
                href="/deals"
                className="inline-flex min-h-[44px] items-center border border-[var(--rule)] bg-[var(--paper)] px-4 py-2 text-fine font-bold text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)] hover:bg-[var(--ink-black)] hover:text-[var(--paper)] active:translate-x-[2px] active:translate-y-[2px]"
              >
                See the deals
              </a>
            )}
            {/* /track keys on the GS- number from the confirmation email.
                Same silhouette as "Back to the beginning" in the step bar:
                bordered, ink inversion on hover, 44px tall. */}
            <a
              href={getTrackUrl()}
              className={[
                "inline-flex min-h-[44px] items-center gap-2",
                "border border-[var(--rule)] bg-[var(--paper)] px-4 py-2",
                "text-fine font-bold text-[var(--ink-black)]",
                "transition-colors duration-[120ms] ease-linear",
                "hover:border-[var(--ink-black)] hover:bg-[var(--ink-black)] hover:text-[var(--paper)]",
                "active:translate-x-[2px] active:translate-y-[2px]",
              ].join(" ")}
            >
              Track an order
              <span className="spec text-spec font-medium">GS-</span>
            </a>
            </div>
          </div>

          {/* The terms, stated once, on every step. Every figure is read
              from the same modules that price the order. */}
          <p className="spec mt-5 border-t border-[var(--rule-faint)] pt-4 text-spec text-[var(--ink-muted)]">
            Estimates are worked out by the engine that writes the invoice.{" "}
            {SHOP.stateCode} sales tax {SALES_TAX.ratePercent}% applies to
            stickers, signs and paper; setup and rush are never taxed. A person
            checks every proof before it prints.
          </p>

          {/* The two in-shop screens (Gabe, 2026-12-07: "can there be a
              link to both on the current app site?" ... "at the bottom that
              says for staff use only"). Kept small, at the very bottom, and
              off the kiosk screens themselves. The Pro
              Desk still asks for the staff PIN; the link only opens the
              gate. */}
          {!kiosk.enabled && (
            <p className="spec mt-3 text-spec text-[var(--ink-muted)]">
              For staff use only:{" "}
              <a
                href="/kiosk"
                className="underline decoration-1 underline-offset-2 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
              >
                Counter kiosk
              </a>
              {" · "}
              <a
                href="/kiosk/pro"
                className="underline decoration-1 underline-offset-2 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
              >
                Pro Desk
              </a>
            </p>
          )}
        </footer>
      </div>
    </main>
  );
}
