import { db } from './database'
import type {
  Transaction,
  TransactionType,
} from '../types/finance'

type CreateTransactionInput = {
  accountId: string
  type: TransactionType
  amountKobo: number
  description: string
  notes?: string
  date: string
}

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<Transaction> {
  const {
    accountId,
    type,
    amountKobo,
    description,
    notes,
    date,
  } = input

  // Validate the amount
  if (
    !Number.isSafeInteger(amountKobo) ||
    amountKobo <= 0
  ) {
    throw new Error(
      'Please enter a valid amount greater than zero.',
    )
  }

  // Validate the description
  if (!description.trim()) {
    throw new Error('Please enter a description.')
  }

  if (!date) {
    throw new Error('Please select a transaction date.')
  }

  return db.transaction(
    'rw',
    db.accounts,
    db.transactions,
    async () => {
      const account = await db.accounts.get(accountId)

      if (!account) {
        throw new Error('Account not found.')
      }

      if (
        type === 'expense' &&
        amountKobo > account.bankBalanceKobo
      ) {
        throw new Error(
          'The expense exceeds your bank balance.',
        )
      }

      const now = Date.now()

      const newBalance =
        type === 'income'
          ? account.bankBalanceKobo + amountKobo
          : account.bankBalanceKobo - amountKobo

      if (!Number.isSafeInteger(newBalance)) {
        throw new Error('The resulting balance is too large.')
      }

      const transaction: Transaction = {
        id: crypto.randomUUID(),
        accountId,
        type,
        amountKobo,
        description: description.trim(),
        notes: notes?.trim() || undefined,
        status: 'pending',
        date,
        createdAt: now,
        updatedAt: now,
      }

      await db.transactions.add(transaction)

      await db.accounts.update(accountId, {
        bankBalanceKobo: newBalance,
        balanceUpdatedAt: now,
        updatedAt: now,
      })

      return transaction
    },
  )
}

export async function getAccountTransactions(
  accountId: string,
): Promise<Transaction[]> {
  const transactions = await db.transactions
    .where('accountId')
    .equals(accountId)
    .toArray()

  return transactions.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt - a.createdAt,
  )
}