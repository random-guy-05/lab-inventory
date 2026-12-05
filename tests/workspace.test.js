import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

async function freePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function startServer(port, directory) {
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, LAB_INVENTORY_PORT: String(port), LAB_INVENTORY_DIR: directory },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let stderr = '';
  server.stderr.on('data', (data) => { stderr += data; });
  const ready = new Promise((resolve, reject) => {
    server.stdout.on('data', (data) => {
      output += data;
      const setup = output.match(/\/setup#([a-zA-Z0-9_-]{24})\n/);
      if (output.includes('Lab Inventory is running at http://')) resolve(setup?.[1]);
    });
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error('Inventory server exited with code ' + code + '\n' + stderr)));
  });
  const address = 'http://127.0.0.1:' + port;
  const setupCode = await ready;
  return {
    setupCode,
    async request(path, { method = 'GET', body, token } = {}) {
      const response = await fetch(address + path, {
        method,
        headers: {
          ...(token ? { Cookie: token } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return { status: response.status, body: await response.json(),
        cookie: response.headers.get('set-cookie')?.split(';')[0], headers: response.headers };
    },
    async close() {
      if (server.exitCode !== null || server.signalCode !== null) return;
      server.kill();
      await once(server, 'exit');
    },
  };
}

test('shared workspace enforces roles and revisions and persists changes across restarts', { timeout: 15_000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lab-inventory-test-'));
  const port = await freePort();
  const credentials = { name: 'lab-owner', password: 'test-owner-password' };
  let server;
  try {
    server = await startServer(port, directory);
    assert.equal((await server.request('/api/inventory')).status, 401);
    assert.equal((await server.request('/.lab-inventory/workspace.sqlite')).status, 404);
    assert.equal((await server.request('/api/setup', { method: 'POST', body: { ...credentials, code: 'invalid' } })).status, 403);
    assert.equal((await server.request('/api/workspace')).body.name, 'My Lab');
    assert.equal((await server.request('/api/setup', { method: 'POST', body: { ...credentials, code: server.setupCode, lab: '<b>' } })).status, 400);
    const setup = await server.request('/api/setup', { method: 'POST', body: { ...credentials, code: server.setupCode, lab: 'Chen Lab' } });
    assert.equal((await server.request('/api/workspace')).body.name, 'Chen Lab');
    const owner = setup.cookie;
    assert.equal(setup.status, 200);
    assert.match(setup.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    for (const role of ['editor', 'viewer']) {
      const added = await server.request('/api/members', {
        token: owner, method: 'POST', body: { name: 'lab-' + role, password: 'test-member-password', role },
      });
      assert.equal(added.status, 201);
    }
    const signIn = async (role) => (await server.request('/api/sign-in', {
      method: 'POST', body: { name: 'lab-' + role, password: 'test-member-password' },
    })).cookie;
    const editor = await signIn('editor');
    const viewer = await signIn('viewer');
    assert.equal((await server.request('/api/workspace', { token: editor, method: 'PUT', body: { name: 'Hijacked' } })).status, 403);
    assert.equal((await server.request('/api/workspace', { token: owner, method: 'PUT', body: { name: 'Chen Lab · Core' } })).status, 200);
    assert.equal((await server.request('/api/workspace')).body.name, 'Chen Lab · Core');
    assert.equal((await server.request('/api/backup', { token: editor })).status, 403);
    const preferences = { muted: ['Stock'], followedOnly: true, boxes: ['box'], samples: [], documents: [] };
    assert.equal((await server.request('/api/alert-preferences', {
      token: viewer, method: 'PUT', body: { ...preferences, muted: ['unknown'] },
    })).status, 400);
    assert.deepEqual((await server.request('/api/alert-preferences', {
      token: viewer, method: 'PUT', body: preferences,
    })).body, preferences);
    assert.deepEqual((await server.request('/api/alert-preferences', { token: viewer })).body, preferences);
    assert.deepEqual((await server.request('/api/alert-preferences', { token: owner })).body.muted, []);

    const initial = (await server.request('/api/inventory', { token: viewer })).body;
    const sample = { ...initial.state.samples[0], id: 'SHARED-TEST', name: 'Shared tube', position: 'I9' };
    const next = { ...initial.state, samples: [...initial.state.samples, sample] };
    const body = { revision: initial.revision, state: next, event: { message: 'Added shared tube', actor: 'lab-owner' } };
    assert.equal((await server.request('/api/inventory', { token: viewer, method: 'PUT', body })).status, 403);
    const invalid = { ...body, state: { ...next, samples: [...next.samples, { ...sample, id: 'duplicate-position' }] } };
    assert.equal((await server.request('/api/inventory', { token: editor, method: 'PUT', body: invalid })).status, 400);
    const results = await Promise.all([editor, owner].map((token) =>
      server.request('/api/inventory', { token, method: 'PUT', body })));
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    const winner = results.findIndex((result) => result.status === 200);
    const saved = (await server.request('/api/inventory', { token: viewer })).body;
    assert.equal(saved.state.samples.filter((item) => item.position === 'I9').length, 1);
    assert.equal(saved.state.history[0].actor, winner === 0 ? 'lab-editor' : 'lab-owner');
    const backup = await server.request('/api/backup', { token: owner });
    assert.match(backup.headers.get('content-disposition'), /attachment/);
    assert.deepEqual(backup.body, saved);
    assert.equal((await server.request('/api/members', {
      token: owner, method: 'DELETE', body: { name: 'lab-viewer' },
    })).status, 200);
    assert.equal((await server.request('/api/inventory', { token: viewer })).status, 401);
    const restoreRequest = { method: 'POST', body: { revision: saved.revision, state: initial.state } };
    assert.equal((await server.request('/api/backup', { ...restoreRequest, token: editor })).status, 403);
    const restored = await server.request('/api/backup', { ...restoreRequest, token: owner });
    assert.equal(restored.status, 200);
    assert.deepEqual(restored.body.state.samples, initial.state.samples);
    assert.equal(restored.body.state.history[0].actor, 'lab-owner');
    assert.deepEqual(restored.body.state.history.slice(1), saved.state.history);
    await server.close();
    server = await startServer(port, directory);
    assert.deepEqual((await server.request('/api/inventory', { token: owner })).body, restored.body);
  } finally {
    if (server) await server.close();
    await rm(directory, { recursive: true, force: true });
  }
});
