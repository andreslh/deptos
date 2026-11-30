import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { DEPARTMENTS } from '../types';
import { money, shortDate } from '../lib/dates';
function newId() {
    return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `rule-${Date.now()}`;
}
export function RulesPanel({ data, onClose, onSaveRule, onDeleteRule, onDeleteOverride }) {
    const [department, setDepartment] = useState('sur');
    const [label, setLabel] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [price, setPrice] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState('');
    const reglas = [...data.priceRules].sort((a, b) => a.department.localeCompare(b.department) || a.from.localeCompare(b.from));
    const excepciones = [...data.priceOverrides].sort((a, b) => a.department.localeCompare(b.department) || a.date.localeCompare(b.date));
    function loadRule(rule) {
        setEditingId(rule.id);
        setDepartment(rule.department);
        setLabel(rule.label);
        setFrom(rule.from);
        setTo(rule.to);
        setPrice(String(rule.price));
        setError('');
    }
    function resetForm() {
        setEditingId(null);
        setLabel('');
        setFrom('');
        setTo('');
        setPrice('');
        setError('');
    }
    function handleSubmit(event) {
        event.preventDefault();
        if (!label.trim())
            return setError('Poné un nombre para la temporada.');
        if (!from || !to || to < from)
            return setError('Revisá el rango de fechas.');
        if (price === '' || Number(price) < 0)
            return setError('Poné una tarifa válida.');
        onSaveRule({
            id: editingId ?? newId(),
            department,
            label: label.trim(),
            from,
            to,
            price: Number(price),
        });
        resetForm();
    }
    return (_jsx("div", { className: "modal-backdrop", onMouseDown: onClose, children: _jsxs("div", { className: "modal wide", onMouseDown: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "modal-header", children: [_jsxs("div", { children: [_jsx("span", { className: "panel-eyebrow", children: "Configuraci\u00F3n" }), _jsx("h2", { children: "Tarifas por temporada" })] }), _jsx("button", { className: "icon-btn", onClick: onClose, "aria-label": "Cerrar", children: "\u00D7" })] }), _jsxs("div", { className: "form-body", children: [_jsx("p", { className: "hint", children: "La tarifa base se aplica a todas las noches del rango. Si cambi\u00E1s el precio de una fecha puntual desde el calendario, esa excepci\u00F3n gana sobre la regla." }), _jsxs("form", { className: "rule-form", onSubmit: handleSubmit, children: [_jsxs("div", { className: "field-row four", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Depto" }), _jsx("select", { value: department, onChange: (event) => setDepartment(event.target.value), children: DEPARTMENTS.map((d) => _jsx("option", { value: d.value, children: d.label }, d.value)) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Nombre" }), _jsx("input", { value: label, onChange: (event) => setLabel(event.target.value), placeholder: "Ej. Enero 2027" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Desde" }), _jsx("input", { type: "date", value: from, onChange: (event) => setFrom(event.target.value) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Hasta" }), _jsx("input", { type: "date", value: to, onChange: (event) => setTo(event.target.value) })] })] }), _jsxs("div", { className: "rule-form-bottom", children: [_jsxs("label", { className: "field price-field", children: [_jsx("span", { children: "Tarifa por noche" }), _jsx("input", { type: "number", min: "0", step: "1000", value: price, onChange: (event) => setPrice(event.target.value) })] }), _jsxs("div", { className: "rule-actions", children: [editingId && _jsx("button", { type: "button", className: "btn ghost", onClick: resetForm, children: "Cancelar" }), _jsx("button", { type: "submit", className: "btn primary", children: editingId ? 'Guardar cambios' : '+ Agregar regla' })] })] }), error && _jsx("p", { className: "error-text", children: error })] }), _jsxs("div", { className: "section-title compact", children: [_jsx("h3", { children: "Reglas cargadas" }), _jsx("span", { children: reglas.length })] }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Depto" }), _jsx("th", { children: "Temporada" }), _jsx("th", { children: "Rango" }), _jsx("th", { children: "Tarifa" }), _jsx("th", {})] }) }), _jsx("tbody", { children: reglas.map((rule) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("span", { className: `dot-dept ${rule.department}`, children: rule.department }) }), _jsx("td", { children: rule.label }), _jsxs("td", { className: "muted-cell", children: [shortDate(rule.from), " \u2192 ", shortDate(rule.to)] }), _jsx("td", { children: _jsx("strong", { children: money(rule.price) }) }), _jsxs("td", { className: "row-actions", children: [_jsx("button", { className: "btn ghost small", onClick: () => loadRule(rule), children: "Editar" }), _jsx("button", { className: "btn danger small", onClick: () => onDeleteRule(rule.id), children: "\u00D7" })] })] }, rule.id))) })] }) }), _jsxs("div", { className: "section-title compact", children: [_jsx("h3", { children: "Excepciones por fecha" }), _jsx("span", { children: excepciones.length })] }), excepciones.length === 0 ? (_jsx("p", { className: "hint", children: "Todav\u00EDa no editaste ninguna fecha puntual." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Depto" }), _jsx("th", { children: "Fecha" }), _jsx("th", { children: "Tarifa" }), _jsx("th", {})] }) }), _jsx("tbody", { children: excepciones.map((override) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("span", { className: `dot-dept ${override.department}`, children: override.department }) }), _jsx("td", { children: shortDate(override.date) }), _jsx("td", { children: _jsx("strong", { children: money(override.price) }) }), _jsx("td", { className: "row-actions", children: _jsx("button", { className: "btn danger small", onClick: () => onDeleteOverride(override.id), children: "\u00D7" }) })] }, override.id))) })] }) }))] }), _jsx("div", { className: "modal-footer", children: _jsx("button", { className: "btn primary", onClick: onClose, children: "Listo" }) })] }) }));
}
