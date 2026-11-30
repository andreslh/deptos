-- Esquema inicial de "Alquileres Sur / Norte".
-- Se aplica solo si el repo está conectado en Supabase → Integrations → GitHub,
-- o se puede pegar entero en SQL Editor → New query → Run.
-- Se puede correr más de una vez: usa IF NOT EXISTS / ON CONFLICT.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table if not exists public.reservations (
  id text primary key,
  department text not null check (department in ('sur', 'norte')),
  guest_name text not null default '',
  channel text not null check (channel in ('whatsapp', 'airbnb', 'booking')),
  contact_name text not null default '',
  phone text not null default '',
  check_in date not null,
  check_out date not null,
  notes text not null default '',
  created_at date not null default current_date
);

create table if not exists public.payments (
  id text primary key,
  reservation_id text not null references public.reservations (id) on delete cascade,
  amount numeric not null,
  date date not null,
  note text
);

create index if not exists payments_reservation_id_idx
  on public.payments (reservation_id);

create table if not exists public.price_rules (
  id text primary key,
  department text not null check (department in ('sur', 'norte')),
  label text not null default '',
  from_date date not null,
  to_date date not null,
  price numeric not null
);

create table if not exists public.price_overrides (
  id text primary key,
  department text not null check (department in ('sur', 'norte')),
  date date not null,
  price numeric not null,
  unique (department, date)
);

create table if not exists public.exchange_rates (
  id text primary key,
  date date not null,
  rate numeric not null
);

create table if not exists public.settings (
  id smallint primary key default 1 check (id = 1),
  airbnb_commission numeric not null default 0.15,
  booking_commission numeric not null default 0.15
);

insert into public.settings (id)
values (1)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Seguridad: RLS. La anon key es pública; esto es lo que protege los datos.
-- Todo usuario logueado puede leer y escribir (son 1 o 2 personas de confianza).
-- Además, desactivá "Allow new users to sign up" en Authentication → Providers.
-- ---------------------------------------------------------------------------

alter table public.reservations enable row level security;
alter table public.payments enable row level security;
alter table public.price_rules enable row level security;
alter table public.price_overrides enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.settings enable row level security;

drop policy if exists "authenticated access" on public.reservations;
drop policy if exists "authenticated access" on public.payments;
drop policy if exists "authenticated access" on public.price_rules;
drop policy if exists "authenticated access" on public.price_overrides;
drop policy if exists "authenticated access" on public.exchange_rates;
drop policy if exists "authenticated access" on public.settings;

create policy "authenticated access" on public.reservations
  for all to authenticated using (true) with check (true);
create policy "authenticated access" on public.payments
  for all to authenticated using (true) with check (true);
create policy "authenticated access" on public.price_rules
  for all to authenticated using (true) with check (true);
create policy "authenticated access" on public.price_overrides
  for all to authenticated using (true) with check (true);
create policy "authenticated access" on public.exchange_rates
  for all to authenticated using (true) with check (true);
create policy "authenticated access" on public.settings
  for all to authenticated using (true) with check (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.reservations, public.payments, public.price_rules,
     public.price_overrides, public.exchange_rates, public.settings
  to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: para que un cambio en el teléfono aparezca en la compu.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'reservations', 'payments', 'price_rules',
    'price_overrides', 'exchange_rates', 'settings'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
