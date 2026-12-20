import { defaultStock, nextStatus } from './stock-data.js';

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (items) => new Map(items.map((item) => [item.id, item]));

export function orderChangeError(previous, proposed, member) {
  const before = previous.stockData ?? defaultStock;
  const after = proposed.stockData ?? defaultStock;
  if (equal(before.orders, after.orders)) return '';
  const existing = byId(before.orders);
  const next = byId(after.orders);
  const oldItems = byId(before.items);
  const newItems = byId(after.items);
  const oldSamples = byId([...previous.samples, ...(previous.archived ?? [])]);
  const newSamples = byId(proposed.samples);
  if (before.orders.some((order) => !next.has(order.id))) return 'Archive orders to preserve their history.';
  for (const order of after.orders) {
    const original = existing.get(order.id);
    if (!original) {
      if (order.status !== 'Requested' || order.requestedBy !== member.name || order.progress?.length || order.sample) {
        return 'New orders must be submitted as requests by the signed-in member.';
      }
      continue;
    }
    if (order.status === original.status) {
      if (!equal(order.progress, original.progress) || order.sample !== original.sample ||
          (order.requestedBy !== original.requestedBy && !(original.requestedBy === undefined && order.requestedBy === 'Research Lab'))) {
        return 'Order history and receipt links are retained with the request.';
      }
      continue;
    }
    if (nextStatus[original.status] !== order.status || (order.status === 'Approved' && member.role !== 'owner')) {
      return 'This order status change is not allowed.';
    }
    const history = original.progress ?? [{ status: original.status, date: original.date }];
    const event = order.progress?.at(-1);
    if (!event || event.status !== order.status || event.actor !== member.name ||
        !equal(history, order.progress.slice(0, -1)) || order.requestedBy !== original.requestedBy ||
        order.quantity !== original.quantity) return 'Order changes must keep the request and approval history.';
    if (order.status !== 'Received') {
      if (order.sample !== original.sample || order.item !== original.item) return 'Receipt links can only change when receiving an order.';
      continue;
    }
    if (order.item && order.sample) return 'Choose one destination for the receipt.';
    if (order.item) {
      const item = newItems.get(order.item);
      const quantity = (oldItems.get(order.item)?.quantity ?? 0) + order.quantity;
      if (!item || Math.abs(item.quantity - quantity) > Number.EPSILON) return 'The receipt must update the linked stock quantity.';
    }
    if (order.sample) {
      const item = newSamples.get(order.sample);
      if (!item || oldSamples.has(order.sample) || item.quantity !== String(order.quantity)) {
        return 'The receipt must create the linked freezer item.';
      }
    }
  }
  return '';
}
