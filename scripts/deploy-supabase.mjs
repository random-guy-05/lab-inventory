// Sets up a Supabase project for Lab Inventory: tables, the workspace edge function, sign-in settings, and config.js.
// Usage: SUPABASE_ACCESS_TOKEN=sbp_… [REQUIRE_EMAIL_CONFIRMATION=1] [SMTP_HOST=… SMTP_PORT=… SMTP_USER=… SMTP_PASS=… SMTP_SENDER=…] node scripts/deploy-supabase.mjs <project-ref> <site-url>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [ref, siteUrl] = process.argv.slice(2);
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !siteUrl || !token) {
  console.error('Usage: SUPABASE_ACCESS_TOKEN=sbp_… node scripts/deploy-supabase.mjs <project-ref> <site-url>');
  process.exit(1);
}
const base = 'https://api.supabase.com/v1/projects/' + ref;
async function call(path, options = {}) {
  const response = await fetch(base + path, { ...options, headers: { Authorization: 'Bearer ' + token, ...options.headers } });
  const text = await response.text();
  if (!response.ok) throw new Error(path + ' failed (' + response.status + '): ' + text);
  return text ? JSON.parse(text) : {};
}
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// 1. Tables and access rules.
await call('/database/query', json('POST', { query: readFileSync(join(root, 'supabase/schema.sql'), 'utf8') }));
console.log('✓ Database tables ready');

// 2. The edge function, uploaded with every module it imports from the app.
const entry = 'supabase/functions/workspace/index.js';
const files = new Set();
(function walk(file) {
  if (files.has(file)) return;
  files.add(file);
  for (const [, spec] of readFileSync(join(root, file), 'utf8').matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
    walk(relative(root, normalize(join(root, dirname(file), spec))));
  }
})(entry);
const form = new FormData();
form.append('metadata', JSON.stringify({ name: 'workspace', entrypoint_path: entry, verify_jwt: false }));
for (const file of files) form.append('file', new Blob([readFileSync(join(root, file))], { type: 'application/javascript' }), file);
await call('/functions/deploy?slug=workspace', { method: 'POST', body: form });
console.log('✓ Edge function deployed (' + files.size + ' files)');

// 3. Email and password sign-in, with password reset links that return to the app. Accounts are ready immediately;
// set REQUIRE_EMAIL_CONFIRMATION=1 (with SMTP_* settings, so members actually receive the email) to confirm addresses first.
const site = siteUrl.replace(/\/?$/, '/');
const template = (name) => readFileSync(join(root, 'supabase/templates', name + '.html'), 'utf8');
await call('/config/auth', json('PATCH', {
  site_url: site, uri_allow_list: [site + '**', 'http://127.0.0.1:8000/**', 'http://localhost:8000/**'].join(','),
  mailer_autoconfirm: process.env.REQUIRE_EMAIL_CONFIRMATION !== '1', password_min_length: 8, external_email_enabled: true, disable_signup: false,
  // Supabase's built-in sender only reaches your own Supabase team, so lab members need a real mail server.
  // Branded templates also require one on the free plan.
  ...(process.env.SMTP_HOST ? {
    mailer_subjects_confirmation: 'Confirm your Lab Inventory account', mailer_templates_confirmation_content: template('confirmation'),
    mailer_subjects_recovery: 'Reset your Lab Inventory password', mailer_templates_recovery_content: template('recovery'),
    smtp_host: process.env.SMTP_HOST, smtp_port: process.env.SMTP_PORT || '465', smtp_user: process.env.SMTP_USER,
    smtp_pass: process.env.SMTP_PASS, smtp_admin_email: process.env.SMTP_SENDER || process.env.SMTP_USER, smtp_sender_name: 'Lab Inventory',
    rate_limit_email_sent: 60,
  } : {}),
}));
console.log('✓ Sign-in settings updated' + (process.env.REQUIRE_EMAIL_CONFIRMATION === '1' ? ', with email confirmation' : '') +
  (process.env.SMTP_HOST ? ', sending from ' + process.env.SMTP_HOST : ''));

// 4. The public connection details the browser needs.
const keys = await call('/api-keys');
const key = keys.find((entry) => entry.type === 'publishable')?.api_key ?? keys.find((entry) => entry.name === 'anon')?.api_key;
writeFileSync(join(root, 'config.js'), '// Public Supabase connection details. Written by scripts/deploy-supabase.mjs.\n' +
  `export const supabaseUrl = 'https://${ref}.supabase.co';\nexport const supabaseKey = '${key}';\n`);
console.log('✓ config.js written');
