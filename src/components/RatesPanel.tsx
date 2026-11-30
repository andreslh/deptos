import { useState, type FormEvent } from 'react'
import type { AppData, ExchangeRate } from '../types'
import { money, shortDate, todayISO } from '../lib/dates'

interface Props {
  data: AppData
  onClose: () => void
  onSaveRate: (rate: ExchangeRate) => void
  onDeleteRate: (id: string) => void
}

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `usd-${Date.now()}`
}

export function RatesPanel({ data, onClose, onSaveRate, onDeleteRate }: Props) {
  const [date, setDate] = useState(todayISO())
  const [rate, setRate] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const rates = [...data.exchangeRates].sort((a, b) => b.date.localeCompare(a.date))

  function resetForm() {
    setEditingId(null)
    setDate(todayISO())
    setRate('')
    setError('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!date) return setError('Poné la fecha desde la que vale la cotización.')
    if (!rate || Number(rate) <= 0) return setError('Poné un valor válido (pesos por dólar).')
    onSaveRate({ id: editingId ?? newId(), date, rate: Number(rate) })
    resetForm()
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal wide" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-eyebrow">Cotizaciones</span>
            <h2>Valor del dólar</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <div className="form-body">
          <p className="hint">
            Cargá cuántos pesos vale 1 dólar desde una fecha en adelante. Si un día no tiene
            cotización propia, se usa la última anterior. Con ese valor calculamos el precio en
            dólares que hay que poner en Airbnb/Booking para que nos quede el neto en pesos.
          </p>

          <form className="rule-form" onSubmit={handleSubmit}>
            <div className="field-row four">
              <label className="field">
                <span>Vigente desde</span>
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </label>
              <label className="field">
                <span>1 USD =</span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={rate}
                  onChange={(event) => setRate(event.target.value)}
                  placeholder="Ej. 1500"
                />
              </label>
              <div className="field rule-actions end">
                <button type="button" className="btn ghost small" onClick={() => setDate(todayISO())}>
                  Ir a hoy
                </button>
                {editingId && (
                  <button type="button" className="btn ghost small" onClick={resetForm}>Cancelar</button>
                )}
              </div>
            </div>
            <div className="rule-form-bottom">
              <span className="hint compact">ARS por dólar</span>
              <button type="submit" className="btn primary">
                {editingId ? 'Guardar cambios' : '+ Agregar cotización'}
              </button>
            </div>
            {error && <p className="error-text">{error}</p>}
          </form>

          <div className="section-title compact"><h3>Histórico</h3><span>{rates.length}</span></div>
          {rates.length === 0 ? (
            <p className="hint">
              Todavía no cargaste ninguna cotización. Sin ella no podemos calcular el precio en USD.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Desde</th><th>1 USD =</th><th /></tr>
                </thead>
                <tbody>
                  {rates.map((item) => (
                    <tr key={item.id}>
                      <td>{shortDate(item.date)}</td>
                      <td><strong>{money(item.rate)}</strong></td>
                      <td className="row-actions">
                        <button
                          className="btn ghost small"
                          onClick={() => {
                            setEditingId(item.id)
                            setDate(item.date)
                            setRate(String(item.rate))
                            setError('')
                          }}
                        >
                          Editar
                        </button>
                        <button className="btn danger small" onClick={() => onDeleteRate(item.id)}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn primary" onClick={onClose}>Listo</button>
        </div>
      </div>
    </div>
  )
}
