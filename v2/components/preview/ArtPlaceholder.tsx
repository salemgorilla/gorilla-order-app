/**
 * What a preview shows before the customer's art is in: the shop's own face,
 * printed on the thing they're ordering, and a line that says whose spot it
 * is. Shown big enough (96px and up) that the words in the mouth read.
 */
export default function ArtPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--paper)] p-3 text-center ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the logo file, as is */}
      <img
        src="/brand/gorilla-face.png"
        alt=""
        width={1000}
        height={1039}
        className="min-h-0 w-auto max-w-full flex-1 object-contain"
      />
      <p className="text-spec font-bold text-[var(--ink-black)]">Your art here</p>
    </div>
  );
}
