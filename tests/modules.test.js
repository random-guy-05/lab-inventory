import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

// Follow static imports from both deployment roots without starting Supabase.
for (const entry of ['app.js', 'supabase/functions/workspace/index.js']) {
  test(`local dependencies resolve from ${entry}`, () => {
    const visited = new Set();
    function visit(url) {
      if (visited.has(url.href)) return;
      visited.add(url.href);
      assert.ok(statSync(url).isFile(), url.href);
      const source = readFileSync(url, 'utf8');
      for (const [, spec] of source.matchAll(/(?:from\s+|new URL\()['"]([.][^'"]+\.js)['"]/g)) {
        visit(new URL(spec, url));
      }
    }
    visit(new URL('../' + entry, import.meta.url));
    assert.ok(visited.size > 1);
  });
}
