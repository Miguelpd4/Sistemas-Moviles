# Guion de la presentación final de COPI

**Duración:** 22 minutos y medio de exposición, **4 minutos y medio por persona**, y 3–5 minutos de preguntas.
**Diapositivas:** 21, en el *deck* «COPI · Presentación final». Cada diapositiva lleva este mismo texto en sus notas del orador.
**Idea general:** casi todo es demo de la app funcionando. Las diapositivas acompañan; lo que convence es ver la app en el proyector y en los móviles.

| Parte | Quién | Diapositivas | Tiempo | Duración | De qué habla |
| --- | --- | --- | --- | --- | --- |
| 1 | Miguel | 1–4 | 0:00–3:00 | 3:00 | El problema y la idea |
| 2 | Álvaro | 5–7 | 3:00–7:30 | 4:30 | Demo: entrar en el coche, la sala y el Modo conductor |
| 3 | Adam | 8–10 | 7:30–12:00 | 4:30 | Demo: música y juegos |
| 4 | Alejandro | 11–14 | 12:00–16:30 | 4:30 | Demo: viaje, reparto, pagos y resumen |
| 5 | Rafael | 15–18 | 16:30–21:00 | 4:30 | Lenguajes, arquitectura, seguridad y calidad |
| 6 | Miguel | 19–21 | 21:00–22:30 | 1:30 | Scrum, lo aprendido y el cierre |

**Todos habláis 4:30.** Miguel lo reparte en dos bloques: abre (3:00) y cierra (1:30), como *Product Owner*.

Si cambiáis el reparto de partes, cambiad también el pie de cada diapositiva («Parte 2 · Álvaro»…) y la agenda.

### Control del tiempo

- Quien no está hablando lleva el cronómetro del compañero y le hace una seña discreta a los **4:00** («queda medio minuto»).
- Cada bloque tiene una **hora de fin** (la columna «Tiempo»). Si alguien termina antes, el siguiente empieza antes; si alguien se pasa, el siguiente recorta. Cada parte indica qué se puede recortar.
- Ensayad cada parte por separado con cronómetro hasta que salga entre 4:15 y 4:45.

---

## Antes de empezar (preparación de la demo)

### Quién lleva qué

- **Rafael es el conductor durante las demos.** Tiene el Modo conductor abierto en el portátil conectado al proyector (la web, `copi-navy.vercel.app`, con sesión de conductor) o en su Android duplicado en pantalla. Su parte llega después de las demos, así que puede manejarlo mientras exponen los demás.
- **Álvaro, Adam y Alejandro son pasajeros**, cada uno con su móvil. Al menos uno con Android y la app instalada (para la pegatina). Si alguien tiene iPhone, mejor: así se ve la entrada por la web.
- **Miguel es el copiloto**: pone el destino y abre la sala de juego cuando toque.
- La **presentación** se pasa desde otro portátil o en otra pestaña. Practicad el cambio entre la presentación y el Modo conductor (Alt+Tab o dos pantallas).

### La víspera

- [ ] App Android en versión *release* en los móviles Android (`npx expo run:android --variant release --device`), para que funcione sin ordenador.
- [ ] La web desplegada en Vercel con la última versión de `main`.
- [ ] El secreto `YOUTUBE_API_KEY` sigue en Supabase (probad una búsqueda).
- [ ] El proyecto de Supabase está activo: los proyectos gratuitos se pausan tras una semana sin uso, así que abrid la app el día antes.
- [ ] La pegatina NFC del coche, a mano. Probad que abre la app.
- [ ] Ensayo completo con cronómetro, al menos una vez, con las demos de verdad.

### 15 minutos antes

- [ ] Wifi o datos en todos los móviles; móviles cargados, sin modo «No molestar» que bloquee el sonido, y volumen alto en el portátil del Modo conductor.
- [ ] Rafael crea el viaje («Crear viaje», entrada libre) y deja el Modo conductor abierto. Pulsad una vez en el reproductor: el navegador no deja que la música empiece sola sin un toque.
- [ ] Miguel entra ya como copiloto y pone el destino (por ejemplo, Sevilla) para que el viaje de demostración tenga ruta.
- [ ] Dejad 2–3 canciones en la cola para que suene algo desde el principio y haya canciones del viaje para «Adivina la canción».
- [ ] Álvaro **no** entra todavía: su entrada es la primera demo.
- [ ] Abrid en una pestaña la carpeta de vídeos del plan B.

### Plan B: si una demo falla

No os quedéis arreglándolo delante del profesor. Decid «os lo enseño en vídeo» y poned el vídeo correspondiente. Todos están publicados en `https://copi-navy.vercel.app/redes/videos/<nombre>` y son capturas reales de la app. El vídeo cuenta dentro de vuestro tiempo: mientras suena, narrad lo que se ve.

| Demo | Vídeo |
| --- | --- |
| Entrar con la pegatina | `copi-entrar-en-3-segundos.mp4` |
| Pedir parada | `copi-pedir-parada.mp4` |
| Bajarse antes | `copi-te-bajas-antes.mp4` |
| Modo conductor y «Hablar» | `copi-el-conductor-no-toca-el-movil.mp4`, `copi-cuanto-falta.mp4` |
| Música y turnos de DJ | `copi-el-dj-del-coche.mp4` |
| Juegos | `copi-bingo-de-carretera.mp4`, `copi-quien-es-mas-probable.mp4`, `copi-apuesta-la-llegada.mp4` |
| Adivina la canción | `copi-adivina-la-cancion.mp4` |
| Tiempo en el destino | `copi-el-tiempo-al-llegar.mp4` |
| Peaje con foto | `copi-peaje-con-foto.mp4` |
| Pagar | `copi-bizum-que-nunca-llega.mp4` |
| Resumen y Wrapped | `copi-wrapped-del-viaje.mp4`, `copi-tus-estadisticas.mp4` |
| Todo en 24 segundos | `copi-esto-es-copi.mp4` |

---

## Parte 1 · Miguel (0:00–3:00): el problema y la idea

**Objetivo:** que en tres minutos se entienda qué problema resolvemos y por qué es distinto.

**Diapositiva 1, portada (0:00–0:30).**
«Buenos días. Somos Alejandro, Rafael, Miguel, Álvaro y Adam, y os vamos a presentar COPI, la app que hemos desarrollado este cuatrimestre en Sistemas Móviles. Nuestro lema es "Toca. Sube. Viaja.": tocas una pegatina del coche con el móvil, te subes a la sala del viaje y viajáis juntos con música, juegos y las cuentas hechas. Casi toda la presentación será la app funcionando.»

**Diapositiva 2, agenda (0:30–1:00).**
«Somos cinco y cada uno va a hablar cuatro minutos y medio. Yo os explico el problema y la idea. Álvaro hará la primera demo: cómo se entra en el coche y qué ve el conductor. Adam enseñará la música y los juegos. Alejandro, el viaje en directo y cómo se reparten los gastos. Rafael os contará cómo está hecho por dentro, y yo cerraré con cómo hemos trabajado.»

**Diapositiva 3, el problema (1:00–2:00).**
«Pensad en vuestro último viaje en coche con amigos. Siempre pasan tres cosas. La música es del conductor: uno conecta su móvil y el resto pide canciones a voces, o el conductor acaba tocando el móvil, que es peligroso. El tiempo muerto: en cuanto el viaje pasa de media hora, el grupo se aburre. Y las cuentas: al llegar hay que calcular la gasolina, sumar peajes, dividir y perseguir a cada uno para que haga el Bizum, y si alguien se subió a mitad, peor. Hay apps para cada cosa por separado, como Spotify Jam o Splitwise, pero todas obligan a que cada uno instale la app y se cree una cuenta, y para un viaje de una hora nadie lo hace.»

**Diapositiva 4, la idea (2:00–3:00).**
«Nuestra idea es convertir el coche en una sala multijugador, como un Kahoot dentro del coche. El conductor crea el viaje y cada pasajero toca con su móvil una pegatina NFC del coche. Con Android se abre la app; con iPhone, la web. Sin instalar nada y sin registrarse. A partir de ahí compartís la música, jugáis y al llegar la app reparte los gastos según los kilómetros de cada uno. Hay tres papeles: el conductor, que solo ve una pantalla pensada para no distraerse; el copiloto, que administra la sala; y los pasajeros.»
**Paso a Álvaro (3:00):** «Os lo enseña Álvaro.»
*Si vas tarde:* en la diapositiva 3, nombra las apps existentes en una sola frase.

---

## Parte 2 · Álvaro (3:00–7:30): entrar en el coche, la sala y el Modo conductor

**Objetivo:** que el profesor vea en directo lo rápido que se entra y que el conductor no necesita tocar nada.

**Diapositiva 5, entrar (3:00–4:30). DEMO.**
Cambia al Modo conductor en el proyector. Coge tu móvil Android.
«Esto es lo que ve un pasajero. Acerco el móvil a la pegatina…» *(tocar la pegatina)*. «Se abre COPI directamente en "Estás en el coche de Rafael", con su coche y los asientos libres. No me he registrado: por detrás, el servidor me da una sesión anónima. Escribo mi nombre, elijo personaje… y mi asiento en el dibujo del coche.» *(pulsar)* «Y fijaos en el proyector: aparezco al momento en el Modo conductor y en la sala de todos.»
Si hay un iPhone: «Con iPhone es igual, pero se abre la web en Safari.» Si no hay NFC: se entra escaneando el QR del Modo conductor.

**Diapositiva 6, la sala (4:30–6:00). DEMO.**
Enseña la pestaña Sala en tu móvil (duplica la pantalla o gira el móvil hacia el profesor).
«Aquí veo el coche, quién va en cada asiento y quién está conectado, todo en tiempo real.» Pulsa **«Pedir parada»** y señala el proyector: «Al conductor le sale en grande y se lo lee en voz alta.»
«El conductor no administra nada mientras conduce: nombra a un copiloto, que acepta a la gente si la sala es cerrada, pone el destino y controla la música.»
«Y si me bajo antes, pulso "Bajarme del coche" y toco la pegatina: la app apunta la hora y solo pago los kilómetros que he ido. Alejandro os lo enseña luego.»

**Diapositiva 7, Modo conductor (6:00–7:30). DEMO.**
«Esto es lo único que ve el conductor: pantalla siempre oscura, letra muy grande y no se apaga. La hora, la hora de llegada con el tiempo que hará, los kilómetros, los pasajeros y la canción que suena. El QR es para quien no tenga NFC.»
Rafael pulsa **«Hablar»** y dice: «¿Cuánto falta?». COPI responde en voz alta.
«Mientras escucha, la música se pausa. También entiende "salta la canción", "pausa" o "qué hora es". Y una regla de seguridad: el botón de finalizar no funciona si el coche se mueve.»
**Paso a Adam (7:30):** «Y ahora lo que más se usa dentro del coche: la música y los juegos.»
*Si vas tarde:* en la diapositiva 6, no expliques el copiloto (ya lo dijo Miguel).

---

## Parte 3 · Adam (7:30–12:00): música y juegos

**Objetivo:** la parte más divertida. Que se oiga la música y que se juegue una ronda en directo.

**Diapositiva 8, música (7:30–9:00). DEMO.**
En tu móvil, pestaña Música. «Busco una canción, por ejemplo "Columbia Quevedo", y la añado. Aparece en "A continuación" en todos los móviles y, cuando acaba la que suena, el Modo conductor la pone sola.»
«Al principio usábamos Spotify, pero exige Premium, tener la app de Spotify abierta y como mucho cinco usuarios de prueba. Lo cambiamos por YouTube: la búsqueda la hace nuestro servidor con nuestra clave y la música suena dentro de COPI, así que nadie inicia sesión.»
Votad **«Saltar»** desde dos móviles: «Con más de la mitad de los votos, cambia la canción.»
«Y hay turnos de DJ: por orden de asiento cada uno pone una canción y al final se vota la mejor sin saber de quién es.»

**Diapositiva 9, juegos (9:00–10:00).**
«Tenemos ocho juegos, todos pensados para el coche. En ¿Quién es más probable que…? todos votan a alguien del coche. El Trivial del camino busca en Wikipedia los sitios a menos de 10 km y pregunta por ellos. El Bingo reparte un cartón distinto a cada uno con cosas que se ven por la ventanilla. En Cazamatrículas gana quien ve antes una matrícula que cumple un reto. Y en el Kilómetro de oro cada uno apuesta a qué hora llegaréis. Todas las partidas suman a un ranking del viaje.»

**Diapositiva 10, una partida (10:00–12:00). DEMO.**
«Vamos a jugar una ronda de "Adivina la canción".» Abre la sala de juego, elige **Canciones famosas** y un género (por ejemplo, Pop español). Otro compañero pulsa **«Unirme»** (si el profesor quiere jugar, que escanee el QR y entre). Pulsa **«Iniciar juego»**.
«Fijaos en el Modo conductor: la música de la cola se para y suenan 10 segundos de una canción desde un punto al azar.» Responded. «Quien acierta al instante se lleva 100 puntos y se restan 5 por segundo. El tiempo empieza cuando la canción suena de verdad en el coche, no cuando se pulsa, así es justo para todos.» Al acabar: «Y vuelve la canción que sonaba, por donde iba.»
**Paso a Alejandro (12:00):** «Y cuando por fin llegáis… alguien tiene que pagar la gasolina.»
*Si vas tarde:* en la diapositiva 8, no expliques los turnos de DJ.

---

## Parte 4 · Alejandro (12:00–16:30): viaje, reparto, pagos y resumen

**Objetivo:** que se entienda el reparto por tramos, que es lo que más diferencia a COPI.

**Diapositiva 11, el viaje (12:00–13:00). DEMO.**
«En clase no podemos conducir, así que usamos el modo demostración: el coche recorre la ruta real a toda velocidad y la app se comporta igual que en un viaje.»
Rafael, en el Modo conductor: **Iniciar viaje** («el precio del combustible lo propone la app con los datos abiertos del Ministerio») → **Viaje de demostración**.
En la pestaña Viaje: «El mapa es OpenStreetMap y la ruta la calcula OSRM; los kilómetros, el tiempo y la hora de llegada bajan al avanzar. Con Open-Meteo vemos el tiempo al llegar, con avisos si hay niebla, hielo o tormenta. En nuestros viajes de prueba, la mitad de los puntos del GPS tenían menos de 10 metros de error.»

**Diapositiva 12, el reparto (13:00–14:30).**
Explícalo despacio.
«La gasolina no se reparte a partes iguales sin más. El recorrido queda dividido en tramos con los puntos del GPS. El coste de cada tramo es kilómetros por consumo por precio, y se divide entre los que iban en el coche en ese tramo, conductor incluido, porque él también viaja.»
«Ejemplo: en el primer tramo, 40 km, van cuatro: 3,60 euros, 90 céntimos cada uno. Carlos se baja tocando la pegatina. El segundo tramo, 20 km, lo hacen tres: 60 céntimos cada uno. Carlos paga 90 céntimos y los demás 1,50.»
«Los peajes y el parking se reparten entre los que iban cuando se pagaron. Lo calcula el servidor al finalizar, con el mismo algoritmo que tenemos probado en la app, y además busca el mínimo número de pagos.»

**Diapositiva 13, gastos y pagos (14:30–15:45). DEMO.**
En Pagos: «Si pago un peaje, lo apunto aquí con la foto del ticket. La foto va a un almacenamiento privado que solo ven los del coche.»
Rafael **finaliza el viaje** (en el modo demostración se puede en cualquier momento).
«Al finalizar, todos ven lo que les toca. Bizum no tiene API para particulares, así que no movemos dinero: abrimos PayPal con el importe ya puesto o copiamos teléfono e importe para Bizum. Y el "pagado" lo confirma quien cobra, para evitar trampas.» Enseña **Cuentas**: lo que debes y te deben de todos los viajes.

**Diapositiva 14, al llegar (15:45–16:30).**
«Al llegar, todos pasan al Resumen: kilómetros, tiempo, el CO₂ que nos hemos ahorrado por compartir coche y el reparto. Abajo, el COPI Wrapped: la canción del viaje, el artista y el DJ que más puso, y el ganador de los juegos. Con un botón se genera una tarjeta para las historias de Instagram. Y todo queda en el Historial y en las estadísticas del Perfil; las fotos del viaje se borran solas a los 7 días.»
**Paso a Rafael (16:30):** «Hasta aquí lo que ve el usuario. Rafael os cuenta cómo está hecho por dentro.»
*Si vas tarde:* en la diapositiva 14, nombra el Wrapped y la tarjeta sin abrirlos.

---

## Parte 5 · Rafael (16:30–21:00): cómo está hecho por dentro

**Objetivo:** la parte técnica, sin diagramas: lenguajes, piezas, seguridad y calidad.

**Diapositiva 15, lenguajes (16:30–17:45).**
«Por dentro, COPI es un único proyecto en TypeScript, en modo estricto, con React Native y Expo. Del mismo código sale la app nativa de Android y la web que usan los iPhone; lo que solo existe en Android, como el NFC o el GPS en segundo plano, tiene su versión web.
El backend está en Supabase, que nos da PostgreSQL, usuarios, tiempo real y almacenamiento. Casi toda la lógica del servidor está en SQL y PL/pgSQL: unirse al viaje, el reparto o los puntos de los juegos son funciones de la base de datos.
Lo que necesita una clave secreta, como buscar en YouTube o mandar notificaciones, son funciones del servidor en TypeScript sobre Deno. Y el mapa y el reproductor son pequeñas páginas HTML con JavaScript dentro de la app.»

**Diapositiva 16, cómo encaja todo (17:45–18:30).**
«Cuatro piezas: el acceso, con la pegatina, que lleva una URL fija con el código del coche y nunca se reescribe; la app, con un único código; Supabase como backend; y los servicios externos. Elegimos todo gratuito y sin tarjeta: por eso el mapa es OpenStreetMap y no Google Maps, y la música, YouTube y no Spotify. Las claves nunca están en el móvil: solo en el servidor.»

**Diapositiva 17, seguridad y tiempo real (18:30–19:30).**
«Sin registro no significa sin seguridad. Cada pasajero tiene una sesión anónima, y la base de datos tiene reglas por fila, Row Level Security: un usuario solo ve los viajes en los que va. Las acciones importantes, como unirse, revelar una ronda o marcar un pago, son funciones del servidor que comprueban los permisos. Las respuestas de los juegos están en una tabla que nadie puede leer hasta que se revelan, así no se puede hacer trampa mirando la red. Y para el tiempo real, un único canal privado por coche.»

**Diapositiva 18, calidad (19:30–21:00).**
«Hemos cuidado la calidad desde el primer sprint. Toda la lógica de cálculo, como el reparto, la distancia o los puntos, son funciones puras con 370 pruebas automáticas, que cubren el 93,6 % de ese código. La seguridad de la base de datos tiene 310 comprobaciones con distintos usuarios. Y no hay ningún error de tipos ni de estilo.
También lo hemos medido: la web se abre en 1,3 segundos con WiFi y en 3,1 con 4G; hicimos 41 viajes de prueba con 21 usuarios y 107 partidas, y en un viaje real de 12 km la mitad de los puntos del GPS tenían menos de 10 metros de error.»
**Paso a Miguel (21:00):** «Y para terminar, Miguel, nuestro Product Owner, os cuenta cómo hemos trabajado.»
*Si vas tarde:* salta la diapositiva 16 y di solo que todo es gratuito y sin tarjeta.

---

## Parte 6 · Miguel (21:00–22:30): cómo hemos trabajado y cierre

**Objetivo:** cerrar como *Product Owner*: el proceso, lo aprendido y la despedida. Es corto: id al grano.

**Diapositiva 19, Scrum (21:00–21:45).**
«Hemos trabajado con Scrum en cinco sprints de una semana, del 10 de noviembre al 13 de diciembre. Cada historia es una issue de GitHub con su prioridad y su sprint, cada cambio entra por una pull request que revisa otro compañero, y cada sprint acaba con una demo y una retrospectiva. Dos decisiones marcaron el proyecto: adelantar el MVP al 22 de noviembre, que nos dejó tiempo para pulir y probar, y cambiar Spotify por YouTube a mitad de sprint sin romper nada.»

**Diapositiva 20, lo aprendido (21:45–22:15).**
«Nos llevamos tres lecciones: probar pronto lo que no depende de nosotros; cuidar la calidad desde el principio; y probar en un coche de verdad, porque en una prueba el conductor olvidó finalizar el viaje y el GPS siguió midiendo toda la noche. Lo siguiente: la prueba con cinco usuarios externos, las notificaciones con Firebase, que el viaje se cierre solo si el conductor lo olvida y la app nativa para iPhone.»

**Diapositiva 21, cierre (22:15–22:30), con todo el equipo delante.**
«Eso es COPI. Si queréis probarlo, escanead el QR: se abre la web en el móvil, la misma que usan los iPhone. Muchas gracias. ¿Tenéis alguna pregunta?»

---

## Preguntas probables

Cada uno responde las de su parte, así el turno de preguntas también queda repartido.

| Pregunta | Quién responde | Respuesta corta |
| --- | --- | --- |
| ¿Por qué no Spotify? | Adam | Exige Premium y la app de Spotify abierta, admite como mucho 5 usuarios de prueba y ya no da fragmentos de 30 s. Con YouTube nadie inicia sesión. |
| ¿Qué pasa si no hay cobertura? | Alejandro | Los puntos GPS se guardan en el móvil y se suben por lotes cuando vuelve la red; el tiempo real se reconecta solo. |
| ¿Cómo se reparte si alguien se sube a mitad o se baja? | Alejandro | Por tramos: cada tramo se divide entre los que iban en ese momento, según su hora de entrada y de salida. |
| ¿Es seguro entrar sin registrarse? | Rafael | Sesión anónima de Supabase y Row Level Security: solo ves los viajes en los que vas, y lo importante pasa por funciones del servidor que comprueban permisos. Lo prueban 310 comprobaciones. |
| ¿Funciona en iPhone? | Álvaro | Sí, por la web desde la pegatina, sin instalar. La app nativa para iPhone está empezada. |
| ¿Por qué NFC y no solo QR? | Álvaro | Es más rápido (un toque) y la pegatina se queda en el coche para siempre; el QR está para quien no tiene NFC. |
| ¿Se paga de verdad dentro de la app? | Alejandro | No. Bizum no tiene API para particulares y una pasarela real no aportaba a la asignatura: PayPal.me con importe, datos de Bizum para copiar y confirmación de quien cobra. |
| ¿Cuánto cuesta mantenerlo? | Miguel | Nada: todo en planes gratuitos. El límite es YouTube, unas 100 búsquedas nuevas al día, y por eso guardamos las búsquedas 6 h. |
| ¿Qué pasa si el conductor olvida finalizar? | Rafael | Lo vimos en una prueba real: el GPS sigue midiendo. Es nuestra siguiente mejora: avisar o finalizar solo tras un rato parado en el destino. |
| ¿Cómo os organizasteis? | Miguel | Scrum con sprints de una semana, issues y milestones en GitHub, una rama y una PR revisada por issue, demo y retrospectiva al cerrar cada sprint. |

---

## Consejos para el día

- **Hablad al profesor, no a la pantalla.** Las diapositivas son apoyo; el texto de este guion es orientativo, no lo leáis palabra por palabra.
- **Cada uno termina dando paso al siguiente** con la frase de transición, a su hora de fin. Así no hay silencios entre partes.
- **Durante una demo, narrad lo que hacéis** («ahora pulso…», «fijaos en el proyector…»).
- **Si algo falla, no lo arregléis en directo:** «os lo enseño en vídeo» y seguid.
- **4:30 cada uno.** Seña a los 4:00, y cada parte indica qué recortar si vais tarde.
