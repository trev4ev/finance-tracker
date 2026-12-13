"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { BalanceHistoryChart } from "@/components/BalanceHistoryChart";
import { NativeSelect } from "@/components/form-controls";
import { Modal } from "@/components/Modal";
import { PlaidLinkButton } from "@/components/PlaidLinkButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ACCOUNT_TYPES, type Account } from "@/lib/types";
import {
  accountBalance,
  accountChartColor,
  formatAccountBalance,
  historicalBalances,
  historyRangeEnd,
  historyRangeStart,
  HISTORY_RANGES,
  type HistoryRange,
} from "@/lib/finance";
import { formatRelativeTimestamp } from "@/lib/dates";
import {
  accountLastObservedAt,
  droppedPlaidAccounts,
} from "@/lib/plaid/stale";
import { useFinance } from "@/lib/store";
import { transactionsHref } from "@/lib/transactions-href";

export default function AccountsPage() {
  const {
    state,
    hydrated,
    addAccount,
    updateAccount,
    deleteAccount,
    user,
    cloudEnabled,
    syncing,
    refresh,
    syncPlaid,
    removePlaidItem,
  } = useFinance();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [range, setRange] = useState<HistoryRange>("3m");
  const [selectedAccountId, setSelectedAccountId] = useState<string | "all">(
    "all",
  );
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);
  const selectedId = state.accounts.some((account) => account.id === selectedAccountId)
    ? selectedAccountId
    : "all";
  const activePlaidItems = useMemo(
    () => state.plaidItems.filter((item) => item.status !== "revoked"),
    [state.plaidItems],
  );
  const droppedAccounts = useMemo(
    () => droppedPlaidAccounts(state),
    [state],
  );
  const droppedIds = useMemo(
    () => new Set(droppedAccounts.map((account) => account.id)),
    [droppedAccounts],
  );

  const historyPoints = useMemo(() => {
    const to = historyRangeEnd(state.transactions);
    const from = historyRangeStart(
      range,
      state.transactions,
      to,
      state.accountBalances,
    );
    return historicalBalances(
      state.accounts,
      state.transactions,
      from,
      to,
      state.accountBalances,
    );
  }, [range, state.accountBalances, state.accounts, state.transactions]);

  if (!hydrated) {
    return <div className="h-40 animate-pulse rounded-2xl bg-surface" />;
  }

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Accounts
          </h2>
          <p className="hidden text-sm text-muted sm:block">
            Starting balances plus cash activity. Linked investments follow
            each sync&apos;s market value.
          </p>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-accent px-4 text-sm font-medium text-background"
          >
            <Plus size={16} />
            Add account
          </button>
          {cloudEnabled && user ? (
            <>
              <PlaidLinkButton onLinked={() => refresh()} />
              {activePlaidItems.length > 0 ? (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void syncPlaid()}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-border px-4 text-sm active:bg-surface-2 disabled:opacity-50"
                >
                  <RefreshCw size={16} />
                  {syncing ? "Syncing…" : "Sync banks"}
                </button>
              ) : null}
            </>
          ) : cloudEnabled ? (
            <Link
              href="/login"
              className="inline-flex h-11 shrink-0 items-center rounded-2xl border border-border px-4 text-sm active:bg-surface-2"
            >
              Sign in to link a bank
            </Link>
          ) : null}
        </div>
      </header>

      {droppedAccounts.length > 0 ? (
        <div className="rounded-2xl border border-expense/30 bg-expense/5 px-4 py-3 text-sm">
          <p className="font-medium text-expense">
            {droppedAccounts.length === 1
              ? `${droppedAccounts[0].name} is not updating`
              : `${droppedAccounts.length} linked cards are not updating`}
          </p>
          <p className="mt-1 text-muted">
            The bank connection is still syncing, but{" "}
            {droppedAccounts.length === 1 ? "this card" : "these cards"} dropped
            off it. Reconnect and re-select{" "}
            {droppedAccounts.length === 1 ? "it" : "them"} so missed
            transactions can catch up.
          </p>
        </div>
      ) : null}

      {state.accounts.length > 0 ? (
        <section
          id="history"
          className="scroll-mt-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-medium">Balance history</h3>
              <p className="hidden text-sm text-muted sm:block">
                Cash activity plus each linked-account sync.
              </p>
            </div>
            <SegmentedControl
              value={range}
              onChange={setRange}
              options={HISTORY_RANGES}
            />
          </div>
          <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1">
            <AccountChip
              label="All accounts"
              selected={selectedId === "all"}
              onClick={() => setSelectedAccountId("all")}
            />
            {state.accounts.map((account) => (
              <AccountChip
                key={account.id}
                label={account.name}
                color={accountChartColor(account, state.accounts)}
                selected={selectedId === account.id}
                onClick={() => setSelectedAccountId(account.id)}
              />
            ))}
          </div>
          <BalanceHistoryChart
            key={`${range}-${selectedId}`}
            accounts={state.accounts}
            points={historyPoints}
            selectedAccountId={selectedId}
            onSelectAccount={setSelectedAccountId}
          />
          {state.accounts.find((account) => account.id === selectedId)
            ?.type === "investment" ? (
            <p className="text-center text-[11px] text-muted">
              Investment market value is recorded on each sync, not from
              cash transactions.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {state.accounts.map((account) => {
          const balance = accountBalance(account, state.transactions);
          const dropped = droppedIds.has(account.id);
          const observed = accountLastObservedAt(
            account,
            state.accountBalances,
          );
          const relative = formatRelativeTimestamp(
            dropped ? observed : account.lastSyncedAt,
          );
          const syncedLabel =
            account.source === "plaid"
              ? syncing
                ? "Syncing…"
                : dropped
                  ? relative
                    ? `Not updating · last data ${relative}`
                    : "Not updating"
                  : relative
                    ? `Synced ${relative}`
                    : "Not synced yet"
              : null;
          return (
            <div
              key={account.id}
              className={`group relative rounded-2xl border bg-surface active:scale-[0.99] hover:border-accent/40 ${
                dropped ? "border-expense/40" : "border-border"
              }`}
            >
              <Link
                href={transactionsHref({ account: account.id })}
                className="block p-3.5 pr-14 text-left sm:p-5"
              >
                <p className="text-xs tracking-wide text-muted uppercase">
                  {account.type}
                  {account.source === "plaid" ? " · linked" : ""}
                </p>
                <h3 className="mt-1 text-lg font-medium">{account.name}</h3>
                {account.institutionName || account.mask ? (
                  <p className="text-xs text-muted">
                    {[account.institutionName, account.mask ? `•••• ${account.mask}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                <p
                  className={`mt-4 font-mono text-2xl ${
                    balance < 0 ? "text-expense" : "text-foreground"
                  }`}
                >
                  {formatAccountBalance(account.type, balance)}
                </p>
                {syncedLabel ? (
                  <p
                    className={`mt-2 text-xs ${
                      dropped ? "text-expense" : "text-muted"
                    }`}
                  >
                    {syncedLabel}
                  </p>
                ) : null}
              </Link>
              {dropped && account.plaidItemId ? (
                <div className="space-y-2 px-3.5 pb-3.5 sm:px-5 sm:pb-5">
                  <p className="text-xs text-muted">
                    This card dropped off the{" "}
                    {account.institutionName || "bank"} connection. Reconnect
                    and select it again to pull the missing transactions.
                  </p>
                  <PlaidLinkButton
                    plaidItemId={account.plaidItemId}
                    label="Reconnect"
                    disabled={syncing}
                    existingAccountNames={state.accounts
                      .filter((row) => row.plaidItemId === account.plaidItemId)
                      .map((row) => row.name)}
                    onLinked={() => refresh()}
                  />
                </div>
              ) : null}
              <button
                type="button"
                aria-label={`Edit ${account.name}`}
                onClick={() => setEditing(account)}
                className="absolute top-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-surface-2/80 text-muted lg:bg-transparent lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:hover:bg-surface-2 lg:hover:text-foreground lg:focus-visible:opacity-100"
              >
                <Pencil size={16} />
              </button>
            </div>
          );
        })}
        {state.accounts.length === 0 ? (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="rounded-2xl border border-dashed border-border p-8 text-sm text-muted"
          >
            Add a checking or savings account to start.
          </button>
        ) : null}
      </div>

      {cloudEnabled && user && activePlaidItems.length > 0 ? (
        <section className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
          <div className="mb-2">
            <h3 className="text-sm font-medium">Linked banks</h3>
            <p className="text-xs text-muted">
              Use Add accounts for a new card at a bank you already linked.
              Keep existing cards selected in the bank picker — Amex and other
              OAuth banks will not always pre-check them. Remove a bank to free
              a Plaid connection; accounts and history stay in Ledger as manual.
            </p>
          </div>
          <ul className="space-y-2">
            {activePlaidItems.map((item) => {
              const busy = removingItemId === item.id || syncing;
              const droppedOnItem = droppedAccounts.filter(
                (account) => account.plaidItemId === item.id,
              );
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {item.institutionName || "Linked bank"}
                    </p>
                    <p
                      className={`text-xs ${
                        droppedOnItem.length > 0 || item.status === "error"
                          ? "text-expense"
                          : "text-muted"
                      }`}
                    >
                      {droppedOnItem.length > 0
                        ? `${droppedOnItem.length === 1 ? droppedOnItem[0].name : `${droppedOnItem.length} cards`} not updating`
                        : item.status === "error"
                          ? "Needs attention"
                          : "Connected"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PlaidLinkButton
                      plaidItemId={item.id}
                      label="Add accounts"
                      disabled={busy}
                      existingAccountNames={state.accounts
                        .filter((account) => account.plaidItemId === item.id)
                        .map((account) => account.name)}
                      onLinked={() => refresh()}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const name = item.institutionName || "this bank";
                        if (
                          !window.confirm(
                            `Remove ${name} from Plaid? This frees a connection slot. Accounts and transactions stay in Ledger as manual.`,
                          )
                        ) {
                          return;
                        }
                        setRemovingItemId(item.id);
                        void removePlaidItem(item.id).finally(() => {
                          setRemovingItemId(null);
                        });
                      }}
                      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-expense/30 px-4 text-sm text-expense active:bg-expense/10 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                      {removingItemId === item.id ? "Removing…" : "Remove"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {editing ? (
        <AccountModal
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(account) => {
            if (editing === "new") addAccount(account);
            else updateAccount({ ...editing, ...account });
            setEditing(null);
          }}
          onDelete={
            editing === "new"
              ? undefined
              : () => {
                  deleteAccount(editing.id);
                  setEditing(null);
                }
          }
        />
      ) : null}
    </div>
  );
}

function AccountChip({
  label,
  selected,
  onClick,
  color,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm ${
        selected
          ? "border-accent bg-accent/15 text-foreground"
          : "border-border text-muted active:bg-surface-2"
      }`}
    >
      {color ? (
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: color }}
        />
      ) : null}
      {label}
    </button>
  );
}

function AccountModal({
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  initial?: Account;
  onClose: () => void;
  onSave: (account: Pick<Account, "name" | "type" | "startingBalance">) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState(initial?.type ?? "checking");
  const [starting, setStarting] = useState(
    initial ? String(initial.startingBalance) : "0",
  );
  const [error, setError] = useState("");

  return (
    <Modal title={initial ? "Edit account" : "Add account"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const amount = Number(starting.replace(/[$,\s]/g, ""));
          if (!name.trim()) {
            setError("Name is required.");
            return;
          }
          if (!Number.isFinite(amount)) {
            setError("Enter a valid starting balance.");
            return;
          }
          onSave({
            name: name.trim(),
            type,
            startingBalance: Math.round(amount * 100) / 100,
          });
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-12 w-full rounded-xl border border-border bg-surface-2 px-3 text-base outline-none focus:border-accent sm:h-11 sm:text-sm"
          />
        </label>
        <div className="block text-sm">
          <span className="mb-1 block text-muted">Type</span>
          <NativeSelect
            value={type}
            onChange={(event) =>
              setType(event.target.value as Account["type"])
            }
          >
            {ACCOUNT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        {initial?.source === "plaid" ? (
          <p className="text-sm text-muted">
            {initial.lastSyncedAt
              ? `Last synced ${formatRelativeTimestamp(initial.lastSyncedAt)}.`
              : "Not synced yet."}
          </p>
        ) : (
          <label className="block text-sm">
            <span className="mb-1 block text-muted">
              Starting balance {type === "credit" ? "(negative if you owe)" : ""}
            </span>
            <input
              value={starting}
              onChange={(event) => setStarting(event.target.value)}
              inputMode="decimal"
              className="h-12 w-full rounded-xl border border-border bg-surface-2 px-3 font-mono text-base outline-none focus:border-accent sm:h-11 sm:text-sm"
            />
          </label>
        )}
        {error ? <p className="text-sm text-expense">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl px-4 py-2 text-sm text-muted active:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-background"
          >
            Save
          </button>
        </div>
      </form>
      {onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          className="mt-3 min-h-11 w-full rounded-xl border border-expense/30 px-4 py-2 text-sm text-expense active:bg-expense/10"
        >
          Delete account
        </button>
      ) : null}
    </Modal>
  );
}
