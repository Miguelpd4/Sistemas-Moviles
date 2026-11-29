-- Reparto por tramos: la gasolina de cada tramo se reparte entre los que iban en el coche en ese
-- tramo, así quien se sube a mitad de camino (o se baja antes) paga solo los km que fue dentro.
-- Los peajes, el parking y otros gastos se reparten entre los que iban cuando se apuntaron.
-- Sin puntos GPS, la gasolina sigue a partes iguales, como antes.
-- Misma lógica que src/lib/stretches.ts (con pruebas en Jest). Sin tablas nuevas.

-- Distancia entre dos puntos en metros (haversine, como haversineM en src/lib/distance.ts).
create function public.geo_distance_m(p_lat1 double precision, p_lon1 double precision,
  p_lat2 double precision, p_lon2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371008.8 * asin(least(1, sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lon2 - p_lon1) / 2), 2))));
$$;

-- Cuánto fue cada uno en el coche (como stayOf): los que están dentro, desde que entraron (o desde
-- la salida) hasta el final; los que se bajaron después de salir, hasta que se bajaron.
create function public.trip_stays(p_session_id uuid)
returns table (user_id uuid, from_at timestamptz, to_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
         greatest(m.joined_at, coalesce(s.started_at, s.created_at)),
         case when m.status = 'fuera' then least(m.left_at, coalesce(s.ended_at, now()))
              else coalesce(s.ended_at, now()) end
  from public.session_members m
  join public.sessions s on s.id = m.session_id
  where m.session_id = p_session_id
    and (m.status = 'dentro' or (m.status = 'fuera' and m.left_at > coalesce(s.started_at, s.created_at)));
$$;

-- Peso de cada uno (como stretchWeights): metros de cada tramo entre dos puntos GPS seguidos
-- (sin los de precisión peor que 50 m), divididos entre los que iban en su instante medio.
create function public.trip_stretch_weights(p_session_id uuid)
returns table (user_id uuid, weight double precision)
language sql stable security definer set search_path = '' as $$
  with pts as (
    select lat, lon, recorded_at, row_number() over (order by recorded_at, id) as n
    from public.trip_points
    where session_id = p_session_id and (accuracy_m is null or accuracy_m <= 50)
  ),
  segs as (
    select a.n, public.geo_distance_m(a.lat, a.lon, b.lat, b.lon) as len,
           a.recorded_at + (b.recorded_at - a.recorded_at) / 2 as mid
    from pts a join pts b on b.n = a.n + 1
  ),
  inside as (
    select s.n, s.len, st.user_id, count(*) over (partition by s.n) as k
    from segs s
    join public.trip_stays(p_session_id) st on st.from_at <= s.mid and s.mid < st.to_at
    where s.len > 0
  )
  select i.user_id, sum(i.len / i.k) from inside i group by i.user_id;
$$;

-- Reparto del viaje: apunta la gasolina y crea los pagos. Solo la llama end_trip.
create or replace function public.settle_trip(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_distance integer;
  v_fuel integer;
  v_total integer;
  v_users uuid[];
  v_occupants uuid[];
  v_owed integer[];
  v_bal integer[];
  v_weights double precision[];
  v_fracs double precision[];
  v_sum double precision := 0;
  v_exact double precision;
  v_given integer := 0;
  v_best integer;
  v_inside uuid[];
  v_expense record;
  v_n integer;
  v_k integer;
  v_base integer;
  v_rest integer;
  v_pos integer;
  v_seen integer;
  v_d integer;
  v_c integer;
  v_amount integer;
begin
  select * into v_session from public.sessions where id = p_session_id;
  if not found or exists (select 1 from public.payments where session_id = p_session_id) then return; end if;

  -- Gasolina: km × (L/100 km) / 100 × €/L, en céntimos (igual que fuelCostCents). La paga el conductor.
  select distance_m into v_distance from public.trip_metrics where session_id = p_session_id;
  if v_session.started_at is not null and v_session.fuel_price_eur_l is not null and coalesce(v_distance, 0) > 0 then
    v_fuel := round((v_distance / 1000.0) * (v_session.consumption_l_100km / 100.0) * v_session.fuel_price_eur_l * 100);
    if v_fuel > 0 then
      insert into public.expenses (session_id, paid_by, kind, description, amount_cents)
        values (p_session_id, v_session.host_id, 'combustible', 'Gasolina', v_fuel);
    end if;
  end if;

  -- Quién entra en las cuentas: los ocupantes y cualquiera que haya pagado algo, ordenados por id.
  select array_agg(u order by u) into v_users from (
    select t.user_id as u from public.trip_stays(p_session_id) t
    union
    select paid_by from public.expenses where session_id = p_session_id
  ) x;
  select array_agg(t.user_id order by t.user_id) into v_occupants from public.trip_stays(p_session_id) t;
  v_n := coalesce(array_length(v_users, 1), 0);
  select coalesce(sum(amount_cents), 0) into v_total from public.expenses where session_id = p_session_id;
  if v_n < 2 or v_total = 0 or v_occupants is null then return; end if;
  v_owed := array_fill(0, array[v_n]);

  -- 1 · La gasolina por tramos, en proporción al peso de cada uno (mayor resto, como splitByWeights).
  select coalesce(sum(amount_cents), 0) into v_fuel from public.expenses
    where session_id = p_session_id and kind = 'combustible';
  if v_fuel > 0 then
    select array_agg(coalesce(w.weight, 0) order by u.id) into v_weights
      from unnest(v_users) as u(id)
      left join public.trip_stretch_weights(p_session_id) w on w.user_id = u.id;
    for i in 1 .. v_n loop v_sum := v_sum + v_weights[i]; end loop;

    if v_sum > 0 then
      v_fracs := array_fill(0::double precision, array[v_n]);
      for i in 1 .. v_n loop
        v_exact := v_fuel * v_weights[i] / v_sum;
        v_owed[i] := v_owed[i] + floor(v_exact)::integer;
        v_given := v_given + floor(v_exact)::integer;
        v_fracs[i] := v_exact - floor(v_exact);
      end loop;
      -- El céntimo que sobra, a la parte decimal más grande; si empatan, al primero por id.
      for j in 1 .. (v_fuel - v_given) loop
        v_best := null;
        for i in 1 .. v_n loop
          if v_fracs[i] >= 0 and (v_best is null or v_fracs[i] > v_fracs[v_best]) then v_best := i; end if;
        end loop;
        v_owed[v_best] := v_owed[v_best] + 1;
        v_fracs[v_best] := -1;
      end loop;
    else
      -- Sin puntos GPS: a partes iguales entre los ocupantes (los primeros por id, el céntimo que sobra).
      v_k := array_length(v_occupants, 1);
      v_base := v_fuel / v_k;
      v_rest := v_fuel % v_k;
      v_seen := 0;
      for i in 1 .. v_n loop
        if v_users[i] = any (v_occupants) then
          v_seen := v_seen + 1;
          v_owed[i] := v_owed[i] + v_base + case when v_seen <= v_rest then 1 else 0 end;
        end if;
      end loop;
    end if;
  end if;

  -- 2 · Cada peaje, parking u otro, entre los que iban cuando se apuntó (si nadie, entre todos).
  for v_expense in
    select amount_cents, created_at from public.expenses
    where session_id = p_session_id and kind <> 'combustible' order by created_at, id
  loop
    select array_agg(t.user_id order by t.user_id) into v_inside from public.trip_stays(p_session_id) t
      where t.from_at <= v_expense.created_at and v_expense.created_at <= t.to_at;
    if v_inside is null then v_inside := v_occupants; end if;
    v_k := array_length(v_inside, 1);
    v_base := v_expense.amount_cents / v_k;
    v_rest := v_expense.amount_cents % v_k;
    for j in 1 .. v_k loop
      v_pos := array_position(v_users, v_inside[j]);
      v_owed[v_pos] := v_owed[v_pos] + v_base + case when j <= v_rest then 1 else 0 end;
    end loop;
  end loop;

  -- Saldo de cada uno: lo que pagó menos lo que le toca.
  v_bal := array_fill(0, array[v_n]);
  for i in 1 .. v_n loop
    v_bal[i] := coalesce((select sum(amount_cents) from public.expenses
                  where session_id = p_session_id and paid_by = v_users[i]), 0)::integer - v_owed[i];
  end loop;

  -- El que más debe paga al que más tiene que cobrar; empates, el primero por id (como settleDebts).
  loop
    v_d := null;
    v_c := null;
    for i in 1 .. v_n loop
      if v_bal[i] < 0 and (v_d is null or v_bal[i] < v_bal[v_d]) then v_d := i; end if;
      if v_bal[i] > 0 and (v_c is null or v_bal[i] > v_bal[v_c]) then v_c := i; end if;
    end loop;
    exit when v_d is null or v_c is null;
    v_amount := least(-v_bal[v_d], v_bal[v_c]);
    insert into public.payments (session_id, from_user, to_user, amount_cents)
      values (p_session_id, v_users[v_d], v_users[v_c], v_amount);
    v_bal[v_d] := v_bal[v_d] + v_amount;
    v_bal[v_c] := v_bal[v_c] - v_amount;
  end loop;
end; $$;

-- Solo se usan dentro del reparto.
revoke execute on function public.geo_distance_m(double precision, double precision, double precision, double precision) from public, anon, authenticated;
revoke execute on function public.trip_stays(uuid) from public, anon, authenticated;
revoke execute on function public.trip_stretch_weights(uuid) from public, anon, authenticated;
revoke execute on function public.settle_trip(uuid) from public, anon, authenticated;
