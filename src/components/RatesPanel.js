import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { money, shortDate, todayISO } from '../lib/dates';
function newId() {
    return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `usd-${Date.now()}`;
}
export function RatesPanel({ data, onClose, onSaveRate, onDeleteRate }) {
    const [date, setDate] = useState(todayISO());
    const [rate, setRate] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState('');
    const rates = [...data.exchangeRates].sort((a, b) => b.date.localeCompare(a.date));
    function resetForm() {
        setEditingId(null);
        setDate(todayISO());
        setRate('');
        setError('');
    }
    function handleSubmit(event) {
        event.preventDefault();
        if (!date)
            return setError('Poné la fecha desde la que vale la cotización.');
        if (!rate || Number(rate) <= 0)
            return setError('Poné un valor válido (pesos por dólar).');
        onSaveRate({ id: editingId ?? newId(), date, rate: Number(rate) });
        resetForm();
    }
    return (_jsx("div", { className: "modal-backdrop", onMouseDown: onClose, children: _jsxs("div", { className: "modal wide", onMouseDown: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "modal-header", children: [_jsxs("div", { children: [_jsx("span", { className: "panel-eyebrow", children: "Cotizaciones" }), _jsx("h2", { children: "Valor del d\u00F3lar" })] }), _jsx("button", { className: "icon-btn", onClick: onClose, "aria-label": "Cerrar", children: "\u00D7" })] }), _jsxs("div", { className: "form-body", children: [_jsx("p", { className: "hint", children: "Carg\u00E1 cu\u00E1ntos pesos vale 1 d\u00F3lar desde una fecha en adelante. Si un d\u00EDa no tiene cotizaci\u00F3n propia, se usa la \u00FAltima anterior. Con ese valor calculamos el precio en d\u00F3lares que hay que poner en Airbnb/Booking para que nos quede el neto en pesos." }), _jsxs("form", { className: "rule-form", onSubmit: handleSubmit, children: [_jsxs("div", { className: "field-row four", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Vigente desde" }), _jsx("input", { type: "date", value: date, onChange: (event) => setDate(event.target.value) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "1 USD =" }), _jsx("input", { type: "number", min: "0.01", step: "any", value: rate, onChange: (event) => setRate(event.target.value), placeholder: "Ej. 1500" })] }), _jsxs("div", { className: "field rule-actions end", children: [_jsx("button", { type: "button", className: "btn ghost small", onClick: () => setDate(todayISO()), children: "Ir a hoy" }), editingId && (_jsx("button", { type: "button", className: "btn ghost small", onClick: resetForm, children: "Cancelar" }))] })] }), _jsxs("div", { className: "rule-form-bottom", children: [_jsx("span", { className: "hint compact", children: "ARS por d\u00F3lar" }), _jsx("button", { type: "submit", className: "btn primary", children: editingId ? 'Guardar cambios' : '+ Agregar cotización' })] }), error && _jsx("p", { className: "error-text", children: error })] }), _jsxs("div", { className: "section-title compact", children: [_jsx("h3", { children: "Hist\u00F3rico" }), _jsx("span", { children: rates.length })] }), rates.length === 0 ? (_jsx("p", { className: "hint", children: "Todav\u00EDa no cargaste ninguna cotizaci\u00F3n. Sin ella no podemos calcular el precio en USD." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Desde" }), _jsx("th", { children: "1 USD =" }), _jsx("th", {})] }) }), _jsx("tbody", { children: rates.map((item) => (_jsxs("tr", { children: [_jsx("td", { children: shortDate(item.date) }), _jsx("td", { children: _jsx("strong", { children: money(item.rate) }) }), _jsxs("td", { className: "row-actions", children: [_jsx("button", { className: "btn ghost small", onClick: () => {
                                                                setEditingId(item.id);
                                                                setDate(item.date);
                                                                setRate(String(item.rate));
                                                                setError('');
                                                            }, children: "Editar" }), _jsx("button", { className: "btn danger small", onClick: () => onDeleteRate(item.id), children: "\u00D7" })] })] }, item.id))) })] }) }))] }), _jsx("div", { className: "modal-footer", children: _jsx("button", { className: "btn primary", onClick: onClose, children: "Listo" }) })] }) }));
}
