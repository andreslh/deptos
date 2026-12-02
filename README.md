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
- **Calendario continuo**: no hay botones de mes anterior/siguiente; scrolleá dentro del calendario y se van cargando los meses siguientes (y los anteriores). Cada mes tiene su propio título, que queda fijo mientras lo recorres. El botón **Hoy** de la barra superior te lleva al mes actual y selecciona el día. Cada celda es una **noche**. El rango se pinta con el color del canal: verde WhatsApp, rojo Airbnb, azul Booking. Todas las reservas se dibujan como una **barra continua** con el nombre y el total, incluso las de una sola noche. En el celular las barras de una noche se reemplazan por la inicial del canal y el precio para que entren las 7 columnas; el calendario se achica sin scroll horizontal. El día de check-out aparece marcado como "salida" pero no se cobra.
- Debajo de cada noche se muestra el precio que habría que poner en Airbnb/Booking para que nos quede el neto en pesos.
- **Clic en una fecha**: abre el detalle de esa noche con tarifa, reserva(s), huesped, contacto, desglose de plataforma y (en WhatsApp) pagado y resto. En el celular se abre como modal por encima del calendario. Desde ahí se puede editar/borrar la reserva o cambiar la tarifa de esa fecha puntual (crea una excepción).
- **Mover una reserva de depto**: al editar una reserva podés cambiar Sur por Norte (o al revés) manteniendo huesped, fechas y pagos. Solo se guarda si esas fechas están libres en el depto destino; si hay otra reserva, la app lo avisa y no deja guardar.
- **+ Nueva reserva**: elegir huesped, canal, check-in y check-out. La app calcula las noches y muestra en vivo el precio de plataforma, la comisión y nuestro neto. Los pagos se cargan como ítems separados (seña + final).
- **Acciones**: agrupa **Tarifas**, **Comisiones**, **Cotización USD** y **Exportar** en un menú desplegable, tanto en desktop como en el celular.
- **Tarifas**: reglas de temporada por rango de fechas (nuestro neto en pesos por noche). Las excepciones por fecha ganan sobre la regla.
- **Comisiones**: abre un panel para configurar el porcentaje que descuenta Airbnb y Booking del precio del huesped (por defecto 15% cada uno). Si son distintos, el calendario muestra `AB` y `BK` con un precio para cada uno (si son iguales, muestra un solo precio). WhatsApp siempre va sin comisión.
- **Cotización USD**: panel de cotizaciones. Cargás cuántos pesos vale 1 dólar desde una fecha en adelante. Sin cotización no se puede calcular el precio en dólares.
- **Exportar**: descarga un JSON con todos los datos (backup). **Restablecer datos iniciales** vuelve al contenido de la planilla original.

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

La app tiene dos modos:

- **Local (sin configurar nada):** guarda todo en **IndexedDB del navegador**. Sirve para desarrollo, pero cada equipo tiene sus propios datos. Arriba del calendario aparece un aviso.
- **Nube (con Supabase):** exige login y guarda en Postgres. Los cambios se ven en todos los equipos y el celular casi al instante (Realtime). Es el modo pensado para usar de verdad.

En modo nube igual se mantiene una **copia local de lectura** para que la app abra rápido y muestre los últimos datos si no hay señal. La fuente de verdad siempre es Supabase.

### Puesta en marcha en la nube (gratis)

1. Crear un proyecto en [supabase.com](https://supabase.com) (plan Free).
2. En **Project Settings → API** copiar la **Project URL** y la **publishable key** (o la vieja `anon` key). La publishable/anon es pública: lo que protege los datos es RLS.
3. Aplicar el esquema, con una de estas dos formas:
   - **Manual:** en **SQL Editor** pegar y ejecutar [`supabase/migrations/20261130000000_init.sql`](supabase/migrations/20261130000000_init.sql).
   - **Automática:** si conectaste el repo en **Project Settings → Integrations → GitHub**, el archivo de `supabase/migrations/` se aplica solo al pushear a `main`.

   Crea las tablas, activa RLS y Realtime. Se puede correr más de una vez sin problema.
4. En **Authentication → Users** crear las cuentas (con *Auto Confirm User*). Después desactivá **Allow new users to sign up** para que nadie más pueda registrarse.
5. Copiar `.env.example` a `.env.local` y completar:

   ```bash
   VITE_SUPABASE_URL=https://tuproyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```

6. `npm run dev` y entrar con el email y la contraseña creados.
7. Cargar los datos iniciales: generar el SQL con `python3 scripts/make_seed_sql.py`, abrir `supabase/seed.sql` y pegarlo en **SQL Editor → New query → Run**. No borra nada y saltea las filas que ya existen.

> La publishable/anon key puede ir en el frontend. **Nunca** pongas la `service_role`/secret key en variables `VITE_*`: esa key se saltea RLS.

### Deploy del frontend (GitHub Pages)

El repo es público y el sitio queda en <https://andreslh.github.io/deptos/>.

1. En GitHub → **Settings → Pages**, Source: rama `gh-pages`, carpeta `/ (root)`.
2. Para publicar: `npm run deploy`. Compila con `BASE_PATH=/deptos/` y hace un push forzado de `dist` a la rama `gh-pages`.
3. No se redeploya solo con cada push a `main`: hay que correr `npm run deploy` después de cada cambio.

El build usa el `.env.local` de tu máquina, así que las dos `VITE_*` tienen que estar cargadas ahí **antes** de deployar. Si faltan, el sitio publicado arranca en modo local.

La app usa Node 22 (`.nvmrc`). `public/_headers` no aplica en GitHub Pages, pero no molesta.

Para el celular: abrir esa URL y usar **Agregar a pantalla de inicio**. Funciona como app (PWA), sin tiendas.

> Si algún día querés deploy automático en cada push, se puede con Cloudflare Pages o con GitHub Actions (este último requiere un token con permiso `workflow`).

> Supabase Free **pausa** el proyecto después de 7 días sin actividad. Con uso normal no pasa; si te preocupa, un cron diario (GitHub Actions) que haga un `select` lo mantiene despierto. Tampoco tiene backups automáticos: usá **Exportar** de vez en cuando.

### Datos iniciales de la planilla

Los datos reales (nombres y teléfonos de huéspedes) **no se versionan**. `src/data/seed.json` y `supabase/seed.sql` están en `.gitignore`; solo se versionan los scripts que los generan.

El contenido inicial se importó de `~/Desktop/deptos.xlsx` con `scripts/import_xlsx.py`:

```bash
python3 scripts/import_xlsx.py /Users/andres/Desktop/deptos.xlsx
```

El script agrupa las filas-noche de la planilla en reservas, junta las noches contiguas del mismo huesped (por ejemplo Lorena: 31/12 + 1 y 2/1) y convierte las tarifas en reglas por rango. **No se cargó ninguna cotización inicial**: hay que cargar la primera desde el panel USD.

Para pasarlas a Supabase, el mismo JSON se convierte en SQL:

```bash
python3 scripts/make_seed_sql.py
```

Eso escribe `supabase/seed.sql`, listo para pegar en **SQL Editor**. Es idempotente: no borra nada y saltea los ids que ya existen.

> El seed real solo se empaqueta en `npm run dev` (o con `SEED=1`): en el build de producción queda afuera. Antes de publicar, `npm run check:seed` verifica que `dist/` no contenga nombres ni teléfonos.

> La hoja Sur tiene, al final del bloque de febrero, tres filas con días 1, 2 y 3 repetidos (parecen un intento de extender a marzo). Se ignoran en la importación. Si eran marzo, se pueden cargar como excepción de tarifa o avisar para ajustar el script.

## Modelo

- `Reserva`: huesped, canal (`whatsapp | airbnb | booking`), contacto, teléfono, check-in, check-out, notas y pagos.
- `Pago`: ítem suelto de una reserva (seña, saldo). En la nube vive en su propia tabla, con borrado en cascada.
- `Noche`: se deriva del rango; ninguna se guarda por separado.
- `Tarifa`: regla por rango + excepción por fecha, en pesos. `precio(fecha) = excepción ?? regla`.
- `Cotización`: `{ fecha, pesosPorDólar }`, vigente desde esa fecha.
- `Comisiones`: porcentaje global de Airbnb y de Booking; se suman arriba del neto. WhatsApp no aplica.
- `Desglose`: calculado, nunca guardado. Se recalcula si cambia una tarifa o una cotización.
- `Pagado` y `Resta cobrar`: se calculan por reserva.

Los totales generales de la planilla quedaron fuera de esta versión.

## Stack

React + TypeScript + Vite. Persistencia local con `idb` y, en modo nube, Supabase (Postgres + Auth + Realtime). Deploy estático en GitHub Pages. Sin backend propio.
