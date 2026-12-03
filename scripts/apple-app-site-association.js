// Tras `expo export --platform web`: escribe dist/.well-known/apple-app-site-association, el archivo
// con el que el iPhone comprueba que la app de COPI puede abrir https://<dominio>/c/<codigo>
// (Universal Link, docs/ios.md). Necesita el Team ID de la cuenta de Apple en la variable
// APPLE_TEAM_ID (en Vercel → Settings → Environment Variables). No es secreto. Sin ella no se
// escribe nada y la pegatina abre la web en Safari, como hasta ahora.
const fs = require('node:fs');
const path = require('node:path');

const BUNDLE_ID = 'es.uco.copi';
const teamId = (process.env.APPLE_TEAM_ID ?? '').trim().toUpperCase();
if (teamId === '') {
  console.log('apple-app-site-association: sin APPLE_TEAM_ID; no se escribe (la pegatina abre la web en iPhone).');
  process.exit(0);
}
if (!/^[A-Z0-9]{10}$/.test(teamId)) {
  console.error(`apple-app-site-association: APPLE_TEAM_ID debe tener 10 letras o números (ahora vale "${teamId}").`);
  process.exit(1);
}
const appId = `${teamId}.${BUNDLE_ID}`;
const file = {
  applinks: {
    // «components» (iOS 13 o posterior) y «paths» (anteriores): solo /c/... abre la app.
    details: [{ appIDs: [appId], appID: appId, components: [{ '/': '/c/*' }], paths: ['/c/*'] }],
  },
};
const dir = path.join(__dirname, '..', 'dist', '.well-known');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'apple-app-site-association'), JSON.stringify(file, null, 2) + '\n');
console.log(`apple-app-site-association: ${appId} → /c/*`);
