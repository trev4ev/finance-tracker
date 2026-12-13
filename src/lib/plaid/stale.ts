import type { Account, FinanceState, PlaidItem } from "../types";

export const PLAID_STALE_AFTER_MS = 12 * 60 * 60 * 1000;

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
 * Dropped means the last `/accounts/get` for this Item omitted the card.
 * Spend activity is irrelevant — a quiet card still comes back in that list.
 */
export function isPlaidAccountDropped(
  account: Account,
  item: PlaidItem | undefined,
): boolean {
  if (account.source !== "plaid" || !account.plaidItemId) return false;
  if (!item || item.status === "revoked") return false;
  return account.inLastPlaidSync === false;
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
