import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equipmentSeed } from '../src/equipment/equipment-data.js';
import { equipmentChangeError, validEquipment } from '../src/equipment/equipment-validation.js';

const time = new Date('2026-12-04T12:00:00.000Z');
const editor = { name: 'member', role: 'editor' };
const owner = { name: 'owner', role: 'owner' };
function reserve(item, overrides = {}) {
  return {
    id: 'booking-1', instrument: item.id, unit: item.units[0].id, user: editor.name,
    start: '2026-12-04T12:10:00.000Z', end: '2026-12-04T13:00:00.000Z',
    status: item.approvalRequired ? 'Pending' : 'Confirmed', rate: item.hourlyRate,
    checkedIn: '', checkedOut: '', account: '', notes: '', ...overrides,
  };
}

test('reservations use the current member, training approval and instrument rate', () => {
  const restricted = equipmentSeed.instruments[0];
  const request = {
    id: 'training-1', instrument: restricted.id, user: editor.name, status: 'Requested',
    requested: time.toISOString(), notes: '', expires: '',
  };
  const requested = { ...equipmentSeed, training: [request] };
  assert.equal(equipmentChangeError(equipmentSeed, requested, editor, time), '');
  const approved = { ...requested, training: [{ ...request, status: 'Approved' }] };
  assert.match(equipmentChangeError(requested, approved, editor, time), /Only the owner/);
  assert.equal(equipmentChangeError(requested, approved, owner, time), '');
  const booked = { ...approved, bookings: [reserve(restricted)] };
  assert.ok(validEquipment(booked));
  assert.match(equipmentChangeError(requested, { ...requested, bookings: booked.bookings }, editor, time), /booking rules/);
  assert.equal(equipmentChangeError(approved, booked, editor, time), '');
  for (const overrides of [{ user: 'different-member' }, { rate: 0 }, { status: 'Confirmed' }]) {
    assert.match(equipmentChangeError(approved, { ...booked, bookings: [reserve(restricted, overrides)] }, editor, time), /booking rules/);
  }
});

test('calendar permits adjacent bookings and rejects overlaps on the same unit', () => {
  const item = equipmentSeed.instruments[1];
  const booking = reserve(item);
  const adjacent = reserve(item, { id: 'booking-2', start: booking.end, end: '2026-12-04T14:00:00.000Z' });
  assert.ok(validEquipment({ ...equipmentSeed, bookings: [booking, adjacent] }));
  assert.ok(!validEquipment({ ...equipmentSeed, bookings: [booking, { ...adjacent, start: booking.start }] }));
  assert.ok(validEquipment({ ...equipmentSeed, bookings: [booking, { ...adjacent, start: booking.start, status: 'Cancelled' }] }));
});

test('the first eligible member can claim a released waitlist slot', () => {
  const item = equipmentSeed.instruments[1];
  const reserved = reserve(item, { user: owner.name });
  const requested = { id: 'request-a', user: editor.name, booking: reserved.id, created: time.toISOString(), status: 'Waiting' };
  const later = { ...requested, id: 'request-b', user: 'later-member', created: new Date(time.getTime() + 1000).toISOString() };
  const occupied = { ...equipmentSeed, bookings: [reserved] };
  const firstRequest = { ...occupied, waitlist: [requested] };
  assert.equal(equipmentChangeError(occupied, firstRequest, editor, time), '');
  const queued = { ...occupied, waitlist: [requested, later] };
  assert.equal(equipmentChangeError(firstRequest, queued, { name: later.user, role: 'editor' }, time), '');
  const free = { ...queued, bookings: [{ ...reserved, status: 'Cancelled' }] };
  const replacement = reserve(item, { id: 'replacement' });
  const bypass = { ...free, bookings: [...free.bookings, replacement] };
  assert.match(equipmentChangeError(free, bypass, editor, time), /Claim the slot/);
  const claimed = { ...bypass, waitlist: [{ ...requested, status: 'Claimed', reservation: replacement.id }, later] };
  assert.ok(validEquipment(claimed));
  assert.equal(equipmentChangeError(free, claimed, editor, time), '');
});
