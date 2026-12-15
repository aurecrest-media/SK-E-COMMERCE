-- Where an order came from: the utm_* tags on the link the shopper arrived
-- by (for example a creator's video), kept for 30 days in their browser and
-- saved with the order. Null when they came without tags.
alter table public.orders add column if not exists utm jsonb;
