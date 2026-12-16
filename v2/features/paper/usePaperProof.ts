"use client";

import { useEffect, useState } from "react";

import type { PaperSpec } from "../../lib/paper";
import {
  evaluateProof,
  layoutFromArt,
  type PaperProofPayload,
  type ProofDelivery,
  type ProofLayoutBy,
  type ProofSideId,
  type ProofSideRead,
  type ProofSideResult,
} from "../../lib/paper-proof-checks";
import { paperGuidanceCopy, paperGuidanceGeneric } from "../../lib/paper-proof-copy";
import type { Corner } from "../../lib/paper-proof-layout";
import {
  paperPrintsBack,
  paperProofDefaultLayout,
  paperProofGeometry,
  type ProofGeometry,
  type ProofLayout,
} from "../../lib/paper-proof-geometry";
import { planProofAttachments } from "../../lib/paper-proof-attach";
import { buildPaperProofPayload } from "../../lib/paper-proof-payload";
import { exceedsReadLimit, readProofFile } from "../../lib/paper-proof-read";
import { renderPaperProofPng } from "../../lib/paper-proof-render";

/** A read that has finished: a drawn picture, or a file we only received. */
type FinishedRead = Awaited<ReturnType<typeof readProofFile>>;

type SideFile = { file: File; url: string; read: FinishedRead };

/**
 * One file, read once, keyed by the File itself.
 *
 * The object URL the picture is drawn from is made HERE, from the same File
 * the numbers are read from, and revoked when the file changes. The page's own
 * preview URL is not used: it is swapped before the file lands in the order
 * (the upload awaits an analysis in between), so reading from it could pair
 * the new picture with the old file's numbers.
 *
 * Returns null for no file, "reading" until the read lands, and the finished
 * read after. A result that arrives for a file that has since been replaced is
 * dropped (`stale`), the same guard useMockup keeps for its own async result.
 */
function useSideFile(file: File | null): SideFile | "reading" | null {
  const [tracked, setTracked] = useState<File | null>(file);
  const [done, setDone] = useState<SideFile | null>(null);

  // A different file starts from nothing. Done while rendering, not in an
  // effect, so no frame ever pairs a new file with the old one's picture.
  if (tracked !== file) {
    setTracked(file);
    setDone(null);
  }

  useEffect(() => {
    if (!file) return;

    const url = URL.createObjectURL(file);
    let stale = false;

    readProofFile(file, url).then((read) => {
      if (!stale) setDone({ file, url, read });
    });

    return () => {
      stale = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  if (!file) return null;
  return done && done.file === file ? done : "reading";
}

function readOf(file: File | null, loaded: SideFile | "reading" | null): ProofSideRead {
  if (!file) return { kind: "none" };
  if (loaded === null || loaded === "reading") return { kind: "reading" };
  return loaded.read;
}

export type PaperProofSideView = {
  result: ProofSideResult;
  /** What the picture is drawn from. Null unless a PNG or JPG was read. */
  url: string | null;
  fileName: string | null;
};

export type PaperProofModel = {
  /** False for every product with no measured guides: the page shows its plain preview. */
  supported: boolean;
  geometry: ProofGeometry | null;
  layout: ProofLayout;
  layoutBy: ProofLayoutBy;
  printsBack: boolean;
  /** The side the card is showing. Always "front" while the back is blank. */
  side: ProofSideId;
  sides: Record<ProofSideId, PaperProofSideView | null>;
  corner: Corner | null;
  /** The back file, only while the back prints. Safe to ship as it stands. */
  backFile: File | null;
  /**
   * How each side's art is coming, for a side with no file: upload (the
   * default), email, later, or another type or size sent separately. A file on
   * a side settles it as upload, so this is only ever read for an empty side.
   */
  delivery: Record<ProofSideId, ProofDelivery>;
  /**
   * The artwork spec sheet's paper rows: measured ones for a size with guides,
   * the generic ones for any other paper product, and null outside the paper
   * flow (which keeps the sheet exactly as it was).
   */
  guidance: { good: string; bleed: string; safe: string } | null;
  /** What goes into the order payload, for the page to spread. Empty when unsupported. */
  orderFields: { paperProof?: PaperProofPayload };
  setLayout: (layout: ProofLayout) => void;
  setSide: (side: ProofSideId) => void;
  setCorner: (corner: Corner | null) => void;
  setBackFile: (file: File | null) => void;
  setDelivery: (side: ProofSideId, delivery: ProofDelivery) => void;
  /**
   * The pictures the shop receives: for each side with a drawn picture, the
   * customer's art with the three lines over it, as a PNG named for its side,
   * ready to append to the request as `proof:<side>`. Only as many as fit in
   * `budgetBytes`, in order (lib/paper-proof-attach.ts); `leftOut` says some
   * did not, so the shop is told. Never throws: a proof is a courtesy.
   */
  proofParts: (budgetBytes: number) => Promise<{
    parts: { field: string; blob: Blob; filename: string }[];
    bytes: number;
    leftOut: boolean;
  }>;
  /** A new quote begins: every choice made for the last one goes. */
  reset: () => void;
};

type Pin = { productId: string; size: string; file: File | null; layout: ProofLayout };

/**
 * The paper proof, as ONE model.
 *
 * Reads, checks, the layout and the payload are all derived here from the
 * spec and the files, so what the card shows and what the shop is told cannot
 * come from two places. The page calls this once and passes the result on.
 *
 * Does nothing at all unless `enabled` (the paper flow) and the spec has
 * measured guides: no file is decoded for stickers, signs or apparel.
 *
 * ── THE LAYOUT, WHO DECIDES ───────────────────────────────────────────────
 * The customer's own tap (a "pin"), then the shape of their art, then the
 * product's default. A pin is remembered against the front file it was made
 * for: a new file is a new question, and "follow the art" applies afresh.
 */
export function usePaperProof(input: {
  enabled: boolean;
  spec: PaperSpec;
  frontFile: File | null;
}): PaperProofModel {
  const { enabled, spec, frontFile } = input;

  const defaultLayout = enabled ? paperProofDefaultLayout(spec) : null;
  const supported = defaultLayout !== null;
  const printsBack = supported && paperPrintsBack(spec);

  const [backFileState, setBackFileState] = useState<File | null>(null);
  const [deliveryState, setDeliveryState] = useState<Record<ProofSideId, ProofDelivery>>({
    front: "upload",
    back: "upload",
  });
  const [pin, setPin] = useState<Pin | null>(null);
  const [sideState, setSideState] = useState<ProofSideId>("front");
  const [corner, setCorner] = useState<Corner | null>(null);

  const backFile = printsBack ? backFileState : null;

  // A file on a side settles it: whatever was said about sending that side
  // another way no longer applies, and must not come back if the file is later
  // taken off. Done while rendering, for the same reason as useSideFile's reset,
  // and only when there is something to reset, so it settles in one pass.
  if (frontFile && deliveryState.front !== "upload") {
    setDeliveryState((state) => ({ ...state, front: "upload" }));
  }
  if (backFileState && deliveryState.back !== "upload") {
    setDeliveryState((state) => ({ ...state, back: "upload" }));
  }

  const frontLoaded = useSideFile(supported ? frontFile : null);
  const backLoaded = useSideFile(backFile);

  const frontRead = readOf(supported ? frontFile : null, frontLoaded);
  const backRead = readOf(backFile, backLoaded);

  const pinned =
    pin && pin.productId === spec.productId && pin.size === spec.size && pin.file === frontFile
      ? pin.layout
      : null;
  const artLayout = supported
    ? layoutFromArt(printsBack ? [frontRead, backRead] : [frontRead], spec)
    : null;

  const layout: ProofLayout = pinned ?? artLayout ?? defaultLayout ?? "wide";
  const layoutBy: ProofLayoutBy = pinned ? "choice" : artLayout ? "art" : "default";
  const geometry = supported ? paperProofGeometry(spec, layout) : null;

  const results = geometry
    ? evaluateProof({
        geometry,
        front: frontRead,
        back: printsBack ? backRead : null,
        delivery: deliveryState,
      })
    : [];

  const view = (
    id: ProofSideId,
    file: File | null,
    loaded: SideFile | "reading" | null
  ): PaperProofSideView | null => {
    const result = results.find((entry) => entry.side === id);
    if (!result) return null;

    return {
      result,
      url: loaded && loaded !== "reading" && loaded.read.kind === "image" ? loaded.url : null,
      fileName: file?.name ?? null,
    };
  };

  return {
    supported: geometry !== null,
    geometry,
    layout,
    layoutBy,
    printsBack,
    side: printsBack && sideState === "back" ? "back" : "front",
    sides: {
      front: view("front", frontFile, frontLoaded),
      back: printsBack ? view("back", backFile, backLoaded) : null,
    },
    corner,
    backFile,
    delivery: deliveryState,
    guidance: enabled ? (geometry ? paperGuidanceCopy(geometry) : paperGuidanceGeneric()) : null,
    orderFields: geometry
      ? {
          paperProof: buildPaperProofPayload({
            templateId: geometry.templateId,
            layout,
            layoutBy,
            sides: results,
          }),
        }
      : {},
    setLayout: (next) =>
      setPin({ productId: spec.productId, size: spec.size, file: frontFile, layout: next }),
    setSide: setSideState,
    setCorner,
    setBackFile: setBackFileState,
    setDelivery: (side, delivery) => setDeliveryState((state) => ({ ...state, [side]: delivery })),
    proofParts: async (budgetBytes) => {
      const made: { field: string; blob: Blob; filename: string; size: number }[] = [];

      for (const id of ["front", "back"] as const) {
        const entry = id === "front" ? view("front", frontFile, frontLoaded) : view("back", backFile, backLoaded);
        if (!geometry || !entry?.url) continue;

        // A picture too large to read the edge of is too large to decode a
        // second time for a courtesy: the shop has the file itself.
        const px = entry.result.px;
        if (px && exceedsReadLimit(px.w, px.h)) continue;

        const blob = await renderPaperProofPng({
          geometry,
          fit: entry.result.fit ?? null,
          artUrl: entry.url,
          side: id,
        });

        if (blob) made.push({ field: `proof:${id}`, blob, filename: `gorilla-proof-${id}.png`, size: blob.size });
      }

      const plan = planProofAttachments(made, budgetBytes);
      return { parts: plan.attached, bytes: plan.bytes, leftOut: plan.leftOut };
    },
    reset: () => {
      setBackFileState(null);
      setDeliveryState({ front: "upload", back: "upload" });
      setPin(null);
      setSideState("front");
      setCorner(null);
    },
  };
}
