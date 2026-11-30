#!/usr/bin/env python3
"""Genera supabase/seed.sql a partir de src/data/seed.json.

Uso: python3 scripts/make_seed_sql.py

El JSON y el SQL resultante tienen datos reales de huéspedes, así que los dos
están en .gitignore: este script sí se versiona, los datos no.

El SQL es idempotente: no borra nada y saltea las filas cuyo id ya existe.
"""

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
INPUT = ROOT / "src" / "data" / "seed.json"
OUTPUT = ROOT / "supabase" / "seed.sql"


def q(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def values(records, columns, getter):
    lines = []
    for record in records:
        cells = ", ".join(q(getter(record, column)) for column in columns)
        lines.append(f"  ({cells})")
    return ",\n".join(lines)


def main():
    data = json.loads(INPUT.read_text())
    reservations = data["reservations"]
    payments = [
        {**payment, "reservation_id": reservation["id"]}
        for reservation in reservations
        for payment in reservation["payments"]
    ]
    rules = data["priceRules"]
    overrides = data.get("priceOverrides", [])
    rates = data.get("exchangeRates", [])
    commissions = data["commissions"]

    output = [
        '-- Datos iniciales de la planilla "Alquileres Sur / Norte".',
        "--",
        "-- Generado con: python3 scripts/make_seed_sql.py",
        "-- Uso: Supabase -> SQL Editor -> New query -> pegar todo -> Run.",
        "--",
        "-- Seguro de repetir: no borra nada y saltea las filas que ya existen.",
        "-- Por eso no pisa cambios hechos desde la app.",
        "",
        "begin;",
        "",
        f"-- Reservas ({len(reservations)})",
        "insert into public.reservations",
        "  (id, department, guest_name, channel, contact_name, phone, check_in, check_out, notes, created_at)",
        "values",
        values(
            reservations,
            [
                "id",
                "department",
                "guestName",
                "channel",
                "contactName",
                "phone",
                "checkIn",
                "checkOut",
                "notes",
                "createdAt",
            ],
            lambda record, column: record[column],
        ),
        "on conflict (id) do nothing;",
        "",
        f"-- Pagos ({len(payments)})",
    ]

    if payments:
        output += [
            "insert into public.payments (id, reservation_id, amount, date, note)",
            "values",
            values(
                payments,
                ["id", "reservation_id", "amount", "date", "note"],
                lambda record, column: record.get(column),
            ),
            "on conflict (id) do nothing;",
            "",
        ]
    else:
        output += ["-- Sin pagos.", ""]

    output += [
        f"-- Reglas de tarifa ({len(rules)})",
        "insert into public.price_rules (id, department, label, from_date, to_date, price)",
        "values",
        values(
            rules,
            ["id", "department", "label", "from_date", "to_date", "price"],
            lambda record, column: record["from"]
            if column == "from_date"
            else record["to"]
            if column == "to_date"
            else record[column],
        ),
        "on conflict (id) do nothing;",
        "",
    ]

    if overrides:
        output += [
            f"-- Excepciones de tarifa ({len(overrides)})",
            "insert into public.price_overrides (id, department, date, price)",
            "values",
            values(
                overrides,
                ["id", "department", "date", "price"],
                lambda record, column: record[column],
            ),
            "on conflict do nothing;",
            "",
        ]
    else:
        output += ["-- Excepciones de tarifa: no hay.", ""]

    if rates:
        output += [
            f"-- Cotizaciones del dólar ({len(rates)})",
            "insert into public.exchange_rates (id, date, rate)",
            "values",
            values(
                rates,
                ["id", "date", "rate"],
                lambda record, column: record[column],
            ),
            "on conflict (id) do nothing;",
            "",
        ]
    else:
        output += ["-- Cotizaciones del dólar: no hay.", ""]

    output += [
        "-- Comisiones globales",
        "insert into public.settings (id, airbnb_commission, booking_commission)",
        f"values (1, {q(commissions['airbnb'])}, {q(commissions['booking'])})",
        "on conflict (id) do nothing;",
        "",
        "commit;",
        "",
        "-- Verificación",
        "select 'reservas' as tabla, count(*) from public.reservations",
        "union all select 'pagos', count(*) from public.payments",
        "union all select 'tarifas', count(*) from public.price_rules",
        "union all select 'excepciones', count(*) from public.price_overrides",
        "union all select 'cotizaciones', count(*) from public.exchange_rates;",
        "",
    ]

    OUTPUT.write_text("\n".join(output))
    print(f"OK: {OUTPUT.relative_to(ROOT)} ({len(reservations)} reservas)")


if __name__ == "__main__":
    main()
