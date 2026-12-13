import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppData, Channel, Department, Reservation } from '../types'
import { CHANNELS } from '../types'
import { money, monthGrid, monthLabel, todayISO, usdMoney, WEEKDAYS, type CalendarCell } from '../lib/dates'
import {
  checkoutsOn,
  commissionsDiffer,
  isLastNight,
  platformPriceUSD,
  priceFor,
  reservationTotal,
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

/** El scroll no muestra nada anterior a noviembre 2026. */
const EARLIEST_MONTH = monthIndex(2026, 10)

function clampMonth(index: number): number {
  return Math.max(EARLIEST_MONTH, index)
}

function monthStartISO(index: number): string {
  const { year, month } = monthFromIndex(index)
  const monthNumber = String(month + 1).padStart(2, '0')
  return `${year}-${monthNumber}-01`
}

function indexOfISO(iso: string): number {
  const [year, month] = iso.split('-').map(Number)
  return monthIndex(year, month - 1)
}

function deptLabel(department: Department): string {
  return department === 'sur' ? 'Sur' : 'Norte'
}

/** En el celular escondemos los centavos para que entre el precio; la moneda queda visible. */
function UsdValue({ value, tag }: { value: number; tag?: string }) {
  const text = usdMoney(value)
  const digits = text.match(/\d/)
  const currency = digits ? text.slice(0, digits.index) : ''
  const rest = digits ? text.slice(digits.index!) : text
  const comma = rest.indexOf(',')
  const amount = comma === -1 ? rest : rest.slice(0, comma)
  const cents = comma === -1 ? '' : rest.slice(comma)
  return (
    <>
      {tag && <span className="usd-tag">{tag} </span>}
      {currency && <span className="usd-currency">{currency}</span>}
      {amount}
      {cents && <span className="usd-cents">{cents}</span>}
    </>
  )
}

const CHANNEL_INITIAL: Record<Channel, string> = {
  whatsapp: 'W',
  airbnb: 'A',
  booking: 'B',
}

/** Una reserva activa es "larga" cuando ocupa más de una noche. */
function isMultiNight(reservation: Reservation): boolean {
  return !isLastNight(reservation, reservation.checkIn)
}

interface BarSegment {
  reservation: Reservation
  startCol: number
  endCol: number
  startsHere: boolean
  endsHere: boolean
  single: boolean
  total: number
}

/** Agrupa las noches de una semana por reserva (para dibujar la barra continua). */
function weekSegments(data: AppData, department: Department, week: CalendarCell[]): BarSegment[] {
  const active = week.map((cell) => reservationsOn(data, department, cell.iso)[0] ?? null)
  const segments: BarSegment[] = []
  let col = 0
  while (col < week.length) {
    const reservation = active[col]
    if (!reservation) {
      col += 1
      continue
    }
    let end = col
    while (end + 1 < week.length && active[end + 1]?.id === reservation.id) end += 1
    segments.push({
      reservation,
      startCol: col,
      endCol: end,
      startsHere: reservation.checkIn === week[col].iso,
      endsHere: isLastNight(reservation, week[end].iso),
      single: !isMultiNight(reservation),
      total: reservationTotal(data, reservation),
    })
    col = end + 1
  }
  return segments
}

/** Barra continua de una reserva; cruza las celdas y no intercepta clics. */
function ReservationBar({ segment, both }: { segment: BarSegment; both: boolean }) {
  const { reservation, startCol, endCol, startsHere, endsHere, single, total } = segment
  const classes = [
    'res-bar',
    single ? 'one-night' : '',
    reservation.channel,
    both ? `lane-${reservation.department}` : '',
    startsHere ? 'starts' : '',
    endsHere ? 'ends' : '',
  ].filter(Boolean).join(' ')
  const left = (startCol / 7) * 100
  const width = ((endCol - startCol + 1) / 7) * 100
  return (
    <span className={classes} style={{ left: `${left}%`, width: `${width}%` }} aria-hidden="true">
      <span className="res-bar-name">{reservation.guestName}</span>
      <span className="res-bar-total">{total > 0 ? money(total) : 'sin tarifa'}</span>
    </span>
  )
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
  const multi = reserva ? isMultiNight(reserva) : false
  const withUSD = price !== null && reserva?.channel !== 'whatsapp'
  const different = commissionsDiffer(data)
  const usdAirbnb = withUSD ? platformPriceUSD(data, department, iso, 'airbnb') : null
  const usdBooking = withUSD && different ? platformPriceUSD(data, department, iso, 'booking') : null
  const classes = [
    'dept-half',
    reserva ? `reserved ${reserva.channel}` : '',
    salidas.length && !reserva ? 'checkout-only' : '',
    salidas.length ? 'has-checkout' : '',
    reservas.length > 1 ? 'has-multi' : '',
  ].filter(Boolean).join(' ')

  return (
    <span className={classes}>
      <span className="half-head">
        <span className={`half-label ${department}`}>{deptLabel(department)}</span>
        {reserva && !multi && <span className="half-guest">{reserva.guestName}</span>}
      </span>
      {reserva ? (
        <>
          <span className={multi ? 'bar-slot' : 'bar-slot single-slot'} aria-hidden="true" />
          {!multi && (
            <span className="single-night">
              <span className={`channel-badge ${reserva.channel}`}>
                {CHANNEL_INITIAL[reserva.channel]}
              </span>
              <span className={price === null ? 'day-price empty' : 'day-price'}>
                {price === null ? '—' : money(price)}
              </span>
            </span>
          )}
        </>
      ) : (
        <span className={price === null ? 'day-price empty' : 'day-price'}>
          {price === null ? '—' : money(price)}
        </span>
      )}
      {withUSD && different && usdAirbnb !== null && usdBooking !== null ? (
        <>
          <span className="half-usd"><UsdValue value={usdAirbnb} tag="AB" /></span>
          <span className="half-usd"><UsdValue value={usdBooking} tag="BK" /></span>
        </>
      ) : withUSD ? (
        <span className={usdAirbnb === null ? 'half-usd missing' : 'half-usd'}>
          {usdAirbnb === null ? 'sin cotiz.' : <UsdValue value={usdAirbnb} />}
        </span>
      ) : null}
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
  const weeks = useMemo(() => {
    const list: CalendarCell[][] = []
    for (let i = 0; i < cells.length; i += 7) list.push(cells.slice(i, i + 7))
    return list
  }, [cells])

  return (
    <div className={both ? 'grid both' : 'grid'}>
      {weeks.map((week, weekIndex) => {
        const segments = departments.flatMap((department) =>
          weekSegments(data, department, week).map((segment) => segment),
        )
        return (
          <div className="week" key={weekIndex}>
            {week.map((cell) => {
              const reservas = both ? [] : reservationsOn(data, departments[0], cell.iso)
              const reserva = reservas[0]
              const salidas = both ? [] : checkoutsOn(data, departments[0], cell.iso)
              const price = both ? null : priceFor(data, departments[0], cell.iso)
              const multi = reserva ? isMultiNight(reserva) : false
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
                          <span className={multi ? 'bar-slot' : 'bar-slot single-slot'} aria-hidden="true" />
                          {!multi && (
                            <span className="single-night">
                              <span className={`channel-badge ${reserva.channel}`}>
                                {CHANNEL_INITIAL[reserva.channel]}
                              </span>
                              <span className="single-night-name">{reserva.guestName}</span>
                              <span className={price === null ? 'single-price empty' : 'single-price'}>
                                {price === null ? '—' : money(price)}
                              </span>
                            </span>
                          )}
                        </>
                      ) : (
                        <span className={price === null ? 'day-price empty' : 'day-price'}>
                          {price === null ? 'sin tarifa' : money(price)}
                        </span>
                      )}
                      {withUSD && different && usdAirbnb !== null && usdBooking !== null ? (
                        <>
                          <span className="day-usd"><UsdValue value={usdAirbnb} tag="AB" /></span>
                          <span className="day-usd"><UsdValue value={usdBooking} tag="BK" /></span>
                        </>
                      ) : withUSD ? (
                        <span className={usdAirbnb === null ? 'day-usd missing' : 'day-usd'}>
                          {usdAirbnb === null ? ' sin cotiz.' : <UsdValue value={usdAirbnb} />}
                        </span>
                      ) : null}
                      {salidas.length > 0 && (
                        <span className="day-checkout">salida{salidas.length > 1 ? ` ×${salidas.length}` : ''}</span>
                      )}
                      {reservas.length > 1 && <span className="day-count">+{reservas.length - 1}</span>}
                    </span>
                  )}
                </button>
              )
            })}
            {segments.map((segment) => (
              <ReservationBar
                key={`${segment.reservation.id}-${segment.startCol}`}
                segment={segment}
                both={both}
              />
            ))}
          </div>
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
  const initialIndex = useMemo(() => clampMonth(indexOfISO(initialDate)), [initialDate])
  const [range, setRange] = useState(() => ({
    start: clampMonth(initialIndex - 1),
    end: initialIndex + MONTHS_PER_LOAD - 1,
  }))
  const scrollRef = useRef<HTMLDivElement>(null)
  const topSentinel = useRef<HTMLDivElement>(null)
  const bottomSentinel = useRef<HTMLDivElement>(null)
  const pendingScroll = useRef<string | null>(
    indexOfISO(initialDate) < EARLIEST_MONTH ? monthStartISO(EARLIEST_MONTH) : initialDate,
  )
  const lastNonce = useRef<number | null>(null)
  const prependAdjust = useRef<{ height: number; top: number } | null>(null)
  // Fecha, mes y desplazamiento visibles: se usan para no saltar al cambiar de vista.
  const scrollAnchor = useRef<{ iso: string; month: string; offset: number } | null>(null)
  const viewKey = departments.join(',')
  const previousViewKey = useRef(viewKey)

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

  /** Guarda qué día está arriba del viewport y con qué desplazamiento. */
  function rememberScrollAnchor() {
    const container = scrollRef.current
    if (!container) return
    const top = container.getBoundingClientRect().top
    // Medir solo el mes visible evita recorrer todo el calendario en cada scroll.
    for (const block of container.querySelectorAll<HTMLElement>('.month-block')) {
      if (block.getBoundingClientRect().bottom <= top + 1) continue
      for (const day of block.querySelectorAll<HTMLElement>('.grid .day')) {
        const rect = day.getBoundingClientRect()
        if (rect.bottom <= top + 1) continue
        scrollAnchor.current = {
          iso: day.dataset.date ?? '',
          month: block.dataset.monthIndex ?? '',
          offset: Math.max(0, top - rect.top),
        }
        return
      }
    }
  }

  /** Vuelve a dejar ese día en el mismo lugar tras un cambio de vista. */
  function restoreScrollAnchor() {
    const container = scrollRef.current
    const anchor = scrollAnchor.current
    if (!container || !anchor?.iso) return
    const day = container.querySelector<HTMLElement>(
      `.month-block[data-month-index="${anchor.month}"] .day[data-date="${anchor.iso}"]`,
    )
    if (!day) return
    // offset = alto del contenedor - alto del día al momento de recordar.
    // Para que el día quede en la misma posición relativa, se suma ese offset.
    const top = day.getBoundingClientRect().top
      - container.getBoundingClientRect().top
      + container.scrollTop
      + anchor.offset
    container.scrollTop = Math.max(0, top)
  }

  // Sur/Norte/Ambos tienen alturas distintas: conservar la fecha visible al cambiar.
  useLayoutEffect(() => {
    if (previousViewKey.current === viewKey) return
    previousViewKey.current = viewKey
    restoreScrollAnchor()
  }, [viewKey])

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
      rememberScrollAnchor()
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
          setRange((actual) => {
            if (actual.start <= EARLIEST_MONTH) return actual
            prependAdjust.current = { height: container.scrollHeight, top: container.scrollTop }
            return { ...actual, start: clampMonth(actual.start - MONTHS_PER_LOAD) }
          })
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
    const index = clampMonth(indexOfISO(scrollRequest.iso))
    const iso = indexOfISO(scrollRequest.iso) < EARLIEST_MONTH
      ? monthStartISO(EARLIEST_MONTH)
      : scrollRequest.iso
    const alreadyRendered = Boolean(
      scrollRef.current?.querySelector(`[data-month-index="${index}"]`),
    )
    if (alreadyRendered) {
      scrollToISO(iso)
      return
    }
    pendingScroll.current = iso
    setRange((actual) => ({
      start: clampMonth(Math.min(actual.start, index - 1)),
      end: Math.max(actual.end, index + 2),
    }))
  }, [scrollRequest])

  return (
    <section className="calendar">
      <div className="calendar-scroll" ref={scrollRef} onScroll={rememberScrollAnchor}>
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
