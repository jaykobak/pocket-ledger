import { supabase } from '../../lib/supabase'
import type { Allocation } from '../../types/finance'

type AccountRow = {
  id: string
  bank_balance_kobo: number
}

type AllocationRow = {
  id: string
  account_id: string
  category_id: string
  transaction_id: string | null
  transfer_id: string | null
  type: Allocation['type']
  amount_kobo: number
  note: string | null
  created_at: number
}

type CategoryNameRow = {
  id: string
  name: string
}

function toSafeNumber(value: number | string): number {
  const result = Number(value)

  if (!Number.isSafeInteger(result)) {
    throw new Error('A stored amount is outside the supported range.')
  }

  return result
}

function mapAllocation(row: AllocationRow): Allocation {
  return {
    id: row.id,
    accountId: row.account_id,
    categoryId: row.category_id,
    transactionId: row.transaction_id ?? undefined,
    transferId: row.transfer_id ?? undefined,
    type: row.type,
    amountKobo: toSafeNumber(row.amount_kobo),
    note: row.note ?? undefined,
    createdAt: toSafeNumber(row.created_at),
  }
}

function validateAmount(amountKobo: number) {
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Please enter a valid amount greater than zero.')
  }
}

function calculateCategoryBalance(
  allocations: Allocation[],
): number {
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

async function getAllocationsForAccount(
  accountId: string,
): Promise<Allocation[]> {
  const { data, error } = await supabase
    .from('allocations')
    .select()
    .eq('account_id', accountId)

  if (error) throw error

  return (data as AllocationRow[]).map(mapAllocation)
}

export async function getCategoryBalance(
  categoryId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from('allocations')
    .select()
    .eq('category_id', categoryId)

  if (error) throw error

  const allocations = (data as AllocationRow[]).map(mapAllocation)

  return calculateCategoryBalance(allocations)
}

export async function getAccountAllocationSummary(
  accountId: string,
): Promise<{
  totalAllocatedKobo: number
  unallocatedKobo: number
}> {
  const [accountResult, allocations] = await Promise.all([
    supabase
      .from('accounts')
      .select('id, bank_balance_kobo')
      .eq('id', accountId)
      .maybeSingle(),
    getAllocationsForAccount(accountId),
  ])

  if (accountResult.error) throw accountResult.error

  if (!accountResult.data) {
    throw new Error('Account not found.')
  }

  const account = accountResult.data as AccountRow
  const bankBalanceKobo = toSafeNumber(account.bank_balance_kobo)
  const totalAllocatedKobo = calculateCategoryBalance(allocations)

  return {
    totalAllocatedKobo,
    unallocatedKobo: bankBalanceKobo - totalAllocatedKobo,
  }
}

export async function allocateToCategory(
  accountId: string,
  categoryId: string,
  amountKobo: number,
  note?: string,
): Promise<void> {
  validateAmount(amountKobo)

  const { error } = await supabase.rpc('allocate_to_category', {
    p_account_id: accountId,
    p_category_id: categoryId,
    p_amount_kobo: amountKobo,
    p_note: note?.trim() || null,
  })

  if (error) throw error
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

  const { error } = await supabase.rpc('transfer_between_categories', {
    p_account_id: accountId,
    p_source_category_id: sourceCategoryId,
    p_destination_category_id: destinationCategoryId,
    p_amount_kobo: amountKobo,
    p_note: note?.trim() || null,
  })

  if (error) throw error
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
  const [allocations, categoriesResult] = await Promise.all([
    getAllocationsForAccount(accountId),
    supabase
      .from('categories')
      .select('id, name')
      .eq('account_id', accountId),
  ])

  if (categoriesResult.error) throw categoriesResult.error

  const categories = categoriesResult.data as CategoryNameRow[]

  const categoryNames = new Map(
    categories.map(category => [category.id, category.name]),
  )

  const history: AllocationHistoryItem[] = []
  const transferGroups = new Map<string, Allocation[]>()

  for (const allocation of allocations) {
    if (
      allocation.type === 'transfer_out' ||
      allocation.type === 'transfer_in'
    ) {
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
