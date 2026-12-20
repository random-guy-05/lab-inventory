// The 96well API, running as a Supabase edge function. Browsers sign in with Supabase Auth and send
// their access token; this function checks lab membership and roles, validates every change, and writes with
// the service role. The tables have row level security on with no policies, so there's no other way in.
import { createClient } from 'npm:@supabase/supabase-js@2.119.1';
import { defaultAlertPreferences, validAlertPreferences } from '../../../src/workspace/alert-preferences.js';
import { emptyWorkspace } from '../../../src/workspace/workspace-data.js';
import { maxWorkspaceBytes, nextWorkspace, RuleError, uniqueMemberName, validLabName } from '../../../src/workspace/workspace-rules.js';

const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};
const inviteDays = 7;
const maxLabsPerUser = 20;
const fail = (status, message) => { throw new RuleError(status, message); };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
function must({ data, error }) {
  if (error) throw error;
  return data;
}
const uuid = (value) => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
const inviteCode = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(value);

async function membership(user, lab) {
  if (!uuid(lab)) fail(400, 'Choose a lab.');
  const row = must(await admin.from('memberships').select('name, role').eq('lab_id', lab).eq('user_id', user.id).maybeSingle());
  if (!row) fail(403, 'You are no longer a member of this lab.');
  return row;
}
async function requireOwner(user, lab) {
  const member = await membership(user, lab);
  if (member.role !== 'owner') fail(403, 'Only the lab owner can do that.');
  return member;
}
async function memberNames(lab) {
  return must(await admin.from('memberships').select('name').eq('lab_id', lab)).map((row) => row.name);
}
async function addMember(user, lab, role) {
  const name = uniqueMemberName(user.user_metadata?.name, user.email ?? '', await memberNames(lab));
  must(await admin.from('memberships').insert({ lab_id: lab, user_id: user.id, name, email: user.email ?? '', role }));
}
async function labsFor(user) {
  const rows = must(await admin.from('memberships').select('role, name, labs(id, name)').eq('user_id', user.id).order('created_at'));
  return rows.map((row) => ({ id: row.labs.id, name: row.labs.name, role: row.role, member: row.name }));
}
async function writeLab(lab, revision, state) {
  const rows = must(await admin.from('labs').update({ inventory: state, revision: revision + 1 })
    .eq('id', lab).eq('revision', revision).select('revision'));
  if (!rows.length) fail(409, 'Inventory changed in another session. Refresh before trying again.');
  return { revision: revision + 1, state };
}
async function readLab(lab) {
  return must(await admin.from('labs').select('name, revision, inventory').eq('id', lab).single());
}
async function save(user, { lab, revision, state, event }, restore = false) {
  const member = await membership(user, lab);
  const current = await readLab(lab);
  if (revision !== current.revision) fail(409, 'Inventory changed in another session. Refresh before trying again.');
  const members = must(await admin.from('memberships').select('name, role').eq('lab_id', lab));
  const next = nextWorkspace({ previous: current.inventory, proposed: state, event, member, members, restore });
  return writeLab(lab, current.revision, next);
}

const actions = {
  async labs(user) {
    return { labs: await labsFor(user) };
  },
  async 'create-lab'(user, { name }) {
    if (!validLabName(name)) fail(400, 'Use a lab name of 1–60 characters without angle brackets.');
    const owned = must(await admin.from('memberships').select('lab_id').eq('user_id', user.id).eq('role', 'owner'));
    if (owned.length >= maxLabsPerUser) fail(400, 'You already own ' + maxLabsPerUser + ' labs.');
    const lab = must(await admin.from('labs').insert({ name, inventory: emptyWorkspace(), created_by: user.id }).select('id').single());
    await addMember(user, lab.id, 'owner');
    return { lab: (await labsFor(user)).find((entry) => entry.id === lab.id) };
  },
  async load(user, { lab }) {
    const member = await membership(user, lab);
    const row = await readLab(lab);
    return { name: row.name, revision: row.revision, state: row.inventory, member: { name: member.name, role: member.role, email: user.email } };
  },
  save: (user, body) => save(user, body),
  restore: (user, { lab, revision, state }) => save(user, { lab, revision, state, event: { message: 'Restored inventory from a backup' } }, true),
  async rename(user, { lab, name }) {
    await requireOwner(user, lab);
    if (!validLabName(name)) fail(400, 'Use a lab name of 1–60 characters without angle brackets.');
    must(await admin.from('labs').update({ name }).eq('id', lab));
    return { name };
  },
  async members(user, { lab }) {
    await requireOwner(user, lab);
    const members = must(await admin.from('memberships').select('name, email, role').eq('lab_id', lab).order('created_at'));
    const invites = must(await admin.from('invites').select('code, role, expires_at').eq('lab_id', lab)
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }));
    return { members, invites: invites.map(({ code, role, expires_at }) => ({ code, role, expires: expires_at })) };
  },
  async 'set-role'(user, { lab, name, role }) {
    await requireOwner(user, lab);
    if (!['editor', 'viewer'].includes(role)) fail(400, 'Choose editor or viewer.');
    const rows = must(await admin.from('memberships').update({ role }).eq('lab_id', lab).eq('name', name).neq('role', 'owner').select('name'));
    if (!rows.length) fail(404, 'That member could not be changed.');
    return {};
  },
  async 'remove-member'(user, { lab, name }) {
    await requireOwner(user, lab);
    const rows = must(await admin.from('memberships').delete().eq('lab_id', lab).eq('name', name).neq('role', 'owner').select('name'));
    if (!rows.length) fail(404, 'That member could not be removed.');
    return {};
  },
  async leave(user, { lab }) {
    const member = await membership(user, lab);
    if (member.role === 'owner') fail(400, 'The owner can’t leave their own lab.');
    must(await admin.from('memberships').delete().eq('lab_id', lab).eq('user_id', user.id));
    return {};
  },
  async invite(user, { lab, role }) {
    await requireOwner(user, lab);
    if (!['editor', 'viewer'].includes(role)) fail(400, 'Choose editor or viewer.');
    const code = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_');
    const expires = new Date(Date.now() + inviteDays * 86_400_000).toISOString();
    must(await admin.from('invites').insert({ code, lab_id: lab, role, created_by: user.id, expires_at: expires }));
    return { code, role, expires };
  },
  async 'revoke-invite'(user, { lab, code }) {
    await requireOwner(user, lab);
    if (!inviteCode(code)) fail(400, 'Unknown invite.');
    must(await admin.from('invites').delete().eq('lab_id', lab).eq('code', code));
    return {};
  },
  async join(user, { code }) {
    if (!inviteCode(code)) fail(404, 'This invite link isn’t valid.');
    const invite = must(await admin.from('invites').select('lab_id, role, expires_at').eq('code', code).maybeSingle());
    if (!invite || Date.parse(invite.expires_at) <= Date.now()) fail(404, 'This invite link has expired. Ask the lab owner for a new one.');
    const existing = must(await admin.from('memberships').select('role').eq('lab_id', invite.lab_id).eq('user_id', user.id).maybeSingle());
    if (!existing) await addMember(user, invite.lab_id, invite.role);
    return { lab: (await labsFor(user)).find((entry) => entry.id === invite.lab_id), joined: !existing };
  },
  async signers(user, { lab }) {
    const member = await membership(user, lab);
    if (member.role === 'viewer') fail(403, 'Report sign-offs require edit access.');
    const rows = must(await admin.from('memberships').select('name').eq('lab_id', lab).neq('role', 'viewer').order('name'));
    return { members: rows };
  },
  async alerts(user, { lab, value }) {
    await membership(user, lab);
    if (value !== undefined) {
      if (!validAlertPreferences(value)) fail(400, 'Invalid notification preferences.');
      const payload = Object.fromEntries(Object.keys(defaultAlertPreferences).map((key) => [key, value[key]]));
      must(await admin.from('alert_preferences').upsert({ lab_id: lab, user_id: user.id, payload }));
      return payload;
    }
    const row = must(await admin.from('alert_preferences').select('payload').eq('lab_id', lab).eq('user_id', user.id).maybeSingle());
    return row?.payload ?? defaultAlertPreferences;
  },
};
// Anyone holding an invite link can see which lab it's for before signing in.
const publicActions = {
  async 'invite-info'({ code }) {
    if (!inviteCode(code)) fail(404, 'This invite link isn’t valid.');
    const invite = must(await admin.from('invites').select('role, expires_at, labs(name)').eq('code', code).maybeSingle());
    if (!invite || Date.parse(invite.expires_at) <= Date.now()) fail(404, 'This invite link has expired. Ask the lab owner for a new one.');
    return { lab: invite.labs.name, role: invite.role };
  },
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    if (request.method !== 'POST') fail(405, 'Use POST.');
    if (Number(request.headers.get('content-length')) > maxWorkspaceBytes) fail(413, 'The workspace exceeds the size limit.');
    const raw = await request.text();
    if (raw.length > maxWorkspaceBytes) fail(413, 'The workspace exceeds the size limit.');
    let body;
    try { body = JSON.parse(raw); } catch { fail(400, 'Invalid JSON request.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Expected an object.');
    if (Object.hasOwn(publicActions, body.action)) return reply(200, await publicActions[body.action](body));
    if (!Object.hasOwn(actions, body.action)) fail(404, 'This workspace action does not exist.');
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const { data, error } = token ? await admin.auth.getUser(token) : { data: {} };
    if (error || !data?.user) fail(401, 'Your session has ended. Sign in again.');
    if (!data.user.email_confirmed_at) fail(403, 'Confirm your email address first. Check your inbox for the link.');
    return reply(200, await actions[body.action](data.user, body));
  } catch (error) {
    if (error instanceof RuleError) return reply(error.status, { error: error.message });
    console.error(error);
    return reply(500, { error: 'The workspace server could not finish this request.' });
  }
});
