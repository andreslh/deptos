import { useCallback, useEffect, useRef, useState } from 'react'
import { Calendar, type ScrollRequest } from './components/Calendar'
import { CommissionsPanel } from './components/CommissionsPanel'
import { DayPanel } from './components/DayPanel'
import { LoginScreen } from './components/LoginScreen'
import { RatesPanel } from './components/RatesPanel'
import { ReservationForm } from './components/ReservationForm'
import { RulesPanel } from './components/RulesPanel'
import { resetData, saveData } from './lib/db'
import { repo } from './lib/repo'
import { getSession, isRemote, onAuthChange, signOut } from './lib/supabase'
import { money, todayISO } from './lib/dates'
import type {
  AppData,
  Commissions,
  Department,
  ExchangeRate,
  PriceOverride,
  PriceRule,
  Reservation,
  ViewMode,
} from './types'
import { VIEW_MODES } from './types'

type ModalState =
  | { kind: 'new'; date?: string; department?: Department }
  | { kind: 'edit'; reservation: Reservation }
  | { kind: 'rules' }
  | { kind: 'rates' }
  | { kind: 'commissions' }
  | null

type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; email: string | null }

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'error desconocido'
}

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [auth, setAuth] = useState<AuthState>(
    isRemote ? { status: 'loading' } : { status: 'signedIn', email: null },
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('sur')
  const departments: Department[] = viewMode === 'both' ? ['sur', 'norte'] : [viewMode]
  const formDepartment: Department = viewMode === 'both' ? 'sur' : viewMode
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(null)
  const scrollNonce = useRef(0)
  const [modal, setModal] = useState<ModalState>(null)
  const [actionsOpen, setActionsOpen] = useState(false)
  const actionsRef = useRef<HTMLDivElement>(null)

  // Menú de acciones: se cierra al hacer clic afuera o con Escape.
  useEffect(() => {
    if (!actionsOpen) return
    function onPointerDown(event: PointerEvent) {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setActionsOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [actionsOpen])

  // En el celular el detalle de la noche se abre como modal: frena el fondo y cierra con Escape.
  useEffect(() => {
    if (!selectedDate) return
    const media = window.matchMedia('(max-width: 1000px)')
    if (!media.matches) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setSelectedDate(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [selectedDate])

  // Realtime + escrituras: evita recargar mientras hay un guardado en vuelo.
  const busy = useRef(0)
  const timer = useRef<number | null>(null)

  const loadNow = useCallback(async () => {
    try {
      const loaded = await repo.load()
      setData(loaded)
      setLoadError(null)
    } catch (error) {
      console.error('No se pudo cargar la base:', error)
      setLoadError(errorMessage(error))
    }
  }, [])

  const refresh = useCallback(
    (delay = 400) => {
      if (timer.current !== null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        timer.current = null
        if (busy.current > 0) {
          refresh(300)
          return
        }
        void loadNow()
      }, delay)
    },
    [loadNow],
  )

  const persist = useCallback(
    async (operation: () => Promise<void>) => {
      if (!repo.isRemote) return
      busy.current += 1
      try {
        await operation()
      } catch (error) {
        console.error('No se pudo guardar:', error)
        window.alert(`No se pudo guardar: ${errorMessage(error)}`)
      } finally {
        busy.current -= 1
        refresh(600)
      }
    },
    [refresh],
  )

  // Sesión
  useEffect(() => {
    if (!isRemote) return
    let alive = true
    getSession()
      .then((session) => {
        if (!alive) return
        setAuth(session ? { status: 'signedIn', email: session.user.email ?? null } : { status: 'signedOut' })
      })
      .catch((error) => {
        console.error('No se pudo leer la sesión:', error)
        if (alive) setAuth({ status: 'signedOut' })
      })
    const unsubscribe = onAuthChange((session) => {
      setAuth(session ? { status: 'signedIn', email: session.user.email ?? null } : { status: 'signedOut' })
    })
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  // Datos: carga inicial + Realtime
  useEffect(() => {
    if (auth.status === 'signedOut') {
      setData(null)
      setLoadError(null)
      return
    }
    if (auth.status !== 'signedIn') return

    let alive = true
    if (repo.isRemote) {
      repo.loadCached().then((cached) => {
        if (alive && cached) setData((actual) => actual ?? cached)
      })
    }
    void loadNow()
    const unsubscribe = repo.subscribe(() => refresh(300))
    return () => {
      alive = false
      unsubscribe()
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    }
  }, [auth.status, loadNow, refresh])

  // En modo local, persistimos todo el estado como antes.
  useEffect(() => {
    if (!data || repo.isRemote) return
    saveData(data).catch((error) => console.error('No se pudo guardar:', error))
  }, [data])

  if (auth.status === 'loading') return <div className="loading">Cargando…</div>
  if (auth.status === 'signedOut') return <LoginScreen />

  if (loadError && !data) {
    return (
      <div className="loading">
        <div className="login-card">
          <span className="panel-eyebrow">Conexión</span>
          <h1>No se pudo cargar la base</h1>
          <p className="hint">{loadError}</p>
          <button className="btn primary" onClick={() => { setLoadError(null); void loadNow() }}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  if (!data) return <div className="loading">Cargando reservas…</div>

  const initialDate = firstDateWithData(data, ['sur', 'norte']) ?? todayISO()
  const isEmpty =
    data.reservations.length === 0 &&
    data.priceRules.length === 0 &&
    data.priceOverrides.length === 0 &&
    data.exchangeRates.length === 0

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
    void persist(() => repo.saveReservation(reservation))
    setModal(null)
    // Si la reserva cambió de depto, seguimos su nueva ubicación.
    if (viewMode !== 'both' && viewMode !== reservation.department) {
      setViewMode(reservation.department)
    }
    setSelectedDate(reservation.checkIn)
    focusDate(reservation.checkIn)
  }

  function deleteReservation(id: string) {
    setData((actual) => actual && {
      ...actual,
      reservations: actual.reservations.filter((r) => r.id !== id),
    })
    void persist(() => repo.deleteReservation(id))
  }

  function setPrice(department: Department, date: string, price: number | null) {
    const override: PriceOverride | null =
      price === null ? null : { id: uid(), department, date, price }
    setData((actual) => {
      if (!actual) return actual
      const overrides = actual.priceOverrides.filter(
        (o) => !(o.department === department && o.date === date),
      )
      if (override) overrides.push(override)
      return { ...actual, priceOverrides: overrides }
    })
    void persist(() => repo.setOverride(department, date, override))
  }

  function saveRule(rule: PriceRule) {
    setData((actual) => actual && {
      ...actual,
      priceRules: [...actual.priceRules.filter((r) => r.id !== rule.id), rule],
    })
    void persist(() => repo.savePriceRule(rule))
  }

  function deleteRule(id: string) {
    setData((actual) => actual && {
      ...actual,
      priceRules: actual.priceRules.filter((r) => r.id !== id),
    })
    void persist(() => repo.deletePriceRule(id))
  }

  function deleteOverride(id: string) {
    setData((actual) => actual && {
      ...actual,
      priceOverrides: actual.priceOverrides.filter((o) => o.id !== id),
    })
    void persist(() => repo.deleteOverride(id))
  }

  function saveRate(rate: ExchangeRate) {
    setData((actual) => actual && {
      ...actual,
      exchangeRates: [...actual.exchangeRates.filter((r) => r.id !== rate.id), rate],
    })
    void persist(() => repo.saveExchangeRate(rate))
  }

  function deleteRate(id: string) {
    setData((actual) => actual && {
      ...actual,
      exchangeRates: actual.exchangeRates.filter((r) => r.id !== id),
    })
    void persist(() => repo.deleteExchangeRate(id))
  }

  function saveCommissions(commissions: Commissions) {
    setData((actual) => actual && { ...actual, commissions })
    void persist(() => repo.saveCommissions(commissions))
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `alquileres-${todayISO()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function loadInitialData() {
    if (!window.confirm('¿Cargar los datos originales de la planilla en la base?')) return
    try {
      const initial = repo.initialData()
      await repo.replaceAll(initial)
      setData(initial)
    } catch (error) {
      window.alert(`No se pudo cargar: ${errorMessage(error)}`)
    }
  }

  async function closeSession() {
    try {
      await signOut()
    } catch (error) {
      window.alert(`No se pudo cerrar sesión: ${errorMessage(error)}`)
    }
  }

  const latestRate = [...data.exchangeRates]
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.rate ?? null

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img className="brand-logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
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
          <div className="actions-menu" ref={actionsRef}>
            <button
              className="btn ghost actions-trigger"
              aria-haspopup="menu"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((open) => !open)}
            >
              Acciones <span className="actions-caret" aria-hidden="true">▾</span>
            </button>
            {actionsOpen && (
              <div className="actions-dropdown" role="menu">
                <button
                  role="menuitem"
                  onClick={() => { setActionsOpen(false); setModal({ kind: 'rules' }) }}
                >
                  Tarifas
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setActionsOpen(false); setModal({ kind: 'commissions' }) }}
                >
                  Comisiones
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setActionsOpen(false); setModal({ kind: 'rates' }) }}
                >
                  Cotización USD
                  <span className={latestRate === null ? 'menu-hint missing' : 'menu-hint'}>
                    {latestRate === null ? '—' : money(latestRate)}
                  </span>
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setActionsOpen(false); exportJSON() }}
                >
                  Exportar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {!repo.isRemote && (
        <div className="mode-banner">
          Modo local: los datos se guardan solo en este navegador. Configurá Supabase para usarlo desde otros equipos.
        </div>
      )}

      {repo.isRemote && loadError && (
        <div className="mode-banner">
          <span>No se pudo actualizar desde la base: {loadError}</span>
          <button className="link-btn" onClick={() => { setLoadError(null); void loadNow() }}>
            Reintentar
          </button>
        </div>
      )}

      {repo.isRemote && isEmpty && (
        <div className="mode-banner">
          <span>La base está vacía.</span>
          <button className="link-btn" onClick={() => void loadInitialData()}>
            Cargar datos iniciales de la planilla
          </button>
        </div>
      )}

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
          <div
            className="panel-layer"
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelectedDate(null)
            }}
          >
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
          </div>
        )}
      </main>

      <footer className="footer">
        <span>
          {repo.isRemote
            ? `Datos en Supabase${auth.status === 'signedIn' && auth.email ? ` · ${auth.email}` : ''}`
            : 'Datos guardados en este navegador · exportá un JSON para tener backup'}
        </span>
        <div className="footer-actions">
          {repo.isRemote ? (
            <button className="link-btn" onClick={() => void closeSession()}>Cerrar sesión</button>
          ) : (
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
          )}
        </div>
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
          allowDepartmentChange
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
          onDeleteRate={deleteRate}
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
          onDeleteRule={deleteRule}
          onDeleteOverride={deleteOverride}
        />
      )}
    </div>
  )
}
