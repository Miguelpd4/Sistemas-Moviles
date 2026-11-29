-- #77 · Modo demo: un viaje de demostración en el que el coche avanza solo por la ruta hasta el
-- destino (lo simula el móvil del conductor y sube los puntos como si fueran del GPS). Así se puede
-- enseñar COPI entero sin coche. El viaje queda marcado para que todos lo sepan (y en el Historial).
-- Sin tablas nuevas: una columna en sessions, que solo escribe la RPC (no hay políticas de update).

alter table public.sessions add column is_demo boolean not null default false;

-- Como start_trip, pero de demostración. Hace falta destino: es hasta donde avanza el coche.
create function public.start_demo_trip(p_session_id uuid, p_fuel_price numeric, p_lat double precision, p_lon double precision)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_host(p_session_id) then raise exception 'NOT_HOST'; end if;
  if not exists (select 1 from public.sessions where id = p_session_id and destination_lat is not null) then
    raise exception 'NO_DESTINATION';
  end if;
  update public.sessions set is_demo = true where id = p_session_id and status = 'abierta';
  perform public.start_trip(p_session_id, p_fuel_price, p_lat, p_lon);
end; $$;

revoke execute on function public.start_demo_trip(uuid, numeric, double precision, double precision) from public, anon;
grant execute on function public.start_demo_trip(uuid, numeric, double precision, double precision) to authenticated;
