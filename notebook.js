import { emptyArt } from './illustrations.js';
import { createProtocols } from './protocols.js';
import { cleanNotebookHtml } from './notebook-content.js';

const statuses = ['Draft', 'In progress', 'Completed'];
const sections = ['Document', 'Materials', 'Properties', 'Metadata'];
const starterFolders = [
  ['verification', 'Quality Control & Release'], ['storage', 'Cryostorage & Storage'],
  ['handoff', 'Distribution & Chain of Custody'], ['equipment', 'Equipment & Facilities'],
].map(([id, name]) => ({ id, name, parent: '' }));
const people = ['A. Patel', 'M. Chen', 'J. Okafor', 'S. Novak', 'A. Patel', 'M. Chen'];
const bodies = {
  'stock-review': `<ul><li><strong>Date:</strong> 2026-06-18</li><li><strong>Storage:</strong> Research Freezer</li>
    <li><strong>Box:</strong> Reference Samples - Batch A</li><li><strong>Reviewed by:</strong> M. Chen</li></ul>
    <h2>Purpose</h2><p>Compare the freezer inventory with the box labels and record items that need follow-up.</p>
    <h2>Inventory review</h2><p>The first two positions were checked against the reference sample records. Both labels matched the inventory.</p>
    <table><thead><tr><th>Position</th><th>Inventory record</th><th>Review</th></tr></thead>
    <tbody><tr><td>A1</td><td>REF-SMP-001 · HEK293T</td><td>Verified</td></tr><tr><td>A2</td><td>REF-SMP-002 · HeLa</td><td>Verified</td></tr>
    <tr><td>A9</td><td>Unoccupied</td><td>Available</td></tr></tbody></table>
    <h2>Follow-up</h2><p>HeLa · P14 expires on 2026-12-18. Thaw a replacement vial from the cell bank before then and update this record when the box is next counted.</p>`,
  'control-inventory': `<h2>Scope</h2><p>Reference controls kept in Rack A for assay qualification. Each control is checked for label legibility, volume, and expiry every quarter.</p>
    <table><thead><tr><th>Control</th><th>Position</th><th>Volume</th><th>Status</th></tr></thead>
    <tbody><tr><td>Anti-GAPDH</td><td>C1</td><td>100 µL</td><td>In date</td></tr><tr><td>Anti-β-actin</td><td>C2</td><td>100 µL</td><td>In date</td></tr>
    <tr><td>Anti-p53</td><td>C8</td><td>100 µL</td><td>Expires 2026-12-29</td></tr><tr><td>pUC19</td><td>B1</td><td>50 µL</td><td>In date</td></tr></tbody></table>
    <h2>Actions</h2><ol><li>Order a replacement lot of Anti-p53 before the end of December.</li><li>Re-aliquot pUC19 into 10 µL working stocks to limit freeze–thaw cycles.</li></ol>`,
  'temperature-review': `<h2>Weekly log</h2><p>Display temperature read at 09:00 each weekday. The alarm threshold is −70 °C.</p>
    <table><thead><tr><th>Date</th><th>Display (°C)</th><th>Alarm</th><th>Initials</th></tr></thead>
    <tbody><tr><td>2026-06-15</td><td>−80.4</td><td>No</td><td>JO</td></tr><tr><td>2026-06-16</td><td>−80.1</td><td>No</td><td>JO</td></tr>
    <tr><td>2026-06-17</td><td>−79.6</td><td>No</td><td>SN</td></tr><tr><td>2026-06-18</td><td>−80.2</td><td>No</td><td>SN</td></tr></tbody></table>
    <h2>Notes</h2><p>The door gasket on shelf 2 shows light frost. Defrost is scheduled for the next maintenance window.</p>`,
  'retention-record': `<h2>Retention rules</h2><ul><li>Cell line stocks: keep at least two vials per passage range.</li>
    <li>Patient-derived samples: retain for 5 years after the study closes, then destroy per SOP-114.</li>
    <li>Plasmid preps: keep one glycerol stock and one miniprep per construct.</li></ul>
    <h2>Location changes this quarter</h2><table><thead><tr><th>Item</th><th>From</th><th>To</th><th>Reason</th></tr></thead>
    <tbody><tr><td>Serum S101–S103</td><td>Rack B</td><td>Rack A · F1–F3</td><td>Consolidated study samples</td></tr>
    <tr><td>DNase I</td><td>Reagent fridge</td><td>Rack A · I1</td><td>Long-term storage</td></tr></tbody></table>`,
  'transfer-record': `<ul><li><strong>Transfer date:</strong> 2026-06-12</li><li><strong>Sender:</strong> Research Freezer, Rack A</li>
    <li><strong>Recipient:</strong> Imaging Suite, Room 230</li><li><strong>Courier:</strong> J. Okafor</li></ul>
    <h2>Items transferred</h2><table><thead><tr><th>Item</th><th>Quantity</th><th>Condition on arrival</th></tr></thead>
    <tbody><tr><td>Tissue T22</td><td>1 vial</td><td>Frozen, intact</td></tr><tr><td>Tissue T23</td><td>1 vial</td><td>Frozen, intact</td></tr></tbody></table>
    <h2>Chain of custody</h2><p>Packed on dry ice at 10:05 and received at 10:40. The temperature logger stayed below −60 °C for the whole transfer.</p>`,
  'equipment-check': `<h2>Monthly check</h2><ol><li>Confirm the backup CO₂ tank pressure is above 500 psi.</li><li>Test the remote alarm by raising the setpoint for 2 minutes.</li>
    <li>Clean the condenser filter.</li><li>Record the compressor run time.</li></ol>
    <h2>Results</h2><table><thead><tr><th>Check</th><th>Result</th></tr></thead>
    <tbody><tr><td>Backup CO₂</td><td>720 psi</td></tr><tr><td>Remote alarm</td><td>Triggered after 1 min 40 s</td></tr>
    <tr><td>Condenser filter</td><td>Cleaned</td></tr><tr><td>Compressor run time</td><td>61%</td></tr></tbody></table>`,
};
const starterDocuments = [
  ['stock-review', 'Freezer Inventory Verification', 'verification', 'In progress'],
  ['control-inventory', 'Reference Sample Inventory', 'verification', 'Completed'],
  ['temperature-review', 'Freezer Temperature Log', 'storage', 'In progress'],
  ['retention-record', 'Storage Location Record', 'storage', 'Completed'],
  ['transfer-record', 'Sample Transfer Record', 'handoff', 'Completed'],
  ['equipment-check', 'Freezer Equipment Check', 'equipment', 'Draft'],
].map(([id, title, folder, status], index) => ({
  id, title, folder, status, assignee: people[index],
  created: '2026-06-18', updated: '2026-06-18',
  body: bodies[id],
  materials: index ? [] : [{ kind: 'sample', id: 'REF-001' }, { kind: 'sample', id: 'REF-002' }],
  metadata: {}, comments: [], versions: [], files: [],
}));
const seed = { folders: starterFolders, documents: starterDocuments };
const bodyLimit = 180_000;
const autosaveDelay = 1500;

export function createNotebook({
  $, escape, icon, today, uuid, state, commit, render, showForm, metadata,
  addFile, fileLinks, editable, author, materials, notify, toggleFollow, labName = () => 'Lab',
}) {
  const data = () => state().notebook ?? seed;
  const current = () => data().documents.find((entry) => entry.id === active);
  let active = 'stock-review';
  let section = 'Document';
  let query = '';
  let trash = false;
  let libraryOpen = false;
  let sidePanel = '';
  const collapsed = new Set();
  const drafts = new Map();
  const draftBases = new Map();
  const timers = new Map();
  const saveErrors = new Map();
  const pendingDocuments = new Set();
  let zoom = 100;
  let reflectEditor = () => {};
  document.addEventListener('selectionchange', () => reflectEditor());

  function reset(id) {
    active = id || data().documents.find((entry) => !entry.deleted)?.id || '';
    trash = false;
    libraryOpen = false;
    sidePanel = '';
    section = 'Document';
    query = '';
  }
  function select(id) {
    libraryOpen = false;
    trash = Boolean(data().documents.find((item) => item.id === id)?.deleted);
    active = id;
    section = 'Document';
    sidePanel = '';
    render();
  }
  function update(next, message, options, context = {}) {
    return commit({ ...state(), notebook: { ...data(), ...next } }, message, context, options);
  }
  function updateEntry(entry, changes, message, options) {
    return update({ documents: data().documents.map((item) => item.id === entry.id ?
      { ...item, ...changes, updated: today() } : item) }, message + ' ' + entry.title, options, { document: entry.id });
  }
  function clearDraft(id) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    drafts.delete(id);
    draftBases.delete(id);
    saveErrors.delete(id);
  }
  function saveStateLabel(id) {
    if (pendingDocuments.has(id)) return 'Saving…';
    if (saveErrors.has(id)) return saveErrors.get(id);
    return drafts.has(id) ? 'Changes pending' : 'Saved';
  }
  function displaySaveState(id) {
    const status = $('#notebook-save-state');
    if (status?.dataset.documentId !== id) return;
    status.textContent = saveStateLabel(id);
    $('#save-notebook').disabled = !drafts.has(id) || pendingDocuments.has(id);
    renderTree();
  }
  function scheduleSave(id) {
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      saveDocument(id, true);
    }, autosaveDelay));
  }

  const protocols = createProtocols({
    $, escape, data, update, render, showForm, uuid, author, editable, openDocument: select, notify,
  });
  function display() {
    const entry = current();
    $('#view').innerHTML = `<div class="notebook-layout">
      <aside class="notebook-sidebar" aria-label="Notebooks">
        <div class="notebook-workspace">${icon('folder')} <span>${escape(labName())}</span></div>
        ${editable() ? '<button class="primary" id="notebook-create">' + icon('plus') + ' Create new</button>' : ''}
        <input id="notebook-search" type="search" placeholder="Search" aria-label="Search notebooks" value="${escape(query)}">
        <button class="notebook-library-button" id="open-protocols" aria-pressed="${libraryOpen}">${icon('document')} Protocols</button>
        <div class="notebook-tree" id="notebook-tree"></div>
        <button class="notebook-trash" id="notebook-trash" aria-pressed="${trash}">${icon('archive')} Deleted</button>
      </aside>
      <section class="notebook-main">${libraryOpen ? protocols.draw() : entry && (!entry.deleted || trash) ? documentView(entry) : emptyView()}</section>
    </div>`;
    renderTree();
    $('#notebook-search').oninput = (event) => {
      query = event.target.value;
      renderTree();
    };
    $('#open-protocols').onclick = () => {
      libraryOpen = !libraryOpen;
      if (libraryOpen) { trash = false; protocols.reset(); }
      render();
    };
    $('#notebook-trash').onclick = () => {
      libraryOpen = false;
      trash = !trash;
      active = data().documents.find((item) => Boolean(item.deleted) === trash)?.id || '';
      sidePanel = '';
      section = 'Document';
      render();
    };
    if ($('#notebook-create')) $('#notebook-create').onclick = create;
    if (libraryOpen) protocols.wire();
    else if (entry && (!entry.deleted || trash)) wireDocument(entry);
  }
  function renderTree() {
    const visible = data().documents.filter((item) => Boolean(item.deleted) === trash);
    const documentButton = (item) => `<button class="notebook-document" data-document="${escape(item.id)}"
      aria-current="${item.id === active ? 'page' : 'false'}" title="${escape(item.title)}">
      ${icon('document')}<span>${escape(item.title)}${drafts.has(item.id) ? ' •' : ''}</span></button>`;
    const groups = new Map();
    const leaves = new Map();
    for (const folder of data().folders) {
      if (!groups.has(folder.parent)) groups.set(folder.parent, []);
      groups.get(folder.parent).push(folder);
    }
    for (const item of visible) {
      if (!leaves.has(item.folder)) leaves.set(item.folder, []);
      leaves.get(item.folder).push(item);
    }
    const tree = (parent, depth = 0) => {
      if (depth > 12) return '';
      const folders = (groups.get(parent) ?? []).map((folder) => `<div class="notebook-folder">
        <button data-folder="${escape(folder.id)}" aria-expanded="${!collapsed.has(folder.id)}">${icon('folder')}
          <span>${escape(folder.name)}</span></button>
        ${collapsed.has(folder.id) ? '' : tree(folder.id, depth + 1)}</div>`).join('');
      return folders + (leaves.get(parent) ?? []).map(documentButton).join('');
    };
    const matches = visible.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase()));
    $('#notebook-tree').innerHTML = query || trash ? matches.map(documentButton).join('') ||
      '<p class="muted">No matching documents.</p>' : tree('');
    $('#notebook-tree').querySelectorAll('[data-document]').forEach((button) => {
      button.onclick = () => select(button.dataset.document);
    });
    $('#notebook-tree').querySelectorAll('[data-folder]').forEach((button) => {
      button.onclick = () => {
        const id = button.dataset.folder;
        if (collapsed.has(id)) collapsed.delete(id);
        else collapsed.add(id);
        renderTree();
        $('#notebook-tree').querySelectorAll('[data-folder]').forEach((candidate) => {
          if (candidate.dataset.folder === id) candidate.focus();
        });
      };
    });
  }
  function emptyView() {
    if (!trash && !data().documents.some((entry) => !entry.deleted)) {
      return '<div class="empty-state">' + emptyArt('document') + '<h2>No documents yet</h2><p>Write protocols, experiment records, and checklists. Documents autosave, keep versions, and can link samples and supplies.</p>' +
        '<button class="primary" data-empty-action="#notebook-create">' + icon('plus') + ' Create a document</button></div>';
    }
    return '<div class="notebook-empty"><h1>' + (trash ? 'Deleted documents' : 'Notebooks') + '</h1><p class="muted">' +
      (trash ? 'Deleted documents will appear here.' : 'Select a document in the notebook.') + '</p></div>';
  }
  function documentView(entry) {
    const folder = data().folders.find((item) => item.id === entry.folder);
    const siblings = data().documents.filter((item) => !item.deleted && item.folder === entry.folder);
    const writing = editable() && !entry.deleted;
    return `<nav class="notebook-strip" aria-label="Open documents">
      ${folder ? '<span>' + icon('folder') + escape(folder.name) + '</span>' : ''}
      ${(entry.deleted ? [entry] : siblings).map((item) => '<button data-open-document="' + escape(item.id) + '" aria-current="' +
        (entry.id === item.id ? 'page' : 'false') + '">' + icon('document') + escape(item.title) + '</button>').join('')}</nav>
      <div class="notebook-tabs">
        <nav aria-label="Notebook sections">${sections.map((name) => '<button data-section="' + name + '" aria-pressed="' +
          (section === name) + '">' + name + '</button>').join('')}</nav>
        <div class="notebook-actions">
          ${entry.assignee ? '<span class="notebook-assignee">' + escape(entry.assignee) + '</span>' : ''}
          <span class="notebook-status ${entry.status === 'Completed' ? 'completed' : ''}">${escape(entry.deleted ? 'Deleted' : entry.status)}</span>
          ${writing ? '<span class="muted notebook-save-state" id="notebook-save-state" role="status" data-document-id="' + escape(entry.id) +
            '">' + escape(saveStateLabel(entry.id)) + '</span><button class="primary" id="save-notebook" ' +
            (drafts.has(entry.id) && !pendingDocuments.has(entry.id) ? '' : 'disabled') + '>Save</button>' : ''}
          ${editable() && entry.deleted ? '<button class="primary" id="restore-notebook">Restore</button>' : ''}
          <button class="icon-button" id="follow-notebook" aria-label="Follow document" data-follow-kind="documents" data-follow-id="${escape(entry.id)}">${icon('bell')}</button>
          <button class="icon-button" id="notebook-options" aria-label="Document options">${icon('more')}</button>
        </div>
      </div>
      ${section === 'Document' ? documentBody(entry, writing) : renderSection(entry, writing)}
      ${sidePanel ? panel(entry, writing) : ''}`;
  }
  function documentBody(entry, writing) {
    const glyph = (path) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const key = (letter) => (mac ? '⌘' : 'Ctrl+') + letter;
    const groups = [
      [['undo', 'Undo', key('Z'), '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'],
        ['redo', 'Redo', key('Shift+Z'), '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>']],
      [['bold', 'Bold', key('B'), '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'],
        ['italic', 'Italic', key('I'), '<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>'],
        ['underline', 'Underline', key('U'), '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'],
        ['strikeThrough', 'Strikethrough', '', '<path d="M5 12h14M16 7a4 3 0 0 0-4-2c-2.5 0-4 1.3-4 3 0 1.4 1 2.3 3 3M8 17a4 3 0 0 0 4 2c2.5 0 4-1.3 4-3"/>'],
        ['superscript', 'Superscript', '', '<path d="m4 19 7-8M4 11l7 8M17 4h3l-3 4h3"/>'],
        ['subscript', 'Subscript', '', '<path d="m4 5 7 8M4 13l7-8M17 16h3l-3 4h3"/>']],
      [['insertUnorderedList', 'Bulleted list', '', '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'],
        ['insertOrderedList', 'Numbered list', '', '<path d="M10 6h10M10 12h10M10 18h10M4 4h1v4M4 8h2M4 14.5a1 1 0 0 1 2 0c0 .8-2 1.5-2 3.5h2"/>'],
        ['insertHorizontalRule', 'Divider', '', '<path d="M3 12h18"/>'],
        ['removeFormat', 'Clear formatting', '', '<path d="M6 5h12M12 5l-3 14M4 20 20 4"/>']],
    ];
    const toolbar = groups.map((group) => '<div class="tool-group">' + group.map(([command, label, shortcut, path]) =>
      '<button type="button" class="tool" data-command="' + command + '" title="' + label + (shortcut ? ' (' + shortcut + ')' : '') +
      '" aria-label="' + label + '" aria-pressed="false">' + glyph(path) + '</button>').join('') + '</div>').join('');
    return `<div class="notebook-format" aria-label="Document formatting">
      ${writing ? `<select id="notebook-style" aria-label="Text style">
        <option value="p">Normal text</option><option value="h2">Heading</option><option value="h3">Subheading</option>
        <option value="blockquote">Quote</option><option value="pre">Code</option></select>
        ${toolbar}
        <div class="tool-group">
          <button type="button" class="tool labelled" id="notebook-table" title="Insert table">${glyph('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>')}Table</button>
          <button type="button" class="tool labelled" id="insert-notebook-protocol" title="Insert a published protocol">${glyph('<path d="M9 3h6l1 3H8z"/><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 11h6M9 15h4"/>')}Protocol</button>
        </div>` : '<span class="notebook-readonly">' + (entry.deleted ? 'Deleted document · read only' : 'Read only') + '</span>'}
      <label class="notebook-zoom"><span class="visually-hidden">Zoom</span><select id="notebook-zoom" aria-label="Zoom">
        ${[75, 90, 100, 110, 125, 150].map((value) => '<option' + (zoom === value ? ' selected' : '') + ' value="' + value + '">' + value + '%</option>').join('')}</select></label>
      </div>
      <div class="notebook-paper-scroll"><article class="notebook-paper" style="--notebook-scale:${zoom / 100}">
        <h1>${escape(entry.title)}</h1>
        <div id="notebook-body" class="notebook-body" ${writing ? 'contenteditable="true" role="textbox" aria-multiline="true" aria-label="Document body"' : ''}>
          ${cleanNotebookHtml(drafts.get(entry.id) ?? entry.body)}</div>
        ${entry.materials.length || (entry.protocolRefs ?? []).length ? '<div class="notebook-links"><h4>Linked records</h4>' : ''}
        ${materialLinks(entry)}
        ${(entry.protocolRefs ?? []).map((ref, index) => '<button class="notebook-material" data-protocol-ref="' + index +
          '">' + icon('document') + escape(ref.title + ' · Version ' + ref.version) + '</button>').join('')}
        ${entry.materials.length || (entry.protocolRefs ?? []).length ? '</div>' : ''}
      </article></div>
      <footer class="notebook-footer"><span id="notebook-word-count">${wordCount(drafts.get(entry.id) ?? entry.body)}</span>
        <span>${escape(entry.assignee ? 'Assigned to ' + entry.assignee : 'Unassigned')} · Updated ${escape(entry.updated)}</span></footer>
      <div class="notebook-tools">
        <button class="icon-button" id="toggle-notebook-comments" aria-label="Comments" title="Comments">${icon('comment')}</button>
        <button class="icon-button" id="toggle-notebook-versions" aria-label="Version history" title="Version history">${icon('history')}</button>
      </div>`;
  }
  function wordCount(html) {
    const text = new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();
    const words = text ? text.split(/\s+/).length : 0;
    return words.toLocaleString() + (words === 1 ? ' word' : ' words');
  }
  function materialLinks(entry) {
    const sources = materials();
    const linked = entry.materials.map((link) => sources.find((item) => item.kind === link.kind && item.id === link.id));
    return linked.map((item, index) => item ?
      '<button class="notebook-material" data-material-index="' + index + '">' + icon('tube') + escape(item.name) + '</button>' :
      '<span class="notebook-material muted">Archived or unavailable item</span>').join('');
  }
  function renderSection(entry, writing) {
    if (section === 'Materials') {
      return '<div class="notebook-section"><div class="inline-heading"><h2>Materials</h2>' +
        (writing ? '<button class="subtle" id="add-notebook-material">＋ Link inventory item</button>' : '') + '</div>' +
        (entry.materials.length ? '<div class="notebook-materials">' + materialLinks(entry) + '</div>' :
          '<p class="muted">No inventory items are linked.</p>') +
        (writing && entry.materials.length ? '<button class="subtle" id="unlink-notebook-material">Remove linked item</button>' : '') + '</div>';
    }
    if (section === 'Properties') {
      return `<div class="notebook-section"><div class="inline-heading"><h2>Properties</h2>
        ${writing ? '<button class="subtle" id="edit-notebook-properties">Edit properties</button>' : ''}</div>
        ${metadata([['Title', entry.title], ['Status', entry.status], ['Assignee', entry.assignee], ['Created', entry.created], ['Last updated', entry.updated]])}
        <div class="inline-heading"><h2>Files</h2>
        ${writing ? '<button class="subtle" id="attach-notebook-file">Add file</button>' : ''}</div>${fileLinks(entry.files)}</div>`;
    }
    const pairs = Object.entries(entry.metadata);
    return `<div class="notebook-section"><div class="inline-heading"><h2>Metadata</h2>
      ${writing ? '<button class="subtle" id="edit-notebook-metadata">Edit metadata</button>' : ''}</div>
      ${pairs.length ? metadata(pairs) : '<p class="muted">No metadata fields yet.</p>'}</div>`;
  }
  function panel(entry, writing) {
    const comments = sidePanel === 'comments';
    return `<aside class="notebook-side-panel" aria-label="${comments ? 'Comments' : 'Version history'}">
      <div class="inline-heading"><h2>${comments ? 'Comments' : 'Version history'}</h2><button type="button"
        class="icon-button" id="close-notebook-panel" aria-label="Close panel">×</button></div>
      ${comments ? `
        ${writing ? '<button class="subtle" id="add-notebook-comment">＋ Add comment</button>' : ''}
        ${entry.comments.length ? entry.comments.map((comment) => `<article class="notebook-comment">
          <strong>${escape(comment.author)}</strong><small>${escape(comment.date.slice(0, 10))}</small>
          ${comment.quote ? '<blockquote>' + escape(comment.quote) + '</blockquote>' : ''}
          <p>${escape(comment.text)}</p>
          ${(comment.replies ?? []).map((reply) => '<div class="comment-reply"><strong>' + escape(reply.author) +
            '</strong><p>' + escape(reply.text) + '</p></div>').join('')}
          ${comment.resolved ? '<span class="muted">Resolved</span>' : ''}
          ${writing ? '<div class="table-actions"><button class="text-button" data-reply-comment="' + escape(comment.id) +
            '">Reply</button><button class="text-button" data-resolve-comment="' + escape(comment.id) + '">' +
            (comment.resolved ? 'Reopen' : 'Resolve') + '</button></div>' : ''}</article>`).join('') : '<p class="muted">No comments yet.</p>'}` :
        (entry.versions.length ? entry.versions.map((version) => `<div class="notebook-version">
          <strong>${escape(new Date(version.date).toLocaleString())}</strong><small>${escape(version.author)}</small>
          <button class="text-button" data-notebook-version="${escape(version.id)}">View version</button></div>`).join('') :
          '<p class="muted">Saved revisions will appear here.</p>')}
    </aside>`;
  }
  function wireDocument(entry) {
    const writing = editable() && !entry.deleted;
    const setClick = (id, action) => { if ($(id)) $(id).onclick = action; };
    document.querySelectorAll('[data-open-document]').forEach((button) => {
      button.onclick = () => select(button.dataset.openDocument);
    });
    document.querySelectorAll('[data-section]').forEach((button) => {
      button.onclick = () => { section = button.dataset.section; sidePanel = ''; render(); };
    });
    const sources = materials();
    document.querySelectorAll('[data-material-index]').forEach((button) => {
      button.onclick = () => {
        const link = entry.materials[Number(button.dataset.materialIndex)];
        sources.find((item) => item.id === link.id && item.kind === link.kind)?.open();
      };
    });
    setClick('#notebook-options', () => documentOptions(entry));
    setClick('#follow-notebook', () => toggleFollow(entry.id));
    setClick('#insert-notebook-protocol', () => protocols.choose((item, revision) => insertProtocol(entry, item, revision)));
    document.querySelectorAll('[data-protocol-ref]').forEach((button) => {
      button.onclick = () => {
        const ref = entry.protocolRefs[Number(button.dataset.protocolRef)];
        libraryOpen = true;
        protocols.reset(ref.id, ref.version);
        render();
      };
    });
    setClick('#edit-notebook-properties', () => editProperties(entry));
    setClick('#edit-notebook-metadata', () => editMetadata(entry));
    setClick('#add-notebook-material', () => editMaterials(entry, false));
    setClick('#unlink-notebook-material', () => editMaterials(entry, true));
    setClick('#attach-notebook-file', () => addFile((file) => {
      const latest = data().documents.find((item) => item.id === entry.id);
      return latest ? updateEntry(latest, { files: [...latest.files, file] }, 'Attached a file to') : 'Document unavailable.';
    }));
    setClick('#restore-notebook', () => restoreDocument(entry));
    setClick('#save-notebook', () => saveDocument(entry.id));
    setClick('#toggle-notebook-comments', () => togglePanel('comments'));
    setClick('#toggle-notebook-versions', () => togglePanel('versions'));
    setClick('#close-notebook-panel', () => togglePanel(''));
    setClick('#add-notebook-comment', () => addComment(entry));
    document.querySelectorAll('[data-reply-comment]').forEach((button) => {
      button.onclick = () => addComment(entry, button.dataset.replyComment);
    });
    document.querySelectorAll('[data-resolve-comment]').forEach((button) => {
      button.onclick = async () => {
        const comments = entry.comments.map((comment) => comment.id === button.dataset.resolveComment ?
          { ...comment, resolved: !comment.resolved } : comment);
        const error = await updateEntry(entry, { comments }, 'Updated comments on');
        if (error) notify(error);
      };
    });
    document.querySelectorAll('[data-notebook-version]').forEach((button) => {
      button.onclick = () => showVersion(entry, button.dataset.notebookVersion);
    });
    if (section === 'Document') wireEditor(entry, writing);
  }
  function wireEditor(entry, writing) {
    const body = $('#notebook-body');
    const doc = body.ownerDocument;
    $('#notebook-zoom').onchange = (event) => {
      zoom = Number(event.target.value);
      body.closest('.notebook-paper').style.setProperty('--notebook-scale', String(zoom / 100));
    };
    if (!writing) return;
    let cursor;
    function rememberCursor() {
      const selection = doc.getSelection();
      if (selection.rangeCount && body.contains(selection.anchorNode) && body.contains(selection.focusNode)) {
        cursor = selection.getRangeAt(0).cloneRange();
      }
    }
    function focusEditor() {
      body.focus();
      if (cursor && body.contains(cursor.commonAncestorContainer)) {
        const selection = doc.getSelection();
        selection.removeAllRanges();
        selection.addRange(cursor);
      }
    }
    function change() {
      const next = cleanNotebookHtml(body.innerHTML.trim());
      if (!drafts.has(entry.id)) draftBases.set(entry.id, data().documents.find((item) => item.id === entry.id)?.body ?? entry.body);
      drafts.set(entry.id, next);
      saveErrors.delete(entry.id);
      displaySaveState(entry.id);
      scheduleSave(entry.id);
      rememberCursor();
      const counter = $('#notebook-word-count');
      if (counter) counter.textContent = wordCount(next);
    }
    function command(action, value) {
      focusEditor();
      doc.execCommand(action, false, value);
      change();
      reflect();
    }
    function reflect() {
      const selection = doc.getSelection();
      if (!selection.rangeCount || !body.contains(selection.anchorNode)) return;
      document.querySelectorAll('.notebook-format [data-command]').forEach((button) => {
        const name = button.dataset.command;
        if (!['bold', 'italic', 'underline', 'strikeThrough', 'superscript', 'subscript', 'insertUnorderedList', 'insertOrderedList'].includes(name)) return;
        let on = false;
        try { on = doc.queryCommandState(name); } catch { /* Unsupported command state. */ }
        button.setAttribute('aria-pressed', String(on));
      });
      let block = selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement;
      while (block && block !== body && !['P', 'H2', 'H3', 'BLOCKQUOTE', 'PRE'].includes(block.tagName)) block = block.parentElement;
      const style = $('#notebook-style');
      if (style) style.value = block && block !== body ? block.tagName.toLowerCase() : 'p';
    }
    reflectEditor = () => { if (body.isConnected) reflect(); };
    body.oninput = change;
    body.onkeyup = rememberCursor;
    body.onpointerup = rememberCursor;
    body.onpaste = (event) => {
      event.preventDefault();
      command('insertText', event.clipboardData.getData('text/plain'));
    };
    body.ondrop = (event) => event.preventDefault();
    body.onkeydown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!pendingDocuments.has(entry.id)) saveDocument(entry.id);
      }
    };
    document.querySelectorAll('[data-command]').forEach((button) => {
      button.onpointerdown = (event) => event.preventDefault();
      button.onclick = () => command(button.dataset.command);
    });
    $('#notebook-style').onchange = (event) => command('formatBlock', event.target.value);
    $('#notebook-table').onpointerdown = (event) => event.preventDefault();
    $('#notebook-table').onclick = () => {
      showForm('Insert table',
        '<label>Rows<input type="number" name="rows" min="1" max="20" value="3" required></label>' +
        '<label>Columns<input type="number" name="columns" min="1" max="10" value="3" required></label>',
        'Insert', (form) => {
          const rows = Number(form.get('rows'));
          const columns = Number(form.get('columns'));
          const heading = '<thead><tr>' + '<th>Heading</th>'.repeat(columns) + '</tr></thead>';
          const cells = '<tr>' + '<td><br></td>'.repeat(columns) + '</tr>';
          // The editor must regain focus after the modal closes.
          setTimeout(() => { if (body.isConnected) command('insertHTML', '<table>' + heading + '<tbody>' + cells.repeat(rows) + '</tbody></table><p><br></p>'); });
          return '';
        });
    };
  }
  async function insertProtocol(entry, item, revision) {
    if (pendingDocuments.has(entry.id)) return 'Wait for the current document save to finish.';
    const content = '<h2>' + escape(item.title) + '</h2><p>Protocol version ' + revision.number +
      '</p><p>' + escape(revision.content).replaceAll('\n', '<br>') + '</p>';
    const body = (drafts.get(entry.id) ?? entry.body) + content;
    if (body.length > bodyLimit) return 'This document exceeds the content limit.';
    const link = { id: item.id, title: item.title, version: revision.number };
    const refs = entry.protocolRefs ?? [];
    const protocolRefs = refs.some((ref) => ref.id === link.id && ref.version === link.version) ? refs : [...refs, link];
    const failure = await updateEntry(entry, { body, protocolRefs, versions: [versionOf(entry), ...entry.versions].slice(0, 40) },
      'Inserted protocol in');
    if (!failure) {
      clearDraft(entry.id);
      render();
    }
    return failure;
  }
  function versionOf(entry) {
    return { id: uuid(), body: entry.body, date: new Date().toISOString(), author: author() };
  }
  async function saveDocument(id, automatic = false) {
    if (pendingDocuments.has(id)) return;
    clearTimeout(timers.get(id));
    timers.delete(id);
    const entry = data().documents.find((item) => item.id === id);
    const body = drafts.get(id);
    if (!entry || entry.deleted || body === undefined || !editable()) return;
    function error(message) {
      saveErrors.set(id, message);
      displaySaveState(id);
      if (!automatic) notify(message);
    }
    if (body.length > bodyLimit) return error('Document is too long to save.');
    if (body === entry.body) {
      clearDraft(id);
      displaySaveState(id);
      return;
    }
    if (draftBases.get(id) !== entry.body) return error('A newer revision exists. Copy your edits before reopening.');
    pendingDocuments.add(id);
    saveErrors.delete(id);
    displaySaveState(id);
    const failure = await updateEntry(entry, {
      body, versions: [versionOf(entry), ...entry.versions].slice(0, 40),
    }, automatic ? 'Autosaved' : 'Saved', { quiet: true });
    pendingDocuments.delete(id);
    if (failure) {
      if (automatic && failure.includes('still saving')) scheduleSave(id);
      return error(failure);
    }
    if (drafts.get(id) === body) clearDraft(id);
    else {
      draftBases.set(id, body);
      scheduleSave(id);
    }
    displaySaveState(id);
    if (!automatic) notify('Saved ' + entry.title);
  }
  function choiceModal(title, choices) {
    const dialog = $('#dialog');
    dialog.innerHTML = '<h2>' + escape(title) + '</h2><div class="notebook-choice">' + choices.map(([label, , detail, glyph], index) =>
      '<button class="choice-card" data-notebook-choice="' + index + '"><span class="card-icon">' + icon(glyph || 'document') + '</span><span><strong>' +
      escape(label) + '</strong>' + (detail ? '<small>' + escape(detail) + '</small>' : '') + '</span></button>').join('') +
      '</div><form method="dialog" class="dialog-actions"><button class="secondary">Close</button></form>';
    dialog.querySelectorAll('[data-notebook-choice]').forEach((button) => {
      button.onclick = () => {
        dialog.close();
        choices[Number(button.dataset.notebookChoice)][1]();
      };
    });
    dialog.showModal();
  }
  function create() {
    choiceModal('Create new', [['Document', () => editProperties(), 'A page for records, protocols, and results', 'document'],
      ['Folder', () => newFolder(), 'Group related documents together', 'folder']]);
  }
  function folderOptions(selected) {
    return '<option value="">No folder</option>' + data().folders.map((folder) =>
      '<option value="' + escape(folder.id) + '"' + (selected === folder.id ? ' selected' : '') + '>' +
      escape(folder.name) + '</option>').join('');
  }
  function newFolder() {
    showForm('New folder', '<label>Name<input name="name" maxlength="120" required></label>' +
      '<label for="parent-notebook-folder">Parent folder</label><select name="parent" id="parent-notebook-folder">' +
      folderOptions(current()?.folder) + '</select>', 'Create', (form) => {
      const name = form.get('name').trim();
      const parent = form.get('parent');
      if (!name) return 'Enter a folder name.';
      if (data().folders.some((folder) => folder.parent === parent && folder.name.toLowerCase() === name.toLowerCase())) {
        return 'A folder with this name already exists here.';
      }
      let ancestor = data().folders.find((folder) => folder.id === parent);
      let depth = 0;
      while (ancestor && depth < 12) {
        depth++;
        ancestor = data().folders.find((folder) => folder.id === ancestor.parent);
      }
      if (depth >= 12) return 'Choose a parent folder closer to the root.';
      collapsed.delete(parent);
      return update({ folders: [...data().folders, { id: uuid(), name, parent }] }, 'Created notebook folder ' + name);
    });
  }
  function editProperties(entry) {
    const title = entry ? 'Edit properties' : 'New document';
    showForm(title, `<label>Title<input name="title" maxlength="160" required value="${escape(entry?.title)}"></label>
      <label for="document-folder">Folder</label><select id="document-folder" name="folder">${folderOptions(entry?.folder ?? current()?.folder)}</select>
      <label>Assignee<input name="assignee" maxlength="100" value="${escape(entry?.assignee ?? author())}"></label>
      <label for="notebook-status">Status</label><select id="notebook-status" name="status">${statuses.map((value) =>
        '<option' + (entry?.status === value ? ' selected' : '') + '>' + value + '</option>').join('')}</select>`,
    entry ? 'Save' : 'Create', async (form) => {
      const title = form.get('title').trim();
      const folder = form.get('folder');
      const status = form.get('status');
      const assignee = form.get('assignee').trim();
      if (!title) return 'Enter a document title.';
      if (entry) return updateEntry(entry, { title, folder, status, assignee }, 'Updated properties for');
      const id = uuid();
      const created = today();
      const error = await update({ documents: [...data().documents, {
        id, title, folder, status, assignee, created, updated: created,
        body: '', materials: [], metadata: {}, comments: [], versions: [], files: [],
      }] }, 'Created notebook document ' + title);
      if (!error) {
        collapsed.delete(folder);
        trash = false;
        select(id);
      }
      return error;
    });
  }
  function documentOptions(entry) {
    const choices = [
      ['Export document', () => exportDocument(entry), 'Download it as an HTML file', 'download'],
      ['Version history', () => togglePanel('versions'), 'See and compare saved versions', 'history'],
    ];
    if (editable() && !entry.deleted) choices.push(
      ['Edit properties', () => editProperties(entry), 'Title, folder, status, and assignee', 'document'],
      ['Move to Deleted', () => deleteDocument(entry), 'You can restore it from Deleted later', 'archive'],
    );
    if (editable() && entry.deleted) choices.push(['Restore', () => restoreDocument(entry), 'Move it back to its folder', 'history']);
    choiceModal('Document options', choices);
  }
  function deleteDocument(entry) {
    showForm('Move to Deleted', '<p>' + escape(entry.title) +
      ' will move to Deleted. You can restore it from the notebook sidebar.</p>', 'Move to Deleted', async () => {
      const error = await updateEntry(entry, { deleted: true }, 'Deleted notebook document');
      if (!error) {
        clearDraft(entry.id);
        trash = true;
        render();
      }
      return error;
    });
  }
  async function restoreDocument(entry) {
    const error = await updateEntry(entry, { deleted: false }, 'Restored notebook document');
    if (error) notify(error);
    else {
      trash = false;
      select(entry.id);
    }
  }
  function exportDocument(entry) {
    const html = '<!doctype html><meta charset="utf-8"><title>' + escape(entry.title) +
      '</title><h1>' + escape(entry.title) + '</h1>' + cleanNotebookHtml(entry.body);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = (entry.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document') + '.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function editMetadata(entry) {
    const content = Object.entries(entry.metadata).map(([key, value]) => key + ': ' + value).join('\n');
    showForm('Edit metadata', '<label>One field per line (name: value)<textarea name="metadata" rows="7" maxlength="5000">' +
      escape(content) + '</textarea></label>', 'Save', (form) => {
      const lines = form.get('metadata').split('\n').map((line) => line.trim()).filter(Boolean);
      const pairs = lines.map((line) => {
        const separator = line.indexOf(':');
        return separator > 0 ? [line.slice(0, separator).trim(), line.slice(separator + 1).trim()] : [];
      });
      if (pairs.some(([key]) => !key)) return 'Each field needs a name followed by a colon.';
      if (new Set(pairs.map(([key]) => key)).size !== pairs.length) return 'Field names must be unique.';
      return updateEntry(entry, { metadata: Object.fromEntries(pairs) }, 'Updated metadata for');
    });
  }
  function editMaterials(entry, remove) {
    const linked = (item) => entry.materials.some((link) => link.id === item.id && link.kind === item.kind);
    const source = materials();
    const candidates = remove ? entry.materials.map((link) => source.find((item) =>
      item.id === link.id && item.kind === link.kind) ?? { ...link, name: 'Archived or unavailable item' }) :
      source.filter((item) => !linked(item));
    showForm(remove ? 'Remove linked item' : 'Link inventory item',
      '<label for="notebook-material-select">Inventory item</label><select id="notebook-material-select" name="items" multiple size="8">' +
      candidates.map((item, index) => '<option value="' + index + '">' + escape(item.name + ' · ' + (item.location ?? item.kind)) +
        '</option>').join('') + '</select>', remove ? 'Remove' : 'Link', (form) => {
      const picked = form.getAll('items').map(Number).map((index) => candidates[index]).filter(Boolean);
      if (!picked.length) return 'Select at least one inventory item.';
      const updated = remove ? entry.materials.filter((link) => !picked.some((item) => item.id === link.id && item.kind === link.kind)) :
        [...entry.materials, ...picked.map(({ id, kind }) => ({ id, kind }))];
      return updateEntry(entry, { materials: updated }, remove ? 'Unlinked inventory from' : 'Linked inventory to');
    });
  }
  function togglePanel(name) {
    sidePanel = sidePanel === name ? '' : name;
    render();
  }
  function addComment(entry, parent = '') {
    const selection = document.getSelection();
    const body = $('#notebook-body');
    const quote = !parent && body?.contains(selection?.anchorNode) && body.contains(selection?.focusNode) ?
      selection.toString().trim().slice(0, 800) : '';
    showForm(parent ? 'Reply' : 'Add comment',
      (quote ? '<blockquote>' + escape(quote) + '</blockquote>' : '') +
      '<label>Comment<textarea name="comment" maxlength="1600" rows="5" required></textarea></label>',
      parent ? 'Reply' : 'Add comment', (form) => {
        const text = form.get('comment').trim();
        if (!text) return 'Enter a comment.';
        const comment = { id: uuid(), author: author(), date: new Date().toISOString(), text };
        const comments = parent ? entry.comments.map((item) => item.id === parent ?
          { ...item, replies: [...(item.replies ?? []), comment] } : item) :
          [...entry.comments, { ...comment, quote, resolved: false, replies: [] }];
        return updateEntry(entry, { comments }, 'Commented on');
      });
  }
  function showVersion(entry, id) {
    const version = entry.versions.find((item) => item.id === id);
    const dialog = $('#dialog');
    if (!version) return;
    dialog.innerHTML = `<h2>Version history</h2><p class="muted">${escape(version.author)} ·
      ${escape(new Date(version.date).toLocaleString())}</p><article class="notebook-body">${cleanNotebookHtml(version.body)}</article>
      <form method="dialog" class="dialog-actions"><button class="secondary">Close</button>
      <button type="button" class="secondary" id="compare-document">Compare with current</button>
      ${editable() && !entry.deleted ? '<button type="button" id="revert-document" class="primary">Restore this version</button>' : ''}</form>`;
    $('#compare-document').onclick = () => {
      dialog.classList.add('document-comparison');
      dialog.addEventListener('close', () => dialog.classList.remove('document-comparison'), { once: true });
      dialog.innerHTML = '<h2>Compare versions</h2><div class="comparison-grid"><section><h3>Saved version</h3><article class="notebook-body">' +
        cleanNotebookHtml(version.body) + '</article></section><section><h3>Current saved document</h3><article class="notebook-body">' +
        cleanNotebookHtml(entry.body) + '</article></section></div><form method="dialog" class="dialog-actions">' +
        '<button class="secondary">Close</button></form>';
    };
    if ($('#revert-document')) $('#revert-document').onclick = () => {
      dialog.close();
      showForm('Restore this version', '<p>Replace the current document text with this saved version?</p>', 'Restore', async () => {
        const error = await updateEntry(entry, { body: version.body, versions: [versionOf(entry), ...entry.versions].slice(0, 40) },
          'Restored a saved version of');
        if (!error) {
          clearDraft(entry.id);
          section = 'Document';
          render();
        }
        return error;
      });
    };
    dialog.showModal();
  }
  return {
    render: display,
    data,
    reset,
    create,
    title: () => libraryOpen ? 'Protocols' : current()?.title,
    clear() { reset(); render(); },
    search(query, open) {
      if (!query) return [];
      return data().documents.filter((entry) => !entry.deleted && entry.title.toLowerCase().includes(query)).map((entry) => ({
        name: entry.title, location: 'Notebooks', open: () => open(entry.id),
      }));
    },
  };
}
