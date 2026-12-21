import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { emptyWorkspace, seed } from '../src/workspace/workspace-data.js';
import { validateInventory } from '../src/workspace/workspace-validation.js';
import { defaultLabName, nextWorkspace, RuleError, uniqueMemberName, validLabName } from '../src/workspace/workspace-rules.js';

const owner = { name: 'Maya Chen', role: 'owner' };
const editor = { name: 'Sam Lee', role: 'editor' };
const viewer = { name: 'Ana Ruiz', role: 'viewer' };
const members = [owner, editor, viewer];
const freezer = { id: 'f1', parent: '', name: 'Main −80', type: 'Freezer' };
const change = (member, proposed, extra = {}) => nextWorkspace({
  previous: emptyWorkspace(), proposed, event: { message: 'Added Main −80' }, member, members, now: new Date('2026-12-05T10:00:00Z'), ...extra,
});
const rejects = (fn, status, pattern) => assert.throws(fn, (error) => error instanceof RuleError && error.status === status && pattern.test(error.message));

test('new labs start empty and valid, and the demo seed stays valid', () => {
  const state = emptyWorkspace();
  assert.deepEqual([state.nodes, state.samples, state.stockData.orders, state.equipment.instruments, state.notebook.documents], [[], [], [], [], []]);
  assert.ok(change(owner, { ...state, nodes: [freezer] }));
  assert.ok(validateInventory(seed));
});

test('saves stamp the activity entry with the member name on the server side', () => {
  const state = change(editor, { ...emptyWorkspace(), nodes: [freezer], history: [{ message: 'forged', actor: 'Someone else', date: '2020-01-01' }] });
  assert.deepEqual(state.history, [{ message: 'Added Main −80', actor: 'Sam Lee', date: '2026-12-05T10:00:00.000Z' }]);
  assert.deepEqual(state.nodes, [freezer]);
});

test('roles are enforced', () => {
  rejects(() => change(viewer, { ...emptyWorkspace(), nodes: [freezer] }), 403, /read access/);
  rejects(() => change(editor, { ...emptyWorkspace(), itemTypes: [] }, { previous: { ...emptyWorkspace(), itemTypes: undefined }, proposed: { ...emptyWorkspace(), itemTypes: [{ name: 'Cell line', fields: [] }] } }), 403, /owner/);
  rejects(() => change(editor, emptyWorkspace(), { restore: true }), 403, /restore/);
  assert.ok(change(owner, { ...emptyWorkspace(), nodes: [freezer] }, { restore: true }));
});

test('invalid workspaces and missing activity descriptions are rejected', () => {
  rejects(() => change(owner, { ...emptyWorkspace(), nodes: [{ id: 'b', parent: 'missing', name: 'Box', type: 'Box' }] }), 400, /invalid/);
  rejects(() => change(owner, { ...emptyWorkspace(), nodes: [freezer] }, { event: { message: '  ' } }), 400, /activity/);
  rejects(() => change(owner, null), 400, /invalid/);
});

test('member names stay unique within a lab', () => {
  assert.equal(uniqueMemberName('Maya Chen', 'maya@lab.org', []), 'Maya Chen');
  assert.equal(uniqueMemberName('Maya Chen', 'maya@lab.org', ['Maya Chen']), 'Maya Chen (maya)');
  assert.equal(uniqueMemberName('Maya Chen', 'maya@lab.org', ['Maya Chen', 'Maya Chen (maya)']), 'Maya Chen 2');
  assert.equal(uniqueMemberName('', 'sam.lee@lab.org', []), 'sam.lee');
  assert.equal(uniqueMemberName('<script>', 'x@lab.org', []), 'x');
  assert.ok(validLabName('Chen Lab') && !validLabName('') && !validLabName(' Chen Lab') && !validLabName('a'.repeat(61)) && !validLabName('<b>'));
  assert.equal(defaultLabName('Maya Chen'), 'Chen Lab');
  assert.equal(defaultLabName('Dr. Maya Chen, PhD'), 'Chen Lab');
  assert.equal(defaultLabName('John Smith Jr.'), 'Smith Lab');
  assert.equal(defaultLabName('Maya'), 'Maya Lab');
  assert.equal(defaultLabName('   '), '');
});

test('the local preview server serves the app but not deploy files or secrets', { timeout: 10_000 }, async () => {
  const listener = createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  const server = spawn(process.execPath, ['server.js'], { env: { ...process.env, LAB_INVENTORY_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await once(server.stdout, 'data');
    const base = 'http://127.0.0.1:' + port;
    const status = async (path) => (await fetch(base + path)).status;
    const page = await fetch(base);
    const head = await fetch(base, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), String((await page.arrayBuffer()).byteLength));
    assert.equal(await head.text(), '');
    assert.equal(await status('/%ZZ'), 400);
    for (const path of ['/src/inventory/spreadsheets.js', '/src/workspace/workspace-client.js', '/app.js', '/config.js', '/vendor/supabase.js', '/style.css']) assert.equal(await status(path), 200, path);
    for (const path of ['/supabase/schema.sql', '/scripts/deploy-supabase.mjs', '/tests/workspace.test.js', '/.git/config', '/%2e%2e/%2e%2e/etc/passwd', '/README.md']) {
      assert.equal(await status(path), 404, path);
    }
  } finally { server.kill(); }
});
