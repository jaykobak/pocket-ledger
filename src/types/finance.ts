export type Account = {
  id: string
  name: string
  bankName?: string
  bankBalanceKobo: number
  balanceUpdatedAt: number | null
  createdAt: number
  updatedAt: number
}

export type Category = {
  id: string
  accountId: string
  name: string
  isArchived: boolean
  createdAt: number
  updatedAt: number
}

export type TransactionType = 'income' | 'expense'

export type TransactionStatus =
  | 'pending'
  | 'partially_allocated'
  | 'allocated'

export type Transaction = {
  id: string
  accountId: string
  type: TransactionType
  amountKobo: number
  description: string
  notes?: string
  status: TransactionStatus
  date: string
  createdAt: number
  updatedAt: number
}

export type AllocationType =
  | 'allocation'
  | 'income'
  | 'expense'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment'

export type Allocation = {
  id: string
  accountId: string
  categoryId: string
  transactionId?: string
  transferId?: string
  type: AllocationType
  amountKobo: number
  note?: string
  createdAt: number
}
