import { brandMark } from './illustrations.js';
import { supabaseKey, supabaseUrl } from './config.js';

// Accounts and lab data live in Supabase. Sign-in uses Supabase Auth; every lab read and write goes
// through the `workspace` edge function, which checks the member's role and validates the change.
const recoveryLink = /type=recovery/.test(location.hash);
const linkError = new URLSearchParams(location.hash.slice(1)).get('error_description');
const client = window.supabase?.createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
let recovering = recoveryLink;
client?.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') recovering = true; });

const appUrl = () => new URL('./', location.href);
const labKey = 'lab-inventory-lab';
const inviteKey = 'lab-inventory-invite';
const remember = (key, value) => { try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch { /* Private mode. */ } };
const recall = (key) => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };

async function call(action, body = {}) {
  const session = client && (await client.auth.getSession()).data.session;
  let response;
  try {
    response = await fetch(supabaseUrl + '/functions/v1/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: supabaseKey, ...(session ? { Authorization: 'Bearer ' + session.access_token } : {}) },
      body: JSON.stringify({ action, ...body }),
    });
  } catch {
    throw Object.assign(new Error('Can’t reach the workspace. Check your internet connection and try again.'), { status: 0 });
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'The workspace request failed.'), { status: response.status });
  return result;
}

export function createWorkspaceClient({ dialog, view, setState, onReady, notify, escape }) {
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  let member;
  let user;
  let labs = [];
  let labId = '';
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

  // Invite links look like https://…/?invite=CODE. The code is kept until the person signs in and joins.
  function readInvite() {
    const params = new URLSearchParams(location.search);
    const code = params.get('invite');
    if (code) {
      try { sessionStorage.setItem(inviteKey, code); } catch { /* The code still works for this page view. */ }
      params.delete('invite');
      history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
    }
    try { return code || sessionStorage.getItem(inviteKey) || ''; } catch { return code || ''; }
  }
  function forgetInvite() {
    try { sessionStorage.removeItem(inviteKey); } catch { /* Nothing stored. */ }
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
      <ul class="auth-points"><li>Invite your team with a link, as editors or viewers</li><li>Full activity history on every change</li><li>Works in any browser, with nothing to install</li></ul>
    </aside>`;
  }
  const field = (id, label, input, help = '') => `<div class="auth-field"><label for="${id}">${label}</label>${input}${help ? '<small>' + help + '</small>' : ''}</div>`;
  const passwordField = (label, autocomplete, extra = '') => `<div class="auth-field">
      <div class="auth-label-row"><label for="auth-password">${label}</label>${extra}</div>
      <div class="auth-password"><input id="auth-password" name="password" type="password" required minlength="8" maxlength="128" autocomplete="${autocomplete}">
      <button type="button" id="show-auth-password" aria-label="Show password" aria-pressed="false">Show</button></div>
      ${autocomplete === 'new-password' ? '<small>At least 8 characters.</small>' : ''}</div>`;
  const emailField = (value = '') => field('auth-email', 'Email', `<input id="auth-email" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false" autocapitalize="none" value="${escape(value)}">`);

  // One screen for every signed-out step: sign in, create an account, forgot password, set a new password, and create a lab.
  async function showAuth(mode, { email = '', message = '', invite = readInvite() } = {}) {
    document.body.dataset.layout = 'auth';
    const shownEmail = email;
    let inviteInfo = null;
    if (invite && ['sign-in', 'sign-up'].includes(mode)) {
      try { inviteInfo = await call('invite-info', { code: invite }); }
      catch (failure) { forgetInvite(); message ||= failure.message; }
    }
    const copy = {
      'sign-in': ['Sign in', 'Welcome back', inviteInfo ? 'Sign in to join ' + escape(inviteInfo.lab) + '.' : 'Sign in to your lab’s workspace.'],
      'sign-up': ['Create account', inviteInfo ? 'Join ' + escape(inviteInfo.lab) : 'Create your account',
        inviteInfo ? 'You’ve been invited as ' + (inviteInfo.role === 'editor' ? 'an editor' : 'a viewer') + '. Create an account to join.' : 'Set up your lab in under a minute. You’ll be its owner.'],
      forgot: ['Reset password', 'Reset your password', 'Enter your account email and we’ll send you a link to choose a new password.'],
      reset: ['Choose a new password', 'Choose a new password', 'Enter a new password for ' + escape(user?.email ?? 'your account') + '.'],
      'create-lab': ['Create your lab', 'Create your lab', 'You’re signed in as ' + escape(user?.email ?? '') + '. Name your lab to get started.'],
      'check-email': ['Confirm your email', 'Check your email', 'We sent a confirmation link to <strong>' + escape(email) + '</strong>. Open it on any device to finish creating your account.'],
    }[mode];
    document.title = copy[0] + ' · Lab Inventory';
    const forms = {
      'sign-in': emailField(email) + passwordField('Password', 'current-password', '<button type="button" class="auth-link" id="forgot-password">Forgot password?</button>'),
      'sign-up': field('auth-name', 'Your name', '<input id="auth-name" name="name" required maxlength="60" autocomplete="name" placeholder="e.g. Maya Chen">', 'Shown on your activity and sign-offs.') +
        emailField(email) + passwordField('Password', 'new-password') +
        (inviteInfo ? '' : field('auth-lab', 'Lab name', '<input id="auth-lab" name="lab" required maxlength="60" autocomplete="organization" placeholder="e.g. Chen Lab">')),
      forgot: emailField(email),
      reset: passwordField('New password', 'new-password'),
      'create-lab': field('auth-lab', 'Lab name', '<input id="auth-lab" name="lab" required maxlength="60" autocomplete="organization" placeholder="e.g. Chen Lab">'),
      'check-email': '<p class="auth-hint">Can’t find it? Check your spam folder, or send it again.</p>',
    }[mode];
    const button = { 'sign-in': 'Sign in', 'sign-up': inviteInfo ? 'Create account and join' : 'Create account', forgot: 'Send reset link', reset: 'Update password', 'create-lab': 'Create lab', 'check-email': 'Resend confirmation email' }[mode];
    const switcher = {
      'sign-in': 'New to Lab Inventory? <button type="button" class="auth-link" data-auth-mode="sign-up">Create an account</button>',
      'sign-up': 'Already have an account? <button type="button" class="auth-link" data-auth-mode="sign-in">Sign in</button>',
      forgot: 'Remembered it? <button type="button" class="auth-link" data-auth-mode="sign-in">Back to sign in</button>',
      reset: '',
      'check-email': 'Wrong address? <button type="button" class="auth-link" data-auth-mode="sign-up">Start over</button> · Already confirmed? <button type="button" class="auth-link" data-auth-mode="sign-in">Sign in</button>',
      'create-lab': 'Joining a colleague’s lab? Open the invite link they sent you. <button type="button" class="auth-link" id="auth-sign-out">Sign out</button>',
    }[mode];
    const signedOut = ['sign-in', 'sign-up', 'forgot'].includes(mode);
    // Confirmation links carry the invite, so joining works even when the email is opened on another device.
    const confirmUrl = () => {
      const url = appUrl();
      if (invite) url.searchParams.set('invite', invite);
      return url.href;
    };
    view.innerHTML = `<section class="auth-page">${showcase()}
      <div class="auth-main">
        <div class="auth-card">
          <div class="auth-brand auth-brand-compact">${brandMark(30)}<span>Lab Inventory</span></div>
          <h1>${copy[1]}</h1>
          <p class="auth-lede">${copy[2]}</p>
          <form id="workspace-auth-form" novalidate>
            ${message ? '<p class="auth-notice" role="status">' + escape(message) + '</p>' : ''}
            ${forms}
            <p class="auth-error" role="alert" hidden></p>
            <button type="submit" class="primary">${button}</button>
          </form>
          ${switcher ? '<p class="auth-switch">' + switcher + '</p>' : ''}
          ${signedOut ? `<div class="auth-divider"><span>or</span></div>
          <a class="auth-demo" href="${escape(appUrl().pathname)}?demo=1">Explore the demo workspace<span aria-hidden="true">→</span></a>` : ''}
        </div>
        <p class="auth-footer">Your lab’s data is stored securely in the cloud and shared only with members you invite.</p>
      </div>
    </section>`;
    const form = view.querySelector('form');
    const password = form.querySelector('#auth-password');
    const toggle = form.querySelector('#show-auth-password');
    if (toggle) toggle.onclick = () => {
      const shown = password.type === 'password';
      password.type = shown ? 'text' : 'password';
      toggle.textContent = shown ? 'Hide' : 'Show';
      toggle.setAttribute('aria-label', shown ? 'Hide password' : 'Show password');
      toggle.setAttribute('aria-pressed', String(shown));
    };
    const typedEmail = () => form.querySelector('#auth-email')?.value.trim() ?? email;
    view.querySelectorAll('[data-auth-mode]').forEach((link) => { link.onclick = () => showAuth(link.dataset.authMode, { email: typedEmail(), invite }); });
    view.querySelector('#forgot-password')?.addEventListener('click', () => showAuth('forgot', { email: typedEmail() }));
    view.querySelector('#auth-sign-out')?.addEventListener('click', signOut);
    submit(form, async (data) => {
      const email = (data.email ?? (mode === 'check-email' ? shownEmail : undefined))?.trim().toLowerCase();
      if ('email' in data && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Enter a valid email address.');
      if ('password' in data && (mode !== 'sign-in' && data.password.length < 8)) throw Error('Use a password of at least 8 characters.');
      if ('password' in data && !data.password) throw Error('Enter your password.');
      if ('name' in data && !data.name.trim()) throw Error('Enter your name.');
      const lab = data.lab?.trim();
      if ('lab' in data && (!lab || /[<>]/.test(lab))) throw Error('Enter a lab name of up to 60 characters.');
      if (mode === 'sign-in') {
        const { data: result, error: failure } = await client.auth.signInWithPassword({ email, password: data.password });
        if (failure?.code === 'email_not_confirmed') return showAuth('check-email', { email, invite });
        if (failure) throw Error(failure.message === 'Invalid login credentials' ? 'Incorrect email or password.' : failure.message);
        user = result.user;
        return enter();
      }
      if (mode === 'sign-up') {
        const { data: result, error: failure } = await client.auth.signUp({
          email, password: data.password,
          options: { data: { name: data.name.trim().slice(0, 60), ...(lab ? { lab } : {}) }, emailRedirectTo: confirmUrl() },
        });
        if (failure) throw Error(/already registered/i.test(failure.message) ? 'An account with this email already exists. Sign in instead.' :
          /rate limit/i.test(failure.message) ? 'Too many emails were sent recently. Try again in a few minutes.' : failure.message);
        // Supabase answers a sign-up for an existing address with an empty identity list instead of an error.
        if (result.user && !result.user.identities?.length) throw Error('An account with this email already exists. Sign in instead.');
        if (!result.session) return showAuth('check-email', { email, invite });
        user = result.user;
        return enter(lab);
      }
      if (mode === 'check-email') {
        const { error: failure } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: confirmUrl() } });
        if (failure) throw Error(/rate limit|security purposes/i.test(failure.message) ? 'Please wait a minute before sending another email.' : failure.message);
        return showAuth('check-email', { email, invite, message: 'Sent. A new confirmation link is on its way.' });
      }
      if (mode === 'forgot') {
        const { error: failure } = await client.auth.resetPasswordForEmail(email, { redirectTo: appUrl().href });
        if (failure) throw Error(/rate limit/i.test(failure.message) ? 'Too many reset emails were sent recently. Try again in an hour.' : failure.message);
        return showAuth('sign-in', { email, message: 'If an account exists for ' + email + ', a reset link is on its way. Check your inbox.' });
      }
      if (mode === 'reset') {
        const { error: failure } = await client.auth.updateUser({ password: data.password });
        if (failure) throw Error(failure.message);
        recovering = false;
        notify('Password updated');
        return enter();
      }
      return enter(lab);
    });
    view.querySelector(mode === 'sign-up' ? '#auth-name' : mode === 'create-lab' ? '#auth-lab' : mode === 'reset' ? '#auth-password' :
      email && mode === 'sign-in' ? '#auth-password' : '#auth-email')?.focus();
  }

  // After signing in: join a pending invite, create a lab if asked, then open the last-used lab.
  async function enter(newLab) {
    const code = readInvite();
    let opened = '';
    if (code) {
      try {
        const result = await call('join', { code });
        opened = result.lab.id;
        if (result.joined) notify('You joined ' + result.lab.name);
      } catch (failure) { notify(failure.message); }
      forgetInvite();
    }
    if (newLab) opened = (await call('create-lab', { name: newLab })).lab.id;
    labs = (await call('labs')).labs;
    // A lab named at sign-up is created on the first sign-in after the email is confirmed.
    const namedLab = user?.user_metadata?.lab;
    if (namedLab && !labs.length && !code) {
      opened = (await call('create-lab', { name: namedLab })).lab.id;
      labs = (await call('labs')).labs;
    }
    if (namedLab) client.auth.updateUser({ data: { lab: null } }).catch(() => {});
    if (!labs.length) return showAuth('create-lab');
    labId = labs.find((lab) => lab.id === (opened || recall(labKey)))?.id ?? labs[0].id;
    remember(labKey, labId);
    await refresh(false);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    onReady();
  }
  async function refresh(redraw = true) {
    const result = await call('load', { lab: labId });
    revision = result.revision;
    labName = result.name;
    member = result.member;
    setState(result.state);
    if (redraw) onReady();
  }
  async function signOut() {
    await client.auth.signOut();
    remember(labKey, '');
    location.replace(appUrl().pathname);
  }
  async function init() {
    if (demo) return onReady();
    if (!client) throw Error('The sign-in library didn’t load.');
    const { data: { session } } = await client.auth.getSession();
    user = session?.user;
    if (session && (recovering || recoveryLink)) return showAuth('reset');
    if (linkError) history.replaceState(null, '', location.pathname + location.search);
    if (!session) return showAuth(readInvite() ? 'sign-up' : 'sign-in', { message: linkError ? 'That link has expired or was already used. Request a new one.' : '' });
    return enter();
  }
  function openSignIn() {
    location.assign(appUrl().pathname);
  }
  async function save(next, event) {
    if (saving) return { error: 'An inventory change is still saving. Try again.' };
    saving = true;
    try {
      const { history: _history, ...state } = next;
      const result = await call('save', { lab: labId, revision, state, event });
      revision = result.revision;
      return { state: result.state };
    } catch (failure) {
      return { error: failure.message };
    } finally { saving = false; }
  }

  function inviteUrl(code) {
    const url = appUrl();
    url.searchParams.set('invite', code);
    return url.href;
  }
  async function copy(text, input) {
    try { await navigator.clipboard.writeText(text); notify('Invite link copied'); }
    catch { input?.select(); notify('Press ⌘C or Ctrl+C to copy the selected link'); }
  }
  const roleLabel = (role) => role[0].toUpperCase() + role.slice(1);
  async function account(created) {
    try {
      const owner = member.role === 'owner';
      const team = owner ? await call('members', { lab: labId }) : { members: [], invites: [] };
      const others = labs.filter((lab) => lab.id !== labId);
      dialog.innerHTML = `<h2>${escape(labName)}</h2>
        <p class="account-who"><strong>${escape(member.name)}</strong> · ${escape(roleLabel(member.role))}<br><span class="muted">${escape(user?.email ?? '')}</span></p>
        ${owner ? `<form id="lab-name-form" class="inline-form"><label for="lab-name">Lab name</label><div class="inline-form-row">
          <input id="lab-name" name="name" required maxlength="60" value="${escape(labName)}"><button type="submit" class="secondary">Rename</button></div>
          <p role="alert" hidden></p></form>
        <h3>Members</h3><div class="member-list">${team.members.map((entry) => `<div>
          <span><strong>${escape(entry.name)}</strong><small>${escape(entry.email)}</small></span>
          ${entry.role === 'owner' ? '<span class="muted">Owner</span>' : `<span class="member-actions">
            <select data-member-role="${escape(entry.name)}" aria-label="Role for ${escape(entry.name)}">
              ${['editor', 'viewer'].map((role) => `<option value="${role}"${role === entry.role ? ' selected' : ''}>${roleLabel(role)}</option>`).join('')}</select>
            <button type="button" class="text-button" data-remove-member="${escape(entry.name)}">Remove</button></span>`}</div>`).join('')}</div>
        <form id="invite-form" class="inline-form"><label for="invite-role">Invite people</label>
          <p class="muted">Anyone with the link can join for 7 days after it’s created.</p>
          <div class="inline-form-row"><select id="invite-role" name="role"><option value="editor">As editor: can add and change records</option><option value="viewer">As viewer: read-only</option></select>
          <button type="submit" class="primary">Create link</button></div><p role="alert" hidden></p></form>
        ${team.invites.length ? `<div class="invite-list">${team.invites.map((invite) => `<div class="invite-row${invite.code === created ? ' fresh' : ''}">
          <span class="invite-meta">${roleLabel(invite.role)} link · expires ${new Date(invite.expires).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          <input readonly value="${escape(inviteUrl(invite.code))}" aria-label="${roleLabel(invite.role)} invite link">
          <button type="button" class="secondary" data-copy-invite="${escape(invite.code)}">Copy</button>
          <button type="button" class="text-button" data-revoke-invite="${escape(invite.code)}">Revoke</button></div>`).join('')}</div>` : ''}
        <h3>Backups</h3><div class="table-actions"><button type="button" class="subtle" id="download-backup">Download inventory backup</button>
          <button type="button" class="subtle" id="restore-backup">Restore inventory backup</button></div>` : ''}
        ${others.length ? `<form id="switch-lab-form" class="inline-form"><label for="switch-lab">Switch lab</label><div class="inline-form-row">
          <select id="switch-lab" name="lab">${others.map((lab) => `<option value="${escape(lab.id)}">${escape(lab.name)} · ${roleLabel(lab.role)}</option>`).join('')}</select>
          <button type="submit" class="secondary">Open</button></div><p role="alert" hidden></p></form>` : ''}
        <form id="new-lab-form" class="inline-form"><label for="new-lab">Start another lab</label><div class="inline-form-row">
          <input id="new-lab" name="name" required maxlength="60" placeholder="Lab name"><button type="submit" class="secondary">Create</button></div>
          <p role="alert" hidden></p></form>
        <div class="dialog-actions">${owner ? '' : '<button type="button" class="text-button danger-text" id="leave-lab">Leave lab</button>'}
          <button type="button" class="secondary" id="refresh-workspace">Refresh inventory</button>
          <button type="button" class="secondary" id="sign-out">Sign out</button><button type="button" class="primary" id="close-account">Done</button></div>`;
      const $ = (selector) => dialog.querySelector(selector);
      $('#close-account').onclick = () => dialog.close();
      $('#refresh-workspace').onclick = async () => {
        try { await refresh(); dialog.close(); notify('Inventory refreshed'); }
        catch (failure) { notify(failure.message); }
      };
      $('#sign-out').onclick = () => signOut().catch((failure) => notify(failure.message));
      $('#leave-lab')?.addEventListener('click', () => confirmLeave());
      if ($('#lab-name-form')) submit($('#lab-name-form'), async ({ name }) => {
        const result = await call('rename', { lab: labId, name: name.trim() });
        labName = result.name;
        labs = labs.map((lab) => lab.id === labId ? { ...lab, name: labName } : lab);
        onReady();
        notify('Lab renamed to ' + labName);
        await account();
      });
      if ($('#invite-form')) submit($('#invite-form'), async ({ role }) => {
        const invite = await call('invite', { lab: labId, role });
        await account(invite.code);
        copy(inviteUrl(invite.code), dialog.querySelector('.invite-row.fresh input'));
      });
      if ($('#switch-lab-form')) submit($('#switch-lab-form'), async ({ lab }) => {
        labId = lab;
        remember(labKey, labId);
        await refresh();
        dialog.close();
        notify('Opened ' + labName);
      });
      submit($('#new-lab-form'), async ({ name }) => {
        const trimmed = name.trim();
        if (!trimmed || /[<>]/.test(trimmed)) throw Error('Enter a lab name of up to 60 characters.');
        labId = (await call('create-lab', { name: trimmed })).lab.id;
        labs = (await call('labs')).labs;
        remember(labKey, labId);
        await refresh();
        dialog.close();
        notify('Created ' + labName);
      });
      dialog.querySelectorAll('[data-copy-invite]').forEach((button) => {
        button.onclick = () => copy(inviteUrl(button.dataset.copyInvite), button.previousElementSibling);
      });
      dialog.querySelectorAll('[data-revoke-invite]').forEach((button) => {
        button.onclick = async () => {
          try { await call('revoke-invite', { lab: labId, code: button.dataset.revokeInvite }); notify('Invite link revoked'); await account(); }
          catch (failure) { notify(failure.message); }
        };
      });
      dialog.querySelectorAll('[data-member-role]').forEach((select) => {
        select.onchange = async () => {
          try { await call('set-role', { lab: labId, name: select.dataset.memberRole, role: select.value }); notify(select.dataset.memberRole + ' is now ' + (select.value === 'editor' ? 'an editor' : 'a viewer')); }
          catch (failure) { notify(failure.message); await account(); }
        };
      });
      dialog.querySelectorAll('[data-remove-member]').forEach((button) => {
        button.onclick = async () => {
          try { await call('remove-member', { lab: labId, name: button.dataset.removeMember }); notify('Removed ' + button.dataset.removeMember); await account(); }
          catch (failure) { notify(failure.message); }
        };
      });
      $('#download-backup')?.addEventListener('click', downloadBackup);
      $('#restore-backup')?.addEventListener('click', confirmRestore);
      present();
    } catch (failure) { notify(failure.message); }
  }
  async function downloadBackup() {
    try {
      const { revision: current, state } = await call('load', { lab: labId });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify({ revision: current, state }, null, 1)], { type: 'application/json' }));
      link.download = labName.replace(/[^\w.-]+/g, '-').toLowerCase() + '-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      notify('Backup downloaded');
    } catch (failure) { notify(failure.message); }
  }
  function confirmLeave() {
    dialog.innerHTML = `<form><h2>Leave ${escape(labName)}?</h2><p>You’ll lose access until the owner invites you again.</p>
      <p role="alert" hidden></p><div class="dialog-actions"><button type="button" class="secondary" id="cancel-leave">Cancel</button>
      <button type="submit" class="danger">Leave lab</button></div></form>`;
    dialog.querySelector('#cancel-leave').onclick = () => account();
    submit(dialog.querySelector('form'), async () => {
      await call('leave', { lab: labId });
      remember(labKey, '');
      dialog.close();
      await enter();
    });
  }
  function confirmRestore() {
    dialog.innerHTML = '<form><h2>Restore inventory backup</h2><p>Restoring replaces the current inventory with the selected backup. ' +
      'Download a current backup first if you need to keep a copy.</p><label>Backup file<input name="backup" type="file" accept=".json,application/json" required></label>' +
      '<p role="alert" hidden></p><div class="dialog-actions"><button type="button" class="secondary" id="cancel-restore">Cancel</button>' +
      '<button type="submit" class="danger">Restore inventory</button></div></form>';
    dialog.querySelector('#cancel-restore').onclick = () => account();
    submit(dialog.querySelector('form'), async ({ backup }) => {
      if (!backup?.size) throw Error('Choose a backup file.');
      if (backup.size > 16 * 1024 * 1024) throw Error('Choose a backup file under 16 MB.');
      let snapshot;
      try { snapshot = JSON.parse(await backup.text()); }
      catch { throw Error('Choose a valid inventory backup JSON file.'); }
      if (!snapshot?.state || !Number.isInteger(snapshot.revision)) throw Error('Choose a backup downloaded from Lab Inventory.');
      const { history: _history, ...state } = snapshot.state;
      const result = await call('restore', { lab: labId, revision, state });
      revision = result.revision;
      setState(result.state);
      dialog.close();
      onReady();
      notify('Inventory restored');
    });
  }
  return {
    init, save, account: () => account(), openSignIn,
    shared: () => !demo, member: () => member, labName: () => labName,
    signers: async () => (await call('signers', { lab: labId })).members.map(({ name }) => name),
    alertPreferences: (value) => call('alerts', { lab: labId, ...(value === undefined ? {} : { value }) }),
  };
}
