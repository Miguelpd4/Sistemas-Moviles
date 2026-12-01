-- Juegos musicales con 10 segundos: en «Adivina la canción» y en «¿Quién la ha puesto?» suenan 10 s
-- de la canción en el Modo conductor (la cola se para mientras dura la partida) y solo se puede
-- responder mientras suenan. Cuando de verdad empieza a sonar, el móvil del conductor lo avisa
-- (song_clip_started) y desde ahí hay 10 s. Quien acierta antes suma más: de 100 puntos al instante
-- a 50 en el último segundo (como speedPoints en src/lib/games/adivinaCancion.ts).
-- Sin tablas nuevas: game_rounds, game_round_secrets y game_answers con sus políticas RLS.

-- «¿Quién la ha puesto?»: como en 20261118170327_quien_la_puso.sql, pero como la música se para
-- durante la partida, cada ronda elige al azar una canción del viaje que aún no haya salido en este
-- juego (la que suena, una que ya sonó o una de la cola), y la solución guarda la canción y un
-- segundo al azar para poner el fragmento de 10 s.
create or replace function public.start_guess_who(p_session_id uuid, p_seconds integer default 20)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_song public.music_queue;
  v_options jsonb;
  v_low integer;
  v_high integer;
  v_position integer;
  v_id uuid;
begin
  if not public.is_member(p_session_id) then raise exception 'NOT_MEMBER'; end if;
  if exists (select 1 from public.sessions where id = p_session_id and status = 'finalizada') then
    raise exception 'TRIP_ALREADY_ENDED';
  end if;
  select q.* into v_song from public.music_queue q
    where q.session_id = p_session_id and q.source = 'youtube'
      and not exists (select 1 from public.game_rounds r where r.session_id = p_session_id
        and r.game = 'quien_la_puso' and r.payload ->> 'queueId' = q.id::text)
    order by (q.status = 'sonando') desc, random() limit 1;
  if not found then raise exception 'NO_SONGS_LEFT'; end if;

  select jsonb_agg(jsonb_build_object('id', m.user_id, 'label', m.display_name,
      'avatarKind', m.avatar_kind, 'avatarValue', m.avatar_value) order by m.seat nulls first, m.joined_at)
    into v_options
    from public.session_members m where m.session_id = p_session_id and m.status = 'dentro';
  if jsonb_array_length(coalesce(v_options, '[]'::jsonb)) < 3 then raise exception 'NOT_ENOUGH_PLAYERS'; end if;

  -- Un segundo al azar lejos del principio y del final (como en start_song_quiz).
  v_low := least(30000, v_song.duration_ms / 4);
  v_high := greatest(v_low, v_song.duration_ms - 15000);
  v_position := v_low + floor(random() * (v_high - v_low))::integer;

  insert into public.game_rounds (session_id, game, payload, created_by, ends_at)
    values (p_session_id, 'quien_la_puso',
      jsonb_build_object('queueId', v_song.id, 'title', v_song.title, 'artist', v_song.artist,
        'albumArtUrl', v_song.album_art_url, 'options', v_options, 'clipSeconds', 10),
      auth.uid(), now() + make_interval(secs => least(greatest(p_seconds, 15), 60)))
    returning id into v_id;
  insert into public.game_round_secrets (round_id, solution)
    values (v_id, jsonb_build_object('option', v_song.added_by, 'trackId', v_song.track_id, 'positionMs', v_position));
  return v_id;
exception
  when unique_violation then raise exception 'GAME_IN_PROGRESS';
end; $$;

-- Solo el conductor, y solo con la ronda activa: qué canción poner y desde qué segundo (ahora
-- también en «¿Quién la ha puesto?»).
create or replace function public.get_song_clip(p_round_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_round public.game_rounds;
  v_solution jsonb;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if not public.is_host(v_round.session_id) then raise exception 'NOT_HOST'; end if;
  if v_round.game not in ('adivina_cancion', 'quien_la_puso') or v_round.status <> 'activa' then
    raise exception 'ROUND_CLOSED';
  end if;
  select solution into v_solution from public.game_round_secrets where round_id = p_round_id;
  if v_solution ->> 'trackId' is null then raise exception 'ROUND_CLOSED'; end if;
  return jsonb_build_object('trackId', v_solution ->> 'trackId', 'positionMs', (v_solution ->> 'positionMs')::integer,
    'clipMs', coalesce((v_round.payload ->> 'clipSeconds')::integer, 10) * 1000);
end; $$;

-- El fragmento ya suena en el Modo conductor: desde ahora hay 10 s para responder.
create function public.song_clip_started(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round public.game_rounds;
begin
  select * into v_round from public.game_rounds where id = p_round_id for update;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if not public.is_host(v_round.session_id) then raise exception 'NOT_HOST'; end if;
  if v_round.game not in ('adivina_cancion', 'quien_la_puso') or v_round.status <> 'activa' then return; end if;
  if v_round.payload ? 'clipStartedAt' then return; end if;
  update public.game_rounds
    set payload = payload || jsonb_build_object('clipStartedAt', now()),
        ends_at = now() + make_interval(secs => coalesce((payload ->> 'clipSeconds')::integer, 10))
    where id = p_round_id;
end; $$;

-- submit_answer: igual que en 20261129155253_kilometro_de_oro.sql, pero en los juegos musicales
-- solo se responde con el fragmento sonando.
create or replace function public.submit_answer(p_round_id uuid, p_answer jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round public.game_rounds;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_round.status <> 'activa' or (v_round.ends_at is not null and now() > v_round.ends_at + interval '2 seconds') then
    raise exception 'ROUND_CLOSED';
  end if;
  if v_round.game in ('matriculas', 'bingo', 'llegada') then raise exception 'WRONG_GAME'; end if;
  if v_round.game in ('adivina_cancion', 'quien_la_puso') and not (v_round.payload ? 'clipStartedAt') then
    raise exception 'CLIP_NOT_STARTED';
  end if;
  if v_round.game = 'trivial' and not exists (
      select 1 from jsonb_array_elements(coalesce(v_round.payload -> 'options', '[]'::jsonb)) as o
      where o ->> 'id' = p_answer ->> 'option') then
    raise exception 'INVALID_OPTION';
  end if;
  if v_round.game = 'quien_la_puso' and exists (select 1 from public.game_round_secrets
      where round_id = p_round_id and solution ->> 'option' = auth.uid()::text) then
    raise exception 'OWN_SONG';
  end if;
  if v_round.game = 'dj' then
    if public.dj_phase(p_round_id) <> 'votando' then raise exception 'VOTING_NOT_OPEN'; end if;
    if not exists (select 1 from public.music_queue
        where dj_round_id = p_round_id and id::text = p_answer ->> 'option') then
      raise exception 'INVALID_OPTION';
    end if;
    if exists (select 1 from public.music_queue
        where dj_round_id = p_round_id and id::text = p_answer ->> 'option' and added_by = auth.uid()) then
      raise exception 'OWN_SONG';
    end if;
  end if;
  insert into public.game_answers (round_id, user_id, answer) values (p_round_id, auth.uid(), p_answer)
    on conflict (round_id, user_id) do update set answer = excluded.answer, created_at = now();
end; $$;

-- reveal_round: igual que en 20261129161010_salir_juego.sql, pero en los juegos musicales los
-- puntos van por rapidez (100 al instante, 50 en el segundo 10; cambiar de respuesta cuenta desde
-- el último cambio).
create or replace function public.reveal_round(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.game_rounds;
  v_members integer;
  v_answers integer;
  v_start timestamptz;
begin
  select * into v_round from public.game_rounds where id = p_round_id for update;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_round.status <> 'activa' then return; end if;
  if v_round.game = 'llegada' then
    if not public.is_admin(v_round.session_id) then raise exception 'NOT_ADMIN'; end if;
    if now() < v_round.ends_at then raise exception 'TOO_EARLY'; end if;
    perform public.finish_arrival(p_round_id);
    return;
  end if;
  if v_round.game = 'dj' and public.dj_phase(p_round_id) <> 'votando' then raise exception 'TOO_EARLY'; end if;
  select count(*) into v_members from public.session_members m
    where m.session_id = v_round.session_id and m.status = 'dentro' and m.role <> 'conductor'
      and not (v_round.game = 'quien_la_puso' and exists (select 1 from public.game_round_secrets s
        where s.round_id = p_round_id and s.solution ->> 'option' = m.user_id::text));
  select count(*) into v_answers from (
    select user_id from public.game_answers where round_id = p_round_id
    union
    select user_id from public.game_round_exits where round_id = p_round_id
  ) t;
  -- Puede revelar un administrador, quien la creó, o cualquiera si se acabó el tiempo o ya respondieron todos
  if not (public.is_admin(v_round.session_id) or v_round.created_by = auth.uid()
      or (v_round.ends_at is not null and now() >= v_round.ends_at) or v_answers >= greatest(v_members, 1)) then
    raise exception 'TOO_EARLY';
  end if;

  update public.game_rounds set status = 'revelada' where id = p_round_id;

  if v_round.game in ('adivina_cancion', 'quien_la_puso') then
    -- Por rapidez: 100 puntos al instante y 5 menos por segundo, hasta 50, a quien acierta.
    v_start := coalesce((v_round.payload ->> 'clipStartedAt')::timestamptz, v_round.created_at);
    update public.game_answers a
      set points = case when a.answer ->> 'option' = s.solution ->> 'option'
        then greatest(50, least(100, round(100 - 5 * greatest(0, extract(epoch from (a.created_at - v_start))))))::integer
        else 0 end
      from public.game_round_secrets s
      where s.round_id = p_round_id and a.round_id = p_round_id;
  elsif v_round.game = 'trivial' then
    -- 100 puntos a quien acierta la opción de la solución
    update public.game_answers a
      set points = case when a.answer ->> 'option' = s.solution ->> 'option' then 100 else 0 end
      from public.game_round_secrets s
      where s.round_id = p_round_id and a.round_id = p_round_id;
  elsif v_round.game = 'probable' then
    -- 10 puntos a quien votó a la persona más votada (todas si hay empate)
    update public.game_answers set points = 10
      where round_id = p_round_id and answer ->> 'option' in (
        select answer ->> 'option' from public.game_answers where round_id = p_round_id
        group by 1 having count(*) = (
          select max(c) from (select count(*) as c from public.game_answers
            where round_id = p_round_id group by answer ->> 'option') t));
  elsif v_round.game = 'dj' then
    -- 50 puntos al DJ de la canción más votada; se guardan en su fila de respuestas (o en una nueva)
    insert into public.game_answers (round_id, user_id, answer, points)
      select p_round_id, q.added_by, '{}'::jsonb, 50
      from public.music_queue q
      where q.dj_round_id = p_round_id and q.id::text in (
        select answer ->> 'option' from public.game_answers where round_id = p_round_id
        group by 1 having count(*) = (
          select max(c) from (select count(*) as c from public.game_answers
            where round_id = p_round_id and answer ? 'option' group by answer ->> 'option') t))
    on conflict (round_id, user_id) do update set points = 50;
  end if;
  -- 'bingo' y 'matriculas' se puntúan con sus propias RPC
end; $$;

revoke execute on function public.song_clip_started(uuid) from public, anon;
grant execute on function public.song_clip_started(uuid) to authenticated;
