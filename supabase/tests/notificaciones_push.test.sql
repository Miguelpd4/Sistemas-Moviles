-- #36 · Notificaciones push: tokens con RLS y avisos de viaje finalizado, deuda y turno de DJ.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'PUSH2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
create temp table ronda (id uuid);
grant all on viaje, ronda to authenticated;

-- 1 · Cada uno guarda el token de su móvil
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.register_push_token('token-de-bea-0000000000000', 'android');
select is((select count(*)::integer from public.push_tokens), 1, 'Bea ve su móvil');

-- 2 · Nadie ve los móviles de los demás
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.register_push_token('token-de-carlos-00000000000', 'android');
select is((select count(*)::integer from public.push_tokens), 1, 'Carlos solo ve el suyo');

-- 3 · Ni se escriben a mano
select throws_ok($$ insert into public.push_tokens (token, user_id, platform)
  values ('token-falso-000000000000000', '22222222-2222-2222-2222-222222222222', 'android') $$,
  '42501', null, 'no se insertan tokens directamente');

-- 4 · Si el móvil pasa a otra cuenta, el token se va con ella
select public.register_push_token('token-de-bea-0000000000000', 'android');
reset role;
select is((select user_id from public.push_tokens where token = 'token-de-bea-0000000000000'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'el token cambia de dueño');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.register_push_token('token-de-bea-0000000000000', 'android');
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select public.register_push_token('token-de-dani-000000000000', 'android');

-- 5 · Token inválido
select throws_ok($$ select public.register_push_token('corto', 'android') $$, 'P0001', 'INVALID_OPTION', 'token demasiado corto');

-- 6 · La app no lee la cola de avisos
select is((select count(*)::integer from public.push_outbox), 0, 'la cola no se ve desde la app');

-- Viaje: Ana conduce; Bea, Carlos y Dani van detrás
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('PUSH2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('PUSH2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select public.join_session('PUSH2345', 'Dani', 'preset', 'avatar-04', 4::smallint);

-- 7 · Turno de DJ: Bea empieza los turnos y le toca a ella (no se avisa a quien acaba de actuar);
-- cuando elige, se avisa a Carlos
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select public.start_dj_round((select id from viaje));
reset role;
select is((select count(*)::integer from public.push_outbox where kind = 'turno_dj'), 0, 'no se avisa a quien empieza');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.add_dj_song((select id from ronda), 'dQw4w9WgXcQ', 'Canción', 'Artista', null, 200000);
reset role;
select is((select user_id from public.push_outbox where kind = 'turno_dj'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'le toca a Carlos y se le avisa');

-- 8 · Si se salta el turno de Carlos, le toca a Dani (y a Carlos no se le avisa dos veces)
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.skip_dj_turn((select id from ronda));
reset role;
select is((select array_agg(user_id order by id) from public.push_outbox where kind = 'turno_dj'),
  array['33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444']::uuid[], 'luego a Dani');
select is((select url from public.push_outbox where kind = 'turno_dj' limit 1),
  '/sala/' || (select id from viaje) || '/musica', 'el aviso abre Música');

-- 9-11 · Viaje finalizado: cada uno con lo suyo, al final de la transacción
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.start_trip((select id from viaje), 1.54, 37.88, -4.77);
select public.end_trip((select id from viaje), 100000, 37.9, -4.8);
set constraints all immediate;
reset role;
select is((select count(*)::integer from public.push_outbox where kind = 'viaje_finalizado'), 3,
  'avisa a los tres pasajeros con móvil (Ana no tiene token)');
select ok((select body from public.push_outbox where kind = 'viaje_finalizado'
  and user_id = '22222222-2222-2222-2222-222222222222') ~ '^Te toca pagar [0-9]+,[0-9]{2} € a Ana\.',
  'a Bea le dice cuánto paga y a quién');
select is((select url from public.push_outbox where kind = 'viaje_finalizado' limit 1),
  '/resumen/' || (select id from viaje), 'el aviso abre el resumen');

-- 12 · Deuda pendiente: recordatorio a los que deben (pagos de hace más de 20 h), una vez
update public.payments set created_at = now() - interval '2 days' where session_id = (select id from viaje);
select is(public.push_debt_reminders(), 3, 'recuerda la deuda a los tres');
select is(public.push_debt_reminders(), 0, 'y no repite el mismo día');

-- La Edge Function se lleva el lote con los tokens de cada uno (solo service_role)
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select * from public.claim_push_batch(10) $$, '42501', null, 'la app no puede vaciar la cola');

reset role;
select * from finish();
rollback;
