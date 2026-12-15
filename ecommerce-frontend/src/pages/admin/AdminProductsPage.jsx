import { useCallback, useState } from 'react';
import { FiPackage } from 'react-icons/fi';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Image } from '@/components/ui/Image';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { formatCurrency } from '@/lib/formatCurrency';
import { cardImage } from '@/lib/productImage';
import { getBaseProduct } from '@/services/productService';
import {
  AdminError,
  formatDateTime,
  listAdminProducts,
  updateAdminProduct,
} from '@/features/admin';

/** "21.95" -> 2195, or null when it is not a price. */
function toCents(text) {
  const clean = String(text).replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

const describe = (change) => {
  if (change.field === 'in_stock') {
    return change.new_value === 'true' ? 'marked in stock' : 'marked out of stock';
  }
  return `price ${formatCurrency(Number(change.old_value))} to ${formatCurrency(Number(change.new_value))}`;
};

/** One product: price field with Save, and an in stock switch. */
function ProductRow({ product, onSave }) {
  const [price, setPrice] = useState((product.priceCents / 100).toFixed(2));
  const [status, setStatus] = useState(null); // {tone, text}
  const [isSaving, setIsSaving] = useState(false);

  const save = async (change, doneText) => {
    setIsSaving(true);
    setStatus(null);
    try {
      await onSave({ id: product.id, ...change });
      setStatus({ tone: 'ok', text: doneText });
    } catch (error) {
      setStatus({ tone: 'error', text: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrice = (event) => {
    event.preventDefault();
    const cents = toCents(price);
    if (cents === null) {
      setStatus({ tone: 'error', text: 'Enter a price like 21.95.' });
      return;
    }
    save({ priceCents: cents }, `Saved at ${formatCurrency(cents)}.`);
  };

  const fieldId = `price-${product.id}`;
  const base = getBaseProduct(product.id);
  const photo = base ? cardImage(base) : null;
  const isChanged = toCents(price) !== product.priceCents;

  return (
    <li className="rounded-card border-border bg-surface-raised flex gap-4 border p-4">
      {/* The shop's own card photo, so staff can see which item this is. */}
      <div className="bg-surface rounded-field size-16 shrink-0 overflow-hidden sm:size-24">
        {photo && (
          <Image
            name={photo}
            alt=""
            sizes="6rem"
            ratio="aspect-square"
            fit="contain"
            isTransparent
            className="size-full"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{product.title}</span>
          {product.inStock ? (
            <Badge variant="success">In stock</Badge>
          ) : (
            <Badge variant="danger">Out of stock</Badge>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <form onSubmit={handlePrice} className="flex items-end gap-2">
            <div>
              <label htmlFor={fieldId} className="text-content-muted block text-xs">
                Price (USD)
              </label>
              <Input
                id={fieldId}
                inputMode="decimal"
                value={price}
                onChange={(event) => {
                  setPrice(event.target.value);
                  setStatus(null);
                }}
                prefix={<span aria-hidden="true">$</span>}
                className="mt-1 h-10 w-32"
              />
            </div>
            <Button type="submit" size="sm" disabled={!isChanged || isSaving}>
              Save price
            </Button>
          </form>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isSaving}
            onClick={() =>
              save(
                { inStock: !product.inStock },
                product.inStock ? 'Marked out of stock.' : 'Marked in stock.',
              )
            }
          >
            {product.inStock ? 'Mark out of stock' : 'Mark in stock'}
          </Button>
        </div>

        <p
          aria-live="polite"
          className={
            status?.tone === 'error'
              ? 'text-danger-600 mt-2 min-h-4 text-xs'
              : 'text-success-600 mt-2 min-h-4 text-xs'
          }
        >
          {status?.text}
        </p>
      </div>
    </li>
  );
}

/**
 * Price and stock for every product. Changes save to the database, show on
 * the shop within about a minute, and are logged with who made them.
 */
export default function AdminProductsPage() {
  usePageMeta({ title: 'Products · Admin' });
  const fetchProducts = useCallback(() => listAdminProducts(), []);
  const { data, loading, error, refetch } = useAsync(fetchProducts);
  const [latest, setLatest] = useState(null);

  const view = latest ?? data;
  const handleSave = async (change) => setLatest(await updateAdminProduct(change));

  return (
    <div>
      <h1 className="font-display text-2xl sm:text-3xl">Products</h1>
      <p className="text-content-muted mt-1 text-sm">
        Change a price or mark a product out of stock. The shop shows the change within about a
        minute.
      </p>

      <div className="mt-5">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} radius="card" className="h-28 w-full" />
            ))}
          </div>
        )}

        {error && <AdminError error={error} onRetry={refetch} />}

        {!loading && !error && view?.products.length === 0 && (
          <EmptyState icon={FiPackage} title="No products yet." />
        )}

        {!loading && !error && view?.products.length > 0 && (
          <ul className="space-y-3">
            {view.products.map((product) => (
              <ProductRow key={product.id} product={product} onSave={handleSave} />
            ))}
          </ul>
        )}
      </div>

      {view?.changes.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl">Recent changes</h2>
          <ul className="divide-border mt-3 divide-y text-sm">
            {view.changes.map((change) => (
              <li key={change.id} className="py-2">
                <span className="font-medium">{change.title}</span>: {describe(change)}
                <span className="text-content-muted">
                  {' '}
                  by {change.changed_by}, {formatDateTime(change.changed_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
