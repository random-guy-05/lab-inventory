import { defaultAlertPreferences } from './alert-preferences.js';
import { openSampleTypes } from './sample-type-editor.js';
import { itemTypeFields, presetItemTypes, valueAccepted } from './sample-types.js';
import { downloadWorkbook, inventoryFileTypes } from './spreadsheets.js';
import { changeGridAxis, displayPosition, gridLabels } from './storage-grid.js';
import { createEquipment } from './equipment.js';
import { createReports } from './reports.js';
import { createNotebook } from './notebook.js';
import { createAlerts } from './alerts.js';
import { createWorkspaceClient } from './workspace-client.js';
import { boxPositions, seed } from './workspace-data.js';
import { csvCell } from './csv.js';
import { importMappedCsv } from './import-csv.js';
import { renderStockViews } from './stock.js';
import { barcode } from './barcode.js';
import { brandMark, emptyArt, freezerArt } from './illustrations.js';
import { installTooltips } from './tooltip.js';
import { defaultStock } from './stock-data.js';
import { equipmentSeed } from './equipment-data.js';

const icons = {
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  equipment: 'M3.5 21h17 M12.5 21c4.2-.4 7-3.7 7-7.6 0-3.1-1.9-5.6-4.8-6.6 M6.8 4.3L10.6 2.5l4.6 9.6-3.8 1.8z M13.3 13l1.2 2.6 M5.5 17.5h8.5',
  calendar: 'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M7 14h3 M14 14h3 M7 17h3',
  chart: 'M3 3v18h18 M7 17v-5 M12 17V7 M17 17v-8',
  document: 'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h8',
  folder: 'M3 5h7l2 3h9v12H3z',
  archive: 'M3 3h18v5H3z M5 8h14v13H5z M10 12h4',
  comment: 'M3 3h18v13H9l-6 5z M7 8h10 M7 12h7',
  bell: 'M18 8a6 6 0 0 0-12 0v5l-2 3h16l-2-3z M10 20h4',
  home: 'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
  inventory: 'M3 4h18v16H3z M3 9h18 M9 14h6',
  history: 'M3 12a9 9 0 1 1 3 7 M3 5v7h7 M12 7v6l4 2',
  plus: 'M12 7v10 M7 12h10 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
  settings: 'M4 7h10 M18 7h2 M4 17h4 M12 17h8 M14 5v4 M8 15v4',
  close: 'M6 6l12 12 M18 6L6 18',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
  upload: 'M12 16V4m-5 5 5-5 5 5 M4 16v5h16v-5',
  tube: 'M8 3h8v3H8z M9 6v12a3 3 0 0 0 6 0V6 M9 12h6',
  users: 'M3 21v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2 M19 15a4 4 0 0 1 3 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M17 3a4 4 0 0 1 0 8',
  barcode: 'M3 5v14 M7 5v14 M10 5v14 M15 5v14 M18 5v14 M21 5v14',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  freezer: 'M5 2h14v20H5z M5 10h14 M8 6h2 M8 14h2',
  box: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',
};
const icon = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
const $ = (selector) => document.querySelector(selector);
const escape = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const fields = ['name', 'type', 'owner', 'quantity', 'expiration', 'notes', 'reference', 'catalog', 'lot', 'source'];
const csvFields = ['id', 'freezer', 'shelf', 'rack', 'box', 'position', ...fields, 'box_rows', 'box_columns', 'axis_direction', 'custom_fields'];
const today = () => new Date().toISOString().slice(0, 10);
const uuid = () => crypto.randomUUID();
const storageKey = 'virtual-freezers-v1';
function loadLocalInventory() {
  try { return JSON.parse(localStorage.getItem(storageKey) || 'null') ?? seed; }
  catch { return seed; }
}
let state = seed;
let screen = { view: 'freezers', node: 'box' };
let selected = '';
let selection = new Set();
let detailTab = 'Details';
let clipboard = [];
let noticeTimer;
let bookmarkedBoxes = [];
const bookmarkKey = () => 'lab-inventory-bookmarks:' + (workspace.member()?.name ?? 'demo');
function loadBookmarks() {
  try {
    const value = JSON.parse(localStorage.getItem(bookmarkKey()) || '[]');
    bookmarkedBoxes = Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch { bookmarkedBoxes = []; }
}
function toggleBookmark(box) {
  const saved = bookmarkedBoxes.includes(box.id);
  const next = saved ? bookmarkedBoxes.filter((id) => id !== box.id) : [...bookmarkedBoxes, box.id];
  try { localStorage.setItem(bookmarkKey(), JSON.stringify(next)); }
  catch { notify('Bookmarks could not be saved in this browser.'); return; }
  bookmarkedBoxes = next;
  render();
  $('#bookmark-box')?.focus();
  notify(saved ? 'Bookmark removed' : 'Box bookmarked');
}
const dialog = $('#dialog');
const node = (id) => state.nodes.find((entry) => entry.id === id);
const at = (box, position) => state.samples.find((sample) => sample.box === box && sample.position === position);
const children = (parent) => state.nodes.filter((entry) => entry.parent === parent);
function path(id) {
  const result = [];
  for (let entry = node(id); entry; entry = node(entry.parent)) result.unshift(entry);
  return result;
}
function location(sample) {
  return [...path(sample.box).map((entry) => entry.name), displayPosition(node(sample.box), sample.position)].join(' › ');
}
function notify(message) {
  $('#notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 4000);
}
async function commit(next, message, context = {}, { quiet = false } = {}) {
  const event = { message, date: new Date().toISOString(), ...context };
  if (workspace.shared()) {
    const result = await workspace.save(next, event);
    if (result.error) return result.error;
    state = result.state;
  } else {
    const updated = { ...next, history: [{ actor: 'You', ...event }, ...next.history] };
    try { localStorage.setItem(storageKey, JSON.stringify(updated)); }
    catch { return 'Browser storage is unavailable or full. Your changes were not saved.'; }
    state = updated;
  }
  if (!quiet) {
    render();
    notify(message);
  }
  return '';
}
function navigate(view, id = '', position = '') {
  screen = { view, node: view === 'freezers' ? id : '' };
  if (view === 'notebook') notebook.reset(id);
  if (view === 'core') equipment.reset(id);
  if (view === 'reports') reports.reset();
  selected = position;
  selection = new Set(position ? [position] : []);
  detailTab = 'Details';
  if (view !== 'freezers') stockView.reset(view);
  render();
}
function render() {
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === screen.view ||
      (button.dataset.view === 'freezers' && stockView.has(screen.view)));
  });
  const parents = path(screen.node);
  const heading = { dashboard: 'Dashboard', history: 'Activity', freezers: 'Freezers', notebook: 'Notebooks', core: 'Core', reports: 'Reports' }[screen.view] ?? stockView.title(screen.view);
  const crumbs = [{ name: heading, id: '' }, ...parents];
  if (stockView.has(screen.view)) crumbs.push(...stockView.crumbs(screen.view));
  const detail = { notebook: notebook.title, core: equipment.title, reports: reports.title }[screen.view]?.();
  if (detail) crumbs.push({ name: detail, id: '' });
  $('#breadcrumbs').innerHTML = crumbs.map((entry, index) =>
    index === crumbs.length - 1
      ? '<strong aria-current="page">' + escape(entry.name) + '</strong>'
      : '<button data-node="' + escape(entry.id) + '">' + escape(entry.name) + '</button><span aria-hidden="true">›</span>'
  ).join('');
  $('#breadcrumbs').scrollLeft = $('#breadcrumbs').scrollWidth;
  $('#breadcrumbs').querySelectorAll('button').forEach((button) => {
    button.onclick = () => {
      if (stockView.has(screen.view)) stockView.go(screen.view, button.dataset.node);
      else if (screen.view === 'notebook') notebook.clear();
      else if (screen.view === 'core' || screen.view === 'reports') navigate(screen.view);
      else navigate('freezers', button.dataset.node);
    };
  });

  const current = node(screen.node);
  if (current?.type === 'Box') renderBox(current);
  else if (screen.view === 'freezers') renderContainers(current);
  else if (screen.view === 'dashboard') renderDashboard();
  else if (screen.view === 'notebook') notebook.render();
  else if (screen.view === 'core') equipment.render();
  else if (screen.view === 'reports') reports.render();
  else if (stockView.has(screen.view)) stockView.render(screen.view);
  else renderHistory();
  alerts.render();
  if (workspace.member()?.role === 'viewer') {
    document.querySelectorAll([
      '[data-action=move]', '[data-action=paste]', '[data-action=edit]', '[data-action=archive]',
      '[data-action=restore]', '[data-action=import]', '[data-action=customize]', '[data-action=metadata]',
      '[data-action=files]', '[data-action=lineage]', '[data-action=axis]', '[data-action=move-box]', '[data-move-storage]', '[data-add-storage]', '#add-freezer', '#new-space',
      '#new-unit', '#edit-layout', '#new-category', '#new-item', '#import-items', '#edit-stock',
      '#attach-stock-file', '#attach-order-file', '#new-order', '#reorder-stock', '[data-advance]', '#edit-order', '#add-comment', '#new-tracker', '[data-edit-tracker]',
    ].join(',')).forEach((button) => { button.hidden = true; });
  }
  // Empty-state buttons repeat a page's main action, so they follow that action's visibility.
  document.querySelectorAll('[data-empty-action]').forEach((button) => {
    const target = $(button.dataset.emptyAction);
    button.hidden = !target || target.hidden;
  });
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-empty-action]');
  if (button) $(button.dataset.emptyAction)?.click();
});
const typeClass = (type = '') => 't-' + (String(type).toLowerCase().replace(/[^a-z]/g, '') || 'other');
function expiringSoon(item) {
  return Boolean(item.expiration) && item.expiration <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
}
function expiryNote(item) {
  if (!expiringSoon(item)) return null;
  const days = Math.round((Date.parse(item.expiration) - Date.parse(today())) / 864e5);
  const plural = (n) => n + (n === 1 ? ' day' : ' days');
  if (days < 0) return { tone: 'expired', text: 'Expired ' + plural(-days) + ' ago (' + item.expiration + ')', meaning: 'Red dot: past its expiration date.' };
  return { tone: 'soon', text: (days === 0 ? 'Expires today' : 'Expires in ' + plural(days)) + ' (' + item.expiration + ')',
    meaning: 'Amber dot: expires within 30 days.' };
}
function renderBox(box) {
  const { rows = 9, columns = 9 } = box;
  const samples = state.samples.filter((sample) => sample.box === box.id);
  const byPosition = new Map(samples.map((sample) => [sample.position, sample]));
  const wells = boxPositions(box);
  const labels = gridLabels(box);
  const sample = selection.size === 1 ? byPosition.get(selected) : undefined;
  const chosen = [...selection].map((position) => byPosition.get(position)).filter(Boolean);
  const tableRows = Array.from({ length: rows }, (_, row) => {
    const rowWells = wells.slice(row * columns, (row + 1) * columns);
    return '<tr><th scope="row">' + labels.row(row) + '</th>' + rowWells.map((position) => {
      const item = byPosition.get(position);
      const where = displayPosition(box, position);
      const label = where + ': ' + (item ? item.name + (item.type ? ' (' + item.type + ')' : '') : 'Empty');
      const expiry = item && expiryNote(item);
      const classes = ['well', item ? typeClass(item.type) : 'empty', selection.has(position) ? 'selected' : ''].filter(Boolean).join(' ');
      const tip = item ? [item.name, [item.type || 'Item', 'Position ' + where].join(' · '),
        [item.owner && 'Owner: ' + item.owner, item.quantity].filter(Boolean).join(' · '), expiry?.text].filter(Boolean).join('\n')
        : where + ' · Empty\nSelect it, then choose Add sample.';
      return '<td><button class="' + classes + '" data-position="' + position + '" aria-pressed="' + selection.has(position) +
        '" aria-label="' + escape(label + (expiry ? '. ' + expiry.text : '')) + '" data-tip="' + escape(tip) + '">' +
        (item ? '<i class="well-cap" aria-hidden="true"></i><span>' + escape(item.name) + '</span>' +
          (expiry ? '<i class="well-flag ' + expiry.tone + '" aria-hidden="true" data-tip="' + escape(expiry.text + '\n' + expiry.meaning) + '"></i>' : '')
          : '<small aria-hidden="true">' + escape(where) + '</small>') +
        '</button></td>';
    }).join('') + '</tr>';
  }).join('');
  const lastModified = [box.modified, ...samples.map((item) => item.modified)].filter(Boolean).sort().at(-1) || box.created;
  const typeCounts = [...samples.reduce((counts, item) => counts.set(item.type || 'Other', (counts.get(item.type || 'Other') ?? 0) + 1), new Map())];
  const expiringCount = samples.filter(expiringSoon).length;
  const expiredCount = samples.filter((item) => expiryNote(item)?.tone === 'expired').length;
  const soonCount = expiringCount - expiredCount;
  const contributors = new Set(samples.map((item) => item.owner).filter(Boolean)).size;
  const sampleIds = new Set(samples.map((item) => item.id));
  const boxEvents = state.history.filter((event) => event.actor && (event.box === box.id || event.destination === box.id ||
    event.ids?.some((id) => sampleIds.has(id))));
  const toolbar = selection.size ? `
    <span class="selection-count">${selection.size} selected</span>
    <button data-action="copy" ${chosen.length ? '' : 'disabled'}>Copy</button>
    <button data-action="paste" ${clipboard.length && clipboard.length <= selection.size && !chosen.length ? '' : 'disabled'}>Paste (${clipboard.length})</button>
    <button data-action="move" ${chosen.length ? '' : 'disabled'}>Move to</button>
    <button data-action="barcode" ${chosen.some((item) => barcode(item.id)) ? '' : 'disabled'}>Generate Barcode</button>
    <button data-action="archive" ${chosen.length ? '' : 'disabled'}>Archive</button>
    ${selection.size === 1 && !sample ? '<button data-action="edit" class="primary-action">＋ Add sample</button>' : ''}
    <button data-action="clear" class="clear-selection" aria-label="Clear selection" title="Clear selection">Clear</button>` : `
    <button class="subtle" data-action="import">Import items</button>
    <button class="subtle" data-action="restore">Restore items</button>
    <button class="subtle" data-action="customize">Customize box</button>
    <button class="subtle" data-action="axis">Rows and columns</button>
    <button class="subtle" data-action="move-box">Move box</button>`;
  $('#view').innerHTML = `
    <div class="box-layout">
      <section class="grid-side" aria-label="Box positions">
        <div class="actions">${toolbar}</div>
        <div class="grid-scroll"><table class="plate" style="--columns:${columns}" aria-label="${escape(box.name)}">
          <thead><tr><th></th>${Array.from({ length: columns }, (_, index) => '<th scope="col">' + labels.column(index) + '</th>').join('')}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table></div>
        <div class="plate-legend">${typeCounts.map(([type, count]) => '<span data-tip="' + escape(type + '\nThe colored cap on a position shows its item type. ' + count + ' in this box.') + '"><i class="well-cap ' + typeClass(type) + '"></i>' + escape(type) + ' <b>' + count + '</b></span>').join('')}
          <span data-tip="Empty\nDashed positions are open and can take a new item."><i class="well-cap empty"></i>Empty <b>${wells.length - samples.length}</b></span>
          ${soonCount ? '<span data-tip="Expiring soon\nAn amber dot in the top-right corner means the item expires within 30 days."><i class="well-cap expiring-key"></i>Expires within 30 days <b>' + soonCount + '</b></span>' : ''}
          ${expiredCount ? '<span data-tip="Expired\nA red dot in the top-right corner means the item is past its expiration date."><i class="well-cap expired-key"></i>Expired <b>' + expiredCount + '</b></span>' : ''}</div>
      </section>
      <aside class="details ${sample ? 'item-shell' : ''}" aria-label="${sample ? 'Item details' : 'Box details'}">
        ${sample ? itemPanel(sample) : `
          <div class="panel-heading stacked"><span class="panel-kicker">${icon('box')}Box · ${rows} × ${columns}</span>
            <div class="table-actions"><button class="icon-button" id="follow-inventory" data-action="follow-box" aria-label="Follow box"
              data-follow-kind="boxes" data-follow-id="${escape(box.id)}" title="Follow box updates">${icon('bell')}</button>
            <button class="icon-button" id="bookmark-box" data-action="bookmark" aria-label="Bookmark box"
              aria-pressed="${bookmarkedBoxes.includes(box.id)}">${icon('bookmark')}</button>
            <button class="icon-button" data-action="export-box" aria-label="Export box CSV">${icon('download')}</button>
            <button class="icon-button" data-action="export-box-excel" aria-label="Export box Excel" title="Export box Excel">XLSX</button>
            <button class="icon-button" data-action="customize" aria-label="Box options">${icon('more')}</button></div>
            <h1>${escape(box.name)}</h1></div>
          <div class="occupancy"><div class="occupancy-head"><span>Occupancy</span><strong>${samples.length}<small> / ${wells.length}</small></strong></div>
            <span class="meter stacked">${typeCounts.map(([type, count]) => '<span class="' + typeClass(type) + '" style="width:' + (count / wells.length * 100) + '%"></span>').join('')}</span>
            <p>${escape(box.description || (wells.length - samples.length) + ' open ' + (wells.length - samples.length === 1 ? 'position' : 'positions') + (expiringCount ? ' · ' + expiringCount + ' expiring soon' : ''))}</p></div>
          <div class="metrics"><span>${icon('tube')}${samples.length} ${samples.length === 1 ? 'item' : 'items'}</span>
            <span>${icon('box')}${rows} × ${columns} grid</span><span>${icon('users')}${contributors} ${contributors === 1 ? 'owner' : 'owners'}</span></div>
          ${metadata([['Created on', box.created], ['Created by', boxEvents.at(-1)?.actor ?? '—'], ['Modified on', lastModified], ['Modified by', boxEvents[0]?.actor ?? '—']])}
          ${activity(state.history.filter((event) => event.box === box.id || event.destination === box.id))}`}
      </aside>
    </div>`;
  document.querySelectorAll('.well').forEach((button) => {
    button.onclick = (event) => {
      const position = button.dataset.position;
      if (event.shiftKey && selected) {
        const row = position.charCodeAt(0);
        const column = Number(position.slice(1));
        const anchorRow = selected.charCodeAt(0);
        const anchorColumn = Number(selected.slice(1));
        selection = new Set(wells.filter((well) => {
          const r = well.charCodeAt(0);
          const c = Number(well.slice(1));
          return r >= Math.min(row, anchorRow) && r <= Math.max(row, anchorRow) &&
            c >= Math.min(column, anchorColumn) && c <= Math.max(column, anchorColumn);
        }));
      } else if (event.ctrlKey || event.metaKey) {
        if (selection.has(position)) selection.delete(position);
        else selection.add(position);
      } else selection = new Set([position]);
      selected = selection.has(position) ? position : [...selection].at(-1) ?? '';
      detailTab = 'Details';
      render();
      document.querySelector('[data-position="' + position + '"]').focus({ preventScroll: true });
    };
  });
  const actions = {
    copy() { clipboard = chosen.map((item) => ({ ...item })); render(); notify('Copied ' + chosen.length + ' items'); },
    paste() { pasteSamples(box, [...selection].sort((a, b) => wells.indexOf(a) - wells.indexOf(b))); },
    move() { moveSamples(chosen); },
    edit() { editSample(box.id, selected); },
    archive() { archiveSamples(chosen); },
    barcode() { showBarcodes(chosen); },
    clear() { navigate('freezers', box.id); },
    restore() { restoreItems(box); },
    customize() { customizeBox(box); },
    axis() { editGridAxis(box); },
    'move-box'() { moveStorage(box); },
    bookmark() { toggleBookmark(box); },
    'follow-box'() { alerts.toggleFollow('boxes', box.id); },
    'follow-item'() { alerts.toggleFollow('samples', sample.id); },
    'export-box'() { exportSampleRows(samples, 'box-inventory.csv'); },
    'export-box-excel'() { exportSampleRows(samples, 'box-inventory.xlsx'); },
    import() { chooseBoxCsv(box); },
    metadata() { editMetadata(sample); },
    files() {
      addFile((file) => {
        const item = state.samples.find((entry) => entry.id === sample.id);
        if (!item) return 'This item is no longer available.';
        return updateItem(item, { files: [...(item.files ?? []), file] }, 'Attached a file to');
      });
    },
    lineage() { editParents(sample); },
  };
  document.querySelectorAll('[data-action]').forEach((button) => {
    button.onclick = actions[button.dataset.action];
  });
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.onclick = () => { detailTab = button.dataset.tab; render(); };
  });
  document.querySelectorAll('[data-related]').forEach((button) => {
    button.onclick = () => {
      const related = state.samples.find((entry) => entry.id === button.dataset.related);
      if (!related) return;
      navigate('freezers', related.box, related.position);
      detailTab = 'Lineage';
      render();
    };
  });
}
function sampleLineage(sample) {
  const active = new Set(state.samples.map((item) => item.id));
  const all = [...state.samples, ...(state.archived ?? [])];
  const parents = (sample.parents ?? []).map((id) => all.find((item) => item.id === id)).filter(Boolean);
  const derivatives = all.filter((item) => item.parents?.includes(sample.id));
  const related = (items, empty) => items.length ? '<ul class="lineage-list">' + items.map((item) =>
    '<li>' + (active.has(item.id) ? '<button class="row-button" data-related="' + escape(item.id) + '">' +
      escape(item.name) + '</button>' : escape(item.name) + ' · Archived') + '</li>').join('') + '</ul>' :
    '<p class="muted">' + empty + '</p>';
  return `<h3>Lineage tree</h3><div class="lineage-node">${escape(sample.name)} <small>Current</small></div>
    ${derivatives.length ? related(derivatives, '') : ''}
    <div class="inline-heading"><h3>Parents</h3><button class="subtle" data-action="lineage">Edit parents</button></div>
    ${related(parents, 'No parents linked.')}
    <h3>Derivatives</h3>${related(derivatives, 'No derivatives linked.')}
    <h3>Lineage activity</h3>${activity(state.history.filter((event) => event.lineage && event.ids?.includes(sample.id)),
      'No lineage changes recorded.')}`;
}
function editParents(sample) {
  const all = [...state.samples, ...(state.archived ?? [])];
  const blocked = new Set([sample.id]);
  const queue = [sample.id];
  for (let index = 0; index < queue.length; index++) {
    for (const item of all) {
      if (!blocked.has(item.id) && item.parents?.includes(queue[index])) {
        blocked.add(item.id);
        queue.push(item.id);
      }
    }
  }
  const choices = all.filter((item) => !blocked.has(item.id) &&
    (state.samples.some((entry) => entry.id === item.id) || sample.parents?.includes(item.id)));
  showForm('Edit parents',
    `<label for="lineage-options">Linked inventory records</label><select name="parents" id="lineage-options" multiple size="8">${choices.map((item) =>
      '<option value="' + escape(item.id) + '"' + (sample.parents?.includes(item.id) ? ' selected' : '') + '>' +
      escape(item.name + ' · ' + location(item)) + '</option>').join('')}</select>`,
    'Save', (form) => {
      const parents = form.getAll('parents').filter((id) => choices.some((item) => item.id === id));
      return updateItem(sample, { parents }, 'Updated lineage for', { lineage: true });
    });
}

function itemPanel(sample) {
  const tabs = ['Details', 'Activity', 'Metadata', 'Lineage', 'Barcode', 'Files'];
  const details = [
    ['ID', sample.id], ['Item type', sample.type], ['Last modified on', sample.modified],
    ['Last modified by', state.history.find((event) => event.actor && event.ids?.includes(sample.id))?.actor ?? '—'],
    ['Vol / Mass', sample.quantity], ['Created on', sample.created], ['Owner', sample.owner], ['Expires on', sample.expiration], ['Reference', sample.reference],
    ['Catalog no.', sample.catalog], ['Lot no.', sample.lot], ['Source', sample.source], ['Notes', sample.notes],
  ];
  const schema = itemTypeFields(state.itemTypes ?? [], sample.type);
  const extra = [
    ...schema.filter((field) => sample.customFields?.[field.key]).map((field) => [field.label, sample.customFields[field.key]]),
    ...Object.entries(sample.metadata ?? {}),
  ];
  const codes = barcode(sample.id);
  const contents = {
    Details: metadata(details) + (extra.length ? '<h3>' + escape(sample.type || 'Metadata') + '</h3>' + metadata(extra) : ''),
    Activity: activity(state.history.filter((event) => event.ids?.includes(sample.id)), 'No activity recorded for this item.'),
    Metadata: '<div class="inline-heading"><h3>Metadata</h3><button class="subtle" data-action="metadata">Edit metadata</button></div>' +
      (extra.length ? metadata(extra) : '<p class="muted">No metadata fields yet.</p>'),
    Lineage: sampleLineage(sample),
    Barcode: codes ? '<div class="barcode-label">' + codes + '</div>' : '<p>This ID contains characters unsupported by Code 39.</p>',
    Files: '<div class="inline-heading"><h3>Files</h3><button class="subtle" data-action="files">Add file</button></div>' +
      fileLinks(sample.files),
  };
  return `<section class="item-panel">
    <div class="panel-heading stacked"><span class="panel-kicker">${icon('tube')}${escape(sample.type || 'Item')} · ${escape(displayPosition(node(sample.box), sample.position))}</span>
      <div class="table-actions"><button class="icon-button" id="follow-inventory" data-action="follow-item" aria-label="Follow sample"
        data-follow-kind="samples" data-follow-id="${escape(sample.id)}" title="Follow sample updates">${icon('bell')}</button>
      <button class="icon-button" data-action="edit" aria-label="Edit sample" title="Edit sample">${icon('more')}</button></div>
      <h1>${escape(sample.name)}</h1></div>
    <nav class="item-tabs" aria-label="Item sections">${tabs.map((tab) =>
      '<button data-tab="' + tab + '" aria-pressed="' + (tab === detailTab) + '">' + tab + '</button>').join('')}</nav>
    <div class="item-content">${contents[detailTab]}</div>
  </section>`;
}
function activity(events, empty = '') {
  return events.length ? '<div class="activity-feed">' + events.map((event) =>
    '<div class="activity-entry"><b class="avatar">' + escape(personInitials(event.actor)) + '</b><div>' + escape(event.message) +
    '<small>' + (event.actor ? escape(event.actor) + ' · ' : '') + escape(new Date(event.date).toLocaleString()) + '</small></div></div>').join('') +
    '</div>' : empty ? '<p class="muted">' + escape(empty) + '</p>' : '';
}
function personInitials(name) {
  const words = String(name || '').match(/\p{L}[\p{L}'’-]*/gu) ?? [];
  return words.map((word) => word[0]).slice(0, 2).join('').toUpperCase() || '·';
}
function metadata(pairs) {
  return '<dl class="metadata">' + pairs.map(([label, value]) =>
    '<div><dt>' + escape(label) + '</dt><dd>' + escape(value === '' || value == null ? '—' : value) + '</dd></div>').join('') + '</dl>';
}
function inventoryNav(active) {
  const views = [
    ['freezers', 'Freezers', 'freezer'], ['consumables', 'Consumables', 'tube'],
    ['orders', 'Orders', 'box'], ['stock', 'Stock tracker', 'inventory'], ['repository', 'Repository', 'history'],
  ];
  return '<aside class="inventory-nav"><h1>Inventory</h1>' + views.map(([view, title, glyph]) =>
    '<button data-inventory-view="' + view + '" aria-current="' + (view === active ? 'page' : 'false') + '">' +
    icon(glyph) + escape(title) + '</button>').join('') + '</aside>';
}
function wireInventoryNav() {
  document.querySelectorAll('[data-inventory-view]').forEach((button) => {
    button.onclick = () => navigate(button.dataset.inventoryView);
  });
}
function renderContainers(current) {
  if (!current) {
    $('#view').innerHTML = `<div class="inventory-layout">${inventoryNav('freezers')}
      <section class="inventory-main">
        <div class="page-heading"><div><h1>Freezers</h1><p class="muted">${children('').length} ${children('').length === 1 ? 'freezer' : 'freezers'} · ${state.samples.length} ${state.samples.length === 1 ? 'item' : 'items'} stored</p></div><div class="table-actions">
          <button class="subtle" id="sample-item-types">Item types</button>
          <button class="subtle" id="export-freezers-excel">Export Excel</button>
          <button class="subtle" id="add-freezer">＋ New freezer</button></div></div>
        ${children('').length ? '<input id="find-freezers" class="page-search" type="search" aria-label="Find freezers" placeholder="Find freezers by name">' : ''}
        ${bookmarkedBoxes.some((id) => node(id)?.type === 'Box') ? '<section class="bookmarked-boxes"><h2>Bookmarked boxes</h2>' +
          bookmarkedBoxes.map(node).filter((entry) => entry?.type === 'Box').map((entry) => '<button class="subtle" data-container="' +
            escape(entry.id) + '">' + icon('bookmark') + ' ' + escape(entry.name) + '</button>').join('') + '</section>' : ''}
        ${children('').length ? '' : '<div class="empty-state">' + emptyArt('freezer') + '<h2>No freezers yet</h2><p>Add a freezer, then shelves, racks, and boxes inside it. Each box gets a position map for its samples.</p>' +
          '<button class="primary" data-empty-action="#add-freezer">' + icon('plus') + ' Add your first freezer</button></div>'}
        <div class="cards freezer-cards">${children('').map((entry) =>
          `<button class="card" data-container="${escape(entry.id)}"><span class="freezer-card-art">${freezerArt(entry)}</span>
            <span><strong>${escape(entry.name)}</strong><small>${escape(entry.description || 'Freezer')}</small></span></button>`).join('')}</div>
      </section></div>`;
    $('#sample-item-types').onclick = () => openSampleTypes({
      $, escape, types: state.itemTypes ?? [], showForm,
      editable: !workspace.member() || workspace.member().role === 'owner',
      save: (itemTypes, message) => {
        for (const sample of [...state.samples, ...(state.archived ?? [])]) {
          const bad = itemTypeFields(itemTypes, sample.type).find((field) =>
            sample.customFields?.[field.key] && !valueAccepted(field, sample.customFields[field.key]));
          if (bad) return 'Existing values for ' + bad.label + ' do not match this definition.';
        }
        return commit({ ...state, itemTypes }, message);
      },
    });
    $('#export-freezers-excel').onclick = () => exportSampleRows(state.samples, 'lab-inventory.xlsx');
    $('#add-freezer').onclick = () => addContainer('', 'Freezer');
    if ($('#find-freezers')) $('#find-freezers').oninput = (event) => {
      document.querySelectorAll('[data-container]').forEach((button) => {
        button.hidden = !button.textContent.toLowerCase().includes(event.target.value.trim().toLowerCase());
      });
    };
    wireInventoryNav();
  } else {
    const freezer = path(current.id)[0];
    const shelf = current.type === 'Rack' ? node(current.parent) : current.type === 'Shelf' ? current : null;
    const rack = current.type === 'Rack' ? current : null;
    $('#view').innerHTML = `<div class="storage-layout">
      <section class="storage-panel">
        <div class="storage-heading">${icon('freezer')}<strong>${escape(freezer.name)}<small>${escape(freezer.description || 'Freezer')}</small></strong>
          <button class="subtle" data-add-storage="${escape(freezer.id)}" data-kind="Shelf">＋ Add shelf</button>
          <button class="icon-button" data-export-storage="${escape(freezer.id)}" aria-label="Export freezer CSV">${icon('download')}</button></div>
        <div class="shelves">${children(freezer.id).map((entry) => `
          <div class="shelf-section">
            <div class="shelf-heading"><button class="icon-button" data-container="${escape(entry.id)}">${escape(entry.name)}</button>
              <button class="subtle" data-add-storage="${escape(entry.id)}" data-kind="Rack">＋ Add storage</button>
              <button class="icon-button" data-export-storage="${escape(entry.id)}" aria-label="Export shelf ${escape(entry.name)} CSV">${icon('download')}</button>
              <button class="icon-button" data-move-storage="${escape(entry.id)}" aria-label="Move shelf ${escape(entry.name)}">${icon('more')}</button></div>
            <div class="rack-cards">${children(entry.id).map((item) =>
              `<button class="rack-card ${rack?.id === item.id ? 'current' : ''}" data-container="${escape(item.id)}">
                <span class="rack-slots">${Array.from({ length: 6 }, (_, index) => '<i' + (index < children(item.id).length ? ' class="filled"' : '') + '></i>').join('')}</span>
                <strong>${escape(item.name)}</strong><small>${children(item.id).length ? children(item.id).length + (children(item.id).length === 1 ? ' box' : ' boxes') : 'Empty'}</small></button>`).join('') ||
                '<p class="muted shelf-empty">No racks on this shelf yet.</p>'}</div>
          </div>`).join('')}</div>
      </section>
      ${rack ? `<section class="storage-panel rack-panel"><div class="storage-heading">${icon('inventory')}<strong>${escape(rack.name)}</strong>
          <button class="subtle" data-add-storage="${escape(rack.id)}" data-kind="Box">＋ Add box</button>
          <button class="icon-button" data-export-storage="${escape(rack.id)}" aria-label="Export rack CSV">${icon('download')}</button>
          <button class="icon-button" data-move-storage="${escape(rack.id)}" aria-label="Move rack ${escape(rack.name)}">${icon('more')}</button></div>
        <div class="box-cards">${children(rack.id).map((item) => {
          const capacity = boxPositions(item).length;
          const stored = state.samples.filter((sample) => sample.box === item.id).length;
          return '<button data-container="' + escape(item.id) + '"><strong>' + escape(item.name) + '</strong><small>' + stored + ' / ' + capacity + ' positions used</small>' +
            '<span class="box-fill"><i style="width:' + Math.round(stored / Math.max(capacity, 1) * 100) + '%"></i></span></button>';
        }).join('') || '<p class="muted">No boxes in this rack yet. Use “Add box” to create one.</p>'}</div></section>` : ''}
      ${rack ? '' : '<div class="storage-hint">' + icon('inventory') + '<strong>' + (shelf ? 'Select a rack in ' + escape(shelf.name) : 'Select a rack') + '</strong><span>Its boxes appear here, with how full each one is.</span></div>'}
    </div>`;
    document.querySelectorAll('[data-export-storage]').forEach((button) => {
      button.onclick = () => {
        const target = node(button.dataset.exportStorage);
        const rows = state.samples.filter((sample) => path(sample.box).some((item) => item.id === target.id));
        exportSampleRows(rows, target.type.toLowerCase() + '-inventory.csv');
      };
    });
    document.querySelectorAll('[data-move-storage]').forEach((button) => {
      button.onclick = () => moveStorage(node(button.dataset.moveStorage));
    });
    document.querySelectorAll('[data-add-storage]').forEach((button) => {
      button.onclick = () => addContainer(button.dataset.addStorage, button.dataset.kind);
    });
  }
  document.querySelectorAll('[data-container]').forEach((button) => {
    button.onclick = () => navigate('freezers', button.dataset.container);
  });
}
function renderDashboard() {
  const boxes = state.nodes.filter((entry) => entry.type === 'Box');
  const capacity = boxes.reduce((sum, box) => sum + boxPositions(box).length, 0);
  const stock = state.stockData ?? defaultStock;
  const equipmentData = state.equipment ?? equipmentSeed;
  const low = stock.items.filter((item) => Number(item.quantity) <= Number(item.minimum))
    .sort((a, b) => a.quantity / Math.max(a.minimum, 1) - b.quantity / Math.max(b.minimum, 1));
  const open = stock.orders.filter((order) => ['Requested', 'Approved', 'Ordered'].includes(order.status));
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const expiring = state.samples.filter((sample) => sample.expiration && sample.expiration <= soon).length;
  const units = equipmentData.instruments.flatMap((item) => item.units);
  const available = units.filter((unit) => unit.status === 'Available').length;
  const filled = capacity ? Math.round(state.samples.length / capacity * 100) : 0;
  const member = workspace.member();
  const hour = new Date().getHours();
  const greeting = (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + (member ? ', ' + member.name : '');
  const tile = (id, label, value, detail, tone = '') => `<button class="stat-tile ${tone}" id="${id}">
    <span class="stat-label">${label}</span><strong>${value}</strong><small>${detail}</small></button>`;
  const statusTone = { Requested: 'pending', Approved: 'info', Ordered: 'info' };
  $('#view').innerHTML = `<div class="dashboard">
    <div class="dashboard-heading"><div><span class="eyebrow">${escape(workspace.labName())}</span><h1>${escape(greeting)}</h1>
      <p class="muted">Here’s what needs attention across your lab today.</p></div>
      <div class="table-actions"><button class="secondary" id="dash-search">${icon('search')} Search</button>
      ${member?.role === 'viewer' ? '' : '<button class="primary" id="dash-add">' + icon('plus') + ' Add item</button>'}</div></div>
    <div class="stat-row">
      ${tile('stat-samples', 'Samples stored', state.samples.length.toLocaleString(), `${boxes.length} boxes · ${children('').length} ${children('').length === 1 ? 'freezer' : 'freezers'}`)}
      ${tile('stat-capacity', 'Box capacity used', filled + '%', `<span class="meter"><span style="width:${Math.min(filled, 100)}%"></span></span>${(capacity - state.samples.length).toLocaleString()} open positions`)}
      ${tile('stat-low', 'Low stock', low.length, low.length ? 'Consumables at or below minimum' : 'Everything is stocked', low.length ? 'warn' : 'ok')}
      ${tile('stat-orders', 'Open orders', open.length, `${open.filter((order) => order.status === 'Requested').length} awaiting approval`)}
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><h2>Running low</h2><button class="text-button" data-go="stock">Stock tracker</button></div>
        ${low.length ? '<ul class="panel-list">' + low.slice(0, 5).map((item) => {
          const ratio = Math.max(0, Math.min(1, item.quantity / Math.max(item.minimum * 2, 1)));
          return `<li><span class="stock-dot ${item.quantity <= 0 ? 'out-of-stock' : 'running-low'}" data-tip="${item.quantity <= 0 ? 'Out of stock' : 'Running low'}\nAt or below the reorder level of ${escape(String(item.minimum))} ${escape(item.unit)}."></span><div><strong>${escape(item.name)}</strong>
            <small>${escape(String(item.quantity))} left · reorder at ${escape(String(item.minimum))} ${escape(item.unit)}</small></div>
            <span class="meter small"><span style="width:${Math.round(ratio * 100)}%"></span></span></li>`;
        }).join('') + '</ul>' : '<p class="panel-empty">No consumables are below their minimum.</p>'}</section>
      <section class="panel"><div class="panel-head"><h2>Orders in progress</h2><button class="text-button" data-go="orders">All orders</button></div>
        ${open.length ? '<ul class="panel-list">' + open.slice(0, 5).map((order) => `<li><div><strong>${escape(order.name)}</strong>
          <small>${escape(String(order.quantity))} × ${order.vendor ? escape(order.vendor) : 'No vendor'} · ${escape(order.date)}</small></div>
          <span class="pill ${statusTone[order.status] ?? ''}">${escape(order.status)}</span></li>`).join('') + '</ul>' : '<p class="panel-empty">No open orders.</p>'}</section>
      <section class="panel"><div class="panel-head"><h2>Recent activity</h2><button class="text-button" data-go="history">View all</button></div>
        ${state.history.length ? '<ul class="panel-list timeline">' + state.history.slice(0, 6).map((event) => `<li><span class="timeline-dot"></span><div>
          <strong>${escape(event.message)}</strong><small>${event.actor ? escape(event.actor) + ' · ' : ''}${escape(new Date(event.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</small></div></li>`).join('') + '</ul>'
          : '<div class="panel-empty">' + emptyArt('activity') + '<p>Changes to inventory will show up here.</p></div>'}</section>
      <section class="panel"><div class="panel-head"><h2>Core equipment</h2><button class="text-button" data-go="core">Book equipment</button></div>
        <div class="equipment-summary"><strong>${available}</strong><span>of ${units.length} units available now</span></div>
        <ul class="panel-list compact">${equipmentData.instruments.slice(0, 5).map((item) => {
          const free = item.units.filter((unit) => unit.status === 'Available').length;
          return `<li><div><strong>${escape(item.name)}</strong><small>${escape(item.location || item.site || '')}</small></div>
            <span class="pill ${free ? 'ok' : 'pending'}">${free}/${item.units.length} free</span></li>`;
        }).join('')}</ul></section>
    </div>
    ${expiring ? `<p class="dashboard-note">${icon('bell')} ${expiring} ${expiring === 1 ? 'sample expires' : 'samples expire'} within 30 days.</p>` : ''}
  </div>`;
  $('#stat-samples').onclick = () => navigate('freezers');
  $('#stat-capacity').onclick = () => navigate('freezers');
  $('#stat-low').onclick = () => navigate('stock');
  $('#stat-orders').onclick = () => navigate('orders');
  $('#dash-search').onclick = () => $('#search-button').click();
  if ($('#dash-add')) $('#dash-add').onclick = () => $('#quick-add').click();
  document.querySelectorAll('[data-go]').forEach((button) => { button.onclick = () => navigate(button.dataset.go); });
}
function renderHistory() {
  $('#view').innerHTML = '<div class="page-heading"><h1>Activity</h1></div>' +
    (state.history.length ? '<ul class="activity-list">' + state.history.map((event) => '<li><span class="timeline-dot"></span><div><strong>' + escape(event.message) +
      '</strong><small>' + (event.actor ? escape(event.actor) + ' · ' : '') + escape(new Date(event.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })) + '</small></div></li>').join('') + '</ul>' :
      '<div class="empty-state">' + emptyArt('activity') + '<h2>No activity yet</h2><p>Every change to inventory, with who made it and when, will be listed here.</p></div>');
}
function showForm(title, contents, submitLabel, onSubmit) {
  dialog.innerHTML = `
    <form><h2>${escape(title)}</h2>${contents}<p id="error" role="alert" hidden></p>
      <div class="dialog-actions"><button type="button" class="secondary" id="cancel">Cancel</button>
      <button class="primary">${escape(submitLabel)}</button></div>
    </form>`;
  $('#cancel').onclick = () => dialog.close();
  const form = dialog.querySelector('form');
  form.onsubmit = async (event) => {
    event.preventDefault();
    const save = form.querySelector('button.primary');
    save.disabled = true;
    $('#cancel').disabled = true;
    dialog.oncancel = (cancel) => cancel.preventDefault();
    let failure;
    try { failure = await onSubmit(new FormData(form)); }
    catch { failure = 'The change could not be saved.'; }
    finally { dialog.oncancel = null; }
    if (failure) {
      $('#error').textContent = failure;
      $('#error').hidden = false;
      save.disabled = false;
      $('#cancel').disabled = false;
    } else dialog.close();
  };
  dialog.showModal();
}
function addContainer(parent, type) {
  showForm('Add ' + type.toLowerCase(),
    '<label>Name<input name="name" maxlength="100" required></label><label>Description<input name="description" maxlength="150"></label>',
    'Create', (form) => {
      const name = form.get('name').trim();
      if (!name) return 'Enter a name.';
      if (children(parent).some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
        return 'A container with this name already exists here.';
      }
      return commit({ ...state, nodes: [...state.nodes, {
        id: uuid(), parent, name, type, description: form.get('description').trim(), created: today(),
      }] }, 'Created ' + name);
    });
}
function editSample(box, position) {
  const existing = at(box, position);
  const values = existing ?? {};
  const labels = { name: 'Name', type: 'Type', owner: 'Owner', quantity: 'Quantity', expiration: 'Expiration',
    notes: 'Notes', reference: 'Reference', catalog: 'Catalog no.', lot: 'Lot no.', source: 'Source' };
  const inputs = fields.map((field) => {
    const value = escape(values[field]);
    if (field === 'type') {
      const types = new Set([...presetItemTypes, ...(state.itemTypes ?? []).map((entry) => entry.name)]);
      return '<label>Type<input name="type" id="sample-type-input" maxlength="150" list="sample-type-options" value="' +
        value + '"></label><datalist id="sample-type-options">' + [...types].map((type) =>
          '<option value="' + escape(type) + '"></option>').join('') + '</datalist><div id="sample-type-fields" hidden></div>';
    }
    if (field === 'notes') return '<label>Notes<textarea name="notes" maxlength="2000">' + value + '</textarea></label>';
    return '<label>' + labels[field] + '<input name="' + field + '" value="' + value + '" ' +
      (field === 'expiration' ? 'type="date"' : 'maxlength="150"') +
      (field === 'name' ? ' required' : '') + '></label>';
  });
  // Short fields sit in pairs so the whole form fits without scrolling.
  const at_ = (field) => inputs[fields.indexOf(field)];
  const pair = (a, b) => '<div class="field-row">' + at_(a) + at_(b) + '</div>';
  const typeInput = at_('type');
  const typeExtras = typeInput.slice(typeInput.indexOf('</label>') + 8);
  const formHtml = at_('name') + '<div class="field-row">' + typeInput.slice(0, typeInput.indexOf('</label>') + 8) + at_('owner') + '</div>' + typeExtras +
    pair('quantity', 'expiration') + pair('reference', 'catalog') + pair('lot', 'source') + at_('notes');
  showForm((existing ? 'Edit sample' : 'Add sample') + ' · ' + displayPosition(node(box), position), formHtml, 'Save', (form) => {
    const sample = Object.fromEntries(fields.map((field) => [field, form.get(field).trim()]));
    if (!sample.name) return 'Enter a sample name.';
    const customFields = Object.assign(Object.create(null), existing?.customFields);
    for (const field of itemTypeFields(state.itemTypes ?? [], sample.type)) {
      const value = form.get('custom-' + field.key)?.trim() ?? '';
      if (!valueAccepted(field, value)) return 'Enter a valid value for ' + field.label + '.';
      if (value) customFields[field.key] = value;
      else delete customFields[field.key];
    }
    Object.assign(sample, { ...existing, ...sample, customFields, id: existing?.id ?? uuid(), box, position,
      created: existing?.created ?? today(), modified: today() });
    return commit({ ...state, samples: [...state.samples.filter((item) => item.id !== sample.id), sample] },
      (existing ? 'Updated ' : 'Added ') + sample.name + ' at ' + location(sample), { box, ids: [sample.id] });
  });
  const type = $('#sample-type-input');
  const section = $('#sample-type-fields');
  const valuesByType = new Map([[type.value.toLowerCase(), { ...existing?.customFields }]]);
  let previousType = type.value.toLowerCase();
  function renderType() {
    const currentType = type.value.trim().toLowerCase();
    if (section.childElementCount) valuesByType.set(previousType, Object.fromEntries(
      [...section.querySelectorAll('[name]')].map((input) => [input.name.slice(7), input.value])));
    const schema = itemTypeFields(state.itemTypes ?? [], currentType);
    const previousValues = valuesByType.get(currentType) ?? {};
    section.hidden = !schema.length;
    section.innerHTML = schema.map((field) => {
      const value = previousValues[field.key] ?? '';
      const control = ' name="custom-' + field.key + '"' + (field.required ? ' required' : '');
      const label = '<label>' + escape(field.label);
      if (['select', 'checkbox'].includes(field.kind)) {
        const choices = field.options ?? ['Yes', 'No'];
        return label + '<select' + control + '><option value="">Select</option>' +
          choices.map((choice) => '<option' + (value === choice ? ' selected' : '') + '>' +
            escape(choice) + '</option>').join('') + '</select></label>';
      }
      return label + '<input' + control + ' value="' + escape(value) + '" type="' + field.kind + '"' +
        (field.kind === 'number' ? ' step="any"' : '') + (field.kind === 'text' ? ' maxlength="500"' : '') + '></label>';
    }).join('');
    previousType = currentType;
  }
  type.oninput = () => { if (type.value.trim().toLowerCase() !== previousType) renderType(); };
  renderType();
}
async function pasteSamples(box, destinations) {
  if (clipboard.length > destinations.length || destinations.some((position) => at(box.id, position))) {
    notify('Select enough empty positions to paste these items.');
    return;
  }
  const pasted = clipboard.map((item, index) => ({
    ...item, id: uuid(), box: box.id, position: destinations[index], created: today(), modified: today(),
    files: [], parents: [],
  }));
  const error = await commit({ ...state, samples: [...state.samples, ...pasted] }, 'Pasted ' + pasted.length + ' items', {
    box: box.id, ids: pasted.map((item) => item.id),
  });
  if (error) notify(error);
}
function moveSamples(samples) {
  const boxes = state.nodes.filter((entry) => entry.type === 'Box');
  const available = (id) => boxPositions(node(id)).filter((position) => !at(id, position));
  showForm(samples.length === 1 ? 'Move ' + samples[0].name : 'Move ' + samples.length + ' items',
    '<label for="move-box">Box</label><select id="move-box" name="box">' + boxes.map((box) =>
      '<option value="' + escape(box.id) + '"' + (box.id === samples[0].box ? ' selected' : '') + '>' +
      escape(path(box.id).map((entry) => entry.name).join(' › ')) + '</option>').join('') +
    '</select><label for="move-position">' + (samples.length === 1 ? 'Position' : 'Starting position') +
    '</label><select id="move-position" name="position" required></select>',
    'Move', async (form) => {
      const box = form.get('box');
      const position = form.get('position');
      const empty = available(box);
      const start = empty.indexOf(position);
      if (start < 0 || empty.length - start < samples.length) return 'Choose a destination with enough empty positions.';
      const moved = new Map(samples.map((sample, index) => [sample.id, {
        ...sample, box, position: empty[start + index], modified: today(),
      }]));
      const message = samples.length === 1
        ? 'Moved ' + samples[0].name + ' from ' + location(samples[0]) + ' to ' + location(moved.get(samples[0].id))
        : 'Moved ' + samples.length + ' items to ' + node(box).name;
      const error = await commit({ ...state, samples: state.samples.map((item) => moved.get(item.id) ?? item) },
        message, { box: samples[0].box, destination: box, ids: [...moved.keys()] });
      if (!error) navigate('freezers', box, position);
      return error;
    });
  const boxSelector = $('#move-box');
  boxSelector.onchange = () => {
    const empty = available(boxSelector.value);
    const starts = empty.slice(0, Math.max(0, empty.length - samples.length + 1));
    $('#move-position').innerHTML = starts.length
      ? starts.map((position) => '<option value="' + position + '">' + displayPosition(node(boxSelector.value), position) + '</option>').join('')
      : '<option value="">Insufficient empty positions</option>';
  };
  boxSelector.onchange();
}
function archiveSamples(samples) {
  const ids = new Set(samples.map((item) => item.id));
  const name = samples.length === 1 ? samples[0].name : samples.length + ' items';
  showForm('Archive ' + name,
    '<p>Archive the selected items and free their positions. You can restore them from this box.</p>',
    'Archive', () => commit({
      ...state,
      samples: state.samples.filter((item) => !ids.has(item.id)),
      archived: [...(state.archived ?? []), ...samples],
    }, 'Archived ' + name, { box: samples[0].box, ids: [...ids] }));
}
function restoreItems(box) {
  const archived = (state.archived ?? []).filter((item) => item.box === box.id);
  const wells = boxPositions(box);
  const choices = archived.map((item, index) => '<div class="restore-choice"><label class="checkbox"><input type="checkbox" name="item" value="' +
    escape(item.id) + '">' + escape(displayPosition(box, item.position) + ' · ' + item.name +
    (item.positionRemoved ? ' (position removed)' : '')) + '</label><label>Restore to <select name="restore-' + index +
    '"><option value="">Original position</option>' + wells.filter((position) => !at(box.id, position)).map((position) =>
      '<option value="' + position + '">' + displayPosition(box, position) + '</option>').join('') + '</select></label></div>').join('');
  showForm('Restore items', choices || '<p class="muted">No archived items in this box.</p>', 'Restore', (form) => {
    const ids = new Set(form.getAll('item'));
    if (!ids.size) return 'Select at least one item to restore.';
    const taken = new Set(state.samples.filter((item) => item.box === box.id).map((item) => item.position));
    const restored = [];
    for (const [index, item] of archived.entries()) {
      if (!ids.has(item.id)) continue;
      const chosen = form.get('restore-' + index);
      const position = chosen || item.position;
      if ((!chosen && item.positionRemoved) || taken.has(position) || !wells.includes(position)) {
        return 'Choose an empty position for ' + item.name + '.';
      }
      taken.add(position);
      const { positionRemoved: _removed, ...values } = item;
      restored.push({ ...values, position, modified: today() });
    }
    return commit({
      ...state,
      samples: [...state.samples, ...restored],
      archived: state.archived.filter((item) => !ids.has(item.id)),
    }, 'Restored ' + restored.length + ' items', { box: box.id, ids: [...ids] });
  });
  if (!archived.length) dialog.querySelector('button.primary').disabled = true;
}
const validDimensions = (rows, columns) => [rows, columns].every((value) => Number.isInteger(value) && value >= 1 && value <= 26);
function editGridAxis(box) {
  showForm('Rows and columns',
    '<label for="grid-axis">Axis</label><select id="grid-axis" name="axis"><option value="row">Row</option><option value="column">Column</option></select>' +
    '<label for="grid-operation">Operation</label><select id="grid-operation" name="operation"><option value="insert">Insert before</option><option value="delete">Delete</option></select>' +
    '<label>Position number<input name="number" type="number" min="1" max="27" value="1" required></label>' +
    '<p class="muted">Row and column numbers start at 1. Inserting shifts later positions. A row or column must be empty before it can be deleted.</p>',
    'Apply', async (form) => {
      const axis = form.get('axis');
      const operation = form.get('operation');
      const number = Number(form.get('number'));
      const changed = changeGridAxis(node(box.id), state.samples, state.archived ?? [], { axis, operation, number });
      if (changed.error) return changed.error;
      const updated = { ...changed.box, modified: today() };
      const ids = changed.samples.filter((item, index) => item !== state.samples[index]).map((item) => item.id);
      const error = await commit({
        ...state, nodes: state.nodes.map((item) => item.id === box.id ? updated : item),
        samples: changed.samples, archived: changed.archived,
      }, (operation === 'insert' ? 'Inserted ' : 'Deleted ') + axis + ' ' + number + ' in ' + box.name, { box: box.id, ids });
      if (!error) navigate('freezers', box.id);
      return error;
    });
}
function moveStorage(entry) {
  const parentType = { Shelf: 'Freezer', Rack: 'Shelf', Box: 'Rack' }[entry.type];
  const destinations = state.nodes.filter((item) => item.type === parentType && item.id !== entry.parent);
  showForm('Move ' + entry.type.toLowerCase(), '<p>' + escape(entry.name) + '</p>' +
    '<label for="storage-destination">Destination</label><select name="parent" id="storage-destination" required>' +
    '<option value="">' + (destinations.length ? 'Choose a destination' : 'No other locations are available') + '</option>' +
    destinations.map((item) => '<option value="' + escape(item.id) + '">' +
      escape(path(item.id).map((part) => part.name).join(' › ')) + '</option>').join('') + '</select>',
    'Move storage', (form) => {
      const parent = form.get('parent');
      if (node(parent)?.type !== parentType || parent === entry.parent) return 'Choose a destination.';
      if (children(parent).some((item) => item.name.toLowerCase() === entry.name.toLowerCase())) {
        return 'A storage container with this name already exists there.';
      }
      const descendants = new Set([entry.id]);
      for (const type of ['Shelf', 'Rack', 'Box']) {
        for (const item of state.nodes) if (item.type === type && descendants.has(item.parent)) descendants.add(item.id);
      }
      const ids = state.samples.filter((item) => descendants.has(item.box)).map((item) => item.id);
      const destination = path(parent).map((item) => item.name).join(' › ');
      return commit({ ...state, nodes: state.nodes.map((item) => item.id === entry.id ?
        { ...item, parent, modified: today() } : item) }, 'Moved ' + entry.name + ' to ' + destination,
        { box: entry.type === 'Box' ? entry.id : undefined, ids });
    });
}
function customizeBox(box) {
  showForm('Customize box', `
    <label>Name<input name="name" maxlength="100" value="${escape(box.name)}" required></label>
    <label>Description<textarea name="description" maxlength="300">${escape(box.description)}</textarea></label>
    <div class="field-row"><label>Rows<input name="rows" type="number" min="1" max="26" value="${box.rows ?? 9}" required></label>
    <label>Columns<input name="columns" type="number" min="1" max="26" value="${box.columns ?? 9}" required></label></div>
    <label for="box-axis-direction">Position labels</label><select id="box-axis-direction" name="axisDirection">
      ${[[0, 'Numbered rows, lettered columns'], [1, 'Lettered rows, numbered columns'], [2, 'Numbered rows and columns']].map(([value, label]) =>
        '<option value="' + value + '"' + ((box.axisDirection ?? 1) === value ? ' selected' : '') + '>' + label + '</option>').join('')}
    </select>`,
  'Save', async (form) => {
    const name = form.get('name').trim();
    if (!name) return 'Enter a box name.';
    if (children(box.parent).some((item) => item.id !== box.id && item.name.toLowerCase() === name.toLowerCase())) {
      return 'A box with this name already exists here.';
    }
    const rows = Number(form.get('rows'));
    const columns = Number(form.get('columns'));
    if (!validDimensions(rows, columns)) return 'Enter dimensions between 1 and 26.';
    const updated = { ...box, rows, columns, axisDirection: Number(form.get('axisDirection')), name,
      description: form.get('description').trim(), modified: today() };
    const wells = boxPositions(updated);
    if (state.samples.some((item) => item.box === box.id && !wells.includes(item.position))) {
      return 'Move samples outside the new grid before reducing the box dimensions.';
    }
    const error = await commit({ ...state, nodes: state.nodes.map((item) => item.id === box.id ? updated : item) },
      'Customized ' + name, { box: box.id });
    if (!error) navigate('freezers', box.id);
    return error;
  });
}
function showBarcodes(samples) {
  const labels = samples.map((item) => {
    const code = barcode(item.id);
    return code ? '<div class="barcode-label">' + escape(item.name) + code + '</div>' :
      '<p>' + escape(item.name) + ' could not be encoded in Code 39.</p>';
  }).join('');
  dialog.innerHTML = '<h2>Generate Barcode</h2><div class="barcode-print">' + labels +
    '</div><form class="dialog-actions" method="dialog"><button class="secondary">Close</button>' +
    '<button type="button" class="primary" id="print-labels">Print</button></form>';
  $('#print-labels').onclick = () => window.print();
  dialog.showModal();
}
function updateItem(sample, changes, message, context = {}) {
  return commit({ ...state, samples: state.samples.map((item) =>
    item.id === sample.id ? { ...item, ...changes, modified: today() } : item) },
    message + ' ' + sample.name, { box: sample.box, ids: [sample.id], ...context });
}
function editMetadata(sample) {
  const lines = Object.entries(sample.metadata ?? {}).map(([key, value]) => key + ': ' + value).join('\n');
  showForm('Edit metadata', '<label>One field per line (name: value)<textarea name="metadata" rows="7" maxlength="5000">' +
    escape(lines) + '</textarea></label>', 'Save', (form) => {
    const lines = form.get('metadata').split('\n').map((line) => line.trim()).filter(Boolean);
    const entries = lines.map((line) => {
      const index = line.indexOf(':');
      return index > 0 ? [line.slice(0, index).trim(), line.slice(index + 1).trim()] : [];
    });
    if (entries.some(([key]) => !key)) return 'Each field needs a name followed by a colon.';
    if (new Set(entries.map(([key]) => key)).size !== entries.length) return 'Field names must be unique.';
    return updateItem(sample, { metadata: Object.fromEntries(entries) }, 'Updated metadata for');
  });
}
function fileLinks(files = []) {
  return files.length ? files.map((file) => '<p><a class="file-link" download="' + escape(file.name) + '" href="' +
    escape(file.data) + '">' + escape(file.name) + '</a></p>').join('') : '<p class="muted">No files attached.</p>';
}
function addFile(attach) {
  dialog.innerHTML = '<form><h2>Add file</h2><label>File (up to 512 KB)<input name="attachment" type="file" required></label>' +
    '<p id="error" role="alert" hidden></p><div class="dialog-actions"><button type="button" id="cancel" class="secondary">Cancel</button>' +
    '<button class="primary">Attach</button></div></form>';
  $('#cancel').onclick = () => dialog.close();
  dialog.querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get('attachment');
    const report = (message) => {
      if (!form.isConnected) return;
      $('#error').textContent = message;
      $('#error').hidden = false;
    };
    if (file.size > 512 * 1024) return report('Choose a file of 512 KB or less.');
    const reader = new FileReader();
    const save = form.querySelector('button.primary');
    save.disabled = true;
    reader.onload = async () => {
      if (!dialog.open || !form.isConnected) return;
      const data = 'data:application/octet-stream;base64,' + reader.result.split(',')[1];
      const error = await attach({ name: file.name, data });
      if (!form.isConnected) return;
      if (error) {
        save.disabled = false;
        report(error);
      } else dialog.close();
    };
    reader.onerror = () => {
      save.disabled = false;
      report('This file could not be read.');
    };
    reader.readAsDataURL(file);
  };
  dialog.showModal();
}
function openSearch() {
  dialog.innerHTML = '<h2>Search inventory</h2><label>Sample or location<input id="query" type="search" autofocus></label><div id="results"></div><div class="dialog-actions"><button class="secondary" id="close-search">Close</button></div>';
  const options = (items) => items.map(([value, label]) =>
    '<option value="' + escape(value) + '">' + escape(label) + '</option>').join('');
  $('#results').insertAdjacentHTML('beforebegin', '<div class="search-filters"><label>Freezer<select id="search-scope">' +
    options([['all', 'All locations'], ...children('').map((item) => [item.id, item.name])]) +
    '</select></label><label>Sample type<select id="search-type">' +
    options([['', 'All types'], ...[...new Set(state.samples.map((sample) => sample.type).filter(Boolean))].sort().map((type) => [type, type])]) +
    '</select></label></div>');
  const input = $('#query');
  input.oninput = () => {
    const query = input.value.trim().toLowerCase();
    const terms = query.split(/\s+/).filter(Boolean);
    const samples = state.samples.filter((sample) => {
      const entries = [sample.id, ...fields.map((field) => sample[field]), location(sample), ...Object.entries(sample.metadata ?? {}).flat(),
        ...Object.entries(sample.customFields ?? {}).flat(),
        ...itemTypeFields(state.itemTypes ?? [], sample.type).map((field) => field.label)];
      const haystack = entries.filter(Boolean).join(' ').toLowerCase();
      const scope = $('#search-scope').value;
      return (scope === 'all' || path(sample.box)[0]?.id === scope) && terms.every((term) => haystack.includes(term)) &&
        (!$('#search-type').value || sample.type === $('#search-type').value);
    }).map((sample) => ({
      name: sample.name, location: location(sample), open: () => navigate('freezers', sample.box, sample.position),
    }));
    const filtered = $('#search-scope').value !== 'all' || Boolean($('#search-type').value);
    const matches = filtered ? samples : [...stockView.search(query), ...notebook.search(query, (id) => navigate('notebook', id)),
      ...equipment.search(query, (id) => navigate('core', id)), ...samples];
    $('#results').innerHTML = matches.length ? matches.slice(0, 8).map((item, index) =>
      '<button class="result" data-result="' + index + '">' + escape(item.name) +
      '<small>' + escape(item.location) + '</small></button>').join('') +
      (matches.length > 8 ? '<p class="muted">Showing 8 of ' + matches.length + ' results</p>' : '') :
      '<p class="muted">No matching inventory records.</p>';
    $('#results').querySelectorAll('button').forEach((button) => {
      button.onclick = () => {
        dialog.close();
        matches[Number(button.dataset.result)].open();
      };
    });
  };
  $('#close-search').onclick = () => dialog.close();
  $('#search-scope').onchange = input.oninput;
  $('#search-type').onchange = input.oninput;
  input.oninput();
  dialog.showModal();
}
function exportCsv() { exportSampleRows(state.samples, 'lab-inventory.csv'); }
function exportSampleRows(samples, filename) {
  const rows = samples.map((sample) => [
    sample.id, ...path(sample.box).map((entry) => entry.name), displayPosition(node(sample.box), sample.position),
    ...fields.map((field) => sample[field]), node(sample.box).rows ?? 9, node(sample.box).columns ?? 9, node(sample.box).axisDirection ?? 1,
    sample.customFields && Object.keys(sample.customFields).length ? JSON.stringify(sample.customFields) : '',
  ]);
  if (filename.endsWith('.xlsx')) {
    return downloadWorkbook(filename, [csvFields, ...rows]).catch((error) => notify(error.message));
  }
  const csv = [csvFields, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function chooseBoxCsv(box) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = inventoryFileTypes;
  input.onchange = () => {
    if (input.files[0]) importCsv(input.files[0], box.id);
  };
  input.click();
}
function importCsv(file, boxId = '') {
  const required = boxId ? ['position', 'name'] : ['freezer', 'shelf', 'rack', 'box', 'position', 'name'];
  const mappedFields = boxId ? ['id', 'position', ...fields, 'custom_fields'] : csvFields;
  return importMappedCsv(file, {
    fields: mappedFields, required, showForm, escape, report: showImportError,
    async save(rows) {
      try { return await saveInventoryImport(rows, required, boxId); }
      catch (error) { return error.message; }
    },
  });
}
function showImportError(message) {
  if (dialog.open) return notify(message);
  dialog.innerHTML = '<h2>Import failed</h2><p role="alert">' + escape(message) +
    '</p><form method="dialog" class="dialog-actions"><button class="secondary">Close</button></form>';
  dialog.showModal();
}
async function saveInventoryImport(rows, required, boxId) {
  const next = { ...state, nodes: [...state.nodes], samples: [...state.samples] };
  const occupied = new Set(next.samples.map((item) => item.box + '/' + item.position));
  const ids = new Set([...next.samples, ...(next.archived ?? [])].map((sample) => sample.id));
  for (const [index, record] of rows.entries()) {
    const line = 'Record ' + (index + 1);
    if (!required.every((field) => record[field].trim())) throw Error(line + ' is missing a required field.');
    const coordinate = record.position.trim().toUpperCase();
    let parent = boxId;
    for (const type of boxId ? [] : ['Freezer', 'Shelf', 'Rack', 'Box']) {
      const name = record[type.toLowerCase()].trim();
      let container = next.nodes.find((item) => item.parent === parent && item.name.toLowerCase() === name.toLowerCase());
      if (!container) {
        container = { id: uuid(), parent, name, type, created: today() };
        if (type === 'Box') {
          container.rows = Number(record.box_rows?.trim() || 9);
          container.columns = Number(record.box_columns?.trim() || 9);
          container.axisDirection = Number(record.axis_direction?.trim() || 1);
          if (![0, 1, 2].includes(container.axisDirection)) throw Error(line + ' has an invalid axis direction.');
          if (!validDimensions(container.rows, container.columns)) throw Error(line + ' has invalid box dimensions.');
        }
        next.nodes.push(container);
      }
      parent = container.id;
    }
    const destination = next.nodes.find((entry) => entry.id === parent);
    if (!destination) throw Error('The destination box is no longer available.');
    const position = boxPositions(destination).find((position) =>
      position === coordinate || displayPosition(destination, position) === coordinate);
    if (!position) throw Error(line + ' has a position outside its box.');
    const key = parent + '/' + position;
    if (occupied.has(key)) throw Error(line + ' would overwrite an occupied position.');
    const id = record.id?.trim() || uuid();
    if (ids.has(id)) throw Error(line + ' uses an existing sample ID.');
    occupied.add(key);
    ids.add(id);
    const sample = Object.fromEntries(fields.map((field) => [field, record[field]?.trim() ?? '']));
    let customFields = {};
    if (record.custom_fields) {
      try { customFields = JSON.parse(record.custom_fields); }
      catch { throw Error(line + ' has invalid custom field JSON.'); }
      if (!customFields || typeof customFields !== 'object' || Array.isArray(customFields) ||
          Object.values(customFields).some((value) => typeof value !== 'string' || value.length > 500)) {
        throw Error(line + ' must use text values for custom fields.');
      }
    }
    const invalid = itemTypeFields(state.itemTypes ?? [], sample.type).find((field) =>
      !valueAccepted(field, Object.hasOwn(customFields, field.key) ? customFields[field.key] : ''));
    if (invalid) throw Error(line + ' needs a valid value for ' + invalid.label + '.');
    next.samples.push({ ...sample, customFields, id, box: parent, position, created: today(), modified: today() });
  }
  const error = await commit(next, 'Imported ' + rows.length + ' inventory records',
    { box: boxId, ids: next.samples.slice(-rows.length).map((item) => item.id) });
  return error;
}
document.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });
document.querySelectorAll('[data-view]').forEach((button) => {
  button.onclick = () => navigate(button.dataset.view);
});
$('#quick-add').onclick = () => {
  if (screen.view === 'notebook') return notebook.create();
  if (screen.view === 'core') return equipment.start();
  if (screen.view === 'reports') return reports.start();
  const current = node(screen.node);
  if (current?.type === 'Box') {
    const position = boxPositions(current).find((candidate) => !at(current.id, candidate));
    if (position) editSample(current.id, position);
    else notify('This box has no empty positions.');
    return;
  }
  if (stockView.has(screen.view) && stockView.add(screen.view)) return;
  const nextType = { Freezer: 'Shelf', Shelf: 'Rack', Rack: 'Box' }[current?.type] ?? 'Freezer';
  navigate('freezers', current?.id);
  addContainer(current?.id ?? '', nextType);
};
$('#search-button').onclick = openSearch;
$('#export-button').onclick = exportCsv;
$('#import-button').onclick = () => $('#csv-file').click();
$('#csv-file').accept = inventoryFileTypes;
$('#csv-file').onchange = (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (file) importCsv(file);
};
const stockView = renderStockViews({ $, icon, escape, today, uuid, state: () => state, commit, navigate,
  render, showForm, metadata, notify, inventoryNav, addFile, fileLinks, member: () => workspace.member() });
const notebook = createNotebook({
  $, escape, icon, today, uuid, state: () => state, commit, render, showForm, metadata, addFile, fileLinks, notify,
  editable: () => workspace.member()?.role !== 'viewer',
  author: () => workspace.member()?.name ?? 'You',
  labName: () => workspace.labName(),
  toggleFollow: (id) => alerts.toggleFollow('documents', id),
  materials: () => [
    ...state.samples.map((sample) => ({ kind: 'sample', id: sample.id, name: sample.name,
      location: location(sample), open: () => navigate('freezers', sample.box, sample.position) })),
    ...stockView.materials(),
  ],
});
const equipment = createEquipment({
  $, icon, escape, state: () => state, commit, render, showForm, uuid, notify,
  member: () => workspace.member(),
});
const reports = createReports({
  $, icon, escape, state: () => state, notebook: notebook.data, commit, render, showForm, uuid,
  author: () => workspace.member()?.name ?? 'You',
  editable: () => workspace.member()?.role !== 'viewer',
  signers: async () => workspace.shared() ? workspace.signers() : [],
  notify,
});
const alerts = createAlerts({
  state: () => state, stock: stockView.alerts, expiring: stockView.expiring, locate: location,
  select: (box, position) => navigate('freezers', box, position),
  openDocument: (id) => navigate('notebook', id), icon, escape, showForm, notify,
  load: () => workspace.shared() ? workspace.alertPreferences() :
    JSON.parse(localStorage.getItem('lab-notification-preferences') || 'null') ?? defaultAlertPreferences,
  save: (value) => workspace.shared() ? workspace.alertPreferences(value) :
    localStorage.setItem('lab-notification-preferences', JSON.stringify(value)),
});
const workspace = createWorkspaceClient({
  dialog, view: $('#view'), notify, escape,
  setState(next) {
    state = next;
    if (screen.node && !node(screen.node)) screen = { view: 'freezers', node: '' };
  },
  onReady() {
    const member = workspace.member();
    document.body.dataset.layout = 'workspace';
    document.title = workspace.labName() + ' · Lab Inventory';
    $('#brand-home').title = workspace.labName() + ' · Dashboard';
    $('#brand-home').innerHTML = brandMark(34);
    $('#brand-home').onclick = () => navigate('dashboard');
    const account = $('#workspace-account');
    account.disabled = false;
    account.onclick = () => member ? workspace.account() : workspace.openSignIn();
    account.setAttribute('aria-label', member ? 'Workspace account' : 'Sign in');
    account.querySelector('b').innerHTML = member ? escape(personInitials(member.name)) : icon('users');
    account.classList.toggle('signed-out', !member);
    account.querySelector('span').textContent = member?.name ?? 'Sign in';
    $('#quick-add').hidden = member?.role === 'viewer';
    $('#import-button').hidden = member?.role === 'viewer';
    if (!workspace.shared()) state = loadLocalInventory();
    loadBookmarks();
    render();
    alerts.initialize();
  },
});
const themeIcons = {
  system: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  dark: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
};
function drawThemeButton() {
  const choice = window.labTheme?.choice() ?? 'system';
  const next = { system: 'light', light: 'dark', dark: 'system' }[choice];
  const button = $('#theme-button');
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + themeIcons[choice] + '</svg>';
  const label = 'Theme: ' + choice + '. Switch to ' + next;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.onclick = () => { window.labTheme?.set(next); drawThemeButton(); notify('Theme: ' + next); };
}
drawThemeButton();
installTooltips();
workspace.init().catch((failure) => {
  document.body.dataset.layout = 'auth';
  $('#view').innerHTML = '<section class="auth-page auth-single"><div class="auth-main"><div class="auth-card">' +
    '<div class="auth-brand auth-brand-compact">' + brandMark(30) + '<span>Lab Inventory</span></div><h1>Can’t reach the workspace</h1>' +
    '<p class="auth-lede" role="alert">' + escape(failure?.message || 'Check your internet connection, then try again.') + '</p>' +
    '<form><button type="button" class="primary" id="retry-workspace">Try again</button></form></div></div></section>';
  $('#retry-workspace').onclick = () => location.reload();
});
