import { defaultAlertPreferences, validAlertPreferences } from './alert-preferences.js';
import { reportChangeError } from './report-validation.js';
import { orderChangeError } from './order-validation.js';
import { equipmentChangeError } from './equipment-validation.js';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { seed } from './workspace-data.js';
import { validateInventory } from './workspace-validation.js';

const derive = promisify(scrypt);
const workspaceKey = createHash('sha256').update(import.meta.url).digest('hex').slice(0, 12);
const directory = resolve(process.env.LAB_INVENTORY_DIR || join(homedir(), '.lab-inventory', workspaceKey));
const port = Number(process.env.LAB_INVENTORY_PORT || 8000);
const secureCookie = process.env.LAB_INVENTORY_SECURE_COOKIE === '1' ? '; Secure' : '';
const maxBody = 16 * 1024 * 1024;
const sessionAge = 7 * 24 * 60 * 60;
const sessionName = ['lab_inventory', port].join('_');
mkdirSync(directory, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(resolve(directory, 'workspace.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS inventory (id INTEGER PRIMARY KEY CHECK (id = 1), revision INTEGER NOT NULL, payload TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS members (name TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('owner','editor','viewer')), password TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS alert_preferences (member TEXT PRIMARY KEY REFERENCES members(name) ON DELETE CASCADE, payload TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(name) ON DELETE CASCADE, expires INTEGER NOT NULL);
`);
db.prepare('INSERT OR IGNORE INTO inventory VALUES (1, 0, ?)').run(JSON.stringify(seed));
const ownerExists = () => Boolean(db.prepare("SELECT name FROM members WHERE role = 'owner'").get());
const setupCode = ownerExists() ? '' : randomBytes(18).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('hex');
const validName = (name) => typeof name === 'string' && /^[a-z][a-z0-9_.-]{2,39}$/.test(name);
const validPassword = (value) => typeof value === 'string' && value.length >= 12 && value.length <= 128;
const now = () => Math.floor(Date.now() / 1000);
const validLabName = (value) => typeof value === 'string' && value.trim() === value && value.length >= 1 && value.length <= 60 && !/[<>]/.test(value);
const labName = () => db.prepare("SELECT value FROM settings WHERE key = 'lab_name'").get()?.value ?? 'My Lab';
const setLabName = (value) => db.prepare("INSERT INTO settings VALUES ('lab_name', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(value);

const allowedFiles = new Map([
  ['/', ['index.html', 'text/html']], ['/index.html', ['index.html', 'text/html']],
  ['/sign-in', ['index.html', 'text/html']], ['/setup', ['index.html', 'text/html']],
  ...['app', 'barcode', 'csv', 'stock', 'workspace-data', 'workspace-client', 'alerts', 'notebook', 'notebook-content', 'import-csv', 'equipment', 'equipment-data', 'reports', 'storage-grid', 'stock-data', 'spreadsheets', 'protocols', 'sample-types', 'sample-type-editor', 'report-signoffs', 'alert-preferences', 'illustrations', 'theme', 'tooltip'].map((name) =>
    ['/' + name + '.js', [name + '.js', 'text/javascript']]),
  ['/style.css', ['style.css', 'text/css']],
  ['/vendor/xlsx.mini.min.js', ['vendor/xlsx.mini.min.js', 'text/javascript']],
]);
function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
function json(response, status, body, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  response.end(JSON.stringify(body));
}
function cookie(value, maxAge) {
  return sessionName + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + secureCookie;
}
function sessionToken(request) {
  return request.headers.cookie?.split(';').map((entry) => entry.trim())
    .find((entry) => entry.startsWith(sessionName + '='))?.slice(sessionName.length + 1) ?? '';
}
function memberFor(request) {
  const token = sessionToken(request);
  if (!token) return undefined;
  return db.prepare(`SELECT name, role FROM members JOIN sessions ON member = name
    WHERE token = ? AND expires > ?`).get(hash(token), now());
}
function signIn(response, member) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now());
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), member.name, now() + sessionAge);
  json(response, 200, { member }, { 'Set-Cookie': cookie(token, sessionAge) });
}
async function passwordRecord(password, salt = randomBytes(24).toString('hex')) {
  const key = await derive(password, salt, 64);
  return salt + ':' + key.toString('hex');
}
const dummyPassword = await passwordRecord(randomBytes(20).toString('hex'));
async function verifyPassword(record, password) {
  const [salt] = record.split(':');
  const candidate = await passwordRecord(password, salt);
  return timingSafeEqual(Buffer.from(record), Buffer.from(candidate));
}
const attempts = new Map();
function limitAuthentication(request) {
  const time = Date.now();
  for (const [key, entry] of attempts) if (entry.until <= time) attempts.delete(key);
  const address = request.socket.remoteAddress;
  const entry = attempts.get(address) ?? { count: 0, until: time + 10 * 60_000 };
  if (++entry.count > 20) fail(429, 'Too many sign-in attempts. Try again in ten minutes.');
  attempts.set(address, entry);
}
async function requestJson(request) {
  if (request.headers['sec-fetch-site'] === 'cross-site' ||
      (request.headers.origin && !['http://', 'https://'].some((scheme) => request.headers.origin === scheme + request.headers.host))) {
    fail(403, 'This request must come from the workspace.');
  }
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') fail(415, 'Use a JSON request.');
  if (Number(request.headers['content-length']) > maxBody) fail(413, 'The workspace exceeds the server size limit.');
  let size = 0;
  const pieces = [];
  for await (const piece of request) {
    size += piece.length;
    if (size > maxBody) fail(413, 'The workspace exceeds the server size limit.');
    pieces.push(piece);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(pieces).toString('utf8')); }
  catch { fail(400, 'Invalid JSON request.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Expected an object.');
  return data;
}
function readInventory() {
  const row = db.prepare('SELECT revision, payload FROM inventory WHERE id = 1').get();
  return { revision: row.revision, state: JSON.parse(row.payload) };
}
function writeInventory(response, member, body, restore = false) {
  const previous = readInventory();
  if (body.revision !== previous.revision) return json(response, 409, { error: 'Inventory changed in another session. Refresh before trying again.' });
  const proposed = body.state;
  if (!validateInventory(proposed)) fail(400, 'The proposed workspace has an invalid record or location.');
  if (!restore) {
    if (member.role !== 'owner' && JSON.stringify(proposed.itemTypes ?? []) !== JSON.stringify(previous.state.itemTypes ?? [])) {
      fail(403, 'Only the owner can edit item types.');
    }
    const ruleError = equipmentChangeError(previous.state.equipment, proposed.equipment, member);
    if (ruleError) fail(403, ruleError);
    const orderError = orderChangeError(previous.state, proposed, member);
    if (orderError) fail(403, orderError);
    const reportError = reportChangeError(previous.state.reports ?? [], proposed.reports ?? [], member.name, (name) =>
      Boolean(db.prepare("SELECT name FROM members WHERE name = ? AND role != 'viewer'").get(name)));
    if (reportError) fail(403, reportError);
  }
  const event = body.event;
  if (typeof event?.message !== 'string' || !event.message.trim() || event.message.length > 2000) {
    fail(400, 'Expected an activity description.');
  }
  const history = [{
    message: event.message, actor: member.name, date: new Date().toISOString(),
    ...(typeof event.box === 'string' ? { box: event.box } : {}),
    ...(typeof event.destination === 'string' ? { destination: event.destination } : {}),
    ...(typeof event.document === 'string' ? { document: event.document } : {}),
    ...(event.lineage === true ? { lineage: true } : {}),
    ...(Array.isArray(event.ids) && event.ids.every((id) => typeof id === 'string') ? { ids: event.ids.slice(0, 5000) } : {}),
  }, ...previous.state.history];
  const state = { ...proposed, history };
  const payload = JSON.stringify(state);
  if (Buffer.byteLength(payload) > maxBody) fail(413, 'The workspace exceeds the server size limit.');
  const result = db.prepare('UPDATE inventory SET payload = ?, revision = revision + 1 WHERE id = 1 AND revision = ?')
    .run(payload, previous.revision);
  if (!result.changes) return json(response, 409, { error: 'Inventory changed in another session. Refresh before trying again.' });
  return json(response, 200, { revision: previous.revision + 1, state });
}
async function api(request, response, pathname) {
  const method = request.method;
  const member = memberFor(request);
  if (method === 'GET' && pathname === '/api/workspace') {
    return json(response, 200, { shared: true, setup: !ownerExists(), member: member ?? null, name: labName() });
  }
  if (method === 'POST' && (pathname === '/api/setup' || pathname === '/api/sign-in')) {
    limitAuthentication(request);
    const { name, password, code, lab } = await requestJson(request);
    if (pathname === '/api/setup') {
      if (ownerExists() || !setupCode || code !== setupCode) fail(403, 'Invalid or expired setup code.');
      if (!validName(name) || !validPassword(password)) fail(400, 'Use a lowercase username and a password of at least 12 characters.');
      if (lab !== undefined && !validLabName(lab)) fail(400, 'Use a lab name of 1–60 characters without angle brackets.');
      const record = await passwordRecord(password);
      if (ownerExists()) fail(409, 'Setup is already complete.');
      db.prepare('INSERT INTO members VALUES (?, ?, ?)').run(name, 'owner', record);
      if (lab) setLabName(lab);
      return signIn(response, { name, role: 'owner' });
    }
    const account = validName(name) ? db.prepare('SELECT name, role, password FROM members WHERE name = ?').get(name) : undefined;
    const match = await verifyPassword(account?.password ?? dummyPassword, validPassword(password) ? password : '');
    if (!match || !account) fail(401, 'Incorrect username or password.');
    attempts.delete(request.socket.remoteAddress);
    return signIn(response, { name: account.name, role: account.role });
  }
  if (!member) fail(401, 'Sign in to access this workspace.');
  if (method === 'POST' && pathname === '/api/sign-out') {
    await requestJson(request);
    db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(sessionToken(request)));
    return json(response, 200, {}, { 'Set-Cookie': cookie('', 0) });
  }
  if (pathname === '/api/alert-preferences' && ['GET', 'PUT'].includes(method)) {
    if (method === 'PUT') {
      const value = await requestJson(request);
      if (!validAlertPreferences(value)) fail(400, 'Invalid notification preferences.');
      const preferences = Object.fromEntries(Object.keys(defaultAlertPreferences).map((key) => [key, value[key]]));
      db.prepare('INSERT INTO alert_preferences VALUES (?, ?) ON CONFLICT(member) DO UPDATE SET payload = excluded.payload')
        .run(member.name, JSON.stringify(preferences));
      return json(response, 200, preferences);
    }
    const row = db.prepare('SELECT payload FROM alert_preferences WHERE member = ?').get(member.name);
    return json(response, 200, row ? JSON.parse(row.payload) : defaultAlertPreferences);
  }
  if (method === 'PUT' && pathname === '/api/workspace') {
    if (member.role !== 'owner') fail(403, 'Only the owner can rename the workspace.');
    const { name } = await requestJson(request);
    if (!validLabName(name)) fail(400, 'Use a lab name of 1–60 characters without angle brackets.');
    setLabName(name);
    return json(response, 200, { name });
  }
  if (method === 'GET' && pathname === '/api/report-signers') {
    if (member.role === 'viewer') fail(403, 'Report sign-offs require edit access.');
    return json(response, 200, { members: db.prepare("SELECT name FROM members WHERE role != 'viewer' ORDER BY name").all() });
  }
  if (method === 'GET' && pathname === '/api/inventory') return json(response, 200, readInventory());
  if (method === 'PUT' && pathname === '/api/inventory') {
    if (member.role === 'viewer') fail(403, 'This account has read access.');
    return writeInventory(response, member, await requestJson(request));
  }
  if (pathname === '/api/backup' && ['GET', 'POST'].includes(method)) {
    if (member.role !== 'owner') fail(403, 'Only the owner can use backups.');
    if (method === 'GET') return json(response, 200, readInventory(), {
      'Content-Disposition': 'attachment; filename="lab-inventory-backup.json"',
    });
    const { revision, state } = await requestJson(request);
    return writeInventory(response, member, { revision, state, event: { message: 'Restored inventory from a backup' } }, true);
  }
  if (pathname === '/api/members' && ['GET', 'POST', 'DELETE'].includes(method)) {
    if (member.role !== 'owner') fail(403, 'Only the owner can manage members.');
    if (method === 'GET') return json(response, 200, { members: db.prepare('SELECT name, role FROM members ORDER BY name').all() });
    const { name, password, role } = await requestJson(request);
    if (!validName(name)) fail(400, 'Use a lowercase username of 3–40 characters.');
    if (method === 'DELETE') {
      const removed = db.prepare("DELETE FROM members WHERE name = ? AND role != 'owner'").run(name);
      if (!removed.changes) fail(404, 'That member could not be removed.');
      return json(response, 200, {});
    }
    if (!validPassword(password) || !['editor', 'viewer'].includes(role)) fail(400, 'Choose a role and use a password of at least 12 characters.');
    const record = await passwordRecord(password);
    const added = db.prepare('INSERT OR IGNORE INTO members VALUES (?, ?, ?)').run(name, role, record);
    if (!added.changes) fail(409, 'That username is already in use.');
    return json(response, 201, {});
  }
  fail(404, 'This workspace endpoint does not exist.');
}
createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    response.setHeader('Cache-Control', 'no-store');
    if (pathname.startsWith('/api/')) return await api(request, response, pathname);
    const file = allowedFiles.get(pathname);
    if (!file || !['GET', 'HEAD'].includes(request.method)) fail(404, 'File not found.');
    const [filename, contentType] = file;
    response.setHeader('Content-Security-Policy',
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com");
    response.writeHead(200, { 'Content-Type': contentType + (contentType.startsWith('text') ? '; charset=utf-8' : '') });
    response.end(request.method === 'HEAD' ? undefined : readFileSync(new URL(filename, import.meta.url)));
  } catch (error) {
    if (response.headersSent) return response.end();
    if (!error.status) console.error(error);
    json(response, error.status ?? 500, { error: error.status ? error.message : 'The workspace server could not finish this request.' });
  }
}).listen(port, '127.0.0.1', () => {
  const address = 'http://127.0.0.1:' + port;
  // The setup token travels in the URL fragment, so it never reaches server or proxy logs.
  const setupLink = setupCode && address + '/setup#' + setupCode;
  console.log((setupLink ? 'Create the owner account: ' + setupLink + '\n' : '') + 'Lab Inventory is running at ' + address);
  if (!setupLink) return;
  const open = process.env.LAB_INVENTORY_OPEN ?? (process.stdout.isTTY ? '1' : '0');
  if (open !== '1') return;
  const [command, ...args] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', '""'] : ['xdg-open'];
  try { spawn(command, [...args, setupLink], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
  catch { /* The printed link still works when no browser can be opened. */ }
});
