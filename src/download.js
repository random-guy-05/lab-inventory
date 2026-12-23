import { csvCell } from './inventory/csv.js';

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(name, rows) {
  const text = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  download(name, text, 'text/csv');
}

export function downloadHtml(title, fallback, html) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  download((slug || fallback) + '.html', html, 'text/html');
}
