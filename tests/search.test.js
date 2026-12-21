import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleSearch } from '../src/inventory/search.js';

test('search keeps the displayed grid labels and looks up each box once', () => {
  const samples = [
    { id: 'one', box: 'b', position: 'B1', type: 'Tube', customFields: { tag: 'Blue' } },
    { id: 'two', box: 'b', position: 'C2', type: 'Slide', metadata: { owner: 'Ana' } },
    { id: 'three', box: 'c', position: 'A1', type: 'Tube' },
  ];
  const itemTypes = [{ name: 'Tube', fields: [{ label: 'Lot number' }] }];
  let lookups = 0;
  const search = sampleSearch({ samples, itemTypes }, ['type'], (id) => {
    lookups++;
    return [{ id: id === 'b' ? 'f1' : 'f2', name: 'Cold' }, { id, name: id, axisDirection: 2 }];
  });
  assert.equal(search(' BLUE   lot 2:1 ', 'all', '')[0].location, 'Cold › b › 2:1');
  assert.equal(search('ana', 'f1', 'Slide')[0].sample.id, 'two');
  assert.equal(search('ana', 'f2', '').length, 0);
  assert.equal(search('ana', 'all', 'Tube').length, 0);
  assert.deepEqual(search('', 'all', '').map((item) => item.sample.id), ['one', 'two', 'three']);
  assert.equal(lookups, 2);
});
