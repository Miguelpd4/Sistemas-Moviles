-- #77 · Modo demo: solo el conductor, con destino, y el viaje queda marcado como demostración.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create function pg_temp.como(p_uid uuid, p_anon boolean default true) returns void
language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'is_anonymous', p_anon)::text, true);
end $$;

insert into auth.users (id, email, is_anonymous, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.com', false, '{"display_name": "Ana"}'),
  ('22222222-2222-2222-2222-222222222222', null, true, '{}');
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'DEMO2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
grant all on viaje to authenticated;

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('DEMO2345', 'Bea', 'preset', 'avatar-02', 2::smallint);

-- 1 · Un viaje normal no es de demostración
select is((select is_demo from public.sessions where id = (select id from viaje)), false, 'por defecto no es demostración');

-- 2 · Sin destino no hay demostración
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select throws_ok($$ select public.start_demo_trip((select id from viaje), 1.5, 37.88, -4.78) $$,
  'P0001', 'NO_DESTINATION', 'sin destino no se puede hacer la demostración');

-- 3 · Solo el conductor
select public.set_destination((select id from viaje), 'Córdoba', 37.89, -4.77);
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.start_demo_trip((select id from viaje), 1.5, 37.88, -4.78) $$,
  'P0001', 'NOT_HOST', 'un pasajero no empieza la demostración');

-- 4-5 · El conductor la empieza: el viaje está en curso y marcado
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.start_demo_trip((select id from viaje), 1.5, 37.88, -4.78);
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select is((select status from public.sessions where id = (select id from viaje)), 'en_curso', 'la demostración está en curso');
select is((select is_demo from public.sessions where id = (select id from viaje)), true, 'todos ven que es una demostración');

-- 6 · No se puede marcar a mano
update public.sessions set is_demo = false where id = (select id from viaje);
select is((select is_demo from public.sessions where id = (select id from viaje)), true, 'nadie lo cambia desde la app');

select * from finish();
rollback;
