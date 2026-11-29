-- Salir de un juego: cualquiera puede dejar una partida en marcha (y volver mientras siga), y quien
-- la empezó (o el conductor o el copiloto) puede terminarla cuando quiera (close_round, que ya lo
-- permitía). Quien sale no cuenta para «ya han respondido todos».
-- Tabla nueva con RLS: game_round_exits (quién ha salido de cada ronda). Solo escriben las RPC.

create table public.game_round_exits (
  round_id uuid not null references public.game_rounds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (round_id, user_id)
);
create index game_round_exits_por_usuario on public.game_round_exits (user_id);
alter table public.game_round_exits enable row level security;
create policy "ver quién ha salido" on public.game_round_exits for select to authenticated
  using (exists (select 1 from public.game_rounds r where r.id = round_id and public.is_member(r.session_id)));
-- Sin políticas de insert/update/delete: solo leave_round y rejoin_round.

-- Salir de una ronda activa. En los juegos de votar (y en el Kilómetro de oro) se quita la respuesta
-- de quien sale; en el bingo y las matrículas se queda con los puntos que ya había ganado.
create function public.leave_round(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round public.game_rounds;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_round.status <> 'activa' then return; end if;
  insert into public.game_round_exits (round_id, user_id) values (p_round_id, auth.uid())
    on conflict (round_id, user_id) do nothing;
  if v_round.game in ('probable', 'trivial', 'adivina_cancion', 'quien_la_puso', 'llegada') then
    delete from public.game_answers where round_id = p_round_id and user_id = auth.uid();
  end if;
end; $$;

-- Volver a una ronda que sigue activa.
create function public.rejoin_round(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_round public.game_rounds;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or not public.is_member(v_round.session_id) then raise exception 'NOT_MEMBER'; end if;
  if v_round.status <> 'activa' then raise exception 'ROUND_CLOSED'; end if;
  delete from public.game_round_exits where round_id = p_round_id and user_id = auth.uid();
end; $$;

-- reveal_round: igual que en 20261129155253_kilometro_de_oro.sql, pero quien ha salido cuenta como
-- si ya hubiera respondido (si responden todos los demás, se revela sin esperar al tiempo).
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

revoke execute on function public.leave_round(uuid) from public, anon;
revoke execute on function public.rejoin_round(uuid) from public, anon;
grant execute on function public.leave_round(uuid) to authenticated;
grant execute on function public.rejoin_round(uuid) to authenticated;
