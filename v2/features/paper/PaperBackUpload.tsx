"use client";

import UploadBox from "../../components/upload/UploadBox";
import { BACK_UPLOAD_COPY } from "../../lib/paper-proof-copy";
import type { PaperProofModel } from "./usePaperProof";

/**
 * Order Desk — the optional back-art box on the artwork step.
 *
 * Shown only while the back prints (the model says so), and only for a size
 * that has a proof. Optional like the front: a printed back with no file is a
 * note on the proof ("Back not added"), never a reason a quote cannot be sent.
 * The file lives in the proof model, which drops it the moment the back goes
 * blank, so a file left behind can never ship.
 *
 * The precedent is the 50 Hoodie Special's back file, and the shop email
 * already labels a "back" part "Back art" and the order's own file "Front art".
 */
export default function PaperBackUpload({
  proof,
  directUploadEnabled,
}: {
  proof: PaperProofModel;
  directUploadEnabled: boolean;
}) {
  if (!proof.printsBack) return null;

  return (
    <div className="space-y-2" data-testid="paper-back-upload">
      <p className="text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
        {BACK_UPLOAD_COPY.heading}
      </p>
      <p className="text-fine font-medium leading-5 text-[var(--ink-muted)]">{BACK_UPLOAD_COPY.body}</p>

      <UploadBox
        onFileSelected={proof.setBackFile}
        fileName={proof.backFile?.name || null}
        fileSizeBytes={proof.backFile?.size ?? null}
        directUploadEnabled={directUploadEnabled}
        previewUrl={proof.sides.back?.url ?? null}
      />

      {proof.backFile && (
        <button
          type="button"
          onClick={() => proof.setBackFile(null)}
          className="min-h-[44px] cursor-pointer text-fine font-bold underline underline-offset-2"
        >
          {BACK_UPLOAD_COPY.remove}
        </button>
      )}
    </div>
  );
}
