# Sprint 4 · Juegos, recuerdos y pruebas (7–13 dic)

Objetivo: los juegos del camino y el ranking, los recuerdos en el Perfil, las notificaciones y las pruebas con usuarios. Como el MVP estaba antes de tiempo, casi todo el código ya está en `main` desde el 1 de diciembre. Lo que queda de verdad es la #38.

## Historias

| Historia | Qué incluye | Estado |
| --- | --- | --- |
| #31 | Juegos para todo el coche, un juego de pantalla a la vez. Desde el 1 dic, con **salas de juego**: se abre la sala, entra quien quiere y quien la abrió pulsa «Iniciar juego»; solo juegan los de la sala | Código hecho · aplicado en Supabase (PR #74 y #82) |
| #32, #48 | «¿Quién es más probable que…?», Trivial del camino (Wikipedia GeoSearch), Cazamatrículas y Bingo de carretera | Código hecho · aplicado en Supabase (PR #68 y #69) |
| #33 | Ranking general del viaje, en Juegos y en el Resumen, con empates; solo cuentan las rondas reveladas | Código hecho · aplicado en Supabase (PR #74) |
| #34 | Recuerdos: historial de viajes, estadísticas en el Perfil y muro de fotos que se borra a los 7 días (pg_cron + `purge-memories`) | Código hecho · aplicado en Supabase (PR #70 y #71) |
| #35 | COPI Wrapped: la banda sonora del viaje en el Resumen (top 5, artista y DJ del viaje) | Código hecho (PR #74) |
| #36 | Notificaciones push en Android con la app cerrada: viaje terminado (lo que pagas o te deben), turno de DJ y pagos pendientes | Código hecho · aplicado en Supabase · `send-push` desplegada · **falta Firebase** (ver abajo) (PR #85) |
| #37 | Botón «Hablar» en el Modo conductor: salta la canción, pausa, sigue, cuánto falta, qué suena, qué tiempo hace… con respuesta en voz alta | Código hecho (PR #85) · falta probar en un móvil (hay que recompilar) |
| #38 | Prueba de usabilidad con 5 personas, prueba de campo en coche y prueba de rendimiento | **Pendiente** |

Además, a petición del equipo:

| Historia | Qué incluye | PR |
| --- | --- | --- |
| #76 | «Kilómetro de oro»: apostar la hora de llegada (100, 60 y 30 puntos por cercanía) | #74 |
| #78 | Tarjeta del viaje para compartir (imagen 9:16 con km, CO₂, canción, ganador y fotos) | #74 |
| #79 | Salir de un juego y que quien lo empezó lo termine cuando quiera | #74 |
| #81 | «Adivina la canción» con las canciones del viaje o con éxitos de un género (14 géneros y más de 400 búsquedas); 10 s de fragmento que se corta al acabar la ronda; más puntos a quien acierta antes | #82 |
| — | Rediseño visual «Noche · asfalto» | #80 |

## Notificaciones: lo que falta

El código está y `send-push` responde, pero hasta que no se configura Firebase contesta «Falta el secreto FCM_SERVICE_ACCOUNT». Los pasos están en [`docs/notificaciones-push.md`](../notificaciones-push.md):

1. Proyecto de Firebase con una app Android `es.uco.copi`.
2. `google-services.json` en la raíz del proyecto (se puede subir).
3. Secreto `FCM_SERVICE_ACCOUNT` en Supabase con el JSON de la cuenta de servicio.
4. Recompilar con `npx expo prebuild --clean`.

### Migraciones del sprint

| Fichero | Qué añade |
| --- | --- |
| `20261122144044_juegos_camino.sql` | Trivial del camino y Cazamatrículas (`submit_plate`, `plate_matches`) |
| `20261122145301_bingo.sql` | Bingo de carretera (`bingo_mark`) |
| `20261122151046_recuerdos.sql` | `memories`, cubo `recuerdos`, `memories_open` y pg_cron para `purge-memories` |
| `20261125154541_ranking.sql` | `revealed_at` y `trip_ranking` |
| `20261129155253_kilometro_de_oro.sql` | `start_arrival`, `bet_arrival`, `finish_arrival` |
| `20261129161010_salir_juego.sql` | `game_round_exits`, `leave_round`, `rejoin_round`, `close_round` |
| `20261201110151_adivina_genero.sql` | `start_genre_quiz` |
| `20261201113232_musicales_10s.sql` | `song_clip_started`, 10 s para responder y puntos por rapidez |
| `20261201121850_salas_de_juego.sql` | `game_lobbies` y las RPC de la sala |
| `20261201174005_notificaciones_push.sql` | `push_tokens`, `push_outbox`, avisos y pg_cron |

## Prueba con usuarios (#38)

1. **Usabilidad** con 5 personas que no conozcan la app: entrar por la pegatina, poner una canción, jugar una partida y pagar. Apuntad dónde se atascan y cuánto tardan.
2. **Prueba de campo en coche** (al menos 20 minutos, 3 o más móviles, uno de ellos iPhone por la web):
   - GPS con la pantalla apagada;
   - música con YouTube;
   - un juego musical y uno del camino;
   - alguien que se baja antes con la pegatina;
   - «Hablar»;
   - reparto final y notificación de fin de viaje.
3. **Rendimiento**: batería del conductor durante la prueba de campo, tiempo de arranque de la app y que la sala no se trabe con varias personas a la vez.

## Demo final

- [ ] Entrar por la pegatina (Android) y por la web (iPhone).
- [ ] Música con YouTube, votos para saltar y un turno de DJ (llega la notificación «¡Te toca ser DJ!»).
- [ ] Sala de «Adivina la canción» por género: se para la música, suenan 10 s y gana quien acierta antes.
- [ ] Un juego del camino (Bingo o Cazamatrículas) y el ranking.
- [ ] El conductor pregunta «¿cuánto falta?» con «Hablar».
- [ ] Fin del viaje: reparto por tramos, notificación con lo que toca pagar, Wrapped y tarjeta para compartir.

## Pruebas

- Jest: `lobby`, `genres`, `adivinaCancion`, `llegada`, `bingo`, `matriculas`, `trivial`, `ranking`, `history`, `stats`, `memories`, `wrapped`, `shareCard`, `gameInvites`, `notifications` y `voice`, entre otras: 363 pruebas en verde en todo el proyecto.
- pgTAP: `juegos_camino` (16), `bingo` (12), `recuerdos` (9), `ranking` (8), `kilometro_de_oro` (14), `salir_juego` (11), `adivina_genero` (9), `musicales_10s` (10), `salas_de_juego` (13) y `notificaciones_push` (16). Todas pasadas contra el proyecto remoto dentro de una transacción que se deshace.

## Resultados de las pruebas (15 dic, parte de la #38)

Medido para la memoria (`docs/memoria/`). Falta la sesión con 5 personas, la batería y el arranque en Android.

- **Calidad**: `npm run typecheck` y `npm run lint` sin errores; Jest 49 ficheros y 370 pruebas en verde (15 s). Cobertura de `src/lib`: 93,6 % de sentencias, 85,5 % de ramas, 96,9 % de funciones y 96,2 % de líneas.
- **Web** (exportación de producción, Chromium emulando un Pixel 7, 3 ejecuciones, sin Supabase):

  | Perfil | Primer pintado | Interfaz visible | Descarga | Memoria JS |
  | --- | --- | --- | --- | --- |
  | WiFi (30 Mbit/s, 20 ms) | 1,19–1,26 s | 1,28–1,36 s | 2,69 MB | 18–19 MB |
  | 4G (16 Mbit/s, 150 ms, CPU ×4) | 2,82–2,88 s | 3,12–3,18 s | 2,69 MB | 17 MB |

  El JS inicial ocupa 2,79 MB (703 KB comprimido).
- **GPS en viajes reales** (`trip_points`, hora local):

  | Viaje | Ocupantes | Puntos | Distancia | Precisión (mediana · p90) | Muestreo |
  | --- | --- | --- | --- | --- | --- |
  | 4 dic, 11:38, con destino | 3 | 3.852 | 12,4 km | 9,6 m · 18,6 m | 5 s |
  | 4 dic, 20:26 | 2 | 322 | 4,48 km en 6 min | 5,0 m · 5,0 m | 1 s |
  | 3 dic, 22:34, con destino | 3 | 755 | 1,5 km | 16,3 m · 37,1 m | 1 s |

  En el segundo, la distancia guardada (4.476 m) y la suma de todos los puntos (4.485 m) difieren un 0,2 %.
- **Incidencia**: el viaje del 4 dic a las 11:38 no se finalizó y el móvil del conductor siguió subiendo puntos hasta las 06:09 del día siguiente (unas 18,5 h; el viaje sigue `en_curso`). Propuesta: avisar o finalizar solo tras un rato parado cerca del destino, y no contar en el reparto los puntos de después de llegar.
- **Juegos**: mediana desde que empieza la ronda hasta cada respuesta: 6,8 s en «Adivina la canción» (50 respuestas), 7,2 s en «¿Quién es más probable…?» (46), 10,6 s en el Trivial (12) y 14,6 s en el Bingo (7).
- **Uso registrado** (13 nov–7 dic): 41 viajes (39 finalizados), 21 usuarios distintos, hasta 5 ocupantes; 107 rondas de juego en 22 salas; 38 canciones sonaron enteras y 30 se saltaron; 6 pagos, 5 marcados como pagados. `web_visits` no tiene ninguna visita: revisar si el contador de la campaña funciona.
- **Security Advisor** (15 dic): los avisos son decisiones de diseño (pasajeros anónimos, RPC *security definer*), salvo dos mejoras: activar la protección de contraseñas filtradas en Auth y añadir 4 índices a claves ajenas.

## Retrospectiva

> Borrador con lo que se ve en el repositorio. El equipo lo confirma o lo cambia en la reunión.

- Qué fue bien:
  - Propuesta: adelantar el MVP dejó todo el sprint para pulir y probar; el plan se cumplió con margen.
  - Propuesta: typecheck, lint y pruebas siguieron en verde todo el proyecto (370 Jest y 310 pgTAP).
- Qué mejorar:
  - Propuesta: la prueba con usuarios se dejó para el final aunque la acción del Sprint 3 pedía fijarla al principio.
  - Propuesta: lo que depende de cuentas personales (Firebase) se quedó sin configurar.
- Conclusiones del proyecto:
  - Propuesta: validar pronto las dependencias externas (Spotify) y construir el núcleo con RLS y pruebas desde el Sprint 1 fueron las decisiones que más ayudaron.
