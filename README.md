# Alquileres Sur / Norte

Webapp para ver y cargar reservas de los dos departamentos con un calendario mensual estilo Airbnb.

## Arrancar

```bash
npm install
npm run dev
```

Abrir `http://localhost:5173`.

Para generar la versión de producción: `npm run build` (queda en `dist/`).

## Cómo se usa

- **Selector Sur / Norte / Ambos**: con **Ambos**, cada celda del calendario se parte en dos mitades (arriba Sur, abajo Norte) y el panel de la fecha muestra el detalle de los dos departamentos. Al cargar una reserva desde ese panel se usa el depto correspondiente; desde el botón general podés elegirlo en el formulario.
- **Calendario continuo**: no hay botones de mes anterior/siguiente; scrolleá dentro del calendario y se van cargando los meses siguientes (y los anteriores). Cada mes tiene su propio título, que queda fijo mientras lo recorres. El botón **Hoy** de la barra superior te lleva al mes actual y selecciona el día. Cada celda es una **noche**. El rango se pinta con el color del canal: verde WhatsApp, rojo Airbnb, azul Booking. El día de check-out aparece marcado como "salida" pero no se cobra.
- Debajo de cada noche se muestra el precio que habría que poner en Airbnb/Booking para que nos quede el neto en pesos.
- **Clic en una fecha**: abre el detalle de esa noche con tarifa, reserva(s), huesped, contacto, desglose de plataforma, pagado y resto. Desde ahí se puede editar/borrar la reserva o cambiar la tarifa de esa fecha puntual (crea una excepción).
- **+ Nueva reserva**: elegir huesped, canal, check-in y check-out. La app calcula las noches y muestra en vivo el precio de plataforma, la comisión y nuestro neto. Los pagos se cargan como ítems separados (seña + final).
- **Tarifas**: reglas de temporada por rango de fechas (nuestro neto en pesos por noche). Las excepciones por fecha ganan sobre la regla.
- **Comisiones**: abre un panel para configurar el porcentaje que descuenta Airbnb y Booking del precio del huesped (por defecto 15% cada uno). Si son distintos, el calendario muestra `AB` y `BK` con un precio para cada uno (si son iguales, muestra un solo precio). WhatsApp siempre va sin comisión.
- **USD 1 = $…**: abre el panel de cotizaciones. Cargás cuántos pesos vale 1 dólar desde una fecha en adelante. Sin cotización no se puede calcular el precio en dólares.
- **Exportar / Importar**: backup y restauración en JSON. **Restablecer datos iniciales** vuelve al contenido de la planilla original.

## Comisión y cotizaciones

La comisión de cada plataforma **se descuenta del precio que paga el huesped** (por defecto 15%, configurable en **Comisiones**). El precio que muestra la app es el que hay que publicar para recibir exactamente el neto deseado:

```
Neto USD          = Neto ARS / cotización de esa fecha
Precio plataforma = Neto USD / (1 - comisión)
Comisión          = Precio plataforma × comisión
Neto recibido     = Precio plataforma × (1 - comisión) = Neto USD
```

Ejemplo con neto ARS 80.000 y cotización 1.600: neto USD 50 → precio USD 58,82 → Airbnb descuenta USD 8,82 → nos quedan USD 50 = ARS 80.000.

Por canal:

- **WhatsApp**: sin dólares ni comisión. El cliente paga el neto en pesos.
- **Airbnb**: se publica el precio en USD; ese es lo que paga el huesped, Airbnb descuenta la comisión y nos transfiere el resto.
- **Booking**: se publica el precio en USD, pero el huesped paga en pesos al valor del día de ingreso: `precio USD × cotización del check-in`. El precio USD se calcula con esa cotización (`neto ARS / (cotización del ingreso × (1 - comisión))`) para que, después de descontar la comisión en pesos, nos quede el neto exacto.

La cotización de una fecha es la última cargada con fecha <= esa fecha. Si querés corregir el valor de un día puntual, cargá una cotización nueva con esa fecha de vigencia.

No se modela lo que Airbnb/Booking liquidan después: solo se muestra lo que el cliente paga, la comisión y lo que nos queda.

## Datos

Los datos se guardan en **IndexedDB del navegador**, no en un servidor. Si usás otro navegador o equipo, importá el JSON exportado.

El contenido inicial se importó de `~/Desktop/deptos.xlsx` con `scripts/import_xlsx.py`:

```bash
python3 scripts/import_xlsx.py /Users/andres/Desktop/deptos.xlsx
```

El script agrupa las filas-noche de la planilla en reservas, junta las noches contiguas del mismo huesped (por ejemplo Lorena: 31/12 + 1 y 2/1) y convierte las tarifas en reglas por rango. **No se cargó ninguna cotización inicial**: hay que cargar la primera desde el panel USD.

> La hoja Sur tiene, al final del bloque de febrero, tres filas con días 1, 2 y 3 repetidos (parecen un intento de extender a marzo). Se ignoran en la importación. Si eran marzo, se pueden cargar como excepción de tarifa o avisar para ajustar el script.

## Modelo

- `Reserva`: huesped, canal (`whatsapp | airbnb | booking`), contacto, teléfono, check-in, check-out, notas y pagos.
- `Noche`: se deriva del rango; ninguna se guarda por separado.
- `Tarifa`: regla por rango + excepción por fecha, en pesos. `precio(fecha) = excepción ?? regla`.
- `Cotización`: `{ fecha, pesosPorDólar }`, vigente desde esa fecha.
- `Comisiones`: porcentaje global de Airbnb y de Booking; se suman arriba del neto. WhatsApp no aplica.
- `Desglose`: calculado, nunca guardado. Se recalcula si cambia una tarifa o una cotización.
- `Pagado` y `Resta cobrar`: se calculan por reserva.

Los totales generales de la planilla quedaron fuera de esta versión.

## Stack

React + TypeScript + Vite, `idb` para persistencia local. Sin backend.
