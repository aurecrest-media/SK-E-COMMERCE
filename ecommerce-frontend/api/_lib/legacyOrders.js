import { db } from './supabase.js';

/**
 * The old WooCommerce store's order history, copied once from Klaviyo (the
 * old store sent every order there as a "Placed Order" event) into
 * legacy_orders, so the Customers report knows who bought before the new
 * store opened on Dec 14, 2026. Read only from Klaviyo; nothing is sent.
 *
 * Needs KLAVIYO_PRIVATE_API_KEY with Events and Profiles read access.
 */

const KLAVIYO_API = 'https://a.klaviyo.com/api';
const REVISION = '2025-01-15';
// The old store's "Placed Order" metric in the owner's Klaviyo account
// (WooCommerce integration). The new store's orders use a different metric.
const WOO_PLACED_ORDER_METRIC = 'VK3Gwr';
const MAX_PAGES = 30;

const cents = (dollars) => Math.round((Number(dollars) || 0) * 100);
const text = (value, max = 120) => {
  const clean = String(value ?? '').trim();
  return clean ? clean.slice(0, max) : null;
};

/**
 * One Klaviyo event to one legacy_orders row, or null for test orders and
 * events without an order id.
 * @param {object} event Klaviyo event resource
 * @param {Map<string, object>} profiles included profiles by id
 */
export function toLegacyOrder(event, profiles) {
  const props = event?.attributes?.event_properties ?? {};
  const extra = props.$extra ?? {};
  const orderId = extra.OrderId ?? props.$event_id;
  if (orderId == null || orderId === '') return null;

  const profile = profiles.get(event?.relationships?.profile?.data?.id)?.attributes ?? {};
  const billing = extra.BillingAddress ?? {};
  const firstName = text(billing.FirstName) ?? text(profile.first_name);
  const lastName = text(billing.LastName) ?? text(profile.last_name);
  if (/^test$/i.test(firstName ?? '') && /^test$/i.test(lastName ?? '')) return null;

  const items = Array.isArray(extra.Items) ? extra.Items : [];
  const lines = items.reduce((sum, item) => sum + (Number(item?.LineTotal) || 0), 0);
  const shipping = Number(extra.TotalShipping) || 0;
  const tax = Number(extra.TotalTax) || 0;
  const email = text(profile.email, 254);

  return {
    id: `woo-${orderId}`,
    order_number: text(extra.OrderNumber ?? orderId, 40),
    email: email ? email.toLowerCase() : null,
    first_name: firstName,
    last_name: lastName,
    placed_at: event?.attributes?.datetime,
    total_cents: cents(lines + shipping + tax),
    shipping_cents: cents(shipping),
    tax_cents: cents(tax),
    discount_cents: cents(extra.TotalDiscount),
    items: items.slice(0, 30).map((item) => ({
      name: text(item?.ProductName ?? item?.Name, 160),
      quantity: Number(item?.Quantity) || 1,
      totalCents: cents(item?.LineTotal),
    })),
  };
}

/** Pulls every old-store order from Klaviyo and saves it (safe to repeat). */
export async function importLegacyOrders() {
  const apiKey = process.env.KLAVIYO_PRIVATE_API_KEY;
  if (!apiKey) return { imported: 0, skipped: 'no Klaviyo key' };

  const params = new URLSearchParams({
    filter: `equals(metric_id,"${WOO_PLACED_ORDER_METRIC}")`,
    include: 'profile',
    'fields[event]': 'datetime,event_properties',
    'fields[profile]': 'email,first_name,last_name',
    'page[size]': '200',
    sort: 'datetime',
  });
  let url = `${KLAVIYO_API}/events?${params}`;
  let imported = 0;

  for (let page = 0; url && page < MAX_PAGES; page += 1) {
    const response = await fetch(url, {
      headers: {
        Authorization: `Klaviyo-API-Key ${apiKey}`,
        revision: REVISION,
        accept: 'application/vnd.api+json',
      },
    });
    if (!response.ok) {
      throw new Error(
        `Klaviyo events ${response.status}: ${(await response.text()).slice(0, 200)}`,
      );
    }
    const json = await response.json();
    const profiles = new Map((json.included ?? []).map((p) => [p.id, p]));
    const rows = (json.data ?? []).map((e) => toLegacyOrder(e, profiles)).filter(Boolean);
    if (rows.length) {
      const { error } = await db().from('legacy_orders').upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(`Supabase: ${error.message}`);
      imported += rows.length;
    }
    url = json.links?.next ?? null;
  }
  return { imported };
}

/** Imports the old store's orders the first time the Customers report opens. */
export async function ensureLegacyOrders() {
  const { count, error } = await db()
    .from('legacy_orders')
    .select('id', { count: 'exact', head: true });
  if (error || (count ?? 0) > 0) return;
  try {
    await importLegacyOrders();
  } catch (importError) {
    // The report still works with new-store orders only.
    console.error('Old store import failed', importError?.message ?? importError);
  }
}
