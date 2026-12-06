import { downloadWorkbook, inventoryFileTypes } from './spreadsheets.js';
import { defaultStock, nextStatus } from './stock-data.js';
import { boxPositions } from './workspace-data.js';
import { displayPosition } from './storage-grid.js';
import { csvCell } from './csv.js';
import { importMappedCsv } from './import-csv.js';
import { barcode } from "./barcode.js";
import { emptyArt, spaceArt } from './illustrations.js';


const titles = { consumables: 'Consumables', orders: 'Orders', stock: 'Stock tracker', repository: 'Repository' };
const actionLabel = { Requested: 'Approve', Approved: 'Place order', Ordered: 'Receive', Received: 'Archive order', Cancelled: 'Archive order' };
const groups = {
  All: ['Requested', 'Approved', 'Ordered', 'Received', 'Cancelled'],
  Requested: ['Requested'], Processing: ['Approved', 'Ordered'], Complete: ['Received'], Incomplete: ['Cancelled'],
  Archive: ['Archived'],
};
const itemColumns = ['id', 'name', 'unit', 'quantity', 'minimum', 'notes', 'lot', 'expiration', 'catalog', 'source'];
const orderFields = [['catalog', 'Catalog no.'], ['reference', 'Reference'], ['lot', 'Lot no.'], ['grant', 'Grant ID']];
const orderTitle = (order) => order.requestedBy || 'Unknown requester';
const initials = (name) => (String(name).match(/[A-Za-z0-9]+/g) ?? ['?']).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const avatarTone = (name) => [...String(name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6;
const validExpiration = (value) => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function download(name, rows) {
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  Object.assign(link, { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderStockViews({ $, icon, escape, today, uuid, state, commit, navigate, render, showForm, metadata, notify, inventoryNav, addFile, fileLinks, member }) {
  const data = () => state().stockData ?? defaultStock;
  const save = (changes, message) => commit({ ...state(), stockData: { ...data(), ...changes } }, message);
  const byId = (list, id) => data()[list].find((entry) => entry.id === id);
  const canApprove = () => !member() || member().role === 'owner';
  const actor = () => member()?.name ?? 'You';
  const editableStock = () => member()?.role !== 'viewer';
  const sampleLocation = (sample) => {
    const box = state().nodes.find((entry) => entry.id === sample.box);
    return box ? box.name + ' · ' + displayPosition(box, sample.position) : sample.position;
  };
  const orderAction = (order) => order.status !== 'Requested' || canApprove() ? actionLabel[order.status] : undefined;
  const consumableLocation = (item) => {
    const category = byId('categories', item.category);
    const unit = byId('units', category?.unit);
    const space = byId('spaces', unit?.space);
    return [space?.name, unit?.name, category?.name].filter(Boolean).join(' › ');
  };
  let place = '';
  let selectedItem = '';
  let selectedOrder = '';
  let activeOrderTab = 'Details';
  let activeItemTab = 'Details';
  let orderGroup = 'All';
  let orderPage = 0;
  let orderQuery = '';
  let spaceSort = 'Recently created';
  let editingLayout = false;
  let trackerKind = 'consumables';
  let trackerQuery = '';
  let trackerForm = null;
  let expandedTracker = '';
  let itemSort = { key: 'id', direction: 1 };
  function trail() {
    const category = byId('categories', place);
    const unit = byId('units', category?.unit ?? place);
    const space = byId('spaces', unit?.space ?? place);
    return [space, unit, category].filter(Boolean);
  }
  function go(view, id = '') {
    place = id;
    selectedItem = '';
    activeItemTab = 'Details';
    editingLayout = false;
    render();
  }
  function withNav(view, content) {
    $('#view').innerHTML = '<div class="inventory-layout">' + inventoryNav(view) +
      '<section class="inventory-main ' + view + '-main">' + content + '</section></div>';
    document.querySelectorAll('[data-inventory-view]').forEach((button) => {
      button.onclick = () => navigate(button.dataset.inventoryView);
    });
  }
  function renderConsumables() {
    const [space, unit, category] = trail();
    if (category) {
      renderCategory(category);
      return;
    }
    if (unit) {
      const categories = data().categories.filter((entry) => entry.unit === unit.id);
      $('#view').innerHTML = `<section class="storage-panel category-list"><div class="storage-heading">
        ${icon('inventory')}<strong>${escape(unit.name)}</strong><button class="subtle" id="new-category">＋ Add category</button></div>
        <div class="cards category-cards">${categories.map((entry) => {
          const count = data().items.filter((item) => item.category === entry.id).length;
          return '<button class="card category-card" data-place="' + escape(entry.id) + '"><span class="card-icon">' + icon('tube') + '</span><strong>' +
            escape(entry.name) + '</strong><small>' + count + (count === 1 ? ' item' : ' items') + '</small></button>';
        }).join('') || '<p class="muted">No categories yet. Use “Add category” to start tracking supplies kept here.</p>'}</div></section>`;
      $('#new-category').onclick = () => addPlace('category', unit.id);
    } else if (space) {
      const units = data().units.filter((entry) => entry.space === space.id);
      const categories = data().categories.filter((entry) => units.some((item) => item.id === entry.unit));
      const itemCount = data().items.filter((entry) => categories.some((item) => item.id === entry.category)).length;
      $('#view').innerHTML = `<div class="space-layout">
        <section class="storage-panel"><div class="storage-heading"><strong>${escape(space.name)}</strong>
          <div class="table-actions map-actions"><button class="subtle" id="edit-layout">${editingLayout ? 'Done' : 'Edit layout'}</button>
          <button class="subtle" id="new-unit">＋ Add storage</button></div></div>
          <div class="space-map">${units.map((entry) => `<button ${editingLayout ? 'data-edit-unit' : 'data-place'}="${escape(entry.id)}" class="map-unit ${entry.color}"
            style="--x:${entry.x}%;--y:${entry.y}%;--w:${entry.width}%;--h:${entry.height}%">${escape(entry.name)}</button>`).join('')}</div></section>
        <section class="space-directory"><h2>${escape(space.name)}</h2>
          <div class="directory-stats"><span><b>${units.length}</b> ${units.length === 1 ? 'storage unit' : 'storage units'}</span><span><b>${categories.length}</b> ${categories.length === 1 ? 'category' : 'categories'}</span><span><b>${itemCount}</b> ${itemCount === 1 ? 'item' : 'items'}</span></div>
          <table class="list-table"><thead><tr><th>Storage name</th><th># of categories</th><th># of items</th></tr></thead>
          <tbody>${units.map((entry) => {
            const groups = categories.filter((category) => category.unit === entry.id);
            return `<tr><td><button class="row-button" data-place="${escape(entry.id)}">${escape(entry.name)}</button></td>
              <td>${groups.length}</td><td>${data().items.filter((item) => groups.some((group) => group.id === item.category)).length}</td></tr>`;
          }).join('')}</tbody></table></section></div>`;
      $('#new-unit').onclick = () => addPlace('storage unit', space.id);
      $('#edit-layout').onclick = () => { editingLayout = !editingLayout; render(); };
      document.querySelectorAll('[data-edit-unit]').forEach((button) => {
        button.onclick = () => editUnit(byId('units', button.dataset.editUnit));
      });
    } else {
      const spaces = [...data().spaces];
      if (spaceSort === 'Name') spaces.sort((a, b) => a.name.localeCompare(b.name));
      withNav('consumables', `<div class="page-heading"><div><h1>Consumable spaces</h1><p class="muted">Rooms and storage areas, with the supplies kept in each one.</p></div><div class="table-actions">
        <select id="space-sort" aria-label="Sort spaces"><option>Recently created</option><option>Name</option></select>
        <button class="subtle" id="new-space">＋ New space</button></div></div>
        <input id="space-search" class="page-search" type="search" aria-label="Find consumables by keyword" placeholder="Find spaces or supplies by name">
        ${spaces.length ? '' : '<div class="empty-state">' + emptyArt('supplies') + '<h2>No storage spaces yet</h2><p>Add a room or storage area, lay out its cabinets and shelves, then track the supplies kept in each one.</p>' +
          '<button class="primary" data-empty-action="#new-space">' + icon('plus') + ' Add your first space</button></div>'}
        <div class="space-cards">${spaces.map((entry) => `<button class="space-card" data-place="${escape(entry.id)}">
          <span class="space-card-art">${spaceArt(entry)}</span><span>${icon('users')}<strong>${escape(entry.name)}</strong></span></button>`).join('')}</div>
        <div id="space-results" hidden></div>`);
      $('#new-space').onclick = () => addPlace('space');
      $('#space-sort').value = spaceSort;
      $('#space-sort').onchange = (event) => { spaceSort = event.target.value; render(); };
      $('#space-search').oninput = (event) => {
        const query = event.target.value.toLowerCase().trim();
        document.querySelectorAll('.space-card').forEach((button) => { button.hidden = !button.textContent.toLowerCase().includes(query); });
        const matches = query ? data().items.filter((item) => item.name.toLowerCase().includes(query)) : [];
        const results = $('#space-results');
        results.hidden = !matches.length;
        results.innerHTML = matches.map((item) => '<button class="result" data-item="' + escape(item.id) + '">' + escape(item.name) + '</button>').join('');
        results.querySelectorAll('button').forEach((button) => {
          button.onclick = () => openItem(byId('items', button.dataset.item));
        });
      };
    }
    document.querySelectorAll('[data-place]').forEach((button) => {
      button.onclick = () => go('consumables', button.dataset.place);
    });
  }
  function editUnit(unit) {
    const fields = [['x', 'Left (%)'], ['y', 'Top (%)'], ['width', 'Width (%)'], ['height', 'Height (%)']];
    showForm('Edit ' + unit.name, '<label>Name<input name="name" required maxlength="100" value="' + escape(unit.name) + '"></label>' +
      fields.map(([key, label]) => '<label>' + label + '<input name="' + key + '" type="number" min="' +
        (key === 'x' || key === 'y' ? 0 : 5) + '" max="100" required value="' + unit[key] + '"></label>').join(''),
    'Save', (form) => {
      const name = form.get('name').trim();
      if (!name) return 'Enter a name.';
      if (data().units.some((entry) => entry.space === unit.space && entry.id !== unit.id &&
        entry.name.toLowerCase() === name.toLowerCase())) return 'This name is already in use here.';
      const bounds = Object.fromEntries(fields.map(([key]) => [key, Number(form.get(key))]));
      if (bounds.x + bounds.width > 100 || bounds.y + bounds.height > 100) return 'Keep the storage unit within the room.';
      const units = data().units.map((entry) => entry.id === unit.id ? { ...entry, name, ...bounds } : entry);
      return save({ units }, 'Updated layout for ' + name);
    });
  }
  function addPlace(kind, parent = '') {
    showForm('New ' + kind, '<label>Name<input name="name" maxlength="100" required></label>', 'Create', (form) => {
      const name = form.get('name').trim();
      if (!name) return 'Enter a name.';
      const id = uuid();
      const collections = { space: 'spaces', 'storage unit': 'units', category: 'categories' };
      const collection = collections[kind];
      const entries = data()[collection];
      const peers = entries.filter((entry) => (entry.space ?? entry.unit ?? '') === parent);
      if (peers.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) return 'This name is already in use here.';
      const row = Math.floor(peers.length / 4);
      const extra = {
        space: { art: 'lab' },
        'storage unit': { space: parent, x: (peers.length % 4) * 25, y: Math.min(85, row * 16), width: 23, height: 14, color: 'blue' },
        category: { unit: parent, created: today(), createdBy: actor() },
      }[kind];
      return save({ [collection]: [{ id, name, ...extra }, ...entries] }, 'Created ' + name);
    });
  }
  function renderCategory(category) {
    const items = data().items.filter((entry) => entry.category === category.id).sort((a, b) =>
      String(a[itemSort.key]).localeCompare(String(b[itemSort.key]), undefined, { numeric: true }) * itemSort.direction);
    const item = byId('items', selectedItem);
    const tabs = ['Details', 'Activity', 'Metadata', 'Barcode', 'Files'];
    const itemContent = item && {
      Details: metadata([['ID', item.id], ['Item type', category.name], ['Unit', item.unit],
        ['Quantity', item.quantity], ['Low-stock threshold', item.minimum], ['Created on', item.created],
        ['Created by', item.createdBy || '—'], ['Lot no.', item.lot], ['Expires on', item.expiration],
        ['Catalog no.', item.catalog], ['Source / Vendor', item.source], ['Notes', item.notes]]) +
        (item.quantity <= item.minimum ? '<button class="subtle" id="reorder-stock">Request order</button>' : ''),
      Activity: state().history.filter((event) => event.message.includes(item.name)).map((event) =>
        '<p>' + escape(event.message) + '</p>').join('') || '<p>No activity recorded.</p>',
      Metadata: metadata([['Storage', trail().map((entry) => entry.name).join(' › ')], ['Notes', item.notes]]),
      Barcode: barcodeForItem(item),
      Files: '<button class="subtle" id="attach-stock-file">Add file</button>' + fileLinks(item.files),
    }[activeItemTab];
    const contributors = new Set([category.createdBy, ...items.map((entry) => entry.createdBy)].filter(Boolean)).size;
    $('#view').innerHTML = `<div class="category-layout">
      <section><div class="table-actions"><button class="subtle" id="new-item">＋ New item</button>
      <button class="subtle" id="export-items">Export to CSV</button><button class="subtle" id="export-stock-excel">Export Excel</button><button class="subtle" id="import-items">Import</button></div>
      <div class="table-frame"><table class="list-table">
      <thead><tr>${[['id', 'ID'], ['name', 'Item'], ['unit', 'Unit'], ['quantity', 'Qty']].map(([key, title]) =>
        '<th><button class="row-button" data-item-sort="' + key + '">' + title + ' ↕</button></th>').join('')}</tr></thead>
      <tbody>${items.map((entry) => `<tr class="${entry.id === selectedItem ? 'current' : ''}">
        <td>${escape(entry.id.length > 8 ? entry.id.slice(0, 8) : entry.id)}</td><td><button class="row-button" data-item="${escape(entry.id)}">
        ${escape(entry.name)}</button></td><td>${escape(entry.unit || '—')}</td><td>${entry.quantity}</td></tr>`).join('')}</tbody></table></div></section>
      <aside class="details ${item ? 'item-shell' : ''}">${item ? `<section class="item-panel">
        <div class="panel-heading stacked"><span class="panel-kicker">${icon('tube')}Consumable · ${escape(category.name)}</span>
          <div class="table-actions"><button class="icon-button" id="edit-stock" aria-label="Edit item" title="Edit item">${icon('more')}</button></div>
          <h1>${escape(item.name)}</h1></div>
        <nav class="item-tabs" aria-label="Consumable sections">${tabs.map((tab) => '<button data-stock-tab="' + tab + '" aria-pressed="' +
          (activeItemTab === tab) + '">' + tab + '</button>').join('')}</nav><div class="item-content">${itemContent}</div></section>`
        : `<div class="panel-heading stacked"><span class="panel-kicker">${icon('inventory')}Category${byId('units', category.unit) ? ' · ' + escape(byId('units', category.unit).name) : ''}</span>
          <h1>${escape(category.name)}</h1></div><div class="metrics">
          <span>${icon('tube')}${items.length} ${items.length === 1 ? 'item' : 'items'}</span><span>${icon('users')}${contributors} ${contributors === 1 ? 'contributor' : 'contributors'}</span></div>
          ${metadata([['Created on', category.created], ['Created by', category.createdBy || '—']])}`}</aside></div>`;
    $('#new-item').onclick = () => editItem(category.id);
    if (item) $('#edit-stock').onclick = () => editItem(category.id, item);
    if ($('#reorder-stock')) $('#reorder-stock').onclick = () => editOrder(null, item);
    if ($('#attach-stock-file')) $('#attach-stock-file').onclick = () => addFile((file) => {
      const current = byId('items', item.id);
      if (!current) return 'This item is no longer available.';
      const updated = { ...current, files: [...(current.files ?? []), file] };
      return save({ items: data().items.map((entry) => entry.id === item.id ? updated : entry) }, 'Attached a file to ' + item.name);
    });
    const rows = [itemColumns, ...items.map((entry) => itemColumns.map((column) => entry[column]))];
    $('#export-items').onclick = () => download('consumables.csv', rows);
    $('#export-stock-excel').onclick = () => downloadWorkbook('consumables.xlsx', rows).catch((error) => notify(error.message));
    $('#import-items').onclick = () => importItems(category.id);
    document.querySelectorAll('[data-item]').forEach((button) => {
      button.onclick = () => openItem(byId('items', button.dataset.item));
    });
    document.querySelectorAll('[data-item-sort]').forEach((button) => {
      button.onclick = () => {
        const key = button.dataset.itemSort;
        itemSort = { key, direction: itemSort.key === key ? -itemSort.direction : 1 };
        render();
      };
    });
    document.querySelectorAll('[data-stock-tab]').forEach((button) => {
      button.onclick = () => { activeItemTab = button.dataset.stockTab; render(); };
    });
  }
  function openItem(item) {
    navigate('consumables');
    place = item.category;
    selectedItem = item.id;
    activeItemTab = 'Details';
    render();
  }
  function editItem(category, item) {
    showForm(item ? 'Edit item' : 'Create new item', `
      <label>Item<input name="name" maxlength="120" required value="${escape(item?.name)}"></label>
      <label>Unit<input name="unit" maxlength="40" value="${escape(item?.unit)}"></label>
      <label>Quantity<input name="quantity" type="number" min="0" step="any" value="${item?.quantity ?? 0}" required></label>
      <label>Low-stock threshold<input name="minimum" type="number" min="0" step="any" value="${item?.minimum ?? 0}" required></label>
      <label>Lot no.<input name="lot" maxlength="120" value="${escape(item?.lot)}"></label>
      <label>Expires on<input name="expiration" type="date" value="${escape(item?.expiration)}"></label>
      <label>Catalog no.<input name="catalog" maxlength="120" value="${escape(item?.catalog)}"></label>
      <label>Source / Vendor<input name="source" maxlength="120" value="${escape(item?.source)}"></label>
      <label>Notes<textarea name="notes" maxlength="1000">${escape(item?.notes)}</textarea></label>`, 'Save', (form) => {
      const name = form.get('name').trim();
      if (!name) return 'Enter an item name.';
      const updated = { ...item, id: item?.id ?? uuid(), category, name, unit: form.get('unit').trim(),
        quantity: Number(form.get('quantity')), minimum: Number(form.get('minimum')), notes: form.get('notes').trim(),
        lot: form.get('lot').trim(), expiration: form.get('expiration'), catalog: form.get('catalog').trim(), source: form.get('source').trim(),
        created: item?.created ?? today(), createdBy: item?.createdBy ?? actor() };
      const items = item ? data().items.map((entry) => entry.id === item.id ? updated : entry) : [...data().items, updated];
      return save({ items }, (item ? 'Updated ' : 'Added ') + name);
    });
  }
  function importItems(category) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = inventoryFileTypes;
    input.onchange = () => {
      if (!input.files[0]) return;
      importMappedCsv(input.files[0], {
        fields: itemColumns, required: ['name', 'quantity'],
        showForm, escape, report: notify,
        save(rows) {
          const ids = new Set(data().items.map((item) => item.id));
          const items = [];
          for (const [index, item] of rows.entries()) {
            const quantity = Number(item.quantity);
            const minimum = Number(item.minimum || 0);
            const id = item.id || uuid();
            if (!item.name || !item.quantity ||
                [quantity, minimum].some((value) => !Number.isFinite(value) || value < 0) || ids.has(id)) {
              return 'Check the ID, name and quantities in record ' + (index + 1) + '.';
            }
            ids.add(id);
            if (!validExpiration(item.expiration)) return 'Use YYYY-MM-DD for expiration in record ' + (index + 1) + '.';
            items.push({ ...item, id, quantity, minimum, category, created: today(), createdBy: actor() });
          }
          return save({ items: [...data().items, ...items] }, 'Imported ' + items.length + ' consumables');
        },
      });
    };
    input.click();
  }
  function barcodeForItem(item) {
    const code = barcode(item.id);
    return code ? '<div class="barcode-label">' + code + '</div>' : '<p>This ID cannot be encoded in Code 39.</p>';
  }
  const statusBadge = (status) => '<span class="status ' + status.toLowerCase() + '">' + status + '</span>';
  function renderOrders() {
    const items = data().orders;
    const filtered = items.filter((order) => groups[orderGroup].includes(order.status) &&
      [order.name, order.vendor, order.number].some((value) => value.toLowerCase().includes(orderQuery.toLowerCase())));
    const maxPage = Math.max(0, Math.ceil(filtered.length / 10) - 1);
    orderPage = Math.min(orderPage, maxPage);
    const order = byId('orders', selectedOrder);
    const active = Object.keys(groups).filter((name) => name !== 'Archive');
    const live = items.filter((item) => item.status !== 'Archived');
    const spend = live.filter((item) => item.status !== 'Cancelled').reduce((sum, item) => sum + item.quantity * item.cost, 0);
    const pendingSpend = live.filter((item) => ['Requested', 'Approved', 'Ordered'].includes(item.status)).reduce((sum, item) => sum + item.quantity * item.cost, 0);
    const tile = (group, label, value, detail, tone = '') => `<button class="stat-tile ${tone} ${orderGroup === group ? 'selected' : ''}" data-order-group="${group}" aria-pressed="${orderGroup === group}">
      <span class="stat-label">${label}</span><strong>${value}</strong><small>${detail}</small></button>`;
    withNav('orders', `<div class="page-heading"><div><h1>Orders</h1><p class="muted">Request, approve, place, and receive supplies. Received orders update stock.</p></div>
      <button class="primary" id="new-order">${icon('plus')} New order</button></div>
      <div class="stat-row order-stats">
        ${tile('Requested', 'Awaiting approval', live.filter((item) => item.status === 'Requested').length, canApprove() ? 'You can approve these' : 'Waiting on the owner', live.some((item) => item.status === 'Requested') ? 'warn' : '')}
        ${tile('Processing', 'In progress', live.filter((item) => groups.Processing.includes(item.status)).length, live.filter((item) => item.status === 'Ordered').length + ' placed with vendors')}
        ${tile('Complete', 'Received', live.filter((item) => item.status === 'Received').length, 'Ready to archive')}
        <div class="stat-tile static"><span class="stat-label">Committed spend</span><strong>${money.format(spend)}</strong><small>${money.format(pendingSpend)} not yet received</small></div>
      </div>
      <div class="order-heading"><nav class="segmented" aria-label="Order status">
      ${active.map((group) => '<button data-order-group="' + group + '" aria-pressed="' + (group === orderGroup) + '">' +
        group + (group === 'All' ? '' : ' <small>' + items.filter((item) => groups[group].includes(item.status)).length + '</small>') +
        '</button>').join('')}</nav></div>
      <div class="order-tools"><input type="search" id="order-query" placeholder="Find orders in table" aria-label="Find orders in table" value="${escape(orderQuery)}">
      <div class="table-actions"><button class="subtle" id="export-orders">Export</button>
      <button class="subtle" id="toggle-order-archive">${orderGroup === 'Archive' ? 'Back to orders' : 'Open archive'}</button></div></div>
      <div class="order-table"><table class="list-table"><thead><tr><th>Request</th><th>Requested by</th><th>Cost</th><th>Order no.</th><th>Status</th><th>Date</th><th><span class="visually-hidden">Action</span></th></tr></thead>
      <tbody>${filtered.slice(orderPage * 10, orderPage * 10 + 10).map((item) => `<tr class="${selectedOrder === item.id ? 'current' : ''}">
        <td><button class="row-button" data-order="${escape(item.id)}">${escape(item.name)}</button><small>${escape(item.vendor)}</small></td>
        <td><span class="person"><b class="avatar tone-${avatarTone(orderTitle(item))}">${escape(initials(orderTitle(item)))}</b>${escape(orderTitle(item))}</span></td><td>${money.format(item.quantity * item.cost)}<small>${item.quantity} x ${money.format(item.cost)}</small></td>
        <td>${escape(item.number) || '—'}</td><td>${statusBadge(item.status)}</td><td>${escape(item.date)}</td>
        <td class="row-actions">${orderAction(item) ? '<button class="row-action ' + (['Approve', 'Place order', 'Receive'].includes(orderAction(item)) ? 'strong' : '') + '" data-advance="' + escape(item.id) + '">' +
          orderAction(item) + '</button>' : ''}</td></tr>`).join('')}</tbody></table>
      ${filtered.length ? '' : items.length || orderQuery ? '<p class="table-empty">' + (orderQuery ? 'No orders match “' + escape(orderQuery) + '”.' : orderGroup === 'Archive' ? 'No archived orders. Archive received or cancelled orders to move them here.' : 'No orders in this group.') + '</p>' : '<div class="empty-state">' + emptyArt('supplies') +
        '<h2>No orders yet</h2><p>Request supplies here. Orders move from approval to purchase to receipt, and received orders update stock.</p>' +
        '<button class="primary" data-empty-action="#new-order">' + icon('plus') + ' Request an order</button></div>'}</div>
      ${maxPage ? `<nav class="pagination" aria-label="Order pages"><button class="subtle" id="previous-page" ${orderPage ? '' : 'disabled'} aria-label="Previous page">‹</button>
      <span>${orderPage + 1} / ${maxPage + 1}</span><button class="subtle" id="next-page" ${orderPage < maxPage ? '' : 'disabled'} aria-label="Next page">›</button></nav>` : ''}
      ${order ? orderPanel(order) : ''}`);
    $('#new-order').onclick = () => editOrder();
    $('#toggle-order-archive').onclick = () => {
      orderGroup = orderGroup === 'Archive' ? 'All' : 'Archive';
      orderPage = 0;
      selectedOrder = '';
      render();
    };
    $('#export-orders').onclick = () => download('orders.csv', [
      ['request', 'vendor', 'quantity', 'unit_cost', 'order_number', 'status', 'date'],
      ...filtered.map((item) => [item.name, item.vendor, item.quantity, item.cost, item.number, item.status, item.date]),
    ]);
    if ($('#previous-page')) $('#previous-page').onclick = () => { orderPage--; render(); };
    if ($('#next-page')) $('#next-page').onclick = () => { orderPage++; render(); };
    $('#order-query').oninput = (event) => {
      orderQuery = event.target.value;
      orderPage = 0;
      render();
      $('#order-query').focus();
    };
    document.querySelectorAll('[data-order-group]').forEach((button) => {
      button.onclick = () => { orderGroup = button.dataset.orderGroup; orderPage = 0; selectedOrder = ''; render(); };
    });
    document.querySelectorAll('[data-order]').forEach((button) => {
      button.onclick = () => { selectedOrder = button.dataset.order; activeOrderTab = 'Details'; render(); };
    });
    document.querySelectorAll('[data-advance]').forEach((button) => {
      button.onclick = () => advanceOrder(byId('orders', button.dataset.advance));
    });
    if (order) {
      if ($('#open-order-consumable')) $('#open-order-consumable').onclick = () => openItem(byId('items', order.item));
      if ($('#open-order-freezer')) $('#open-order-freezer').onclick = () => {
        const sample = state().samples.find((item) => item.id === order.sample);
        if (sample) navigate('freezers', sample.box, sample.position);
      };
      $('#close-order').onclick = () => { selectedOrder = ''; render(); };
      $('#edit-order').onclick = () => editOrder(order);
      if ($('#attach-order-file')) $('#attach-order-file').onclick = () => addFile((file) => {
        const current = byId('orders', order.id);
        if (!current) return 'This order is no longer available.';
        return updateOrder({ ...current, files: [...(current.files ?? []), file] }, 'Attached a file to order for ' + order.name);
      });
      document.querySelectorAll('[data-order-tab]').forEach((button) => {
        button.onclick = () => { activeOrderTab = button.dataset.orderTab; render(); };
      });
      if ($('#add-comment')) $('#add-comment').onclick = () => showForm('Add comment',
        '<label>Comment<textarea name="comment" maxlength="1000" required></textarea></label>', 'Add comment', (form) => {
          const comment = form.get('comment').trim();
          if (!comment) return 'Enter a comment.';
          return updateOrder({ ...order, comments: [...(order.comments ?? []), { text: comment, date: today() }] },
            'Commented on order for ' + order.name);
        });
    }
  }
  function orderPanel(order) {
    const item = byId('items', order.item);
    const tabs = ['Details', 'Progress', 'Comments', 'Attachments'];
    const contents = {
      Details: metadata([['Quantity', order.quantity], ['Unit cost', money.format(order.cost)],
        ['Total', money.format(order.quantity * order.cost)], ['Source / Vendor', order.vendor],
        ...orderFields.map(([key, label]) => [label, order[key]]), ['Notes', order.notes]]),
      Progress: (order.progress ?? [{ status: order.status, date: order.date }]).map((entry) =>
        '<p>' + statusBadge(entry.status) + '　' + escape(entry.date) +
        (entry.actor ? ' · ' + escape(entry.actor) : '') + '</p>').join(''),
      Comments: '<button class="subtle" id="add-comment">Add comment</button>' + (order.comments ?? []).map((entry) =>
        '<p>' + escape(entry.text) + ' <small class="muted">' + escape(entry.date) + '</small></p>').join(''),
      Attachments: '<button class="subtle" id="attach-order-file">Add file</button>' + fileLinks(order.files),
    };
    const sample = state().samples.find((entry) => entry.id === order.sample);
    return `<aside class="order-detail" aria-label="Order details">
      <div class="panel-heading stacked"><span class="panel-kicker">${icon('box')}Order · updated ${escape(order.modified || order.date)}</span>
        <div class="table-actions"><button id="close-order" class="icon-button" aria-label="Close order" title="Close">${icon('close')}</button></div>
        <h1>${escape(order.name)}</h1></div>
      <div class="order-detail-status">${statusBadge(order.status)}<span class="order-detail-actions">
      <button class="row-action" id="edit-order">Edit</button>
      ${orderAction(order) ? '<button class="row-action strong" data-advance="' + escape(order.id) + '">' + orderAction(order) + '</button>' : ''}</span></div>
      ${metadata([['Order no.', order.number], ['Submitted by', orderTitle(order)]])}
      ${item ? '<p>Consumable: <button class="text-button" id="open-order-consumable">' + escape(item.name) + '</button></p>' : ''}
      ${sample ? '<p>Freezer item: <button class="text-button" id="open-order-freezer">' + escape(sample.name) + '</button></p>' : ''}
      <nav class="item-tabs" aria-label="Order sections">${tabs.map((tab) =>
        '<button data-order-tab="' + tab + '" aria-pressed="' + (tab === activeOrderTab) + '">' + tab + '</button>').join('')}</nav>
      <div class="item-content">${contents[activeOrderTab]}</div></aside>`;
  }
  function updateOrder(order, message) {
    return save({ orders: data().orders.map((entry) => entry.id === order.id ? order : entry) }, message);
  }
  function editOrder(order, reorder) {
    showForm(order ? 'Edit order' : 'New order', `
      <label>Request<input name="name" required maxlength="120" value="${escape(order?.name ?? reorder?.name)}"></label>
      <div class="field-row"><label>Source / Vendor<input name="vendor" maxlength="120" value="${escape(order?.vendor ?? reorder?.source)}"></label>
      <label>Order no.<input name="number" maxlength="80" value="${escape(order?.number)}"></label></div>
      <div class="field-row"><label>Quantity<input name="quantity" required type="number" min="1" value="${order?.quantity ?? 1}"></label>
      <label>Unit cost<input name="cost" required type="number" min="0" step=".01" value="${order?.cost ?? 0}"></label></div>
      <div class="field-row">${orderFields.map(([key, label]) => '<label>' + label + '<input name="' + key + '" maxlength="120" value="' +
        escape(order?.[key] ?? reorder?.[key]) + '"></label>').join('')}</div>
      <label>Link consumable<select name="item"><option value="">None</option>${data().items.map((item) =>
        '<option value="' + escape(item.id) + '"' + (item.id === (order?.item ?? reorder?.id) ? ' selected' : '') + '>' + escape(item.name) + '</option>').join('')}</select></label>
      <label>Notes<textarea name="notes" maxlength="1000">${escape(order?.notes)}</textarea></label>`, 'Save', (form) => {
      const name = form.get('name').trim();
      if (!name) return 'Enter a request name.';
      const updated = { ...order, ...Object.fromEntries(form), name, id: order?.id ?? uuid(),
        quantity: Number(form.get('quantity')), cost: Number(form.get('cost')), number: form.get('number').trim(),
        status: order?.status ?? 'Requested', date: order?.date ?? today(), modified: today(),
        requestedBy: order ? order.requestedBy : actor() };
      if (order) return updateOrder(updated, 'Updated order for ' + name);
      const orders = [updated, ...data().orders];
      return save({ orders }, 'Requested ' + name);
    });
  }
  function advanceOrder(order) {
    const status = nextStatus[order.status];
    if (!status || !orderAction(order)) return;
    if (status === 'Received') return receiveOrder(order);
    const label = orderAction(order);
    showForm(label, '<p>' + escape(order.name) + '</p>', label,
      () => updateOrder(nextOrder(order, status), status + ' order for ' + order.name));
  }
  function nextOrder(order, status) {
    return { ...order, status, modified: today(), progress: [
      ...(order.progress ?? [{ status: order.status, date: order.date }]),
      { status, date: new Date().toISOString(), actor: actor() },
    ] };
  }
  function receiveOrder(order) {
    const linked = byId('items', order.item);
    const boxes = state().nodes.filter((item) => item.type === 'Box');
    const boxLabel = (box) => {
      const names = [];
      for (let entry = box; entry; entry = state().nodes.find((item) => item.id === entry.parent)) names.unshift(entry.name);
      return names.join(' › ');
    };
    const choices = [
      ...data().items.map((item) => ['item:' + item.id, 'Existing stock · ' + item.name + ' · ' + consumableLocation(item)]),
      ...data().categories.map((entry) => ['category:' + entry.id, 'New consumable · ' + entry.name]),
      ...boxes.map((box) => ['box:' + box.id, 'New freezer item · ' + boxLabel(box)]),
    ];
    showForm('Receive', '<p>' + escape(order.name) + ' · ' + order.quantity + '</p>' +
      '<label for="receipt-destination">Receive into</label><select id="receipt-destination" name="destination">' +
      '<option value="">Record receipt only</option>' + choices.map(([value, label]) => '<option value="' + escape(value) + '"' +
        (value === 'item:' + linked?.id ? ' selected' : '') + '>' + escape(label) + '</option>').join('') + '</select>' +
      '<div id="receipt-position" hidden><label for="receipt-slot">Box position</label><select id="receipt-slot" name="position"></select></div>' +
      '<label>Lot no.<input name="lot" maxlength="120" value="' + escape(order.lot) + '"></label>' +
      '<label>Expires on<input name="expiration" type="date"></label>', 'Receive', (form) => {
      const [kind, ...parts] = form.get('destination').split(':');
      const target = parts.join(':');
      const lot = form.get('lot').trim();
      const expiration = form.get('expiration');
      const updated = { ...nextOrder(order, 'Received'), item: '', lot };
      let items = data().items;
      let samples = state().samples;
      if (kind === 'item') {
        const item = byId('items', target);
        if (!item) return 'Choose an existing consumable.';
        if ((lot && item.lot && item.lot !== lot) || (expiration && item.expiration && item.expiration !== expiration)) {
          return 'This is a different lot or expiration date. Receive it as a new consumable to keep both records.';
        }
        updated.item = item.id;
        items = items.map((entry) => entry.id === item.id ? { ...entry,
          quantity: entry.quantity + order.quantity, lot: lot || entry.lot || '', expiration: expiration || entry.expiration || '',
        } : entry);
      } else if (kind === 'category') {
        if (!byId('categories', target)) return 'Choose a storage category.';
        updated.item = uuid();
        items = [...items, { id: updated.item, name: order.name, quantity: order.quantity, minimum: 0, unit: '',
          category: target, lot, expiration, source: order.vendor, catalog: order.catalog ?? '', created: today(), createdBy: actor() }];
      } else if (kind === 'box') {
        const box = boxes.find((item) => item.id === target);
        const position = form.get('position');
        if (!box || !emptyPositions(box).includes(position)) return 'Choose an empty freezer position.';
        updated.sample = uuid();
        samples = [...samples, { id: updated.sample, name: order.name, box: box.id, position, type: 'Reagent',
          quantity: String(order.quantity), owner: actor(), lot, expiration, source: order.vendor, catalog: order.catalog ?? '',
          reference: order.reference ?? '', notes: '', created: today(), modified: today() }];
      }
      const orders = data().orders.map((entry) => entry.id === order.id ? updated : entry);
      return commit({ ...state(), samples, stockData: { ...data(), items, orders } },
        'Received order for ' + order.name, kind === 'box' ? { box: target, ids: [updated.sample] } : {});
    });
    const destination = $('#receipt-destination');
    destination.onchange = () => {
      const box = boxes.find((entry) => destination.value === 'box:' + entry.id);
      $('#receipt-position').hidden = !box;
      $('#receipt-slot').disabled = !box;
      $('#receipt-slot').innerHTML = box ? emptyPositions(box).map((position) => '<option value="' + position + '">' +
        displayPosition(box, position) + '</option>').join('') : '';
    };
    destination.onchange();
  }
  function emptyPositions(box) {
    const used = new Set(state().samples.filter((item) => item.box === box.id).map((item) => item.position));
    return boxPositions(box).filter((position) => !used.has(position));
  }
  function trackerRecords(tracker) {
    const matches = (item) => item.name.toLowerCase() === tracker.name.toLowerCase();
    if (tracker.kind === 'freezers') {
      return state().samples.filter((item) => matches(item) && (!tracker.scope || tracker.scope === item.box));
    }
    return data().items.filter((item) => matches(item) && (!tracker.scope || tracker.scope === item.category));
  }
  function trackers(kind) {
    const configured = data().trackers ?? [];
    const byName = new Set(configured.filter((item) => item.kind === 'consumables' && !item.scope)
      .map((item) => item.name.toLowerCase()));
    const defaults = [...new Set(data().items.map((item) => item.name.toLowerCase()))].filter((name) => !byName.has(name))
      .map((name) => {
        const item = data().items.find((entry) => entry.name.toLowerCase() === name);
        return { id: 'default-' + item.id, name: item.name, kind: 'consumables', minimum: item.minimum,
          scope: '', defaultItem: item.id };
      });
    return [...configured, ...defaults].filter((item) => item.kind === kind).map((tracker) => {
      const records = trackerRecords(tracker);
      const quantity = kind === 'freezers' ? records.length : records.reduce((sum, item) => sum + item.quantity, 0);
      const reordered = kind === 'consumables' && data().orders.some((order) => order.status === 'Ordered' &&
        records.some((item) => item.id === order.item));
      const status = reordered ? 'Reordered' : quantity === 0 ? 'Out of stock' :
        quantity <= tracker.minimum ? 'Running low' : 'In stock';
      const scopeName = kind === 'freezers'
        ? state().nodes.find((entry) => entry.id === tracker.scope)?.name ?? 'All freezers'
        : byId('categories', tracker.scope)?.name ?? 'All spaces';
      return { ...tracker, records, quantity, status, scopeName };
    });
  }
  function renderStock() {
    if (trackerForm) {
      renderTrackerForm();
      return;
    }
    const visible = trackers(trackerKind).filter((item) => item.name.toLowerCase().includes(trackerQuery.toLowerCase()));
    const all = trackers(trackerKind);
    const counts = { low: all.filter((item) => ['Running low', 'Out of stock'].includes(item.status)).length,
      reordered: all.filter((item) => item.status === 'Reordered').length };
    const tone = (status) => ({ 'In stock': 'ok', 'Running low': 'pending', 'Out of stock': 'danger', Reordered: 'info' })[status] ?? '';
    const meter = (item) => {
      const ratio = Math.max(0, Math.min(1, item.quantity / Math.max(item.minimum * 2, 1)));
      return '<span class="meter small ' + tone(item.status) + '"><span style="width:' + Math.round(ratio * 100) + '%"></span></span>';
    };
    const consumable = trackerKind === 'consumables';
    const recordRows = (item) => item.records.length ? `<table class="record-table"><thead><tr><th>Record</th><th>Location</th>
        ${consumable ? '<th>Lot</th><th>Expires</th><th>Quantity</th>' : '<th>Owner</th><th>Expires</th><th></th>'}</tr></thead><tbody>
        ${item.records.map((record) => consumable ? `<tr><td><button class="row-button" data-stock-record="${escape(record.id)}">${escape(record.name)}</button></td>
          <td>${escape(consumableLocation(record) || '—')}</td><td>${escape(record.lot || '—')}</td><td>${escape(record.expiration || '—')}</td>
          <td><div class="stepper">${editableStock() ? '<button class="tool" data-adjust="' + escape(record.id) + '" data-delta="-1" aria-label="Use one ' + escape(record.unit) + ' of ' + escape(record.name) + '"' + (record.quantity <= 0 ? ' disabled' : '') + '>−</button>' : ''}
            <span><b>${record.quantity}</b> ${escape(record.unit)}</span>
            ${editableStock() ? '<button class="tool" data-adjust="' + escape(record.id) + '" data-delta="1" aria-label="Add one ' + escape(record.unit) + ' of ' + escape(record.name) + '">+</button>' : ''}</div></td></tr>`
          : `<tr><td><button class="row-button" data-stock-record="${escape(record.id)}">${escape(record.name)}</button></td>
          <td>${escape(sampleLocation(record))}</td><td>${escape(record.owner || '—')}</td><td>${escape(record.expiration || '—')}</td>
          <td class="row-actions"><button class="row-action" data-stock-record="${escape(record.id)}">Open in box</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">No inventory records match this tracker. Check the item name or tracking level.</p>';
    withNav('stock', `<div class="page-heading"><div><h1>Stock tracker</h1>
      <p class="muted">Get alerted when an item drops to its threshold. ${counts.low ? '<strong class="warn-text">' + counts.low + ' need attention.</strong>' : 'Everything is above its threshold.'}</p></div>
      <button class="primary" id="new-tracker">${icon('plus')} New tracker</button></div>
      <div class="order-heading">
      <nav class="segmented" aria-label="Tracking area">${[['freezers', 'Freezer items'], ['consumables', 'Consumables']].map(([value, label]) =>
        '<button data-tracker-kind="' + value + '" aria-pressed="' + (value === trackerKind) + '">' + label + ' <small>' + trackers(value).length + '</small></button>').join('')}</nav>
      <input id="tracker-query" type="search" placeholder="Find tracker by item name" aria-label="Find tracker by item name" value="${escape(trackerQuery)}"></div>
      ${visible.length ? `<div class="order-table"><table class="list-table tracker-table">
        <thead><tr><th><span class="visually-hidden">Expand</span></th><th>Item</th><th>Tracking level</th><th>Status</th><th>Quantity</th><th>Alert at</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
        <tbody>${visible.map((item) => `<tr class="${expandedTracker === item.id ? 'expanded' : ''}"><td><button class="tool chevron" data-tracker-expand="${escape(item.id)}" aria-label="Show records for ${escape(item.name)}"
          aria-expanded="${expandedTracker === item.id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></td>
          <td><button class="row-button" data-tracker-expand="${escape(item.id)}">${escape(item.name)}</button><small>${item.records.length} ${item.records.length === 1 ? 'record' : 'records'}</small></td>
          <td>${escape(item.scopeName)}</td><td><span class="pill ${tone(item.status)}">${item.status}</span></td>
          <td><div class="qty-cell"><b>${item.quantity}</b>${meter(item)}</div></td><td>${item.minimum}</td>
          <td class="row-actions">${consumable && ['Running low', 'Out of stock'].includes(item.status) && item.records[0] && member()?.role !== 'viewer'
            ? '<button class="row-action strong" data-reorder="' + escape(item.records[0].id) + '">Reorder</button>' : ''}
            ${member()?.role !== 'viewer' ? '<button class="icon-button" data-edit-tracker="' + escape(item.id) + '" aria-label="Edit tracker for ' + escape(item.name) + '" title="Edit tracker">' + icon('more') + '</button>' : ''}</td></tr>
          ${expandedTracker === item.id ? '<tr class="tracker-records"><td></td><td colspan="6">' + recordRows(item) + '</td></tr>' : ''}`).join('')}</tbody></table></div>`
      : `<div class="empty-state"><h2>${trackerQuery ? 'No matching trackers' : 'No trackers yet'}</h2><p>${trackerQuery ? 'Try a different item name.'
        : 'Track a ' + (consumable ? 'consumable' : 'freezer item') + ' to get alerted when its count drops to a threshold you set.'}</p>
        ${trackerQuery ? '' : '<button class="primary" data-empty-tracker>' + icon('plus') + ' Track an item</button>'}</div>`}`);
    document.querySelectorAll('[data-empty-tracker]').forEach((button) => { button.onclick = () => startTracker(); });
    document.querySelectorAll('[data-reorder]').forEach((button) => {
      button.onclick = () => editOrder(null, byId('items', button.dataset.reorder));
    });
    document.querySelectorAll('[data-adjust]').forEach((button) => {
      button.onclick = async () => {
        const record = byId('items', button.dataset.adjust);
        if (!record) return;
        const quantity = Math.max(0, record.quantity + Number(button.dataset.delta));
        const error = await save({ items: data().items.map((entry) => entry.id === record.id ? { ...entry, quantity } : entry) },
          (Number(button.dataset.delta) > 0 ? 'Restocked ' : 'Used one of ') + record.name + ' · ' + quantity + ' ' + record.unit + ' left');
        if (error) notify(error);
      };
    });
    $('#new-tracker').onclick = () => startTracker();
    $('#tracker-query').oninput = (event) => {
      trackerQuery = event.target.value;
      render();
      $('#tracker-query').focus();
    };
    document.querySelectorAll('[data-tracker-kind]').forEach((button) => {
      button.onclick = () => { trackerKind = button.dataset.trackerKind; expandedTracker = ''; render(); };
    });
    document.querySelectorAll('[data-tracker-expand]').forEach((button) => {
      button.onclick = () => { expandedTracker = expandedTracker === button.dataset.trackerExpand ? '' : button.dataset.trackerExpand; render(); };
    });
    document.querySelectorAll('[data-edit-tracker]').forEach((button) => {
      button.onclick = () => startTracker(visible.find((item) => item.id === button.dataset.editTracker));
    });
    document.querySelectorAll('[data-stock-record]').forEach((button) => {
      button.onclick = () => {
        if (trackerKind === 'consumables') openItem(byId('items', button.dataset.stockRecord));
        else {
          const item = state().samples.find((entry) => entry.id === button.dataset.stockRecord);
          if (item) navigate('freezers', item.box, item.position);
        }
      };
    });
  }
  function startTracker(tracker = null) {
    trackerForm = { tracker, kind: trackerKind };
    render();
  }
  function renderTrackerForm() {
    const { tracker, kind } = trackerForm;
    const freezer = kind === 'freezers';
    const scopes = freezer ? state().nodes.filter((item) => item.type === 'Box') : data().categories;
    const names = [...new Set((freezer ? state().samples : data().items).map((item) => item.name))];
    $('#view').innerHTML = `<form class="tracker-form">
      <div class="tracker-form-heading"><h1>${tracker ? 'Edit' : 'Track'} ${freezer ? 'freezer' : 'consumable'} item</h1>
        <div class="table-actions"><button type="button" class="subtle" id="cancel-tracker">Cancel</button>
          <button class="primary" type="submit">${tracker ? 'Save tracker' : 'Create tracker'}</button></div></div>
      <div class="tracker-form-fields"><p class="muted">${freezer ? 'Count matching freezer items and get an alert when the count drops to the threshold.' : 'Watch a consumable’s quantity and get an alert when it drops to the threshold.'}</p>
        <label>Item name<input name="name" maxlength="150" required list="tracker-names" value="${escape(tracker?.name)}"></label>
        <datalist id="tracker-names">${names.map((name) => '<option value="' + escape(name) + '"></option>').join('')}</datalist>
        <label>Tracking level<select name="scope"><option value="">${freezer ? 'All freezers' : 'All spaces'}</option>
          ${scopes.map((entry) => '<option value="' + escape(entry.id) + '"' +
            (entry.id === tracker?.scope ? ' selected' : '') + '>' + escape(entry.name) + '</option>').join('')}</select></label>
        <label>Alert threshold<input name="minimum" type="number" min="0" step="any" required value="${tracker?.minimum ?? 0}"></label>
        <p role="alert" id="tracker-error" hidden></p>
        ${tracker && !tracker.defaultItem ? '<button type="button" class="danger" id="remove-tracker">Remove tracker</button>' : ''}
      </div></form>`;
    $('#cancel-tracker').onclick = () => { trackerForm = null; render(); };
    $('.tracker-form').onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const dataForm = new FormData(form);
      const name = dataForm.get('name').trim();
      const scope = dataForm.get('scope');
      const stored = data().trackers ?? [];
      const error = (message) => {
        if (!form.isConnected) return;
        $('#tracker-error').textContent = message;
        $('#tracker-error').hidden = false;
      };
      if (!name) return error('Enter an item name.');
      if (stored.some((item) => item.id !== tracker?.id && item.kind === kind && item.scope === scope && item.name.toLowerCase() === name.toLowerCase())) {
        return error('A tracker already covers this item and location.');
      }
      const updated = { id: tracker && !tracker.defaultItem ? tracker.id : uuid(), name, scope, kind, minimum: Number(dataForm.get('minimum')) };
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      const failed = await save({ trackers: [updated, ...stored.filter((item) => item.id !== updated.id)] }, 'Saved tracker for ' + name);
      if (failed) {
        submit.disabled = false;
        error(failed);
      } else { trackerForm = null; render(); }
    };
    const remove = $('#remove-tracker');
    if (remove) remove.onclick = () => showForm('Remove tracker', '<p>' + escape(tracker.name) + '</p>', 'Remove',
      async () => {
        const failed = await save({ trackers: data().trackers.filter((item) => item.id !== tracker.id) }, 'Removed tracker for ' + tracker.name);
        if (!failed) { trackerForm = null; render(); }
        return failed;
      });
  }
  function stockAlerts() {
    return ['freezers', 'consumables'].flatMap((kind) => trackers(kind)).filter((entry) =>
      entry.status === 'Out of stock' || entry.status === 'Running low').map((entry) => ({
      name: entry.name, message: entry.quantity === 0 ? 'Out of stock' :
        'Quantity ' + entry.quantity + ' is at or below the alert threshold of ' + entry.minimum,
      date: '', open: () => {
        navigate('stock');
        trackerKind = entry.kind;
        expandedTracker = entry.id;
        render();
      },
    }));
  }
  function renderRepository() {
    const archived = state().archived ?? [];
    const nodes = state().nodes;
    const boxName = (id) => nodes.find((entry) => entry.id === id)?.name;
    const canEdit = member()?.role !== 'viewer';
    withNav('repository', `<div class="page-heading"><div><h1>Repository</h1>
      <p class="muted">Items archived from freezer boxes. Restore one to put it back in its box.</p></div></div>
      ${archived.length ? `<table class="list-table repository-table"><thead><tr><th>Item</th><th>Type</th><th>Box</th><th>Former position</th><th></th></tr></thead>
      <tbody>${archived.map((item) => `<tr><td><strong>${escape(item.name)}</strong><small class="muted"> ${escape(item.id)}</small></td>
        <td>${escape(item.type || '—')}</td>
        <td>${boxName(item.box) ? '<button class="row-button" data-archive-box="' + escape(item.box) + '">' + escape(boxName(item.box)) + '</button>' : '<span class="muted">Box removed</span>'}</td>
        <td>${item.positionRemoved ? '<span class="muted">Position removed</span>' : escape(item.position)}</td>
        <td class="row-actions">${canEdit && boxName(item.box) ? '<button class="subtle" data-restore-archived="' + escape(item.id) + '">Restore</button>' : ''}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty-state"><h2>Nothing archived</h2><p>When you archive items from a freezer box, they’re kept here so you can restore them later.</p></div>'}`);
    document.querySelectorAll('[data-archive-box]').forEach((button) => {
      button.onclick = () => navigate('freezers', button.dataset.archiveBox);
    });
    document.querySelectorAll('[data-restore-archived]').forEach((button) => {
      button.onclick = async () => {
        const item = archived.find((entry) => entry.id === button.dataset.restoreArchived);
        const box = nodes.find((entry) => entry.id === item?.box);
        if (!item || !box) return notify('That item’s box no longer exists.');
        const taken = new Set(state().samples.filter((entry) => entry.box === box.id).map((entry) => entry.position));
        const open = boxPositions(box).filter((position) => !taken.has(position));
        const position = !item.positionRemoved && !taken.has(item.position) ? item.position : open[0];
        if (!position) return notify(box.name + ' is full. Free a position before restoring.');
        const { positionRemoved: _removed, ...values } = item;
        const error = await commit({
          ...state(),
          samples: [...state().samples, { ...values, position, modified: today() }],
          archived: archived.filter((entry) => entry.id !== item.id),
        }, 'Restored ' + item.name + ' to ' + box.name + ' · ' + displayPosition(box, position), { box: box.id, ids: [item.id] });
        if (error) notify(error);
      };
    });
  }
  return {
    has: (view) => Object.hasOwn(titles, view),
    title: (view) => titles[view],
    crumbs: (view) => view === 'consumables' ? trail() : [],
    go,
    alerts: stockAlerts,
    expiring() {
      return data().items.filter((item) => item.expiration).map((item) => ({
        name: item.name, date: item.expiration, location: consumableLocation(item), open: () => openItem(item),
      }));
    },
    materials() {
      return data().items.map((item) => ({
        kind: 'consumable', id: item.id, name: item.name, location: byId('categories', item.category)?.name,
        open: () => openItem(item),
      }));
    },
    search(query) {
      if (!query) return [];
      const matches = (...values) => values.some((value) => value?.toLowerCase().includes(query));
      return [
        ...data().items.filter((item) => matches(item.name, item.id, item.lot, item.catalog, item.expiration, item.source, consumableLocation(item))).map((item) => ({
          name: item.name, location: 'Consumables · ' + (byId('categories', item.category)?.name || ''), open: () => openItem(item),
        })),
        ...data().orders.filter((order) => matches(order.name, order.vendor, order.number)).map((order) => ({
          name: order.name, location: 'Orders · ' + order.status, open: () => {
            navigate('orders');
            selectedOrder = order.id;
            activeOrderTab = 'Details';
            if (order.status === 'Archived') orderGroup = 'Archive';
            orderQuery = order.name;
            render();
          },
        })),
      ];
    },
    reset() { place = ''; editingLayout = false; selectedItem = ''; selectedOrder = ''; orderGroup = 'All'; orderPage = 0; orderQuery = ''; },
    render(view) {
      ({ consumables: renderConsumables, orders: renderOrders, stock: renderStock, repository: renderRepository })[view]();
      document.querySelectorAll('[data-inventory-view]').forEach((button) => {
        button.onclick = () => navigate(button.dataset.inventoryView);
      });
    },
    add(view) {
      if (view === 'orders') { editOrder(); return true; }
      if (view !== 'consumables') return false;
      const category = byId('categories', place);
      const unit = byId('units', place);
      const space = byId('spaces', place);
      if (category) editItem(category.id);
      else if (unit) addPlace('category', unit.id);
      else if (space) addPlace('storage unit', space.id);
      else addPlace('space');
      return true;
    },
  };
}
