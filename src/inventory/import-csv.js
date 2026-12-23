import { validDate } from './sample-types.js';
import { readSpreadsheet } from './spreadsheets.js';
import { readCsv } from './csv.js';

const aliases = {
  id: ['sample id', 'sample identifier', 'item id', 'barcode', 'inventory id'],
  name: ['sample', 'sample name', 'item', 'item name', 'reagent name', 'title'],
  freezer: ['freezer name', 'storage freezer'], shelf: ['shelf name', 'compartment'],
  rack: ['rack name', 'storage rack'], box: ['box name', 'container', 'container name'],
  position: ['well', 'well position', 'slot', 'box position', 'coordinate'],
  type: ['item type', 'sample type', 'category'], owner: ['created by', 'assignee', 'researcher'],
  quantity: ['qty', 'amount', 'volume', 'stock'], expiration: ['expiry', 'expiry date', 'expiration date', 'expires on'],
  reference: ['external reference', 'reference id'], catalog: ['catalog no.', 'catalog number', 'catalog no'],
  lot: ['lot no.', 'lot number', 'lot no', 'batch number'], source: ['vendor', 'supplier', 'source vendor'],
  notes: ['description', 'comment', 'comments'], unit: ['units', 'unit of measure'],
  minimum: ['minimum stock', 'minimum quantity', 'alert threshold', 'low stock threshold'],
  box_rows: ['rows', 'box row count'], box_columns: ['columns', 'box column count'],
};
const normalize = (column) => column.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
const caption = (key) => {
  const label = key.replaceAll('_', ' ');
  return label[0].toUpperCase() + label.slice(1);
};

export async function importMappedCsv(file, {
  fields, required, save, showForm, escape, report,
}) {
  try {
    if (file.size > 8 * 1024 * 1024) throw Error('Choose an inventory file of 8 MB or less.');
    const excel = /\.xlsx$/i.test(file.name);
    const [header, ...rows] = excel ? await readSpreadsheet(file) : readCsv((await file.text()).replace(/^\uFEFF/, ''));
    if (!header || !rows.length) throw Error('The file has no inventory records.');
    if (rows.length > 25_000) throw Error('Choose up to 25,000 inventory records.');
    if (header.length > 200) throw Error('The CSV has more than 200 columns.');
    for (const [index, row] of rows.entries()) {
      if (row.length !== header.length) throw Error('Record ' + (index + 1) + ' has an unexpected number of columns.');
    }
    const columns = header.map(normalize);
    const locate = (key, infer = false) => {
      const names = infer ? [normalize(key), ...(aliases[key] ?? [])] : [normalize(key)];
      for (const name of names) {
        const index = columns.indexOf(name);
        if (index >= 0 && index === columns.lastIndexOf(name)) return index;
      }
      return -1;
    };
    const direct = new Map(fields.map((key) => [key, locate(key)]));
    const convert = (mapping) => rows.map((row) =>
      Object.fromEntries(fields.map((key) => [key, row[mapping.get(key)]?.trim() ?? ''])));
    const submit = (mapping) => {
      const records = convert(mapping);
      const invalid = records.findIndex(({ expiration }) => expiration && !validDate(expiration));
      return invalid < 0 ? save(records) : 'Use YYYY-MM-DD for expiration in record ' + (invalid + 1) + '.';
    };
    const unusual = columns.some((column) => !fields.some((field) => normalize(field) === column));
    if (!unusual && new Set(columns).size === columns.length && required.every((key) => direct.get(key) >= 0)) {
      const failure = await submit(direct);
      if (failure) report(failure);
      return;
    }
    const signatures = 'inventory-import-mappings-v1';
    const signature = JSON.stringify([fields, columns]);
    let stored = [];
    try {
      const saved = JSON.parse(localStorage.getItem(signatures) ?? '[]');
      if (Array.isArray(saved)) stored = saved.filter((entry) => Array.isArray(entry) && entry.length === 2);
    } catch {  }
    const remembered = stored.find(([key]) => key === signature)?.[1];
    const suggested = fields.map((key) => {
      const index = remembered?.[key];
      return Number.isInteger(index) && index >= -1 && index < header.length ? index : locate(key, true);
    });
    const mappingFields = fields.map((key, index) => `<div class="csv-map-row"><label for="map-column-${index}">
      ${caption(key)}${required.includes(key) ? ' *' : ''}</label><select id="map-column-${index}" name="${key}" ${required.includes(key) ? 'required' : ''}>
      <option value="">${required.includes(key) ? 'Choose a column' : 'Skip'}</option>
      ${header.map((title, column) => '<option value="' + column + '"' +
        (suggested[index] === column ? ' selected' : '') + '>' +
        escape(title.trim() || '(blank heading)') + ' · ' + (column + 1) + '</option>').join('')}</select></div>`).join('');
    const example = header.slice(0, 8).map((title, index) => `<tr><th>${escape(title)}</th>
      ${rows.slice(0, 3).map((row) => '<td>' + escape(row[index].slice(0, 100)) + '</td>').join('')}</tr>`).join('');
    showForm(excel ? 'Map worksheet columns' : 'Map CSV columns', '<p>' + rows.length + ' records. Choose a column for each required field.</p>' +
      (remembered ? '<p class="muted">A saved mapping was applied. Review it before importing.</p>' : '') +
      '<div class="csv-mapping">' + mappingFields + '</div>' +
      '<label class="checkbox"><input type="checkbox" name="remember" ' + (remembered ? 'checked' : '') +
      '> Remember mapping for these headers</label>' +
      '<details class="csv-example"><summary>Preview first records</summary><table>' + example + '</table></details>', 'Import records', async (form) => {
      const indexes = new Map(fields.map((key) => [key, form.get(key) ? Number(form.get(key)) : -1]));
      const mapped = [...indexes.values()].filter((index) => index >= 0);
      if (new Set(mapped).size !== mapped.length) return 'Use a separate column for each field.';
      const failure = await submit(indexes);
      if (!failure && (remembered || form.has('remember'))) {
        const remaining = stored.filter(([key]) => key !== signature);
        if (form.has('remember')) remaining.unshift([signature, Object.fromEntries(indexes)]);
        try { localStorage.setItem(signatures, JSON.stringify(remaining.slice(0, 20))); }
        catch {  }
      }
      return failure;
    });
  } catch (failure) { report(failure.message); }
}
