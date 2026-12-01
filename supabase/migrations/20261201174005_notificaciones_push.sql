-- #36 · Notificaciones push del sistema (llegan con la app cerrada): viaje finalizado, deuda
-- pendiente y turno de DJ.
-- Tablas nuevas con RLS:
--   push_tokens: el token de cada móvil (FCM en Android). Cada uno ve solo los suyos y los guarda o
--     borra con las RPC register_push_token y unregister_push_token.
--   push_outbox: los avisos por mandar. La rellenan los disparadores de esta migración y la vacía
--     la Edge Function send-push (con la clave service_role); la app no la lee.
-- Cada aviso nuevo despierta a send-push con pg_net, y pg_cron la llama además cada 10 min por si
-- alguna vez falla. La deuda se recuerda cada día a las 18:07 UTC (como mucho cada dos días).

create table public.push_tokens (
  token text primary key check (char_length(token) between 20 and 4096),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios', 'web')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_tokens_por_usuario on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
create policy "ver mis móviles" on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
-- Sin insert/update/delete: solo register_push_token y unregister_push_token.

create table public.push_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('viaje_finalizado', 'deuda', 'turno_dj')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 400),
  -- Solo rutas de la app (la Edge Function las manda tal cual y la app las abre al tocar).
  url text not null check (url ~ '^/[A-Za-z0-9/_-]*$'),
  -- Para no avisar dos veces de lo mismo (fin:<viaje>:<usuario>, dj:<ronda>:<usuario>…).
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  attempts integer not null default 0,
  error text
);
create index push_outbox_pendientes on public.push_outbox (id) where sent_at is null;
create index push_outbox_por_usuario on public.push_outbox (user_id, kind, created_at);
alter table public.push_outbox enable row level security;
-- Sin políticas: la app no la toca; la lee y actualiza send-push con service_role.

-- Guardar el token de este móvil. Si el móvil era de otra cuenta (cerró sesión y entró otra), pasa a la nueva.
create function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_token is null or char_length(p_token) not between 20 and 4096 then raise exception 'INVALID_OPTION'; end if;
  if p_platform is null or p_platform not in ('android', 'ios', 'web') then raise exception 'INVALID_OPTION'; end if;
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
    on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end; $$;

-- Dejar de recibir avisos en este móvil (al desactivarlas o al cerrar sesión).
create function public.unregister_push_token(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
end; $$;

-- «4,20 €».
create function public.format_euros(p_cents integer)
returns text language sql immutable set search_path = '' as $$
  select replace(to_char(p_cents / 100.0, 'FM999990.00'), '.', ',') || ' €';
$$;

-- Despierta a send-push (pg_net manda la petición al terminar la transacción). Si pg_net falla,
-- no se rompe lo que creó el aviso: lo recogerá la llamada de pg_cron.
create function public.request_push_flush()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform net.http_post(
      url := 'https://dytieuiyvrsejwvcvirh.supabase.co/functions/v1/send-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  exception when others then
    raise warning 'request_push_flush: %', sqlerrm;
  end;
  return null;
end; $$;
create trigger push_outbox_flush after insert on public.push_outbox
  for each statement execute function public.request_push_flush();

-- Apunta un aviso (solo si esa persona tiene algún móvil con avisos activados).
create function public.enqueue_push(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_dedupe text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_outbox (user_id, kind, title, body, url, dedupe_key)
    select p_user, p_kind, left(p_title, 120), left(p_body, 400), p_url, p_dedupe
    where exists (select 1 from public.push_tokens where user_id = p_user)
    on conflict (dedupe_key) do nothing;
end; $$;

-- 1 · Viaje finalizado: a cada uno lo suyo (lo que paga, lo que le deben o el resumen). Va al
-- final de la transacción de end_trip (disparador diferido) para que ya estén los pagos.
create function public.push_trip_ended()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_owes integer;
  v_owed integer;
  v_creditors integer;
  v_creditor text;
  v_title text;
  v_body text;
begin
  if new.started_at is null then return null; end if; -- Cancelado antes de salir: nada que contar.
  v_title := case when new.destination_name is not null then left('Habéis llegado a ' || new.destination_name, 120)
    else 'Viaje terminado' end;
  for v_user in
    select user_id from public.session_members where session_id = new.id and status = 'dentro'
    union select from_user from public.payments where session_id = new.id
    union select to_user from public.payments where session_id = new.id
  loop
    select coalesce(sum(amount_cents) filter (where from_user = v_user and status = 'pendiente'), 0),
           coalesce(sum(amount_cents) filter (where to_user = v_user and status = 'pendiente'), 0),
           count(distinct to_user) filter (where from_user = v_user and status = 'pendiente')
      into v_owes, v_owed, v_creditors
      from public.payments where session_id = new.id;
    if v_owes > 0 and v_creditors = 1 then
      select coalesce(m.display_name, p.display_name, 'quien cobra') into v_creditor
        from public.payments pay
        left join public.session_members m on m.session_id = pay.session_id and m.user_id = pay.to_user
        left join public.profiles p on p.id = pay.to_user
        where pay.session_id = new.id and pay.from_user = v_user and pay.status = 'pendiente' limit 1;
      v_body := 'Te toca pagar ' || public.format_euros(v_owes) || ' a ' || v_creditor || '. Toca para pagar con PayPal o Bizum.';
    elsif v_owes > 0 then
      v_body := 'Te toca pagar ' || public.format_euros(v_owes) || ' en total. Toca para ver a quién.';
    elsif v_owed > 0 then
      v_body := 'Te deben ' || public.format_euros(v_owed) || '. En el resumen ves quién te ha pagado.';
    else
      v_body := 'Mira el resumen: kilómetros, canción del viaje y quién ha ganado los juegos.';
    end if;
    perform public.enqueue_push(v_user, 'viaje_finalizado', v_title, v_body, '/resumen/' || new.id, 'fin:' || new.id || ':' || v_user);
  end loop;
  return null;
end; $$;
create constraint trigger sessions_push_fin after update of status on public.sessions
  deferrable initially deferred for each row
  when (old.status is distinct from 'finalizada' and new.status = 'finalizada')
  execute function public.push_trip_ended();

-- 2 · Deuda pendiente: un recordatorio a quien debe algo de hace más de 20 h (y menos de 30 días),
-- como mucho cada dos días. Lo llama pg_cron.
create function public.push_debt_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_row record;
  v_count integer := 0;
  v_body text;
begin
  for v_row in
    select pay.from_user, sum(pay.amount_cents)::integer as total, count(*)::integer as n,
           (array_agg(coalesce(m.display_name, p.display_name, 'alguien') order by pay.created_at))[1] as creditor,
           (array_agg(s.destination_name order by pay.created_at))[1] as destination
      from public.payments pay
      join public.sessions s on s.id = pay.session_id
      left join public.session_members m on m.session_id = pay.session_id and m.user_id = pay.to_user
      left join public.profiles p on p.id = pay.to_user
      where pay.status = 'pendiente'
        and pay.created_at between now() - interval '30 days' and now() - interval '20 hours'
      group by pay.from_user
  loop
    if exists (select 1 from public.push_outbox o where o.user_id = v_row.from_user and o.kind = 'deuda'
        and o.created_at > now() - interval '44 hours') then
      continue;
    end if;
    v_body := case when v_row.n = 1
      then 'Debes ' || public.format_euros(v_row.total) || ' a ' || v_row.creditor
        || coalesce(' del viaje a ' || v_row.destination, '') || '. Toca para pagar.'
      else 'Debes ' || public.format_euros(v_row.total) || ' en ' || v_row.n || ' pagos. Toca para pagarlos.' end;
    perform public.enqueue_push(v_row.from_user, 'deuda', 'Tienes pagos pendientes', v_body, '/cuentas',
      'deuda:' || v_row.from_user || ':' || to_char(now(), 'YYYY-MM-DD'));
    v_count := v_count + 1;
  end loop;
  return v_count;
end; $$;

-- 3 · Turno de DJ: a quien le toca elegir canción (no a quien acaba de actuar: ya está en la app).
create function public.push_dj_turn(p_round_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_round public.game_rounds;
  v_turn uuid;
begin
  select * into v_round from public.game_rounds where id = p_round_id;
  if not found or v_round.game <> 'dj' or v_round.status <> 'activa' then return; end if;
  v_turn := public.dj_current_turn(p_round_id);
  if v_turn is null or v_turn = auth.uid() then return; end if;
  perform public.enqueue_push(v_turn, 'turno_dj', '¡Te toca ser DJ!', 'Elige la próxima canción del viaje en Música.',
    '/sala/' || v_round.session_id || '/musica', 'dj:' || p_round_id || ':' || v_turn);
end; $$;

create function public.push_dj_turn_round()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.push_dj_turn(new.id);
  return null;
end; $$;
create trigger game_rounds_push_dj after insert or update of payload on public.game_rounds
  for each row when (new.game = 'dj') execute function public.push_dj_turn_round();

create function public.push_dj_turn_song()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.push_dj_turn(new.dj_round_id);
  return null;
end; $$;
create trigger music_queue_push_dj after insert on public.music_queue
  for each row when (new.dj_round_id is not null) execute function public.push_dj_turn_song();

-- Para send-push (service_role): reserva un lote de avisos pendientes con los móviles de cada uno.
-- skip locked: si hay dos llamadas a la vez, cada una se lleva avisos distintos.
create function public.claim_push_batch(p_limit integer default 100)
returns table (id bigint, user_id uuid, kind text, title text, body text, url text, tokens text[])
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with lote as (
    select o.id from public.push_outbox o
      where o.sent_at is null and o.attempts < 3 and o.created_at > now() - interval '1 day'
        and (o.claimed_at is null or o.claimed_at < now() - interval '2 minutes')
      order by o.id limit greatest(1, least(coalesce(p_limit, 100), 500))
      for update skip locked
  ), marcados as (
    update public.push_outbox o set claimed_at = now(), attempts = o.attempts + 1
      from lote where o.id = lote.id
      returning o.id, o.user_id, o.kind, o.title, o.body, o.url
  )
  select mk.id, mk.user_id, mk.kind, mk.title, mk.body, mk.url,
         coalesce((select array_agg(t.token) from public.push_tokens t where t.user_id = mk.user_id), '{}')
    from marcados mk order by mk.id;
end; $$;

revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
revoke execute on function public.format_euros(integer) from public, anon, authenticated;
revoke execute on function public.request_push_flush() from public, anon, authenticated;
revoke execute on function public.enqueue_push(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.push_trip_ended() from public, anon, authenticated;
revoke execute on function public.push_debt_reminders() from public, anon, authenticated;
revoke execute on function public.push_dj_turn(uuid) from public, anon, authenticated;
revoke execute on function public.push_dj_turn_round() from public, anon, authenticated;
revoke execute on function public.push_dj_turn_song() from public, anon, authenticated;
revoke execute on function public.claim_push_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;

-- Recordatorio diario de deudas y, por si falla pg_net, vaciar la cola cada 10 minutos.
select cron.schedule('push-deudas', '7 18 * * *', $$ select public.push_debt_reminders(); $$);
select cron.schedule(
  'push-cola',
  '*/10 * * * *',
  $$ select net.http_post(
       url := 'https://dytieuiyvrsejwvcvirh.supabase.co/functions/v1/send-push',
       body := '{}'::jsonb,
       headers := '{"Content-Type": "application/json"}'::jsonb
     ) where exists (select 1 from public.push_outbox where sent_at is null and attempts < 3
       and created_at > now() - interval '1 day'); $$
);
