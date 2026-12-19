import { db } from './database'
import type { Allocation } from '../types/finance'

function validateAmount(amountKobo: number) {
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Please enter a valid amount greater than zero.')
  }
}

function calculateCategoryBalance(allocations: Allocation[]): number {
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

export async function getCategoryBalance(
  categoryId: string,
): Promise<number> {
  const allocations = await db.allocations
    .where('categoryId')
    .equals(categoryId)
    .toArray()

  return calculateCategoryBalance(allocations)
}

export async function getAccountAllocationSummary(
  accountId: string,
): Promise<{
  totalAllocatedKobo: number
  unallocatedKobo: number
}> {
  const [account, allocations] = await Promise.all([
    db.accounts.get(accountId),
    db.allocations.where('accountId').equals(accountId).toArray(),
  ])

  if (!account) {
    throw new Error('Account not found.')
  }

  const totalAllocatedKobo = calculateCategoryBalance(allocations)

  return {
    totalAllocatedKobo,
    unallocatedKobo: account.bankBalanceKobo - totalAllocatedKobo,
  }
}

export async function allocateToCategory(
  accountId: string,
  categoryId: string,
  amountKobo: number,
  note?: string,
): Promise<void> {
  validateAmount(amountKobo)

  await db.transaction(
    'rw',
    db.accounts,
    db.categories,
    db.allocations,
    async () => {
      const [account, category, allocations] = await Promise.all([
        db.accounts.get(accountId),
        db.categories.get(categoryId),
        db.allocations.where('accountId').equals(accountId).toArray(),
      ])

      if (!account) {
        throw new Error('Account not found.')
      }

      if (
        !category ||
        category.accountId !== accountId ||
        category.isArchived
      ) {
        throw new Error('This category is unavailable.')
      }

      const totalAllocatedKobo = calculateCategoryBalance(allocations)
      const unallocatedKobo =
        account.bankBalanceKobo - totalAllocatedKobo

      if (amountKobo > unallocatedKobo) {
        throw new Error('The amount exceeds your unallocated balance.')
      }

      const allocation: Allocation = {
        id: crypto.randomUUID(),
        accountId,
        categoryId,
        type: 'allocation',
        amountKobo,
        note: note?.trim() || undefined,
        createdAt: Date.now(),
      }

      await db.allocations.add(allocation)
    },
  )
}

export async function transferBetweenCategories(
  accountId: string,
  sourceCategoryId: string,
  destinationCategoryId: string,
  amountKobo: number,
  note?: string,
): Promise<void> {
  validateAmount(amountKobo)

  if (sourceCategoryId === destinationCategoryId) {
    throw new Error('Choose two different categories.')
  }

  await db.transaction(
    'rw',
    db.accounts,
    db.categories,
    db.allocations,
    async () => {
      const [account, source, destination] = await Promise.all([
        db.accounts.get(accountId),
        db.categories.get(sourceCategoryId),
        db.categories.get(destinationCategoryId),
      ])

      if (!account) {
        throw new Error('Account not found.')
      }

      if (
        !source ||
        !destination ||
        source.accountId !== accountId ||
        destination.accountId !== accountId ||
        source.isArchived ||
        destination.isArchived
      ) {
        throw new Error('One or both categories are unavailable.')
      }

      const sourceAllocations = await db.allocations
        .where('categoryId')
        .equals(sourceCategoryId)
        .toArray()

      const sourceBalance = calculateCategoryBalance(sourceAllocations)

      if (amountKobo > sourceBalance) {
        throw new Error('The transfer exceeds the source category balance.')
      }

      const transferId = crypto.randomUUID()
      const now = Date.now()
      const cleanNote = note?.trim() || undefined

      const transferOut: Allocation = {
        id: crypto.randomUUID(),
        accountId,
        categoryId: sourceCategoryId,
        transferId,
        type: 'transfer_out',
        amountKobo,
        note: cleanNote,
        createdAt: now,
      }

      const transferIn: Allocation = {
        id: crypto.randomUUID(),
        accountId,
        categoryId: destinationCategoryId,
        transferId,
        type: 'transfer_in',
        amountKobo,
        note: cleanNote,
        createdAt: now,
      }

      await db.allocations.bulkAdd([transferOut, transferIn])
    },
  )
}

export type AllocationHistoryItem = {
  id: string
  type: 'allocation' | 'transfer' | 'income' | 'expense'
  title: string
  amountKobo: number
  note?: string
  createdAt: number
}

export async function getAccountAllocationHistory(
  accountId: string,
): Promise<AllocationHistoryItem[]> {
  const [allocations, categories] = await Promise.all([
    db.allocations.where('accountId').equals(accountId).toArray(),
    db.categories.where('accountId').equals(accountId).toArray(),
  ])

  const categoryNames = new Map(
    categories.map(category => [category.id, category.name]),
  )

  const history: AllocationHistoryItem[] = []
  const transferGroups = new Map<string, Allocation[]>()

  for (const allocation of allocations) {
    if (allocation.type === 'transfer_out' || allocation.type === 'transfer_in') {
      if (!allocation.transferId) continue

      const group = transferGroups.get(allocation.transferId) ?? []
      group.push(allocation)
      transferGroups.set(allocation.transferId, group)
      continue
    }

    const categoryName =
      categoryNames.get(allocation.categoryId) ?? 'Unknown category'

    if (allocation.type === 'allocation') {
      history.push({
        id: allocation.id,
        type: 'allocation',
        title: `Allocated to ${categoryName}`,
        amountKobo: allocation.amountKobo,
        note: allocation.note,
        createdAt: allocation.createdAt,
      })
    } else if (allocation.type === 'income') {
      history.push({
        id: allocation.id,
        type: 'income',
        title: `Income added to ${categoryName}`,
        amountKobo: allocation.amountKobo,
        note: allocation.note,
        createdAt: allocation.createdAt,
      })
    } else if (allocation.type === 'expense') {
      history.push({
        id: allocation.id,
        type: 'expense',
        title: `Spent from ${categoryName}`,
        amountKobo: allocation.amountKobo,
        note: allocation.note,
        createdAt: allocation.createdAt,
      })
    }
  }

  for (const [transferId, records] of transferGroups) {
    const transferOut = records.find(
      record => record.type === 'transfer_out',
    )
    const transferIn = records.find(
      record => record.type === 'transfer_in',
    )

    // Only display complete transfers.
    if (!transferOut || !transferIn) continue

    const sourceName =
      categoryNames.get(transferOut.categoryId) ?? 'Unknown category'

    const destinationName =
      categoryNames.get(transferIn.categoryId) ?? 'Unknown category'

    history.push({
      id: transferId,
      type: 'transfer',
      title: `Transfer: ${sourceName} → ${destinationName}`,
      amountKobo: transferOut.amountKobo,
      note: transferOut.note,
      createdAt: transferOut.createdAt,
    })
  }

  return history.sort((a, b) => b.createdAt - a.createdAt)
}