-- «Adivina la canción» con canciones famosas por género: además de jugar con las canciones del
-- viaje (start_song_quiz), se elige un género y el móvil que empieza la ronda manda unas cuantas
-- canciones de ese género sacadas de YouTube (youtube-search). Aquí se escoge la buena al azar
-- entre las que aún no han salido en el viaje, 3 opciones falsas y un segundo al azar para los 10 s.
-- Sin tablas nuevas: game_rounds, game_round_secrets (la solución, que solo lee el conductor con
-- get_song_clip mientras dura la ronda) y game_answers, con sus políticas RLS.

create function public.start_genre_quiz(p_session_id uuid, p_genre text, p_genre_label text, p_tracks jsonb,
  p_seconds integer default 25)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_tracks jsonb;
  v_answer jsonb;
  v_options jsonb;
  v_duration integer;
  v_low integer;
  v_high integer;
  v_position integer;
  v_id uuid;
begin
  if not public.is_member(p_session_id) then raise exception 'NOT_MEMBER'; end if;
  if exists (select 1 from public.sessions where id = p_session_id and status = 'finalizada') then
    raise exception 'TRIP_ALREADY_ENDED';
  end if;
  if p_genre is null or p_genre !~ '^[a-z0-9_]{1,30}$' then raise exception 'INVALID_OPTION'; end if;

  -- Solo canciones con forma de vídeo de YouTube, título y duración normal; sin repetir y como mucho 12.
  select coalesce(jsonb_agg(x.t), '[]'::jsonb) into v_tracks from (
    select distinct on (e ->> 'trackId')
      jsonb_build_object('trackId', e ->> 'trackId', 'title', left(trim(e ->> 'title'), 120),
        'artist', left(trim(coalesce(e ->> 'artist', '')), 120), 'durationMs', (e ->> 'durationMs')::integer) as t
    from jsonb_array_elements(case when jsonb_typeof(p_tracks) = 'array' then p_tracks else '[]'::jsonb end) as e
    where (e ->> 'trackId') ~ '^[A-Za-z0-9_-]{11}$'
      and trim(coalesce(e ->> 'title', '')) <> ''
      and (e ->> 'durationMs') ~ '^[0-9]{1,7}$'
      and (e ->> 'durationMs')::integer between 60000 and 900000
    order by e ->> 'trackId'
    limit 12
  ) x;
  if jsonb_array_length(v_tracks) < 4 then raise exception 'NOT_ENOUGH_SONGS'; end if;

  -- La buena: una que no haya sido ya la solución en este viaje (si todas salieron, cualquiera).
  select t into v_answer from jsonb_array_elements(v_tracks) as t
    where not exists (select 1 from public.game_rounds r join public.game_round_secrets s on s.round_id = r.id
      where r.session_id = p_session_id and r.game = 'adivina_cancion' and s.solution ->> 'trackId' = t ->> 'trackId')
    order by random() limit 1;
  if v_answer is null then
    select t into v_answer from jsonb_array_elements(v_tracks) as t order by random() limit 1;
  end if;

  -- Opciones: la buena y 3 más, desordenadas. El id de cada opción es el vídeo de YouTube.
  select jsonb_agg(jsonb_build_object('id', y.t ->> 'trackId', 'label', y.t ->> 'title', 'detail', y.t ->> 'artist') order by random())
    into v_options
    from (
      select v_answer as t
      union all
      (select t from jsonb_array_elements(v_tracks) as t where t ->> 'trackId' <> v_answer ->> 'trackId' order by random() limit 3)
    ) y;

  -- Un segundo al azar lejos del principio y del final (como en start_song_quiz).
  v_duration := (v_answer ->> 'durationMs')::integer;
  v_low := least(30000, v_duration / 4);
  v_high := greatest(v_low, v_duration - 15000);
  v_position := v_low + floor(random() * (v_high - v_low))::integer;

  insert into public.game_rounds (session_id, game, payload, created_by, ends_at)
    values (p_session_id, 'adivina_cancion',
      jsonb_build_object('options', v_options, 'clipSeconds', 10, 'mode', 'genero', 'genre', p_genre,
        'genreLabel', left(coalesce(p_genre_label, p_genre), 40)),
      auth.uid(), now() + make_interval(secs => least(greatest(p_seconds, 15), 60)))
    returning id into v_id;
  insert into public.game_round_secrets (round_id, solution)
    values (v_id, jsonb_build_object('option', v_answer ->> 'trackId', 'trackId', v_answer ->> 'trackId',
      'positionMs', v_position));
  return v_id;
exception
  when unique_violation then raise exception 'GAME_IN_PROGRESS';
end; $$;

revoke execute on function public.start_genre_quiz(uuid, text, text, jsonb, integer) from public, anon;
grant execute on function public.start_genre_quiz(uuid, text, text, jsonb, integer) to authenticated;
