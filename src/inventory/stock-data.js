const stockSeed = [
  ['Buffer stock', 'bottles', 5, 2], ['Filtered pipette tips', 'boxes', 4, 2], ['Microcentrifuge tubes', 'bags', 3, 2],
  ['PCR plates', 'packs', 5, 1], ['Sealing film', 'packs', 2, 2], ['Disposable reservoirs', 'packs', 5, 2],
  ['Cuvettes', 'boxes', 13, 3], ['Weigh boats', 'packs', 1, 2], ['Sample labels', 'rolls', 14, 3],
  ['Tube racks', 'racks', 7, 2], ['Serological pipettes', 'boxes', 5, 2],
].map(([name, unit, quantity, minimum], index) => ({
  id: String(49 + index), name, unit, quantity, minimum, category: 'supplies', created: '2026-04-24', createdBy: ['A. Patel', 'M. Chen', 'J. Okafor', 'S. Novak'][index % 4],
}));
const seedSpaces = [
  ['Lab 2B-104', 'lab'], ['Analytical Lab', 'lab'], ['QC Preparation Room', 'office'],
  ['Sample Processing Bay', 'lab'], ['Office A – Room 203', 'office'], ['Cold Storage Anteroom', 'lab'],
  ['Operations Storage', 'storage'], ['Reagent Storage', 'lab'], ['Wet Lab – Room 210', 'lab'],
].map(([name, art], index) => ({ id: 'space-' + index, name, art }));
const seedUnits = [
  ['Supply Cabinet', 0, 0, 20, 15, 'red'], ['Reagent Cabinet', 30, 0, 20, 15, 'red'],
  ['Glassware Cabinet', 60, 0, 20, 15, 'red'], ['Shelf A', 90, 0, 10, 29, 'blue'],
  ['Bench 1', 10, 29, 30, 15, 'pink'], ['Bench 2', 50, 29, 30, 15, 'pink'],
  ['Shelf B', 90, 29, 10, 15, 'blue'], ['Desk', 90, 44, 10, 15, 'teal'],
  ['Bench 3', 10, 58, 30, 15, 'pink'], ['Bench 4', 50, 58, 30, 15, 'pink'],
  ['Wash Station', 0, 85, 20, 15, 'purple'], ['Safety Station', 30, 85, 20, 15, 'yellow'],
  ['PPE Storage', 60, 85, 20, 15, 'orange'],
].map(([name, x, y, width, height, color], index) => ({
  id: 'unit-' + index, space: 'space-0', name, x, y, width, height, color,
}));
const seedOrders = [
  ['Buffer stock', 'Lab Supply Co.', 2, 25, 'Requested', '2026-07-02', ''],
  ['Filtered pipette tips', 'BioStock Direct', 5, 25, 'Received', '2026-05-15', 'PO-26-0412'],
  ['Microcentrifuge tubes', 'Research Supply', 5, 60, 'Approved', '2026-04-23', ''],
  ['PCR plates', 'BioStock Direct', 1, 55, 'Received', '2026-04-08', 'PO-26-0377'],
  ['Sealing film', 'Lab Supply Co.', 2, 50, 'Received', '2026-04-08', 'PO-26-0378'],
  ['Disposable reservoirs', 'Pacific Lab Goods', 1, 25, 'Received', '2026-04-17', 'PO-26-0391'],
  ['Cuvettes', 'Research Supply', 5, 50, 'Ordered', '2026-05-07', 'PO-26-0420'],
  ['Weigh boats', 'Pacific Lab Goods', 2, 25, 'Requested', '2026-04-08', ''],
  ['Sample labels', 'Lab Supply Co.', 1, 100, 'Received', '2026-05-01', 'PO-26-0405'],
  ['Tube racks', 'BioStock Direct', 2, 100, 'Received', '2026-03-27', 'PO-26-0351'],
  ['Serological pipettes', 'Research Supply', 4, 20, 'Cancelled', '2026-03-12', ''],
].map(([name, vendor, quantity, cost, status, date, number], index) => ({
  id: 'order-' + index, name, vendor, quantity, cost, status, date, number, item: stockSeed[index].id,
  requestedBy: ['A. Patel', 'M. Chen', 'J. Okafor', 'S. Novak'][index % 4],
}));
export const nextStatus = { Requested: 'Approved', Approved: 'Ordered', Ordered: 'Received', Received: 'Archived', Cancelled: 'Archived' };
export const defaultStock = {
  items: stockSeed, orders: seedOrders, spaces: seedSpaces, units: seedUnits,
  categories: [{ id: 'supplies', unit: 'unit-0', name: 'Lab supplies', created: '2026-04-24', createdBy: 'A. Patel' }],
  trackers: [
    { id: 'tracker-hela', name: 'HeLa · P14', kind: 'freezers', scope: '', minimum: 2 },
    { id: 'tracker-hek', name: 'HEK293T · P8', kind: 'freezers', scope: '', minimum: 0 },
    { id: 'tracker-taq', name: 'Taq polymerase', kind: 'freezers', scope: '', minimum: 1 },
    { id: 'tracker-gapdh', name: 'Anti-GAPDH', kind: 'freezers', scope: '', minimum: 0 },
  ],
};
