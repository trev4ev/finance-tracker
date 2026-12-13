-- Membership in the last Plaid /accounts/get for this Item.
-- Quiet cards still come back in that list; spend recency is not the signal.
alter table public.accounts
  add column if not exists in_last_plaid_sync boolean not null default true;
