-- #76 · «Kilómetro de oro»: apuestas a la hora de llegada, que se resuelven al llegar o al finalizar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'KORO2345', 6.5, 'diesel', 5);
create temp table viaje (n int, id uuid);
create temp table ronda (n int, id uuid);
grant all on viaje, ronda to authenticated;

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select 1, public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('KORO2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('KORO2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.start_trip((select id from viaje where n = 1), 1.5, 37.88, -4.78);

-- 1 · Sin destino también se juega: la hora la pone quien empieza (y se cierra para seguir)
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select 0, public.start_arrival((select id from viaje where n = 1), now() + interval '30 minutes');
select is((select payload -> 'destination' from public.game_rounds where id = (select id from ronda where n = 0)),
  'null'::jsonb, 'sin destino también hay Kilómetro de oro');
select public.close_round((select id from ronda where n = 0));

-- 1b · La hora tiene que ser razonable
select throws_ok($$ select public.start_arrival((select id from viaje where n = 1), now() - interval '1 hour') $$,
  'P0001', 'INVALID_ETA', 'no se empieza con una hora ya pasada');

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.set_destination((select id from viaje where n = 1), 'Sevilla', 37.39, -5.98);
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select 1, public.start_arrival((select id from viaje where n = 1), now() + interval '30 minutes');

-- 2 · Uno a la vez
select throws_ok($$ select public.start_arrival((select id from viaje where n = 1), now() + interval '30 minutes') $$,
  'P0001', 'GAME_IN_PROGRESS', 'solo un Kilómetro de oro a la vez');

-- 3 · No bloquea los demás juegos
select lives_ok($$ select public.create_round((select id from viaje where n = 1), 'probable',
  '{"options": []}', null, 30) $$, 'se puede jugar a otra cosa mientras tanto');

-- Apuestas: Carlos a 20 min, Bea a 40 y Ana a 50.
select public.bet_arrival((select id from ronda where n = 1), now() + interval '40 minutes');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.bet_arrival((select id from ronda where n = 1), now() + interval '20 minutes');
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.bet_arrival((select id from ronda where n = 1), now() + interval '50 minutes');

-- 4-5 · Solo por bet_arrival, y con una hora razonable
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.submit_answer((select id from ronda where n = 1), '{"at": "x"}') $$,
  'P0001', 'WRONG_GAME', 'submit_answer no vale para apostar');
select throws_ok($$ select public.bet_arrival((select id from ronda where n = 1), now() + interval '2 days') $$,
  'P0001', 'INVALID_BET', 'no se apuesta a pasado mañana');

-- 6 · Mientras dura, cada uno solo ve su apuesta
select is((select count(*)::int from public.game_answers where round_id = (select id from ronda where n = 1)), 1,
  'Bea solo ve su apuesta');

-- 7-8 · Solo el conductor o el copiloto, y con las apuestas cerradas
select throws_ok($$ select public.reveal_round((select id from ronda where n = 1)) $$,
  'P0001', 'NOT_ADMIN', 'un pasajero no puede decir que habéis llegado');
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select throws_ok($$ select public.reveal_round((select id from ronda where n = 1)) $$,
  'P0001', 'TOO_EARLY', 'con las apuestas abiertas aún no se resuelve');

-- Pasan los 5 minutos de apuestas.
reset role;
update public.game_rounds set ends_at = now() - interval '1 minute' where id = (select id from ronda where n = 1);

-- 9 · Ya no se apuesta
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.bet_arrival((select id from ronda where n = 1), now() + interval '25 minutes') $$,
  'P0001', 'ROUND_CLOSED', 'con las apuestas cerradas no se cambia');

-- 10-11 · «Hemos llegado»: Carlos (20 min) 100, Bea (40) 60 y Ana (50) 30
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.reveal_round((select id from ronda where n = 1));
select is((select string_agg(m.display_name || ':' || a.points, ' ' order by a.points desc)
    from public.game_answers a join public.session_members m on m.user_id = a.user_id and m.session_id = (select id from viaje where n = 1)
    where a.round_id = (select id from ronda where n = 1)),
  'Carlos:100 Bea:60 Ana:30', 'gana quien más se acerca');
select isnt((select solution ->> 'at' from public.game_round_secrets where round_id = (select id from ronda where n = 1)), null,
  'se guarda la hora de llegada');

-- 12-13 · Si nadie pulsa «Hemos llegado», se resuelve al finalizar y cuenta en el ranking
select public.end_trip((select id from viaje where n = 1), 0, null, null);
reset role;
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'León', 'KORB2345', 6.5, 'diesel', 5);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select 2, public.start_session('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('KORB2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.set_destination((select id from viaje where n = 2), 'Málaga', 36.72, -4.42);
insert into ronda select 2, public.start_arrival((select id from viaje where n = 2), now() + interval '1 hour');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.bet_arrival((select id from ronda where n = 2), now() + interval '5 minutes');
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.end_trip((select id from viaje where n = 2), 0, null, null);
reset role;
select isnt((select revealed_at from public.game_rounds where id = (select id from ronda where n = 2)), null,
  'al finalizar se resuelve y cuenta en el ranking');
select is((select points from public.game_answers where round_id = (select id from ronda where n = 2)), 100,
  'Bea, la única que apostó, se lleva 100');

-- 14 · Alguien de fuera no apuesta
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.bet_arrival((select id from ronda where n = 1), now()) $$,
  'P0001', 'NOT_MEMBER', 'alguien de fuera no apuesta');

select * from finish();
rollback;
