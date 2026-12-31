"use client";

import { useEffect, useState } from "react";

import { composeGarmentMockup } from "../../lib/garment-composite";
import { getVerifiedGarmentZone, type GarmentZone } from "../../lib/garment-zones";
import { getPrintPlacement, isHeadwear } from "../../lib/print-placements";

type Props = {
  artworkPreview: string | null;
  garmentType: string;
  garmentColor: string;
  garmentImage?: string | null;
  /**
   * The same colour's BACK photograph. A back placement is measured against
   * the back photo (lib/garment-zones.ts), so it can only be composited onto
   * that photo — drawn on the front photo it would sit on the chest.
   */
  garmentBackImage?: string | null;
  /**
   * S&S styleID, when the catalog has loaded. Keys the placement-zone lookup
   * in lib/garment-zones.ts — absent, unknown, or unverified all mean the
   * side-by-side view below, automatically.
   */
  catalogStyle?: string | null;
  /**
   * The real colour from the S&S catalog (`color1`), when the catalog has
   * loaded. Preferred over the local map below, which only covers the seven
   * fallback names and cannot know a style's actual blank.
   */
  garmentColorHex?: string | null;
  printLocations: string[];
  inkColors: string;
  quantity: number;
  /**
   * Show the FRONT and the BACK together when both are picked, instead of the
   * front alone. Off for every regular quote (the front wins there, as it
   * always has); on for the 50 Hoodie Special, which prints front and back
   * for one price (Gabe, 2026-11-30).
   */
  showBothSides?: boolean;
  /**
   * A separate file for the back print, when the customer added one. Without
   * it the one file is drawn on both sides.
   */
  backArtworkPreview?: string | null;
};

type Face = {
  zone: GarmentZone | null;
  extraZones: GarmentZone[];
  image: string | null | undefined;
  art: string | null;
  placement: string | null;
};

/**
 * One composited mockup, kept WITH the inputs it was composed from and
 * rendered only while they still match (see the note on mockupKey below).
 * Called once per face, unconditionally, because hooks cannot be conditional.
 */
function useMockup(face: Face): string | null {
  const key =
    face.zone && face.image && face.art
      ? `${face.image}|${face.art}|${face.placement}`
      : null;
  const [mockup, setMockup] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!face.zone || !face.image || !face.art || !key) return;

    let cancelled = false;

    composeGarmentMockup({
      garmentUrl: face.image,
      artworkUrl: face.art,
      zone: face.zone,
      extraZones: face.extraZones,
    }).then((url) => {
      // A failed composite resolves null (never throws), which lands us in
      // the side-by-side view — losing the mockup must never lose the page.
      if (!cancelled && url) setMockup({ key, url });
    });

    return () => {
      cancelled = true;
    };
    // extraZones is derived from the same placement string `key` holds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face.zone, face.image, face.art, key]);

  return mockup && mockup.key === key ? mockup.url : null;
}

/**
 * Garment blanks — the colour of physical product, NOT interface tokens.
 *
 * DESIGN-SYSTEM.md §3 is explicit that these must never be swept into the
 * palette: you design onto the blank, it is not a UI surface. Kept local, and
 * now used only to fill a swatch in the spec row so the customer can see which
 * colour they picked. A real `colorHex` from the catalog wins when present.
 */
const garmentColors: Record<string, string> = {
  Black: "#171717",
  White: "#f8f5ee",
  "Heather Gray": "#9ca3af",
  Navy: "#1e3a5f",
  "Forest Green": "#2E5037",
  Red: "#b7352d",
  "Custom / Not Sure": "#6f695e",
};

function getSwatchColor(color: string, colorHex?: string | null) {
  const trimmed = colorHex?.trim();

  if (trimmed) {
    // S&S returns bare values as often as prefixed ones.
    return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  }

  return garmentColors[color] || "#6f695e";
}

/**
 * Order Desk — apparel proof.
 *
 * This replaces a garment drawn out of absolutely-positioned divs. That
 * component was not merely off-system, it was wrong in two ways that mattered
 * more than the styling:
 *
 *   1. The real S&S photograph was rendered last, over the whole box, so the
 *      drawing underneath was already dead weight — and at opacity-95 the fake
 *      shirt bled through, tinting every white tee with the default green.
 *   2. The artwork overlays were pinned at coordinates tuned to the drawn
 *      body. The photo is object-contain, so where the chest actually lands
 *      depends on that photo's aspect and crop. The customer was shown their
 *      art at an arbitrary spot on a real garment and told it was a proof.
 *
 * So the artwork and the garment are shown as two separate framed items, and
 * the print locations are listed as text. Nothing here claims a placement it
 * cannot back up. A composite proof is worth building, but the placement has
 * to be derived from the photograph rather than from constants — that is its
 * own piece of work, not a coat of paint on this one.
 */
export default function ApparelPreview({
  artworkPreview,
  garmentType,
  garmentColor,
  garmentImage,
  garmentBackImage,
  garmentColorHex,
  catalogStyle,
  printLocations,
  inkColors,
  quantity,
  showBothSides = false,
  backArtworkPreview = null,
}: Props) {
  const swatch = getSwatchColor(garmentColor, garmentColorHex);
  // A hat is stitched, not printed (lib/embroidery.ts).
  const embroidered = isHeadwear(catalogStyle);

  /**
   * The composited mockup, for the styles where a human has verified where
   * the print area sits in the photograph — and ONLY those. Everything else
   * falls through to the side-by-side view below, which is the honest
   * default this component exists for. There is no flag to remember to
   * flip: the absence of a verified zone IS the fallback trigger.
   *
   * The front face wins when both are picked — one composite, matching the
   * face of the shirt a customer pictures — and every placement picked on
   * that face is drawn on it (a left chest AND a sleeve, say). Placements
   * with no verified zone are left off; with none at all, side by side.
   */
  const frontPlacements = printLocations.filter(
    (location) => (getPrintPlacement(location)?.side ?? "front") === "front"
  );
  const side = frontPlacements.length
    ? ("front" as const)
    : printLocations.length
    ? ("back" as const)
    : null;
  const sidePlacements = side === "front"
    ? frontPlacements
    : printLocations.filter((location) => getPrintPlacement(location)?.side === "back");
  const placed = sidePlacements
    .map((location) => ({
      location,
      zone: getVerifiedGarmentZone(catalogStyle, location),
    }))
    .filter((item): item is { location: string; zone: GarmentZone } =>
      Boolean(item.zone)
    );
  const zone = placed[0]?.zone ?? null;
  const extraZones = placed.slice(1).map((item) => item.zone);
  const placement = placed.map((item) => item.location).join(" + ") || null;
  // The photograph the zones were measured on. No back photo, no back
  // mockup: the side-by-side view is the honest fallback, as for any
  // missing zone.
  const placementImage = side === "back" ? garmentBackImage : garmentImage;

  /**
   * Both faces, for a product that prints both for one price. Built the same
   * way as the single face above; the back draws its own file when the
   * customer gave one, and otherwise the one file (Gabe, 2026-11-30: one
   * image on a front-and-back order prints on both).
   */
  const placedFor = (faceSide: "front" | "back") =>
    printLocations
      .filter(
        (location) =>
          (getPrintPlacement(location)?.side ?? "front") === faceSide
      )
      .map((location) => ({
        location,
        zone: getVerifiedGarmentZone(catalogStyle, location),
      }))
      .filter((item): item is { location: string; zone: GarmentZone } =>
        Boolean(item.zone)
      );
  const frontFacePlaced = showBothSides ? placedFor("front") : [];
  const backFacePlaced = showBothSides ? placedFor("back") : [];

  const frontFace: Face = showBothSides
    ? {
        zone: frontFacePlaced[0]?.zone ?? null,
        extraZones: frontFacePlaced.slice(1).map((item) => item.zone),
        image: garmentImage,
        art: artworkPreview,
        placement: frontFacePlaced.map((item) => item.location).join(" + ") || null,
      }
    : { zone, extraZones, image: placementImage, art: artworkPreview, placement };
  const backFace: Face = {
    zone: backFacePlaced[0]?.zone ?? null,
    extraZones: backFacePlaced.slice(1).map((item) => item.zone),
    image: garmentBackImage,
    art: backArtworkPreview ?? artworkPreview,
    placement: backFacePlaced.map((item) => item.location).join(" + ") || null,
  };

  const frontMockup = useMockup(frontFace);
  const backMockup = useMockup(backFace);
  const mockupUrl = frontMockup;
  const faces = [
    { label: frontFace.placement, url: frontMockup, name: "front" },
    { label: backFace.placement, url: backMockup, name: "back" },
  ].filter((face) => face.url && (showBothSides || face.name === "front"));

  return (
    <div className="border border-[var(--rule)] bg-white p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Apparel Proof</p>
          <h3 className="mt-2 text-head font-bold tracking-display">
            Live Preview
          </h3>
        </div>

        <div className="shrink-0 bg-[var(--gorilla-green)] px-4 py-2 text-fine font-bold text-white">
          {garmentType}
        </div>
      </div>

      <div className="mt-8 bg-[var(--shirt-blank)] p-5">
        <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Garment &amp; Artwork</p>

              {/* Says exactly what this is. The previous caption implied a
                  placed proof while showing artwork at coordinates that did
                  not correspond to the photograph. */}
              <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
                Preview only — shown side by side, not to final size or
                position. Gorilla Salem reviews the real proof before printing.
              </p>
            </div>

            <p className="spec shrink-0 border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-spec text-[var(--ink-muted)]">
              {quantity} pcs
            </p>
          </div>

          {mockupUrl || faces.length ? (
            <div
              className={`mt-4 grid gap-3 ${faces.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
              data-testid="apparel-mockups"
            >
              {faces.map((face) => (
                <figure
                  key={face.name}
                  className="border border-[var(--rule)] bg-[var(--paper)] p-3"
                >
                  <img
                    src={face.url as string}
                    alt={
                      showBothSides
                        ? `Your artwork placed on the ${face.name} of the ${garmentColor} ${garmentType}`
                        : `Your artwork placed on the ${garmentColor} ${garmentType}`
                    }
                    className="mx-auto max-h-80 w-full object-contain"
                  />
                  <figcaption className="mt-3 border-t border-[var(--rule)] pt-2 text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                    {face.label} placement — approximate. Gorilla Salem
                    confirms the real proof before printing.
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <figure className="border border-[var(--rule)] bg-[var(--paper)] p-3">
              {garmentImage ? (
                <img
                  src={garmentImage}
                  alt={`${garmentColor} ${garmentType}`}
                  className="mx-auto h-40 w-full object-contain"
                />
              ) : (
                // Designed, not blank. Hats and any style without catalog
                // photography land here, and the old component simply drew a
                // hat instead — which was the same fiction in a different hat.
                <div className="grid h-40 place-items-center border border-dashed border-[var(--rule)] bg-[var(--shirt-blank)] p-3 text-center">
                  <div>
                    <p className="spec text-spec font-medium uppercase text-[var(--ink-muted)]">
                      No photo
                    </p>
                    <p className="mt-2 text-fine font-medium text-[var(--ink-muted)]">
                      We&rsquo;ll send a mockup with your quote.
                    </p>
                  </div>
                </div>
              )}

              <figcaption className="mt-3 border-t border-[var(--rule)] pt-2 text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                The garment
              </figcaption>
            </figure>

            <figure className="border border-[var(--rule)] bg-[var(--paper)] p-3">
              {artworkPreview ? (
                <img
                  src={artworkPreview}
                  alt="Your uploaded artwork"
                  className="mx-auto h-40 w-full object-contain"
                />
              ) : (
                <div className="grid h-40 place-items-center border border-dashed border-[var(--rule)] bg-[var(--shirt-blank)] p-3 text-center">
                  <div>
                    <p className="spec text-spec font-medium uppercase text-[var(--ink-muted)]">
                      No artwork
                    </p>
                    <p className="mt-2 text-fine font-medium text-[var(--ink-muted)]">
                      Add it on the artwork step.
                    </p>
                  </div>
                </div>
              )}

              <figcaption className="mt-3 border-t border-[var(--rule)] pt-2 text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Your artwork
              </figcaption>
            </figure>
          </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="bg-white p-3">
              <p className="text-spec font-medium uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Garment
              </p>
              <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">
                {garmentType}
              </p>
            </div>

            <div className="bg-white p-3">
              <p className="text-spec font-medium uppercase tracking-eyebrow text-[var(--ink-muted)]">
                Colour
              </p>
              <p className="mt-1 flex items-center justify-center gap-2 text-fine font-bold text-[var(--ink-black)]">
                {/* Hairline framed, or a white blank vanishes into the cell.
                    The name carries the meaning; the swatch confirms it. */}
                <span
                  aria-hidden
                  className="inline-block size-3 shrink-0 border border-[var(--rule)]"
                  style={{ backgroundColor: swatch }}
                />
                {garmentColor}
              </p>
            </div>

            <div className="bg-white p-3">
              <p className="text-spec font-medium uppercase tracking-eyebrow text-[var(--ink-muted)]">
                {embroidered ? "Decoration" : "Ink"}
              </p>
              <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">
                {inkColors}
              </p>
            </div>
          </div>

          {/* The locations are the thing the composite would have shown. Said
              as text, they are accurate; drawn on a photo, they were not. */}
          <div className="mt-3 bg-white p-3 text-center">
            <p className="text-spec font-medium uppercase tracking-eyebrow text-[var(--ink-muted)]">
              {embroidered ? "Location" : "Print Locations"}
            </p>
            <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">
              {printLocations.length > 0
                ? printLocations.join(" • ")
                : "None selected"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
