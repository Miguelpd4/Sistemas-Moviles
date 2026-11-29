-- Salir de un juego y terminarlo: cualquiera sale (y vuelve) y quien lo empezó lo termina cuando quiera.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'SALE2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
create temp table ronda (n int, id uuid);
grant all on viaje, ronda to authenticated;

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('SALE2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('SALE2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);

-- Bea empieza un «¿Quién es más probable?» de 30 s
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select 1, public.create_round((select id from viaje), 'probable',
  '{"options": [{"id": "22222222-2222-2222-2222-222222222222", "label": "Bea"}]}', null, 30);

-- 1-2 · Carlos vota y sale: su voto se quita y queda apuntado que salió
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.submit_answer((select id from ronda where n = 1), '{"option": "22222222-2222-2222-2222-222222222222"}');
select public.leave_round((select id from ronda where n = 1));
select is((select count(*)::int from public.game_answers where round_id = (select id from ronda where n = 1)), 0,
  'al salir se quita su voto');
select is((select count(*)::int from public.game_round_exits where round_id = (select id from ronda where n = 1)), 1,
  'queda apuntado que ha salido');

-- 3-4 · Los del coche ven quién ha salido; alguien de fuera no
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.game_round_exits), 1, 'Bea ve que Carlos ha salido');
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.game_round_exits), 0, 'alguien de fuera no lo ve');

-- 5 · Nadie se apunta a mano como salido
select throws_ok($$ insert into public.game_round_exits (round_id, user_id)
  values ((select id from ronda where n = 1), '44444444-4444-4444-4444-444444444444') $$,
  '42501', null, 'solo se sale con la RPC');

-- 6 · Quien ha salido cuenta como si hubiera respondido: con el voto de Bea ya se puede revelar
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.submit_answer((select id from ronda where n = 1), '{"option": "22222222-2222-2222-2222-222222222222"}');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.reveal_round((select id from ronda where n = 1)) $$,
  'con todos los demás respondidos se revela sin esperar');

-- 7 · Volver: en otra ronda, Carlos sale y vuelve
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.close_round((select id from ronda where n = 1));
insert into ronda select 2, public.create_round((select id from viaje), 'probable', '{"options": []}', null, 30);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.leave_round((select id from ronda where n = 2));
select public.rejoin_round((select id from ronda where n = 2));
select is((select count(*)::int from public.game_round_exits where round_id = (select id from ronda where n = 2)), 0,
  'puede volver mientras siga la partida');

-- 8 · Un pasajero que no la empezó no la termina
select public.close_round((select id from ronda where n = 2));
reset role;
select is((select status from public.game_rounds where id = (select id from ronda where n = 2)), 'activa',
  'Carlos no puede terminar la partida de Bea');

-- 9 · Quien la empezó la termina cuando quiera, aunque esté a medias
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.close_round((select id from ronda where n = 2));
reset role;
select is((select status from public.game_rounds where id = (select id from ronda where n = 2)), 'cerrada',
  'Bea termina su partida a medias');

-- 10-11 · Con la partida terminada ya no se vuelve; salir no hace nada
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.rejoin_round((select id from ronda where n = 2)) $$,
  'P0001', 'ROUND_CLOSED', 'a una partida terminada no se vuelve');
select lives_ok($$ select public.leave_round((select id from ronda where n = 2)) $$,
  'salir de una partida terminada no da error');

select * from finish();
rollback;
