/**
 * Where shop orders are kept: a PRIVATE Vercel Blob store of their own.
 *
 * ── WHY NOT THE ARTWORK STORE ─────────────────────────────────────────────
 * The store artwork already goes to ("gorilla-artwork") is PUBLIC, and a
 * public store cannot hold private blobs (lib/subscriber-store.ts learned
 * that with the newsletter list). An order record carries a customer's name,
 * email, phone and address ZIP; an unguessable public URL is not the same as
 * private. So orders need their own private store, reached with its own
 * read-write token:
 *
 *   ORDERS_BLOB_READ_WRITE_TOKEN   (or ORDERS_READ_WRITE_TOKEN, the name
 *                                   Vercel gives it when the store is
 *                                   connected with the prefix "ORDERS")
 *
 * No token means no store: nothing is written, the quote goes on exactly as
 * before, and the production page says the store is not set up. It never
 * falls back to the public store.
 *
 * ── LAYOUT ────────────────────────────────────────────────────────────────
 *   shop-orders/<GS-number>.json            in production
 *   shop-orders-preview/<GS-number>.json    on a preview deploy
 * The quote number is the pathname, so a status change overwrites the one
 * record rather than leaving a trail of copies.
 */

import { get, list, put } from "@vercel/blob";

import {
  isOrderId,
  parseShopOrderRecord,
  sortNewestFirst,
  type ShopOrderRecord,
} from "./shop-orders";

export function shopOrderToken(env: Record<string, string | undefined> = process.env): string {
  return (env.ORDERS_BLOB_READ_WRITE_TOKEN || env.ORDERS_READ_WRITE_TOKEN || "").trim();
}

export function isShopOrderStoreConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return shopOrderToken(env).length > 0;
}

export function shopOrderPrefix(vercelEnv: string | undefined = process.env.VERCEL_ENV): string {
  const name = (vercelEnv ?? "").trim().toLowerCase();
  if (name === "production") return "shop-orders/";
  return name === "preview" ? "shop-orders-preview/" : "shop-orders-dev/";
}

/** The four calls the page and the quote route need; a Map can stand in for tests. */
export type ShopOrderStore = {
  save(record: ShopOrderRecord): Promise<void>;
  read(id: string): Promise<ShopOrderRecord | null>;
  list(limit?: number): Promise<ShopOrderRecord[]>;
};

export function vercelShopOrderStore(
  token: string = shopOrderToken(),
  prefix: string = shopOrderPrefix()
): ShopOrderStore {
  const pathFor = (id: string) => `${prefix}${id}.json`;

  const readPath = async (pathname: string) => {
    const result = await get(pathname, { access: "private", token, useCache: false });
    if (!result || result.statusCode !== 200) return null;
    return parseShopOrderRecord(await new Response(result.stream).text());
  };

  return {
    async save(record) {
      if (!isOrderId(record.id)) throw new Error(`Not an order number: ${record.id}`);
      await put(pathFor(record.id), JSON.stringify(record), {
        access: "private",
        token,
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true,
        cacheControlMaxAge: 0,
      });
    },

    async read(id) {
      if (!isOrderId(id)) return null;
      return readPath(pathFor(id));
    },

    async list(limit = 100) {
      const pathnames: string[] = [];
      let cursor: string | undefined;

      do {
        const page = await list({ prefix, cursor, limit: 1000, token });
        pathnames.push(...page.blobs.map((blob) => blob.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);

      // Quote numbers start with the date, so the newest sort last by name.
      const newest = pathnames.sort().reverse().slice(0, limit);
      const records = await Promise.all(newest.map((pathname) => readPath(pathname)));

      return sortNewestFirst(records.filter((r): r is ShopOrderRecord => r !== null));
    },
  };
}

/** In memory, for tests and for a laptop with no token. */
export function memoryShopOrderStore(seed: ShopOrderRecord[] = []): ShopOrderStore & {
  records: Map<string, ShopOrderRecord>;
} {
  const records = new Map(seed.map((record) => [record.id, record]));

  return {
    records,
    async save(record) {
      records.set(record.id, structuredClone(record));
    },
    async read(id) {
      const found = records.get(id);
      return found ? structuredClone(found) : null;
    },
    async list(limit = 100) {
      return sortNewestFirst([...records.values()]).slice(0, limit);
    },
  };
}
