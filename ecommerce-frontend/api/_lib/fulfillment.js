import { sendOrderStatus } from './klaviyo.js';
import { addPayPalTracking, listPayPalTrackers } from './paypal.js';
import { check, db } from './supabase.js';

/**
 * Shipping an order, shared by Mark shipped in the admin and the scheduled
 * PayPal tracking check. The update only matches an order that is still
 * paid, so whichever runs first wins and the shipped email goes out once.
 */

/** The carrier's own tracking page, for the shipped email's button. */
export function trackingUrl(carrier, number) {
  if (!number) return '';
  const n = encodeURIComponent(number);
  switch (String(carrier ?? '').toLowerCase()) {
    case 'usps':
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
    case 'ups':
      return `https://www.ups.com/track?tracknum=${n}`;
    case 'fedex':
      return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    case 'dhl':
      return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`;
    default:
      return '';
  }
}

/**
 * Marks a paid order shipped and sends Fulfilled Order (the shipped email).
 * @returns {Promise<object|null>} the updated row, or null when the order
 *   was no longer paid (already shipped, refunded or cancelled)
 */
export async function markShipped(order, items, { carrier, trackingNumber, site }) {
  const [updated] = check(
    await db()
      .from('orders')
      .update({
        status: 'fulfilled',
        fulfilled_at: new Date().toISOString(),
        carrier: carrier || null,
        tracking_number: trackingNumber || null,
      })
      .eq('id', order.id)
      .eq('status', 'paid')
      .select('*'),
  );
  if (!updated) return null;
  await sendOrderStatus('Fulfilled Order', updated, items, site, {
    Carrier: carrier ?? '',
    TrackingNumber: trackingNumber ?? '',
    TrackingURL: trackingUrl(carrier, trackingNumber),
  });
  return updated;
}

/* --------------------------- PayPal tracking --------------------------- */

/** PayPal's carrier codes to the names the admin and emails use. */
const FROM_PAYPAL = { USPS: 'USPS', UPS: 'UPS', FEDEX: 'FedEx', DHL: 'DHL', DHL_API: 'DHL' };

/** Our carrier names to PayPal's codes. */
const TO_PAYPAL = { usps: 'USPS', ups: 'UPS', fedex: 'FEDEX', dhl: 'DHL' };

/**
 * The tracking PayPal holds for a payment (a label bought in PayPal adds it
 * automatically), or null when there is none yet.
 * @param {string} captureId
 * @returns {Promise<{carrier: string, trackingNumber: string}|null>}
 */
export async function trackingFromPayPal(captureId) {
  const trackers = await listPayPalTrackers(captureId);
  const live = trackers.find(
    (tracker) => tracker.tracking_number && !/CANCELLED/i.test(String(tracker.status ?? '')),
  );
  if (!live) return null;
  const code = String(live.carrier ?? '').toUpperCase();
  const carrier = (FROM_PAYPAL[code] ?? live.carrier_name_other ?? code) || '';
  return {
    carrier: String(carrier).slice(0, 40),
    trackingNumber: String(live.tracking_number).replace(/\s+/g, '').slice(0, 80),
  };
}

/**
 * Tells PayPal the tracking for an order shipped from the admin, so the
 * payment shows it (seller protection). Skips it when PayPal already has
 * that number, as it does for a label bought in PayPal. Never throws: the
 * order is already shipped, and this is a courtesy copy.
 */
export async function pushTrackingToPayPal(order, carrier, trackingNumber) {
  if (!trackingNumber || !order.paypal_order_id || !order.paypal_capture_id) return;
  try {
    const known = await listPayPalTrackers(order.paypal_capture_id);
    const same = (number) => String(number ?? '').replace(/\s+/g, '') === trackingNumber;
    if (known.some((tracker) => same(tracker.tracking_number))) return;
    const code = TO_PAYPAL[String(carrier ?? '').toLowerCase()];
    await addPayPalTracking(order.paypal_order_id, {
      capture_id: order.paypal_capture_id,
      tracking_number: trackingNumber,
      carrier: code ?? 'OTHER',
      ...(code ? {} : { carrier_name_other: carrier || 'Other' }),
      notify_payer: false,
    });
  } catch (error) {
    console.error('PayPal tracking push failed', order.number, error.issue ?? error.message);
  }
}
