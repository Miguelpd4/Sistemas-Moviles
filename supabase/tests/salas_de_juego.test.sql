-- Salas de juego: se abre la sala, se une quien quiere, se inicia y solo juegan los de dentro.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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
  ('44444444-4444-4444-4444-444444444444', null, true, '{}'),
  ('55555555-5555-5555-5555-555555555555', null, true, '{}');
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'SALA2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
create temp table sala (id uuid);
create temp table ronda (id uuid);
grant all on viaje, sala, ronda to authenticated;

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('SALA2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('SALA2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select public.join_session('SALA2345', 'Eva', 'preset', 'avatar-05', 4::smallint);

-- 1 · Bea abre la sala de «¿Quién es más probable…?» y ya está dentro
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into sala select public.open_lobby((select id from viaje), 'probable', '{}');
select is((select players from public.game_lobbies where id = (select id from sala)),
  array['22222222-2222-2222-2222-222222222222']::uuid[], 'quien abre la sala ya está dentro');

-- 2 · Solo una sala a la vez
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.open_lobby((select id from viaje), 'trivial', '{}') $$,
  'P0001', 'LOBBY_OPEN', 'no se abren dos salas a la vez');

-- 3 · Carlos se une; dos veces no cuenta doble
select public.join_lobby((select id from sala));
select public.join_lobby((select id from sala));
select is((select cardinality(players) from public.game_lobbies where id = (select id from sala)), 2, 'Carlos se une una vez');

-- 4 · El conductor no juega
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select throws_ok($$ select public.join_lobby((select id from sala)) $$, 'P0001', 'DRIVER_CANT_PLAY', 'el conductor no se une');

-- 5 · Carlos no puede iniciar: no la abrió ni es copiloto
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.start_lobby((select id from sala)) $$, 'P0001', 'NOT_ADMIN', 'solo quien la abrió la inicia');

-- 6-7 · Bea inicia y la primera ronda queda enlazada con la sala
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.start_lobby((select id from sala));
select is((select status from public.game_lobbies where id = (select id from sala)), 'jugando', 'la sala pasa a jugando');
insert into ronda select public.create_round((select id from viaje), 'probable',
  '{"options": [{"id": "33333333-3333-3333-3333-333333333333", "label": "Carlos"}]}', null, 30);
select is((select lobby_id from public.game_rounds where id = (select id from ronda)), (select id from sala),
  'la ronda es de la sala');

-- 8 · Eva no está en la sala: no responde
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.submit_answer((select id from ronda), '{"option": "33333333-3333-3333-3333-333333333333"}') $$,
  'P0001', 'NOT_IN_GAME', 'quien no está en la sala no responde');

-- 9 · «Ya han respondido todos» cuenta solo a los de la sala: con Bea y Carlos, Carlos ya puede revelar
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.submit_answer((select id from ronda), '{"option": "33333333-3333-3333-3333-333333333333"}');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.submit_answer((select id from ronda), '{"option": "33333333-3333-3333-3333-333333333333"}');
select lives_ok($$ select public.reveal_round((select id from ronda)) $$, 'con los dos de la sala respondidos se revela');

-- 10 · Eva se une a mitad y ya puede jugar la siguiente
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select public.join_lobby((select id from sala));
select is((select cardinality(players) from public.game_lobbies where id = (select id from sala)), 3, 'se puede unir con el juego en marcha');

-- 11-12 · Bea cierra la sala: se cierran también sus rondas
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.close_lobby((select id from sala));
select is((select status from public.game_lobbies where id = (select id from sala)), 'cerrada', 'la sala queda cerrada');
select is((select status from public.game_rounds where id = (select id from ronda)), 'cerrada', 'y su ronda también');

-- 13 · Alguien de fuera no ve ni abre salas
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.game_lobbies), 0, 'alguien de fuera no ve las salas');

select * from finish();
rollback;
