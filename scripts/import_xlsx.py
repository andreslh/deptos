#!/usr/bin/env python3
"""Importa el planilla de reservas (deptos.xlsx) a src/data/seed.json.

Uso: python3 scripts/import_xlsx.py [ruta/deptos.xlsx]

La planilla guarda una fila por noche. Acá agrupamos noches consecutivas
del mismo huesped en reservas con check-in / check-out, y convertimos las
tarifas por noche en reglas de precio por rango de fechas.
"""

import datetime as dt
import json
import pathlib
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src" / "data" / "seed.json"

# (hoja, columna día, columna nombre, columna contacto, columna teléfono,
#  columna total, columna pagado, año, mes, último día)
BLOCKS = [
    ("xl/worksheets/sheet1.xml", "sur", "A", "B", "C", "D", "E", "F", 2026, 11, 30),
    ("xl/worksheets/sheet1.xml", "sur", "H", "I", "J", "K", "L", "M", 2026, 12, 31),
    ("xl/worksheets/sheet1.xml", "sur", "O", "P", "Q", "R", "S", "T", 2027, 1, 31),
    ("xl/worksheets/sheet1.xml", "sur", "V", "W", "X", "Y", "Z", "AA", 2027, 2, 28),
    ("xl/worksheets/sheet2.xml", "norte", "A", "B", "C", "D", "E", "F", 2026, 12, 31),
    ("xl/worksheets/sheet2.xml", "norte", "H", "I", "J", "K", "L", "M", 2027, 1, 31),
    ("xl/worksheets/sheet2.xml", "norte", "O", "P", "Q", "R", "S", "T", 2027, 2, 28),
]

MESes = {
    1: "Enero", 2: "Febrero", 3: "Marzo", 4: "Abril", 5: "Mayo", 6: "Junio",
    7: "Julio", 8: "Agosto", 9: "Septiembre", 10: "Octubre", 11: "Noviembre", 12: "Diciembre",
}
PLATAFORMAS = {"airbnb": "airbnb", "booking": "booking"}


def load_workbook(path):
    with zipfile.ZipFile(path) as zf:
        strings = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", NS):
                strings.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
        sheets = {}
        for name in zf.namelist():
            if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", name):
                sheets[name] = ET.fromstring(zf.read(name))
        return strings, sheets


def cell_value(root, strings, coord):
    cell = root.find(f".//m:c[@r='{coord}']", NS)
    if cell is None:
        return None
    node = cell.find("m:v", NS)
    if node is None or node.text is None:
        return None
    value = node.text
    if cell.get("t") == "s":
        return strings[int(value)]
    try:
        number = float(value)
        if number.is_integer():
            return int(number)
        return number
    except ValueError:
        return value


def as_text(value):
    if value is None:
        return ""
    return str(value).strip()


def as_number(value):
    if value is None or value == "":
        return 0
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return 0


def as_phone(value):
    text = as_text(value)
    if not text:
        return ""
    if re.fullmatch(r"\d{10,13}", text.replace(".0", "")):
        return text.replace(".0", "")
    return ""


def iso(day):
    return day.isoformat()


def parse_noches(strings, sheets):
    noches = []
    vistos = set()
    for sheet, depto, col_dia, col_nom, col_contacto, col_tel, col_total, col_pagado, anio, mes, ultimo in BLOCKS:
        root = sheets[sheet]
        for fila in range(4, 35):
            dia_raw = cell_value(root, strings, f"{col_dia}{fila}")
            if not isinstance(dia_raw, (int, float)):
                continue
            dia = int(dia_raw)
            # La hoja Sur tiene 1,2,3 repetidos al final del bloque de febrero;
            # son sobrantes de una extensión a marzo, los ignoramos.
            if dia < 1 or dia > ultimo:
                continue
            fecha = dt.date(anio, mes, dia)
            if (depto, fecha) in vistos:
                continue
            vistos.add((depto, fecha))
            nombre = as_text(cell_value(root, strings, f"{col_nom}{fila}"))
            contacto = as_text(cell_value(root, strings, f"{col_contacto}{fila}"))
            telefono = as_text(cell_value(root, strings, f"{col_tel}{fila}"))
            precio = as_number(cell_value(root, strings, f"{col_total}{fila}"))
            pagado = as_number(cell_value(root, strings, f"{col_pagado}{fila}"))
            noches.append({
                "departamento": depto,
                "fecha": fecha,
                "nombre": nombre,
                "contacto": contacto,
                "telefono": telefono,
                "precio": precio,
                "pagado": pagado,
            })
    noches.sort(key=lambda n: (n["departamento"], n["fecha"]))
    return noches


def identidad(noche):
    nombre = noche["nombre"]
    if nombre.lower() in PLATAFORMAS:
        canal = PLATAFORMAS[nombre.lower()]
        huesped = noche["contacto"] or "(huesped sin nombre)"
        telefono = noche["telefono"]
        contacto = ""
    else:
        canal = "whatsapp"
        huesped = nombre or "(huesped sin nombre)"
        telefono = as_phone(noche["contacto"]) or noche["telefono"]
        contacto = "" if telefono else noche["contacto"]
    return canal, huesped, contacto, telefono


def build_reservations(noches):
    reservas = []
    actual = None
    for noche in noches:
        if noche["nombre"] in ("", "-"):
            continue
        ident = identidad(noche)
        if actual and actual["_depto"] == noche["departamento"] and \
                ident[:2] == actual["_ident"][:2] and \
                noche["fecha"] == actual["_ultima"] + dt.timedelta(days=1):
            actual["noches"].append(noche)
            actual["_ultima"] = noche["fecha"]
            actual["pagado"] += noche["pagado"]
            actual["_contacto"] = actual["_contacto"] or ident[2]
            actual["_telefono"] = actual["_telefono"] or ident[3]
        else:
            if actual:
                reservas.append(actual)
            actual = {
                "_depto": noche["departamento"],
                "_ident": ident,
                "_ultima": noche["fecha"],
                "_contacto": ident[2],
                "_telefono": ident[3],
                "noches": [noche],
                "pagado": noche["pagado"],
            }
    if actual:
        reservas.append(actual)

    resultado = []
    for i, r in enumerate(reservas, start=1):
        canal, huesped, _, _ = r["_ident"]
        primera = r["noches"][0]["fecha"]
        checkout = r["_ultima"] + dt.timedelta(days=1)
        slug = re.sub(r"[^a-z0-9]+", "-", huesped.lower()).strip("-") or "huesped"
        resultado.append({
            "id": f"{r['_depto']}-{iso(primera)}-{slug}-{i}",
            "department": r["_depto"],
            "guestName": huesped,
            "channel": canal,
            "contactName": r["_contacto"],
            "phone": r["_telefono"],
            "checkIn": iso(primera),
            "checkOut": iso(checkout),
            "notes": "",
            "payments": [{
                "id": f"p-{i}",
                "amount": r["pagado"],
                "date": iso(primera),
                "note": "Pago registrado en la planilla",
            }] if r["pagado"] else [],
            "createdAt": iso(primera),
        })
    return resultado


def label_rango(inicio, fin):
    if inicio.year != fin.year:
        return f"{MESes[inicio.month]} {inicio.year} – {MESes[fin.month]} {fin.year}"
    if inicio.month != fin.month:
        return f"{MESes[inicio.month]} – {MESes[fin.month]} {inicio.year}"
    return f"{MESes[inicio.month]} {inicio.year}"


def build_reglas(noches):
    """Rangos continuos con igual tarifa = regla de temporada."""
    reglas = []
    por_depto = {}
    for noche in noches:
        por_depto.setdefault(noche["departamento"], []).append(noche)
    for depto, items in por_depto.items():
        items.sort(key=lambda n: n["fecha"])
        actual = None
        for noche in items:
            if actual and actual["precio"] == noche["precio"] and \
                    noche["fecha"] == actual["fin"] + dt.timedelta(days=1):
                actual["fin"] = noche["fecha"]
            else:
                if actual:
                    reglas.append(actual)
                actual = {
                    "depto": depto,
                    "precio": noche["precio"],
                    "inicio": noche["fecha"],
                    "fin": noche["fecha"],
                }
        if actual:
            reglas.append(actual)
    return [
        {
            "id": f"regla-{r['depto']}-{i}",
            "department": r["depto"],
            "label": label_rango(r["inicio"], r["fin"]),
            "from": iso(r["inicio"]),
            "to": iso(r["fin"]),
            "price": r["precio"],
        }
        for i, r in enumerate(reglas, start=1)
    ]


def main():
    source = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent.parent / "Desktop" / "deptos.xlsx"
    if not source.exists():
        raise SystemExit(f"No encuentro la planilla: {source}")
    strings, sheets = load_workbook(source)
    noches = parse_noches(strings, sheets)
    data = {
        "reservations": build_reservations(noches),
        "priceRules": build_reglas(noches),
        "priceOverrides": [],
        "exchangeRates": [],
        "commissions": {"airbnb": 0.15, "booking": 0.15},
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Noches importadas: {len(noches)}")
    print(f"Reservas: {len(data['reservations'])}")
    print(f"Reglas de precio: {len(data['priceRules'])}")
    print(f"Escribí: {OUTPUT}")


if __name__ == "__main__":
    main()
