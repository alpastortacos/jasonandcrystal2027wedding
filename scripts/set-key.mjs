// Copies a downloaded service-account JSON key into .env.local (as GOOGLE_SERVICE_ACCOUNT_KEY, on one
// line, in single quotes), then checks that the site can open the Sheet.
//
//   node scripts/set-key.mjs "C:\Users\you\Downloads\wedding-site-abc123.json"
//   node scripts/set-key.mjs --check      # only test the connection with what's in .env.local
//
// The key never leaves this machine except to sign in to Google. It prints only the account's email.
import fs from 'node:fs';

const ENV = '.env.local';
const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node scripts/set-key.mjs <path to the downloaded .json key>   (or --check)');
  process.exit(1);
}

if (arg !== '--check') {
  let key;
  try {
    key = JSON.parse(fs.readFileSync(arg, 'utf8'));
  } catch (err) {
    console.error(`Couldn't read a JSON key from ${arg}: ${err.message}`);
    process.exit(1);
  }
  if (key.type !== 'service_account' || !key.client_email || !key.private_key) {
    console.error('That file is not a service-account key (it needs type "service_account", client_email and private_key).');
    process.exit(1);
  }
  const line = `GOOGLE_SERVICE_ACCOUNT_KEY='${JSON.stringify(key)}'`;
  let env = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : fs.readFileSync('.env.example', 'utf8');
  env = /^GOOGLE_SERVICE_ACCOUNT_KEY=.*$/m.test(env)
    ? env.replace(/^GOOGLE_SERVICE_ACCOUNT_KEY=.*$/m, () => line)
    : env.replace(/\s*$/, '\n') + line + '\n';
  fs.writeFileSync(ENV, env);
  console.log(`Saved the key to ${ENV}.`);
  console.log(`Service account email: ${key.client_email}`);
}

// Connection check.
const { loadEnv } = await import('vite');
for (const [k, v] of Object.entries(loadEnv('development', process.cwd(), ''))) process.env[k] = v;
const { sheetsApi } = await import('../api/_lib/backend.js');
const email = (() => { try { return JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY).client_email; } catch { return 'the service account'; } })();
if (!process.env.GOOGLE_SHEET_ID) {
  console.error(`\nGOOGLE_SHEET_ID is empty in ${ENV}. Paste the id from the Sheet's URL.`);
  process.exit(1);
}
try {
  const meta = await sheetsApi('?fields=' + encodeURIComponent('properties(title),sheets(properties(title))'));
  console.log(`\n✔ Connected to "${meta.properties.title}". Tabs: ${meta.sheets.map((s) => s.properties.title).join(', ')}`);
  if (!meta.sheets.some((s) => s.properties.title === 'Settings')) console.log('Next: npm run setup-sheet');
} catch (err) {
  const m = err.message;
  console.error('\n✘ ' + m);
  if (/sign-in failed|invalid.grant|invalid.client/i.test(m)) {
    console.error('→ Google rejected the key. It may have been deleted, or the file is from another project. Create a new JSON key and run this script again with it.');
  } else if (/has not been used|is disabled|SERVICE_DISABLED/i.test(m)) {
    console.error('→ Turn on the Google Sheets API for this project (APIs & Services → Library → Google Sheets API → Enable), wait a minute, and run: node scripts/set-key.mjs --check');
  } else if (/permission|forbidden|403/i.test(m)) {
    console.error(`→ Share the Sheet with ${email} as an Editor, then run: node scripts/set-key.mjs --check`);
  } else if (/not found|404/i.test(m)) {
    console.error(`→ Check GOOGLE_SHEET_ID in ${ENV}: it should be the long id from the Sheet's URL.`);
  }
  process.exit(1);
}
