import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPositions } from '../src/inventory/storage-grid.js';

test('available slots follow grid order and ignore occupancy in other boxes', () => {
  const box = { id: 'a', rows: 2, columns: 2 };
  const samples = [{ box: 'a', position: 'A2' }, { box: 'b', position: 'A1' }];
  assert.deepEqual(emptyPositions(box, samples), ['A1', 'B1', 'B2']);
  assert.deepEqual(emptyPositions({ ...box, rows: 1, columns: 1, id: 'b' }, samples), []);
});
