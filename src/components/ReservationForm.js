import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useState } from 'react';
import { CHANNELS, DEPARTMENTS } from '../types';
import { addDays, money, nightsBetween, todayISO, usdMoney } from '../lib/dates';
import { breakdownFor, commissionPercent, commissionsDiffer, hasConflict, priceFor } from '../lib/pricing';
function newId() {
    return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;
}
export function ReservationForm({ data, department, allowDepartmentChange = false, initialDate, reservation, onClose, onSave, }) {
    const [formDepartment, setFormDepartment] = useState(department);
    const [guestName, setGuestName] = useState(reservation?.guestName ?? '');
    const [channel, setChannel] = useState(reservation?.channel ?? 'whatsapp');
    const [contactName, setContactName] = useState(reservation?.contactName ?? '');
    const [phone, setPhone] = useState(reservation?.phone ?? '');
    const [checkIn, setCheckIn] = useState(reservation?.checkIn ?? initialDate ?? todayISO());
    const [checkOut, setCheckOut] = useState(reservation?.checkOut ?? addDays(initialDate ?? todayISO(), 1));
    const [notes, setNotes] = useState(reservation?.notes ?? '');
    const [payments, setPayments] = useState(reservation?.payments ?? []);
    const [error, setError] = useState('');
    const noches = nightsBetween(checkIn, checkOut);
    const precios = noches.map((noche) => priceFor(data, formDepartment, noche));
    const total = precios.reduce((sum, price) => sum + (price ?? 0), 0);
    const sinTarifa = precios.filter((price) => price === null).length;
    const pagado = payments.reduce((sum, payment) => sum + payment.amount, 0);
    const resta = total - pagado;
    const preview = {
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
    };
    const desglose = breakdownFor(data, preview);
    const different = commissionsDiffer(data);
    const pct = commissionPercent(data, channel);
    const fmt = (amount, currency) => currency === 'USD' ? usdMoney(amount) : money(amount);
    function changeCheckIn(value) {
        setCheckIn(value);
        if (value && value >= checkOut)
            setCheckOut(addDays(value, 1));
    }
    function updatePayment(id, patch) {
        setPayments((actual) => actual.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    }
    function handleSubmit(event) {
        event.preventDefault();
        if (!guestName.trim())
            return setError('Poné el nombre del huesped.');
        if (checkOut <= checkIn)
            return setError('El check-out tiene que ser posterior al check-in.');
        if (hasConflict(data, formDepartment, checkIn, checkOut, reservation?.id)) {
            return setError('Ya hay una reserva que se superpone con esas fechas.');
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
        });
    }
    return (_jsx("div", { className: "modal-backdrop", onMouseDown: onClose, children: _jsxs("div", { className: "modal", onMouseDown: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "modal-header", children: [_jsxs("div", { children: [_jsxs("span", { className: "panel-eyebrow", children: ["Depto ", formDepartment === 'sur' ? 'Sur' : 'Norte'] }), _jsx("h2", { children: reservation ? 'Editar reserva' : 'Nueva reserva' })] }), _jsx("button", { className: "icon-btn", onClick: onClose, "aria-label": "Cerrar", children: "\u00D7" })] }), _jsxs("form", { onSubmit: handleSubmit, children: [_jsxs("div", { className: "form-body", children: [allowDepartmentChange && (_jsx("div", { className: "field-row", children: _jsxs("label", { className: "field", children: [_jsx("span", { children: "Depto" }), _jsx("select", { value: formDepartment, onChange: (event) => setFormDepartment(event.target.value), children: DEPARTMENTS.map((dept) => (_jsx("option", { value: dept.value, children: dept.label }, dept.value))) })] }) })), _jsxs("div", { className: "field-row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Huesped" }), _jsx("input", { value: guestName, autoFocus: true, onChange: (event) => setGuestName(event.target.value), placeholder: "Nombre del huesped" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Canal" }), _jsx("select", { value: channel, onChange: (event) => setChannel(event.target.value), children: CHANNELS.map((c) => _jsx("option", { value: c.value, children: c.label }, c.value)) })] })] }), _jsxs("div", { className: "field-row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Check-in" }), _jsx("input", { type: "date", value: checkIn, onChange: (event) => changeCheckIn(event.target.value) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Check-out" }), _jsx("input", { type: "date", value: checkOut, onChange: (event) => setCheckOut(event.target.value) })] })] }), _jsxs("div", { className: "field-row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Contacto (nombre)" }), _jsx("input", { value: contactName, onChange: (event) => setContactName(event.target.value), placeholder: "Nombre del huesped en la plataforma" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Tel\u00E9fono" }), _jsx("input", { value: phone, onChange: (event) => setPhone(event.target.value), placeholder: "Ej. 2954123456" })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Notas" }), _jsx("textarea", { value: notes, onChange: (event) => setNotes(event.target.value), rows: 2 })] }), _jsxs("div", { className: "summary", children: [_jsxs("div", { children: [_jsx("span", { children: "Noches" }), _jsx("strong", { children: noches.length })] }), _jsxs("div", { children: [_jsx("span", { children: "Total" }), _jsx("strong", { children: money(total) })] }), _jsxs("div", { children: [_jsx("span", { children: "Pagado" }), _jsx("strong", { children: money(pagado) })] }), _jsxs("div", { className: resta > 0 ? 'pending' : 'paid', children: [_jsx("span", { children: "Resta" }), _jsx("strong", { children: money(resta) })] })] }), channel !== 'whatsapp' && (_jsxs("div", { className: "form-breakdown", children: [_jsxs("div", { children: [_jsx("span", { children: different ? `PRECIO EN ${channel.toUpperCase()}` : 'PRECIO EN PLATAFORMA' }), _jsx("strong", { children: desglose.platformUSDTotal === null
                                                        ? '—'
                                                        : usdMoney(desglose.platformUSDTotal) }), _jsx("small", { children: channel === 'airbnb'
                                                        ? 'USD a publicar: el huesped paga esto y Airbnb descuenta la comisión'
                                                        : `USD a publicar: el huesped paga ${money(desglose.clientTotal)} al valor del ingreso` })] }), _jsxs("div", { children: [_jsx("span", { children: different ? `COMISIÓN ${channel.toUpperCase()} ${pct}%` : `COMISIÓN ${pct}%` }), _jsx("strong", { children: fmt(desglose.commission, desglose.clientCurrency) }), _jsx("small", { children: channel === 'airbnb' ? 'USD descontados' : 'ARS descontados' })] }), _jsxs("div", { className: "net", children: [_jsx("span", { children: "NUESTRO NETO" }), _jsx("strong", { children: money(desglose.netARS) }), _jsx("small", { children: desglose.netUSD === null ? 'sin cotización' : `${usdMoney(desglose.netUSD)} netos` })] })] })), channel === 'booking' && desglose.missingCheckInRate && (_jsx("p", { className: "warning-text", children: "Falta la cotizaci\u00F3n del d\u00EDa de ingreso: no se puede calcular el precio en USD. Cargala en Cotizaciones." })), channel === 'airbnb' && desglose.missingRates > 0 && (_jsxs("p", { className: "warning-text", children: ["Falta cotizaci\u00F3n para ", desglose.missingRates, ' ', desglose.missingRates === 1 ? 'noche' : 'noches', ". Cargala en Cotizaciones."] })), sinTarifa > 0 && (_jsxs("p", { className: "warning-text", children: [sinTarifa, " ", sinTarifa === 1 ? 'noche no tiene tarifa' : 'noches no tienen tarifa', ". Cargala en Tarifas antes de cobrar."] })), _jsxs("div", { className: "section-title compact", children: [_jsx("h3", { children: "Pagos" }), _jsx("button", { type: "button", className: "btn ghost small", onClick: () => setPayments((actual) => [...actual, {
                                                    id: newId(),
                                                    amount: Math.max(0, resta),
                                                    date: checkIn,
                                                    note: '',
                                                }]), children: "+ Agregar pago" })] }), payments.length === 0 && _jsx("p", { className: "hint", children: "Sin pagos registrados todav\u00EDa." }), payments.map((payment, index) => (_jsxs("div", { className: "payment-row", children: [_jsx("input", { className: "amount", type: "number", min: "0", step: "1000", value: payment.amount, onChange: (event) => updatePayment(payment.id, { amount: Number(event.target.value) }), "aria-label": `Monto del pago ${index + 1}` }), _jsx("input", { type: "date", value: payment.date, onChange: (event) => updatePayment(payment.id, { date: event.target.value }), "aria-label": `Fecha del pago ${index + 1}` }), _jsx("input", { className: "note", value: payment.note ?? '', onChange: (event) => updatePayment(payment.id, { note: event.target.value }), placeholder: "Nota (se\u00F1a, transferencia\u2026)" }), _jsx("button", { type: "button", className: "icon-btn danger-text", onClick: () => setPayments((actual) => actual.filter((p) => p.id !== payment.id)), "aria-label": "Quitar pago", children: "\u00D7" })] }, payment.id))), error && _jsx("p", { className: "error-text", children: error })] }), _jsxs("div", { className: "modal-footer", children: [_jsx("button", { type: "button", className: "btn ghost", onClick: onClose, children: "Cancelar" }), _jsx("button", { type: "submit", className: "btn primary", children: "Guardar reserva" })] })] })] }) }));
}
