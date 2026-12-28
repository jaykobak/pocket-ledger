import { supabase } from '../../lib/supabase'
import type {
  Transaction,
  TransactionType,
} from '../../types/finance'

type CreateTransactionInput = {
  accountId: string
  type: TransactionType
  amountKobo: number
  description: string
  notes?: string
  date: string
}

type SupabaseTransaction = {
  id: string
  account_id: string
  type: TransactionType
  amount_kobo: number | string
  description: string
  notes: string | null
  status: Transaction['status']
  date: string
  created_at: number | string
  updated_at: number | string
}

function mapTransaction(record: SupabaseTransaction): Transaction {
  const amountKobo = Number(record.amount_kobo)
  const createdAt = Number(record.created_at)
  const updatedAt = Number(record.updated_at)

  if (
    !Number.isSafeInteger(amountKobo) ||
    !Number.isSafeInteger(createdAt) ||
    !Number.isSafeInteger(updatedAt)
  ) {
    throw new Error('Invalid transaction data received from the database.')
  }

  return {
    id: record.id,
    accountId: record.account_id,
    type: record.type,
    amountKobo,
    description: record.description,
    notes: record.notes || undefined,
    status: record.status,
    date: record.date,
    createdAt,
    updatedAt,
  }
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

  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    throw new Error('Please enter a valid amount greater than zero.')
  }

  if (!description.trim()) {
    throw new Error('Please enter a description.')
  }

  if (!date) {
    throw new Error('Please select a transaction date.')
  }

  const { data, error } = await supabase.rpc('create_transaction', {
    p_account_id: accountId,
    p_type: type,
    p_amount_kobo: amountKobo,
    p_description: description.trim(),
    p_notes: notes?.trim() || null,
    p_date: date,
  })

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error('Unable to create transaction.')
  }

  return mapTransaction(data as SupabaseTransaction)
}

export async function getAccountTransactions(
  accountId: string,
): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select(
      'id, account_id, type, amount_kobo, description, notes, status, date, created_at, updated_at',
    )
    .eq('account_id', accountId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []).map(record =>
    mapTransaction(record as SupabaseTransaction),
  )
}
