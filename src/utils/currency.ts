const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatCurrency(amountKobo: number): string {
  return nairaFormatter.format(amountKobo / 100)
}

export function nairaToKobo(amount: string): number {
  const naira = Number(amount)

  if (!Number.isFinite(naira) || naira < 0) {
    throw new Error('Please enter a valid amount.')
  }

  const kobo = Math.round(naira * 100)

  if (!Number.isSafeInteger(kobo)) {
    throw new Error('The amount is too large.')
  }

  return kobo
}
