export const inventoryFileTypes = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

let library;
function sheetJs() {
  if (!library) library = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../../vendor/xlsx.mini.min.js', import.meta.url).href;
    script.onload = () => globalThis.XLSX ? resolve(globalThis.XLSX) : reject(Error('Excel support could not be loaded.'));
    script.onerror = () => reject(Error('Excel support could not be loaded.'));
    document.head.append(script);
  }).catch((error) => { library = undefined; throw error; });
  return library;
}

function validateArchive(buffer) {
  const zip = new DataView(buffer);
  let end = zip.byteLength - 22;
  while (end >= Math.max(0, zip.byteLength - 65_557) &&
    (zip.getUint32(end, true) !== 0x06054b50 || end + 22 + zip.getUint16(end + 20, true) !== zip.byteLength)) end--;
  if (end < Math.max(0, zip.byteLength - 65_557)) throw Error('Choose a valid .xlsx workbook.');
  const count = zip.getUint16(end + 10, true);
  const offset = zip.getUint32(end + 16, true);
  if (count > 500 || offset >= end) throw Error('The workbook is too complex to import.');
  let cursor = offset;
  let totalSize = 0;
  for (let entry = 0; entry < count; entry++) {
    if (cursor + 46 > end || zip.getUint32(cursor, true) !== 0x02014b50) throw Error('Choose a valid .xlsx workbook.');
    totalSize += zip.getUint32(cursor + 24, true);
    if (totalSize > 40 * 1024 * 1024) throw Error('The uncompressed workbook is over 40 MB.');
    cursor += 46 + zip.getUint16(cursor + 28, true) + zip.getUint16(cursor + 30, true) + zip.getUint16(cursor + 32, true);
  }
  if (cursor > end) throw Error('Choose a valid .xlsx workbook.');
}

export async function readSpreadsheet(file) {
  const buffer = await file.arrayBuffer();
  validateArchive(buffer);
  const XLSX = await sheetJs();
  const book = XLSX.read(buffer, { type: 'array', cellDates: true, sheetRows: 25_002, sheets: 0 });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) throw Error('The first worksheet has no inventory records.');
  const range = XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref']);
  if (range.e.r - range.s.r > 25_000 || range.e.c - range.s.c >= 200) throw Error('Use up to 25,000 records and 200 columns.');
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false }).map((row) =>
    row.map((value) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : String(value)));
}

export async function downloadWorkbook(name, rows) {
  const XLSX = await sheetJs();
  const book = XLSX.utils.book_new();
  const items = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(book, items, 'Inventory');
  XLSX.writeFile(book, name, { compression: true });
}
