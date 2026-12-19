import { db } from './database'
import type { Allocation, Transaction } from '../types/finance'

type AllocateTransactionInput = {
  transactionId: string
  categoryId: string
  amountKobo: number
  note?: string
}

export type TransactionAllocationProgress = {
  transactionAmountKobo: number
  allocatedAmountKobo: number
  remainingAmountKobo: number
  status: Transaction['status']
}

function validateAmount(amountKobo: number): void {
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Please enter a valid amount greater than zero.')
  }
}

function calculateBalance(allocations: Allocation[]): number {
  return allocations.reduce((balance, allocation) => {
    switch (allocation.type) {
      case 'allocation':
      case 'income':
      case 'transfer_in':
        return balance + allocation.amountKobo

      case 'expense':
      case 'transfer_out':
        return balance - allocation.amountKobo

      default:
        return balance
    }
  }, 0)
}

function getTransactionStatus(
  allocatedAmountKobo: number,
  transactionAmountKobo: number,
): Transaction['status'] {
  if (allocatedAmountKobo === 0) return 'pending'
  if (allocatedAmountKobo < transactionAmountKobo) {
    return 'partially_allocated'
  }
  return 'allocated'
}

export async function getTransactionAllocationProgress(
  transactionId: string,
): Promise<TransactionAllocationProgress> {
  const transaction = await db.transactions.get(transactionId)

  if (!transaction) {
    throw new Error('Transaction not found.')
  }

  const allocations = await db.allocations
    .where('transactionId')
    .equals(transactionId)
    .toArray()

  const allocationType = transaction.type === 'income' ? 'income' : 'expense'

  const allocatedAmountKobo = allocations
    .filter(allocation => allocation.type === allocationType)
    .reduce((total, allocation) => total + allocation.amountKobo, 0)

  return {
    transactionAmountKobo: transaction.amountKobo,
    allocatedAmountKobo,
    remainingAmountKobo: Math.max(
      0,
      transaction.amountKobo - allocatedAmountKobo,
    ),
    status: getTransactionStatus(
      allocatedAmountKobo,
      transaction.amountKobo,
    ),
  }
}

export async function allocateTransactionToCategory(
  input: AllocateTransactionInput,
): Promise<TransactionAllocationProgress> {
  const { transactionId, categoryId, amountKobo, note } = input

  validateAmount(amountKobo)

  return db.transaction(
    'rw',
    db.accounts,
    db.categories,
    db.transactions,
    db.allocations,
    async () => {
      const transaction = await db.transactions.get(transactionId)

      if (!transaction) {
        throw new Error('Transaction not found.')
      }

      const category = await db.categories.get(categoryId)

      if (!category || category.accountId !== transaction.accountId) {
        throw new Error('Please select a valid category for this account.')
      }

      if (category.isArchived) {
        throw new Error('You cannot allocate money to an archived category.')
      }

      const transactionAllocations = await db.allocations
        .where('transactionId')
        .equals(transactionId)
        .toArray()

      const allocationType =
        transaction.type === 'income' ? 'income' : 'expense'

      const alreadyAllocatedKobo = transactionAllocations
        .filter(allocation => allocation.type === allocationType)
        .reduce((total, allocation) => total + allocation.amountKobo, 0)

      const remainingTransactionAmount =
        transaction.amountKobo - alreadyAllocatedKobo

      if (amountKobo > remainingTransactionAmount) {
        throw new Error(
          'This amount exceeds the remaining unallocated transaction amount.',
        )
      }

      if (transaction.type === 'income') {
        const account = await db.accounts.get(transaction.accountId)

        if (!account) {
          throw new Error('Account not found.')
        }

        const accountAllocations = await db.allocations
          .where('accountId')
          .equals(transaction.accountId)
          .toArray()

        const totalAllocatedKobo = calculateBalance(accountAllocations)
        const unallocatedKobo =
          account.bankBalanceKobo - totalAllocatedKobo

        if (amountKobo > unallocatedKobo) {
          throw new Error(
            'There is not enough unallocated money in this account.',
          )
        }
      } else {
        const categoryAllocations = await db.allocations
          .where('categoryId')
          .equals(categoryId)
          .toArray()

        const categoryBalance = calculateBalance(categoryAllocations)

        if (amountKobo > categoryBalance) {
          throw new Error(
            'This category does not have enough money to cover this expense.',
          )
        }
      }

      const now = Date.now()

      await db.allocations.add({
        id: crypto.randomUUID(),
        accountId: transaction.accountId,
        categoryId,
        transactionId,
        type: allocationType,
        amountKobo,
        note: note?.trim() || undefined,
        createdAt: now,
      })

      const newAllocatedAmount = alreadyAllocatedKobo + amountKobo
      const status = getTransactionStatus(
        newAllocatedAmount,
        transaction.amountKobo,
      )

      await db.transactions.update(transactionId, {
        status,
        updatedAt: now,
      })

      return {
        transactionAmountKobo: transaction.amountKobo,
        allocatedAmountKobo: newAllocatedAmount,
        remainingAmountKobo:
          transaction.amountKobo - newAllocatedAmount,
        status,
      }
    },
  )
}