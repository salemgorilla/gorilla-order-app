"use client";

import { useEffect, useState } from "react";

import NumberField from "../../components/ui/NumberField";
import {
  MAX_REQUESTED_GARMENTS,
  requestedGarmentTitle,
  sameGarment,
  type RequestedGarment,
} from "../../lib/garment-request";
import type { FieldErrors } from "../../lib/validation";
import type { SsCatalogProduct } from "../types";

/**
 * The door to the quote-first path, on the garment step. Gabe, 2026-12-30:
 * "an area that says, is there something that you didn't see? And you can
 * click that, and that'll open up a notes".
 */
export function GarmentRequestEntry({
  title = "Is there something you didn't see?",
  detail = "Search other brands and styles, or tell us what you want. We'll send you an estimate first.",
  testId,
  onOpen,
}: {
  title?: string;
  detail?: string;
  testId: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onOpen}
      className="flex w-full cursor-pointer items-center justify-between gap-4 border-2 border-dashed border-[var(--rule)] bg-[var(--paper)] p-4 text-left transition-colors duration-[120ms] ease-linear hover:border-solid hover:border-[var(--ink-black)]"
    >
      <span>
        <span className="block font-bold text-[var(--ink-black)]">{title}</span>
        <span className="mt-1 block text-fine font-medium leading-5 text-[var(--ink-muted)]">
          {detail}
        </span>
      </span>
      <span aria-hidden className="text-lede font-bold text-[var(--ink-black)]">
        +
      </span>
    </button>
  );
}

type SearchState = {
  /** The words these results answer. */
  query: string;
  results: RequestedGarment[];
  more: boolean;
  failed: boolean;
};

const EMPTY: SearchState = { query: "", results: [], more: false, failed: false };

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

type Props = {
  garments: RequestedGarment[];
  notes: string;
  quantity: number;
  /** The garments with an online price, so a result that is one can say so. */
  pricedProducts: SsCatalogProduct[];
  fieldErrors?: FieldErrors;
  onChange: (updates: {
    requestedGarments?: RequestedGarment[];
    specialOrderNotes?: string;
    quantity?: number;
  }) => void;
  onPriceNow: (product: SsCatalogProduct) => void;
  onClose: () => void;
};

/**
 * One search, no catalogue to choose: the server decides who it comes from
 * and the page is told only the brand, the style and the name.
 */
export default function GarmentRequest({
  garments,
  notes,
  quantity,
  pricedProducts,
  fieldErrors,
  onChange,
  onPriceNow,
  onClose,
}: Props) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>(EMPTY);
  const wanted = query.trim();
  const canSearch = wanted.replace(/[^a-z0-9]/gi, "").length >= 2;

  useEffect(() => {
    if (!canSearch) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/garment-search?q=${encodeURIComponent(wanted)}`, {
          signal: request.signal,
        });
        if (!response.ok) throw new Error(`Garment search answered ${response.status}`);
        const data = (await response.json()) as { results?: RequestedGarment[]; more?: boolean };
        setSearch({
          query: wanted,
          results: data.results ?? [],
          more: Boolean(data.more),
          failed: false,
        });
      } catch (error) {
        if (request.signal.aborted) return;
        console.error(error);
        setSearch({ query: wanted, results: [], more: false, failed: true });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [wanted, canSearch]);

  const answered = canSearch && search.query === wanted;
  const shown = canSearch ? search.results : [];
  const full = garments.length >= MAX_REQUESTED_GARMENTS;
  const pricedProduct = (garment: RequestedGarment) =>
    pricedProducts.find(
      (product) =>
        squash(product.brandName) === squash(garment.brand) &&
        squash(product.styleName) === squash(garment.style)
    );

  const add = (garment: RequestedGarment) =>
    onChange({ requestedGarments: [...garments, garment] });
  const remove = (garment: RequestedGarment) =>
    onChange({
      requestedGarments: garments.filter((picked) => !sameGarment(picked, garment)),
    });
  const addToNotes = () => {
    onChange({ specialOrderNotes: [notes.trim(), `I'm looking for: ${wanted}`].filter(Boolean).join("\n") });
    setQuery("");
  };

  return (
    <div className="space-y-6" data-testid="garment-request">
      <div className="border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] p-5">
        <h3 className="text-lede font-bold text-[var(--gorilla-green-dark)]">
          Estimate first
        </h3>
        <p className="mt-2 text-fine font-medium leading-5 text-[var(--gorilla-green-dark)]">
          Tell us what you want and we&rsquo;ll send you an estimate. Nothing is
          printed or paid until you approve it. This takes longer than the
          garments we price online.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 min-h-[44px] cursor-pointer border border-[var(--rule)] bg-white px-4 text-fine font-bold text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)]"
        >
          Back to garments with online prices
        </button>
      </div>

      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5">
        <label htmlFor="garment-search" className="block text-lede font-semibold text-[var(--ink-black)]">
          Search for a garment
        </label>
        <p id="garment-search-hint" className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
          Type a brand, a style number or what it is.
        </p>
        <input
          id="garment-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-describedby="garment-search-hint"
          placeholder="e.g. Carhartt, Nike polo, Richardson 112"
          className="mt-3 min-h-[44px] w-full border border-[var(--rule)] bg-white px-4 py-3 font-bold text-[var(--ink-black)] outline-none focus:ring-2 focus:ring-[var(--gorilla-green)]"
        />

        <p role="status" className="mt-2 text-fine font-medium text-[var(--ink-muted)]">
          {!canSearch
            ? ""
            : !answered
            ? "Searching…"
            : search.failed
            ? "The search isn't working right now. Describe what you want below instead."
            : shown.length === 0
            ? "Nothing by that name in our search. We may still be able to get it."
            : search.more
            ? `First ${shown.length} matches. Keep typing to narrow it down.`
            : `${shown.length} ${shown.length === 1 ? "match" : "matches"}.`}
        </p>

        {answered && shown.length === 0 && (
          <button
            type="button"
            onClick={addToNotes}
            className="mt-3 min-h-[44px] cursor-pointer border border-[var(--rule)] bg-white px-4 py-2 text-left text-fine font-bold text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)]"
          >
            Ask us about &ldquo;{wanted}&rdquo;
          </button>
        )}

        {shown.length > 0 && (
          <ul
            data-testid="garment-search-results"
            className="mt-3 max-h-[26rem] divide-y divide-[var(--rule-faint)] overflow-y-auto border border-[var(--rule)] bg-white"
          >
            {shown.map((garment) => {
              const picked = garments.some((item) => sameGarment(item, garment));
              const product = pricedProduct(garment);
              return (
                <li
                  key={`${garment.brand}|${garment.style}`}
                  className="flex flex-wrap items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-fine font-bold text-[var(--ink-black)]">
                      {garment.brand} <span className="spec">{garment.style}</span>
                    </p>
                    <p className="mt-0.5 text-fine font-medium leading-5 text-[var(--ink-muted)]">
                      {garment.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {product && (
                      <button
                        type="button"
                        onClick={() => onPriceNow(product)}
                        className="min-h-[44px] cursor-pointer bg-[var(--gorilla-green)] px-4 text-fine font-bold text-white transition-colors duration-[120ms] ease-linear hover:bg-[var(--gorilla-green-dark)]"
                      >
                        Price it now
                      </button>
                    )}
                    <button
                      type="button"
                      aria-pressed={picked}
                      aria-label={`${picked ? "Remove" : "Add"} ${requestedGarmentTitle(garment)}`}
                      disabled={!picked && full}
                      onClick={() => (picked ? remove(garment) : add(garment))}
                      className={`min-h-[44px] cursor-pointer border px-4 text-fine font-bold transition-colors duration-[120ms] ease-linear disabled:cursor-not-allowed disabled:opacity-50 ${
                        picked
                          ? "border-[var(--gorilla-green)] bg-[var(--surface-ok)] text-[var(--gorilla-green-dark)]"
                          : "border-[var(--rule)] bg-white text-[var(--ink-black)] hover:border-[var(--ink-black)]"
                      }`}
                    >
                      {picked ? "Added" : "Add"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {garments.length > 0 && (
        <div
          data-testid="requested-garments"
          className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5"
        >
          <p className="eyebrow">Garments to quote</p>
          <ul className="mt-3 space-y-2">
            {garments.map((garment) => (
              <li
                key={`${garment.brand}|${garment.style}`}
                className="flex items-center justify-between gap-3 border border-[var(--rule)] bg-white p-3"
              >
                <div className="min-w-0">
                  <p className="text-fine font-bold text-[var(--ink-black)]">
                    {garment.brand} <span className="spec">{garment.style}</span>
                  </p>
                  <p className="mt-0.5 text-fine font-medium leading-5 text-[var(--ink-muted)]">
                    {garment.name}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${requestedGarmentTitle(garment)}`}
                  onClick={() => remove(garment)}
                  className="min-h-[44px] shrink-0 cursor-pointer px-3 text-fine font-bold text-[var(--ink-black)] underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5">
        <NumberField
          id="garment-request-quantity"
          label="Roughly how many?"
          value={quantity}
          min={1}
          step={1}
          className="max-w-[220px]"
          snap={(value) => Math.max(1, Math.round(value))}
          onChange={(value) => onChange({ quantity: value })}
          error={fieldErrors?.quantity}
        />
      </div>

      <div
        className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5"
        data-invalid={fieldErrors?.specialOrderNotes ? "true" : undefined}
      >
        <label htmlFor="garment-request-notes" className="block text-lede font-semibold text-[var(--ink-black)]">
          Tell us about it
        </label>
        <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
          Colors, sizes, print or embroidery, and where it goes. If it
          wasn&rsquo;t in the search, describe it here.
        </p>
        <textarea
          id="garment-request-notes"
          rows={4}
          value={notes}
          onChange={(event) => onChange({ specialOrderNotes: event.target.value })}
          placeholder="e.g. Black, small logo embroidered on the front, about half L and XL"
          aria-invalid={fieldErrors?.specialOrderNotes ? true : undefined}
          aria-describedby={
            fieldErrors?.specialOrderNotes ? "garment-request-notes-error" : undefined
          }
          className={`mt-3 w-full bg-white px-4 py-3 font-bold text-[var(--ink-black)] outline-none focus:ring-2 focus:ring-[var(--gorilla-green)] ${
            fieldErrors?.specialOrderNotes
              ? "border-2 border-[var(--rush-red)]"
              : "border border-[var(--rule)]"
          }`}
        />
        {fieldErrors?.specialOrderNotes && (
          <p
            id="garment-request-notes-error"
            className="mt-1 text-fine font-bold text-[var(--rush-red)]"
          >
            {fieldErrors.specialOrderNotes}
          </p>
        )}
      </div>
    </div>
  );
}
