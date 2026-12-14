import type { WeatherDay } from '../app/types'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const inr = (n: number | null | undefined): string => (n == null ? '—' : rupees.format(n))

export const clock = (t: string | null): string => (t ? t.slice(11, 16) : '—')

export const duration = (min: number | null): string =>
  min == null ? '—' : `${Math.floor(min / 60)}h ${min % 60}m`

export function daysLater(from: string | null, to: string | null): number {
  if (!from || !to) return 0
  return Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000)
}

export function shortDate(date: string | null): string {
  if (!date) return ''
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  const part = (options: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
  return `${part({ weekday: 'short' })} ${d.getUTCDate()} ${part({ month: 'short' })}`
}

export function cheapestIndex(prices: (number | null)[]): number {
  let best = -1
  prices.forEach((p, i) => {
    if (p != null && (best === -1 || p < (prices[best] as number))) best = i
  })
  return best
}

export const hotelLabel = (price: number | null): string =>
  price == null ? 'No price for your dates' : 'Price found for your dates'

export const headline = (atTime: boolean, hourTemp: number | null, dayHigh: number | null) =>
  atTime && hourTemp != null ? { temp: hourTemp, note: '' } : { temp: dayHigh, note: 'day high' }

export function weatherAt(days: WeatherDay[], time: string) {
  const day = days.find((d) => d.date === time.slice(0, 10))
  if (!day) return null
  const hour = day.hours.find((h) => h.time.slice(0, 2) === time.slice(11, 13))
  return { day, temp: hour?.temp ?? null, conditions: hour?.conditions ?? day.conditions }
}
