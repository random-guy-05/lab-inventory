import { alertCategories, defaultAlertPreferences, isFollowedActivity, validAlertPreferences } from './alert-preferences.js';

const dayMs = 86_400_000;

export function createAlerts({ state, stock, expiring, locate, select, openDocument, icon, escape, showForm, load, save, notify }) {
  const button = document.querySelector('#alerts-button');
  const panel = document.querySelector('#alerts-panel');
  const dot = button.querySelector('b');
  let mode = 'All';
  let items = [];
  let preferences = defaultAlertPreferences;
  let busy = false;
  let generation = 0;
  async function initialize() {
    const stamp = ++generation;
    try {
      const updated = await load();
      if (stamp === generation && validAlertPreferences(updated)) {
        preferences = updated;
        repaint();
      }
    } catch { /* The feed remains available with its last known preferences. */ }
  }
  async function update(next) {
    if (busy) return 'Wait for the current notification preference to save.';
    if (!validAlertPreferences(next)) return 'Notification preferences are invalid or exceed the follow limit.';
    busy = true;
    ++generation;
    try {
      await save(next);
      preferences = next;
      repaint();
      return '';
    } catch (error) {
      return error.message;
    } finally { busy = false; }
  }
  function following(kind, id) { return preferences[kind].includes(id); }
  async function toggleFollow(kind, id) {
    const remove = following(kind, id);
    const entries = remove ? preferences[kind].filter((item) => item !== id) : [...preferences[kind], id];
    const failure = await update({ ...preferences, [kind]: entries });
    if (failure) notify(failure);
    else {
      document.querySelector('#follow-inventory, #follow-notebook')?.focus();
      notify(remove ? 'Unfollowed' : 'Following updates');
    }
  }
  function settings() {
    close();
    showForm('Notification preferences', alertCategories.map((category) =>
      '<label class="checkbox"><input type="checkbox" name="enabled" value="' + category + '"' +
      (preferences.muted.includes(category) ? '' : ' checked') + '> ' + category + '</label>').join('') +
      '<label class="checkbox"><input type="checkbox" name="followedOnly"' + (preferences.followedOnly ? ' checked' : '') +
      '> Limit activity to followed records</label>', 'Save', (form) => update({
        ...preferences, muted: alertCategories.filter((category) => !form.getAll('enabled').includes(category)),
        followedOnly: form.has('followedOnly'),
      }));
  }

  function read() {
    const today = new Date().toISOString().slice(0, 10);
    const date = Date.parse(today + 'T00:00:00Z');
    const expiry = [
      ...state().samples.filter((sample) => sample.expiration).map((sample) => ({
        name: sample.name, date: sample.expiration, location: locate(sample), open: () => select(sample.box, sample.position),
      })),
      ...expiring(),
    ].filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && Date.parse(entry.date) <= date + 30 * dayMs)
      .sort((a, b) => a.date.localeCompare(b.date)).map(({ location, ...entry }) => ({
        ...entry, message: (entry.date < today ? 'Expired · ' : 'Expires soon · ') + location, type: 'Expiration',
      }));
    const inventory = stock().map((entry) => ({ ...entry, type: 'Stock' }));
    const activity = state().history.filter((entry) => !preferences.followedOnly || isFollowedActivity(entry, preferences))
      .slice(0, 15).map((entry) => {
        const sample = state().samples.find((item) => entry.ids?.includes(item.id));
        const box = entry.destination || entry.box;
        const activeBox = state().nodes.some((node) => node.id === box && node.type === 'Box');
        const document = state().notebook?.documents.find((item) => item.id === entry.document && !item.deleted);
        return {
          type: 'Activity', name: entry.message, message: entry.actor || '', date: entry.date.slice(0, 10),
          open: document ? () => openDocument(document.id) : sample ? () => select(sample.box, sample.position) :
            activeBox ? () => select(box) : undefined,
        };
      });
    items = [...expiry, ...inventory, ...activity].filter((entry) => !preferences.muted.includes(entry.type));
  }
  function repaint() {
    document.querySelectorAll('[data-follow-kind][data-follow-id]').forEach((control) => {
      control.setAttribute('aria-pressed', String(following(control.dataset.followKind, control.dataset.followId)));
    });
    read();
    const pending = items.filter((entry) => entry.type !== 'Activity').length;
    dot.hidden = !pending;
    button.dataset.tip = pending ? 'Notifications\n' + pending + (pending === 1 ? ' alert needs' : ' alerts need') + ' attention: low stock or expiring items.' : 'Notifications\nNo alerts. Recent activity is listed here.';
    if (panel.hidden) return;
    const filtered = items.filter((entry) => mode === 'All' || mode === entry.type);
    panel.innerHTML = `<div class="alert-heading"><strong>Notifications <span>${filtered.length}</span></strong>
      <div class="table-actions"><select aria-label="Filter notifications">${['All', ...alertCategories].map((type) =>
        '<option' + (type === mode ? ' selected' : '') + '>' + type + '</option>').join('')}</select>
      <button class="icon-button" id="notification-settings" aria-label="Notification preferences" title="Notification preferences">${icon('settings')}</button></div></div>
      <div class="alerts-list">${filtered.map((entry, index) => `<div class="alert-entry">
        <span class="alert-symbol">${icon(entry.type === 'Activity' ? 'history' : 'inventory')}</span>
        <div>${entry.open ? '<button class="row-button" data-alert="' + index + '">' + escape(entry.name) + '</button>' : '<b>' + escape(entry.name) + '</b>'}
          ${entry.message ? '<p>' + escape(entry.message) + '</p>' : ''}<small>${escape(entry.date)}</small></div></div>`).join('')
        || '<p class="muted">No notifications.</p>'}</div>`;
    panel.querySelector('#notification-settings').onclick = settings;
    panel.querySelector('select').onchange = (event) => { mode = event.target.value; repaint(); panel.querySelector('select').focus(); };
    panel.querySelectorAll('[data-alert]').forEach((result) => {
      result.onclick = () => { close(); filtered[Number(result.dataset.alert)].open(); };
    });
  }
  function close() {
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }
  button.onclick = () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    repaint();
  };
  document.addEventListener('click', (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) { close(); button.focus(); }
  });
  return { render: repaint, initialize, toggleFollow };
}
