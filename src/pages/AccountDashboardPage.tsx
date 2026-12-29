import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import TransactionModal from "../components/TransactionModal";
import type { TransactionType } from "../types/finance";

import type { Account, Category } from "../types/finance";

import AllocationHistory from "../components/AllocationHistory";
import TransactionHistory from "../components/TransactionHistory";

import {
  getAccountById,
  updateAccountBalance,
  updateAccountDetails,
} from "../db/supabase/financeRepository";

import {
  getCategories,
  createCategory,
  updateCategoryName,
  archiveCategory,
} from "../db/supabase/categoryRepository";

import {
  allocateToCategory,
  getAccountAllocationSummary,
  getCategoryBalance,
  transferBetweenCategories,
} from "../db/supabase/allocationRepository";

import { formatCurrency, nairaToKobo } from "../utils/currency";

type AllocationSummary = {
  totalAllocatedKobo: number;
  unallocatedKobo: number;
};

export default function AccountDashboardPage() {
  const { accountId } = useParams<{ accountId: string }>();

  const [account, setAccount] = useState<Account | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryBalances, setCategoryBalances] = useState<
    Record<string, number>
  >({});
  const [summary, setSummary] = useState<AllocationSummary>({
    totalAllocatedKobo: 0,
    unallocatedKobo: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [isBalanceModalOpen, setIsBalanceModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAllocationModalOpen, setIsAllocationModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transactionType, setTransactionType] =
    useState<TransactionType | null>(null);

  const [balanceInput, setBalanceInput] = useState("");
  const [accountName, setAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [allocationCategoryId, setAllocationCategoryId] = useState("");
  const [allocationAmount, setAllocationAmount] = useState("");
  const [allocationNote, setAllocationNote] = useState("");

  const [sourceCategoryId, setSourceCategoryId] = useState("");
  const [destinationCategoryId, setDestinationCategoryId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferNote, setTransferNote] = useState("");

  const [error, setError] = useState("");

  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [transactionRefreshKey, setTransactionRefreshKey] = useState(0);

  const loadDashboard = useCallback(async () => {
    if (!accountId) {
      setIsLoading(false);
      return;
    }

    try {
      const [savedAccount, savedCategories, savedSummary] = await Promise.all([
        getAccountById(accountId),
        getCategories(accountId),
        getAccountAllocationSummary(accountId),
      ]);

      setAccount(savedAccount ?? null);
      setCategories(savedCategories);
      setSummary(savedSummary);

      const balanceEntries = await Promise.all(
        savedCategories.map(async (category) => {
          const balance = await getCategoryBalance(category.id);
          return [category.id, balance] as const;
        }),
      );

      setCategoryBalances(Object.fromEntries(balanceEntries));
    } catch (error) {
      console.error(error);
      setError("Unable to load this account.");
    } finally {
      setIsLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function openBalanceModal() {
    setBalanceInput(account ? (account.bankBalanceKobo / 100).toFixed(2) : "");
    setError("");
    setIsBalanceModalOpen(true);
  }

  function openEditModal() {
    if (!account) return;

    setAccountName(account.name);
    setBankName(account.bankName ?? "");
    setError("");
    setIsEditModalOpen(true);
  }

  function openCreateCategoryModal() {
    setEditingCategory(null);
    setCategoryName("");
    setError("");
    setIsCategoryModalOpen(true);
  }

  function openEditCategoryModal(category: Category) {
    setEditingCategory(category);
    setCategoryName(category.name);
    setError("");
    setIsCategoryModalOpen(true);
  }

  function openAllocationModal() {
    setAllocationCategoryId(categories[0]?.id ?? "");
    setAllocationAmount("");
    setAllocationNote("");
    setError("");
    setIsAllocationModalOpen(true);
  }

  function openTransferModal(sourceId: string) {
    const availableDestinations = categories.filter(
      (category) => category.id !== sourceId,
    );

    setSourceCategoryId(sourceId);
    setDestinationCategoryId(availableDestinations[0]?.id ?? "");
    setTransferAmount("");
    setTransferNote("");
    setError("");
    setIsTransferModalOpen(true);
  }

  async function handleUpdateBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accountId) return;

    setIsSaving(true);
    setError("");

    try {
      const balanceKobo = nairaToKobo(balanceInput);

      await updateAccountBalance(accountId, balanceKobo);
      await loadDashboard();

      setIsBalanceModalOpen(false);
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to update the bank balance.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdateDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accountId || !accountName.trim()) return;

    setIsSaving(true);
    setError("");

    try {
      await updateAccountDetails(accountId, {
        name: accountName,
        bankName,
      });

      await loadDashboard();
      setIsEditModalOpen(false);
    } catch (error) {
      console.error(error);
      setError("Unable to update account details.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accountId) return;

    setIsSaving(true);
    setError("");

    try {
      if (editingCategory) {
        await updateCategoryName(editingCategory.id, categoryName);
      } else {
        await createCategory({
          accountId,
          name: categoryName,
        });
      }

      await loadDashboard();
      setIsCategoryModalOpen(false);
      setCategoryName("");
      setEditingCategory(null);
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to save this category.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveCategory(category: Category) {
    const confirmed = window.confirm(
      `Archive "${category.name}"? Its financial history will be preserved.`,
    );

    if (!confirmed) return;

    setError("");

    try {
      await archiveCategory(category.id);
      await loadDashboard();
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to archive this category.",
      );
    }
  }

  async function handleAllocate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accountId || !allocationCategoryId) return;

    setIsSaving(true);
    setError("");

    try {
      const amountKobo = nairaToKobo(allocationAmount);

      await allocateToCategory(
        accountId,
        allocationCategoryId,
        amountKobo,
        allocationNote,
      );

      setHistoryRefreshKey((current) => current + 1);
      await loadDashboard();
      setIsAllocationModalOpen(false);
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to allocate this money.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accountId || !sourceCategoryId || !destinationCategoryId) return;

    setIsSaving(true);
    setError("");

    try {
      const amountKobo = nairaToKobo(transferAmount);

      await transferBetweenCategories(
        accountId,
        sourceCategoryId,
        destinationCategoryId,
        amountKobo,
        transferNote,
      );

      setHistoryRefreshKey((current) => current + 1);
      await loadDashboard();
      setIsTransferModalOpen(false);
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to complete this transfer.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading account...</p>
      </main>
    );
  }

  if (!account) {
    return (
      <main className="min-h-screen bg-slate-50 px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">Account not found</h1>

        <p className="mt-2 text-sm text-slate-500">
          This account may have been deleted or does not exist.
        </p>

        <Link
          to="/"
          className="mt-6 inline-block text-sm font-semibold text-blue-600"
        >
          ← Back to accounts
        </Link>
      </main>
    );
  }

  const balanceIsSet = account.balanceUpdatedAt !== null;
  const hasTransferDestination = categories.length > 1;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            pocket<span className="text-blue-600">ledger</span>
          </Link>

          <Link
            to="/"
            className="text-sm font-medium text-slate-500 hover:text-blue-600"
          >
            ← All accounts
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-blue-600">
              ACCOUNT OVERVIEW
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {account.name}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {account.bankName || "Personal account"}
            </p>
          </div>

          <button
            onClick={openEditModal}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
          >
            Edit account
          </button>
        </div>

        {error &&
          !isBalanceModalOpen &&
          !isEditModalOpen &&
          !isCategoryModalOpen &&
          !isAllocationModalOpen &&
          !isTransferModalOpen && (
            <p role="alert" className="mt-5 text-sm text-red-600">
              {error}
            </p>
          )}

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-sm">
            <p className="text-sm text-slate-300">Actual bank balance</p>

            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              {formatCurrency(account.bankBalanceKobo)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              {balanceIsSet
                ? `Last updated ${new Date(account.balanceUpdatedAt!).toLocaleString()}`
                : "You have not entered your bank balance yet."}
            </p>

            <button
              onClick={openBalanceModal}
              className="mt-6 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              {balanceIsSet ? "Update balance" : "Set bank balance"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Total allocated</p>

            <h2 className="mt-4 text-3xl font-bold text-slate-900">
              {formatCurrency(summary.totalAllocatedKobo)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              Current money held across your categories
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Unallocated balance</p>

            <h2
              className={`mt-4 text-3xl font-bold ${
                summary.unallocatedKobo < 0 ? "text-red-600" : "text-slate-900"
              }`}
            >
              {formatCurrency(summary.unallocatedKobo)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              {summary.unallocatedKobo < 0
                ? "Your categories exceed the recorded bank balance."
                : "Money available to allocate to categories"}
            </p>
          </div>
        </div>

        {!balanceIsSet && (
          <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-semibold text-blue-900">
              Set up your account balance
            </h3>

            <p className="mt-1 text-sm leading-6 text-blue-800">
              Enter the current balance shown in your banking app. Pocket Ledger
              will use this as the starting point for your financial
              calculations.
            </p>

            <button
              onClick={openBalanceModal}
              className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              Enter bank balance →
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setTransactionType("income")}
            className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            + Record income
          </button>

          <button
            type="button"
            onClick={() => setTransactionType("expense")}
            className="rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700"
          >
            − Record expense
          </button>
        </div>

        <div className="mt-12">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Your categories
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Organize your money into different categories.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={openAllocationModal}
                disabled={categories.length === 0}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Allocate money
              </button>

              <button
                onClick={openCreateCategoryModal}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                + Add category
              </button>
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-2xl">
                ◈
              </div>

              <h3 className="mt-4 font-semibold text-slate-900">
                No categories yet
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                Create a category before allocating money.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
                const categoryBalance = categoryBalances[category.id] ?? 0;

                return (
                  <div
                    key={category.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
                          ◈
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-slate-900">
                            {category.name}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            Category
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <button
                          onClick={() => openEditCategoryModal(category)}
                          aria-label={`Edit ${category.name}`}
                          title="Edit category"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          ✎
                        </button>

                        <button
                          onClick={() => handleArchiveCategory(category)}
                          aria-label={`Archive ${category.name}`}
                          title="Archive category"
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          ×
                        </button>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-4">
                      <p className="text-xs text-slate-500">Category balance</p>

                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {formatCurrency(categoryBalance)}
                      </p>
                    </div>

                    <button
                      onClick={() => openTransferModal(category.id)}
                      disabled={!hasTransferDestination || categoryBalance <= 0}
                      className="mt-5 w-full rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Transfer money
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <AllocationHistory
          accountId={accountId!}
          refreshKey={historyRefreshKey}
        />
        <TransactionHistory
          accountId={accountId!}
          refreshKey={transactionRefreshKey}
          onAllocationSuccess={() => {
            void loadDashboard();
            setTransactionRefreshKey((current) => current + 1);
          }}
        />
      </section>

      {/* Bank balance modal */}
      {isBalanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="balance-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="balance-title" className="text-xl font-bold">
              Update bank balance
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter the actual balance currently displayed in your banking
              application.
            </p>

            <form onSubmit={handleUpdateBalance} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="balance"
                  className="mb-2 block text-sm font-medium"
                >
                  Current bank balance (₦)
                </label>

                <input
                  id="balance"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  autoFocus
                  value={balanceInput}
                  onChange={(event) => setBalanceInput(event.target.value)}
                  placeholder="e.g. 250000"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsBalanceModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save balance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit account modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="edit-title" className="text-xl font-bold">
              Edit account
            </h2>

            <form onSubmit={handleUpdateDetails} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="editAccountName"
                  className="mb-2 block text-sm font-medium"
                >
                  Account name
                </label>

                <input
                  id="editAccountName"
                  required
                  value={accountName}
                  onChange={(event) => setAccountName(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="editBankName"
                  className="mb-2 block text-sm font-medium"
                >
                  Bank name
                </label>

                <input
                  id="editBankName"
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create or edit category modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="category-title" className="text-xl font-bold">
              {editingCategory ? "Edit category" : "Create category"}
            </h2>

            <form onSubmit={handleSaveCategory} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="categoryName"
                  className="mb-2 block text-sm font-medium"
                >
                  Category name
                </label>

                <input
                  id="categoryName"
                  required
                  autoFocus
                  maxLength={60}
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="e.g. New Phone"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsCategoryModalOpen(false);
                    setError("");
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving
                    ? "Saving..."
                    : editingCategory
                      ? "Save changes"
                      : "Create category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate money modal */}
      {isAllocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="allocation-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="allocation-title" className="text-xl font-bold">
              Allocate money
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Available to allocate: {formatCurrency(summary.unallocatedKobo)}
            </p>

            <form onSubmit={handleAllocate} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="allocationCategory"
                  className="mb-2 block text-sm font-medium"
                >
                  Choose category
                </label>

                <select
                  id="allocationCategory"
                  required
                  value={allocationCategoryId}
                  onChange={(event) =>
                    setAllocationCategoryId(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="allocationAmount"
                  className="mb-2 block text-sm font-medium"
                >
                  Amount (₦)
                </label>

                <input
                  id="allocationAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={allocationAmount}
                  onChange={(event) => setAllocationAmount(event.target.value)}
                  placeholder="e.g. 50000"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="allocationNote"
                  className="mb-2 block text-sm font-medium"
                >
                  Note (optional)
                </label>

                <input
                  id="allocationNote"
                  value={allocationNote}
                  onChange={(event) => setAllocationNote(event.target.value)}
                  placeholder="e.g. Monthly savings"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAllocationModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving || summary.unallocatedKobo <= 0}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Allocating..." : "Allocate money"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer money modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="transfer-title" className="text-xl font-bold">
              Transfer between categories
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              This moves money between categories without changing your bank
              balance.
            </p>

            <form onSubmit={handleTransfer} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="sourceCategory"
                  className="mb-2 block text-sm font-medium"
                >
                  Transfer from
                </label>

                <select
                  id="sourceCategory"
                  required
                  value={sourceCategoryId}
                  onChange={(event) => {
                    const nextSourceId = event.target.value;
                    setSourceCategoryId(nextSourceId);

                    if (nextSourceId === destinationCategoryId) {
                      const nextDestination = categories.find(
                        (category) => category.id !== nextSourceId,
                      );
                      setDestinationCategoryId(nextDestination?.id ?? "");
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} —{" "}
                      {formatCurrency(categoryBalances[category.id] ?? 0)}
                    </option>
                  ))}
                </select>

                <p className="mt-1 text-xs text-slate-500">
                  Available:{" "}
                  {formatCurrency(categoryBalances[sourceCategoryId] ?? 0)}
                </p>
              </div>

              <div>
                <label
                  htmlFor="destinationCategory"
                  className="mb-2 block text-sm font-medium"
                >
                  Transfer to
                </label>

                <select
                  id="destinationCategory"
                  required
                  value={destinationCategoryId}
                  onChange={(event) =>
                    setDestinationCategoryId(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                >
                  {categories
                    .filter((category) => category.id !== sourceCategoryId)
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="transferAmount"
                  className="mb-2 block text-sm font-medium"
                >
                  Amount (₦)
                </label>

                <input
                  id="transferAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={transferAmount}
                  onChange={(event) => setTransferAmount(event.target.value)}
                  placeholder="e.g. 10000"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="transferNote"
                  className="mb-2 block text-sm font-medium"
                >
                  Note (optional)
                </label>

                <input
                  id="transferNote"
                  value={transferNote}
                  onChange={(event) => setTransferNote(event.target.value)}
                  placeholder="e.g. Moving savings"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving || !hasTransferDestination}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Transferring..." : "Transfer money"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transaction modal */}
      {accountId && transactionType && (
        <TransactionModal
          accountId={accountId}
          type={transactionType}
          onClose={() => setTransactionType(null)}
          onSuccess={() => {
            void loadDashboard();
            setTransactionRefreshKey((current) => current + 1);
          }}
        />
      )}
    </main>
  );
}
