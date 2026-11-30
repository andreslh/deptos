import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { commissionPercent } from '../lib/pricing';
export function CommissionsPanel({ data, onClose, onSave }) {
    const [airbnb, setAirbnb] = useState(String(commissionPercent(data, 'airbnb')));
    const [booking, setBooking] = useState(String(commissionPercent(data, 'booking')));
    const [error, setError] = useState('');
    function handleSubmit(event) {
        event.preventDefault();
        const a = Number(airbnb);
        const b = Number(booking);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a >= 100 || b >= 100) {
            setError('Poné porcentajes entre 0 y 100 (por ejemplo 15 o 18,5).');
            return;
        }
        onSave({ airbnb: a / 100, booking: b / 100 });
        onClose();
    }
    return (_jsx("div", { className: "modal-backdrop", onMouseDown: onClose, children: _jsxs("div", { className: "modal", onMouseDown: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "modal-header", children: [_jsxs("div", { children: [_jsx("span", { className: "panel-eyebrow", children: "Configuraci\u00F3n global" }), _jsx("h2", { children: "Comisiones de plataformas" })] }), _jsx("button", { className: "icon-btn", onClick: onClose, "aria-label": "Cerrar", children: "\u00D7" })] }), _jsxs("form", { onSubmit: handleSubmit, children: [_jsxs("div", { className: "form-body", children: [_jsxs("p", { className: "hint", children: ["El porcentaje se ", _jsx("strong", { children: "descuenta del precio que paga el huesped" }), ": si queremos recibir USD 50 con 15%, hay que publicar USD 58,82 (50 / 0,85). WhatsApp no tiene comisi\u00F3n."] }), _jsxs("div", { className: "field-row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Airbnb (%)" }), _jsx("input", { type: "number", min: "0", max: "99", step: "0.5", value: airbnb, onChange: (event) => setAirbnb(event.target.value) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Booking (%)" }), _jsx("input", { type: "number", min: "0", max: "99", step: "0.5", value: booking, onChange: (event) => setBooking(event.target.value) })] })] }), airbnb === booking ? (_jsx("p", { className: "hint compact", children: "Al ser iguales, el calendario muestra un solo precio de plataforma." })) : (_jsx("p", { className: "warning-text", children: "Al ser distintos, cada fecha mostrar\u00E1 Airbnb y Booking por separado (AB / BK)." })), error && _jsx("p", { className: "error-text", children: error })] }), _jsxs("div", { className: "modal-footer", children: [_jsx("button", { type: "button", className: "btn ghost", onClick: onClose, children: "Cancelar" }), _jsx("button", { type: "submit", className: "btn primary", children: "Guardar comisiones" })] })] })] }) }));
}
