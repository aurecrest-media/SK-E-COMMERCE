/**
 * Stand-in for /api/reviews and /api/admin/reviews on test links (see
 * lib/reviewTestMode.js). Reviews live in this browser's storage only.
 */
const KEY = 'skenvision.reviewTest.v1';
/** An address that counts as a past buyer while testing. */
const TEST_BUYER = 'buyer@example.com';

function read() {
  try {
    return JSON.parse(window.localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: the review is simply not kept */
  }
}

const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());
const newId = () => `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export async function submit({ productId, rating, name, email, text }) {
  const list = read();
  const address = email.toLowerCase();
  const isRepeat = list.some(
    (r) => r.productId === productId && r.email === address && r.status !== 'removed',
  );
  if (isRepeat) return;
  const isBuyer = address === TEST_BUYER;
  list.unshift({
    id: newId(),
    productId,
    rating,
    name,
    email: address,
    text,
    date: today(),
    createdAt: new Date().toISOString(),
    verified: isBuyer,
    orderRef: isBuyer ? 'SK-TEST' : '',
    source: 'website',
    status: 'pending',
    removedReason: '',
  });
  write(list);
}

export async function published() {
  const reviews = {};
  for (const row of read().filter((r) => r.status === 'published')) {
    const { id, name, rating, text, date, verified, source } = row;
    (reviews[row.productId] ??= []).push({ id, name, rating, text, date, verified, source });
  }
  return reviews;
}

export const list = async () => read();

export async function moderate({ id, status, reason }) {
  write(
    read().map((r) =>
      r.id === id
        ? {
            ...r,
            status,
            removedReason: status === 'removed' ? reason : '',
            moderatedBy: 'test link',
            moderatedAt: new Date().toISOString(),
          }
        : r,
    ),
  );
  return read();
}

export async function addFromStore({ productId, rating, name, text, date }) {
  write([
    {
      id: newId(),
      productId,
      rating,
      name,
      email: '',
      text,
      date,
      createdAt: new Date().toISOString(),
      verified: false,
      orderRef: '',
      source: 'store',
      status: 'published',
      removedReason: '',
    },
    ...read(),
  ]);
  return read();
}
