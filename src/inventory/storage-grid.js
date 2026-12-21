import { boxPositions } from '../workspace/workspace-data.js';

export function emptyPositions(box, samples) {
  const taken = new Set();
  for (const sample of samples) {
    if (sample.box === box.id) taken.add(sample.position);
  }
  return boxPositions(box).filter((position) => !taken.has(position));
}

export function changeGridAxis(box, samples, archived, { axis, operation, number }) {
  const rows = box.rows ?? 9;
  const columns = box.columns ?? 9;
  if (!['row', 'column'].includes(axis) || !['insert', 'delete'].includes(operation)) return { error: 'Choose a grid operation.' };
  const inserting = operation === 'insert';
  const size = axis === 'row' ? rows : columns;
  const delta = inserting ? 1 : -1;
  if (size + delta < 1 || size + delta > 26) return { error: 'A box needs between 1 and 26 rows and columns.' };
  if (!Number.isInteger(number) || number < 1 || number > size + (inserting ? 1 : 0)) {
    return { error: 'Choose a valid ' + axis + ' number.' };
  }
  const index = axis === 'row' ? 0 : 1;
  const coordinates = (position) => [position.charCodeAt(0) - 64, Number(position.slice(1))];
  if (!inserting && samples.some((item) => item.box === box.id && coordinates(item.position)[index] === number)) {
    return { error: 'Move the items out of this ' + axis + ' before deleting it.' };
  }
  const nextBox = { ...box, rows: rows + (index === 0 ? delta : 0), columns: columns + (index === 1 ? delta : 0) };
  const locations = new Set(boxPositions(box));
  const remap = (item, isArchived) => {
    if (item.box !== box.id || !locations.has(item.position)) return item;
    const cell = coordinates(item.position);
    if (!inserting && cell[index] === number) {
      return isArchived ? { ...item, positionRemoved: true } : item;
    }
    if (cell[index] < number || item.positionRemoved) return item;
    cell[index] += delta;
    return { ...item, position: String.fromCharCode(64 + cell[0]) + cell[1] };
  };
  return {
    box: nextBox,
    samples: samples.map((item) => remap(item, false)),
    archived: archived.map((item) => remap(item, true)),
  };
}

export function gridLabels(box) {
  const direction = box.axisDirection ?? 1;
  return {
    row: (index) => direction === 1 ? String.fromCharCode(65 + index) : String(index + 1),
    column: (index) => direction === 0 ? String.fromCharCode(65 + index) : String(index + 1),
  };
}

export function displayPosition(box, position) {
  const labels = gridLabels(box);
  const row = labels.row(position.charCodeAt(0) - 65);
  const column = labels.column(Number(position.slice(1)) - 1);
  return box.axisDirection === 2 ? row + ':' + column : row + column;
}
