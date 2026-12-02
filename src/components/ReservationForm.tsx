import { useState, type FormEvent } from 'react'
import type { AppData, Channel, Department, Payment, Reservation } from '../types'
import { CHANNELS, DEPARTMENTS } from '../types'
import { addDays, money, nightsBetween, todayISO, usdMoney } from '../lib/dates'
import { breakdownFor, commissionPercent, commissionsDiffer, hasConflict, priceFor } from '../lib/pricing'

interface Props {
  data: AppData
  department: Department
  allowDepartmentChange?: boolean
  initialDate?: string
  reservation?: Reservation | null
  onClose: () => void
  onSave: (reservation: Reservation) => void
}

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`
}

export function ReservationForm({
  data,
  department,
  allowDepartmentChange = false,
  initialDate,
  reservation,
  onClose,
  onSave,
}: Props) {
  const [formDepartment, setFormDepartment] = useState<Department>(department)
  const [guestName, setGuestName] = useState(reservation?.guestName ?? '')
  const [channel, setChannel] = useState<Channel>(reservation?.channel ?? 'whatsapp')
  const [contactName, setContactName] = useState(reservation?.contactName ?? '')
  const [phone, setPhone] = useState(reservation?.phone ?? '')
  const [checkIn, setCheckIn] = useState(reservation?.checkIn ?? initialDate ?? todayISO())
  const [checkOut, setCheckOut] = useState(reservation?.checkOut ?? addDays(initialDate ?? todayISO(), 1))
  const [notes, setNotes] = useState(reservation?.notes ?? '')
  const [payments, setPayments] = useState<Payment[]>(reservation?.payments ?? [])
  const [error, setError] = useState('')

  const noches = nightsBetween(checkIn, checkOut)
  const precios = noches.map((noche) => priceFor(data, formDepartment, noche))
  const total = precios.reduce<number>((sum, price) => sum + (price ?? 0), 0)
  const sinTarifa = precios.filter((price) => price === null).length
  const pagado = payments.reduce((sum, payment) => sum + payment.amount, 0)
  const resta = total - pagado

  const preview: Reservation = {
    id: 'preview',
    department: formDepartment,
    guestName,
    channel,
    contactName,
    phone,
    checkIn,
    checkOut,
    notes,
    payments,
    createdAt: todayISO(),
  }
  const desglose = breakdownFor(data, preview)
  const different = commissionsDiffer(data)
  const conflict = hasConflict(data, formDepartment, checkIn, checkOut, reservation?.id)
  const moving = Boolean(reservation && reservation.department !== formDepartment)
  const pct = commissionPercent(data, channel)
  const fmt = (amount: number, currency: 'ARS' | 'USD') =>
    currency === 'USD' ? usdMoney(amount) : money(amount)

  function changeCheckIn(value: string) {
    setCheckIn(value)
    if (value && value >= checkOut) setCheckOut(addDays(value, 1))
  }

  function updatePayment(id: string, patch: Partial<Payment>) {
    setPayments((actual) => actual.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!guestName.trim()) return setError('Poné el nombre del huesped.')
    if (checkOut <= checkIn) return setError('El check-out tiene que ser posterior al check-in.')
    if (conflict) {
      return setError(
        moving
          ? `El depto ${formDepartment === 'sur' ? 'Sur' : 'Norte'} ya tiene una reserva en esas fechas.`
          : 'Ya hay una reserva que se superpone con esas fechas.',
      )
    }
    onSave({
      id: reservation?.id ?? newId(),
      department: formDepartment,
      guestName: guestName.trim(),
      channel,
      contactName: contactName.trim(),
      phone: phone.trim(),
      checkIn,
      checkOut,
      notes: notes.trim(),
      payments: payments.filter((p) => p.amount > 0),
      createdAt: reservation?.createdAt ?? todayISO(),
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-eyebrow">
              Depto {formDepartment === 'sur' ? 'Sur' : 'Norte'}
            </span>
            <h2>{reservation ? 'Editar reserva' : 'Nueva reserva'}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-body">
            {allowDepartmentChange && (
              <div className="field-row">
                <label className="field">
                  <span>Depto</span>
                  <select
                    value={formDepartment}
                    onChange={(event) => setFormDepartment(event.target.value as Department)}
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.value} value={dept.value}>{dept.label}</option>
                    ))}
                  </select>
                  {moving && conflict && (
                    <span className="error-text">
                      El depto {formDepartment === 'sur' ? 'Sur' : 'Norte'} ya tiene una reserva en esas fechas.
                    </span>
                  )}
                  {moving && !conflict && (
                    <span className="hint">Se mueve al depto {formDepartment === 'sur' ? 'Sur' : 'Norte'} con las mismas fechas y pagos.</span>
                  )}
                </label>
              </div>
            )}
            <div className="field-row">
              <label className="field">
                <span>Huesped</span>
                <input
                  value={guestName}
                  autoFocus
                  onChange={(event) => setGuestName(event.target.value)}
                  placeholder="Nombre del huesped"
                />
              </label>
              <label className="field">
                <span>Canal</span>
                <select value={channel} onChange={(event) => setChannel(event.target.value as Channel)}>
                  {CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Check-in</span>
                <input type="date" value={checkIn} onChange={(event) => changeCheckIn(event.target.value)} />
              </label>
              <label className="field">
                <span>Check-out</span>
                <input type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} />
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Contacto (nombre)</span>
                <input
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  placeholder="Nombre del huesped en la plataforma"
                />
              </label>
              <label className="field">
                <span>Teléfono</span>
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Ej. 2954123456"
                />
              </label>
            </div>

            <label className="field">
              <span>Notas</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
            </label>

            <div className="summary">
              <div><span>Noches</span><strong>{noches.length}</strong></div>
              <div><span>Total</span><strong>{money(total)}</strong></div>
              <div><span>Pagado</span><strong>{money(pagado)}</strong></div>
              <div className={resta > 0 ? 'pending' : 'paid'}><span>Resta</span><strong>{money(resta)}</strong></div>
            </div>
            {channel !== 'whatsapp' && (
              <div className="form-breakdown">
                <div>
                  <span>{different ? `PRECIO EN ${channel.toUpperCase()}` : 'PRECIO EN PLATAFORMA'}</span>
                  <strong>
                    {desglose.platformUSDTotal === null
                      ? '—'
                      : usdMoney(desglose.platformUSDTotal)}
                  </strong>
                  <small>
                    {channel === 'airbnb'
                      ? 'USD a publicar: el huesped paga esto y Airbnb descuenta la comisión'
                      : `USD a publicar: el huesped paga ${money(desglose.clientTotal)} al valor del ingreso`}
                  </small>
                </div>
                <div>
                  <span>{different ? `COMISIÓN ${channel.toUpperCase()} ${pct}%` : `COMISIÓN ${pct}%`}</span>
                  <strong>{fmt(desglose.commission, desglose.clientCurrency)}</strong>
                  <small>{channel === 'airbnb' ? 'USD descontados' : 'ARS descontados'}</small>
                </div>
                <div className="net">
                  <span>NUESTRO NETO</span>
                  <strong>{money(desglose.netARS)}</strong>
                  <small>
                    {desglose.netUSD === null ? 'sin cotización' : `${usdMoney(desglose.netUSD)} netos`}
                  </small>
                </div>
              </div>
            )}
            {channel === 'booking' && desglose.missingCheckInRate && (
              <p className="warning-text">
                Falta la cotización del día de ingreso: no se puede calcular el precio en USD.
                Cargala en Cotizaciones.
              </p>
            )}
            {channel === 'airbnb' && desglose.missingRates > 0 && (
              <p className="warning-text">
                Falta cotización para {desglose.missingRates}{' '}
                {desglose.missingRates === 1 ? 'noche' : 'noches'}. Cargala en Cotizaciones.
              </p>
            )}
            {sinTarifa > 0 && (
              <p className="warning-text">
                {sinTarifa} {sinTarifa === 1 ? 'noche no tiene tarifa' : 'noches no tienen tarifa'}.
                Cargala en Tarifas antes de cobrar.
              </p>
            )}

            <div className="section-title compact">
              <h3>Pagos</h3>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => setPayments((actual) => [...actual, {
                  id: newId(),
                  amount: Math.max(0, resta),
                  date: checkIn,
                  note: '',
                }])}
              >
                + Agregar pago
              </button>
            </div>
            {payments.length === 0 && <p className="hint">Sin pagos registrados todavía.</p>}
            {payments.map((payment, index) => (
              <div className="payment-row" key={payment.id}>
                <input
                  className="amount"
                  type="number"
                  min="0"
                  step="1000"
                  value={payment.amount}
                  onChange={(event) => updatePayment(payment.id, { amount: Number(event.target.value) })}
                  aria-label={`Monto del pago ${index + 1}`}
                />
                <input
                  type="date"
                  value={payment.date}
                  onChange={(event) => updatePayment(payment.id, { date: event.target.value })}
                  aria-label={`Fecha del pago ${index + 1}`}
                />
                <input
                  className="note"
                  value={payment.note ?? ''}
                  onChange={(event) => updatePayment(payment.id, { note: event.target.value })}
                  placeholder="Nota (seña, transferencia…)"
                />
                <button
                  type="button"
                  className="icon-btn danger-text"
                  onClick={() => setPayments((actual) => actual.filter((p) => p.id !== payment.id))}
                  aria-label="Quitar pago"
                >
                  ×
                </button>
              </div>
            ))}
            {error && <p className="error-text">{error}</p>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn primary">Guardar reserva</button>
          </div>
        </form>
      </div>
    </div>
  )
}
