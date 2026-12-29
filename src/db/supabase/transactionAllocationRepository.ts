import { supabase } from '../../lib/supabase'
import type { Transaction } from '../../types/finance'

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

type SupabaseAllocationProgress = {
  transaction_amount_kobo: number | string
  allocated_amount_kobo: number | string
  remaining_amount_kobo: number | string
  status: Transaction['status']
}

function validateAmount(amountKobo: number): void {
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Please enter a valid amount greater than zero.')
  }
}

function mapProgress(
  record: SupabaseAllocationProgress,
): TransactionAllocationProgress {
  const transactionAmountKobo = Number(record.transaction_amount_kobo)
  const allocatedAmountKobo = Number(record.allocated_amount_kobo)
  const remainingAmountKobo = Number(record.remaining_amount_kobo)

  if (
    !Number.isSafeInteger(transactionAmountKobo) ||
    !Number.isSafeInteger(allocatedAmountKobo) ||
    !Number.isSafeInteger(remainingAmountKobo)
  ) {
    throw new Error('Invalid allocation progress received from the database.')
  }

  return {
    transactionAmountKobo,
    allocatedAmountKobo,
    remainingAmountKobo,
    status: record.status,
  }
}

export async function getTransactionAllocationProgress(
  transactionId: string,
): Promise<TransactionAllocationProgress> {
  const { data: transaction, error: transactionError } = await supabase
    .from('transactions')
    .select('id, type, amount_kobo')
    .eq('id', transactionId)
    .single()

  if (transactionError) {
    if (transactionError.code === 'PGRST116') {
      throw new Error('Transaction not found.')
    }

    throw new Error(transactionError.message)
  }

  const allocationType =
    transaction.type === 'income' ? 'income' : 'expense'

  const { data: allocations, error: allocationError } = await supabase
    .from('allocations')
    .select('amount_kobo')
    .eq('transaction_id', transactionId)
    .eq('type', allocationType)

  if (allocationError) {
    throw new Error(allocationError.message)
  }

  const transactionAmountKobo = Number(transaction.amount_kobo)

  const allocatedAmountKobo = (allocations ?? []).reduce(
    (total, allocation) => total + Number(allocation.amount_kobo),
    0,
  )

  if (
    !Number.isSafeInteger(transactionAmountKobo) ||
    !Number.isSafeInteger(allocatedAmountKobo)
  ) {
    throw new Error('Invalid transaction allocation data.')
  }

  const remainingAmountKobo = Math.max(
    0,
    transactionAmountKobo - allocatedAmountKobo,
  )

  let status: Transaction['status'] = 'pending'

  if (allocatedAmountKobo > 0) {
    status =
      remainingAmountKobo === 0
        ? 'allocated'
        : 'partially_allocated'
  }

  return {
    transactionAmountKobo,
    allocatedAmountKobo,
    remainingAmountKobo,
    status,
  }
}

export async function allocateTransactionToCategory(
  input: AllocateTransactionInput,
): Promise<TransactionAllocationProgress> {
  const { transactionId, categoryId, amountKobo, note } = input

  validateAmount(amountKobo)

  const { data, error } = await supabase.rpc(
    'allocate_transaction_to_category',
    {
      p_transaction_id: transactionId,
      p_category_id: categoryId,
      p_amount_kobo: amountKobo,
      p_note: note?.trim() || null,
    },
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error('Unable to allocate this transaction.')
  }

  return mapProgress(data as SupabaseAllocationProgress)
}
