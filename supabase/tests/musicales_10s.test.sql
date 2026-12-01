-- Juegos musicales con 10 s: se responde solo con el fragmento sonando y acertar antes da más puntos.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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
  ('55555555-5555-5555-5555-555555555555', null, true, '{}');
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'MUSI2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
create temp table ronda (n int, id uuid);
grant all on viaje, ronda to authenticated;

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('MUSI2345', 'Bea', 'preset', 'avatar-02', 2::smallint);
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.join_session('MUSI2345', 'Carlos', 'preset', 'avatar-03', 3::smallint);
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select public.join_session('MUSI2345', 'Eva', 'preset', 'avatar-05', 4::smallint);

-- Una canción de Carlos sonando.
reset role;
insert into public.music_queue (session_id, source, track_id, title, artist, duration_ms, added_by, status, started_at)
  values ((select id from viaje), 'youtube', 'aaaaaaaaaa1', 'Columbia', 'Quevedo', 200000,
    '33333333-3333-3333-3333-333333333333', 'sonando', now());

-- Bea empieza «¿Quién la ha puesto?»
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select 1, public.start_guess_who((select id from viaje), 20);

-- 1 · Antes de que suene no se responde
select throws_ok($$ select public.submit_answer((select id from ronda where n = 1), '{"option": "33333333-3333-3333-3333-333333333333"}') $$,
  'P0001', 'CLIP_NOT_STARTED', 'antes de que suene no se responde');

-- 2 · Solo el conductor dice que ya suena
select throws_ok($$ select public.song_clip_started((select id from ronda where n = 1)) $$,
  'P0001', 'NOT_HOST', 'un pasajero no dice que ya suena');

-- 3 · El conductor recibe el fragmento de la canción que sonaba
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select is((select public.get_song_clip((select id from ronda where n = 1)) ->> 'trackId'), 'aaaaaaaaaa1',
  'el fragmento es de la canción que sonaba');

-- 4 · Al sonar, quedan 10 s
select public.song_clip_started((select id from ronda where n = 1));
reset role;
select is((select extract(epoch from (ends_at - (payload ->> 'clipStartedAt')::timestamptz))::int from public.game_rounds
    where id = (select id from ronda where n = 1)), 10, 'hay 10 s desde que suena');

-- Bea acierta al segundo 2 y Eva al 8; Carlos no responde (la canción es suya).
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.submit_answer((select id from ronda where n = 1), '{"option": "33333333-3333-3333-3333-333333333333"}');
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select public.submit_answer((select id from ronda where n = 1), '{"option": "33333333-3333-3333-3333-333333333333"}');
reset role;
update public.game_answers set created_at = (select (payload ->> 'clipStartedAt')::timestamptz + interval '2 seconds'
    from public.game_rounds where id = (select id from ronda where n = 1))
  where round_id = (select id from ronda where n = 1) and user_id = '22222222-2222-2222-2222-222222222222';
update public.game_answers set created_at = (select (payload ->> 'clipStartedAt')::timestamptz + interval '8 seconds'
    from public.game_rounds where id = (select id from ronda where n = 1))
  where round_id = (select id from ronda where n = 1) and user_id = '55555555-5555-5555-5555-555555555555';

-- 5-6 · Quien acierta antes suma más
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.reveal_round((select id from ronda where n = 1));
reset role;
select is((select points from public.game_answers where round_id = (select id from ronda where n = 1)
    and user_id = '22222222-2222-2222-2222-222222222222'), 90, 'Bea, al segundo 2: 90 puntos');
select is((select points from public.game_answers where round_id = (select id from ronda where n = 1)
    and user_id = '55555555-5555-5555-5555-555555555555'), 60, 'Eva, al segundo 8: 60 puntos');

-- 7 · Volver a marcar que suena no alarga el tiempo
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.close_round((select id from ronda where n = 1));
reset role;
insert into public.music_queue (session_id, source, track_id, title, artist, duration_ms, added_by, status)
  values ((select id from viaje), 'youtube', 'aaaaaaaaaa2', 'Despechá', 'Rosalía', 160000, '22222222-2222-2222-2222-222222222222', 'reproducida'),
         ((select id from viaje), 'youtube', 'aaaaaaaaaa3', 'Provenza', 'Karol G', 210000, '55555555-5555-5555-5555-555555555555', 'reproducida');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into ronda select 2, public.start_song_quiz((select id from viaje), 25);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.song_clip_started((select id from ronda where n = 2));
reset role;
update public.game_rounds set payload = jsonb_set(payload, '{clipStartedAt}', to_jsonb(now() - interval '5 seconds')),
  ends_at = now() + interval '5 seconds' where id = (select id from ronda where n = 2);
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select public.song_clip_started((select id from ronda where n = 2));
reset role;
select is((select extract(epoch from (ends_at - now()))::int from public.game_rounds where id = (select id from ronda where n = 2)), 5,
  'decir otra vez que suena no da más tiempo');

-- 8 · En «Adivina la canción», una respuesta mala no puntúa
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select public.submit_answer((select id from ronda where n = 2), '{"option": "no-es"}');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.reveal_round((select id from ronda where n = 2));
reset role;
select is((select points from public.game_answers where round_id = (select id from ronda where n = 2)
    and user_id = '33333333-3333-3333-3333-333333333333'), 0, 'fallar no da puntos');

-- 9 · El trivial sigue dando 100 por acertar
select is((select prosrc like '%then 100 else 0 end%' from pg_proc where proname = 'reveal_round'), true,
  'el trivial no cambia');

-- 10 · Con la ronda ya revelada, decir que suena no hace nada
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select lives_ok($$ select public.song_clip_started((select id from ronda where n = 2)) $$,
  'con la ronda revelada no pasa nada');

select * from finish();
rollback;
