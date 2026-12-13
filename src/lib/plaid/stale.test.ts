import assert from "node:assert/strict";
import { normalizeAccount, normalizeState } from "../normalize";
import type { Account, AccountBalance, PlaidItem } from "../types";
import {
  accountLastObservedAt,
  droppedPlaidAccounts,
  isPlaidAccountDropped,
  plaidAccountsNeedSync,
  plaidRemovedIdsToDelete,
} from "./stale";

function account(
  input: Pick<Account, "id" | "name" | "type" | "startingBalance"> &
    Partial<Account>,
): Account {
  return normalizeAccount(input);
}

function snap(accountId: string, asOf: string, current = -100): AccountBalance {
  return {
    id: `snap-${accountId}-${asOf}`,
    accountId,
    current,
    available: null,
    currency: "USD",
    source: "plaid",
    asOf,
  };
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

const recent = hoursAgo(1);
const twoWeeksAgo = hoursAgo(14 * 24);

const amexItem: PlaidItem = {
  id: "item-amex",
  institutionName: "American Express",
  status: "active",
  lastSyncedAt: recent,
};

const gold = account({
  id: "gold",
  name: "American Express Gold Card",
  type: "credit",
  startingBalance: 0,
  source: "plaid",
  plaidItemId: "item-amex",
  lastSyncedAt: recent,
  currentBalance: -736.52,
});

const hilton = account({
  id: "hilton",
  name: "Hilton Honors Surpass",
  type: "credit",
  startingBalance: 0,
  source: "plaid",
  plaidItemId: "item-amex",
  lastSyncedAt: recent,
  currentBalance: -850.69,
});

{
  const goldObserved = accountLastObservedAt(gold, [snap("gold", twoWeeksAgo)]);
  assert.equal(goldObserved, twoWeeksAgo);
  assert.equal(
    isPlaidAccountDropped(gold, amexItem, goldObserved),
    true,
    "Gold stopped appearing in /accounts/get while the Item kept syncing",
  );
}

{
  const hiltonObserved = accountLastObservedAt(hilton, [
    snap("hilton", recent),
  ]);
  assert.equal(
    isPlaidAccountDropped(hilton, amexItem, hiltonObserved),
    false,
    "sibling Amex card still updating is not dropped",
  );
}

{
  const state = normalizeState({
    accounts: [gold, hilton],
    categories: [],
    transactions: [],
    plaidItems: [amexItem],
    accountBalances: [snap("gold", twoWeeksAgo), snap("hilton", recent)],
  });
  const dropped = droppedPlaidAccounts(state);
  assert.deepEqual(
    dropped.map((row) => row.id),
    ["gold"],
  );
  assert.equal(
    plaidAccountsNeedSync(state),
    false,
    "a dropped card must not keep triggering silent auto-sync",
  );
}

{
  const staleItem: PlaidItem = {
    ...amexItem,
    lastSyncedAt: hoursAgo(20),
  };
  const state = normalizeState({
    accounts: [hilton],
    categories: [],
    transactions: [],
    plaidItems: [staleItem],
    accountBalances: [snap("hilton", hoursAgo(20))],
  });
  assert.equal(plaidAccountsNeedSync(state), true);
}

{
  const manual = account({
    id: "cash",
    name: "Cash",
    type: "cash",
    startingBalance: 20,
  });
  assert.equal(isPlaidAccountDropped(manual, undefined, null), false);
}

{
  const returned = new Set(["hilton"]);
  const ids = plaidRemovedIdsToDelete(
    [
      { plaidTransactionId: "gold-tx", accountId: "gold" },
      { plaidTransactionId: "hilton-tx", accountId: "hilton" },
    ],
    returned,
  );
  assert.deepEqual(ids, ["hilton-tx"]);
}

console.log("plaid/stale.test.ts passed");
