export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, days: number): string {
  const date = fromISO(iso)
  date.setDate(date.getDate() + days)
  return toISO(date)
}

export function todayISO(): string {
  return toISO(new Date())
}

export function nightsBetween(checkIn: string, checkOut: string): string[] {
  const nights: string[] = []
  if (!checkIn || !checkOut || checkOut <= checkIn) return nights
  let cursor = checkIn
  let guard = 0
  while (cursor < checkOut && guard < 3660) {
    nights.push(cursor)
    cursor = addDays(cursor, 1)
    guard += 1
  }
  return nights
}

export interface CalendarCell {
  iso: string
  day: number
  inMonth: boolean
  weekday: number
}

/** Grilla empezando el lunes: usa 4, 5 o 6 semanas según lo que necesite el mes. */
export function monthGrid(year: number, monthIndex: number): CalendarCell[] {
  const first = new Date(year, monthIndex, 1)
  const mondayOffset = (first.getDay() + 6) % 7
  const start = new Date(year, monthIndex, 1 - mondayOffset)
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const weeks = Math.ceil((mondayOffset + daysInMonth) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    return {
      iso: toISO(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex && date.getFullYear() === year,
      weekday: (date.getDay() + 6) % 7,
    }
  })
}

const moneyFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
})

export function money(value: number): string {
  return moneyFormatter.format(value)
}

const usdFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function usdMoney(value: number): string {
  return usdFormatter.format(Math.round(value * 100) / 100)
}

const shortDateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

export function shortDate(iso: string): string {
  return shortDateFormatter.format(fromISO(iso)).replace('.', '')
}

const longDateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function longDate(iso: string): string {
  return longDateFormatter.format(fromISO(iso))
}

const monthFormatter = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
})

export function monthLabel(year: number, monthIndex: number): string {
  const text = monthFormatter.format(new Date(year, monthIndex, 1))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
