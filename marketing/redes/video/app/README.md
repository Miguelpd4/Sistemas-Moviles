# Vídeos con pantallas de la app

Vídeos verticales (1080 × 1920, 30 fps, con sonido propio sin derechos) hechos con capturas reales de COPI y datos de demostración. Los publicados están en `public/redes/videos/`.

- `videos.js`: el guion de cada vídeo, por escenas:
  - `hook`: texto de gancho, mensajes de chat, emoji o cuenta atrás;
  - `phone`: el móvil con una captura, con desplazamiento, marco, toque, aviso y confeti;
  - `end`: el cierre con la web.
- `template.html`: la composición; dibuja cualquier instante con `window.render(t)`.
- `build.js`: graba cada vídeo fotograma a fotograma con Playwright, genera el sonido con ffmpeg y lo junta en `out/copi-<id>.mp4`.

## Cómo rehacerlos

1. Capturas: la web compilada (`npm run build:web`) con Supabase simulado, en un móvil de 390 × 844 a 3× (1170 px de ancho). Van en `scene/img/` junto a `template.html`, con los nombres que usa `videos.js` (`musica-oscuro.png`, `bea-koro-oscuro.png`…). También hacen falta las fuentes de `assets/fonts` en `scene/fonts/` y `marketing/marca/svg/copi-icono-app.svg` en `scene/img/`.
2. Ver unos fotogramas antes de grabar:

   ```bash
   node build.js --fotos esto-es-copi 2,6,10
   ```

3. Grabar uno o todos (sin id, todos):

   ```bash
   node build.js esto-es-copi
   ```

Las coordenadas de `ring` y `tap` están en píxeles de la captura (1170 de ancho).
