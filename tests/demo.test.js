import assert from 'node:assert/strict';
import { test } from 'node:test';

test('the public demo neither resumes a real session nor sends workspace requests', async (t) => {
  globalThis.location = { search: '?demo=1&invite=unused', hash: '#type=recovery' };
  const createClient = t.mock.fn();
  globalThis.window = { supabase: { createClient } };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.window;
  });
  const network = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network access'));
  const { createWorkspaceClient } = await import('../src/workspace/workspace-client.js');
  const onReady = t.mock.fn();
  const workspace = createWorkspaceClient({ onReady });
  await workspace.init();
  assert.equal(onReady.mock.callCount(), 1);
  assert.equal(workspace.shared(), false);
  assert.equal(createClient.mock.callCount(), 0);
  await assert.rejects(workspace.signers(), /disabled in demo mode/);
  assert.equal(network.mock.callCount(), 0);
});
