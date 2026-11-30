import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { signIn } from '../lib/supabase';
export function LoginScreen() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    async function handleSubmit(event) {
        event.preventDefault();
        if (!email.trim() || !password) {
            setError('Completá email y contraseña.');
            return;
        }
        setError('');
        setLoading(true);
        try {
            await signIn(email.trim(), password);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
            setLoading(false);
        }
    }
    return (_jsx("div", { className: "login-screen", children: _jsxs("form", { className: "login-card", onSubmit: handleSubmit, children: [_jsxs("div", { className: "login-brand", children: [_jsx("img", { className: "brand-logo", src: `${import.meta.env.BASE_URL}logo.png`, alt: "" }), _jsxs("div", { children: [_jsx("strong", { children: "Deptos" }), _jsx("small", { children: "Reservas y tarifas" })] })] }), _jsx("h1", { children: "Iniciar sesi\u00F3n" }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Email" }), _jsx("input", { type: "email", autoComplete: "username", inputMode: "email", value: email, onChange: (event) => setEmail(event.target.value), autoFocus: true })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Contrase\u00F1a" }), _jsx("input", { type: "password", autoComplete: "current-password", value: password, onChange: (event) => setPassword(event.target.value) })] }), error && _jsx("p", { className: "error-text", children: error }), _jsx("button", { type: "submit", className: "btn primary", disabled: loading, children: loading ? 'Entrando…' : 'Entrar' })] }) }));
}
