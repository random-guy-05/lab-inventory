import { csvCell } from '../inventory/csv.js';
import { activeTraining, equipmentSeed, overlaps, reservingStatuses, waitlistAvailability } from './equipment-data.js';
import { emptyArt, instrumentArt } from '../../illustrations.js';

const tabs = ['Equipment', 'Schedule', 'Waitlist', 'Training', 'Charges'];
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function calendarDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
function localTime(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

export function createEquipment({ $, icon, escape, state, commit, render, showForm, uuid, member, notify }) {
  let tab = 'Equipment';
  let instrumentId = '';
  let detailTab = 'Details';
  let query = '';
  let site = '';
  let range = 7;
  let startDay = calendarDate();
  const data = () => state().equipment ?? equipmentSeed;
  const instrument = () => data().instruments.find((item) => item.id === instrumentId);
  const me = () => member()?.name ?? 'You';
  const editor = () => member()?.role !== 'viewer';
  const manager = () => !member() || member().role === 'owner';
  const update = (patch, message) => commit({ ...state(), equipment: { ...data(), ...patch } }, message);

  function reset(id = '') {
    tab = 'Equipment';
    instrumentId = id;
    detailTab = 'Details';
    query = '';
    site = '';
  }
  function select(id) {
    instrumentId = id;
    tab = 'Equipment';
    detailTab = 'Details';
    render();
  }
  function setTab(name) {
    tab = name;
    render();
  }
  function draw() {
    const item = instrument();
    const content = tab === 'Schedule' ? scheduleView() : tab === 'Training' ? trainingView() :
      tab === 'Waitlist' ? waitlistView() : tab === 'Charges' ? chargesView() : item ? instrumentView(item) : catalogView();
    $('#view').innerHTML = `<div class="core-shell">
      <aside class="inventory-nav" aria-label="Core navigation"><h1>Core</h1>
        ${tabs.map((name) => '<button data-core-tab="' + name + '" aria-current="' + (name === tab ? 'page' : 'false') +
          '">' + icon({ Equipment: 'equipment', Schedule: 'calendar', Waitlist: 'waitlist', Training: 'training', Charges: 'charges' }[name]) + escape(name) + '</button>').join('')}</aside>
      <section class="core-main">${content}</section>
    </div>`;
    document.querySelectorAll('[data-core-tab]').forEach((button) => {
      button.onclick = () => {
        if (button.dataset.coreTab === 'Equipment') select('');
        else setTab(button.dataset.coreTab);
      };
    });
    if (tab === 'Schedule') wireSchedule();
    else if (tab === 'Training') wireTraining();
    else if (tab === 'Waitlist') wireWaitlist();
    else if (tab === 'Charges') $('#export-charges').onclick = exportCharges;
    else if (item) wireInstrument(item);
    else wireCatalog();
  }
  function catalogItems() {
    return data().instruments.filter((item) => (!site || site === item.site) &&
      [item.name, item.model, item.location].some((value) => value.toLowerCase().includes(query.toLowerCase())));
  }
  function catalogView() {
    const items = catalogItems();
    return `<div class="page-heading core-heading"><div><h1>Equipment</h1><span class="muted">${items.length} instruments</span></div>
      ${manager() ? '<button class="primary" id="new-equipment">' + icon('plus') + ' New equipment</button>' : ''}</div>
      <div class="table-actions core-filters"><input type="search" id="equipment-query" aria-label="Search equipment"
      placeholder="Search equipment" value="${escape(query)}"><select id="equipment-site" aria-label="Filter site">
      <option value="">All sites</option>${[...new Set(data().instruments.map((item) => item.site))].filter(Boolean).sort().map((name) =>
        '<option value="' + escape(name) + '"' + (name === site ? ' selected' : '') + '>' + escape(name) + '</option>').join('')}</select></div>
      <div id="equipment-catalog" class="equipment-cards">${catalogCards(items)}</div>`;
  }
  function catalogCards(items) {
    return items.length ? items.map((item) => `<button class="equipment-card" data-equipment="${escape(item.id)}">
      <span class="equipment-card-art">${instrumentArt(item)}</span>
      <span class="equipment-card-info"><strong>${escape(item.name)}</strong>
      <span class="muted">${escape(item.model)}</span><span>${item.units.length} ${item.units.length === 1 ? 'unit' : 'units'}
      ${escape([item.site, item.location].filter(Boolean).map((part) => ' · ' + part).join(''))}</span>
      <span class="equipment-tags">${item.tag ? '<span>' + escape(item.tag) + '</span>' : ''}
      ${item.trainingRequired ? '<span>Training required</span>' : ''}</span></span></button>`).join('') :
      data().instruments.length ? '<p class="muted">No matching equipment.</p>' : '<div class="empty-state">' + emptyArt('instrument') +
      '<h2>No equipment yet</h2><p>Add your lab’s shared instruments so people can book time, join waitlists, and track training.</p>' +
      '<button class="primary" data-empty-action="#new-equipment">' + icon('plus') + ' Add equipment</button></div>';
  }
  function wireCatalog() {
    function links() {
      document.querySelectorAll('[data-equipment]').forEach((button) => {
        button.onclick = () => select(button.dataset.equipment);
      });
    }
    links();
    if ($('#new-equipment')) $('#new-equipment').onclick = () => editInstrument();
    const filter = () => {
      const items = catalogItems();
      $('.core-heading .muted').textContent = items.length + ' instruments';
      $('#equipment-catalog').innerHTML = catalogCards(items);
      links();
    };
    $('#equipment-query').oninput = (event) => { query = event.target.value; filter(); };
    $('#equipment-site').onchange = (event) => { site = event.target.value; filter(); };
  }
  function instrumentView(item) {
    const trained = activeTraining(data(), item.id, me(), new Date().toISOString());
    const request = data().training.some((record) => record.instrument === item.id && record.user === me() && record.status === 'Requested');
    const canReserve = editor() && (!item.trainingRequired || trained);
    return `<div class="page-heading core-heading"><div class="instrument-heading"><span class="instrument-thumbnail">${instrumentArt(item)}</span><div><h1>${escape(item.name)}</h1>
      <span class="muted">${escape([item.model, item.site].filter(Boolean).join(' · '))}</span></div></div>
      <div class="table-actions">${canReserve ? '<button class="primary" id="book-equipment">' + icon('plus') + ' Reserve</button>' : ''}
        ${editor() && item.trainingRequired && !trained ? '<button class="primary" id="request-core-training" ' +
          (request ? 'disabled' : '') + '>' + (request ? 'Training requested' : 'Request training') + '</button>' : ''}
      </div></div>
      <nav class="item-tabs core-tabs" aria-label="Equipment details">${['Details', 'Training', 'Settings', 'Schedule'].map((name) =>
        '<button data-equipment-tab="' + name + '" aria-pressed="' + (detailTab === name) + '">' + name + '</button>').join('')}</nav>
      ${detailTab === 'Training' ? `<section class="core-panel"><h2>Training</h2><p>${escape(item.instructions || 'No training instructions recorded.')}</p>
        <p>${item.trainingRequired ? (trained ? 'Your training is approved.' : 'Training approval is required to reserve this instrument.') : 'Training is optional.'}</p>
        <button class="subtle" id="open-training">Open training records</button></section>` :
        detailTab === 'Settings' ? `<section class="core-panel"><div class="inline-heading"><h2>Booking rules</h2>
        ${manager() ? '<button class="subtle" id="edit-equipment">Edit settings</button>' : ''}</div>
        <dl class="metadata"><div><dt>Training required</dt><dd>${item.trainingRequired ? 'Yes' : 'No'}</dd></div>
        <div><dt>Approval required</dt><dd>${item.approvalRequired ? 'Yes' : 'No'}</dd></div>
        <div><dt>Hourly rate</dt><dd>${money.format(item.hourlyRate)}</dd></div></dl></section>` :
        detailTab === 'Schedule' ? `<section class="core-panel"><h2>Scheduled reservations</h2>
        ${bookingTable(data().bookings.filter((booking) => booking.instrument === item.id && reservingStatuses.includes(booking.status)))}
        <button class="subtle" id="open-core-schedule">Open schedule</button></section>` :
        `<section class="core-panel"><div class="inline-heading"><h2>Units</h2>${manager() ? '<button class="subtle" id="new-unit">' + icon('plus') + ' Add unit</button>' : ''}</div>
        <table class="list-table"><thead><tr><th>Unit</th><th>Location</th><th>Status</th>${manager() ? '<th></th>' : ''}</tr></thead>
        <tbody>${item.units.map((unit) => `<tr><td>${escape(unit.name)}</td><td>${escape(unit.location)}</td>
          <td><span class="pill ${unit.status === 'Available' ? 'ok' : 'pending'}">${escape(unit.status)}</span></td>${manager() ? '<td><button class="text-button" data-edit-unit="' +
          escape(unit.id) + '">Edit</button></td>' : ''}</tr>`).join('')}</tbody></table></section>`}`;
  }
  function wireInstrument(item) {
    document.querySelectorAll('[data-equipment-tab]').forEach((button) => {
      button.onclick = () => { detailTab = button.dataset.equipmentTab; render(); };
    });
    const click = (selector, action) => { if ($(selector)) $(selector).onclick = action; };
    click('#book-equipment', () => book(item));
    click('#edit-equipment', () => editInstrument(item));
    click('#new-unit', () => editUnit(item));
    click('#request-core-training', () => requestTraining(item));
    click('#open-training', () => setTab('Training'));
    click('#open-core-schedule', () => setTab('Schedule'));
    document.querySelectorAll('[data-edit-unit]').forEach((button) => {
      button.onclick = () => editUnit(item, item.units.find((unit) => unit.id === button.dataset.editUnit));
    });
    wireBookingActions();
  }
  function editInstrument(item) {
    const basic = [['name', 'Equipment name'], ['model', 'Model'], ['site', 'Site'], ['location', 'Location'], ['tag', 'Category']];
    showForm(item ? 'Edit equipment' : 'New equipment', basic.map(([key, label]) => `<label>${label}
      <input name="${key}" maxlength="120" value="${escape(item?.[key])}" ${key === 'name' ? 'required' : ''}></label>`).join('') +
      `<label class="checkbox"><input type="checkbox" name="trainingRequired" ${item?.trainingRequired ? 'checked' : ''}> Require training</label>
      <label class="checkbox"><input type="checkbox" name="approvalRequired" ${item?.approvalRequired ? 'checked' : ''}> Require approval</label>
      <label>Training instructions<textarea name="instructions" maxlength="1600">${escape(item?.instructions)}</textarea></label>
      <label>Hourly rate (USD)<input name="hourlyRate" type="number" min="0" max="100000" step=".01" value="${item?.hourlyRate ?? 0}" required></label>`,
    'Save', async (form) => {
      const fields = Object.fromEntries(basic.map(([key]) => [key, form.get(key).trim()]));
      if (!fields.name) return 'Enter an equipment name.';
      const duplicate = data().instruments.some((entry) => entry.id !== item?.id &&
        entry.name.toLowerCase() === fields.name.toLowerCase() && entry.site.toLowerCase() === fields.site.toLowerCase());
      if (duplicate) return 'This equipment name already exists at the selected site.';
      const id = item?.id ?? uuid();
      const entry = { ...fields, id,
        trainingRequired: form.has('trainingRequired'), approvalRequired: form.has('approvalRequired'),
        instructions: form.get('instructions').trim(), hourlyRate: Number(form.get('hourlyRate')),
        units: item?.units ?? [{ id: uuid(), name: 'Unit 1', location: fields.location, status: 'Available' }],
      };
      const instruments = item ? data().instruments.map((value) => value.id === id ? entry : value) : [...data().instruments, entry];
      const error = await update({ instruments }, (item ? 'Updated equipment ' : 'Created equipment ') + entry.name);
      if (!error && !item) select(id);
      return error;
    });
  }
  function editUnit(item, unit) {
    showForm(unit ? 'Edit unit' : 'Add unit', `<label>Name<input name="name" maxlength="120" required
      value="${escape(unit?.name ?? ('Unit ' + (item.units.length + 1)))}"></label>
      <label>Location<input name="location" maxlength="120" value="${escape(unit?.location ?? item.location)}"></label>
      <label for="core-unit-status">Status</label><select name="status" id="core-unit-status">${['Available', 'Maintenance'].map((status) =>
        '<option' + (unit?.status === status ? ' selected' : '') + '>' + status + '</option>').join('')}</select>`,
    'Save', (form) => {
      const name = form.get('name').trim();
      const status = form.get('status');
      if (!name) return 'Enter a unit name.';
      if (item.units.some((entry) => entry.id !== unit?.id && entry.name.toLowerCase() === name.toLowerCase())) return 'A unit already has this name.';
      if (unit && status === 'Maintenance' && data().bookings.some((entry) => entry.unit === unit.id &&
        reservingStatuses.includes(entry.status) && entry.end > new Date().toISOString())) {
        return 'Cancel future reservations for this unit before marking it for maintenance.';
      }
      const updated = { id: unit?.id ?? uuid(), name, location: form.get('location').trim(), status };
      const units = unit ? item.units.map((entry) => entry.id === unit.id ? updated : entry) : [...item.units, updated];
      return update({ instruments: data().instruments.map((entry) => entry.id === item.id ? { ...entry, units } : entry) },
        'Updated unit ' + updated.name + ' on ' + item.name);
    });
  }
  function book(item, chosenUnit, day) {
    const initial = day ? new Date(day + 'T09:00:00') : new Date();
    const earliest = new Date(Math.max(initial.getTime(), Date.now() + 60_000));
    earliest.setMinutes(Math.ceil(earliest.getMinutes() / 15) * 15, 0, 0);
    const oneHour = new Date(earliest.getTime() + 3_600_000);
    const units = item.units.filter((unit) => unit.status === 'Available');
    showForm('Reserve ' + item.name, `<label for="equipment-booking-unit">Unit</label>
      <select name="unit" id="equipment-booking-unit" required>${units.length ? units.map((unit) =>
        '<option value="' + escape(unit.id) + '"' + (chosenUnit === unit.id ? ' selected' : '') + '>' +
        escape(unit.name + (unit.location ? ' · ' + unit.location : '')) + '</option>').join('') : '<option value="">No available units</option>'}</select>
      <label>Start<input name="start" type="datetime-local" required value="${localTime(earliest)}"></label>
      <label>End<input name="end" type="datetime-local" required value="${localTime(oneHour)}"></label>
      <label for="repeat-equipment-booking">Repeat</label><select name="repeat" id="repeat-equipment-booking">
        <option value="0">Does not repeat</option><option value="1">Daily</option><option value="7">Weekly</option></select>
      <label id="booking-occurrences" hidden>Number of reservations<input name="occurrences" type="number" min="2" max="12" value="2"></label>
      <label>Billing account / PO<input name="account" maxlength="120"></label>
      <label>Notes<textarea name="notes" maxlength="1000"></textarea></label>
      ${item.approvalRequired ? '<p class="muted">This instrument requires booking approval.</p>' : ''}`,
    'Reserve', (form) => {
      const start = new Date(form.get('start'));
      const end = new Date(form.get('end'));
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start < new Date() || end <= start) {
        return 'Choose a start in the future and an end after the start.';
      }
      if (end.getTime() - start.getTime() > 14 * 86_400_000) return 'Reserve no more than 14 days at a time.';
      const unit = item.units.find((entry) => entry.id === form.get('unit'));
      if (!unit || unit.status !== 'Available') return 'Choose an available unit.';
      const interval = Number(form.get('repeat'));
      const count = interval ? Number(form.get('occurrences')) : 1;
      if (![0, 1, 7].includes(interval) || !Number.isInteger(count) || count < 1 || count > 12) return 'Enter a valid repeat schedule.';
      const reservations = Array.from({ length: count }, (_, index) => ({
        id: uuid(), instrument: item.id, unit: unit.id, user: me(),
        start: addDays(start, interval * index).toISOString(), end: addDays(end, interval * index).toISOString(),
        status: item.approvalRequired ? 'Pending' : 'Confirmed', account: form.get('account').trim(), notes: form.get('notes').trim(),
        rate: item.hourlyRate, checkedIn: '', checkedOut: '',
      }));
      const existing = data().bookings.filter((entry) => entry.unit === unit.id && reservingStatuses.includes(entry.status));
      for (const [index, booking] of reservations.entries()) {
        if (item.trainingRequired && !activeTraining(data(), item.id, me(), booking.start)) return 'Training must be valid for every reservation.';
        if (index > 0 && overlaps(reservations[index - 1], booking)) return 'The repeat interval overlaps another reservation in this series.';
        if ((data().waitlist ?? []).some((entry) => {
          const waiting = data().bookings.find((candidate) => candidate.id === entry.booking);
          return waiting?.unit === unit.id && overlaps(waiting, booking) &&
            waitlistAvailability(data(), entry, new Date().toISOString()) === 'Available';
        })) return 'An overlapping slot is reserved for the waitlist. Claim it through the waitlist.';
        if (existing.some((entry) => overlaps(entry, booking))) {
          return count > 1 ? 'Reservation ' + (index + 1) + ' conflicts with an existing reservation. No reservations were added.' :
            'That unit already has a reservation during this time.';
        }
      }
      return update({ bookings: [...data().bookings, ...reservations] },
        'Reserved ' + item.name + ' · ' + unit.name + (count > 1 ? ' (' + count + ' reservations)' : ''));
    });
    $('#repeat-equipment-booking').onchange = (event) => {
      const repeated = event.target.value !== '0';
      $('#booking-occurrences').hidden = !repeated;
      $('#booking-occurrences input').disabled = !repeated;
    };
    $('#repeat-equipment-booking').onchange({ target: $('#repeat-equipment-booking') });
  }
  function bookingTable(bookings) {
    return bookings.length ? `<div class="core-list-scroll"><table class="list-table">
      <thead><tr><th>Equipment</th><th>Reserved by</th><th>Start</th><th>End</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${[...bookings].sort((a, b) => a.start.localeCompare(b.start)).map((booking) => {
        const item = data().instruments.find((entry) => entry.id === booking.instrument);
        const unit = item?.units.find((entry) => entry.id === booking.unit);
        return `<tr><td>${escape(item?.name)} <span class="muted">${escape(unit?.name)}</span></td>
          <td>${escape(booking.user)}</td><td>${dateFormat.format(new Date(booking.start))}</td>
          <td>${dateFormat.format(new Date(booking.end))}</td><td><span class="equipment-unit-status">${escape(booking.status)}</span></td>
          <td><button class="text-button" data-core-booking="${escape(booking.id)}">View</button></td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="table-empty">No reservations in this date range.</p>';
  }
  function scheduleView() {
    const first = new Date(startDay + 'T00:00:00');
    const days = Array.from({ length: range }, (_, offset) => addDays(first, offset));
    const last = addDays(first, range);
    const relevant = { start: first.toISOString(), end: last.toISOString() };
    const bookings = data().bookings.filter((booking) => overlaps(booking, relevant));
    const entries = instrumentId ? data().instruments.filter((entry) => entry.id === instrumentId) : data().instruments;
    const visibleBookings = bookings.filter((booking) => entries.some((item) => item.id === booking.instrument));
    return `<div class="page-heading core-heading"><h1>Schedule</h1>
      <nav class="segmented" aria-label="Schedule range">${[1, 7, 14].map((days) => '<button data-core-range="' + days +
        '" aria-pressed="' + (range === days) + '">' + { 1: 'Day', 7: 'Week', 14: '2 week' }[days] + '</button>').join('')}</nav></div>
      <div class="table-actions core-filters"><button class="subtle" id="schedule-previous" aria-label="Previous period">‹</button>
      <input type="date" id="schedule-day" aria-label="Schedule start date" value="${startDay}">
      <button class="subtle" id="schedule-next" aria-label="Next period">›</button>
      <button class="subtle" id="schedule-today">Today</button>
      <select id="schedule-instrument" aria-label="Filter by equipment"><option value="">All equipment</option>
      ${data().instruments.map((item) => '<option value="' + escape(item.id) + '"' + (item.id === instrumentId ? ' selected' : '') +
        '>' + escape(item.name) + '</option>').join('')}</select></div>
      <div class="schedule-scroll"><table class="schedule-table" style="--calendar-days:${range}">
        <thead><tr><th>Equipment</th>${days.map((date) => '<th>' + escape(weekdayFormat.format(date)) + '</th>').join('')}</tr></thead>
        <tbody>${entries.flatMap((item) => item.units.map((unit) => {
          const canBook = editor() && unit.status === 'Available' &&
            (!item.trainingRequired || activeTraining(data(), item.id, me(), new Date().toISOString()));
          const blocked = !editor() ? '' : unit.status !== 'Available' ? 'In maintenance' :
            item.trainingRequired && !activeTraining(data(), item.id, me(), new Date().toISOString()) ? 'Training required to book' : '';
          return `<tr${blocked ? ' class="schedule-blocked"' : ''}><th scope="row">${escape(item.name)}<small>${escape(unit.name)}${blocked ? ' · <span class="slot-note">' + blocked + '</span>' : ''}</small></th>${days.map((date) => {
            const span = { start: date.toISOString(), end: addDays(date, 1).toISOString() };
            const entries = visibleBookings.filter((booking) => booking.unit === unit.id &&
              reservingStatuses.includes(booking.status) && overlaps(booking, span));
            return '<td>' + entries.map((booking) => '<button class="schedule-booking" data-core-booking="' + escape(booking.id) +
              '" title="' + escape(dateFormat.format(new Date(booking.start)) + ' · ' + booking.user) + '">' + escape(booking.user) + '</button>').join('') +
              (canBook && addDays(date, 1) > new Date() ? '<button class="schedule-slot" data-book-unit="' + escape(unit.id) +
                '" data-book-item="' + escape(item.id) + '" data-book-date="' + calendarDate(date) + '" aria-label="Reserve ' +
                escape(item.name + ' ' + unit.name + ' on ' + weekdayFormat.format(date)) + '">' + icon('plus') + '</button>' : '') + '</td>';
          }).join('')}</tr>`;
        })).join('')}</tbody></table></div>
      <h2 class="schedule-heading">Reservations</h2>${bookingTable(visibleBookings)}`;
  }
  function wireSchedule() {
    const changeDay = (count) => { startDay = calendarDate(addDays(new Date(startDay + 'T00:00:00'), count)); render(); };
    $('#schedule-previous').onclick = () => changeDay(-range);
    $('#schedule-next').onclick = () => changeDay(range);
    $('#schedule-today').onclick = () => { startDay = calendarDate(); render(); };
    $('#schedule-day').onchange = (event) => {
      if (event.target.value && Number.isFinite(new Date(event.target.value + 'T00:00:00').getTime())) {
        startDay = event.target.value;
        render();
      }
    };
    $('#schedule-instrument').onchange = (event) => { instrumentId = event.target.value; render(); };
    document.querySelectorAll('[data-core-range]').forEach((button) => {
      button.onclick = () => { range = Number(button.dataset.coreRange); render(); };
    });
    document.querySelectorAll('[data-book-unit]').forEach((button) => {
      button.onclick = () => book(data().instruments.find((item) => item.id === button.dataset.bookItem), button.dataset.bookUnit, button.dataset.bookDate);
    });
    wireBookingActions();
  }
  function bookingActions(booking) {
    if (!editor()) return [];
    const owns = booking.user === me() || manager();
    if (booking.status === 'Pending') return [
      ...(manager() ? [['Confirmed', 'Approve'], ['Declined', 'Decline']] : []),
      ...(owns ? [['Cancelled', 'Cancel reservation']] : []),
    ];
    if (!owns) return [];
    const now = new Date().toISOString();
    const end = new Date(booking.end).getTime();
    const startsSoon = new Date(booking.start).getTime() - 15 * 60_000 <= Date.now();
    if (booking.status === 'Confirmed' && now < booking.end) return [
      ...(startsSoon && end > Date.now() ? [['Checked in', 'Check in']] : []), ['Cancelled', 'Cancel reservation'],
    ];
    if (booking.status === 'Checked in') return [['Completed', 'Check out']];
    return [];
  }
  function wireBookingActions() {
    document.querySelectorAll('[data-core-booking]').forEach((button) => {
      button.onclick = () => showBooking(data().bookings.find((item) => item.id === button.dataset.coreBooking));
    });
  }
  function showBooking(booking) {
    const item = data().instruments.find((entry) => entry.id === booking.instrument);
    const dialog = $('#dialog');
    const join = editor() && booking.user !== me() && booking.start > new Date().toISOString() &&
      reservingStatuses.includes(booking.status) &&
      !(data().waitlist ?? []).some((entry) => entry.booking === booking.id && entry.user === me() && entry.status === 'Waiting') &&
      (!item.trainingRequired || activeTraining(data(), item.id, me(), booking.start));
    dialog.innerHTML = `<h2>${escape(item.name)}</h2>
      <dl class="metadata"><div><dt>Status</dt><dd>${escape(booking.status)}</dd></div>
      <div><dt>Reserved by</dt><dd>${escape(booking.user)}</dd></div><div><dt>Start</dt><dd>${dateFormat.format(new Date(booking.start))}</dd></div>
      <div><dt>End</dt><dd>${dateFormat.format(new Date(booking.end))}</dd></div><div><dt>Billing account</dt><dd>${escape(booking.account || '—')}</dd></div>
      <div><dt>Notes</dt><dd>${escape(booking.notes || '—')}</dd></div></dl>
      <form class="dialog-actions" method="dialog"><button class="secondary">Close</button>
      ${join ? '<button type="button" class="secondary" id="join-equipment-waitlist">Join waitlist</button>' : ''}
      ${bookingActions(booking).map(([status, label]) =>
        '<button type="button" class="primary" data-booking-action="' + status + '">' + label + '</button>').join('')}</form>`;
    if ($('#join-equipment-waitlist')) $('#join-equipment-waitlist').onclick = () => {
      dialog.close();
      showForm('Join waitlist', '<p>' + escape(item.name + ' · ' + dateFormat.format(new Date(booking.start))) + '</p>',
        'Join', () => update({ waitlist: [...(data().waitlist ?? []), {
          id: uuid(), booking: booking.id, user: me(), created: new Date().toISOString(), status: 'Waiting',
        }] }, 'Joined the waitlist for ' + item.name));
    };
    dialog.querySelectorAll('[data-booking-action]').forEach((button) => {
      button.onclick = () => {
        const status = button.dataset.bookingAction;
        dialog.close();
        showForm(button.textContent, '<p>' + escape(item.name + ' · ' + booking.user) + '</p>', button.textContent, () => {
          const current = data().bookings.find((value) => value.id === booking.id);
          if (!current || !bookingActions(current).some(([action]) => action === status)) return 'That action is no longer available.';
          const now = new Date().toISOString();
          const updated = { ...current, status,
            checkedIn: status === 'Checked in' ? now : current.checkedIn,
            checkedOut: status === 'Completed' ? now : current.checkedOut,
          };
          return update({ bookings: data().bookings.map((value) => value.id === current.id ? updated : value) },
            status + ' reservation for ' + item.name);
        });
      };
    });
    dialog.showModal();
  }
  function waitlistView() {
    const entries = (data().waitlist ?? []).filter((entry) => manager() || entry.user === me());
    const now = new Date().toISOString();
    return `<div class="page-heading core-heading"><h1>Waitlist</h1></div>
      <div class="core-list-scroll"><table class="list-table"><thead><tr>
        <th>Equipment</th><th>Start</th><th>Member</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${entries.map((entry) => {
          const slot = data().bookings.find((booking) => booking.id === entry.booking);
          const item = data().instruments.find((instrument) => instrument.id === slot?.instrument);
          if (!slot || !item) return '';
          const status = entry.status === 'Waiting' ? waitlistAvailability(data(), entry, now) : entry.status;
          return `<tr><td>${escape(item.name)}</td><td>${dateFormat.format(new Date(slot.start))}</td><td>${escape(entry.user)}</td>
            <td><span class="equipment-unit-status">${escape(status)}</span></td><td>
            ${editor() && entry.user === me() && status === 'Available' ?
              '<button class="text-button" data-claim-slot="' + escape(entry.id) + '">Claim slot</button>' : ''}
            ${editor() && entry.user === me() && entry.status === 'Waiting' ?
              '<button class="text-button" data-leave-waitlist="' + escape(entry.id) + '">Leave waitlist</button>' : ''}</td></tr>`;
        }).join('')}</tbody></table></div>${entries.length ? '' : '<p class="table-empty">No one is waiting. When a slot is taken, members can join its waitlist from the schedule.</p>'}`;
  }
  function wireWaitlist() {
    document.querySelectorAll('[data-claim-slot]').forEach((button) => {
      button.onclick = () => changeWaitlist(button.dataset.claimSlot, true);
    });
    document.querySelectorAll('[data-leave-waitlist]').forEach((button) => {
      button.onclick = () => changeWaitlist(button.dataset.leaveWaitlist, false);
    });
  }
  function changeWaitlist(id, claim) {
    const entry = (data().waitlist ?? []).find((item) => item.id === id);
    const slot = data().bookings.find((item) => item.id === entry?.booking);
    const item = data().instruments.find((instrument) => instrument.id === slot?.instrument);
    if (!item || !entry || entry.user !== me() || entry.status !== 'Waiting') return;
    const label = claim ? 'Claim slot' : 'Leave waitlist';
    const details = claim ? '<label>Billing account / PO<input name="account" maxlength="120"></label>' : '';
    showForm(label, '<p>' + escape(item.name + ' · ' + dateFormat.format(new Date(slot.start))) + '</p>' + details, label, (form) => {
      if (claim && waitlistAvailability(data(), entry, new Date().toISOString()) !== 'Available') return 'This slot is not available to claim.';
      const reserved = claim ? {
        id: uuid(), instrument: item.id, unit: slot.unit, user: me(), start: slot.start, end: slot.end,
        status: item.approvalRequired ? 'Pending' : 'Confirmed', account: form.get('account').trim(), notes: '',
        rate: item.hourlyRate, checkedIn: '', checkedOut: '',
      } : null;
      const waitlist = data().waitlist.map((current) => current.id === id ? {
        ...current, status: claim ? 'Claimed' : 'Cancelled', ...(reserved ? { reservation: reserved.id } : {}),
      } : current);
      return update({ waitlist, ...(reserved ? { bookings: [...data().bookings, reserved] } : {}) },
        (claim ? 'Claimed a waitlisted slot for ' : 'Left the waitlist for ') + item.name);
    });
  }
  function requestTraining(item) {
    showForm('Request training', '<p>' + escape(item.instructions || 'Request training for ' + item.name + '.') +
      '</p><label>Notes<textarea name="notes" maxlength="1000"></textarea></label>', 'Request', (form) => {
      if (data().training.some((entry) => entry.instrument === item.id && entry.user === me() && entry.status === 'Requested')) {
        return 'You already have a request for this instrument.';
      }
      return update({ training: [...data().training, {
        id: uuid(), instrument: item.id, user: me(), status: 'Requested', requested: new Date().toISOString(),
        notes: form.get('notes').trim(), expires: '',
      }] }, 'Requested training for ' + item.name);
    });
  }
  function trainingView() {
    const list = data().training.filter((entry) => manager() || entry.user === me());
    return `<div class="page-heading core-heading"><h1>Training</h1></div><div class="core-list-scroll">
      <table class="list-table"><thead><tr><th>Equipment</th><th>Member</th><th>Status</th><th>Expires</th><th>Action</th></tr></thead>
      <tbody>${list.map((record) => {
        const item = data().instruments.find((value) => value.id === record.instrument);
        const expired = record.status === 'Approved' && record.expires && record.expires <= new Date().toISOString();
        return `<tr><td>${escape(item?.name)}</td><td>${escape(record.user)}</td><td>${expired ? 'Expired' : escape(record.status)}</td>
          <td>${record.expires ? escape(weekdayFormat.format(new Date(record.expires))) : '—'}</td><td>${manager() && record.status === 'Requested' ?
            '<button class="text-button" data-review-training="' + escape(record.id) + '">Review</button>' : ''}</td></tr>`;
      }).join('')}</tbody></table></div>${list.length ? '' : '<p class="table-empty">No training records yet. Requests appear here when members ask for training on an instrument.</p>'}`;
  }
  function wireTraining() {
    document.querySelectorAll('[data-review-training]').forEach((button) => {
      button.onclick = () => {
        const record = data().training.find((entry) => entry.id === button.dataset.reviewTraining);
        const item = data().instruments.find((value) => value.id === record.instrument);
        showForm('Review training', '<p>' + escape(record.user + ' · ' + item.name) + '</p>' +
          (record.notes ? '<p>' + escape(record.notes) + '</p>' : '') +
          '<label for="training-decision">Decision</label><select id="training-decision" name="status"><option>Approved</option><option>Declined</option></select>' +
          '<label>Expires on<input type="date" name="expires" min="' + calendarDate() + '"></label>',
        'Save decision', (form) => {
          const status = form.get('status');
          const expires = status === 'Approved' && form.get('expires') ? addDays(new Date(form.get('expires') + 'T00:00:00'), 1).toISOString() : '';
          const updated = { ...record, status, expires };
          return update({ training: data().training.map((entry) => entry.id === record.id ? updated : entry) },
            status + ' training for ' + record.user + ' on ' + item.name);
        });
      };
    });
  }
  function chargeRows() {
    return data().bookings.filter((entry) => entry.status === 'Completed' && (manager() || entry.user === me())).map((entry) => {
      const instrument = data().instruments.find((item) => item.id === entry.instrument);
      const hours = (new Date(entry.checkedOut) - new Date(entry.checkedIn)) / 3_600_000;
      return { name: instrument.name, user: entry.user, account: entry.account, hours,
        amount: Math.round(hours * entry.rate * 100) / 100, date: entry.checkedOut.slice(0, 10) };
    });
  }
  function chargesView() {
    const rows = chargeRows();
    return `<div class="page-heading core-heading"><h1>Charges</h1><button id="export-charges" class="subtle">Export CSV</button></div>
      <div class="core-list-scroll"><table class="list-table"><thead><tr><th>Booking</th><th>Member</th><th>Billing account</th>
      <th>Date</th><th>Hours</th><th>Amount</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${escape(row.name)}</td>
      <td>${escape(row.user)}</td><td>${escape(row.account || '—')}</td><td>${escape(row.date)}</td>
      <td>${row.hours.toFixed(2)}</td><td>${money.format(row.amount)}</td></tr>`).join('')}</tbody></table></div>
      ${rows.length ? '' : '<p class="table-empty">No charges yet. A charge is recorded when a reservation is checked out.</p>'}`;
  }
  function exportCharges() {
    const rows = [['Equipment', 'Member', 'Billing account', 'Date', 'Hours', 'Amount USD'],
      ...chargeRows().map((item) => [item.name, item.user, item.account, item.date, item.hours.toFixed(4), item.amount.toFixed(2)])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    Object.assign(link, { href: url, download: 'equipment-charges.csv' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return {
    reset,
    render: draw,
    title: () => tab === 'Equipment' ? instrument()?.name : tab,
    start() {
      if (manager()) editInstrument();
      else if (instrument() && editor()) book(instrument());
      else notify('Select an instrument to reserve.');
    },
    search(query, open) {
      if (!query) return [];
      return data().instruments.filter((item) => [item.name, item.model, item.site].some((value) =>
        value.toLowerCase().includes(query))).map((item) => ({
        name: item.name, location: 'Core · ' + (item.site || 'Equipment'), open: () => open(item.id),
      }));
    },
  };
}
