import { isShopOrderStoreConfigured, vercelShopOrderStore, type ShopOrderStore } from "./shop-order-store";
import { isStripeConfigured, stripeShopOrderStore } from "./stripe-checkout";

/**
 * Where the production page reads orders from.
 *
 * Stripe when it is set up: paid orders live in their checkout sessions
 * (lib/stripe-checkout.ts), so nothing else needs provisioning. Otherwise the
 * private order store, if one was connected. Otherwise none, and the page
 * says so rather than showing an empty list that looks like a quiet day.
 */
export function productionStore(): { store: ShopOrderStore; source: "stripe" | "blob" } | null {
  if (isStripeConfigured()) return { store: stripeShopOrderStore(), source: "stripe" };
  if (isShopOrderStoreConfigured()) return { store: vercelShopOrderStore(), source: "blob" };
  return null;
}
