const formatter = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (amount) => '₹' + formatter.format(Math.abs(amount) / 100)
export const signed = (amount) => (amount < 0 ? '−' : amount > 0 ? '+' : '') + money(amount)
export const tone = (amount) => (amount > 0 ? 'positive' : amount < 0 ? 'negative' : '')

export function paise(value) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return 0
  const [whole, fraction = ''] = value.split('.')
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(result) ? result : 0
}

export function dateLabel(value) {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: today.getFullYear() === date.getFullYear() ? undefined : 'numeric',
  })
}

const apiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

export async function api(path, token, body, method = body ? 'POST' : 'GET', revision) {
  const response = await fetch(apiOrigin + '/api/' + path, {
    method,
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(revision !== undefined && { 'If-Match': '"' + revision + '"' }),
    },
    body: JSON.stringify(body),
    // A sleeping demo service can take a while to start on the first request.
    signal: AbortSignal.timeout(path === 'users' ? 90000 : 20000),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const error = new Error(data?.message || 'Server unavailable. Try again in a moment.')
    error.status = response.status
    throw error
  }
  return data
}
