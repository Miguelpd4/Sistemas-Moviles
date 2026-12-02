# Sprint 3 · El viaje y las cuentas (30 nov–6 dic)

Objetivo: MVP completo. El GPS mide el viaje, al finalizar la app reparte la gasolina y los gastos extra, cada uno paga con PayPal o Bizum, y el mapa en vivo enseña la ruta y la hora de llegada.

Casi todo se adelantó al 22 de noviembre, en paralelo al cambio de Spotify a YouTube. Así este sprint ha quedado para probar en coche y para las mejoras de la defensa.

## Historias

| Historia | Qué incluye | Estado |
| --- | --- | --- |
| #23 | Iniciar y finalizar el viaje con un botón; el GPS mide la distancia en segundo plano (Android) y con la página abierta (web). Solo se finaliza con el coche parado | Código hecho (S2-08, adelantado) · cerrada · falta la prueba de campo (#38) |
| #24 | Precio del combustible solo, con la API del Ministerio (caché de 12 h) o a mano | Código hecho · `fuel-price` desplegada |
| #25 | Reparto al finalizar: la gasolina (km × consumo × precio) entre todos los ocupantes, conductor incluido. Se ve en Pagos y en el Resumen | Código hecho · aplicado en Supabase (PR #62) |
| #26 | Peajes, parking y otros gastos con la foto del ticket (cubo privado `tickets`); entran en el reparto | Código hecho · aplicado en Supabase (PR #64) |
| #27 | Pagar con PayPal.me (con el importe), Bizum (copia teléfono e importe) y «Ya he pagado» / «Ya me ha pagado» | Código hecho · aplicado en Supabase (PR #63) |
| #28 | Cuentas: lo que debes y te deben de todos los viajes, con los mismos botones de pago | Código hecho (PR #64) |
| #29 | Mapa en vivo como un navegador: destino con Nominatim, ruta de OSRM desde tu ubicación, tiempo, km y hora de llegada que bajan al avanzar, y otra ruta si os salís | Código hecho · aplicado en Supabase (PR #65, #66 y #67) |
| #75 | Reparto por tramos: cada tramo entre dos puntos GPS se reparte entre los que iban en el coche; quien se sube a mitad o se baja antes paga solo sus km | Código hecho · aplicado en Supabase (PR #74) |
| #30 | Bajarse tocando la pegatina: «Bajarme del coche» en la Sala (NFC en Android, confirmación en la web) y aviso si alguien que ya va dentro toca la pegatina | Código hecho (PR #85) · falta probar con la pegatina |
| #83 | El tiempo en el destino con Open-Meteo: ahora y a la hora de llegada, en Viaje y en el Modo conductor, con avisos de conducción | Código hecho (PR #84) |

Además: **modo demo** (#77), un viaje simulado que recorre la ruta de OSRM para enseñar COPI sin coche (PR #74).

## Cómo está montado el dinero

- `end_trip` llama a `settle_trip`. Esta apunta la gasolina como gasto del conductor (tabla `expenses`) y crea los pagos entre ocupantes (tabla `payments`) con el mismo algoritmo que `src/lib/split.ts`, `src/lib/settle.ts` y `src/lib/stretches.ts` (por tramos).
- Sin puntos GPS, el reparto es a partes iguales. Los peajes y el parking se reparten entre los que iban cuando se apuntaron.
- Durante el viaje, Pagos y Viaje enseñan en vivo lo que te tocaría por tus km (`useTripShares`).
- No hay pasarela de pago: PayPal.me y Bizum solo abren o copian los datos del Perfil de quien cobra. «Ya me ha pagado» lo marca quien cobra (`mark_payment_paid`).

### Migraciones del sprint

| Fichero | Qué añade |
| --- | --- |
| `20261122102051_reparto.sql` | `expenses`, `payments`, `settle_trip`; `end_trip` reparte al finalizar |
| `20261122102724_marcar_pagado.sql` | `mark_payment_paid` |
| `20261122140157_gastos_extra.sql` | Gastos extra con foto del ticket (cubo privado `tickets`) |
| `20261122141234_destino.sql` | Destino del viaje y `set_destination` |
| `20261129155026_reparto_tramos.sql` | `trip_stays`, `trip_stretch_weights`; `settle_trip` por tramos |
| `20261129155301_modo_demo.sql` | `sessions.is_demo` y `start_demo_trip` |

## Lo que hay que hacer para probarlo

1. Un viaje real de 10–15 minutos con 3 personas: iniciar, comprobar que la distancia sube en Viaje con la pantalla apagada y finalizar parado.
2. Que uno se suba a mitad (escaneando el QR) y otro se baje antes con «Bajarme del coche»: cada uno debe pagar solo sus km.
3. Apuntar un peaje con foto, pagar uno con PayPal y otro con Bizum, y marcarlos como pagados.
4. Poner destino y comprobar que la hora de llegada y el tiempo cambian al avanzar.

El guion completo de la prueba en coche va en la #38 (Sprint 4).

## Demo del 6 de diciembre

- [ ] El copiloto pone el destino; el mapa enseña la ruta, la hora de llegada y el tiempo que hará al llegar.
- [ ] El conductor inicia el viaje con el precio propuesto (o un viaje de demostración si no hay coche).
- [ ] Un pasajero apunta un peaje con la foto del ticket.
- [ ] Un pasajero se baja antes tocando la pegatina.
- [ ] Al finalizar, todos ven en el Resumen lo que les toca. Quien se bajó paga solo sus km.
- [ ] Un pasajero paga con PayPal (sale el importe) y quien cobra lo marca como pagado; en Cuentas desaparece la deuda.

## Pruebas

- Jest: `split` (reparto y deudas), `stretches`, `tripStatus`, `route` (`routeProgress`, `shouldRefreshRoute`), `simulation`, `accounts`, `tripMoney`, `payLinks`, `expenseForm`, `getOff` y `weather`, entre otras. Al cerrar el sprint hay 363 pruebas en verde en todo el proyecto.
- pgTAP: `reparto` (9), `marcar_pagado` (4), `gastos_extra` (8), `destino` (5), `reparto_tramos` (8) y `modo_demo` (6). Todas pasadas contra el proyecto remoto dentro de una transacción que se deshace; con Docker, `npm run test:db` las pasa en local.

## Retrospectiva

> Borrador con lo que se ve en el repositorio. El equipo lo confirma o lo cambia en la reunión.

- Qué fue bien:
  - Propuesta: adelantar el MVP al 22 de noviembre dejó todo el sprint para probar y pulir.
- Qué mejorar:
  - Propuesta: casi todo se ha probado con datos simulados y en la web; falta una prueba de campo en coche con varios móviles.
  - Propuesta: algunas PR se han fusionado sin la aprobación de otra persona, aunque la norma del equipo lo pide.
- Una acción concreta para el Sprint 4:
  - Propuesta: fijar fecha para la prueba en coche (#38) al principio del sprint, no al final.
