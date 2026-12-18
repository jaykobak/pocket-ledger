import { db } from './database'
import type { Account } from '../types/finance'

type CreateAccountInput = {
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