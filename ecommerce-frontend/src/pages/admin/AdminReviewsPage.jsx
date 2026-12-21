import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMessageSquare } from 'react-icons/fi';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Rating } from '@/components/ui/Rating';
import { Skeleton } from '@/components/ui/Skeleton';
import { StarInput } from '@/components/ui/StarInput';
import { AdminError, formatDateTime, formatDay } from '@/features/admin';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { cn } from '@/lib/cn';
import { productPath, REVIEW_LIMITS } from '@/lib/constants';
import PRODUCTS from '@/data/products.json';
import { addStoreReview, listAdminReviews, moderateReview } from '@/services/reviewService';

const TABS = [
  { status: 'pending', label: 'Waiting', empty: 'No reviews are waiting.' },
  { status: 'published', label: 'On the site', empty: 'No new reviews on the site yet.' },
  { status: 'removed', label: 'Taken down', empty: 'Nothing has been taken down.' },
];

/** The only reasons to take a review down. A low rating is not one of them. */
const REASONS = [
  { value: 'spam', label: 'Spam or fake' },
  { value: 'abusive', label: 'Abusive or offensive' },
  { value: 'off_topic', label: 'Not about this product' },
  { value: 'private_info', label: 'Shows private details' },
  { value: 'duplicate', label: 'Same review sent twice' },
];

const FIELD = 'rounded-field border-border bg-surface-raised h-11 w-full border px-3 text-base';

const BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]));
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());
/** "2026-12-21" is a calendar day: noon keeps it the same day in any US zone. */
const dayLabel = (iso) => formatDay(`${iso}T12:00:00`);

function ReviewRow({ review, onChange }) {
  const [isRemoving, setIsRemoving] = useState(false);
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const product = BY_ID.get(review.productId);
  const removed = REASONS.find((item) => item.value === review.removedReason);

  const save = async (change) => {
    setIsSaving(true);
    setError('');
    try {
      await onChange({ id: review.id, ...change });
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  };

  return (
    <li className="rounded-card border-border bg-surface-raised border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Rating value={review.rating} size="md" />
        {product ? (
          <Link
            to={productPath(product.slug)}
            className="font-semibold underline-offset-4 hover:underline"
          >
            {product.title}
          </Link>
        ) : (
          <span className="font-semibold">{review.productId}</span>
        )}
        {review.verified && <Badge variant="success">Verified buyer</Badge>}
        {review.source === 'store' && <Badge variant="gold">Collected in store</Badge>}
        <span className="text-content-muted text-xs sm:ml-auto">
          {review.source === 'store' ? dayLabel(review.date) : formatDateTime(review.createdAt)}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-line">{review.text}</p>

      <p className="text-content-muted mt-2 text-sm break-words">
        <span className="text-content font-medium">{review.name}</span>
        {review.email && ` · ${review.email} (private)`}
        {review.orderRef && ` · Order ${review.orderRef}`}
        {review.source === 'website' && !review.verified && ' · No matching order found'}
      </p>
      {removed && (
        <p className="text-content-muted mt-1 text-sm">Taken down: {removed.label.toLowerCase()}</p>
      )}

      {isRemoving ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (reason) save({ status: 'removed', reason });
            else setError('Choose a reason first.');
          }}
        >
          <div className="w-full sm:w-64">
            <label htmlFor={`reason-${review.id}`} className="text-sm font-medium">
              Why take it down?
            </label>
            <select
              id={`reason-${review.id}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={cn(FIELD, 'mt-1')}
            >
              <option value="">Choose a reason</option>
              {REASONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="sm" disabled={isSaving}>
            Take down
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setIsRemoving(false)}>
            Cancel
          </Button>
          <p className="text-content-muted w-full text-xs">
            A low rating isn’t a reason: honest negative reviews stay up under FTC rules.
          </p>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {review.status === 'published' && product && (
            <Button size="sm" to={productPath(product.slug)}>
              See it on the page
            </Button>
          )}
          {review.status !== 'published' && (
            <Button size="sm" disabled={isSaving} onClick={() => save({ status: 'published' })}>
              {review.status === 'removed' ? 'Put it back' : 'Approve'}
            </Button>
          )}
          {review.status !== 'removed' && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isSaving}
              onClick={() => setIsRemoving(true)}
            >
              Take down
            </Button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-danger-600 mt-2 text-xs">
          {error}
        </p>
      )}
    </li>
  );
}

const BLANK = { productId: '', rating: 0, name: '', text: '', date: '', isGenuine: false };

/** A real review a customer gave in person, typed in word for word. */
function StoreReviewForm({ onAdd, onClose }) {
  const [values, setValues] = useState(BLANK);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const set = (field) => (event) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const missing = () => {
    if (!values.productId) return 'Choose the product.';
    if (!values.rating) return 'Choose the stars the customer gave.';
    if (values.text.trim().length < REVIEW_LIMITS.TEXT_MIN) return 'Add what the customer wrote.';
    if (!values.name.trim()) return 'Add the customer’s name or initials.';
    if (!values.date || values.date > today()) return 'Add the day they gave it.';
    if (!values.isGenuine) return 'Tick the box to confirm this is a real customer’s review.';
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problem = missing();
    setError(problem);
    if (problem) return;
    setIsSaving(true);
    try {
      await onAdd({ ...values, name: values.name.trim(), text: values.text.trim() });
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-card border-border bg-surface-raised mt-5 flex flex-col gap-4 border p-4 sm:p-6"
    >
      <div>
        <h2 className="font-display text-xl">Add a review collected in store</h2>
        <p className="text-content-muted mt-1 text-sm">
          Type it exactly as the customer wrote it. Add the low ones too: picking only good reviews
          would mislead shoppers. It goes on the site right away, labelled “Collected in store”.
        </p>
      </div>

      <FormField id="store-product" label="Product">
        <select
          id="store-product"
          value={values.productId}
          onChange={set('productId')}
          className={FIELD}
        >
          <option value="">Choose a product</option>
          {PRODUCTS.map((product) => (
            <option key={product.id} value={product.id}>
              {product.title}
            </option>
          ))}
        </select>
      </FormField>

      <StarInput
        id="store-stars"
        legend="Stars the customer gave"
        optionLabel={(stars) => `${stars} out of 5 stars`}
        value={values.rating}
        onChange={(rating) => setValues((current) => ({ ...current, rating }))}
      />

      <FormField id="store-text" label="What the customer wrote">
        <textarea
          id="store-text"
          rows={4}
          maxLength={REVIEW_LIMITS.TEXT}
          value={values.text}
          onChange={set('text')}
          className="rounded-card bg-surface-raised border-border w-full border px-3.5 py-3 text-base"
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="store-name" label="Customer’s name or initials">
          <Input
            id="store-name"
            maxLength={REVIEW_LIMITS.NAME}
            autoComplete="off"
            value={values.name}
            onChange={set('name')}
            className="text-base"
          />
        </FormField>
        <FormField id="store-date" label="Day they gave it">
          <Input
            id="store-date"
            type="date"
            max={today()}
            value={values.date}
            onChange={set('date')}
            className="text-base"
          />
        </FormField>
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={values.isGenuine}
          onChange={(event) =>
            setValues((current) => ({ ...current, isGenuine: event.target.checked }))
          }
          className="accent-brand-700 mt-0.5 size-5 shrink-0"
        />
        <span>
          This is a real customer’s own review of this product, and they said we can post it.
        </span>
      </label>

      {error && (
        <p role="alert" className="text-danger-600 text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSaving}>
          Add review
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/**
 * New reviews wait here until someone approves them. Reviews can't be edited,
 * and taking one down needs a reason that isn't its rating.
 */
export default function AdminReviewsPage() {
  usePageMeta({ title: 'Reviews · Admin' });
  const fetchReviews = useCallback(() => listAdminReviews(), []);
  const { data, loading, error, refetch } = useAsync(fetchReviews);
  const [latest, setLatest] = useState(null);
  const [status, setStatus] = useState('pending');
  const [isAdding, setIsAdding] = useState(false);

  const reviews = latest ?? data ?? [];
  const tab = TABS.find((item) => item.status === status);
  const visible = reviews.filter((review) => review.status === status);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">Reviews</h1>
          <p className="text-content-muted mt-1 max-w-xl text-sm">
            Approve every honest review, good or bad. It shows on the product page within about a
            minute.
          </p>
        </div>
        {!isAdding && !error && (
          <Button variant="outline" size="sm" onClick={() => setIsAdding(true)}>
            Add a store review
          </Button>
        )}
      </div>

      {isAdding && (
        <StoreReviewForm
          onAdd={async (review) => {
            setLatest(await addStoreReview(review));
            setStatus('published');
            setIsAdding(false);
          }}
          onClose={() => setIsAdding(false)}
        />
      )}

      <div role="group" aria-label="Show" className="mt-5 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.status}
            type="button"
            aria-pressed={item.status === status}
            onClick={() => setStatus(item.status)}
            className={cn(
              'rounded-field border px-3 py-2 text-sm font-semibold',
              item.status === status
                ? 'border-content bg-content text-content-inverse'
                : 'border-border bg-surface-raised text-content-muted hover:text-content',
            )}
          >
            {item.label} ({reviews.filter((review) => review.status === item.status).length})
          </button>
        ))}
      </div>

      <div className="mt-5">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} radius="card" className="h-32 w-full" />
            ))}
          </div>
        )}

        {error && <AdminError error={error} onRetry={refetch} />}

        {!loading && !error && visible.length === 0 && (
          <EmptyState icon={FiMessageSquare} title={tab.empty} />
        )}

        {!loading && !error && visible.length > 0 && (
          <ul className="space-y-3">
            {visible.map((review) => (
              <ReviewRow
                key={`${review.id}-${review.status}`}
                review={review}
                onChange={async (change) => setLatest(await moderateReview(change))}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
