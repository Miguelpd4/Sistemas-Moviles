-- Salas de juego: antes de empezar un juego de la pestaña Juegos se abre una sala, se une quien
-- quiera y quien la abrió (o el conductor o el copiloto) pulsa «Iniciar juego». Solo juegan los de la
-- sala: solo ellos responden y «ya han respondido todos» cuenta solo a ellos. Las rondas se enlazan
-- solas con su sala (trigger), así no cambia ninguna RPC que crea rondas.
-- Tabla nueva con RLS: game_lobbies (la sala, sus opciones y quién juega). Solo escriben las RPC.

create table public.game_lobbies (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  game text not null check (game in ('probable', 'trivial', 'bingo', 'adivina_cancion', 'quien_la_puso', 'matriculas')),
  -- Opciones del juego (por ejemplo el modo y el género de «Adivina la canción»).
  options jsonb not null default '{}'::jsonb check (octet_length(options::text) <= 500),
  players uuid[] not null default '{}',
  created_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'abierta' check (status in ('abierta', 'jugando', 'cerrada')),
  created_at timestamptz not null default now()
);
-- Una sala abierta (o jugando) por viaje a la vez.
create unique index game_lobbies_una_a_la_vez on public.game_lobbies (session_id) where status in ('abierta', 'jugando');
create index game_lobbies_por_creador on public.game_lobbies (created_by);
alter table public.game_lobbies enable row level security;
create policy "ver salas del viaje" on public.game_lobbies for select to authenticated using (public.is_member(session_id));
-- Sin políticas de insert/update/delete: solo open_lobby, join_lobby, leave_lobby, start_lobby y close_lobby.
alter publication supabase_realtime add table public.game_lobbies;

alter table public.game_rounds add column lobby_id uuid references public.game_lobbies (id) on delete set null;
create index game_rounds_por_sala on public.game_rounds (lobby_id);

-- Cada ronda nueva de un juego con sala se enlaza con la sala que está jugando a ese juego.
create function public.link_round_lobby()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.lobby_id is null then
    select l.id into new.lobby_id from public.game_lobbies l
      where l.session_id = new.session_id and l.game = new.game and l.status = 'jugando' limit 1;
  end if;
  return new;
end; $$;
create trigger game_rounds_link_lobby before insert on public.game_rounds
  for each row execute function public.link_round_lobby();

-- Abre la sala de un juego. Quien la abre ya está dentro (salvo el conductor, que no juega).
create function public.open_lobby(p_session_id uuid, p_game text, p_options jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_member(p_session_id) then raise exception 'NOT_MEMBER'; end if;
  if exists (select 1 from public.sessions where id = p_session_id and status = 'finalizada') then
    raise exception 'TRIP_ALREADY_ENDED';
  end if;
  if p_game is null or p_game not in ('probable', 'trivial', 'bingo', 'adivina_cancion', 'quien_la_puso', 'matriculas') then
    raise exception 'WRONG_GAME';
  end if;
  if exists (select 1 from public.game_rounds where session_id = p_session_id and status = 'activa'
      and game not in ('dj', 'llegada')) then
    raise exception 'GAME_IN_PROGRESS';
  end if;
  insert into public.game_lobbies (session_id, game, options, players, created_by)
    values (p_session_id, p_game, coalesce(p_options, '{}'::jsonb),
      case when public.is_host(p_session_id) then '{}'::uuid[] else array[auth.uid()] end, auth.uid())
    returning id into v_id;
  return v_id;
exception
  when unique_violation then raise exception 'LOBBY_OPEN';
  when check_violation then raise exception 'INVALID_OPTION';
end; $$;

-- Unirse a la sala (antes de empezar o con el juego ya en marcha). El conductor conduce: no juega.
create function public.join_lobby(p_lobby_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lobby public.game_lobbies;
begin
  select * into v_lobby from public.game_lobbies where id = p_lobby_id for update;
  if not found or not public.is_member(v_lobby.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_lobby.status = 'cerrada' then raise exception 'LOBBY_CLOSED'; end if;
  if public.is_host(v_lobby.session_id) then raise exception 'DRIVER_CANT_PLAY'; end if;
  if not (auth.uid() = any (v_lobby.players)) then
    update public.game_lobbies set players = array_append(players, auth.uid()) where id = p_lobby_id;
  end if;
end; $$;

-- Salir de la sala. Si se queda vacía antes de empezar, se cierra.
create function public.leave_lobby(p_lobby_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lobby public.game_lobbies;
begin
  select * into v_lobby from public.game_lobbies where id = p_lobby_id for update;
  if not found or not public.is_member(v_lobby.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_lobby.status = 'cerrada' then return; end if;
  update public.game_lobbies set players = array_remove(players, auth.uid()),
      status = case when status = 'abierta' and cardinality(array_remove(players, auth.uid())) = 0
        and created_by = auth.uid() then 'cerrada' else status end
    where id = p_lobby_id;
end; $$;

-- «Iniciar juego»: quien abrió la sala, el conductor o el copiloto. Hace falta alguien dentro.
create function public.start_lobby(p_lobby_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lobby public.game_lobbies;
begin
  select * into v_lobby from public.game_lobbies where id = p_lobby_id for update;
  if not found or not public.is_member(v_lobby.session_id) then raise exception 'NOT_MEMBER'; end if;
  if not (v_lobby.created_by = auth.uid() or public.is_admin(v_lobby.session_id)) then raise exception 'NOT_ADMIN'; end if;
  if v_lobby.status <> 'abierta' then raise exception 'LOBBY_CLOSED'; end if;
  if cardinality(v_lobby.players) = 0 then raise exception 'NOT_ENOUGH_PLAYERS'; end if;
  update public.game_lobbies set status = 'jugando' where id = p_lobby_id;
end; $$;

-- Cerrar la sala (y su ronda si queda alguna): quien la abrió, el conductor o el copiloto.
create function public.close_lobby(p_lobby_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lobby public.game_lobbies;
begin
  select * into v_lobby from public.game_lobbies where id = p_lobby_id for update;
  if not found or not public.is_member(v_lobby.session_id) then raise exception 'NOT_MEMBER'; end if;
  if not (v_lobby.created_by = auth.uid() or public.is_admin(v_lobby.session_id)) then raise exception 'NOT_ADMIN'; end if;
  update public.game_rounds set status = 'cerrada' where lobby_id = p_lobby_id and status <> 'cerrada';
  update public.game_lobbies set status = 'cerrada' where id = p_lobby_id;
end; $$;

-- submit_answer: igual que en 20261201113232_musicales_10s.sql, pero si la ronda es de una sala,
-- solo responden los que están en ella.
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
  if v_round.lobby_id is not null and not exists (select 1 from public.game_lobbies l
      where l.id = v_round.lobby_id and auth.uid() = any (l.players)) then
    raise exception 'NOT_IN_GAME';
  end if;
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

-- reveal_round: igual que en 20261201113232_musicales_10s.sql, pero si la ronda es de una sala,
-- «ya han respondido todos» cuenta solo a los que están en ella.
create or replace function public.reveal_round(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.game_rounds;
  v_players uuid[];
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
  select players into v_players from public.game_lobbies where id = v_round.lobby_id;
  select count(*) into v_members from public.session_members m
    where m.session_id = v_round.session_id and m.status = 'dentro' and m.role <> 'conductor'
      and (v_players is null or m.user_id = any (v_players))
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

revoke execute on function public.link_round_lobby() from public, anon, authenticated;
revoke execute on function public.open_lobby(uuid, text, jsonb) from public, anon;
revoke execute on function public.join_lobby(uuid) from public, anon;
revoke execute on function public.leave_lobby(uuid) from public, anon;
revoke execute on function public.start_lobby(uuid) from public, anon;
revoke execute on function public.close_lobby(uuid) from public, anon;
grant execute on function public.open_lobby(uuid, text, jsonb) to authenticated;
grant execute on function public.join_lobby(uuid) to authenticated;
grant execute on function public.leave_lobby(uuid) to authenticated;
grant execute on function public.start_lobby(uuid) to authenticated;
grant execute on function public.close_lobby(uuid) to authenticated;
