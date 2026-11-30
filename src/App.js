import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar } from './components/Calendar';
import { CommissionsPanel } from './components/CommissionsPanel';
import { DayPanel } from './components/DayPanel';
import { LoginScreen } from './components/LoginScreen';
import { RatesPanel } from './components/RatesPanel';
import { ReservationForm } from './components/ReservationForm';
import { RulesPanel } from './components/RulesPanel';
import { resetData, saveData } from './lib/db';
import { repo } from './lib/repo';
import { getSession, isRemote, onAuthChange, signOut } from './lib/supabase';
import { money, todayISO } from './lib/dates';
import { VIEW_MODES } from './types';
function uid() {
    return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `id-${Date.now()}`;
}
function firstDateWithData(data, departments) {
    const fechas = [
        ...data.reservations.filter((r) => departments.includes(r.department)).map((r) => r.checkIn),
        ...data.priceRules.filter((r) => departments.includes(r.department)).map((r) => r.from),
    ].sort();
    return fechas[0] ?? null;
}
function errorMessage(error) {
    return error instanceof Error ? error.message : 'error desconocido';
}
export default function App() {
    const [data, setData] = useState(null);
    const [auth, setAuth] = useState(isRemote ? { status: 'loading' } : { status: 'signedIn', email: null });
    const [loadError, setLoadError] = useState(null);
    const [viewMode, setViewMode] = useState('sur');
    const departments = viewMode === 'both' ? ['sur', 'norte'] : [viewMode];
    const formDepartment = viewMode === 'both' ? 'sur' : viewMode;
    const [selectedDate, setSelectedDate] = useState(null);
    const [scrollRequest, setScrollRequest] = useState(null);
    const scrollNonce = useRef(0);
    const [modal, setModal] = useState(null);
    const [actionsOpen, setActionsOpen] = useState(false);
    const actionsRef = useRef(null);
    // Menú de acciones: se cierra al hacer clic afuera o con Escape.
    useEffect(() => {
        if (!actionsOpen)
            return;
        function onPointerDown(event) {
            if (!actionsRef.current?.contains(event.target))
                setActionsOpen(false);
        }
        function onKeyDown(event) {
            if (event.key === 'Escape')
                setActionsOpen(false);
        }
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [actionsOpen]);
    // En el celular el detalle de la noche se abre como modal: frena el fondo y cierra con Escape.
    useEffect(() => {
        if (!selectedDate)
            return;
        const media = window.matchMedia('(max-width: 1000px)');
        if (!media.matches)
            return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        function onKeyDown(event) {
            if (event.key === 'Escape')
                setSelectedDate(null);
        }
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [selectedDate]);
    // Realtime + escrituras: evita recargar mientras hay un guardado en vuelo.
    const busy = useRef(0);
    const timer = useRef(null);
    const loadNow = useCallback(async () => {
        try {
            const loaded = await repo.load();
            setData(loaded);
            setLoadError(null);
        }
        catch (error) {
            console.error('No se pudo cargar la base:', error);
            setLoadError(errorMessage(error));
        }
    }, []);
    const refresh = useCallback((delay = 400) => {
        if (timer.current !== null)
            window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            timer.current = null;
            if (busy.current > 0) {
                refresh(300);
                return;
            }
            void loadNow();
        }, delay);
    }, [loadNow]);
    const persist = useCallback(async (operation) => {
        if (!repo.isRemote)
            return;
        busy.current += 1;
        try {
            await operation();
        }
        catch (error) {
            console.error('No se pudo guardar:', error);
            window.alert(`No se pudo guardar: ${errorMessage(error)}`);
        }
        finally {
            busy.current -= 1;
            refresh(600);
        }
    }, [refresh]);
    // Sesión
    useEffect(() => {
        if (!isRemote)
            return;
        let alive = true;
        getSession()
            .then((session) => {
            if (!alive)
                return;
            setAuth(session ? { status: 'signedIn', email: session.user.email ?? null } : { status: 'signedOut' });
        })
            .catch((error) => {
            console.error('No se pudo leer la sesión:', error);
            if (alive)
                setAuth({ status: 'signedOut' });
        });
        const unsubscribe = onAuthChange((session) => {
            setAuth(session ? { status: 'signedIn', email: session.user.email ?? null } : { status: 'signedOut' });
        });
        return () => {
            alive = false;
            unsubscribe();
        };
    }, []);
    // Datos: carga inicial + Realtime
    useEffect(() => {
        if (auth.status === 'signedOut') {
            setData(null);
            setLoadError(null);
            return;
        }
        if (auth.status !== 'signedIn')
            return;
        let alive = true;
        if (repo.isRemote) {
            repo.loadCached().then((cached) => {
                if (alive && cached)
                    setData((actual) => actual ?? cached);
            });
        }
        void loadNow();
        const unsubscribe = repo.subscribe(() => refresh(300));
        return () => {
            alive = false;
            unsubscribe();
            if (timer.current !== null) {
                window.clearTimeout(timer.current);
                timer.current = null;
            }
        };
    }, [auth.status, loadNow, refresh]);
    // En modo local, persistimos todo el estado como antes.
    useEffect(() => {
        if (!data || repo.isRemote)
            return;
        saveData(data).catch((error) => console.error('No se pudo guardar:', error));
    }, [data]);
    if (auth.status === 'loading')
        return _jsx("div", { className: "loading", children: "Cargando\u2026" });
    if (auth.status === 'signedOut')
        return _jsx(LoginScreen, {});
    if (loadError && !data) {
        return (_jsx("div", { className: "loading", children: _jsxs("div", { className: "login-card", children: [_jsx("span", { className: "panel-eyebrow", children: "Conexi\u00F3n" }), _jsx("h1", { children: "No se pudo cargar la base" }), _jsx("p", { className: "hint", children: loadError }), _jsx("button", { className: "btn primary", onClick: () => { setLoadError(null); void loadNow(); }, children: "Reintentar" })] }) }));
    }
    if (!data)
        return _jsx("div", { className: "loading", children: "Cargando reservas\u2026" });
    const initialDate = firstDateWithData(data, ['sur', 'norte']) ?? todayISO();
    const isEmpty = data.reservations.length === 0 &&
        data.priceRules.length === 0 &&
        data.priceOverrides.length === 0 &&
        data.exchangeRates.length === 0;
    function focusDate(iso) {
        scrollNonce.current += 1;
        setScrollRequest({ iso, nonce: scrollNonce.current });
    }
    function saveReservation(reservation) {
        setData((actual) => {
            if (!actual)
                return actual;
            return {
                ...actual,
                reservations: [
                    ...actual.reservations.filter((r) => r.id !== reservation.id),
                    reservation,
                ],
            };
        });
        void persist(() => repo.saveReservation(reservation));
        setModal(null);
        setSelectedDate(reservation.checkIn);
        focusDate(reservation.checkIn);
    }
    function deleteReservation(id) {
        setData((actual) => actual && {
            ...actual,
            reservations: actual.reservations.filter((r) => r.id !== id),
        });
        void persist(() => repo.deleteReservation(id));
    }
    function setPrice(department, date, price) {
        const override = price === null ? null : { id: uid(), department, date, price };
        setData((actual) => {
            if (!actual)
                return actual;
            const overrides = actual.priceOverrides.filter((o) => !(o.department === department && o.date === date));
            if (override)
                overrides.push(override);
            return { ...actual, priceOverrides: overrides };
        });
        void persist(() => repo.setOverride(department, date, override));
    }
    function saveRule(rule) {
        setData((actual) => actual && {
            ...actual,
            priceRules: [...actual.priceRules.filter((r) => r.id !== rule.id), rule],
        });
        void persist(() => repo.savePriceRule(rule));
    }
    function deleteRule(id) {
        setData((actual) => actual && {
            ...actual,
            priceRules: actual.priceRules.filter((r) => r.id !== id),
        });
        void persist(() => repo.deletePriceRule(id));
    }
    function deleteOverride(id) {
        setData((actual) => actual && {
            ...actual,
            priceOverrides: actual.priceOverrides.filter((o) => o.id !== id),
        });
        void persist(() => repo.deleteOverride(id));
    }
    function saveRate(rate) {
        setData((actual) => actual && {
            ...actual,
            exchangeRates: [...actual.exchangeRates.filter((r) => r.id !== rate.id), rate],
        });
        void persist(() => repo.saveExchangeRate(rate));
    }
    function deleteRate(id) {
        setData((actual) => actual && {
            ...actual,
            exchangeRates: actual.exchangeRates.filter((r) => r.id !== id),
        });
        void persist(() => repo.deleteExchangeRate(id));
    }
    function saveCommissions(commissions) {
        setData((actual) => actual && { ...actual, commissions });
        void persist(() => repo.saveCommissions(commissions));
    }
    function exportJSON() {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `alquileres-${todayISO()}.json`;
        link.click();
        URL.revokeObjectURL(url);
    }
    async function loadInitialData() {
        if (!window.confirm('¿Cargar los datos originales de la planilla en la base?'))
            return;
        try {
            const initial = repo.initialData();
            await repo.replaceAll(initial);
            setData(initial);
        }
        catch (error) {
            window.alert(`No se pudo cargar: ${errorMessage(error)}`);
        }
    }
    async function closeSession() {
        try {
            await signOut();
        }
        catch (error) {
            window.alert(`No se pudo cerrar sesión: ${errorMessage(error)}`);
        }
    }
    const latestRate = [...data.exchangeRates]
        .sort((a, b) => b.date.localeCompare(a.date))[0]?.rate ?? null;
    return (_jsxs("div", { className: "app-shell", children: [_jsxs("header", { className: "topbar", children: [_jsxs("div", { className: "brand", children: [_jsx("img", { className: "brand-logo", src: `${import.meta.env.BASE_URL}logo.png`, alt: "" }), _jsxs("div", { children: [_jsx("strong", { children: "Deptos" }), _jsx("small", { children: "Reservas y tarifas" })] })] }), _jsx("div", { className: "dept-switch", role: "group", "aria-label": "Departamento", children: VIEW_MODES.map((mode) => (_jsx("button", { className: viewMode === mode.value ? 'active' : '', onClick: () => {
                                setViewMode(mode.value);
                                setSelectedDate(null);
                                const selectedDepartments = mode.value === 'both' ? ['sur', 'norte'] : [mode.value];
                                const first = firstDateWithData(data, selectedDepartments);
                                if (first)
                                    focusDate(first);
                            }, children: mode.label }, mode.value))) }), _jsxs("div", { className: "top-actions", children: [_jsx("button", { className: "btn ghost", onClick: () => {
                                    const iso = todayISO();
                                    setSelectedDate(iso);
                                    focusDate(iso);
                                }, title: "Ir a hoy y seleccionarlo", children: "Hoy" }), _jsx("button", { className: "btn primary", onClick: () => setModal({ kind: 'new', date: selectedDate ?? undefined }), children: "+ Nueva reserva" }), _jsxs("div", { className: "actions-menu", ref: actionsRef, children: [_jsxs("button", { className: "btn ghost actions-trigger", "aria-haspopup": "menu", "aria-expanded": actionsOpen, onClick: () => setActionsOpen((open) => !open), children: ["Acciones ", _jsx("span", { className: "actions-caret", "aria-hidden": "true", children: "\u25BE" })] }), actionsOpen && (_jsxs("div", { className: "actions-dropdown", role: "menu", children: [_jsx("button", { role: "menuitem", onClick: () => { setActionsOpen(false); setModal({ kind: 'rules' }); }, children: "Tarifas" }), _jsx("button", { role: "menuitem", onClick: () => { setActionsOpen(false); setModal({ kind: 'commissions' }); }, children: "Comisiones" }), _jsxs("button", { role: "menuitem", onClick: () => { setActionsOpen(false); setModal({ kind: 'rates' }); }, children: ["Cotizaci\u00F3n USD", _jsx("span", { className: latestRate === null ? 'menu-hint missing' : 'menu-hint', children: latestRate === null ? '—' : money(latestRate) })] }), _jsx("button", { role: "menuitem", onClick: () => { setActionsOpen(false); exportJSON(); }, children: "Exportar" })] }))] })] })] }), !repo.isRemote && (_jsx("div", { className: "mode-banner", children: "Modo local: los datos se guardan solo en este navegador. Configur\u00E1 Supabase para usarlo desde otros equipos." })), repo.isRemote && loadError && (_jsxs("div", { className: "mode-banner", children: [_jsxs("span", { children: ["No se pudo actualizar desde la base: ", loadError] }), _jsx("button", { className: "link-btn", onClick: () => { setLoadError(null); void loadNow(); }, children: "Reintentar" })] })), repo.isRemote && isEmpty && (_jsxs("div", { className: "mode-banner", children: [_jsx("span", { children: "La base est\u00E1 vac\u00EDa." }), _jsx("button", { className: "link-btn", onClick: () => void loadInitialData(), children: "Cargar datos iniciales de la planilla" })] })), _jsxs("main", { className: `main ${selectedDate ? 'with-panel' : ''}`, children: [_jsx(Calendar, { data: data, departments: departments, initialDate: initialDate, selectedDate: selectedDate, scrollRequest: scrollRequest, onSelectDate: setSelectedDate }), selectedDate && (_jsx("div", { className: "panel-layer", onClick: (event) => {
                            if (event.target === event.currentTarget)
                                setSelectedDate(null);
                        }, children: _jsx(DayPanel, { data: data, departments: departments, date: selectedDate, onClose: () => setSelectedDate(null), onNewReservation: (date, dept) => setModal({ kind: 'new', date, department: dept }), onEditReservation: (reservation) => setModal({ kind: 'edit', reservation }), onDeleteReservation: deleteReservation, onSetPrice: setPrice }) }))] }), _jsxs("footer", { className: "footer", children: [_jsx("span", { children: repo.isRemote
                            ? `Datos en Supabase${auth.status === 'signedIn' && auth.email ? ` · ${auth.email}` : ''}`
                            : 'Datos guardados en este navegador · exportá un JSON para tener backup' }), _jsx("div", { className: "footer-actions", children: repo.isRemote ? (_jsx("button", { className: "link-btn", onClick: () => void closeSession(), children: "Cerrar sesi\u00F3n" })) : (_jsx("button", { className: "link-btn", onClick: () => {
                                if (window.confirm('¿Volver a los datos originales de la planilla? Se pierden los cambios.')) {
                                    resetData().then(setData);
                                }
                            }, children: "Restablecer datos iniciales" })) })] }), modal?.kind === 'new' && (_jsx(ReservationForm, { data: data, department: modal.department ?? formDepartment, allowDepartmentChange: viewMode === 'both' && !modal.department, initialDate: modal.date, onClose: () => setModal(null), onSave: saveReservation })), modal?.kind === 'edit' && (_jsx(ReservationForm, { data: data, department: modal.reservation.department, reservation: modal.reservation, onClose: () => setModal(null), onSave: saveReservation })), modal?.kind === 'rates' && (_jsx(RatesPanel, { data: data, onClose: () => setModal(null), onSaveRate: saveRate, onDeleteRate: deleteRate })), modal?.kind === 'commissions' && (_jsx(CommissionsPanel, { data: data, onClose: () => setModal(null), onSave: saveCommissions })), modal?.kind === 'rules' && (_jsx(RulesPanel, { data: data, onClose: () => setModal(null), onSaveRule: saveRule, onDeleteRule: deleteRule, onDeleteOverride: deleteOverride }))] }));
}
