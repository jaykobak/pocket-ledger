import { useState, type FormEvent } from 'react'
import type { TransactionType } from '../types/finance'
import { createTransaction } from '../db/supabase/transactionRepository'
import { nairaToKobo } from '../utils/currency'

type TransactionModalProps = {
  accountId: string
  type: TransactionType
  onClose: () => void
  onSuccess: () => void
}

function getTodayDate(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export default function TransactionModal({
  accountId,
  type,
  onClose,
  onSuccess,
}: TransactionModalProps) {
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(getTodayDate)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const isIncome = type === 'income'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving) return

    setError('')
    setIsSaving(true)

    try {
      const amountKobo = nairaToKobo(amount)

      await createTransaction({
        accountId,
        type,
        amountKobo,
        description,
        notes,
        date,
      })

      onSuccess()
      onClose()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to record transaction.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2
          id="transaction-title"
          className="text-xl font-bold text-slate-900"
        >
          Record {isIncome ? 'income' : 'expense'}
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {isIncome
            ? 'Record money received into this account.'
            : 'Record money spent from this account.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="transaction-amount"
              className="mb-2 block text-sm font-medium"
            >
              Amount (₦)
            </label>

            <input
              id="transaction-amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              autoFocus
              value={amount}
              onChange={event => setAmount(event.target.value)}
              placeholder="e.g. 50000"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="transaction-description"
              className="mb-2 block text-sm font-medium"
            >
              Description
            </label>

            <input
              id="transaction-description"
              type="text"
              required
              value={description}
              onChange={event => setDescription(event.target.value)}
              placeholder={isIncome ? 'e.g. Salary' : 'e.g. Groceries'}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="transaction-date"
              className="mb-2 block text-sm font-medium"
            >
              Date
            </label>

            <input
              id="transaction-date"
              type="date"
              required
              value={date}
              onChange={event => setDate(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="transaction-notes"
              className="mb-2 block text-sm font-medium"
            >
              Notes (optional)
            </label>

            <textarea
              id="transaction-notes"
              rows={3}
              value={notes}
              onChange={event => setNotes(event.target.value)}
              placeholder="Additional details"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
                isIncome
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isSaving ? 'Saving...' : 'Save transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}