import { db } from './database'
import type { Category } from '../types/finance'
import { getCategoryBalance } from './allocationRepository'

type CreateCategoryInput = {
  accountId: string
  name: string
}

export async function getCategories(
  accountId: string,
): Promise<Category[]> {
  const categories = await db.categories
    .where('accountId')
    .equals(accountId)
    .toArray()

  return categories
    .filter((category) => !category.isArchived)
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function createCategory(
  input: CreateCategoryInput,
): Promise<Category> {
  const name = input.name.trim()

  if (!name) {
    throw new Error('Please enter a category name.')
  }

  const existingCategories = await getCategories(input.accountId)

  const duplicate = existingCategories.some(
    (category) => category.name.toLowerCase() === name.toLowerCase(),
  )

  if (duplicate) {
    throw new Error('A category with this name already exists.')
  }

  const now = Date.now()

  const category: Category = {
    id: crypto.randomUUID(),
    accountId: input.accountId,
    name,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  }

  await db.categories.add(category)

  return category
}

export async function updateCategoryName(
  categoryId: string,
  nameInput: string,
): Promise<void> {
  const name = nameInput.trim()

  if (!name) {
    throw new Error('Please enter a category name.')
  }

  const category = await db.categories.get(categoryId)

  if (!category) {
    throw new Error('Category not found.')
  }

  if (category.isArchived) {
    throw new Error('Archived categories cannot be edited.')
  }

  const existingCategories = await getCategories(category.accountId)

  const duplicate = existingCategories.some(
    (item) =>
      item.id !== categoryId &&
      item.name.toLowerCase() === name.toLowerCase(),
  )

  if (duplicate) {
    throw new Error('A category with this name already exists.')
  }

  await db.categories.update(categoryId, {
    name,
    updatedAt: Date.now(),
  })
}

export async function archiveCategory(
  categoryId: string,
): Promise<void> {
  const category = await db.categories.get(categoryId)

  if (!category) {
    throw new Error('Category not found.')
  }

  if (category.isArchived) {
    return
  }

  const balance = await getCategoryBalance(categoryId)

  if (balance > 0) {
    throw new Error(
      'This category still has money allocated to it. Transfer its remaining balance before archiving it.',
    )
  }

  await db.categories.update(categoryId, {
    isArchived: true,
    updatedAt: Date.now(),
  })
}