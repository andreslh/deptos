import { useEffect, useState } from 'react'
import type { AppData, Department, Reservation } from '../types'
import { CHANNELS } from '../types'
import { longDate, money, nightsBetween, shortDate, usdMoney } from '../lib/dates'
import {
  breakdownFor,
  checkoutsOn,
  commissionPercent,
  commissionsDiffer,
  paidTotal,
  priceFor,
  remaining,
  reservationTotal,
  reservationsOn,
} from '../lib/pricing'

interface Props {
  data: AppData
  departments: Department[]
  date: string
  onClose: () => void
  onNewReservation: (date: string, department: Department) => void
  onEditReservation: (reservation: Reservation) => void
  onDeleteReservation: (id: string) => void
  onSetPrice: (department: Department, date: string, price: number | null) => void
}

function channelLabel(channel: string): string {
  return CHANNELS.find((c) => c.value === channel)?.label ?? channel
}

function DepartmentSection({
  data,
  department,
  date,
  onNewReservation,
  onEditReservation,
  onDeleteReservation,
  onSetPrice,
}: Omit<Props, 'departments' | 'onClose'> & { department: Department }) {
  const reservas = reservationsOn(data, department, date)
  const salidas = checkoutsOn(data, department, date)
  const price = priceFor(data, department, date)
  const override = data.priceOverrides.find(
    (o) => o.department === department && o.date === date,
  )
  const rule = [...data.priceRules]
    .reverse()
    .find((r) => r.department === department && date >= r.from && date <= r.to)
  const [priceInput, setPriceInput] = useState('')

  useEffect(() => {
    setPriceInput(price === null ? '' : String(price))
  }, [date, department, price])

  return (
    <>
      <section className="price-card">
        <div className="price-card-top">
          <span>Tarifa de esta noche</span>
          <span className={`badge ${override ? 'warning' : rule ? 'neutral' : 'muted'}`}>
            {override ? 'Excepción' : rule ? rule.label : 'Sin tarifa'}
          </span>
        </div>
        <strong className="price-value">{price === null ? '—' : money(price)}</strong>
        <div className="price-edit">
          <input
            type="number"
            min="0"
            step="1000"
            value={priceInput}
            placeholder="0"
            onChange={(event) => setPriceInput(event.target.value)}
          />
          <button
            className="btn primary small"
            onClick={() => onSetPrice(department, date, priceInput === '' ? 0 : Number(priceInput))}
          >
            Guardar
          </button>
          {override && (
            <button className="btn ghost small" onClick={() => onSetPrice(department, date, null)}>
              Quitar excepción
            </button>
          )}
        </div>
      </section>

      {salidas.length > 0 && (
        <div className="notice">
          Check-out ese día: {salidas.map((r) => r.guestName).join(', ')}
        </div>
      )}

      <div className="section-title">
        <h3>Reservas</h3>
        <span>{reservas.length || 'sin reservas'}</span>
      </div>

      {reservas.length === 0 && (
        <div className="empty-state">
          <p>Esta noche está libre.</p>
          <button className="btn primary" onClick={() => onNewReservation(date, department)}>
            + Cargar reserva desde acá
          </button>
        </div>
      )}

      {reservas.map((reserva) => {
        const total = reservationTotal(data, reserva)
        const resta = remaining(reserva, total)
        const desglose = breakdownFor(data, reserva)
        const different = commissionsDiffer(data)
        const pct = commissionPercent(data, reserva.channel)
        const fmt = (amount: number, currency: 'ARS' | 'USD') =>
          currency === 'USD' ? usdMoney(amount) : money(amount)
        return (
          <article key={reserva.id} className={`reservation-card ${reserva.channel}`}>
            <div className="reservation-top">
              <span className={`badge ${reserva.channel}`}>{channelLabel(reserva.channel)}</span>
              {reserva.checkIn === date && <span className="badge neutral">check-in</span>}
            </div>
            <h4>{reserva.guestName}</h4>
            <dl className="details">
              <div><dt>Estadía</dt><dd>{shortDate(reserva.checkIn)} → {shortDate(reserva.checkOut)}</dd></div>
              <div><dt>Noches</dt><dd>{nightsBetween(reserva.checkIn, reserva.checkOut).length}</dd></div>
              {reserva.phone && <div><dt>Teléfono</dt><dd>{reserva.phone}</dd></div>}
              {reserva.contactName && <div><dt>Contacto</dt><dd>{reserva.contactName}</dd></div>}
            </dl>
            <section className="breakdown">
              <div className="breakdown-title">
                <span>
                  {reserva.channel === 'whatsapp'
                    ? 'Precio directo (WhatsApp)'
                    : different
                      ? `Precio en ${channelLabel(reserva.channel)}`
                      : 'Precio de plataforma'}
                </span>
                {desglose.checkInRate !== null && (
                  <span className="badge neutral">1 USD = {money(desglose.checkInRate)}</span>
                )}
              </div>
              <div className="breakdown-grid">
                <div>
                  <span>CLIENTE PAGA ({desglose.clientCurrency})</span>
                  <strong>{fmt(desglose.clientTotal, desglose.clientCurrency)}</strong>
                </div>
                <div>
                  <span>
                    {reserva.channel === 'whatsapp'
                      ? 'SIN COMISIÓN'
                      : different
                        ? `COMISIÓN ${channelLabel(reserva.channel).toUpperCase()} ${pct}%`
                        : `COMISIÓN ${pct}%`}
                  </span>
                  <strong>{fmt(desglose.commission, desglose.clientCurrency)}</strong>
                </div>
                <div className="net">
                  <span>NUESTRO NETO</span>
                  <strong>{money(desglose.netARS)}</strong>
                  <small>
                    {desglose.netUSD === null ? 'sin cotiz.' : `${usdMoney(desglose.netUSD)} netos`}
                  </small>
                </div>
              </div>
              {different && reserva.channel !== 'whatsapp' && (
                <p className="breakdown-note">
                  Comisiones: Airbnb {commissionPercent(data, 'airbnb')}% · Booking{' '}
                  {commissionPercent(data, 'booking')}%
                </p>
              )}
              {reserva.channel === 'booking' && desglose.platformUSDTotal !== null && (
                <p className="breakdown-note">
                  Precio que debe figurar en Booking:{' '}
                  <strong>{usdMoney(desglose.platformUSDTotal)}</strong>. El huesped paga{' '}
                  {money(desglose.clientTotal)}, se descuenta {money(desglose.commission)} de
                  comisión y nos quedan {money(desglose.actualNetARS ?? desglose.netARS)}.
                </p>
              )}
              {reserva.channel === 'airbnb' && desglose.platformUSDTotal !== null && (
                <p className="breakdown-note">
                  Airbnb descuenta {usdMoney(desglose.commission)} y nos transfiere{' '}
                  {usdMoney(desglose.clientTotal - desglose.commission)}.
                </p>
              )}
              {desglose.missingCheckInRate && (
                <p className="warning-text">
                  Falta la cotización del día de ingreso: no se puede calcular el precio en USD de
                  Booking.
                </p>
              )}
              {!desglose.missingCheckInRate && reserva.channel !== 'booking' && desglose.missingRates > 0 && (
                <p className="warning-text">
                  Falta cotización en {desglose.missingRates}{' '}
                  {desglose.missingRates === 1 ? 'noche' : 'noches'}: no se puede calcular el USD.
                </p>
              )}
              {desglose.missingPrices > 0 && (
                <p className="warning-text">
                  {desglose.missingPrices}{' '}
                  {desglose.missingPrices === 1 ? 'noche sin tarifa' : 'noches sin tarifa'}.
                </p>
              )}
              <details className="night-breakdown">
                <summary>Desglose por noche ({desglose.perNight.length})</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Noche</th>
                      <th>Neto $</th>
                      <th>Plataforma USD</th>
                      {reserva.channel === 'booking' && <th>Cliente $</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {desglose.perNight.map((night) => (
                      <tr key={night.date}>
                        <td>{shortDate(night.date)}</td>
                        <td>{money(night.netARS)}</td>
                        <td>{night.platformUSD === null ? '—' : usdMoney(night.platformUSD)}</td>
                        {reserva.channel === 'booking' && (
                          <td>{night.clientARS === null ? '—' : money(night.clientARS)}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>

            {reserva.channel === 'whatsapp' && (
              <div className="money-row">
                <div><span>Total</span><strong>{money(total)}</strong></div>
                <div><span>Pagado</span><strong>{money(paidTotal(reserva))}</strong></div>
                <div className={resta > 0 ? 'pending' : 'paid'}>
                  <span>Resta</span><strong>{money(resta)}</strong>
                </div>
              </div>
            )}
            {reserva.payments.length > 0 && (
              <ul className="payment-list">
                {reserva.payments.map((payment) => (
                  <li key={payment.id}>
                    {shortDate(payment.date)} · {money(payment.amount)}
                    {payment.note ? <span> · {payment.note}</span> : null}
                  </li>
                ))}
              </ul>
            )}
            {reserva.notes && <p className="notes">{reserva.notes}</p>}
            <div className="card-actions">
              <button className="btn ghost small" onClick={() => onEditReservation(reserva)}>Editar</button>
              <button
                className="btn danger small"
                onClick={() => {
                  if (window.confirm(`¿Borrar la reserva de ${reserva.guestName}?`)) {
                    onDeleteReservation(reserva.id)
                  }
                }}
              >
                Borrar
              </button>
            </div>
          </article>
        )
      })}
    </>
  )
}

export function DayPanel({
  data,
  departments,
  date,
  onClose,
  onNewReservation,
  onEditReservation,
  onDeleteReservation,
  onSetPrice,
}: Props) {
  const both = departments.length > 1

  return (
    <aside className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">Detalle de la noche</span>
          <h2>{longDate(date)}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
      </div>

      <div className="panel-body">
        {departments.map((department, index) => (
          <div
            key={department}
            className={both ? `panel-dept ${department}${index > 0 ? ' with-divider' : ''}` : undefined}
          >
            {both && <div className="panel-dept-heading">Depto {department === 'sur' ? 'Sur' : 'Norte'}</div>}
            <DepartmentSection
              data={data}
              department={department}
              date={date}
              onNewReservation={onNewReservation}
              onEditReservation={onEditReservation}
              onDeleteReservation={onDeleteReservation}
              onSetPrice={onSetPrice}
            />
          </div>
        ))}
      </div>
    </aside>
  )
}
