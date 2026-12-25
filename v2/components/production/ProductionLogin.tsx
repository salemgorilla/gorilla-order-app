"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Sign-in for the production page: the shop's admin secret, once a shift. */
export default function ProductionLogin() {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/production/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setError(body.message || "Could not sign in.");
        return;
      }
      setSecret("");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto mt-16 w-full max-w-md border border-[var(--rule)] bg-[var(--paper)] p-6">
      <p className="eyebrow">Staff only</p>
      <h1 className="mt-2 text-lede font-bold text-[var(--ink-black)]">Production</h1>
      <p className="mt-1 text-fine text-[var(--ink-muted)]">Sign in with the shop&apos;s admin key.</p>
      <label htmlFor="production-secret" className="mt-5 block text-fine font-semibold text-[var(--ink-black)]">
        Admin key
      </label>
      <input
        id="production-secret"
        type="password"
        autoComplete="current-password"
        value={secret}
        onChange={(event) => setSecret(event.target.value)}
        className="mt-1 w-full border border-[var(--rule)] bg-[var(--paper)] p-3 text-[var(--ink-black)]"
      />
      {error ? (
        <p role="alert" className="mt-3 bg-[var(--surface-warn)] p-3 text-fine font-bold text-[var(--ink-warn)]">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy || !secret}
        className="mt-5 min-h-[48px] w-full cursor-pointer border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-6 text-body font-bold text-[var(--paper)] hover:bg-[var(--gorilla-green-dark)] disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
