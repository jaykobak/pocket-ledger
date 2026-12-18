import Dexie, { type Table } from 'dexie'

import type {
  Account,
  Allocation,
  Category,
  Transaction,
} from '../types/finance'

export class PocketLedgerDatabase extends Dexie {
  accounts!: Table<Account, string>
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>
  allocations!: Table<Allocation, string>

  constructor() {
    super('PocketLedgerDB')

    this.version(1).stores({
      accounts: 'id, name, createdAt',

      categories:
        'id, accountId, [accountId+name], createdAt',

      transactions:
        'id, accountId, type, status, date, [accountId+date], [accountId+status]',

      allocations:
        'id, accountId, categoryId, transactionId, transferId, [accountId+categoryId], [transactionId], [transferId]',
    })

    this.version(2)
      .stores({
        accounts: 'id, name, createdAt',

        categories:
          'id, accountId, [accountId+name], createdAt',

        transactions:
          'id, accountId, type, status, date, [accountId+date], [accountId+status]',

        allocations:
          'id, accountId, categoryId, transactionId, transferId, [accountId+categoryId], [transactionId], [transferId]',
      })
      .upgrade(async (transaction) => {
        await transaction
          .table('categories')
          .toCollection()
          .modify((category) => {
            category.isArchived = false
          })
      })
  }
}

export const db = new PocketLedgerDatabase()