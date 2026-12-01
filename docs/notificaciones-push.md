# Notificaciones push (#36)

COPI avisa con la app cerrada de tres cosas:

| Aviso | Cuándo | Qué abre al tocarlo |
| --- | --- | --- |
| Viaje terminado | Al finalizar el viaje: «Te toca pagar 4,20 € a Álvaro», «Te deben 8,40 €» o el resumen | Resumen del viaje |
| Turno de DJ | Cuando te toca elegir canción en los turnos de DJ | Música |
| Pagos pendientes | Cada día a las 18:07 UTC (19:07 en invierno en España), si debes algo de hace más de 20 h y menos de 30 días; como mucho cada dos días | Cuentas |

Solo en **Android**. En la web (iPhone) no llegan con la página cerrada; allí siguen los avisos de partida dentro de la sala.

## Cómo funciona

1. La app pide permiso (Perfil → Notificaciones) y guarda el token de FCM del móvil con la RPC `register_push_token` (tabla `push_tokens`, cada uno ve solo los suyos).
2. La base de datos apunta los avisos en `push_outbox` (disparadores de `end_trip` y de los turnos de DJ, y `push_debt_reminders` con pg_cron) y despierta a la Edge Function `send-push` con pg_net.
3. `send-push` manda cada aviso con la API HTTP v1 de Firebase Cloud Messaging y borra los tokens que ya no valen. pg_cron la llama además cada 10 min por si algún aviso se quedó sin mandar (se reintenta 3 veces durante un día).

## Configuración (una vez)

Hace falta un proyecto de Firebase (gratis). **Nada de esto va en el chat ni en el código**, salvo `google-services.json`, que no es secreto.

1. En <https://console.firebase.google.com> crea un proyecto (por ejemplo «copi-uco»). Analytics no hace falta.
2. Añade una app **Android** con el paquete `es.uco.copi` y descarga `google-services.json`.
3. Copia `google-services.json` en la raíz del proyecto (junto a `app.config.ts`). Se puede subir al repo.
4. Recompila el APK (hace falta por las notificaciones y por el micrófono de «Hablar»):

   ```bash
   npx expo prebuild --clean
   npx expo run:android --variant release --device
   ```

5. En Firebase → Configuración del proyecto → **Cuentas de servicio** → «Generar nueva clave privada». Se descarga un JSON.
6. En Supabase → Edge Functions → **Secrets**, crea el secreto `FCM_SERVICE_ACCOUNT` y pega dentro **todo** el contenido de ese JSON. Después borra el archivo del ordenador.
7. Despliega la función (si no lo está ya):

   ```bash
   npx supabase functions deploy send-push --no-verify-jwt
   ```

## Probarlo

1. En el móvil: Perfil → Notificaciones → activar (acepta el permiso).
2. Con otro móvil, haz un viaje corto (o un viaje de demostración) y finalízalo. Con la app cerrada debe llegar «Habéis llegado a …» con lo que te toca pagar.
3. Turnos de DJ: con 3 personas, que otro empiece los turnos; cuando te toque, llega «¡Te toca ser DJ!».
4. Si no llega, mira en Supabase → Edge Functions → `send-push` → Logs (sale cuántos se han mandado o el error de FCM) y la tabla `push_outbox` (columna `error`).

Si Perfil dice «se compiló sin Firebase», el APK se hizo sin `google-services.json`: cópialo y recompila con `--clean`.
