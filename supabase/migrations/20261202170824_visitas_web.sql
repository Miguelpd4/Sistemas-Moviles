-- Plan de redes (3–8 dic): cuántas personas llegan a la web desde cada red. Los enlaces de las bios
-- llevan ?utm_source=<red>; la web apunta una visita por persona, red y día. Sin datos personales:
-- solo un identificador al azar que el navegador guarda (no es la cuenta ni la IP).
-- Tabla nueva con RLS: web_visits. Nadie la lee ni la escribe directamente: se apunta con la RPC
-- track_visit (también sin sesión, rol anon) y las cifras salen con visit_stats desde el editor SQL.

create table public.web_visits (
  visitor uuid not null,
  source text not null check (source in ('tiktok', 'instagram', 'linkedin', 'whatsapp', 'qr', 'otro')),
  day date not null default ((now() at time zone 'Europe/Madrid')::date),
  first_path text check (char_length(first_path) <= 200),
  created_at timestamptz not null default now(),
  primary key (visitor, source, day)
);
create index web_visits_por_dia on public.web_visits (day, source);
alter table public.web_visits enable row level security;
-- Sin políticas: solo track_visit (escribe) y visit_stats (lee, para el equipo).
revoke all on public.web_visits from anon, authenticated;

-- Apunta la visita (una por persona, red y día; las repetidas no cuentan).
create function public.track_visit(p_visitor uuid, p_source text, p_path text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_source text := lower(trim(coalesce(p_source, '')));
begin
  if p_visitor is null then return; end if;
  if v_source not in ('tiktok', 'instagram', 'linkedin', 'whatsapp', 'qr') then v_source := 'otro'; end if;
  insert into public.web_visits (visitor, source, first_path)
    values (p_visitor, v_source, left(p_path, 200))
    on conflict do nothing;
end; $$;

-- Cifras por red desde una fecha: personas distintas y visitas (persona y día). Para el editor SQL:
--   select * from public.visit_stats('2026-12-03');
create function public.visit_stats(p_from date default '2026-12-03')
returns table (source text, people bigint, visits bigint)
language sql stable security definer set search_path = '' as $$
  select v.source, count(distinct v.visitor), count(*)
    from public.web_visits v
    where v.day >= p_from
    group by v.source
    order by count(distinct v.visitor) desc;
$$;

revoke execute on function public.track_visit(uuid, text, text) from public;
grant execute on function public.track_visit(uuid, text, text) to anon, authenticated;
revoke execute on function public.visit_stats(date) from public, anon, authenticated;
