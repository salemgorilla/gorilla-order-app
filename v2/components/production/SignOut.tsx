"use client";

import { useRouter } from "next/navigation";

export default function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/production/login", { method: "DELETE" }).catch(() => undefined);
        router.refresh();
      }}
      className="cursor-pointer border border-[var(--rule)] px-4 py-2 text-fine font-bold text-[var(--ink-black)] hover:border-[var(--ink-black)]"
    >
      Sign out
    </button>
  );
}
