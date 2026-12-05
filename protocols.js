const starterText = 'Record the freezer and box names.\nCheck the recorded slots against their labels.\nRecord discrepancies and assign follow-up.';
const initial = [{
  id: 'inventory-verification', title: 'Inventory verification checklist', labels: ['Inventory'], draft: starterText,
  versions: [{ number: 1, content: starterText, author: 'A. Patel', date: '2026-06-18T00:00:00.000Z' }],
}];

export function createProtocols({ $, escape, data, update, render, showForm, uuid, author, editable, openDocument, notify }) {
  const items = () => data().protocols ?? initial;
  const published = () => items().filter((item) => item.versions.length);
  const replace = (item) => update({
    protocols: items().some((entry) => entry.id === item.id) ?
      items().map((entry) => entry.id === item.id ? item : entry) : [...items(), item],
  }, 'Saved protocol ' + item.title);
  let active = '';
  let version = 0;
  function reset(id = '', publishedVersion = 0) { active = id; version = publishedVersion; }
  function select(id) { reset(id); render(); }
  function draw() {
    const item = items().find((entry) => entry.id === active);
    if (!item) return `<div class="protocol-library"><div class="inline-heading"><h1>Protocols</h1>
      ${editable() ? '<button class="primary" id="new-protocol">＋ New protocol</button>' : ''}</div>
      <input type="search" id="protocol-search" aria-label="Search protocols" placeholder="Search protocols">
      <div class="protocol-list" id="protocol-list"></div></div>`;
    const revision = item.versions.find((entry) => entry.number === version) ?? item.versions[0];
    const uses = data().documents.filter((entry) => !entry.deleted && entry.protocolRefs?.some((ref) => ref.id === item.id));
    return `<div class="protocol-library"><button class="row-button" id="protocol-back">← Protocols</button>
      <div class="inline-heading"><h1>${escape(item.title)}</h1>
      <div class="table-actions">${editable() ? '<button class="subtle" id="edit-protocol">Edit draft</button>' +
        '<button class="primary" id="publish-protocol" ' + (item.draft && item.draft !== item.versions[0]?.content ? '' : 'disabled') +
        '>Publish version</button>' : ''}</div></div>
      <p class="muted">${escape(item.labels.join(' · '))}</p>
      <div class="protocol-columns">
        <section><h2>${revision ? 'Version ' + revision.number : 'Draft'}</h2>
          ${revision ? '<p class="muted">' + escape(revision.author + ' · ' + revision.date.slice(0, 10)) + '</p>' : ''}
          <div class="protocol-text">${escape(revision?.content ?? item.draft)}</div></section>
        <aside><h2>Published versions</h2>${item.versions.map((entry) => '<button class="result" data-protocol-version="' + entry.number +
          '" aria-pressed="' + (entry.number === revision?.number) + '">Version ' + entry.number +
          '<small>' + escape(entry.date.slice(0, 10)) + '</small></button>').join('') || '<p class="muted">No versions published.</p>'}
          <h2>Used in documents</h2>${uses.map((entry) => '<button class="result" data-protocol-document="' + escape(entry.id) + '">' +
            escape(entry.title) + '</button>').join('') || '<p class="muted">No linked documents.</p>'}</aside>
      </div></div>`;
  }
  function wire() {
    if ($('#new-protocol')) $('#new-protocol').onclick = () => edit();
    if ($('#protocol-list')) {
      const search = $('#protocol-search');
      search.oninput = () => {
        const query = search.value.trim().toLowerCase();
        $('#protocol-list').innerHTML = items().filter((item) => [item.title, ...item.labels].some((field) => field.toLowerCase().includes(query)))
          .map((item) => '<button class="result" data-protocol-id="' + escape(item.id) + '">' + escape(item.title) + '<small>' +
            escape((item.versions[0] ? 'Version ' + item.versions[0].number : 'Draft') +
              (item.labels.length ? ' · ' + item.labels.join(', ') : '')) + '</small></button>').join('') || '<p class="muted">No matching protocols.</p>';
        document.querySelectorAll('[data-protocol-id]').forEach((button) => {
          button.onclick = () => select(button.dataset.protocolId);
        });
      };
      search.oninput();
      return;
    }
    const item = items().find((entry) => entry.id === active);
    $('#protocol-back').onclick = () => select('');
    if ($('#edit-protocol')) $('#edit-protocol').onclick = () => edit(item);
    if ($('#publish-protocol')) $('#publish-protocol').onclick = () => publish(item);
    document.querySelectorAll('[data-protocol-version]').forEach((button) => {
      button.onclick = () => { version = Number(button.dataset.protocolVersion); render(); };
    });
    document.querySelectorAll('[data-protocol-document]').forEach((button) => {
      button.onclick = () => openDocument(button.dataset.protocolDocument);
    });
  }
  function edit(item) {
    showForm(item ? 'Edit protocol draft' : 'New protocol',
      '<label>Title<input name="title" maxlength="160" value="' + escape(item?.title) + '" required></label>' +
      '<label>Labels (comma separated)<input name="labels" maxlength="250" value="' + escape(item?.labels.join(', ')) + '"></label>' +
      '<label>Protocol text<textarea name="draft" rows="10" maxlength="12000" required>' + escape(item?.draft) + '</textarea></label>',
    'Save draft', async (form) => {
      const title = form.get('title').trim();
      const draft = form.get('draft').trim();
      if (!title || !draft) return 'Enter a title and protocol text.';
      const labels = [...new Set(form.get('labels').split(',').map((entry) => entry.trim()).filter(Boolean))];
      const id = item?.id ?? uuid();
      const failure = await replace({ id, title, draft, labels, versions: item?.versions ?? [] });
      if (!failure) select(id);
      return failure;
    });
  }
  function publish(item) {
    const number = (item.versions[0]?.number ?? 0) + 1;
    showForm('Publish version ' + number, '<p>' + escape(item.title) +
      ' will be available to insert into notebook documents.</p>', 'Publish', async () => {
      if (!item.draft || item.draft === item.versions[0]?.content) return 'Save a changed draft before publishing.';
      const revision = { number, content: item.draft, author: author(), date: new Date().toISOString() };
      const failure = await update({ protocols: items().map((entry) => entry.id === item.id ?
        { ...entry, versions: [revision, ...entry.versions] } : entry) }, 'Published protocol ' + item.title + ' · version ' + number);
      if (!failure) select(item.id);
      return failure;
    });
  }
  function choose(insert) {
    if (!published().length) return notify('Publish a protocol before inserting it into a document.');
    const options = published().flatMap((item) => item.versions.map((revision) => ({ item, revision })));
    showForm('Insert protocol', '<label for="protocol-insert-version">Published version</label><select name="choice" id="protocol-insert-version">' +
      options.map(({ item, revision }, index) => '<option value="' + index + '">' +
        escape(item.title + ' · Version ' + revision.number) + '</option>').join('') + '</select>',
    'Insert', (form) => {
      const chosen = options[Number(form.get('choice'))];
      if (!chosen) return 'Choose a published version.';
      return insert(chosen.item, chosen.revision);
    });
  }
  return { draw, wire, select, choose, reset };
}
