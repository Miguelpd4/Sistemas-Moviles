-- Plan de redes · visitas a la web por red (utm_source), sin datos personales.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- 1 · Sin sesión (rol anon) se apunta la visita
set local role anon;
select lives_ok($$ select public.track_visit('aaaaaaaa-0000-4000-8000-000000000001', 'TikTok', '/') $$,
  'un visitante sin sesión apunta su visita');

-- 2 · La misma persona, red y día cuenta una vez
select public.track_visit('aaaaaaaa-0000-4000-8000-000000000001', 'tiktok', '/c/ABCD2345');
-- 3 · Una red desconocida cuenta como «otro»
select public.track_visit('aaaaaaaa-0000-4000-8000-000000000002', 'facebook', '/');
select public.track_visit('aaaaaaaa-0000-4000-8000-000000000003', 'instagram', '/');

-- 4 · Nadie lee la tabla desde la app
select throws_ok($$ select count(*) from public.web_visits $$, '42501', null, 'la app no lee las visitas');
-- 5 · Ni las cifras
select throws_ok($$ select * from public.visit_stats('2026-01-01') $$, '42501', null, 'la app no lee las cifras');
reset role;

select is((select count(*)::int from public.web_visits where visitor = 'aaaaaaaa-0000-4000-8000-000000000001'), 1,
  'la misma persona, red y día cuenta una vez');
select is((select source from public.web_visits where visitor = 'aaaaaaaa-0000-4000-8000-000000000002'), 'otro',
  'una red desconocida cuenta como otro');
select is((select people::int from public.visit_stats('2026-01-01') where source = 'tiktok'), 1,
  'las cifras cuentan personas por red');
select is((select first_path from public.web_visits where visitor = 'aaaaaaaa-0000-4000-8000-000000000001'), '/',
  'se guarda la primera página');

select * from finish();
rollback;
