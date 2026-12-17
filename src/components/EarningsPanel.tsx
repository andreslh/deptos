import { useMemo, useState } from 'react'
import type { AppData, Channel, Department } from '../types'
import { CHANNELS } from '../types'
import { addDays, money, nightsBetween, todayISO } from '../lib/dates'
import { priceFor, rateAt, reservationTotal } from '../lib/pricing'

interface Props {
  data: AppData
  departments: Department[]
  onClose: () => void
}

type DeptScope = Department | 'both'

interface ChannelRow {
  channel: Channel
  label: string
  nights: number
  netARS: number
  reservations: number
}

function monthStart(iso: string): string {
  return iso.slice(0, 8) + '01'
}

function monthEnd(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  const d = new Date(y, m, 0)
  const yy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function overlapsNight(checkIn: string, checkOut: string, night: string): boolean {
  return checkIn <= night && night < checkOut
}

export function EarningsPanel({ data, departments, onClose }: Props) {
  const today = todayISO()
  const [from, setFrom] = useState(monthStart(today))
  const [to, setTo] = useState(monthEnd(today))
  const [scope, setScope] = useState<DeptScope>(departments.length > 1 ? 'both' : departments[0])

  const scopeDepartments: Department[] = scope === 'both' ? ['sur', 'norte'] : [scope]

  const report = useMemo(() => {
    // Rango inclusivo por fecha (noches): cada noche es una fecha ISO.
    const start = from <= to ? from : to
    const end = from <= to ? to : from
    // nightsBetween usa checkOut exclusivo; para incluir "to" como noche sumamos un día.
    const nights = nightsBetween(start, addDays(end, 1))

    const byChannel = new Map<Channel, ChannelRow>()
    for (const c of CHANNELS) {
      byChannel.set(c.value, { channel: c.value, label: c.label, nights: 0, netARS: 0, reservations: 0 })
    }

    let reservedNights = 0
    let reservedNetARS = 0
    let reservedAirbnbUSD = 0
    let hasAirbnbUSD = false
    let collectedARS = 0
    let collectedPlatformAssumedARS = 0
    let potentialOccupiedARS = 0
    let potentialEmptyARS = 0
    let missingPriceNights = 0
    let emptyNights = 0

    const seenReservations = new Set<string>()

    for (const dept of scopeDepartments) {
      for (const night of nights) {
        const price = priceFor(data, dept, night)
        if (price === null) {
          missingPriceNights += 1
        } else {
          potentialOccupiedARS += price
        }

        const matches = data.reservations.filter((r) => r.department === dept && overlapsNight(r.checkIn, r.checkOut, night))
        if (matches.length === 0) {
          emptyNights += 1
          if (price !== null) potentialEmptyARS += price
          continue
        }

        // En la práctica debería haber una sola; si hay solapamiento raro, contamos la primera.
        const reservation = matches[0]
        reservedNights += 1
        const net = price ?? 0
        reservedNetARS += net
        if (reservation.channel === 'airbnb' && price !== null) {
          const rate = rateAt(data, night)
          if (rate) {
            reservedAirbnbUSD += price / rate
            hasAirbnbUSD = true
          }
        }
        const row = byChannel.get(reservation.channel)
        if (row) {
          row.nights += 1
          row.netARS += net
          const key = `${reservation.id}:${dept}`
          if (!seenReservations.has(key)) {
            seenReservations.add(key)
            row.reservations += 1
          }
        }
      }
    }

    // Cobrado: pagos cargados con fecha dentro del rango.
    // Para Airbnb/Booking sin pagos cargados, se asume que se cobra el total de una vez (check-in).
    const inRange = (iso: string) => iso >= start && iso <= end
    for (const reservation of data.reservations) {
      if (!scopeDepartments.includes(reservation.department)) continue
      // Solo reservas que tengan algo que ver con el período o pagos en el período.
      const reservationTotalARS = reservationTotal(data, reservation)
      const payments = reservation.payments ?? []
      const paymentsInRange = payments.filter((p) => inRange(p.date))
      for (const payment of paymentsInRange) collectedARS += payment.amount

      const isPlatform = reservation.channel === 'airbnb' || reservation.channel === 'booking'
      if (isPlatform && payments.length === 0) {
        // Asumido como cobrado total en la fecha de check-in si cae en el rango.
        if (inRange(reservation.checkIn)) {
          collectedARS += reservationTotalARS
          collectedPlatformAssumedARS += reservationTotalARS
        }
      }
    }

    const channelRows = [...byChannel.values()].filter((r) => r.nights > 0 || r.netARS > 0)
    channelRows.sort((a, b) => b.netARS - a.netARS || b.nights - a.nights)
    const topChannel = channelRows[0] ?? null

    const totalNights = nights.length * scopeDepartments.length
    const occupancy = totalNights > 0 ? reservedNights / totalNights : 0

    return {
      start,
      end,
      nightsCount: nights.length,
      totalNights,
      reservedNights,
      emptyNights,
      reservedNetARS,
      reservedAirbnbUSD: hasAirbnbUSD ? reservedAirbnbUSD : null,
      collectedARS,
      collectedPlatformAssumedARS,
      potentialOccupiedARS,
      potentialEmptyARS,
      missingPriceNights,
      occupancy,
      channelRows,
      topChannel,
    }
  }, [data, from, to, scopeDepartments])

  const rangeInvalid = from > to
  const scopeLabel = scope === 'both' ? 'Sur + Norte' : scope === 'sur' ? 'Sur' : 'Norte'

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal wide" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-eyebrow">Reportes</span>
            <h2>Ganancias</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <div className="form-body">
          <div className="field-row three">
            <label className="field">
              <span>Desde</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="field">
              <span>Hasta</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
            <label className="field">
              <span>Depto</span>
              <select value={scope} onChange={(e) => setScope(e.target.value as DeptScope)}>
                <option value="sur">Sur</option>
                <option value="norte">Norte</option>
                <option value="both">Ambos</option>
              </select>
            </label>
          </div>

          {rangeInvalid && <p className="warning-text">La fecha "desde" tiene que ser anterior o igual a "hasta".</p>}

          <div className="summary earnings-summary">
            <div>
              <span>Cobrado</span>
              <strong>{money(report.collectedARS)}</strong>
              <small>Pagos en el rango{report.collectedPlatformAssumedARS > 0 ? ' (plataformas asumidas: ' + money(report.collectedPlatformAssumedARS) + ')' : ''}</small>
            </div>
            <div>
              <span>Reservado (neto)</span>
              <strong>{money(report.reservedNetARS)}</strong>
              <small>
                Noches del rango ya reservadas
                {report.reservedAirbnbUSD !== null ? ` · Airbnb: USD ${report.reservedAirbnbUSD.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} netos` : ''}
              </small>
            </div>
            <div className={report.potentialEmptyARS > 0 ? 'pending' : 'paid'}>
              <span>Sin ocupar</span>
              <strong>{money(report.potentialEmptyARS)}</strong>
              <small>Potencial no ganado</small>
            </div>
            <div>
              <span>Potencial total</span>
              <strong>{money(report.potentialOccupiedARS)}</strong>
              <small>Si se alquilara todo el rango</small>
            </div>
          </div>

          <div className="earnings-meta">
            <span><strong>{scopeLabel}</strong></span>
            <span>{report.nightsCount} {report.nightsCount === 1 ? 'noche' : 'noches'} en el rango</span>
            <span>{report.reservedNights}/{report.totalNights} noches ocupadas ({Math.round(report.occupancy * 100)}%)</span>
            <span>{report.emptyNights} {report.emptyNights === 1 ? 'noche libre' : 'noches libres'}</span>
          </div>

          {report.missingPriceNights > 0 && (
            <p className="warning-text">
              Hay {report.missingPriceNights} {report.missingPriceNights === 1 ? 'noche sin tarifa' : 'noches sin tarifa'} en el rango: el potencial real puede ser mayor.
            </p>
          )}

          <div className="section-title compact">
            <h3>Por canal</h3>
            {report.topChannel && <span>Más reservado: {report.topChannel.label}</span>}
          </div>

          {report.channelRows.length === 0 ? (
            <p className="muted">No hay reservas en ese rango.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Canal</th>
                    <th>Reservas</th>
                    <th>Noches</th>
                    <th>Neto reservado</th>
                  </tr>
                </thead>
                <tbody>
                  {report.channelRows.map((row) => (
                    <tr key={row.channel} className={report.topChannel?.channel === row.channel ? 'top-row' : ''}>
                      <td>
                        {row.label}
                        {report.topChannel?.channel === row.channel ? <span className="badge neutral" style={{ marginLeft: 8 }}>más</span> : null}
                      </td>
                      <td>{row.reservations}</td>
                      <td>{row.nights}</td>
                      <td>{money(row.netARS)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="muted small-note">
            "Cobrado" suma los pagos cargados cuya fecha cae en el rango. Para Airbnb/Booking sin pagos cargados se asume el total cobrado en el check-in.
            "Reservado" y "Potencial" usan el neto en ARS de la tarifa cargada para las noches del rango.
          </p>
        </div>

        <div className="modal-footer">
          <button className="btn ghost" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}
