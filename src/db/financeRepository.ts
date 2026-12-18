import { db } from './database'
import type { Account } from '../types/finance'

type CreateAccountInput = {
  name: string
  bankName?: string
}

type UpdateAccountInput = {
  name: string
  bankName?: string
}

export async function createAccount(
  input: CreateAccountInput,
): Promise<Account> {
  const now = Date.now()

  const account: Account = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    bankName: input.bankName?.trim() || undefined,
    bankBalanceKobo: 0,
    balanceUpdatedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  await db.accounts.add(account)

  return account
}

export async function getAccounts(): Promise<Account[]> {
  return db.accounts.orderBy('createdAt').reverse().toArray()
}

export async function getAccountById(
  id: string,
): Promise<Account | undefined> {
  return db.accounts.get(id)
}

export async function updateAccountDetails(
  id: string,
  input: UpdateAccountInput,
): Promise<void> {
  const account = await db.accounts.get(id)

  if (!account) {
    throw new Error('Account not found.')
  }

  await db.accounts.update(id, {
    name: input.name.trim(),
    bankName: input.bankName?.trim() || undefined,
    updatedAt: Date.now(),
  })
}

export async function updateAccountBalance(
  id: string,
  balanceKobo: number,
): Promise<void> {
  if (!Number.isSafeInteger(balanceKobo) || balanceKobo < 0) {
    throw new Error('Please enter a valid bank balance.')
  }

  const account = await db.accounts.get(id)

  if (!account) {
    throw new Error('Account not found.')
  }

  const now = Date.now()

  await db.accounts.update(id, {
    bankBalanceKobo: balanceKobo,
    balanceUpdatedAt: now,
    updatedAt: now,
  })
}
