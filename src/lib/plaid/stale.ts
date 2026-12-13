import type { Account, FinanceState, PlaidItem } from "../types";

export const PLAID_STALE_AFTER_MS = 12 * 60 * 60 * 1000;

/** An account dropped off its Item if its last_synced_at lags the Item by this much. */
export const PLAID_ACCOUNT_DROPPED_AFTER_MS = 6 * 60 * 60 * 1000;

export function isTimestampStale(
  iso: string | null | undefined,
  maxAgeMs = PLAID_STALE_AFTER_MS,
): boolean {
  if (!iso) return true;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return true;
  return Date.now() - then > maxAgeMs;
}

/**
 * last_synced_at is the connection signal: the Edge Function only stamps it when
 * /accounts/get returned this card, and rewinds it when the card is missing.
 * Do not use account_balances.as_of — the client can truncate that table.
 */
export function isPlaidAccountDropped(
  account: Account,
  item: PlaidItem | undefined,
): boolean {
  if (account.source !== "plaid" || !account.plaidItemId) return false;
  if (!item || item.status === "revoked") return false;
  if (!item.lastSyncedAt) return false;
  const itemSynced = Date.parse(item.lastSyncedAt);
  if (!Number.isFinite(itemSynced)) return false;
  if (!account.lastSyncedAt) return true;
  const synced = Date.parse(account.lastSyncedAt);
  if (!Number.isFinite(synced)) return true;
  return itemSynced - synced > PLAID_ACCOUNT_DROPPED_AFTER_MS;
}

export function droppedPlaidAccounts(state: FinanceState): Account[] {
  const items = new Map(state.plaidItems.map((item) => [item.id, item]));
  return state.accounts.filter((account) =>
    isPlaidAccountDropped(
      account,
      account.plaidItemId ? items.get(account.plaidItemId) : undefined,
    ),
  );
}

export function plaidAccountsNeedSync(state: FinanceState): boolean {
  const linked = state.accounts.filter((account) => account.source === "plaid");
  if (state.plaidItems.length === 0 && linked.length === 0) return false;
  if (
    state.plaidItems.some(
      (item) =>
        item.status !== "revoked" && isTimestampStale(item.lastSyncedAt),
    )
  ) {
    return true;
  }
  const droppedIds = new Set(
    droppedPlaidAccounts(state).map((account) => account.id),
  );
  return linked.some((account) => {
    if (droppedIds.has(account.id)) return false;
    return isTimestampStale(account.lastSyncedAt);
  });
}

/** Plaid may emit `removed` for a card that left the Item. Keep that ledger history. */
export function plaidRemovedIdsToDelete(
  rows: { plaidTransactionId: string; accountId: string }[],
  returnedLocalAccountIds: Set<string>,
): string[] {
  return rows
    .filter((row) => returnedLocalAccountIds.has(row.accountId))
    .map((row) => row.plaidTransactionId);
}
