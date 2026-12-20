// Rules for shared workspaces. The Supabase edge function enforces them, and the unit tests run them directly.
import { reportChangeError } from '../reports/report-validation.js';
import { orderChangeError } from '../inventory/order-validation.js';
import { equipmentChangeError } from '../equipment/equipment-validation.js';
import { validateInventory } from './workspace-validation.js';

export const maxWorkspaceBytes = 16 * 1024 * 1024;
export const validLabName = (value) => typeof value === 'string' && value.trim() === value &&
  value.length >= 1 && value.length <= 60 && !/[<>]/.test(value);
export const validMemberName = validLabName;
export function defaultLabName(name) {
  if (typeof name !== 'string') return '';
  const cleaned = name.replace(/[<>]/g, '').replace(/,.*$/, '').trim();
  if (!cleaned) return '';
  const words = cleaned.split(/\s+/).filter((word) => !/^(jr\.?|sr\.?|ii|iii|iv|phd|ph\.d\.?|md|m\.d\.?)$/i.test(word));
  const last = (words.at(-1) || cleaned.split(/\s+/).at(-1) || '').slice(0, 56).trim();
  return last ? last + ' Lab' : '';
}
export const roles = ['owner', 'editor', 'viewer'];

export class RuleError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => { throw new RuleError(status, message); };

// Returns the next stored state for a proposed change, with the activity entry added on the server's side.
// `member` is { name, role }; `members` lists everyone in the lab; `restore` skips per-role rules for owner backups.
export function nextWorkspace({ previous, proposed, event, member, members, restore = false, now = new Date() }) {
  if (member.role === 'viewer') fail(403, 'This account has read access.');
  if (restore && member.role !== 'owner') fail(403, 'Only the owner can restore backups.');
  if (!validateInventory(proposed)) fail(400, 'The proposed workspace has an invalid record or location.');
  if (!restore) {
    if (member.role !== 'owner' && JSON.stringify(proposed.itemTypes ?? []) !== JSON.stringify(previous.itemTypes ?? [])) {
      fail(403, 'Only the owner can edit item types.');
    }
    const ruleError = equipmentChangeError(previous.equipment, proposed.equipment, member);
    if (ruleError) fail(403, ruleError);
    const orderError = orderChangeError(previous, proposed, member);
    if (orderError) fail(403, orderError);
    const reportError = reportChangeError(previous.reports ?? [], proposed.reports ?? [], member.name, (name) =>
      members.some((entry) => entry.name === name && entry.role !== 'viewer'));
    if (reportError) fail(403, reportError);
  }
  if (typeof event?.message !== 'string' || !event.message.trim() || event.message.length > 2000) {
    fail(400, 'Expected an activity description.');
  }
  const history = [{
    message: event.message, actor: member.name, date: now.toISOString(),
    ...(typeof event.box === 'string' ? { box: event.box } : {}),
    ...(typeof event.destination === 'string' ? { destination: event.destination } : {}),
    ...(typeof event.document === 'string' ? { document: event.document } : {}),
    ...(event.lineage === true ? { lineage: true } : {}),
    ...(Array.isArray(event.ids) && event.ids.every((id) => typeof id === 'string') ? { ids: event.ids.slice(0, 5000) } : {}),
  }, ...(previous.history ?? [])];
  const state = { ...proposed, history };
  if (new TextEncoder().encode(JSON.stringify(state)).length > maxWorkspaceBytes) fail(413, 'The workspace exceeds the size limit.');
  return state;
}

// Picks a display name nobody else in the lab uses, so activity and sign-offs stay unambiguous.
export function uniqueMemberName(base, email, taken) {
  const used = new Set(taken);
  const clean = (validMemberName(base?.trim()) ? base.trim() : '') || email.split('@')[0].slice(0, 60) || 'Member';
  if (!used.has(clean)) return clean;
  const withEmail = (clean + ' (' + email.split('@')[0] + ')').slice(0, 60);
  if (!used.has(withEmail)) return withEmail;
  for (let number = 2; ; number++) {
    const candidate = clean.slice(0, 55) + ' ' + number;
    if (!used.has(candidate)) return candidate;
  }
}
