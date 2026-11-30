import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppData, Department } from '../types'
import { CHANNELS } from '../types'
import { money, monthGrid, monthLabel, todayISO, usdMoney, WEEKDAYS } from '../lib/dates'
import {
  checkoutsOn,
  commissionsDiffer,
  isLastNight,
  platformPriceUSD,
  priceFor,
  reservationsOn,
} from '../lib/pricing'

export interface ScrollRequest {
  iso: string
  nonce: number
}

interface Props {
  data: AppData
  departments: Department[]
  initialDate: string
  selectedDate: string | null
  scrollRequest: ScrollRequest | null
  onSelectDate: (iso: string) => void
}

const MONTHS_PER_LOAD = 4

function monthIndex(year: number, month: number): number {
  return year * 12 + month
}

function monthFromIndex(index: number): { year: number; month: number } {
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 }
}

function indexOfISO(iso: string): number {
  const [year, month] = iso.split('-').map(Number)
  return monthIndex(year, month - 1)
}

function deptLabel(department: Department): string {
  return department === 'sur' ? 'Sur' : 'Norte'
}

/** Media celda cuando mostramos Sur y Norte a la vez. */
function DayHalf({
  data,
  department,
  iso,
}: {
  data: AppData
  department: Department
  iso: string
}) {
  const reservas = reservationsOn(data, department, iso)
  const reserva = reservas[0]
  const price = priceFor(data, department, iso)
  const salidas = checkoutsOn(data, department, iso)
  const withUSD = price !== null && reserva?.channel !== 'whatsapp'
  const different = commissionsDiffer(data)
  const usdAirbnb = withUSD ? platformPriceUSD(data, department, iso, 'airbnb') : null
  const usdBooking = withUSD && different ? platformPriceUSD(data, department, iso, 'booking') : null
  const classes = [
    'dept-half',
    reserva ? `reserved ${reserva.channel}` : '',
    salidas.length && !reserva ? 'checkout-only' : '',
  ].filter(Boolean).join(' ')

  return (
    <span className={classes}>
      <span className={`half-label ${department}`}>{deptLabel(department)}</span>
      {reserva ? (
        <>
          <span className="day-guest">{reserva.guestName}</span>
          <span className="day-price-small">{price === null ? '—' : money(price)}</span>
        </>
      ) : (
        <span className={price === null ? 'day-price empty' : 'day-price'}>
          {price === null ? '—' : money(price)}
        </span>
      )}
      {withUSD && (different ? (
        <span className={usdAirbnb === null ? 'half-usd missing' : 'half-usd'}>
          {usdAirbnb === null
            ? 'sin cotiz.'
            : `AB ${usdMoney(usdAirbnb)} · BK ${usdBooking === null ? '—' : usdMoney(usdBooking)}`}
        </span>
      ) : (
        <span className={usdAirbnb === null ? 'half-usd missing' : 'half-usd'}>
          {usdAirbnb === null ? 'sin cotiz.' : usdMoney(usdAirbnb)}
        </span>
      ))}
      {salidas.length > 0 && <span className="half-checkout">salida</span>}
      {reservas.length > 1 && <span className="half-count">+{reservas.length - 1}</span>}
    </span>
  )
}

function MonthGrid({
  data,
  departments,
  year,
  month,
  selectedDate,
  onSelectDate,
}: {
  data: AppData
  departments: Department[]
  year: number
  month: number
  selectedDate: string | null
  onSelectDate: (iso: string) => void
}) {
  const today = todayISO()
  const both = departments.length > 1
  const different = commissionsDiffer(data)
  const cells = useMemo(() => monthGrid(year, month), [year, month])

  return (
    <div className={both ? 'grid both' : 'grid'}>
      {cells.map((cell) => {
        const reservas = both ? [] : reservationsOn(data, departments[0], cell.iso)
        const reserva = reservas[0]
        const salidas = both ? [] : checkoutsOn(data, departments[0], cell.iso)
        const price = both ? null : priceFor(data, departments[0], cell.iso)
        const withUSD = !both && price !== null && reserva?.channel !== 'whatsapp'
        const usdAirbnb = withUSD ? platformPriceUSD(data, departments[0], cell.iso, 'airbnb') : null
        const usdBooking = withUSD && different
          ? platformPriceUSD(data, departments[0], cell.iso, 'booking')
          : null
        const classes = [
          'day',
          both ? 'split-mode' : '',
          cell.inMonth ? '' : 'outside',
          cell.iso === today ? 'today' : '',
          cell.iso === selectedDate ? 'selected' : '',
          reserva ? `reserved ${reserva.channel}` : '',
          reserva?.checkIn === cell.iso ? 'start' : '',
          reserva && isLastNight(reserva, cell.iso) ? 'end' : '',
          salidas.length && !reserva ? 'checkout-only' : '',
        ].filter(Boolean).join(' ')

        return (
          <button
            key={cell.iso}
            className={classes}
            data-date={cell.iso}
            onClick={() => onSelectDate(cell.iso)}
          >
            {both ? (
              <>
                <span className="day-top day-top-split">
                  <span className="day-number">{cell.day}</span>
                  {cell.iso === today && <span className="today-dot" />}
                </span>
                <span className="day-split">
                  {departments.map((department) => (
                    <DayHalf
                      key={department}
                      data={data}
                      department={department}
                      iso={cell.iso}
                    />
                  ))}
                </span>
              </>
            ) : (
              <span className="day-inner">
                <span className="day-top">
                  <span className="day-number">{cell.day}</span>
                  {cell.iso === today && <span className="today-dot" />}
                </span>
                {reserva ? (
                  <>
                    <span className="day-guest">{reserva.guestName}</span>
                    <span className="day-price-small">
                      {price === null ? '—' : money(price)}
                    </span>
                  </>
                ) : (
                  <span className={price === null ? 'day-price empty' : 'day-price'}>
                    {price === null ? 'sin tarifa' : money(price)}
                  </span>
                )}
                {withUSD && (different ? (
                  <span className={usdAirbnb === null ? 'day-usd missing' : 'day-usd'}>
                    {usdAirbnb === null
                      ? ' sin cotiz.'
                      : ` AB ${usdMoney(usdAirbnb)} · BK ${usdBooking === null ? '—' : usdMoney(usdBooking)}`}
                  </span>
                ) : (
                  <span className={usdAirbnb === null ? 'day-usd missing' : 'day-usd'}>
                    {usdAirbnb === null ? ' sin cotiz.' : ` Plataformas ${usdMoney(usdAirbnb)}`}
                  </span>
                ))}
                {salidas.length > 0 && (
                  <span className="day-checkout">salida{salidas.length > 1 ? ` ×${salidas.length}` : ''}</span>
                )}
                {reservas.length > 1 && <span className="day-count">+{reservas.length - 1}</span>}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function Calendar({
  data,
  departments,
  initialDate,
  selectedDate,
  scrollRequest,
  onSelectDate,
}: Props) {
  const initialIndex = useMemo(() => indexOfISO(initialDate), [initialDate])
  const [range, setRange] = useState(() => ({
    start: initialIndex - 1,
    end: initialIndex + MONTHS_PER_LOAD - 1,
  }))
  const scrollRef = useRef<HTMLDivElement>(null)
  const topSentinel = useRef<HTMLDivElement>(null)
  const bottomSentinel = useRef<HTMLDivElement>(null)
  const pendingScroll = useRef<string | null>(initialDate)
  const lastNonce = useRef<number | null>(null)
  const prependAdjust = useRef<{ height: number; top: number } | null>(null)

  const indices = useMemo(
    () => Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i),
    [range],
  )
  const both = departments.length > 1
  const different = commissionsDiffer(data)

  function scrollToISO(iso: string, behavior: ScrollBehavior = 'smooth') {
    const container = scrollRef.current
    const monthEl = container?.querySelector<HTMLElement>(
      `[data-month-index="${indexOfISO(iso)}"]`,
    )
    if (!container || !monthEl) return
    const top = monthEl.getBoundingClientRect().top
      - container.getBoundingClientRect().top
      + container.scrollTop - 6
    container.scrollTo({ top: Math.max(0, top), behavior })
  }

  // Aplicar el scroll pendiente (inicial o pedido desde afuera) ya con el DOM armado.
  useLayoutEffect(() => {
    const container = scrollRef.current
    const adjust = prependAdjust.current
    if (container && adjust) {
      prependAdjust.current = null
      container.scrollTop = adjust.top + (container.scrollHeight - adjust.height)
    }
    if (pendingScroll.current) {
      const iso = pendingScroll.current
      pendingScroll.current = null
      scrollToISO(iso, 'auto')
    }
  }, [range])

  // Cargar meses nuevos al llegar a los bordes del scroll.
  useEffect(() => {
    const container = scrollRef.current
    const top = topSentinel.current
    const bottom = bottomSentinel.current
    if (!container || !top || !bottom || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        if (entry.target === bottom) {
          setRange((actual) => ({ ...actual, end: actual.end + MONTHS_PER_LOAD }))
        } else if (entry.target === top) {
          prependAdjust.current = { height: container.scrollHeight, top: container.scrollTop }
          setRange((actual) => ({ ...actual, start: actual.start - MONTHS_PER_LOAD }))
        }
      }
    }, { root: container, rootMargin: '250px 0px', threshold: 0 })
    observer.observe(top)
    observer.observe(bottom)
    return () => observer.disconnect()
  }, [])

  // Pedidos externos: Hoy, guardar reserva, cambio de vista.
  useEffect(() => {
    if (!scrollRequest || scrollRequest.nonce === lastNonce.current) return
    lastNonce.current = scrollRequest.nonce
    const index = indexOfISO(scrollRequest.iso)
    const alreadyRendered = Boolean(
      scrollRef.current?.querySelector(`[data-month-index="${index}"]`),
    )
    if (alreadyRendered) {
      scrollToISO(scrollRequest.iso)
      return
    }
    pendingScroll.current = scrollRequest.iso
    setRange((actual) => ({
      start: Math.min(actual.start, index - 1),
      end: Math.max(actual.end, index + 2),
    }))
  }, [scrollRequest])

  return (
    <section className="calendar">
      <div className="calendar-scroll" ref={scrollRef}>
        <div className="scroll-sentinel" ref={topSentinel} aria-hidden="true" />
        {indices.map((index) => {
          const { year, month } = monthFromIndex(index)
          return (
            <section className="month-block" data-month-index={index} key={index}>
              <div className="month-heading">
                <h3>{monthLabel(year, month)}</h3>
                <div className="weekdays">
                  {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
                </div>
              </div>
              <MonthGrid
                data={data}
                departments={departments}
                year={year}
                month={month}
                selectedDate={selectedDate}
                onSelectDate={onSelectDate}
              />
            </section>
          )
        })}
        <div className="scroll-sentinel" ref={bottomSentinel} aria-hidden="true" />
      </div>

      <div className="legend">
        {CHANNELS.map((channel) => (
          <span key={channel.value} className="legend-item">
            <i className={`legend-dot ${channel.value}`} /> {channel.label}
          </span>
        ))}
        <span className="legend-item"><i className="legend-dot libre" /> Libre</span>
        {different && (
          <span className="legend-item">AB = Airbnb · BK = Booking</span>
        )}
        {both && (
          <span className="legend-item"><i className="legend-dot sur" /> Mitad superior: Sur · inferior: Norte</span>
        )}
        <span className="legend-hint">Clic en una fecha para ver el detalle</span>
      </div>
    </section>
  )
}
