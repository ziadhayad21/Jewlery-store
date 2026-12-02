-- Aurelia Jewelry: database schema (run once in the Supabase SQL editor)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz default now()
);
create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null,
  cat text not null check (cat in ('Rings','Necklaces','Bracelets','Earrings')),
  price numeric not null check (price > 0),
  stock int not null default 0 check (stock >= 0),
  descr text default '',
  img text default '',
  color text default '#e9d8b8',
  best boolean default false,
  created_at timestamptz default now()
);
create sequence if not exists public.order_seq start 1001;
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  order_no text unique not null,
  user_id uuid references auth.users(id) on delete set null,
  name text not null, phone text not null, email text,
  city text not null, area text not null, addr text not null, notes text,
  status text not null default 'Pending' check (status in ('Pending','Confirmed','Shipped','Delivered','Cancelled')),
  sub numeric not null, ship numeric not null, total numeric not null,
  created_at timestamptz default now()
);
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  name text not null, price numeric not null, qty int not null check (qty > 0)
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- new auth user -> profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- row level security
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "products read all" on public.products;
create policy "products read all" on public.products for select using (true);
drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "orders read own or admin" on public.orders;
create policy "orders read own or admin" on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "items read own or admin" on public.order_items;
create policy "items read own or admin" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

-- place an order: prices and stock are checked on the server, never trusted from the browser
create or replace function public.place_order(p_customer jsonb, p_items jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_no text; v_id bigint; v_sub numeric := 0; v_ship numeric; v_total numeric;
  it jsonb; pr public.products%rowtype;
begin
  if jsonb_array_length(p_items) = 0 then raise exception 'Bag is empty'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.products where id = (it->>'id')::bigint for update;
    if not found then raise exception 'Product not found'; end if;
    if (it->>'qty')::int < 1 or pr.stock < (it->>'qty')::int then raise exception 'Not enough stock for %', pr.name; end if;
    v_sub := v_sub + pr.price * (it->>'qty')::int;
  end loop;
  v_ship := case when v_sub >= 2000 then 0 else 60 end;
  v_total := v_sub + v_ship;
  v_no := 'AUR-' || nextval('public.order_seq');
  insert into public.orders (order_no, user_id, name, phone, email, city, area, addr, notes, sub, ship, total)
  values (v_no, auth.uid(), p_customer->>'name', p_customer->>'phone', nullif(p_customer->>'email',''), p_customer->>'city',
          p_customer->>'area', p_customer->>'addr', p_customer->>'notes', v_sub, v_ship, v_total) returning id into v_id;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.products where id = (it->>'id')::bigint;
    insert into public.order_items (order_id, product_id, name, price, qty) values (v_id, pr.id, pr.name, pr.price, (it->>'qty')::int);
    update public.products set stock = stock - (it->>'qty')::int where id = pr.id;
  end loop;
  return v_no;
end $$;

-- public order tracking: needs the order number AND the phone used on the order
create or replace function public.track_order(p_no text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where order_no = upper(trim(p_no)) and regexp_replace(phone,'\D','','g') = regexp_replace(p_phone,'\D','','g');
  if not found then return null; end if;
  return jsonb_build_object('order_no', o.order_no, 'status', o.status, 'name', o.name, 'addr', o.addr, 'area', o.area, 'city', o.city,
    'ship', o.ship, 'total', o.total, 'created_at', o.created_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'price', i.price, 'qty', i.qty)), '[]'::jsonb) from public.order_items i where i.order_id = o.id));
end $$;

-- admin: change order status (cancel puts stock back)
create or replace function public.admin_set_status(p_order bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; i record;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.status = p_status then return; end if;
  if p_status = 'Cancelled' then
    for i in select * from public.order_items where order_id = o.id loop
      update public.products set stock = stock + i.qty where id = i.product_id; end loop;
  elsif o.status = 'Cancelled' then
    for i in select * from public.order_items where order_id = o.id loop
      update public.products set stock = stock - i.qty where id = i.product_id; end loop;
  end if;
  update public.orders set status = p_status where id = o.id;
end $$;

revoke all on function public.place_order(jsonb,jsonb) from public; grant execute on function public.place_order(jsonb,jsonb) to anon, authenticated;
revoke all on function public.track_order(text,text) from public; grant execute on function public.track_order(text,text) to anon, authenticated;
revoke all on function public.admin_set_status(bigint,text) from public; grant execute on function public.admin_set_status(bigint,text) to authenticated;
