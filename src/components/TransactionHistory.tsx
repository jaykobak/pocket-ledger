import { useEffect, useState } from 'react'
import { getAccountTransactions } from '../db/supabase/transactionRepository'
import type { Transaction, TransactionStatus } from '../types/finance'
import { formatCurrency } from '../utils/currency'
import TransactionAllocationModal from './TransactionAllocationModal'

type TransactionHistoryProps = {
  accountId: string
  refreshKey: number
  onAllocationSuccess: () => void
}

function getStatusLabel(status: TransactionStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending allocation'
    case 'partially_allocated':
      return 'Partially allocated'
    case 'allocated':
      return 'Fully allocated'
  }
}

function getStatusStyle(status: TransactionStatus): string {
  switch (status) {
    case 'pending':
      return 'bg-amber-50 text-amber-700'
    case 'partially_allocated':
      return 'bg-blue-50 text-blue-700'
    case 'allocated':
      return 'bg-emerald-50 text-emerald-700'
  }
}

function formatTransactionDate(date: string): string {
  const parsedDate = new Date(`${date}T00:00:00`)

  if (Number.isNaN(parsedDate.getTime())) return date

  return parsedDate.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function TransactionHistory({
  accountId,
  refreshKey,
  onAllocationSuccess,
}: TransactionHistoryProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    async function loadTransactions() {
      setIsLoading(true)
      setError('')

      try {
        const records = await getAccountTransactions(accountId)

        if (isActive) {
          setTransactions(records)
        }
      } catch (err) {
        console.error(err)

        if (isActive) {
          setError('Unable to load transaction history.')
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadTransactions()

    return () => {
      isActive = false
    }
  }, [accountId, refreshKey, reloadKey])

  function handleAllocationSuccess() {
    setReloadKey(current => current + 1)
    onAllocationSuccess()
  }

  return (
    <>
      <section className="mt-12">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Transaction history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            All the income and expenses recorded for this account.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {isLoading ? (
            <p className="p-6 text-sm text-slate-500">
              Loading transactions...
            </p>
          ) : error ? (
            <p role="alert" className="p-6 text-sm text-red-600">
              {error}
            </p>
          ) : transactions.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <div className="text-3xl text-slate-300">◷</div>
              <h3 className="mt-3 font-semibold text-slate-800">
                No transactions yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Income and expenses you record will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map(transaction => {
                const isIncome = transaction.type === 'income'
                const isFullyAllocated =
                  transaction.status === 'allocated'

                return (
                  <div
                    key={transaction.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                          isIncome
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {isIncome ? '+' : '−'}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {transaction.description}
                        </p>

                        {transaction.notes && (
                          <p className="mt-1 text-sm text-slate-500">
                            {transaction.notes}
                          </p>
                        )}

                        <p className="mt-1 text-xs text-slate-400">
                          {formatTransactionDate(transaction.date)}
                        </p>

                        <span
                          className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyle(
                            transaction.status,
                          )}`}
                        >
                          {getStatusLabel(transaction.status)}
                        </span>

                        {!isFullyAllocated && (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedTransaction(transaction)
                              }
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                            >
                              Allocate transaction
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <p
                      className={`font-semibold sm:text-right ${
                        isIncome ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {isIncome ? '+' : '−'}
                      {formatCurrency(transaction.amountKobo)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {selectedTransaction && (
        <TransactionAllocationModal
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
          onSuccess={handleAllocationSuccess}
        />
      )}
    </>
  )
}