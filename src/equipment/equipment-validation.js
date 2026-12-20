import { activeTraining, bookingStatuses, equipmentSeed, overlaps, reservingStatuses, waitlistAvailability } from './equipment-data.js';

const id = (value) => typeof value === 'string' && value.length > 0 && value.length <= 200;
const string = (value) => typeof value === 'string' && value.length <= 1600;
const instant = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const rate = (value) => Number.isFinite(value) && value >= 0 && value <= 100_000;
const collection = (entries, validate) => Array.isArray(entries) && entries.length <= 15_000 &&
  entries.every((entry) => entry && typeof entry === 'object' && id(entry.id) && validate(entry)) &&
  new Set(entries.map((entry) => entry.id)).size === entries.length;
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lookup = (items) => new Map(items.map((item) => [item.id, item]));

export function validEquipment(data) {
  if (!data || !collection(data.instruments, (item) => id(item.name) &&
    [item.model, item.site, item.location, item.tag, item.instructions].every(string) &&
    typeof item.trainingRequired === 'boolean' && typeof item.approvalRequired === 'boolean' && rate(item.hourlyRate) &&
    collection(item.units, (unit) => id(unit.name) && string(unit.location) && ['Available', 'Maintenance'].includes(unit.status)) &&
    item.units.length > 0)) return false;
  const instruments = lookup(data.instruments);
  const units = new Set();
  for (const item of data.instruments) {
    for (const unit of item.units) {
      if (units.has(unit.id)) return false;
      units.add(unit.id);
    }
  }
  if (!collection(data.training, (item) => instruments.has(item.instrument) && id(item.user) &&
    ['Requested', 'Approved', 'Declined'].includes(item.status) && instant(item.requested) &&
    (item.expires === '' || (item.status === 'Approved' && instant(item.expires))) && string(item.notes))) return false;
  if (!collection(data.bookings, (item) => instruments.get(item.instrument)?.units.some((unit) => unit.id === item.unit) &&
    id(item.user) && instant(item.start) && instant(item.end) && item.start < item.end &&
    Date.parse(item.end) - Date.parse(item.start) <= 14 * 86_400_000 && bookingStatuses.includes(item.status) &&
    string(item.account) && string(item.notes) && rate(item.rate) &&
    (['Checked in', 'Completed'].includes(item.status) ? instant(item.checkedIn) : item.checkedIn === '') &&
    (item.status === 'Completed' ? instant(item.checkedOut) && item.checkedOut >= item.checkedIn : item.checkedOut === ''))) return false;

  const bookings = lookup(data.bookings);
  if (data.waitlist !== undefined && !collection(data.waitlist, (entry) =>
    bookings.has(entry.booking) && id(entry.user) && instant(entry.created) &&
    ['Waiting', 'Claimed', 'Cancelled'].includes(entry.status) &&
    (entry.status === 'Claimed' ? bookings.has(entry.reservation) : entry.reservation === undefined))) return false;
  const lastReserved = new Map();
  return data.bookings.filter((booking) => reservingStatuses.includes(booking.status))
    .sort((a, b) => a.start.localeCompare(b.start)).every((booking) => {
      const previous = lastReserved.get(booking.unit);
      lastReserved.set(booking.unit, booking);
      return !previous || !overlaps(previous, booking);
    });
}

export function equipmentChangeError(before = equipmentSeed, after = equipmentSeed, member, time = new Date()) {
  if (equal(before, after)) return '';
  const owner = member.role === 'owner';
  if (!owner && !equal(before.instruments, after.instruments)) return 'Only the owner can change equipment and units.';
  const instruments = lookup(after.instruments);
  const now = time.toISOString();
  const originalTraining = lookup(before.training);
  const trainingIds = new Set(after.training.map((item) => item.id));
  if (before.training.some((item) => !trainingIds.has(item.id))) return 'Training history cannot be deleted.';
  for (const record of after.training) {
    const previous = originalTraining.get(record.id);
    if (!previous) {
      if (record.user !== member.name || record.status !== 'Requested' || after.training.some((entry) =>
        entry.id !== record.id && entry.user === record.user && entry.instrument === record.instrument && entry.status === 'Requested')) {
        return 'Request your own training once per instrument.';
      }
    } else if (!equal(previous, record)) {
      if (!owner || previous.status !== 'Requested' || !['Approved', 'Declined'].includes(record.status) ||
          !equal({ ...previous, status: record.status, expires: record.expires }, record)) return 'Only the owner can review training requests.';
    }
  }
  const waitlistError = validateWaitlistChanges(before, after, member, now);
  if (waitlistError) return waitlistError;
  const previousBookings = lookup(before.bookings);
  const bookingIds = new Set(after.bookings.map((item) => item.id));
  if (before.bookings.some((item) => !bookingIds.has(item.id))) return 'Reservation history cannot be deleted.';
  for (const booking of after.bookings) {
    const item = instruments.get(booking.instrument);
    const unit = item.units.find((entry) => entry.id === booking.unit);
    const previous = previousBookings.get(booking.id);
    if (unit.status === 'Maintenance' && booking.end > now && reservingStatuses.includes(booking.status)) {
      return 'Cancel reservations before marking the unit for maintenance.';
    }
    if (!previous) {
      const queue = (before.waitlist ?? []).filter((entry) => {
        const slot = previousBookings.get(entry.booking);
        return slot?.unit === booking.unit && overlaps(slot, booking) && waitlistAvailability(before, entry, now) === 'Available';
      });
      if (queue.some((entry) => !(after.waitlist ?? []).some((item) => item.id === entry.id && item.reservation === booking.id))) {
        return 'Claim the slot through the waitlist.';
      }
      if (booking.user !== member.name || booking.start < now || booking.rate !== item.hourlyRate ||
          booking.status !== (item.approvalRequired ? 'Pending' : 'Confirmed') ||
          (item.trainingRequired && !activeTraining(before, item.id, member.name, booking.start))) {
        return 'This reservation does not meet the equipment booking rules.';
      }
    } else if (!equal(previous, booking)) {
      const allowed = {
        Pending: owner ? ['Confirmed', 'Declined', 'Cancelled'] : ['Cancelled'],
        Confirmed: booking.end > now ? ['Cancelled',
          ...(Date.parse(booking.start) - 15 * 60_000 <= time.getTime() ? ['Checked in'] : [])] : [],
        'Checked in': ['Completed'],
      };
      if ((!owner && previous.user !== member.name) || !allowed[previous.status]?.includes(booking.status) ||
          !equal({ ...previous, status: booking.status, checkedIn: booking.checkedIn, checkedOut: booking.checkedOut }, booking)) {
        return 'This reservation change is not allowed.';
      }
      const nearNow = (value) => Math.abs(time.getTime() - Date.parse(value)) <= 30_000;
      if (booking.status === 'Checked in' ? !nearNow(booking.checkedIn) : booking.checkedIn !== previous.checkedIn) {
        return 'The check-in time is invalid.';
      }
      if (booking.status === 'Completed' ? !nearNow(booking.checkedOut) : booking.checkedOut !== previous.checkedOut) {
        return 'The check-out time is invalid.';
      }
    }
  }
  return '';
}

function validateWaitlistChanges(before, after, member, now) {
  const old = lookup(before.waitlist ?? []);
  const next = after.waitlist ?? [];
  const nextIds = new Set(next.map((entry) => entry.id));
  if (old.size > next.length || [...old.keys()].some((id) => !nextIds.has(id))) {
    return 'Waitlist history cannot be removed.';
  }
  const reservations = lookup(before.bookings);
  const updatedReservations = lookup(after.bookings);
  const instruments = lookup(before.instruments);
  for (const entry of next) {
    const previous = old.get(entry.id);
    const booking = reservations.get(entry.booking);
    if (!previous) {
      if (!booking || entry.user !== member.name || entry.user === booking.user || entry.status !== 'Waiting' ||
          booking.start <= now || !reservingStatuses.includes(booking.status) ||
          Math.abs(Date.parse(now) - Date.parse(entry.created)) > 30_000 ||
          next.some((other) => other.id !== entry.id && other.booking === entry.booking && other.user === entry.user && other.status === 'Waiting')) {
        return 'A waitlist request must be for someone else’s reserved future slot.';
      }
      const instrument = instruments.get(booking.instrument);
      if (instrument?.trainingRequired && !activeTraining(before, instrument.id, member.name, booking.start)) {
        return 'Training must be approved before joining the waitlist.';
      }
    } else if (!equal(previous, entry)) {
      if (previous.status !== 'Waiting' || previous.user !== member.name ||
          !equal({ ...previous, status: entry.status, ...(entry.reservation ? { reservation: entry.reservation } : {}) }, entry)) {
        return 'Only the waiting member can change this request.';
      }
      if (entry.status === 'Cancelled') continue;
      const booked = updatedReservations.get(entry.reservation);
      if (entry.status !== 'Claimed' || waitlistAvailability(before, previous, now) !== 'Available' ||
          !booked || reservations.has(booked.id) || booked.user !== member.name || booked.unit !== booking.unit ||
          booked.start !== booking.start || booked.end !== booking.end) return 'This waitlisted slot cannot be claimed.';
    }
  }
  return '';
}
