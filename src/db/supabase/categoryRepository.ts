import { supabase } from '../../lib/supabase'
import type { Category } from '../../types/finance'

type CreateCategoryInput = {
  accountId: string
  name: string
}

type CategoryRow = {
  id: string
  account_id: string
  name: string
  is_archived: boolean
  created_at: number
  updated_at: number
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    accountId: row.account_id,
    name: row.name,
    isArchived: row.is_archived,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

function isDuplicateNameError(error: { code?: string }) {
  return error.code === '23505'
}

export async function getCategories(
  accountId: string,
): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select()
    .eq('account_id', accountId)
    .eq('is_archived', false)
    .order('name', { ascending: true })

  if (error) throw error

  return (data as CategoryRow[]).map(mapCategory)
}

export async function createCategory(
  input: CreateCategoryInput,
): Promise<Category> {
  const name = input.name.trim()

  if (!name) {
    throw new Error('Please enter a category name.')
  }

  // Check for an existing active category with the same name.
  const existingCategories = await getCategories(input.accountId)

  const duplicate = existingCategories.some(
    category => category.name.toLowerCase() === name.toLowerCase(),
  )

  if (duplicate) {
    throw new Error('A category with this name already exists.')
  }

  const now = Date.now()

  const { data, error } = await supabase
    .from('categories')
    .insert({
      id: crypto.randomUUID(),
      account_id: input.accountId,
      name,
      is_archived: false,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single()

  if (error) {
    if (isDuplicateNameError(error)) {
      throw new Error('A category with this name already exists.')
    }

    throw error
  }

  return mapCategory(data as CategoryRow)
}

export async function updateCategoryName(
  categoryId: string,
  nameInput: string,
): Promise<void> {
  const name = nameInput.trim()

  if (!name) {
    throw new Error('Please enter a category name.')
  }

  const { data: categoryData, error: categoryError } = await supabase
    .from('categories')
    .select()
    .eq('id', categoryId)
    .maybeSingle()

  if (categoryError) throw categoryError

  if (!categoryData) {
    throw new Error('Category not found.')
  }

  const category = categoryData as CategoryRow

  if (category.is_archived) {
    throw new Error('Archived categories cannot be edited.')
  }

  const existingCategories = await getCategories(category.account_id)

  const duplicate = existingCategories.some(
    item =>
      item.id !== categoryId &&
      item.name.toLowerCase() === name.toLowerCase(),
  )

  if (duplicate) {
    throw new Error('A category with this name already exists.')
  }

  const { error } = await supabase
    .from('categories')
    .update({
      name,
      updated_at: Date.now(),
    })
    .eq('id', categoryId)

  if (error) {
    if (isDuplicateNameError(error)) {
      throw new Error('A category with this name already exists.')
    }

    throw error
  }
}

export async function archiveCategory(
  categoryId: string,
): Promise<void> {
  const { error } = await supabase.rpc('archive_category', {
    p_category_id: categoryId,
  })

  if (error) throw error
}
