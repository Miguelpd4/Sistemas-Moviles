// #36 · Manda las notificaciones push apuntadas en push_outbox con Firebase Cloud Messaging (API
// HTTP v1). La despiertan la base de datos (pg_net, al apuntar un aviso) y pg_cron cada 10 min.
// No acepta contenido de fuera: solo vacía la cola, así que llamarla de más no hace daño.
// Secreto necesario (Supabase → Edge Functions → Secrets): FCM_SERVICE_ACCOUNT, el JSON de la
// cuenta de servicio de Firebase (Configuración del proyecto → Cuentas de servicio → Generar clave).
// Despliegue: npx supabase functions deploy send-push --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'npm:jose@5';

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
type Push = { id: number; user_id: string; kind: string; title: string; body: string; url: string; tokens: string[] };

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

let cached: { token: string; until: number } | null = null;

function readAccount(): ServiceAccount | null {
  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!data.project_id || !data.client_email || !data.private_key) return null;
    return { project_id: data.project_id, client_email: data.client_email, private_key: data.private_key };
  } catch {
    return null;
  }
}

/** Token de acceso de Google (dura 1 h; se reutiliza mientras le quedan más de 5 min). */
async function accessToken(account: ServiceAccount): Promise<string> {
  if (cached && cached.until > Date.now() + 5 * 60_000) return cached.token;
  const key = await importPKCS8(account.private_key, 'RS256');
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!response.ok) throw new Error(`Google no ha dado el token de acceso (${response.status})`);
  const data = (await response.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, until: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

/** Manda un aviso a un móvil. 'gone': el token ya no vale (app desinstalada…) y hay que borrarlo. */
async function sendOne(account: ServiceAccount, auth: string, push: Push, token: string): Promise<'ok' | 'gone' | string> {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: push.title, body: push.body },
        data: { url: push.url, kind: push.kind },
        android: { priority: 'HIGH', notification: { channel_id: 'avisos', color: '#FF6A1A', sound: 'default' } },
      },
    }),
  });
  if (response.ok) return 'ok';
  const text = await response.text();
  if (response.status === 404 || text.includes('UNREGISTERED') || (response.status === 400 && text.includes('registration token'))) {
    return 'gone';
  }
  return `FCM ${response.status}: ${text.slice(0, 300)}`;
}

Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return Response.json({ error: 'Faltan las variables de Supabase' }, { status: 500 });
  const account = readAccount();
  // Sin Firebase configurado no se reserva nada: los avisos esperan (hasta un día) a que se configure.
  if (!account) return Response.json({ error: 'Falta el secreto FCM_SERVICE_ACCOUNT (o no es válido)' }, { status: 503 });
  const admin = createClient(url, key, { auth: { persistSession: false } });

  const { data, error } = await admin.rpc('claim_push_batch', { p_limit: 100 });
  if (error) {
    console.error('send-push: no se ha podido leer la cola', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
  const pushes = (data ?? []) as Push[];
  if (pushes.length === 0) return Response.json({ sent: 0 });

  let auth: string;
  try {
    auth = await accessToken(account);
  } catch (err) {
    console.error('send-push:', err);
    return Response.json({ error: String(err) }, { status: 502 });
  }

  let sent = 0;
  const gone: string[] = [];
  for (const push of pushes) {
    const results = await Promise.all(push.tokens.map((token) => sendOne(account, auth, push, token)));
    push.tokens.forEach((token, i) => results[i] === 'gone' && gone.push(token));
    const errors = results.filter((result) => result !== 'ok' && result !== 'gone');
    const ok = results.some((result) => result === 'ok') || (push.tokens.length > 0 && errors.length === 0);
    if (ok) sent += 1;
    await admin
      .from('push_outbox')
      .update(ok || push.tokens.length === 0 ? { sent_at: new Date().toISOString(), error: errors[0] ?? null } : { error: errors[0] ?? 'Sin móviles' })
      .eq('id', push.id);
  }
  if (gone.length > 0) await admin.from('push_tokens').delete().in('token', gone);
  console.log(`send-push: ${sent} de ${pushes.length} avisos enviados; ${gone.length} móviles dados de baja`);
  return Response.json({ sent, total: pushes.length, removed: gone.length });
});
