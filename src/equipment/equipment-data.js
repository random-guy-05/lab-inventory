const catalogRows = [
  ['Flow Cytometer', 'BD FACSymphony A5 SE', 'Cytometry Core', 'Room 214', 'Immunology', 2],
  ['Bioanalyzer', 'Agilent 2100', 'Genomics Lab', 'Room 118', 'Quality control', 1],
  ['PCR Thermal Cycler', 'Bio-Rad C1000 Touch', 'Molecular Biology', 'Room 120', 'PCR', 5],
  ['Refrigerated Centrifuge', 'Beckman Avanti JXN-26', 'Preparation Room', 'Room B001', 'Shared', 4],
  ['Autoclave', 'Tuttnauer 3870EA', 'Sterilization', 'Room 009', 'Sterile', 2],
  ['Spectrophotometer', 'Thermo NanoDrop One', 'Molecular Biology', 'Room 120', 'Quantification', 3],
  ['Confocal Microscope', 'Zeiss LSM 980', 'Imaging Suite', 'Room 230', 'Imaging', 2],
  ['Microplate Reader', 'BioTek Synergy H1', 'Assay Lab', 'Room 122', 'Shared', 3],
];
export const equipmentSeed = {
  instruments: catalogRows.map(([name, model, site, location, tag, count], index) => ({
    id: 'equipment-' + index, name, model, site, location, tag,
    trainingRequired: index === 0 || index === 6, approvalRequired: index === 0,
    instructions: index === 0 || index === 6 ? 'Arrange an orientation with the equipment manager.' : '',
    hourlyRate: index === 0 ? 45 : index === 6 ? 90 : 0,
    units: Array.from({ length: count }, (_, unit) => ({
      id: 'unit-' + index + '-' + unit, name: 'Unit ' + (unit + 1), location, status: 'Available',
    })),
  })),
  bookings: [],
  training: [],
};
export const reservingStatuses = ['Pending', 'Confirmed', 'Checked in'];
export const bookingStatuses = [...reservingStatuses, 'Completed', 'Cancelled', 'Declined'];
export function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}
export function activeTraining(data, instrument, user, at) {
  return data.training.some((record) => record.instrument === instrument && record.user === user &&
    record.status === 'Approved' && (!record.expires || record.expires > at));
}

export function waitlistAvailability(data, request, now) {
  const booking = data.bookings.find((entry) => entry.id === request.booking);
  if (!booking || booking.start <= now || request.status !== 'Waiting') return 'Closed';
  const instrument = data.instruments.find((entry) => entry.id === booking.instrument);
  if (!instrument?.units.some((unit) => unit.id === booking.unit && unit.status === 'Available')) return 'Waiting';
  const eligible = (entry) => !instrument.trainingRequired || activeTraining(data, instrument.id, entry.user, booking.start);
  const queue = (data.waitlist ?? []).filter((entry) => entry.booking === booking.id && entry.status === 'Waiting' && eligible(entry))
    .sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
  const occupied = data.bookings.some((entry) => entry.unit === booking.unit &&
    reservingStatuses.includes(entry.status) && overlaps(entry, booking));
  if (!eligible(request)) return 'Training required';
  return !occupied && queue[0]?.id === request.id ? 'Available' : 'Waiting';
}
