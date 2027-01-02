/**
 * Where the print area sits in each S&S product photograph.
 *
 * ── WHY THIS TABLE EXISTS ─────────────────────────────────────────────────
 * ApparelPreview shows the garment photo and the artwork side by side, on
 * purpose: the component it replaced pinned art to coordinates tuned to a
 * DRAWN shirt, so customers were shown their design at an arbitrary spot on
 * a real photo and told it was a proof. The fix for that is not better
 * guessing — it is knowing, per photograph, where the chest actually sits.
 *
 * That knowledge is this table, and it is earned one photo at a time:
 * somebody opens the style's real frontImage/backImage, eyeballs the print
 * area as a fraction of that photo, corrects the numbers, and flips
 * `verified`. Until then getVerifiedGarmentZone() returns null and the
 * preview keeps its honest side-by-side view — the fallback needs no flag,
 * because the absence of a verified zone IS the flag.
 *
 * ── COORDINATES ───────────────────────────────────────────────────────────
 * Fractions of the PHOTOGRAPH itself (0..1), not of any on-screen box:
 *
 *   centerX    horizontal centre of the print area
 *   top        top edge of the print area
 *   width      print-area width; artwork is drawn at this width and its
 *              height follows the ART's own aspect ratio — never stretched
 *   maxHeight  clamp: art taller than this (as drawn) scales DOWN to fit,
 *              still keeping its aspect
 *
 * Fractions survive the photo being displayed at any size. They do NOT
 * survive S&S recropping the photo — if a style's photography changes, its
 * zone goes stale silently. Spot-check when styles are updated.
 *
 * Keyed by S&S styleID (`GorillaCatalogProduct.catalogStyle`), the same id
 * lib/apparel-catalog.ts documents.
 */

export type GarmentZone = {
  /**
   * A human has checked these numbers against the style's actual photo and
   * spot-checked the composite on screen. Placeholder coordinates ship
   * verified:false and are never rendered.
   */
  verified: boolean;
  centerX: number;
  top: number;
  width: number;
  maxHeight: number;
};

/**
 * A print location as the quote stores it ("Front", "Left Chest", …) — the
 * ids in lib/print-placements.ts, which also says which photo (front or
 * back) each one is measured on.
 */
export type GarmentPlacement = string;

type StyleZones = Partial<Record<GarmentPlacement, GarmentZone>>;

/**
 * The 50 Hoodie Special's hoodie, Cutter & Buck MQK00107 (Clique Stockholm),
 * on its mannequin photos (public/hoodie-special/, 1000x1250). Every colour
 * is the same mannequin in the same frame, so one zone per placement serves
 * all eight; checked on Grey Melange, Black, Red and White, front and back.
 * Measured in photo fractions: body ~0.63 wide at the chest (about 22"),
 * pocket top ~0.572, drawcords hang to ~0.37 (they cross the art, as on a
 * real print), hood point ends ~0.27-0.34 on the back (it varies by colour; the box sits under the lowest).
 */
export const hoodieSpecialZones: StyleZones = {
  "Left Chest": { verified: true, centerX: 0.645, top: 0.285, width: 0.105, maxHeight: 0.085 },
  "Center Chest": { verified: true, centerX: 0.500, top: 0.250, width: 0.200, maxHeight: 0.140 },
  Front: { verified: true, centerX: 0.500, top: 0.250, width: 0.320, maxHeight: 0.300 },
  // Added 2026-12-15, when this hoodie became the regular builder's hoodie,
  // which offers a sleeve print (the special does not). The wearer's LEFT
  // sleeve, the right-hand side of the photo, as on the Gildan 18500; checked
  // on Black, White, Red and Ash, which sits on the sleeve on all four. The
  // right sleeve (2027-01-01) is its mirror, checked on Black, White, Red,
  // Ash, Royal and Grey Melange.
  "Left Sleeve": { verified: true, centerX: 0.845, top: 0.330, width: 0.050, maxHeight: 0.250 },
  "Right Sleeve": { verified: true, centerX: 0.155, top: 0.330, width: 0.050, maxHeight: 0.250 },
  "Upper Back": { verified: true, centerX: 0.505, top: 0.345, width: 0.320, maxHeight: 0.090 },
  Back: { verified: true, centerX: 0.505, top: 0.345, width: 0.320, maxHeight: 0.300 },
};

/**
 * MEASURED 2026-11-21 against the live S&S photos (1000x1250 each), with the
 * calibration page's own test art (one 3:1, one 3:4) composited through the
 * same geometry as lib/garment-composite.ts. Where the numbers came from:
 *
 *   - Front top sits about 2.5-4" below the front collar, back top about 3"
 *     below the back collar (hoodie: just under the point of the hood).
 *   - Width is about 11.5-12" of chest, scaled from the body width in the
 *     photo (tees ~0.44-0.53 of photo width, hoodie ~0.65).
 *   - maxHeight caps tall art near 14" on tees. On the hoodie front it also
 *     keeps the box above the pouch pocket, whose top edge sits at ~0.525.
 *
 * ONE ZONE PER STYLE, MANY PHOTO SHOOTS. S&S does not frame every colour of
 * a style the same way. Gildan 2000 has at least two framings (Black, Navy,
 * Red, Royal sit lower and smaller in the frame than Heather Navy, Sport
 * Grey, White: front collar at ~0.178 vs ~0.14), and B+C 3001CVC's Heather
 * Red sits lower than its Black, White and Heather Navy. Each number below
 * is the compromise that lands a shop-correct print on every colour that was
 * checked, rather than the exact spot on any single one. Colours checked:
 *
 *   39    front: Black, Navy, Red, Royal, Heather Navy, Sport Grey, White
 *         back:  Black, Red, Heather Navy, Sport Grey, White
 *   7584  front: Solid Black Blend, Solid White Blend, Heather Navy, Heather Red
 *         back:  Solid Black Blend, Heather Navy, Heather Red
 *   395   front and back: Black, Sport Grey, Red
 *   NL3600  front and back, 2027-01-01: Black, White, Midnight Navy, Heather
 *         Grey, Red, Royal, Maroon, Forest Green, Bone, Antique Gold, Hot
 *         Pink, Oxblood. Same boxes as the 7584's, on every one of them.
 *   NL6210  2027-01-01, sleeve: all 44 colors. Front and back: Black, White,
 *         Midnight Navy, Red, Dark Heather Grey and nine of its heathers.
 *
 * The other placements (left chest, center chest, oversize front, sleeve,
 * collar back, upper back) were added 2026-11-21 from Gabe's placement
 * chart and the Stahls' guide, sized in inches off each photo's body width
 * and placed off its collar, then checked on the same colours with a square
 * test logo. The LEFT sleeve is the wearer's, which is the right-hand side of
 * a front photo, as the left chest is.
 *
 * The RIGHT sleeve was added 2027-01-01 (Gabe: "Add both sleeves") as the
 * left one mirrored, its box drawn on the photos of: 39 White and Red, NL3600
 * Black, 395 Black, NL6210 Black and Dark Heather Grey. It sits on the sleeve
 * on all of them.
 */
export const garmentZones: Record<string, StyleZones> = {
  // The Cutter & Buck hoodie: the 50 Hoodie Special's blank and, since
  // 2026-12-15, the regular builder's hoodie (see hoodieSpecialZones).
  MQK00107: hoodieSpecialZones,
  // Basic Tee — Gildan 2000 Ultra Cotton
  "39": {
    "Left Chest": { verified: true, centerX: 0.607, top: 0.240, width: 0.095, maxHeight: 0.076 },
    "Center Chest": { verified: true, centerX: 0.500, top: 0.225, width: 0.190, maxHeight: 0.135 },
    Front: { verified: true, centerX: 0.500, top: 0.225, width: 0.280, maxHeight: 0.260 },
    "Oversize Front": { verified: true, centerX: 0.500, top: 0.215, width: 0.335, maxHeight: 0.285 },
    "Left Sleeve": { verified: true, centerX: 0.835, top: 0.260, width: 0.065, maxHeight: 0.050 },
    "Right Sleeve": { verified: true, centerX: 0.165, top: 0.260, width: 0.065, maxHeight: 0.050 },
    "Collar Back": { verified: true, centerX: 0.500, top: 0.115, width: 0.060, maxHeight: 0.048 },
    "Upper Back": { verified: true, centerX: 0.500, top: 0.140, width: 0.285, maxHeight: 0.076 },
    Back: { verified: true, centerX: 0.500, top: 0.165, width: 0.280, maxHeight: 0.270 },
  },
  // Soft Cotton Tee — Next Level 3600. Slimmer body in the photos than the
  // Gildan, so every box is a touch narrower. These are the Bella+Canvas
  // 3001CVC's numbers, whose place it took: S&S frames the two alike.
  NL3600: {
    "Left Chest": { verified: true, centerX: 0.603, top: 0.215, width: 0.092, maxHeight: 0.074 },
    "Center Chest": { verified: true, centerX: 0.500, top: 0.205, width: 0.184, maxHeight: 0.130 },
    Front: { verified: true, centerX: 0.500, top: 0.205, width: 0.270, maxHeight: 0.250 },
    "Oversize Front": { verified: true, centerX: 0.500, top: 0.195, width: 0.322, maxHeight: 0.276 },
    "Left Sleeve": { verified: true, centerX: 0.840, top: 0.260, width: 0.063, maxHeight: 0.050 },
    "Right Sleeve": { verified: true, centerX: 0.160, top: 0.260, width: 0.063, maxHeight: 0.050 },
    "Collar Back": { verified: true, centerX: 0.500, top: 0.090, width: 0.058, maxHeight: 0.046 },
    "Upper Back": { verified: true, centerX: 0.500, top: 0.115, width: 0.276, maxHeight: 0.074 },
    Back: { verified: true, centerX: 0.500, top: 0.135, width: 0.270, maxHeight: 0.260 },
  },
  // Heather Blend Tee — Next Level 6210. The 3600's boxes, but for the sleeve:
  // this one is shot with the sleeve a touch closer in and lower, and the shirt
  // a touch right of centre, so the right sleeve is not an exact mirror.
  NL6210: {
    "Left Chest": { verified: true, centerX: 0.603, top: 0.215, width: 0.092, maxHeight: 0.074 },
    "Center Chest": { verified: true, centerX: 0.500, top: 0.205, width: 0.184, maxHeight: 0.130 },
    Front: { verified: true, centerX: 0.500, top: 0.205, width: 0.270, maxHeight: 0.250 },
    "Oversize Front": { verified: true, centerX: 0.500, top: 0.195, width: 0.322, maxHeight: 0.276 },
    "Left Sleeve": { verified: true, centerX: 0.828, top: 0.275, width: 0.063, maxHeight: 0.050 },
    "Right Sleeve": { verified: true, centerX: 0.184, top: 0.275, width: 0.063, maxHeight: 0.050 },
    "Collar Back": { verified: true, centerX: 0.500, top: 0.090, width: 0.058, maxHeight: 0.046 },
    "Upper Back": { verified: true, centerX: 0.500, top: 0.115, width: 0.276, maxHeight: 0.074 },
    Back: { verified: true, centerX: 0.500, top: 0.135, width: 0.270, maxHeight: 0.260 },
  },
  // Classic Hoodie — Gildan 18500. Front placements start below the hood
  // opening and end above the pouch pocket; the drawcords hang over the top
  // of the art, as they do on a real print. Back placements sit just under
  // the point of the hood. No oversize front (it would run over the pocket)
  // and no collar back (the hood covers it) — see lib/print-placements.ts.
  // The sleeve is printed down the arm, so its box is tall and narrow.
  "395": {
    "Left Chest": { verified: true, centerX: 0.635, top: 0.225, width: 0.108, maxHeight: 0.086 },
    "Center Chest": { verified: true, centerX: 0.500, top: 0.220, width: 0.216, maxHeight: 0.130 },
    Front: { verified: true, centerX: 0.500, top: 0.220, width: 0.310, maxHeight: 0.260 },
    "Left Sleeve": { verified: true, centerX: 0.850, top: 0.360, width: 0.054, maxHeight: 0.250 },
    "Right Sleeve": { verified: true, centerX: 0.150, top: 0.360, width: 0.054, maxHeight: 0.250 },
    "Upper Back": { verified: true, centerX: 0.500, top: 0.280, width: 0.324, maxHeight: 0.086 },
    Back: { verified: true, centerX: 0.500, top: 0.280, width: 0.340, maxHeight: 0.320 },
  },
};

/**
 * The zone the compositor may trust, or null.
 *
 * Null for an unknown style, an unknown placement, and — the important one —
 * a zone nobody has verified. The caller falls back to the side-by-side
 * view on null; nothing customer-facing changes until a human has looked at
 * the photo.
 *
 * `zones` is injectable for tests; production callers use the module table.
 */
export function getVerifiedGarmentZone(
  catalogStyle: string | null | undefined,
  placement: GarmentPlacement,
  zones: Record<string, StyleZones> = garmentZones
): GarmentZone | null {
  if (!catalogStyle) return null;

  const zone = zones[catalogStyle]?.[placement];

  if (!zone || !zone.verified) return null;

  return zone;
}
