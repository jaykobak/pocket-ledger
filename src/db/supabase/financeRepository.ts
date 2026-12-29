import { supabase } from '../../lib/supabase'
import type { Account } from '../../types/finance'

type CreateAccountInput = {
  name: string
  bankName?: string
}

type UpdateAccountInput = {
  name: string
  bankName?: string
}

// Shape of an account record returned by Supabase.
type AccountRow = {
  id: string
  name: string
  bank_name: string | null
  bank_balance_kobo: number
  balance_updated_at: number | null
  created_at: number
  updated_at: number
}

// Convert Supabase's snake_case columns into our
// existing TypeScript Account structure.
function mapAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    bankName: row.bank_name ?? undefined,
    bankBalanceKobo: Number(row.bank_balance_kobo),
    balanceUpdatedAt:
      row.balance_updated_at === null
        ? null
        : Number(row.balance_updated_at),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

export async function createAccount(
  input: CreateAccountInput,
): Promise<Account> {
  const now = Date.now()

  const accountId = crypto.randomUUID()

  const { data, error } = await supabase
    .from('accounts')
    .insert({
      id: accountId,
      name: input.name.trim(),
      bank_name: input.bankName?.trim() || null,
      bank_balance_kobo: 0,
      balance_updated_at: null,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single()

  if (error) {
    throw error
  }

  return mapAccount(data as AccountRow)
}

export async function getAccounts(): Promise<Account[]> {
  const { data, error } = await supabase
    .from('accounts')
    .select()
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return (data as AccountRow[]).map(mapAccount)
}

export async function getAccountById(
  id: string,
): Promise<Account | undefined> {
  const { data, error } = await supabase
    .from('accounts')
    .select()
    .eq('id', id)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data ? mapAccount(data as AccountRow) : undefined
}

export async function updateAccountDetails(
  id: string,
  input: UpdateAccountInput,
): Promise<void> {
  const { data, error } = await supabase
    .from('accounts')
    .update({
      name: input.name.trim(),
      bank_name: input.bankName?.trim() || null,
      updated_at: Date.now(),
    })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    throw error
  }

  if (!data) {
    throw new Error('Account not found.')
  }
}

export async function updateAccountBalance(
  id: string,
  balanceKobo: number,
): Promise<void> {
  if (!Number.isSafeInteger(balanceKobo) || balanceKobo < 0) {
    throw new Error('Please enter a valid bank balance.')
  }

  const now = Date.now()

  const { data, error } = await supabase
    .from('accounts')
    .update({
      bank_balance_kobo: balanceKobo,
      balance_updated_at: now,
      updated_at: now,
    })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    throw error
  }

  if (!data) {
    throw new Error('Account not found.')
  }
}