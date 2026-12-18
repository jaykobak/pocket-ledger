import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'

import type { Account, Category } from '../types/finance'

import {
  getAccountById,
  updateAccountBalance,
  updateAccountDetails,
} from '../db/financeRepository'

import {
  getCategories,
  createCategory,
  updateCategoryName,
  archiveCategory,
} from '../db/categoryRepository'

import {
  formatCurrency,
  nairaToKobo,
} from '../utils/currency'

export default function AccountDashboardPage() {
  const { accountId } = useParams<{ accountId: string }>()

  const [account, setAccount] = useState<Account | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [isBalanceModalOpen, setIsBalanceModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)

  const [balanceInput, setBalanceInput] = useState('')
  const [accountName, setAccountName] = useState('')
  const [bankName, setBankName] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)

  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  async function loadDashboard() {
    if (!accountId) {
      setIsLoading(false)
      return
    }

    try {
      const [savedAccount, savedCategories] = await Promise.all([
        getAccountById(accountId),
        getCategories(accountId),
      ])

      setAccount(savedAccount ?? null)
      setCategories(savedCategories)
    } catch (error) {
      console.error(error)
      setError('Unable to load this account.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
  }, [accountId])

  function openBalanceModal() {
    setBalanceInput(
      account ? (account.bankBalanceKobo / 100).toFixed(2) : '',
    )
    setError('')
    setIsBalanceModalOpen(true)
  }

  function openEditModal() {
    if (!account) return

    setAccountName(account.name)
    setBankName(account.bankName ?? '')
    setError('')
    setIsEditModalOpen(true)
  }

  function openCreateCategoryModal() {
    setEditingCategory(null)
    setCategoryName('')
    setError('')
    setIsCategoryModalOpen(true)
  }

  function openEditCategoryModal(category: Category) {
    setEditingCategory(category)
    setCategoryName(category.name)
    setError('')
    setIsCategoryModalOpen(true)
  }

  async function handleUpdateBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!accountId) return

    setIsSaving(true)
    setError('')

    try {
      const balanceKobo = nairaToKobo(balanceInput)

      await updateAccountBalance(accountId, balanceKobo)
      await loadDashboard()

      setIsBalanceModalOpen(false)
    } catch (error) {
      console.error(error)
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to update the bank balance.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleUpdateDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!accountId || !accountName.trim()) return

    setIsSaving(true)
    setError('')

    try {
      await updateAccountDetails(accountId, {
        name: accountName,
        bankName,
      })

      await loadDashboard()
      setIsEditModalOpen(false)
    } catch (error) {
      console.error(error)
      setError('Unable to update account details.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!accountId) return

    setIsSaving(true)
    setError('')

    try {
      if (editingCategory) {
        await updateCategoryName(editingCategory.id, categoryName)
      } else {
        await createCategory({
          accountId,
          name: categoryName,
        })
      }

      await loadDashboard()
      setIsCategoryModalOpen(false)
      setCategoryName('')
      setEditingCategory(null)
    } catch (error) {
      console.error(error)
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save this category.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleArchiveCategory(category: Category) {
    const confirmed = window.confirm(
      `Archive "${category.name}"? It will disappear from your active categories, but its financial history will be preserved.`,
    )

    if (!confirmed) return

    setError('')

    try {
      await archiveCategory(category.id)
      await loadDashboard()
    } catch (error) {
      console.error(error)
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to archive this category.',
      )
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading account...</p>
      </main>
    )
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
    )
  }

  const balanceIsSet = account.balanceUpdatedAt !== null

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
              {account.bankName || 'Personal account'}
            </p>
          </div>

          <button
            onClick={openEditModal}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
          >
            Edit account
          </button>
        </div>

        {error && !isBalanceModalOpen && !isEditModalOpen && !isCategoryModalOpen && (
          <p role="alert" className="mt-5 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-sm">
            <p className="text-sm text-slate-300">
              Actual bank balance
            </p>

            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              {formatCurrency(account.bankBalanceKobo)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              {balanceIsSet
                ? `Last updated ${new Date(account.balanceUpdatedAt!).toLocaleString()}`
                : 'You have not entered your bank balance yet.'}
            </p>

            <button
              onClick={openBalanceModal}
              className="mt-6 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              {balanceIsSet ? 'Update balance' : 'Set bank balance'}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Total allocated
            </p>

            <h2 className="mt-4 text-3xl font-bold text-slate-900">
              {formatCurrency(0)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              Money assigned to your categories
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Unallocated balance
            </p>

            <h2 className="mt-4 text-3xl font-bold text-slate-900">
              {formatCurrency(account.bankBalanceKobo)}
            </h2>

            <p className="mt-3 text-xs text-slate-400">
              Available for future allocation
            </p>
          </div>
        </div>

        {!balanceIsSet && (
          <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-semibold text-blue-900">
              Set up your account balance
            </h3>

            <p className="mt-1 text-sm leading-6 text-blue-800">
              Enter the current balance shown in your banking app.
              Pocket Ledger will use this as the starting point for
              your financial calculations.
            </p>

            <button
              onClick={openBalanceModal}
              className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              Enter bank balance →
            </button>
          </div>
        )}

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

            <button
              onClick={openCreateCategoryModal}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              + Add category
            </button>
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
                Create your first category to start organizing your money.
              </p>

              <button
                onClick={openCreateCategoryModal}
                className="mt-5 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                Create your first category →
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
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
                    <p className="text-xs text-slate-500">
                      Category balance
                    </p>

                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {formatCurrency(0)}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                      Allocation tracking will be added in a later stage.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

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
              Enter the actual balance currently displayed in your
              banking application.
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
                  {isSaving ? 'Saving...' : 'Save balance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  {isSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="category-title" className="text-xl font-bold">
              {editingCategory ? 'Edit category' : 'Create category'}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {editingCategory
                ? 'Change the name of this category.'
                : 'Give this category a name that describes what you are saving for.'}
            </p>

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
                    setIsCategoryModalOpen(false)
                    setError('')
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
                    ? 'Saving...'
                    : editingCategory
                      ? 'Save changes'
                      : 'Create category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}