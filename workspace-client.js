import { brandMark } from './illustrations.js';

export async function api(path, method = 'GET', data) {
  const response = await fetch('/api/' + path, {
    method,
    ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  if (response.status === 404 && path === 'workspace') return { shared: false };
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Workspace request failed.'), { status: response.status });
  return result;
}

export function createWorkspaceClient({ dialog, view, setState, onReady, notify, escape }) {
  let member;
  let shared = false;
  let signInAvailable = false;
  let labName = 'Demo Lab';
  let revision;
  let saving = false;

  function error(form, message) {
    const alert = form.querySelector('[role=alert]');
    alert.textContent = message;
    alert.hidden = false;
  }
  function submit(form, action) {
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type=submit]');
      button.disabled = true;
      form.querySelector('[role=alert]').hidden = true;
      try { await action(Object.fromEntries(new FormData(form))); }
      catch (failure) { error(form, failure.message); }
      finally { button.disabled = false; }
    };
  }
  function present() {
    if (!dialog.open) dialog.showModal();
  }
  function credentials(label = 'Password') {
    return '<label>Username<input name="name" autocomplete="username" required minlength="3" maxlength="40" pattern="[a-z][a-z0-9_.\\-]{2,39}"></label>' +
      '<label>' + label + '<input name="password" type="password" required minlength="12" maxlength="128" ' +
      'autocomplete="' + (label === 'Password' ? 'current-password' : 'new-password') + '"></label>';
  }
  const setupKey = 'lab-inventory-setup';
  function readSetupToken() {
    const fromLink = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
    if (fromLink) {
      try { sessionStorage.setItem(setupKey, fromLink); } catch { /* The token still works for this page view. */ }
      history.replaceState(null, '', location.pathname + location.search);
      return fromLink;
    }
    try { return sessionStorage.getItem(setupKey) || ''; } catch { return ''; }
  }
  function forgetSetupToken() {
    try { sessionStorage.removeItem(setupKey); } catch { /* Nothing stored. */ }
  }
  function showcase() {
    const wells = Array.from({ length: 48 }, (_, index) => {
      const state = [3, 9, 17, 22, 30, 41].includes(index) ? 'empty' : index === 20 ? 'selected' : [12, 35].includes(index) ? 'flag' : '';
      return '<i class="' + state + '"></i>';
    }).join('');
    return `<aside class="auth-showcase" aria-hidden="true">
      <div class="auth-brand">${brandMark(34)}<span>Lab Inventory</span></div>
      <div class="auth-pitch">
        <h2>Every sample, reagent, and instrument in one place.</h2>
        <p>Freezer maps, consumables, orders, notebooks, and equipment booking for your whole lab.</p>
      </div>
      <div class="auth-preview">
        <div class="preview-box">
          <div class="preview-head"><strong>Reference Samples · Batch A</strong><span>Rack A · Shelf 1</span></div>
          <div class="preview-grid">${wells}</div>
          <div class="preview-foot"><span><b></b>Stored</span><span><b class="flag"></b>Expiring</span><span><b class="empty"></b>Open</span></div>
        </div>
        <div class="preview-chip chip-temp"><span class="dot"></span><div><strong>−80 °C</strong><small>Research Freezer · stable</small></div></div>
        <div class="preview-chip chip-stock"><span class="dot warn"></span><div><strong>Weigh boats</strong><small>1 pack left · reorder</small></div></div>
      </div>
      <ul class="auth-points"><li>Role-based access for owners, editors, and viewers</li><li>Full activity history on every change</li><li>Runs on your own computer or server</li></ul>
    </aside>`;
  }
  function showAuth(isSetup) {
    const token = isSetup ? readSetupToken() : '';
    if (!isSetup) forgetSetupToken();
    document.body.dataset.layout = 'auth';
    const waiting = isSetup && !token;
    document.title = (isSetup ? 'Create your workspace' : 'Sign in') + ' · Lab Inventory';
    if (location.pathname !== (isSetup ? '/setup' : '/sign-in')) history.replaceState(null, '', isSetup ? '/setup' : '/sign-in');
    const form = waiting ? `<div class="auth-waiting">
        <div class="auth-steps"><span>1</span><p>Start the server with <code>node server.js</code> on the computer that hosts the workspace.</p></div>
        <div class="auth-steps"><span>2</span><p>Your browser opens the setup page automatically. If it doesn’t, click the <strong>Create the owner account</strong> link the server prints.</p></div>
        <button type="button" class="primary" id="retry-setup">Check again</button>
      </div>` : `<form id="workspace-auth-form" method="post" action="/sign-in" novalidate>
        ${isSetup ? `<div class="auth-field"><label for="auth-lab">Lab or team name</label>
          <input id="auth-lab" name="lab" required maxlength="60" autocomplete="organization" placeholder="e.g. Chen Lab, Molecular Biology Core"></div>` : ''}
        <div class="auth-field"><label for="auth-username">Username</label>
          <input id="auth-username" name="name" autocomplete="username" required minlength="3" maxlength="40" spellcheck="false" autocapitalize="none"
            placeholder="${isSetup ? 'e.g. jsmith' : ''}" ${isSetup ? 'aria-describedby="username-help"' : ''}>
          ${isSetup ? '<small id="username-help">Lowercase letters, numbers, and . _ - work.</small>' : ''}</div>
        <div class="auth-field"><label for="auth-password">${isSetup ? 'Create a password' : 'Password'}</label>
          <div class="auth-password"><input id="auth-password" name="password" type="password" required maxlength="128"
            ${isSetup ? 'minlength="12" aria-describedby="password-help"' : ''} autocomplete="${isSetup ? 'new-password' : 'current-password'}">
          <button type="button" id="show-auth-password" aria-label="Show password" aria-pressed="false">Show</button></div>
          ${isSetup ? '<small id="password-help">At least 12 characters.</small>' : ''}</div>
        <p class="auth-error" role="alert" hidden></p>
        <button type="submit" class="primary">${isSetup ? 'Create workspace' : 'Sign in'}</button>
      </form>`;
    view.innerHTML = `<section class="auth-page">${showcase()}
      <div class="auth-main">
        <div class="auth-card">
          <div class="auth-brand auth-brand-compact">${brandMark(30)}<span>Lab Inventory</span></div>
          <h1>${waiting ? 'Finish setting up your workspace' : isSetup ? 'Create your workspace' : 'Welcome back'}</h1>
          <p class="auth-lede">${waiting ? 'This workspace doesn’t have an owner yet. Setup happens once, from the computer running the server.'
            : isSetup ? 'You’ll be the owner. Invite editors and viewers once you’re in.' : 'Sign in to your lab’s workspace.'}</p>
          ${form}
          <div class="auth-divider"><span>or</span></div>
          <a class="auth-demo" href="/?demo=1">Explore the demo workspace<span aria-hidden="true">→</span></a>
        </div>
        <p class="auth-footer">${isSetup ? 'Accounts stay on this server. Nothing is sent elsewhere.' : 'Need an account? Ask your workspace owner to add you.'}</p>
      </div>
    </section>`;
    if (waiting) {
      view.querySelector('#retry-setup').onclick = () => location.reload();
      addEventListener('hashchange', () => location.reload(), { once: true });
      return;
    }
    const authForm = view.querySelector('form');
    const password = authForm.querySelector('#auth-password');
    const toggle = authForm.querySelector('#show-auth-password');
    toggle.onclick = () => {
      const shown = password.type === 'password';
      password.type = shown ? 'text' : 'password';
      toggle.textContent = shown ? 'Hide' : 'Show';
      toggle.setAttribute('aria-label', shown ? 'Hide password' : 'Show password');
      toggle.setAttribute('aria-pressed', String(shown));
    };
    submit(authForm, async (data) => {
      data.name = data.name.trim().toLowerCase();
      if (isSetup) {
        if (!/^[a-z][a-z0-9_.-]{2,39}$/.test(data.name)) throw Error('Use 3–40 lowercase letters, numbers, or . _ - and start with a letter.');
        if (data.password.length < 12) throw Error('Use a password of at least 12 characters.');
        data.code = token;
        data.lab = (data.lab || '').trim();
        if (!data.lab || data.lab.length > 60 || /[<>]/.test(data.lab)) throw Error('Enter a lab name of up to 60 characters.');
      } else if (!data.name || !data.password) throw Error('Enter your username and password.');
      let result;
      try { result = await api(isSetup ? 'setup' : 'sign-in', 'POST', data); }
      catch (failure) {
        if (isSetup && failure.status === 403) {
          forgetSetupToken();
          throw Error('This setup link has expired. Restart the server to get a new one.');
        }
        if (isSetup && failure.status === 409) { forgetSetupToken(); location.replace('/sign-in'); }
        throw failure;
      }
      forgetSetupToken();
      if (isSetup) labName = data.lab;
      await refresh(false);
      member = result.member;
      history.replaceState(null, '', '/');
      onReady();
    });
    view.querySelector(isSetup ? '#auth-lab' : '#auth-username').focus();
  }
  function openSignIn() {
    if (signInAvailable) {
      location.assign('/sign-in');
      return;
    }
    dialog.innerHTML = '<h2>Sign in to a workspace</h2>' +
      '<p>Open the address of your lab’s shared workspace. If you’re hosting it yourself, start it with <code>node server.js</code>.</p>' +
      '<form><label>Workspace address<input type="url" name="address" placeholder="https://inventory.example.edu" required></label>' +
      '<p role="alert" hidden></p><div class="dialog-actions"><button type="button" class="secondary" id="close-sign-in">Cancel</button>' +
      '<button type="submit" class="primary">Open workspace</button></div></form>';
    dialog.querySelector('#close-sign-in').onclick = () => dialog.close();
    submit(dialog.querySelector('form'), ({ address }) => {
      const target = new URL(address);
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
        throw Error('Enter an HTTP or HTTPS workspace address.');
      }
      location.assign(target.href);
    });
    present();
  }
  async function refresh(redraw = true) {
    const result = await api('inventory');
    revision = result.revision;
    setState(result.state);
    if (redraw) onReady();
  }
  async function init() {
    const mode = await api('workspace');
    signInAvailable = mode.shared;
    if (mode.shared && new URLSearchParams(location.search).get('demo') !== '1') labName = mode.name || 'My Lab';
    shared = mode.shared && new URLSearchParams(location.search).get('demo') !== '1';
    if (!shared) return onReady();
    member = mode.member;
    if (member) {
      await refresh();
      if (['/sign-in', '/setup'].includes(location.pathname)) history.replaceState(null, '', '/');
    } else showAuth(mode.setup);
  }
  async function save(next, event) {
    if (saving) return { error: 'An inventory change is still saving. Try again.' };
    saving = true;
    try {
      const { history: _history, ...state } = next;
      const result = await api('inventory', 'PUT', { revision, state, event });
      revision = result.revision;
      return { state: result.state };
    } catch (failure) {
      return { error: failure.message };
    } finally { saving = false; }
  }
  async function account() {
    try {
      const members = member.role === 'owner' ? (await api('members')).members : [];
      dialog.innerHTML = '<h2>Workspace account</h2><p>' + escape(member.name) + ' · ' + escape(member.role) + '</p>' +
        (member.role === 'owner' ? '<form id="lab-name-form" class="inline-form"><label for="lab-name">Workspace name</label><div class="inline-form-row">' +
          '<input id="lab-name" name="name" required maxlength="60" value="' + escape(labName) + '"><button type="submit" class="secondary">Rename</button></div>' +
          '<p role="alert" hidden></p></form>' : '') +
        (member.role === 'owner' ? '<div class="table-actions"><a class="subtle backup-link" href="/api/backup" download>Download inventory backup</a>' +
        '<button type="button" class="subtle" id="restore-backup">Restore inventory backup</button></div>' +
        '<h3>Members</h3><div class="member-list">' + members.map((entry) =>
          '<div><span>' + escape(entry.name) + ' · ' + escape(entry.role) + '</span>' +
          (entry.role === 'owner' ? '' : '<button type="button" class="text-button" data-remove-member="' +
            escape(entry.name) + '">Remove</button>') + '</div>').join('') +
        '</div><form id="member-form"><h3>Add member</h3>' + credentials('New password') +
        '<label for="member-role">Role</label><select name="role" id="member-role"><option value="editor">Editor</option><option value="viewer">Viewer</option></select>' +
        '<p role="alert" hidden></p><button type="submit" class="primary">Add member</button></form>' : '') +
        '<div class="dialog-actions"><button type="button" class="secondary" id="refresh-workspace">Refresh inventory</button>' +
        '<button type="button" class="secondary" id="close-account">Close</button><button type="button" class="secondary" id="sign-out">Sign out</button></div>';
      dialog.querySelector('#close-account').onclick = () => dialog.close();
      dialog.querySelector('#refresh-workspace').onclick = async () => {
        try { await refresh(); dialog.close(); notify('Inventory refreshed'); }
        catch (failure) { notify(failure.message); }
      };
      dialog.querySelector('#sign-out').onclick = async () => {
        try { await api('sign-out', 'POST', {}); location.replace('/sign-in'); }
        catch (failure) { notify(failure.message); }
      };
      const labForm = dialog.querySelector('#lab-name-form');
      if (labForm) submit(labForm, async ({ name }) => {
        const result = await api('workspace', 'PUT', { name: name.trim() });
        labName = result.name;
        onReady();
        notify('Workspace renamed to ' + labName);
        await account();
      });
      const form = dialog.querySelector('#member-form');
      if (form) {
        submit(form, async (data) => { await api('members', 'POST', data); await account(); });
        dialog.querySelector('#restore-backup').onclick = confirmRestore;
      }
      dialog.querySelectorAll('[data-remove-member]').forEach((button) => {
        button.onclick = async () => {
          try { await api('members', 'DELETE', { name: button.dataset.removeMember }); await account(); }
          catch (failure) { notify(failure.message); }
        };
      });
      present();
    } catch (failure) { notify(failure.message); }
  }
  function confirmRestore() {
    dialog.innerHTML = '<form><h2>Restore inventory backup</h2><p>Restoring replaces the current inventory with the selected backup. ' +
      'Download a current backup first if you need to keep a copy.</p><label>Backup file<input name="backup" type="file" accept=".json,application/json" required></label>' +
      '<p role="alert" hidden></p><div class="dialog-actions"><button type="button" class="secondary" id="cancel-restore">Cancel</button>' +
      '<button type="submit" class="danger">Restore inventory</button></div></form>';
    dialog.querySelector('#cancel-restore').onclick = account;
    submit(dialog.querySelector('form'), async ({ backup }) => {
      if (backup.size > 16 * 1024 * 1024) throw Error('Choose a backup file under 16 MB.');
      let snapshot;
      try { snapshot = JSON.parse(await backup.text()); }
      catch { throw Error('Choose a valid inventory backup JSON file.'); }
      if (!snapshot?.state || !Number.isInteger(snapshot.revision)) throw Error('Choose a backup downloaded from the workspace.');
      const { history: _history, ...state } = snapshot.state;
      const result = await api('backup', 'POST', { revision, state });
      revision = result.revision;
      setState(result.state);
      dialog.close();
      onReady();
      notify('Inventory restored');
    });
  }
  return { init, save, account, openSignIn, shared: () => shared, member: () => member, labName: () => labName };
}
