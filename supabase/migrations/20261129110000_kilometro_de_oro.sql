-- #76 · «Kilómetro de oro»: cada uno apuesta a qué hora llegaréis y gana quien más se acerque.
-- Las apuestas se cierran a los 5 min; la ronda sigue abierta todo el viaje sin bloquear los demás
-- juegos y se resuelve con «Hemos llegado» (conductor o copiloto) o al finalizar el viaje.
-- Sin tablas nuevas: usa game_rounds, game_round_secrets y game_answers con sus políticas RLS.
-- Mismas reglas que src/lib/games/llegada.ts (con pruebas en Jest).

alter table public.game_rounds drop constraint game_rounds_game_check;
alter table public.game_rounds add constraint game_rounds_game_check check (game in
  ('probable', 'trivial', 'bingo', 'adivina_cancion', 'quien_la_puso', 'dj', 'matriculas', 'llegada'));

-- Dura todo el viaje: como los turnos de DJ, no cuenta como juego «de pantalla».
drop index public.game_rounds_un_juego_activo;
create unique index game_rounds_un_juego_activo on public.game_rounds (session_id)
  where status = 'activa' and game not in ('dj', 'llegada');

-- Empieza la apuesta con la hora que propone el mapa. Hace falta destino.
create function public.start_arrival(p_session_id uuid, p_eta timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_id uuid;
begin
  if not public.is_member(p_session_id) then raise exception 'NOT_MEMBER'; end if;
  select * into v_session from public.sessions where id = p_session_id;
  if v_session.status = 'finalizada' then raise exception 'TRIP_ALREADY_ENDED'; end if;
  if v_session.destination_name is null then raise exception 'NO_DESTINATION'; end if;
  if p_eta is null or p_eta < now() - interval '1 minute' or p_eta > now() + interval '24 hours' then
    raise exception 'INVALID_ETA';
  end if;
  insert into public.game_rounds (session_id, game, payload, created_by, ends_at)
    values (p_session_id, 'llegada',
      jsonb_build_object('etaAt', p_eta, 'destination', v_session.destination_name),
      auth.uid(), now() + interval '300 seconds')
    returning id into v_id;
  return v_id;
exception
  when unique_violation then raise exception 'GAME_IN_PROGRESS';
end; $$;

-- Apostar (o cambiar la apuesta) mientras siguen abiertas: una hora de aquí a 24 h.
create function public.bet_arrival(p_round_id uuid, p_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round public.game_rounds;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_round.game <> 'llegada' then raise exception 'WRONG_GAME'; end if;
  if v_round.status <> 'activa' or now() > v_round.ends_at + interval '2 seconds' then raise exception 'ROUND_CLOSED'; end if;
  if p_at is null or p_at < now() - interval '1 minute' or p_at > now() + interval '24 hours' then
    raise exception 'INVALID_BET';
  end if;
  insert into public.game_answers (round_id, user_id, answer) values (p_round_id, auth.uid(), jsonb_build_object('at', p_at))
    on conflict (round_id, user_id) do update set answer = excluded.answer, created_at = now();
end; $$;

-- Resuelve la apuesta con la hora de ahora: 100, 60 y 30 puntos por cercanía (los empates
-- comparten puesto, como rankArrival). Solo la llaman reveal_round y end_trip.
create function public.finish_arrival(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.game_rounds set status = 'revelada' where id = p_round_id and game = 'llegada' and status = 'activa';
  if not found then return; end if;
  insert into public.game_round_secrets (round_id, solution) values (p_round_id, jsonb_build_object('at', now()))
    on conflict (round_id) do update set solution = excluded.solution;
  update public.game_answers a set points = r.points
    from (
      select g.user_id,
        case rank() over (order by abs(extract(epoch from ((g.answer ->> 'at')::timestamptz - now()))))
          when 1 then 100 when 2 then 60 when 3 then 30 else 0 end as points
      from public.game_answers g where g.round_id = p_round_id
    ) r
    where a.round_id = p_round_id and a.user_id = r.user_id;
end; $$;

-- submit_answer: el Kilómetro de oro solo va por bet_arrival. El resto, igual que en 20261122145301_bingo.sql.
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

-- reveal_round: el Kilómetro de oro lo resuelve el conductor o el copiloto al llegar, con las
-- apuestas ya cerradas. El resto, igual que en 20261118172404_turnos_dj.sql.
create or replace function public.reveal_round(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.game_rounds;
  v_members integer;
  v_answers integer;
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
  select count(*) into v_answers from public.game_answers where round_id = p_round_id;
  -- Puede revelar un administrador, quien la creó, o cualquiera si se acabó el tiempo o ya respondieron todos
  if not (public.is_admin(v_round.session_id) or v_round.created_by = auth.uid()
      or (v_round.ends_at is not null and now() >= v_round.ends_at) or v_answers >= greatest(v_members, 1)) then
    raise exception 'TOO_EARLY';
  end if;

  update public.game_rounds set status = 'revelada' where id = p_round_id;

  if v_round.game in ('trivial', 'adivina_cancion', 'quien_la_puso') then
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

-- end_trip: igual que en 20261122102051_reparto.sql, pero antes de cerrar las rondas resuelve el
-- Kilómetro de oro con la hora de llegada, para que cuente en el ranking.
create or replace function public.end_trip(p_session_id uuid, p_distance_m integer, p_lat double precision, p_lon double precision)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round uuid;
begin
  if not public.is_host(p_session_id) then raise exception 'NOT_HOST'; end if;
  update public.sessions set status = 'finalizada', ended_at = now()
    where id = p_session_id and status in ('abierta', 'en_curso');
  if not found then raise exception 'TRIP_ALREADY_ENDED'; end if;
  update public.trip_metrics m
    set distance_m = greatest(m.distance_m, coalesce(p_distance_m, 0)),
        duration_s = coalesce(extract(epoch from (now() - s.started_at))::integer, 0),
        end_lat = p_lat, end_lon = p_lon, updated_at = now()
    from public.sessions s
    where m.session_id = p_session_id and s.id = p_session_id;
  update public.music_queue set status = 'reproducida', ended_at = now()
    where session_id = p_session_id and status = 'sonando';
  for v_round in select id from public.game_rounds
      where session_id = p_session_id and game = 'llegada' and status = 'activa' loop
    perform public.finish_arrival(v_round);
  end loop;
  update public.game_rounds set status = 'cerrada'
    where session_id = p_session_id and status <> 'cerrada';
  perform public.settle_trip(p_session_id);
end; $$;

revoke execute on function public.start_arrival(uuid, timestamptz) from public, anon;
revoke execute on function public.bet_arrival(uuid, timestamptz) from public, anon;
revoke execute on function public.finish_arrival(uuid) from public, anon, authenticated;
grant execute on function public.start_arrival(uuid, timestamptz) to authenticated;
grant execute on function public.bet_arrival(uuid, timestamptz) to authenticated;
