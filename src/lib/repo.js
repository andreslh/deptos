import { loadData, readCache, seedData, writeCache } from './db';
import { isRemote, requireClient } from './supabase';
function fail(error) {
    if (error)
        throw new Error(error.message);
}
// ---------------------------------------------------------------------------
// Mapeo fila (snake_case) <-> modelo (camelCase)
// ---------------------------------------------------------------------------
function paymentFromRow(row) {
    return {
        id: String(row.id),
        amount: Number(row.amount),
        date: String(row.date),
        note: row.note ?? undefined,
    };
}
function reservationFromRow(row, payments) {
    return {
        id: String(row.id),
        department: row.department,
        guestName: String(row.guest_name ?? ''),
        channel: row.channel,
        contactName: String(row.contact_name ?? ''),
        phone: String(row.phone ?? ''),
        checkIn: String(row.check_in),
        checkOut: String(row.check_out),
        notes: String(row.notes ?? ''),
        payments: payments.sort((a, b) => a.date.localeCompare(b.date)),
        createdAt: String(row.created_at ?? ''),
    };
}
function reservationToRow(reservation) {
    return {
        id: reservation.id,
        department: reservation.department,
        guest_name: reservation.guestName,
        channel: reservation.channel,
        contact_name: reservation.contactName,
        phone: reservation.phone,
        check_in: reservation.checkIn,
        check_out: reservation.checkOut,
        notes: reservation.notes,
        created_at: reservation.createdAt || new Date().toISOString().slice(0, 10),
    };
}
function paymentToRow(payment, reservationId) {
    return {
        id: payment.id,
        reservation_id: reservationId,
        amount: payment.amount,
        date: payment.date,
        note: payment.note ?? null,
    };
}
function ruleFromRow(row) {
    return {
        id: String(row.id),
        department: row.department,
        label: String(row.label ?? ''),
        from: String(row.from_date),
        to: String(row.to_date),
        price: Number(row.price),
    };
}
function overrideFromRow(row) {
    return {
        id: String(row.id),
        department: row.department,
        date: String(row.date),
        price: Number(row.price),
    };
}
function rateFromRow(row) {
    return {
        id: String(row.id),
        date: String(row.date),
        rate: Number(row.rate),
    };
}
// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------
async function loadRemote() {
    const client = requireClient();
    const [reservations, payments, rules, overrides, rates, settings] = await Promise.all([
        client.from('reservations').select('*'),
        client.from('payments').select('*'),
        client.from('price_rules').select('*'),
        client.from('price_overrides').select('*'),
        client.from('exchange_rates').select('*'),
        client.from('settings').select('*').limit(1),
    ]);
    fail(reservations.error);
    fail(payments.error);
    fail(rules.error);
    fail(overrides.error);
    fail(rates.error);
    fail(settings.error);
    const paymentsByReservation = new Map();
    for (const row of (payments.data ?? [])) {
        const reservationId = String(row.reservation_id);
        const list = paymentsByReservation.get(reservationId) ?? [];
        list.push(paymentFromRow(row));
        paymentsByReservation.set(reservationId, list);
    }
    const setting = (settings.data ?? [])[0];
    return {
        reservations: (reservations.data ?? []).map((row) => reservationFromRow(row, paymentsByReservation.get(String(row.id)) ?? [])),
        priceRules: (rules.data ?? []).map(ruleFromRow),
        priceOverrides: (overrides.data ?? []).map(overrideFromRow),
        exchangeRates: (rates.data ?? []).map(rateFromRow),
        commissions: {
            airbnb: Number(setting?.airbnb_commission ?? 0.15),
            booking: Number(setting?.booking_commission ?? 0.15),
        },
    };
}
async function load() {
    if (!isRemote)
        return loadData();
    const data = await loadRemote();
    void writeCache(data);
    return data;
}
// ---------------------------------------------------------------------------
// Escritura (por fila, para que dos dispositivos no se pisen)
// ---------------------------------------------------------------------------
async function saveReservation(reservation) {
    const client = requireClient();
    fail((await client.from('reservations').upsert(reservationToRow(reservation))).error);
    if (reservation.payments.length > 0) {
        fail((await client
            .from('payments')
            .upsert(reservation.payments.map((payment) => paymentToRow(payment, reservation.id)))).error);
    }
    const keep = reservation.payments.map((payment) => `"${payment.id}"`);
    let deletion = client.from('payments').delete().eq('reservation_id', reservation.id);
    if (keep.length > 0)
        deletion = deletion.not('id', 'in', `(${keep.join(',')})`);
    fail((await deletion).error);
}
async function deleteReservation(id) {
    const client = requireClient();
    fail((await client.from('reservations').delete().eq('id', id)).error);
}
async function setOverride(department, date, override) {
    const client = requireClient();
    fail((await client.from('price_overrides').delete().eq('department', department).eq('date', date))
        .error);
    if (!override)
        return;
    fail((await client.from('price_overrides').insert({
        id: override.id,
        department: override.department,
        date: override.date,
        price: override.price,
    })).error);
}
async function deleteOverride(id) {
    const client = requireClient();
    fail((await client.from('price_overrides').delete().eq('id', id)).error);
}
async function savePriceRule(rule) {
    const client = requireClient();
    fail((await client.from('price_rules').upsert({
        id: rule.id,
        department: rule.department,
        label: rule.label,
        from_date: rule.from,
        to_date: rule.to,
        price: rule.price,
    })).error);
}
async function deletePriceRule(id) {
    const client = requireClient();
    fail((await client.from('price_rules').delete().eq('id', id)).error);
}
async function saveExchangeRate(rate) {
    const client = requireClient();
    fail((await client.from('exchange_rates').upsert({
        id: rate.id,
        date: rate.date,
        rate: rate.rate,
    })).error);
}
async function deleteExchangeRate(id) {
    const client = requireClient();
    fail((await client.from('exchange_rates').delete().eq('id', id)).error);
}
async function saveCommissions(commissions) {
    const client = requireClient();
    fail((await client.from('settings').upsert({
        id: 1,
        airbnb_commission: commissions.airbnb,
        booking_commission: commissions.booking,
    })).error);
}
/** Reemplaza toda la base (importar JSON / cargar datos iniciales). */
async function replaceAll(data) {
    const client = requireClient();
    for (const table of ['payments', 'reservations', 'price_rules', 'price_overrides', 'exchange_rates']) {
        fail((await client.from(table).delete().not('id', 'is', null)).error);
    }
    if (data.reservations.length > 0) {
        fail((await client.from('reservations').insert(data.reservations.map(reservationToRow))).error);
        const payments = data.reservations.flatMap((reservation) => reservation.payments.map((payment) => paymentToRow(payment, reservation.id)));
        if (payments.length > 0)
            fail((await client.from('payments').insert(payments)).error);
    }
    if (data.priceRules.length > 0) {
        fail((await client.from('price_rules').insert(data.priceRules.map((rule) => ({
            id: rule.id,
            department: rule.department,
            label: rule.label,
            from_date: rule.from,
            to_date: rule.to,
            price: rule.price,
        })))).error);
    }
    if (data.priceOverrides.length > 0) {
        fail((await client.from('price_overrides').insert(data.priceOverrides.map((override) => ({
            id: override.id,
            department: override.department,
            date: override.date,
            price: override.price,
        })))).error);
    }
    if (data.exchangeRates.length > 0) {
        fail((await client.from('exchange_rates').insert(data.exchangeRates.map((rate) => ({ id: rate.id, date: rate.date, rate: rate.rate })))).error);
    }
    await saveCommissions(data.commissions);
}
// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------
function subscribe(onChange) {
    if (!isRemote)
        return () => { };
    const client = requireClient();
    const channel = client.channel('deptos-data');
    for (const table of [
        'reservations',
        'payments',
        'price_rules',
        'price_overrides',
        'exchange_rates',
        'settings',
    ]) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange());
    }
    channel.subscribe();
    return () => {
        void client.removeChannel(channel);
    };
}
export const repo = {
    isRemote,
    load,
    loadCached: readCache,
    subscribe,
    saveReservation,
    deleteReservation,
    setOverride,
    deleteOverride,
    savePriceRule,
    deletePriceRule,
    saveExchangeRate,
    deleteExchangeRate,
    saveCommissions,
    replaceAll,
    initialData: seedData,
};
