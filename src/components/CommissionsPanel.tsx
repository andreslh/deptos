import { useState, type FormEvent } from 'react'
import type { AppData, Commissions } from '../types'
import { commissionPercent } from '../lib/pricing'

interface Props {
  data: AppData
  onClose: () => void
  onSave: (commissions: Commissions) => void
}

export function CommissionsPanel({ data, onClose, onSave }: Props) {
  const [airbnb, setAirbnb] = useState(String(commissionPercent(data, 'airbnb')))
  const [booking, setBooking] = useState(String(commissionPercent(data, 'booking')))
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const a = Number(airbnb)
    const b = Number(booking)
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a >= 100 || b >= 100) {
      setError('Poné porcentajes entre 0 y 100 (por ejemplo 15 o 18,5).')
      return
    }
    onSave({ airbnb: a / 100, booking: b / 100 })
    onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-eyebrow">Configuración global</span>
            <h2>Comisiones de plataformas</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-body">
            <p className="hint">
              El porcentaje se <strong>descuenta del precio que paga el huesped</strong>: si queremos
              recibir USD 50 con 15%, hay que publicar USD 58,82 (50 / 0,85). WhatsApp no tiene
              comisión.
            </p>

            <div className="field-row">
              <label className="field">
                <span>Airbnb (%)</span>
                <input
                  type="number"
                  min="0"
                  max="99"
                  step="0.5"
                  value={airbnb}
                  onChange={(event) => setAirbnb(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Booking (%)</span>
                <input
                  type="number"
                  min="0"
                  max="99"
                  step="0.5"
                  value={booking}
                  onChange={(event) => setBooking(event.target.value)}
                />
              </label>
            </div>

            {airbnb === booking ? (
              <p className="hint compact">
                Al ser iguales, el calendario muestra un solo precio de plataforma.
              </p>
            ) : (
              <p className="warning-text">
                Al ser distintos, cada fecha mostrará Airbnb y Booking por separado (AB / BK).
              </p>
            )}
            {error && <p className="error-text">{error}</p>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn primary">Guardar comisiones</button>
          </div>
        </form>
      </div>
    </div>
  )
}
