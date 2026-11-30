import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CHANNELS } from '../types';
import { money, monthGrid, monthLabel, todayISO, usdMoney, WEEKDAYS } from '../lib/dates';
import { checkoutsOn, commissionsDiffer, isLastNight, platformPriceUSD, priceFor, reservationTotal, reservationsOn, } from '../lib/pricing';
const MONTHS_PER_LOAD = 4;
function monthIndex(year, month) {
    return year * 12 + month;
}
function monthFromIndex(index) {
    return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}
/** El scroll no muestra nada anterior a noviembre 2026. */
const EARLIEST_MONTH = monthIndex(2026, 10);
function clampMonth(index) {
    return Math.max(EARLIEST_MONTH, index);
}
function monthStartISO(index) {
    const { year, month } = monthFromIndex(index);
    const monthNumber = String(month + 1).padStart(2, '0');
    return `${year}-${monthNumber}-01`;
}
function indexOfISO(iso) {
    const [year, month] = iso.split('-').map(Number);
    return monthIndex(year, month - 1);
}
function deptLabel(department) {
    return department === 'sur' ? 'Sur' : 'Norte';
}
/** En el celular escondemos los centavos para que entre el precio; la moneda queda visible. */
function UsdValue({ value, tag }) {
    const text = usdMoney(value);
    const digits = text.match(/\d/);
    const currency = digits ? text.slice(0, digits.index) : '';
    const rest = digits ? text.slice(digits.index) : text;
    const comma = rest.indexOf(',');
    const amount = comma === -1 ? rest : rest.slice(0, comma);
    const cents = comma === -1 ? '' : rest.slice(comma);
    return (_jsxs(_Fragment, { children: [tag && _jsxs("span", { className: "usd-tag", children: [tag, " "] }), currency && _jsx("span", { className: "usd-currency", children: currency }), amount, cents && _jsx("span", { className: "usd-cents", children: cents })] }));
}
const CHANNEL_INITIAL = {
    whatsapp: 'W',
    airbnb: 'A',
    booking: 'B',
};
/** Una reserva activa es "larga" cuando ocupa más de una noche. */
function isMultiNight(reservation) {
    return !isLastNight(reservation, reservation.checkIn);
}
/** Agrupa las noches de una semana por reserva (para dibujar la barra continua). */
function weekSegments(data, department, week) {
    const active = week.map((cell) => reservationsOn(data, department, cell.iso)[0] ?? null);
    const segments = [];
    let col = 0;
    while (col < week.length) {
        const reservation = active[col];
        if (!reservation) {
            col += 1;
            continue;
        }
        let end = col;
        while (end + 1 < week.length && active[end + 1]?.id === reservation.id)
            end += 1;
        segments.push({
            reservation,
            startCol: col,
            endCol: end,
            startsHere: reservation.checkIn === week[col].iso,
            endsHere: isLastNight(reservation, week[end].iso),
            single: !isMultiNight(reservation),
            total: reservationTotal(data, reservation),
        });
        col = end + 1;
    }
    return segments;
}
/** Barra continua de una reserva; cruza las celdas y no intercepta clics. */
function ReservationBar({ segment, both }) {
    const { reservation, startCol, endCol, startsHere, endsHere, single, total } = segment;
    const classes = [
        'res-bar',
        single ? 'one-night' : '',
        reservation.channel,
        both ? `lane-${reservation.department}` : '',
        startsHere ? 'starts' : '',
        endsHere ? 'ends' : '',
    ].filter(Boolean).join(' ');
    const left = (startCol / 7) * 100;
    const width = ((endCol - startCol + 1) / 7) * 100;
    return (_jsxs("span", { className: classes, style: { left: `${left}%`, width: `${width}%` }, "aria-hidden": "true", children: [_jsx("span", { className: "res-bar-name", children: reservation.guestName }), _jsx("span", { className: "res-bar-total", children: total > 0 ? money(total) : 'sin tarifa' })] }));
}
/** Media celda cuando mostramos Sur y Norte a la vez. */
function DayHalf({ data, department, iso, }) {
    const reservas = reservationsOn(data, department, iso);
    const reserva = reservas[0];
    const price = priceFor(data, department, iso);
    const salidas = checkoutsOn(data, department, iso);
    const multi = reserva ? isMultiNight(reserva) : false;
    const withUSD = price !== null && reserva?.channel !== 'whatsapp';
    const different = commissionsDiffer(data);
    const usdAirbnb = withUSD ? platformPriceUSD(data, department, iso, 'airbnb') : null;
    const usdBooking = withUSD && different ? platformPriceUSD(data, department, iso, 'booking') : null;
    const classes = [
        'dept-half',
        reserva ? `reserved ${reserva.channel}` : '',
        salidas.length && !reserva ? 'checkout-only' : '',
        salidas.length ? 'has-checkout' : '',
        reservas.length > 1 ? 'has-multi' : '',
    ].filter(Boolean).join(' ');
    return (_jsxs("span", { className: classes, children: [_jsxs("span", { className: "half-head", children: [_jsx("span", { className: `half-label ${department}`, children: deptLabel(department) }), reserva && !multi && _jsx("span", { className: "half-guest", children: reserva.guestName })] }), reserva ? (_jsxs(_Fragment, { children: [_jsx("span", { className: multi ? 'bar-slot' : 'bar-slot single-slot', "aria-hidden": "true" }), !multi && (_jsxs("span", { className: "single-night", children: [_jsx("span", { className: `channel-badge ${reserva.channel}`, children: CHANNEL_INITIAL[reserva.channel] }), _jsx("span", { className: price === null ? 'day-price empty' : 'day-price', children: price === null ? '—' : money(price) })] }))] })) : (_jsx("span", { className: price === null ? 'day-price empty' : 'day-price', children: price === null ? '—' : money(price) })), withUSD && different && usdAirbnb !== null && usdBooking !== null ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "half-usd", children: _jsx(UsdValue, { value: usdAirbnb, tag: "AB" }) }), _jsx("span", { className: "half-usd", children: _jsx(UsdValue, { value: usdBooking, tag: "BK" }) })] })) : withUSD ? (_jsx("span", { className: usdAirbnb === null ? 'half-usd missing' : 'half-usd', children: usdAirbnb === null ? 'sin cotiz.' : _jsx(UsdValue, { value: usdAirbnb }) })) : null, salidas.length > 0 && _jsx("span", { className: "half-checkout", children: "salida" }), reservas.length > 1 && _jsxs("span", { className: "half-count", children: ["+", reservas.length - 1] })] }));
}
function MonthGrid({ data, departments, year, month, selectedDate, onSelectDate, }) {
    const today = todayISO();
    const both = departments.length > 1;
    const different = commissionsDiffer(data);
    const cells = useMemo(() => monthGrid(year, month), [year, month]);
    const weeks = useMemo(() => {
        const list = [];
        for (let i = 0; i < cells.length; i += 7)
            list.push(cells.slice(i, i + 7));
        return list;
    }, [cells]);
    return (_jsx("div", { className: both ? 'grid both' : 'grid', children: weeks.map((week, weekIndex) => {
            const segments = departments.flatMap((department) => weekSegments(data, department, week).map((segment) => segment));
            return (_jsxs("div", { className: "week", children: [week.map((cell) => {
                        const reservas = both ? [] : reservationsOn(data, departments[0], cell.iso);
                        const reserva = reservas[0];
                        const salidas = both ? [] : checkoutsOn(data, departments[0], cell.iso);
                        const price = both ? null : priceFor(data, departments[0], cell.iso);
                        const multi = reserva ? isMultiNight(reserva) : false;
                        const withUSD = !both && price !== null && reserva?.channel !== 'whatsapp';
                        const usdAirbnb = withUSD ? platformPriceUSD(data, departments[0], cell.iso, 'airbnb') : null;
                        const usdBooking = withUSD && different
                            ? platformPriceUSD(data, departments[0], cell.iso, 'booking')
                            : null;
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
                        ].filter(Boolean).join(' ');
                        return (_jsx("button", { className: classes, "data-date": cell.iso, onClick: () => onSelectDate(cell.iso), children: both ? (_jsxs(_Fragment, { children: [_jsxs("span", { className: "day-top day-top-split", children: [_jsx("span", { className: "day-number", children: cell.day }), cell.iso === today && _jsx("span", { className: "today-dot" })] }), _jsx("span", { className: "day-split", children: departments.map((department) => (_jsx(DayHalf, { data: data, department: department, iso: cell.iso }, department))) })] })) : (_jsxs("span", { className: "day-inner", children: [_jsxs("span", { className: "day-top", children: [_jsx("span", { className: "day-number", children: cell.day }), cell.iso === today && _jsx("span", { className: "today-dot" })] }), reserva ? (_jsxs(_Fragment, { children: [_jsx("span", { className: multi ? 'bar-slot' : 'bar-slot single-slot', "aria-hidden": "true" }), !multi && (_jsxs("span", { className: "single-night", children: [_jsx("span", { className: `channel-badge ${reserva.channel}`, children: CHANNEL_INITIAL[reserva.channel] }), _jsx("span", { className: "single-night-name", children: reserva.guestName }), _jsx("span", { className: price === null ? 'single-price empty' : 'single-price', children: price === null ? '—' : money(price) })] }))] })) : (_jsx("span", { className: price === null ? 'day-price empty' : 'day-price', children: price === null ? 'sin tarifa' : money(price) })), withUSD && different && usdAirbnb !== null && usdBooking !== null ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "day-usd", children: _jsx(UsdValue, { value: usdAirbnb, tag: "AB" }) }), _jsx("span", { className: "day-usd", children: _jsx(UsdValue, { value: usdBooking, tag: "BK" }) })] })) : withUSD ? (_jsx("span", { className: usdAirbnb === null ? 'day-usd missing' : 'day-usd', children: usdAirbnb === null ? ' sin cotiz.' : _jsx(UsdValue, { value: usdAirbnb }) })) : null, salidas.length > 0 && (_jsxs("span", { className: "day-checkout", children: ["salida", salidas.length > 1 ? ` ×${salidas.length}` : ''] })), reservas.length > 1 && _jsxs("span", { className: "day-count", children: ["+", reservas.length - 1] })] })) }, cell.iso));
                    }), segments.map((segment) => (_jsx(ReservationBar, { segment: segment, both: both }, `${segment.reservation.id}-${segment.startCol}`)))] }, weekIndex));
        }) }));
}
export function Calendar({ data, departments, initialDate, selectedDate, scrollRequest, onSelectDate, }) {
    const initialIndex = useMemo(() => clampMonth(indexOfISO(initialDate)), [initialDate]);
    const [range, setRange] = useState(() => ({
        start: clampMonth(initialIndex - 1),
        end: initialIndex + MONTHS_PER_LOAD - 1,
    }));
    const scrollRef = useRef(null);
    const topSentinel = useRef(null);
    const bottomSentinel = useRef(null);
    const pendingScroll = useRef(indexOfISO(initialDate) < EARLIEST_MONTH ? monthStartISO(EARLIEST_MONTH) : initialDate);
    const lastNonce = useRef(null);
    const prependAdjust = useRef(null);
    const indices = useMemo(() => Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i), [range]);
    const both = departments.length > 1;
    const different = commissionsDiffer(data);
    function scrollToISO(iso, behavior = 'smooth') {
        const container = scrollRef.current;
        const monthEl = container?.querySelector(`[data-month-index="${indexOfISO(iso)}"]`);
        if (!container || !monthEl)
            return;
        const top = monthEl.getBoundingClientRect().top
            - container.getBoundingClientRect().top
            + container.scrollTop - 6;
        container.scrollTo({ top: Math.max(0, top), behavior });
    }
    // Aplicar el scroll pendiente (inicial o pedido desde afuera) ya con el DOM armado.
    useLayoutEffect(() => {
        const container = scrollRef.current;
        const adjust = prependAdjust.current;
        if (container && adjust) {
            prependAdjust.current = null;
            container.scrollTop = adjust.top + (container.scrollHeight - adjust.height);
        }
        if (pendingScroll.current) {
            const iso = pendingScroll.current;
            pendingScroll.current = null;
            scrollToISO(iso, 'auto');
        }
    }, [range]);
    // Cargar meses nuevos al llegar a los bordes del scroll.
    useEffect(() => {
        const container = scrollRef.current;
        const top = topSentinel.current;
        const bottom = bottomSentinel.current;
        if (!container || !top || !bottom || typeof IntersectionObserver === 'undefined')
            return;
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting)
                    continue;
                if (entry.target === bottom) {
                    setRange((actual) => ({ ...actual, end: actual.end + MONTHS_PER_LOAD }));
                }
                else if (entry.target === top) {
                    setRange((actual) => {
                        if (actual.start <= EARLIEST_MONTH)
                            return actual;
                        prependAdjust.current = { height: container.scrollHeight, top: container.scrollTop };
                        return { ...actual, start: clampMonth(actual.start - MONTHS_PER_LOAD) };
                    });
                }
            }
        }, { root: container, rootMargin: '250px 0px', threshold: 0 });
        observer.observe(top);
        observer.observe(bottom);
        return () => observer.disconnect();
    }, []);
    // Pedidos externos: Hoy, guardar reserva, cambio de vista.
    useEffect(() => {
        if (!scrollRequest || scrollRequest.nonce === lastNonce.current)
            return;
        lastNonce.current = scrollRequest.nonce;
        const index = clampMonth(indexOfISO(scrollRequest.iso));
        const iso = indexOfISO(scrollRequest.iso) < EARLIEST_MONTH
            ? monthStartISO(EARLIEST_MONTH)
            : scrollRequest.iso;
        const alreadyRendered = Boolean(scrollRef.current?.querySelector(`[data-month-index="${index}"]`));
        if (alreadyRendered) {
            scrollToISO(iso);
            return;
        }
        pendingScroll.current = iso;
        setRange((actual) => ({
            start: clampMonth(Math.min(actual.start, index - 1)),
            end: Math.max(actual.end, index + 2),
        }));
    }, [scrollRequest]);
    return (_jsxs("section", { className: "calendar", children: [_jsxs("div", { className: "calendar-scroll", ref: scrollRef, children: [_jsx("div", { className: "scroll-sentinel", ref: topSentinel, "aria-hidden": "true" }), indices.map((index) => {
                        const { year, month } = monthFromIndex(index);
                        return (_jsxs("section", { className: "month-block", "data-month-index": index, children: [_jsxs("div", { className: "month-heading", children: [_jsx("h3", { children: monthLabel(year, month) }), _jsx("div", { className: "weekdays", children: WEEKDAYS.map((day) => _jsx("span", { children: day }, day)) })] }), _jsx(MonthGrid, { data: data, departments: departments, year: year, month: month, selectedDate: selectedDate, onSelectDate: onSelectDate })] }, index));
                    }), _jsx("div", { className: "scroll-sentinel", ref: bottomSentinel, "aria-hidden": "true" })] }), _jsxs("div", { className: "legend", children: [CHANNELS.map((channel) => (_jsxs("span", { className: "legend-item", children: [_jsx("i", { className: `legend-dot ${channel.value}` }), " ", channel.label] }, channel.value))), _jsxs("span", { className: "legend-item", children: [_jsx("i", { className: "legend-dot libre" }), " Libre"] }), different && (_jsx("span", { className: "legend-item", children: "AB = Airbnb \u00B7 BK = Booking" })), both && (_jsxs("span", { className: "legend-item", children: [_jsx("i", { className: "legend-dot sur" }), " Mitad superior: Sur \u00B7 inferior: Norte"] })), _jsx("span", { className: "legend-hint", children: "Clic en una fecha para ver el detalle" })] })] }));
}
