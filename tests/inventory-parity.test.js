import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeGridAxis, displayPosition } from '../src/inventory/storage-grid.js';
import { defaultStock } from '../src/inventory/stock-data.js';
import { orderChangeError } from '../src/inventory/order-validation.js';

test('grid operations keep occupied rows and remap positions and archives', () => {
  const box = { id: 'box', rows: 3, columns: 4 };
  const samples = [{ id: 'kept', box: 'box', position: 'B3' }, { id: 'other', box: 'other', position: 'B3' }];
  const archived = [{ id: 'removed', box: 'box', position: 'A2' }];
  assert.match(changeGridAxis(box, samples, archived, { axis: 'column', operation: 'delete', number: 3 }).error, /Move the items/);
  const removed = changeGridAxis(box, samples, archived, { axis: 'row', operation: 'delete', number: 1 });
  assert.equal(removed.box.rows, 2);
  assert.equal(removed.samples[0].position, 'A3');
  assert.equal(removed.samples[1].position, 'B3');
  assert.equal(removed.archived[0].positionRemoved, true);
  const inserted = changeGridAxis(removed.box, removed.samples, removed.archived, { axis: 'column', operation: 'insert', number: 1 });
  assert.equal(inserted.samples[0].position, 'A4');
  assert.equal(inserted.archived[0].position, 'A2');
  assert.equal(displayPosition({ ...box, axisDirection: 0 }, 'B3'), '2C');
  assert.equal(displayPosition({ ...box, axisDirection: 1 }, 'B3'), 'B3');
  assert.equal(displayPosition({ ...box, axisDirection: 2 }, 'B3'), '2:3');
});

test('the supply workflow requires owner approval and the linked stock update on receipt', () => {
  const owner = { name: 'owner', role: 'owner' };
  const editor = { name: 'editor', role: 'editor' };
  const before = { samples: [], stockData: defaultStock };
  const request = defaultStock.orders[0];
  const withOrder = (order, items = defaultStock.items) => ({
    samples: [], stockData: { ...defaultStock, orders: defaultStock.orders.map((item) => item.id === order.id ? order : item), items },
  });
  const step = (order, status, actor) => ({ ...order, status, progress: [
    ...(order.progress ?? [{ status: order.status, date: order.date }]),
    { status, date: '2026-12-04T12:00:00Z', actor },
  ] });
  const approved = step(request, 'Approved', owner.name);
  assert.match(orderChangeError(before, withOrder(approved), editor), /status change/);
  assert.equal(orderChangeError(before, withOrder(approved), owner), '');
  const ordered = step(approved, 'Ordered', editor.name);
  const received = step(ordered, 'Received', editor.name);
  assert.match(orderChangeError(withOrder(ordered), withOrder(received), editor), /stock quantity/);
  const stock = defaultStock.items.map((item) => item.id === ordered.item ? { ...item, quantity: item.quantity + ordered.quantity } : item);
  assert.equal(orderChangeError(withOrder(ordered), withOrder(received, stock), editor), '');
  assert.match(orderChangeError(withOrder(received, stock), withOrder(ordered, stock), editor), /status change/);
});
