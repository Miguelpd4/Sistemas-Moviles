-- Reparto por tramos: cada uno paga la gasolina de los km que fue en el coche, y el peaje lo pagan
-- los que iban cuando se apuntó. Mismo caso que src/lib/__tests__/stretches.test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.como(p_uid uuid, p_anon boolean default true) returns void
language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'is_anonymous', p_anon)::text, true);
end $$;

insert into auth.users (id, email, is_anonymous, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.com', false, '{"display_name": "Ana"}'),
  ('22222222-2222-2222-2222-222222222222', null, true, '{}'),
  ('33333333-3333-3333-3333-333333333333', null, true, '{}'),
  ('44444444-4444-4444-4444-444444444444', null, true, '{}');
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'TRAM2345', 6.5, 'diesel', 5);

create temp table viaje (id uuid);
grant all on viaje to authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('TRAM2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select public.join_session('TRAM2345', 'Dani', 'preset', 'avatar-04', 4::smallint);
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('TRAM2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.start_trip((select id from viaje), 1.54, 37.88, -4.78);
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select public.leave_session((select id from viaje));

-- Una hora de viaje hacia el norte, un punto por minuto (unos 1000 m por tramo).
-- Ana y Carlos van todo el viaje, Dani se baja a los 15 min y Bea se sube a los 30.
reset role;
update public.sessions set started_at = now() - interval '60 minutes' where id = (select id from viaje);
update public.session_members set joined_at = now() - interval '61 minutes' where session_id = (select id from viaje);
update public.session_members set joined_at = now() - interval '30 minutes'
  where session_id = (select id from viaje) and user_id = '22222222-2222-2222-2222-222222222222';
update public.session_members set left_at = now() - interval '45 minutes'
  where session_id = (select id from viaje) and user_id = '44444444-4444-4444-4444-444444444444';
insert into public.trip_points (session_id, lat, lon, accuracy_m, recorded_at)
  select (select id from viaje), 37.88 + i * 0.009, -4.78, 10, now() - interval '60 minutes' + make_interval(mins => i)
  from generate_series(0, 60) as i;
-- Un punto con mala precisión, que no cuenta.
insert into public.trip_points (session_id, lat, lon, accuracy_m, recorded_at)
  values ((select id from viaje), 40, 0, 900, now() - interval '50 minutes 30 seconds');
-- Carlos paga un peaje de 3 € a los 10 min: lo pagan Ana, Carlos y Dani (Bea aún no iba).
insert into public.expenses (session_id, paid_by, kind, description, amount_cents, created_at)
  values ((select id from viaje), '33333333-3333-3333-3333-333333333333', 'peaje', 'AP-4', 300,
    now() - interval '50 minutes');

-- 1 · Las piezas del reparto no se llaman desde la app
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select throws_ok($$ select * from public.trip_stretch_weights((select id from viaje)) $$, '42501', null,
  'trip_stretch_weights no se puede llamar desde la app');

-- 60 km a 6,5 L/100 km y 1,54 €/L = 6,01 €.
-- Pesos: Ana y Carlos 22,5, Bea 10 y Dani 5 de 60 → 2,25 + 2,25 + 1,00 + 0,50 (más el céntimo que sobra).
select public.end_trip((select id from viaje), 60000, 38.42, -4.78);

reset role;
-- 2 · Bea se subió a mitad: 30 km a tres → 1,00 €, sin peaje
select is((select amount_cents from public.payments where session_id = (select id from viaje)
    and from_user = '22222222-2222-2222-2222-222222222222'), 100, 'Bea solo paga sus km: 1,00 €');
-- 3 · Dani se bajó a los 15 min: 0,50 € de gasolina + 1,00 € del peaje
select is((select amount_cents from public.payments where session_id = (select id from viaje)
    and from_user = '44444444-4444-4444-4444-444444444444'), 150, 'Dani paga sus km y su parte del peaje');
-- 4 · Carlos pagó el peaje: 2,25 € de gasolina + 1,00 € de peaje − 3 € → unos 0,25 €
select ok((select amount_cents from public.payments where session_id = (select id from viaje)
    and from_user = '33333333-3333-3333-3333-333333333333') between 25 and 26, 'Carlos paga la diferencia');
-- 5 · Todo va a Ana, que puso la gasolina
select is((select count(*)::int from public.payments where session_id = (select id from viaje)
    and to_user = '11111111-1111-1111-1111-111111111111'), 3, 'tres pagos, todos a Ana');
-- 6 · La suma cuadra: lo que cobra Ana es lo que pagó menos su parte
select ok((select sum(amount_cents) from public.payments where session_id = (select id from viaje)) between 275 and 276,
  'Ana cobra 6,01 € menos su parte (2,25 € o 2,26 €) y el euro del peaje');

-- 7 · Los pesos van en proporción a los km de cada uno
select is((select round((weight / (select sum(weight) from public.trip_stretch_weights((select id from viaje))))::numeric, 4)
    from public.trip_stretch_weights((select id from viaje)) where user_id = '22222222-2222-2222-2222-222222222222'),
  0.1667, 'Bea lleva 10 de 60 partes');

-- 8 · Sin puntos GPS, como antes: a partes iguales
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'León', 'SINP2345', 6.5, 'diesel', 5);
create temp table otro (id uuid);
grant all on otro to authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into otro select public.start_session('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('SINP2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.start_trip((select id from otro), 1.54, 37.88, -4.78);
select public.end_trip((select id from otro), 100000, 37.9, -4.8);
reset role;
select is((select amount_cents from public.payments where session_id = (select id from otro)), 500,
  'sin GPS, 10,01 € entre dos: Bea paga 5,00 €');

select * from finish();
rollback;
