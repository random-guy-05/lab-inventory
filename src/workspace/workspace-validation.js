import { validReportReview } from '../reports/report-signoffs.js';
import { itemTypeFields, validItemTypes, valueAccepted } from '../inventory/sample-types.js';
import { validEquipment } from '../equipment/equipment-validation.js';
import { boxPositions } from './workspace-data.js';

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string';
const key = (value) => text(value) && value.length > 0 && value.length <= 200;
const number = (value) => Number.isFinite(value) && value >= 0;
const list = (value) => Array.isArray(value) && value.length <= 25_000;
const strings = (value, fields) => fields.every((field) => value[field] === undefined || text(value[field]));
const dimension = (value) => value === undefined || (Number.isInteger(value) && value >= 1 && value <= 26);
const filesValid = (files) => files === undefined || (list(files) && files.every((file) =>
  object(file) && text(file.name) && text(file.data) &&
  file.data.length <= 700_000 && /^data:application\/octet-stream;base64,[A-Za-z0-9+/]*={0,2}$/.test(file.data)));
const collection = (entries, valid) => list(entries) && entries.every((item) =>
  object(item) && key(item.id) && valid(item)) && new Set(entries.map(({ id }) => id)).size === entries.length;
const byId = (entries) => new Map(entries.map((item) => [item.id, item]));
const parentTypes = { Freezer: null, Shelf: 'Freezer', Rack: 'Shelf', Box: 'Rack' };
const statuses = ['Requested', 'Approved', 'Ordered', 'Received', 'Cancelled', 'Archived'];

function validateStock(stock) {
  if (!object(stock)) return false;
  const spaces = collection(stock.spaces, (item) =>
    key(item.name) && ['lab', 'office', 'storage'].includes(item.art));
  if (!spaces) return false;
  const spaceIds = byId(stock.spaces);
  const units = collection(stock.units, (item) =>
    key(item.name) && spaceIds.has(item.space) &&
    ['red', 'blue', 'pink', 'teal', 'purple', 'yellow', 'orange'].includes(item.color) &&
    [item.x, item.y, item.width, item.height].every(number) &&
    item.x + item.width <= 100 && item.y + item.height <= 100);
  if (!units) return false;
  const unitIds = byId(stock.units);
  if (!collection(stock.categories, (item) => key(item.name) && unitIds.has(item.unit) && strings(item, ['created']))) return false;
  const categories = byId(stock.categories);
  if (!collection(stock.items, (item) => key(item.name) && categories.has(item.category) &&
    number(item.quantity) && number(item.minimum) && strings(item, ['unit', 'created', 'notes', 'lot', 'expiration', 'catalog', 'source', 'createdBy']) && filesValid(item.files))) return false;
  const items = byId(stock.items);
  if (stock.trackers !== undefined && !collection(stock.trackers, (item) =>
    key(item.name) && number(item.minimum) && text(item.scope) &&
    (item.kind === 'freezers' || (item.kind === 'consumables' && (!item.scope || categories.has(item.scope)))))) return false;
  return collection(stock.orders, (item) => key(item.name) && text(item.vendor) && text(item.number) && text(item.date) &&
    (!item.item || items.has(item.item)) && number(item.cost) && number(item.quantity) && statuses.includes(item.status) &&
    strings(item, ['notes', 'modified', 'catalog', 'reference', 'lot', 'grant', 'requestedBy', 'sample']) && filesValid(item.files) &&
    (item.progress === undefined || (list(item.progress) && item.progress.every((entry) =>
      object(entry) && statuses.includes(entry.status) && text(entry.date) && strings(entry, ['actor'])))) &&
    (item.comments === undefined || (list(item.comments) && item.comments.every((entry) =>
      object(entry) && text(entry.text) && text(entry.date)))));
}

const notebookStatuses = ['Draft', 'In progress', 'Completed'];
const notebookBody = (value) => text(value) && value.length <= 180_000;
function validateNotebook(notebook) {
  if (!object(notebook) || !collection(notebook.folders, (folder) => key(folder.name) && text(folder.parent))) return false;
  const folders = byId(notebook.folders);
  for (const folder of notebook.folders) {
    let parent = folder.parent;
    let depth = 1;
    while (parent) {
      if (!folders.has(parent) || ++depth > 12) return false;
      parent = folders.get(parent).parent;
    }
  }
  if (notebook.protocols !== undefined && !collection(notebook.protocols, (item) =>
    key(item.title) && text(item.draft) && item.draft.length <= 12_000 && list(item.labels) && item.labels.every(text) &&
    list(item.versions) && item.versions.every((entry, index) =>
      object(entry) && Number.isSafeInteger(entry.number) && entry.number === item.versions.length - index &&
      text(entry.content) && entry.content.length <= 12_000 && text(entry.author) && text(entry.date)))) return false;
  const commentText = (item) => text(item.author) && text(item.date) && text(item.text) && item.text.length <= 1600;
  return collection(notebook.documents, (entry) =>
    key(entry.title) && (entry.folder === '' || folders.has(entry.folder)) && notebookStatuses.includes(entry.status) &&
    text(entry.assignee) && text(entry.created) && text(entry.updated) && notebookBody(entry.body) &&
    (entry.deleted === undefined || typeof entry.deleted === 'boolean') &&
    list(entry.materials) && entry.materials.every((item) =>
      object(item) && ['sample', 'consumable'].includes(item.kind) && key(item.id)) &&
    (entry.protocolRefs === undefined || (list(entry.protocolRefs) && entry.protocolRefs.every((ref) =>
      object(ref) && key(ref.id) && key(ref.title) && Number.isSafeInteger(ref.version) && ref.version > 0))) &&
    object(entry.metadata) && Object.values(entry.metadata).every(text) && filesValid(entry.files) &&
    collection(entry.comments, (item) => commentText(item) && strings(item, ['quote']) &&
      (item.resolved === undefined || typeof item.resolved === 'boolean') &&
      (item.replies === undefined || collection(item.replies, commentText))) &&
    collection(entry.versions, (item) => notebookBody(item.body) && text(item.date) && text(item.author)) &&
    entry.versions.length <= 40);
}

export function validateInventory(state) {
  if (!object(state) || !collection(state.nodes, (entry) => key(entry.name) &&
    Object.hasOwn(parentTypes, entry.type) && text(entry.parent) &&
    dimension(entry.rows) && dimension(entry.columns) &&
    (entry.axisDirection === undefined || [0, 1, 2].includes(entry.axisDirection)) && strings(entry, ['created', 'modified', 'description']))) return false;
  const nodes = byId(state.nodes);
  if (!state.nodes.every((entry) => entry.type === 'Freezer' ? entry.parent === '' :
    nodes.get(entry.parent)?.type === parentTypes[entry.type])) return false;

  const positions = new Map(state.nodes.filter((entry) => entry.type === 'Box')
    .map((entry) => [entry.id, new Set(boxPositions(entry))]));
  const archived = state.archived ?? [];
  if (state.itemTypes !== undefined && !validItemTypes(state.itemTypes)) return false;
  const typeValues = (item) => item.customFields === undefined ||
    (object(item.customFields) && Object.values(item.customFields).every((value) => text(value) && value.length <= 500) &&
      itemTypeFields(state.itemTypes ?? [], item.type).every((field) =>
        !Object.hasOwn(item.customFields, field.key) || valueAccepted(field, item.customFields[field.key])));
  const validItem = (item) => key(item.name) && text(item.box) && text(item.position) &&
    (item.positionRemoved === undefined || typeof item.positionRemoved === 'boolean') &&
    strings(item, ['type', 'owner', 'quantity', 'expiration', 'notes', 'reference', 'catalog', 'lot', 'source', 'created', 'modified']) &&
    (item.metadata === undefined || (object(item.metadata) && Object.values(item.metadata).every(text))) &&
    (item.parents === undefined || (list(item.parents) && item.parents.every(key))) && filesValid(item.files) && typeValues(item);
  if (!collection(state.samples, (item) => validItem(item) && positions.get(item.box)?.has(item.position)) ||
      !collection(archived, (item) => validItem(item) && positions.has(item.box) && /^[A-Z](?:[1-9]|1[0-9]|2[0-6])$/.test(item.position))) return false;
  const slots = state.samples.map((item) => JSON.stringify([item.box, item.position]));
  if (new Set(slots).size !== slots.length) return false;
  const all = [...state.samples, ...archived];
  const items = byId(all);
  if (items.size !== all.length || !all.every((item) => (item.parents ?? []).every((id) => items.has(id) && id !== item.id))) return false;

  return (state.stockData === undefined || validateStock(state.stockData)) &&
    (state.notebook === undefined || validateNotebook(state.notebook)) &&
    (state.equipment === undefined || validEquipment(state.equipment)) &&
    (state.reports === undefined || collection(state.reports, (report) =>
      key(report.title) && text(report.date) && text(report.author) && collection(report.entries, (entry) =>
        key(entry.title) && notebookBody(entry.body) && filesValid(entry.files)) &&
      report.entries.length >= 1 && report.entries.length <= 20 && validReportReview(report)));
}
