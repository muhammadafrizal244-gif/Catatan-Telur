-- Catatan Telur: Supabase schema (run once in the Supabase SQL Editor)
-- Roles: pekerja (worker) and pemilik (owner). Permissions are enforced by the database (RLS).

create extension if not exists pgcrypto;

create type egg_grade as enum ('bagus', 'sedang');
create type expense_cat as enum ('pakan', 'obat', 'gaji', 'lain');
create type app_role as enum ('pekerja', 'pemilik');

-- "Today" in Indonesia (WIB), so late-night/early-morning entries land on the right day
create function today_wib() returns date language sql stable as
$$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- ---------- Tables ----------
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  role app_role not null default 'pekerja',
  created_at timestamptz not null default now()
);

create table houses (
  id smallint primary key,
  name text not null
);
insert into houses values (1, 'Kandang Faris 1'), (2, 'Kandang Faris 2');

create table production_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null default today_wib(),
  house_id smallint not null references houses(id),
  qty_bagus int not null default 0 check (qty_bagus >= 0),
  qty_sedang int not null default 0 check (qty_sedang >= 0),
  qty_rusak int not null default 0 check (qty_rusak >= 0),
  kg_bagus numeric(8,2) not null default 0 check (kg_bagus >= 0),
  kg_sedang numeric(8,2) not null default 0 check (kg_sedang >= 0),
  note text,
  created_by uuid not null default auth.uid() references profiles(id),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index on production_entries (entry_date, house_id);

create table sales (
  id uuid primary key default gen_random_uuid(),
  sale_date date not null default today_wib(),
  buyer text not null,
  grade egg_grade not null,
  kg numeric(8,2) not null check (kg > 0),
  price_per_kg int check (price_per_kg >= 0),
  created_by uuid not null default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);
create index on sales (sale_date);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default today_wib(),
  category expense_cat not null,
  amount bigint not null check (amount > 0),
  note text,
  created_by uuid not null default auth.uid() references profiles(id),
  created_at timestamptz not null default now()
);
create index on expenses (expense_date);

-- ---------- Helpers ----------
create function is_owner() returns boolean language sql stable security definer
set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'pemilik') $$;

-- New auth user -> profile as worker (the owner is promoted manually, see bottom)
create function handle_new_user() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Pekerja'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create function set_edited_at() returns trigger language plpgsql as
$$ begin new.edited_at = now(); return new; end $$;
create trigger production_edited before update on production_entries
  for each row execute function set_edited_at();

-- ---------- Stock (Bagus and Sedang, in kg) ----------
create function stock_kg(g egg_grade) returns numeric language sql stable security definer
set search_path = public as $$
  select coalesce((select sum(case when g = 'bagus' then kg_bagus else kg_sedang end)
                   from production_entries), 0)
       - coalesce((select sum(kg) from sales where grade = g), 0)
$$;

create view stock as
  select 'bagus'::egg_grade as grade, stock_kg('bagus') as kg
  union all
  select 'sedang'::egg_grade, stock_kg('sedang');

-- A sale can never be larger than the stock of that grade
create function check_stock() returns trigger language plpgsql security definer
set search_path = public as $$
declare allowed numeric;
begin
  allowed := stock_kg(new.grade);
  if tg_op = 'UPDATE' and old.grade = new.grade then
    allowed := allowed + old.kg;
  end if;
  if new.kg > allowed then
    raise exception 'Stok tidak cukup';
  end if;
  return new;
end $$;
create trigger sales_check_stock before insert or update on sales
  for each row execute function check_stock();

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table houses enable row level security;
alter table production_entries enable row level security;
alter table sales enable row level security;
alter table expenses enable row level security;

-- profiles: see your own; the owner sees and manages everyone
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or is_owner());
create policy profiles_update on profiles for update to authenticated
  using (is_owner()) with check (is_owner());

-- houses: everyone logged in can read
create policy houses_select on houses for select to authenticated using (true);

-- production: everyone reads and adds; workers edit/delete only their own entries from today; owner edits all
create policy prod_select on production_entries for select to authenticated using (true);
create policy prod_insert on production_entries for insert to authenticated
  with check (created_by = auth.uid());
create policy prod_update on production_entries for update to authenticated
  using (is_owner() or (created_by = auth.uid() and entry_date = today_wib()))
  with check (is_owner() or (created_by = auth.uid() and entry_date = today_wib()));
create policy prod_delete on production_entries for delete to authenticated
  using (is_owner() or (created_by = auth.uid() and entry_date = today_wib()));

-- sales: everyone reads and adds; only the owner edits/deletes
create policy sales_select on sales for select to authenticated using (true);
create policy sales_insert on sales for insert to authenticated
  with check (created_by = auth.uid());
create policy sales_update on sales for update to authenticated
  using (is_owner()) with check (is_owner());
create policy sales_delete on sales for delete to authenticated using (is_owner());

-- expenses: owner only
create policy expenses_all on expenses for all to authenticated
  using (is_owner()) with check (is_owner());

-- Keep anonymous (not logged in) visitors out of everything
revoke all on profiles, houses, production_entries, sales, expenses, stock from anon;
revoke execute on function stock_kg(egg_grade), is_owner() from public, anon;
grant select on stock to authenticated;
grant execute on function stock_kg(egg_grade), is_owner() to authenticated;

-- ---------- After creating the owner account (Authentication > Users), run: ----------
-- update profiles set role = 'pemilik', full_name = 'Nama Pemilik'
-- where id = (select id from auth.users where email = 'pemilik@example.com');
