import { useEffect, useState } from 'react'
import {
  allocateTransactionToCategory,
  getTransactionAllocationProgress,
} from '../db/supabase/transactionAllocationRepository'
import type { TransactionAllocationProgress } from '../db/supabase/transactionAllocationRepository'
import { getCategories } from '../db/supabase/categoryRepository'
import type { Category, Transaction } from '../types/finance'
import { formatCurrency, nairaToKobo } from '../utils/currency'

type TransactionAllocationModalProps = {
  transaction: Transaction
  onClose: () => void
  onSuccess: () => void
}

export default function TransactionAllocationModal({
  transaction,
  onClose,
  onSuccess,
}: TransactionAllocationModalProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [progress, setProgress] =
    useState<TransactionAllocationProgress | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    async function loadData() {
      try {
        const [categoryRecords, allocationProgress] = await Promise.all([
          getCategories(transaction.accountId),
          getTransactionAllocationProgress(transaction.id),
        ])

        if (!isActive) return

        setCategories(categoryRecords)
        setProgress(allocationProgress)
        setSelectedCategoryId(categoryRecords[0]?.id ?? '')
      } catch (err) {
        console.error(err)
        if (isActive) {
          setError('Unable to load the allocation details.')
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    void loadData()

    return () => {
      isActive = false
    }
  }, [transaction.accountId, transaction.id])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!selectedCategoryId) {
      setError('Please select a category.')
      return
    }

    let amountKobo: number

    try {
      amountKobo = nairaToKobo(amount)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Please enter a valid amount.',
      )
      return
    }

    setIsSaving(true)

    try {
      const updatedProgress = await allocateTransactionToCategory({
        transactionId: transaction.id,
        categoryId: selectedCategoryId,
        amountKobo,
        note,
      })

      setProgress(updatedProgress)
      setAmount('')
      setNote('')
      onSuccess()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to allocate this transaction.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const isIncome = transaction.type === 'income'
  const isFullyAllocated = progress?.remainingAmountKobo === 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="allocation-modal-title"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="allocation-modal-title"
              className="text-xl font-bold text-slate-900"
            >
              Allocate transaction
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {transaction.description}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <div className="mt-5 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500">Transaction amount</span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(transaction.amountKobo)}
            </span>
          </div>

          {isLoading ? (
            <p className="mt-3 text-sm text-slate-500">
              Loading allocation progress...
            </p>
          ) : progress ? (
            <>
              <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Already allocated</span>
                <span className="font-medium text-slate-800">
                  {formatCurrency(progress.allocatedAmountKobo)}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Remaining</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(progress.remainingAmountKobo)}
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{
                    width: `${
                      transaction.amountKobo > 0
                        ? (progress.allocatedAmountKobo /
                            transaction.amountKobo) *
                          100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </>
          ) : null}
        </div>

        {isFullyAllocated ? (
          <div className="mt-5 rounded-xl bg-emerald-50 p-4">
            <p className="font-medium text-emerald-800">
              This transaction is fully allocated.
            </p>
            <p className="mt-1 text-sm text-emerald-700">
              You have allocated the entire transaction amount.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="allocation-category"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="allocation-category"
                value={selectedCategoryId}
                onChange={event => setSelectedCategoryId(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
                disabled={isLoading || categories.length === 0}
              >
                <option value="">Select a category</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && !isLoading && (
                <p className="mt-1.5 text-sm text-amber-700">
                  Create an active category before allocating this transaction.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="allocation-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (₦)
              </label>
              <input
                id="allocation-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                placeholder="e.g. 15000"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                required
              />
              <p className="mt-1.5 text-xs text-slate-500">
                You can allocate the remaining amount in multiple steps.
              </p>
            </div>

            <div>
              <label
                htmlFor="allocation-note"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Note (optional)
              </label>
              <input
                id="allocation-note"
                type="text"
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder="Add a note"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving || isLoading || categories.length === 0}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving
                ? 'Saving allocation...'
                : `Allocate ${isIncome ? 'income' : 'expense'}`}
            </button>
          </form>
        )}

        {!error && isLoading === false && progress === null && (
          <p className="mt-3 text-sm text-red-600">
            Allocation progress could not be loaded.
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Close
        </button>
      </div>
    </div>
  )
}