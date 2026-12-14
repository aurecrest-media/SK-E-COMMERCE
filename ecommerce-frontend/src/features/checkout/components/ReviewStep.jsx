import { FiEdit2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Image } from '@/components/ui/Image';
import { RETURN_WINDOW_DAYS } from '@/data/policies';
import { ROUTES, SHIPPING_METHODS } from '@/lib/constants';
import { formatCurrency } from '@/lib/formatCurrency';
import { lineTotal } from '@/lib/calculateTotals';
import { primaryImage } from '@/lib/productImage';

const CARD = 'rounded-card border border-border bg-surface-raised p-5';

/** @param {{title: string, onEdit: () => void, children: import('react').ReactNode}} props */
function ReviewCard({ title, onEdit, children }) {
  return (
    <section className={CARD}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-brand-700 hover:text-brand-800 inline-flex items-center gap-1.5 text-xs transition-colors"
        >
          <FiEdit2 aria-hidden="true" className="size-3.5" />
          Edit
        </button>
      </div>
      {children}
    </section>
  );
}

/** Links open in a new tab so the shopper does not lose their place in checkout. */
function PolicyLink({ to, children }) {
  return (
    <Link
      to={to}
      target="_blank"
      rel="noopener"
      className="text-content underline underline-offset-2 hover:no-underline"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}

/**
 * Shown right above the pay buttons, so the Terms and policies are presented
 * before the shopper pays, not only in the footer.
 */
function OrderTermsNotice() {
  return (
    <p className="text-content-muted text-xs leading-relaxed">
      By placing your order, you agree to our <PolicyLink to={ROUTES.TERMS}>Terms</PolicyLink> and
      acknowledge our <PolicyLink to={ROUTES.PRIVACY}>Privacy Notice</PolicyLink>. Unopened products
      can be returned within {RETURN_WINDOW_DAYS} days of delivery; see our{' '}
      <PolicyLink to={ROUTES.RETURNS}>Returns</PolicyLink> and{' '}
      <PolicyLink to={ROUTES.SHIPPING}>Shipping</PolicyLink> policies.
    </p>
  );
}

/**
 * @param {object} props
 * @param {object} props.form the useCheckoutForm instance
 * @param {object[]} props.lines
 * @param {object} props.totals
 * @param {boolean} props.isPlacing
 * @param {string|null} props.submitError
 * @param {() => void} props.onPlaceOrder
 * @param {(step: string) => void} props.onEditStep
 * @param {import('react').ReactNode} [props.paySlot] real checkout: the payment buttons,
 *   shown instead of the demo card summary, item list and Place order button
 */
export function ReviewStep({
  form,
  lines,
  totals,
  isPlacing,
  submitError,
  onPlaceOrder,
  onEditStep,
  paySlot = null,
}) {
  const { values } = form;
  const method = SHIPPING_METHODS.find((m) => m.id === form.shippingMethodId);
  const last4 = values.cardNumber.replace(/\D/g, '').slice(-4);

  return (
    <div className="space-y-5">
      {submitError && (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-field bg-danger-50 text-danger-600 px-3.5 py-3 text-sm"
        >
          {submitError}
        </p>
      )}

      <div className={paySlot ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>
        <ReviewCard title="Deliver to" onEdit={() => onEditStep('shipping')}>
          <address className="text-content-muted text-sm leading-relaxed not-italic">
            <span className="text-content block font-medium">
              {values.firstName} {values.lastName}
            </span>
            {values.address1}
            {values.address2 && <>, {values.address2}</>}
            <br />
            {values.city}, {values.state} {values.postalCode}
            <br />
            {values.email}
            <br />
            {values.phone}
          </address>
          <p className="border-border mt-3 border-t pt-3 text-sm">
            <span className="font-medium">{method?.label}</span>
            <span className="text-content-muted">, {method?.detail}</span>
          </p>
        </ReviewCard>

        {!paySlot && (
          <ReviewCard title="Paying with" onEdit={() => onEditStep('payment')}>
            <p className="text-content-muted text-sm leading-relaxed">
              <span className="text-content block font-medium">{values.cardholder}</span>
              Card ending {last4}
              <br />
              Expires {values.cardExpiry}
            </p>
          </ReviewCard>
        )}
      </div>

      {/* With PayPal the order summary already lists the items. */}
      {!paySlot && (
        <section className={CARD}>
          <h3 className="mb-3 text-sm font-semibold">
            {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'}
          </h3>
          <ul className="divide-border divide-y">
            {lines.map((line) => (
              <li key={line.id} className="flex items-center gap-3 py-3">
                <Image
                  name={primaryImage(line.product)}
                  alt=""
                  sizes="3.5rem"
                  ratio="aspect-square"
                  className="rounded-field w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{line.product.title}</p>
                  <p className="text-content-subtle text-xs">
                    Qty {line.qty}
                    {[line.size, line.color].filter(Boolean).map((v) => ` · ${v}`)}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {formatCurrency(lineTotal(line))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {paySlot ? (
        <section className={CARD} aria-labelledby="pay-heading">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 id="pay-heading" className="text-sm font-semibold">
              Pay securely
            </h3>
            <p className="text-sm font-medium tabular-nums">{formatCurrency(totals.total)}</p>
          </div>
          <div className="mb-4">
            <OrderTermsNotice />
          </div>
          {paySlot}
          <button
            type="button"
            onClick={() => onEditStep('shipping')}
            className="text-content-muted hover:text-content mt-3 text-xs transition-colors"
          >
            Back to shipping
          </button>
        </section>
      ) : (
        <>
          <OrderTermsNotice />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button
              size="lg"
              className="sm:flex-1"
              isLoading={isPlacing}
              disabled={lines.length === 0}
              onClick={onPlaceOrder}
            >
              Place order · {formatCurrency(totals.total)}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => onEditStep('payment')}>
              Back to payment
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
