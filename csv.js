export function readCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;
  const finishField = () => {
    row.push(field);
    field = '';
    closedQuote = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some((value) => value !== '')) rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = false;
        closedQuote = true;
      }
      continue;
    }
    if (char === ',') finishField();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      finishRow();
    } else if (closedQuote) throw Error('Unexpected text after a quoted CSV field.');
    else if (char === '"') {
      if (field) throw Error('Unexpected quote inside a CSV field.');
      quoted = true;
    } else field += char;
  }
  if (quoted) throw Error('A quoted CSV field is missing its closing quote.');
  finishRow();
  return rows;
}

export function csvCell(value) {
  const text = String(value ?? '');
  // Neutralize formula prefixes when a spreadsheet opens the file.
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
