-- «Adivina la canción» por género: la ronda sale de las canciones que manda el móvil, la solución
-- es secreta y no se repite en el viaje.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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
  ('44444444-4444-4444-4444-444444444444', null, true, '{}');
insert into public.cars (id, owner_id, name, nfc_code, consumption_l_100km, fuel_type, seats) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Ibiza', 'GENE2345', 6.5, 'diesel', 5);
create temp table viaje (id uuid);
create temp table ronda (n serial, id uuid);
create temp table pistas (j jsonb);
grant all on viaje, ronda, pistas to authenticated;
grant usage on sequence ronda_n_seq to authenticated;
insert into pistas values ('[
  {"trackId": "aaaaaaaaaa1", "title": "Columbia", "artist": "Quevedo", "durationMs": 200000},
  {"trackId": "aaaaaaaaaa2", "title": "Despechá", "artist": "Rosalía", "durationMs": 160000},
  {"trackId": "aaaaaaaaaa3", "title": "La Bachata", "artist": "Manuel Turizo", "durationMs": 190000},
  {"trackId": "aaaaaaaaaa4", "title": "Provenza", "artist": "Karol G", "durationMs": 210000},
  {"trackId": "aaaaaaaaaa5", "title": "Tití Me Preguntó", "artist": "Bad Bunny", "durationMs": 240000},
  {"trackId": "malo", "title": "No vale", "artist": "Nadie", "durationMs": 200000},
  {"trackId": "aaaaaaaaaa6", "title": "Mezcla de una hora", "artist": "Mixes", "durationMs": 3600000}
]');

select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
insert into viaje select public.start_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.join_session('GENE2345', 'Bea', 'preset', 'avatar-02', 2::smallint);

-- 1 · Con menos de 4 canciones válidas no hay ronda
select throws_ok($$ select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón',
  '[{"trackId": "aaaaaaaaaa1", "title": "Columbia", "durationMs": 200000}, {"trackId": "malo", "title": "x", "durationMs": 200000}]') $$,
  'P0001', 'NOT_ENOUGH_SONGS', 'hacen falta 4 canciones válidas');

-- 2 · Un género raro no vale
select throws_ok($$ select public.start_genre_quiz((select id from viaje), 'Reggaetón; drop', 'x', (select j from pistas)) $$,
  'P0001', 'INVALID_OPTION', 'el género tiene que ser un identificador');

-- 3-5 · Bea empieza una ronda de reggaetón: 4 opciones y se sabe el género
insert into ronda (id) select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas));
select is((select jsonb_array_length(payload -> 'options') from public.game_rounds where id = (select id from ronda where n = 1)), 4,
  'cuatro opciones');
select is((select payload ->> 'mode' || ':' || (payload ->> 'genreLabel') from public.game_rounds where id = (select id from ronda where n = 1)),
  'genero:Reggaetón', 'la ronda dice el modo y el género');
select ok((select bool_and(o ->> 'id' in ('aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3', 'aaaaaaaaaa4', 'aaaaaaaaaa5'))
    from public.game_rounds r, jsonb_array_elements(r.payload -> 'options') o where r.id = (select id from ronda where n = 1)),
  'las opciones son solo canciones válidas');

-- 6 · Mientras dura, Bea no ve la solución
select is((select count(*)::int from public.game_round_secrets where round_id = (select id from ronda where n = 1)), 0,
  'la solución es secreta');

-- 7 · El conductor sí la lee para ponerla, y está entre las opciones
select pg_temp.como('11111111-1111-1111-1111-111111111111', false);
select ok((select public.get_song_clip((select id from ronda where n = 1)) ->> 'trackId' in (
    select o ->> 'id' from public.game_rounds r, jsonb_array_elements(r.payload -> 'options') o where r.id = (select id from ronda where n = 1))),
  'el conductor recibe una de las opciones para ponerla');

-- 8 · Cinco rondas seguidas: cinco canciones distintas
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select public.close_round((select id from ronda where n = 1));
insert into ronda (id) select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas));
select public.close_round((select id from ronda where n = 2));
insert into ronda (id) select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas));
select public.close_round((select id from ronda where n = 3));
insert into ronda (id) select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas));
select public.close_round((select id from ronda where n = 4));
insert into ronda (id) select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas));
reset role;
select is((select count(distinct solution ->> 'trackId')::int from public.game_round_secrets where round_id in (select id from ronda)), 5,
  'no se repite la canción mientras queden nuevas');

-- 9 · Alguien de fuera no empieza rondas
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.start_genre_quiz((select id from viaje), 'reggaeton', 'Reggaetón', (select j from pistas)) $$,
  'P0001', 'NOT_MEMBER', 'alguien de fuera no juega');

select * from finish();
rollback;
