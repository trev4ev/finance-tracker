import assert from "node:assert/strict";
import { normalizeAccount, normalizeState } from "../normalize";
import type { Account, AccountBalance, PlaidItem } from "../types";
import {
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
  lastSyncedAt: twoWeeksAgo,
  inLastPlaidSync: false,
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
  inLastPlaidSync: true,
  currentBalance: -850.69,
});

{
  assert.equal(
    isPlaidAccountDropped(gold, amexItem),
    true,
    "Gold omitted from the last /accounts/get is dropped",
  );
}

{
  assert.equal(
    isPlaidAccountDropped(hilton, amexItem),
    false,
    "sibling Amex card still returned by Plaid is not dropped",
  );
}

{
  const quiet = account({
    id: "freedom",
    name: "Chase Freedom",
    type: "credit",
    startingBalance: 0,
    source: "plaid",
    plaidItemId: "item-amex",
    lastSyncedAt: twoWeeksAgo,
    inLastPlaidSync: true,
  });
  assert.equal(
    isPlaidAccountDropped(quiet, amexItem),
    false,
    "a quiet card still returned by /accounts/get is connected",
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
  assert.equal(isPlaidAccountDropped(manual, undefined), false);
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
