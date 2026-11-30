export type Department = 'sur' | 'norte'
export type ViewMode = Department | 'both'
export type Channel = 'whatsapp' | 'airbnb' | 'booking'

export interface Payment {
  id: string
  amount: number
  date: string
  note?: string
}

export interface Reservation {
  id: string
  department: Department
  guestName: string
  channel: Channel
  contactName: string
  phone: string
  checkIn: string
  checkOut: string
  notes: string
  payments: Payment[]
  createdAt: string
}

export interface PriceRule {
  id: string
  department: Department
  label: string
  from: string
  to: string
  price: number
}

export interface PriceOverride {
  id: string
  department: Department
  date: string
  price: number
}

/** Pesos por dólar, vigentes desde esa fecha inclusive. */
export interface ExchangeRate {
  id: string
  date: string
  rate: number
}

/** Porcentajes que descuenta cada plataforma del precio del huesped (0.15 = 15%). */
export interface Commissions {
  airbnb: number
  booking: number
}

export interface AppData {
  reservations: Reservation[]
  priceRules: PriceRule[]
  priceOverrides: PriceOverride[]
  exchangeRates: ExchangeRate[]
  commissions: Commissions
}

export const CHANNELS: { value: Channel; label: string; short: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp', short: 'WA' },
  { value: 'airbnb', label: 'Airbnb', short: 'AB' },
  { value: 'booking', label: 'Booking', short: 'BK' },
]

export const DEPARTMENTS: { value: Department; label: string }[] = [
  { value: 'sur', label: 'Sur' },
  { value: 'norte', label: 'Norte' },
]

export const VIEW_MODES: { value: ViewMode; label: string }[] = [
  { value: 'sur', label: 'Sur' },
  { value: 'norte', label: 'Norte' },
  { value: 'both', label: 'Ambos' },
]
