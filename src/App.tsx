import { useEffect, useState, type FormEvent } from 'react'

import type { Account } from './types/finance'
import {
  createAccount,
  getAccounts,
} from './db/financeRepository'

function App() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [accountName, setAccountName] = useState('')
  const [bankName, setBankName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadAccounts() {
      try {
        const savedAccounts = await getAccounts()
        setAccounts(savedAccounts)
      } catch (error) {
        console.error('Failed to load accounts:', error)
        setError('Unable to load your accounts. Please refresh the page.')
      } finally {
        setIsLoading(false)
      }
    }

    loadAccounts()
  }, [])

  async function handleAddAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!accountName.trim()) return

    setIsSaving(true)
    setError('')

    try {
      const newAccount = await createAccount({
        name: accountName,
        bankName,
      })

      setAccounts((currentAccounts) => [
        newAccount,
        ...currentAccounts,
      ])

      setAccountName('')
      setBankName('')
      setIsModalOpen(false)
    } catch (error) {
      console.error('Failed to create account:', error)
      setError('Unable to create account. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <a href="/" className="text-xl font-bold tracking-tight">
            pocket<span className="text-blue-600">ledger</span>
          </a>

          <span className="text-sm text-slate-500">
            Personal finance management
          </span>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-blue-600">
              YOUR FINANCES
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Your accounts
            </h1>

            <p className="mt-2 text-slate-500">
              Manage your accounts and keep track of your money.
            </p>
          </div>

          <button
            onClick={() => {
              setError('')
              setIsModalOpen(true)
            }}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            + Add account
          </button>
        </div>

        {error && !isModalOpen && (
          <p role="alert" className="mt-6 text-sm text-red-600">
            {error}
          </p>
        )}

        {isLoading ? (
          <div className="mt-12 flex min-h-80 items-center justify-center">
            <p className="text-sm text-slate-500">
              Loading your accounts...
            </p>
          </div>
        ) : accounts.length === 0 ? (
          <div className="mt-12 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
              +
            </div>

            <h2 className="mt-5 text-lg font-semibold">
              No accounts yet
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Get started by adding your first bank account.
              Your financial overview will appear here.
            </p>

            <button
              onClick={() => {
                setError('')
                setIsModalOpen(true)
              }}
              className="mt-6 rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold transition hover:bg-slate-50"
            >
              Add your first account
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
                  ◈
                </div>

                <h2 className="mt-5 font-semibold">
                  {account.name}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {account.bankName || 'Personal account'}
                </p>

                <p className="mt-5 text-xs text-slate-400">
                  Account dashboard coming next
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsModalOpen(false)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 id="modal-title" className="text-xl font-bold">
                  Add an account
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter the details of your account.
                </p>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close dialog"
                className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddAccount} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="accountName"
                  className="mb-2 block text-sm font-medium"
                >
                  Account name
                </label>

                <input
                  id="accountName"
                  type="text"
                  required
                  autoFocus
                  value={accountName}
                  onChange={(event) => setAccountName(event.target.value)}
                  placeholder="e.g. Main Account"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="bankName"
                  className="mb-2 block text-sm font-medium"
                >
                  Bank name
                  <span className="ml-1 font-normal text-slate-400">
                    (Optional)
                  </span>
                </label>

                <input
                  id="bankName"
                  type="text"
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  placeholder="e.g. GTBank"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? 'Creating...' : 'Create account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

export default App