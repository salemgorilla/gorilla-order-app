"use client";

import ArtPlaceholder from "../../components/preview/ArtPlaceholder";
import { getSignProduct, getSignSizeLabel, type SignsDesign } from "../../lib/signs";

type Props = {
  artworkPreview: string | null;
  design: SignsDesign;
  /** "Design 2 of 3" — omitted on a single-design quote. */
  label?: string | null;
};

export default function SignsPreviewCard({
  artworkPreview,
  design,
  label,
}: Props) {
  const product = getSignProduct(design.productId);

  // Yard signs are roughly 3:4 landscape; banners are much wider. Only used to
  // shape the preview frame so the proof reads like the real thing.
  const isBanner = product.id === "vinyl-banner";
  const aspect = isBanner ? "aspect-[3/1]" : "aspect-[4/3]";

  return (
    <div className=" border-2 border-[var(--ink-black)] bg-[var(--paper)] p-5 sm:p-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">
            {label || "Digital proof"}
          </p>
          <h3 className="mt-2 text-head font-bold tracking-display">
            Live preview
          </h3>
        </div>

        <div className="tag shrink-0">
          {getSignSizeLabel(design)}
        </div>
      </div>

      <div className="mt-8">
        <div className="on-ash bg-[var(--ash)] p-5">
          <p className="eyebrow">
            {product.label} Proof
          </p>
          <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
            Preview only — final proof reviewed by Gorilla Printing
          </p>

          <div className="mt-4 grid place-items-center border-2 border-[var(--ink-black)] bg-[var(--hair)] p-6">
            <div
              className={`relative w-full ${aspect} overflow-hidden bg-[var(--paper)]`}
            >
              <div className="absolute inset-0 flex items-center justify-center p-4">
                {artworkPreview ? (
                  <img
                    src={artworkPreview}
                    alt="Sign artwork preview"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <ArtPlaceholder />
                )}
              </div>

              {design.finishing === "With H-Stakes" && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-[var(--hair)]" />
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              ["Material", design.material],
              ["Finishing", design.finishing],
              ["Sides", design.doubleSided ? "Double" : "Single"],
            ].map(([label, value]) => (
              <div key={label} className=" bg-[var(--paper)] p-3">
                <p className="text-spec font-medium text-[var(--ink-muted)]">
                  {label}
                </p>
                <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
