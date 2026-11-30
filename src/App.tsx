import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Calendar, type ScrollRequest } from './components/Calendar'
import { CommissionsPanel } from './components/CommissionsPanel'
import { DayPanel } from './components/DayPanel'
import { RatesPanel } from './components/RatesPanel'
import { ReservationForm } from './components/ReservationForm'
import { RulesPanel } from './components/RulesPanel'
import { loadData, resetData, saveData } from './lib/db'
import { money, todayISO } from './lib/dates'
import type { AppData, Commissions, Department, ExchangeRate, PriceRule, Reservation, ViewMode } from './types'
import { VIEW_MODES } from './types'

type ModalState =
  | { kind: 'new'; date?: string; department?: Department }
  | { kind: 'edit'; reservation: Reservation }
  | { kind: 'rules' }
  | { kind: 'rates' }
  | { kind: 'commissions' }
  | null

function uid(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `id-${Date.now()}`
}

function firstDateWithData(data: AppData, departments: Department[]): string | null {
  const fechas = [
    ...data.reservations.filter((r) => departments.includes(r.department)).map((r) => r.checkIn),
    ...data.priceRules.filter((r) => departments.includes(r.department)).map((r) => r.from),
  ].sort()
  return fechas[0] ?? null
}

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('sur')
  const departments: Department[] = viewMode === 'both' ? ['sur', 'norte'] : [viewMode]
  const formDepartment: Department = viewMode === 'both' ? 'sur' : viewMode
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(null)
  const scrollNonce = useRef(0)
  const [modal, setModal] = useState<ModalState>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    loadData().then((loaded) => {
      if (alive) setData(loaded)
    }).catch((error) => console.error('No se pudo cargar la base local:', error))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (data) saveData(data).catch((error) => console.error('No se pudo guardar:', error))
  }, [data])

  if (!data) {
    return <div className="loading">Cargando reservas…</div>
  }

  const initialDate = firstDateWithData(data, ['sur', 'norte']) ?? todayISO()

  function focusDate(iso: string) {
    scrollNonce.current += 1
    setScrollRequest({ iso, nonce: scrollNonce.current })
  }

  function saveReservation(reservation: Reservation) {
    setData((actual) => {
      if (!actual) return actual
      return {
        ...actual,
        reservations: [
          ...actual.reservations.filter((r) => r.id !== reservation.id),
          reservation,
        ],
      }
    })
    setModal(null)
    setSelectedDate(reservation.checkIn)
    focusDate(reservation.checkIn)
  }

  function deleteReservation(id: string) {
    setData((actual) => actual && {
      ...actual,
      reservations: actual.reservations.filter((r) => r.id !== id),
    })
  }

  function setPrice(department: Department, date: string, price: number | null) {
    setData((actual) => {
      if (!actual) return actual
      const overrides = actual.priceOverrides.filter(
        (o) => !(o.department === department && o.date === date),
      )
      if (price !== null) overrides.push({ id: uid(), department, date, price })
      return { ...actual, priceOverrides: overrides }
    })
  }

  function saveRule(rule: PriceRule) {
    setData((actual) => actual && {
      ...actual,
      priceRules: [...actual.priceRules.filter((r) => r.id !== rule.id), rule],
    })
  }

  function saveRate(rate: ExchangeRate) {
    setData((actual) => actual && {
      ...actual,
      exchangeRates: [...actual.exchangeRates.filter((r) => r.id !== rate.id), rate],
    })
  }

  function saveCommissions(commissions: Commissions) {
    setData((actual) => actual && { ...actual, commissions })
  }

  async function exportJSON() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `alquileres-${todayISO()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function importJSON(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as AppData
      if (!Array.isArray(parsed.reservations) || !Array.isArray(parsed.priceRules)) {
        throw new Error('Formato no reconocido')
      }
      if (!window.confirm('Esto reemplaza todos los datos actuales. ¿Seguir?')) return
      setData({
        reservations: parsed.reservations,
        priceRules: parsed.priceRules,
        priceOverrides: Array.isArray(parsed.priceOverrides) ? parsed.priceOverrides : [],
        exchangeRates: Array.isArray(parsed.exchangeRates) ? parsed.exchangeRates : [],
        commissions: {
          airbnb: parsed.commissions?.airbnb ?? 0.15,
          booking: parsed.commissions?.booking ?? 0.15,
        },
      })
      setSelectedDate(null)
    } catch (error) {
      window.alert(`No se pudo importar: ${error instanceof Error ? error.message : 'archivo inválido'}`)
    }
  }

  const latestRate = [...data.exchangeRates]
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.rate ?? null

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">D</span>
          <div>
            <strong>Deptos</strong>
            <small>Reservas y tarifas</small>
          </div>
        </div>

        <div className="dept-switch" role="group" aria-label="Departamento">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode.value}
              className={viewMode === mode.value ? 'active' : ''}
              onClick={() => {
                setViewMode(mode.value)
                setSelectedDate(null)
                const selectedDepartments: Department[] =
                  mode.value === 'both' ? ['sur', 'norte'] : [mode.value]
                const first = firstDateWithData(data, selectedDepartments)
                if (first) focusDate(first)
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="top-actions">
          <button
            className="btn ghost"
            onClick={() => {
              const iso = todayISO()
              setSelectedDate(iso)
              focusDate(iso)
            }}
            title="Ir a hoy y seleccionarlo"
          >
            Hoy
          </button>
          <button className="btn primary" onClick={() => setModal({ kind: 'new', date: selectedDate ?? undefined })}>
            + Nueva reserva
          </button>
          <button className="btn ghost" onClick={() => setModal({ kind: 'rules' })}>Tarifas</button>
          <button className="btn ghost" onClick={() => setModal({ kind: 'commissions' })}>
            Comisiones
          </button>
          <button
            className={latestRate === null ? 'btn ghost rate-btn missing' : 'btn ghost rate-btn'}
            onClick={() => setModal({ kind: 'rates' })}
            title="Cotizaciones históricas del dólar"
          >
            USD 1 = {latestRate === null ? '—' : money(latestRate)}
          </button>
          <button className="btn ghost" onClick={exportJSON}>Exportar</button>
          <button className="btn ghost" onClick={() => fileInput.current?.click()}>Importar</button>
          <input ref={fileInput} type="file" accept="application/json" hidden onChange={importJSON} />
        </div>
      </header>

      <main className={`main ${selectedDate ? 'with-panel' : ''}`}>
        <Calendar
          data={data}
          departments={departments}
          initialDate={initialDate}
          selectedDate={selectedDate}
          scrollRequest={scrollRequest}
          onSelectDate={setSelectedDate}
        />

        {selectedDate && (
          <DayPanel
            data={data}
            departments={departments}
            date={selectedDate}
            onClose={() => setSelectedDate(null)}
            onNewReservation={(date, dept) => setModal({ kind: 'new', date, department: dept })}
            onEditReservation={(reservation) => setModal({ kind: 'edit', reservation })}
            onDeleteReservation={deleteReservation}
            onSetPrice={setPrice}
          />
        )}
      </main>

      <footer className="footer">
        <span>Datos guardados en este navegador · exportá un JSON para tener backup</span>
        <button
          className="link-btn"
          onClick={() => {
            if (window.confirm('¿Volver a los datos originales de la planilla? Se pierden los cambios.')) {
              resetData().then(setData)
            }
          }}
        >
          Restablecer datos iniciales
        </button>
      </footer>

      {modal?.kind === 'new' && (
        <ReservationForm
          data={data}
          department={modal.department ?? formDepartment}
          allowDepartmentChange={viewMode === 'both' && !modal.department}
          initialDate={modal.date}
          onClose={() => setModal(null)}
          onSave={saveReservation}
        />
      )}
      {modal?.kind === 'edit' && (
        <ReservationForm
          data={data}
          department={modal.reservation.department}
          reservation={modal.reservation}
          onClose={() => setModal(null)}
          onSave={saveReservation}
        />
      )}
      {modal?.kind === 'rates' && (
        <RatesPanel
          data={data}
          onClose={() => setModal(null)}
          onSaveRate={saveRate}
          onDeleteRate={(id) => setData((actual) => actual && {
            ...actual,
            exchangeRates: actual.exchangeRates.filter((r) => r.id !== id),
          })}
        />
      )}
      {modal?.kind === 'commissions' && (
        <CommissionsPanel
          data={data}
          onClose={() => setModal(null)}
          onSave={saveCommissions}
        />
      )}
      {modal?.kind === 'rules' && (
        <RulesPanel
          data={data}
          onClose={() => setModal(null)}
          onSaveRule={saveRule}
          onDeleteRule={(id) => setData((actual) => actual && {
            ...actual,
            priceRules: actual.priceRules.filter((r) => r.id !== id),
          })}
          onDeleteOverride={(id) => setData((actual) => actual && {
            ...actual,
            priceOverrides: actual.priceOverrides.filter((o) => o.id !== id),
          })}
        />
      )}
    </div>
  )
}
