import type {
  Account,
  AccountBalance,
  FinanceState,
  PlaidItem,
} from "../types";

export const PLAID_STALE_AFTER_MS = 12 * 60 * 60 * 1000;

/** An account dropped off its Item if its last real snapshot is this far behind the Item sync. */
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

export function latestBalanceAsOf(
  balances: AccountBalance[],
  accountId: string,
): string | null {
  let latest: string | null = null;
  for (const row of balances) {
    if (row.accountId !== accountId || !row.asOf) continue;
    if (!latest || row.asOf > latest) latest = row.asOf;
  }
  return latest;
}

/** Last time Plaid actually returned this account (snapshot), not the Item-wide stamp. */
export function accountLastObservedAt(
  account: Account,
  balances: AccountBalance[],
): string | null {
  return latestBalanceAsOf(balances, account.id) ?? account.lastSyncedAt;
}

export function isPlaidAccountDropped(
  account: Account,
  item: PlaidItem | undefined,
  lastObservedAt: string | null,
): boolean {
  if (account.source !== "plaid" || !account.plaidItemId) return false;
  if (!item || item.status === "revoked") return false;
  if (!item.lastSyncedAt) return false;
  const itemSynced = Date.parse(item.lastSyncedAt);
  if (!Number.isFinite(itemSynced)) return false;
  if (!lastObservedAt) return true;
  const observed = Date.parse(lastObservedAt);
  if (!Number.isFinite(observed)) return true;
  return itemSynced - observed > PLAID_ACCOUNT_DROPPED_AFTER_MS;
}

export function droppedPlaidAccounts(state: FinanceState): Account[] {
  const items = new Map(state.plaidItems.map((item) => [item.id, item]));
  return state.accounts.filter((account) =>
    isPlaidAccountDropped(
      account,
      account.plaidItemId ? items.get(account.plaidItemId) : undefined,
      accountLastObservedAt(account, state.accountBalances),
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
