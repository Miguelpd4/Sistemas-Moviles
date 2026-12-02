-- #76 · «Kilómetro de oro» sin destino: hasta ahora, sin destino puesto no se podía empezar y la app
-- no hacía nada visible. Ahora se puede jugar igual («¿A qué hora llegáis?»): quien empieza pone la
-- hora de referencia (la del mapa si hay ruta, o a ojo) y se resuelve con «¡Hemos llegado!» o al
-- finalizar el viaje, como siempre. Sin tablas nuevas.

create or replace function public.start_arrival(p_session_id uuid, p_eta timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_id uuid;
begin
  if not public.is_member(p_session_id) then raise exception 'NOT_MEMBER'; end if;
  select * into v_session from public.sessions where id = p_session_id;
  if v_session.status = 'finalizada' then raise exception 'TRIP_ALREADY_ENDED'; end if;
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

revoke execute on function public.start_arrival(uuid, timestamptz) from public, anon;
grant execute on function public.start_arrival(uuid, timestamptz) to authenticated;
