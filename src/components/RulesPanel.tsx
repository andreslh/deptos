import { useState, type FormEvent } from 'react'
import type { AppData, Department, PriceRule } from '../types'
import { DEPARTMENTS } from '../types'
import { money, shortDate } from '../lib/dates'

interface Props {
  data: AppData
  onClose: () => void
  onSaveRule: (rule: PriceRule) => void
  onDeleteRule: (id: string) => void
  onDeleteOverride: (id: string) => void
}

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `rule-${Date.now()}`
}

export function RulesPanel({ data, onClose, onSaveRule, onDeleteRule, onDeleteOverride }: Props) {
  const [department, setDepartment] = useState<Department>('sur')
  const [label, setLabel] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [price, setPrice] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reglas = [...data.priceRules].sort(
    (a, b) => a.department.localeCompare(b.department) || a.from.localeCompare(b.from),
  )
  const excepciones = [...data.priceOverrides].sort(
    (a, b) => a.department.localeCompare(b.department) || a.date.localeCompare(b.date),
  )

  function loadRule(rule: PriceRule) {
    setEditingId(rule.id)
    setDepartment(rule.department)
    setLabel(rule.label)
    setFrom(rule.from)
    setTo(rule.to)
    setPrice(String(rule.price))
    setError('')
  }

  function resetForm() {
    setEditingId(null)
    setLabel('')
    setFrom('')
    setTo('')
    setPrice('')
    setError('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!label.trim()) return setError('Poné un nombre para la temporada.')
    if (!from || !to || to < from) return setError('Revisá el rango de fechas.')
    if (price === '' || Number(price) < 0) return setError('Poné una tarifa válida.')
    onSaveRule({
      id: editingId ?? newId(),
      department,
      label: label.trim(),
      from,
      to,
      price: Number(price),
    })
    resetForm()
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal wide" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="panel-eyebrow">Configuración</span>
            <h2>Tarifas por temporada</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <div className="form-body">
          <p className="hint">
            La tarifa base se aplica a todas las noches del rango. Si cambiás el precio de una
            fecha puntual desde el calendario, esa excepción gana sobre la regla.
          </p>

          <form className="rule-form" onSubmit={handleSubmit}>
            <div className="field-row four">
              <label className="field">
                <span>Depto</span>
                <select value={department} onChange={(event) => setDepartment(event.target.value as Department)}>
                  {DEPARTMENTS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Nombre</span>
                <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Ej. Enero 2027" />
              </label>
              <label className="field">
                <span>Desde</span>
                <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
              <label className="field">
                <span>Hasta</span>
                <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
            </div>
            <div className="rule-form-bottom">
              <label className="field price-field">
                <span>Tarifa por noche</span>
                <input type="number" min="0" step="1000" value={price} onChange={(event) => setPrice(event.target.value)} />
              </label>
              <div className="rule-actions">
                {editingId && <button type="button" className="btn ghost" onClick={resetForm}>Cancelar</button>}
                <button type="submit" className="btn primary">
                  {editingId ? 'Guardar cambios' : '+ Agregar regla'}
                </button>
              </div>
            </div>
            {error && <p className="error-text">{error}</p>}
          </form>

          <div className="section-title compact"><h3>Reglas cargadas</h3><span>{reglas.length}</span></div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Depto</th><th>Temporada</th><th>Rango</th><th>Tarifa</th><th /></tr>
              </thead>
              <tbody>
                {reglas.map((rule) => (
                  <tr key={rule.id}>
                    <td><span className={`dot-dept ${rule.department}`}>{rule.department}</span></td>
                    <td>{rule.label}</td>
                    <td className="muted-cell">{shortDate(rule.from)} → {shortDate(rule.to)}</td>
                    <td><strong>{money(rule.price)}</strong></td>
                    <td className="row-actions">
                      <button className="btn ghost small" onClick={() => loadRule(rule)}>Editar</button>
                      <button className="btn danger small" onClick={() => onDeleteRule(rule.id)}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-title compact"><h3>Excepciones por fecha</h3><span>{excepciones.length}</span></div>
          {excepciones.length === 0 ? (
            <p className="hint">Todavía no editaste ninguna fecha puntual.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Depto</th><th>Fecha</th><th>Tarifa</th><th /></tr>
                </thead>
                <tbody>
                  {excepciones.map((override) => (
                    <tr key={override.id}>
                      <td><span className={`dot-dept ${override.department}`}>{override.department}</span></td>
                      <td>{shortDate(override.date)}</td>
                      <td><strong>{money(override.price)}</strong></td>
                      <td className="row-actions">
                        <button className="btn danger small" onClick={() => onDeleteOverride(override.id)}>×</button>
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
