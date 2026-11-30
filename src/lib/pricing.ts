import type { AppData, Channel, Commissions, Department, Reservation } from '../types'
import { addDays, nightsBetween } from './dates'

export function priceFor(data: AppData, department: Department, iso: string): number | null {
  const override = data.priceOverrides.find((o) => o.department === department && o.date === iso)
  if (override) return override.price
  const matches = data.priceRules.filter(
    (rule) => rule.department === department && iso >= rule.from && iso <= rule.to,
  )
  if (!matches.length) return null
  return matches[matches.length - 1].price
}

export function reservationsOn(data: AppData, department: Department, iso: string): Reservation[] {
  return data.reservations.filter(
    (r) => r.department === department && r.checkIn <= iso && iso < r.checkOut,
  )
}

export function checkoutsOn(data: AppData, department: Department, iso: string): Reservation[] {
  return data.reservations.filter((r) => r.department === department && r.checkOut === iso)
}

export function reservationTotal(data: AppData, reservation: Reservation): number {
  return nightsBetween(reservation.checkIn, reservation.checkOut).reduce((sum, night) => {
    return sum + (priceFor(data, reservation.department, night) ?? 0)
  }, 0)
}

export function paidTotal(reservation: Reservation): number {
  return reservation.payments.reduce((sum, payment) => sum + payment.amount, 0)
}

export function remaining(reservation: Reservation, total: number): number {
  return total - paidTotal(reservation)
}

export function hasConflict(
  data: AppData,
  department: Department,
  checkIn: string,
  checkOut: string,
  excludeId?: string,
): boolean {
  if (!checkIn || !checkOut || checkOut <= checkIn) return false
  return data.reservations.some(
    (r) =>
      r.department === department &&
      r.id !== excludeId &&
      r.checkIn < checkOut &&
      checkIn < r.checkOut,
  )
}

/** El último día pagado es checkOut - 1; se usa para resaltar el rango en el calendario. */
export function isLastNight(reservation: Reservation, iso: string): boolean {
  return addDays(iso, 1) === reservation.checkOut
}

/* ------------------------------------------------------------------ */
/* Comisión, cotizaciones y precio de plataforma                        */
/* ------------------------------------------------------------------ */

/** La comisión se descuenta del precio que paga el huesped (por defecto 15%). */
export const DEFAULT_COMMISSIONS: Commissions = { airbnb: 0.15, booking: 0.15 }

function currentCommissions(data: AppData): Commissions {
  return data.commissions ?? DEFAULT_COMMISSIONS
}

export function commissionsDiffer(data: AppData): boolean {
  const commissions = currentCommissions(data)
  return Math.abs(commissions.airbnb - commissions.booking) > 0.0001
}

export function commissionFor(data: AppData, channel: Channel): number {
  if (channel === 'whatsapp') return 0
  const commissions = currentCommissions(data)
  return commissions[channel] ?? DEFAULT_COMMISSIONS[channel]
}

export function commissionPercent(data: AppData, channel: Channel): number {
  return Math.round(commissionFor(data, channel) * 1000) / 10
}

/** Cotización vigente en una fecha: la última cargada con fecha <= la buscada. */
export function rateAt(data: AppData, iso: string): number | null {
  const vigentes = data.exchangeRates
    .filter((rate) => rate.date <= iso)
    .sort((a, b) => a.date.localeCompare(b.date))
  return vigentes.length ? vigentes[vigentes.length - 1].rate : null
}

export function netUSD(data: AppData, department: Department, iso: string): number | null {
  const netARS = priceFor(data, department, iso)
  if (netARS === null) return null
  const rate = rateAt(data, iso)
  return rate ? netARS / rate : null
}

/**
 * Precio a publicar para que, después de que la plataforma descuente su comisión,
 * nos quede el neto en pesos. `precio = netoUSD / (1 - comisión)`.
 */
export function platformPriceUSD(
  data: AppData,
  department: Department,
  iso: string,
  channel: Channel = 'airbnb',
): number | null {
  const usd = netUSD(data, department, iso)
  const comision = commissionFor(data, channel)
  if (usd === null || comision >= 1) return null
  return usd / (1 - comision)
}

export interface NightBreakdown {
  date: string
  netARS: number
  rate: number | null
  netUSD: number | null
  /** Precio USD a poner en la plataforma para esta noche. */
  platformUSD: number | null
  /** Booking: lo que paga el cliente en pesos al valor del día de ingreso. */
  clientARS: number | null
}

export interface MoneyBreakdown {
  clientCurrency: 'ARS' | 'USD'
  /** Total que paga el huesped, en clientCurrency. */
  clientTotal: number
  /** Suma de precios USD publicados (útil para Booking, donde el cliente paga en ARS). */
  platformUSDTotal: number | null
  /** Comisión aplicada (fracción) y su monto, en clientCurrency. */
  commissionRate: number
  commission: number
  /** Lo que queremos recibir en pesos (la tarifa cargada). */
  netARS: number
  /** Neto en dólares; null si falta cotización en alguna noche. */
  netUSD: number | null
  /** Booking: lo que nos queda en pesos tras descontar la comisión. */
  actualNetARS: number | null
  perNight: NightBreakdown[]
  missingPrices: number
  missingRates: number
  /** Booking necesita la cotización del día de ingreso para saber el precio en USD. */
  missingCheckInRate: boolean
  checkInRate: number | null
}

export function breakdownFor(data: AppData, reservation: Reservation): MoneyBreakdown {
  const comision = commissionFor(data, reservation.channel)
  const multiplicador = comision < 1 ? 1 / (1 - comision) : null
  const checkInRate = rateAt(data, reservation.checkIn)
  const isBooking = reservation.channel === 'booking'
  const isAirbnb = reservation.channel === 'airbnb'

  const perNight: NightBreakdown[] = nightsBetween(reservation.checkIn, reservation.checkOut).map((date) => {
    const net = priceFor(data, reservation.department, date)
    const netARS = net ?? 0
    const rate = rateAt(data, date)
    const usd = net !== null && rate ? netARS / rate : null
    let platformUSD: number | null = null
    let clientARS: number | null = null
    if (multiplicador !== null) {
      if (isAirbnb && usd !== null) {
        platformUSD = usd * multiplicador
      } else if (isBooking && checkInRate) {
        // El cliente paga en pesos al valor del check-in: armamos el precio USD
        // a partir de esa cotización para que el neto final sea el esperado.
        platformUSD = netARS * multiplicador / checkInRate
        clientARS = netARS * multiplicador
      }
    }
    return { date, netARS, rate, netUSD: usd, platformUSD, clientARS }
  })

  const netARS = perNight.reduce((sum, night) => sum + night.netARS, 0)
  const allHaveUSD = perNight.every((night) => night.netUSD !== null)
  const netTotalUSD = allHaveUSD
    ? perNight.reduce<number>((sum, night) => sum + (night.netUSD ?? 0), 0)
    : null
  const platformUSDTotal = perNight.every((night) => night.platformUSD !== null)
    ? perNight.reduce<number>((sum, night) => sum + (night.platformUSD ?? 0), 0)
    : null

  let clientCurrency: 'ARS' | 'USD' = 'ARS'
  let clientTotal = netARS
  let commission = 0
  let actualNetARS: number | null = netARS

  if (isAirbnb) {
    clientCurrency = 'USD'
    clientTotal = platformUSDTotal ?? 0
    commission = clientTotal * comision
  } else if (isBooking) {
    clientTotal = perNight.reduce<number>((sum, night) => sum + (night.clientARS ?? 0), 0)
    commission = clientTotal * comision
    actualNetARS = multiplicador === null ? null : clientTotal * (1 - comision)
  }

  return {
    clientCurrency,
    clientTotal,
    platformUSDTotal,
    commissionRate: comision,
    commission,
    netARS,
    netUSD: netTotalUSD,
    actualNetARS,
    perNight,
    missingPrices: perNight.filter((night) => night.netARS === 0).length,
    missingRates: perNight.filter((night) => night.netUSD === null && night.netARS > 0).length,
    missingCheckInRate: isBooking && checkInRate === null,
    checkInRate,
  }
}
