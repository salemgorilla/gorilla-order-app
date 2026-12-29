"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { SHOP_ORDER_STATUSES, type ShopOrderStatus } from "../../lib/shop-orders";

/** Moves one order along. Saves on change; says so if it could not. */
export default function StatusPicker({ id, status }: { id: string; status: ShopOrderStatus }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  const change = async (next: ShopOrderStatus) => {
    const previous = value;
    setValue(next);
    setState("saving");
    try {
      const response = await fetch(`/api/production/orders/${encodeURIComponent(id)}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState("idle");
      router.refresh();
    } catch {
      setValue(previous);
      setState("error");
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <label className="sr-only" htmlFor={`status-${id}`}>
        Status for {id}
      </label>
      <select
        id={`status-${id}`}
        value={value}
        disabled={state === "saving"}
        onChange={(event) => change(event.target.value as ShopOrderStatus)}
        className="border border-[var(--rule)] bg-[var(--paper)] p-2 text-fine font-bold text-[var(--ink-black)]"
      >
        {SHOP_ORDER_STATUSES.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.label}
          </option>
        ))}
      </select>
      {state === "error" ? (
        <span role="alert" className="text-fine font-bold text-[var(--ink-warn)]">
          Not saved
        </span>
      ) : null}
    </span>
  );
}
