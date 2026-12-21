import { itemTypeFields } from './sample-types.js';
import { displayPosition } from './storage-grid.js';

export function sampleLocation(sample, path) {
  const box = path.at(-1);
  return [...path.map((item) => item.name), displayPosition(box, sample.position)].join(' › ');
}

// Build once per search dialog. Typing only filters the prepared text.
export function sampleSearch({ samples, itemTypes = [] }, fields, path) {
  const boxes = new Map();
  const index = samples.map((sample) => {
    if (!boxes.has(sample.box)) boxes.set(sample.box, path(sample.box));
    const parents = boxes.get(sample.box);
    const location = sampleLocation(sample, parents);
    const text = [
      sample.id, ...fields.map((field) => sample[field]), location,
      ...Object.entries(sample.metadata ?? {}).flat(),
      ...Object.entries(sample.customFields ?? {}).flat(),
      ...itemTypeFields(itemTypes, sample.type).map((field) => field.label),
    ].filter(Boolean).join(' ').toLowerCase();
    return { sample, location, freezer: parents[0].id, text };
  });

  return (query, scope, type) => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return index.filter((item) =>
      (scope === 'all' || item.freezer === scope) &&
      (!type || item.sample.type === type) &&
      terms.every((term) => item.text.includes(term))
    );
  };
}
