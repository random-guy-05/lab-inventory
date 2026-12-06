// Card titles and empty-state headings name the subject. Keep the accompanying art decorative.
function image(path, width, height, className = 'art') {
  return `<img class="${className}" src="assets/${path}.webp" width="${width}" height="${height}" alt="" decoding="async">`;
}

export function spaceKind(space) {
  const name = (space.name || '').toLowerCase();
  if (/cold|freez|cryo/.test(name)) return 'cold';
  if (/storage|stock|warehouse/.test(name) && !/reagent/.test(name)) return 'storage';
  if (/office|desk|admin|qc prep/.test(name)) return 'office';
  return ['lab', 'office', 'storage', 'cold'].includes(space.art) ? space.art : 'lab';
}

export function spaceArt(space) {
  const name = space.name || '';
  const kind = spaceKind(space);
  let photo = { office: 'office', storage: 'supply-shelves', cold: 'cold-storage', lab: 'lab-workbench' }[kind];
  if (/qc prep/i.test(name)) photo = 'preparation';
  else if (kind === 'lab') {
    if (/analyt/i.test(name)) photo = 'analysis';
    else if (/process/i.test(name)) photo = 'sample-processing';
    else if (/reagent/i.test(name)) photo = 'reagents';
    else if (/wet lab/i.test(name)) photo = 'glassware';
  }
  return image('photos/' + photo, 920, 360);
}

export function instrumentKind(item) {
  const text = ((item.name || '') + ' ' + (item.model || '')).toLowerCase();
  const rules = [
    ['cytometer', /cytomet|facs/], ['bioanalyzer', /bioanaly|tapestation|electrophor/],
    ['cycler', /cycler|pcr|qpcr/], ['centrifuge', /centrifug/], ['autoclave', /autoclav|steril/],
    ['spectro', /spectro|nanodrop/], ['microscope', /microscop|confocal|imaging/], ['plate', /plate reader|microplate|synergy/],
  ];
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? 'generic';
}

export function instrumentArt(item) {
  const kind = instrumentKind(item);
  return kind === 'generic' ? image('photos/lab-workbench', 920, 360) : image('instruments/' + kind, 800, 500);
}

export function freezerArt() {
  return image('instruments/freezer', 800, 375);
}

export function brandMark(size = 32, variant = 'light') {
  const accent = variant === 'dark' ? '#34d399' : '#10b981';
  return `<svg class="brand-mark" width="${size}" height="${size}" style="width:${size}px;height:${size}px" viewBox="0 0 64 64" aria-hidden="true">` +
    `<circle cx="18.5" cy="18.5" r="10.8" fill="${accent}"/>` +
    `<circle cx="45.5" cy="18.5" r="9.1" fill="none" stroke="currentColor" stroke-width="3.4"/>` +
    `<circle cx="18.5" cy="45.5" r="9.1" fill="none" stroke="currentColor" stroke-width="3.4"/>` +
    `<circle cx="45.5" cy="45.5" r="10.8" fill="currentColor"/></svg>`;
}

export function emptyArt(kind = 'document') {
  const subject = { activity: 'activity', freezer: 'freezer', supplies: 'supplies', instrument: 'microscope' }[kind] ?? 'document';
  return image('empty/' + subject, 380, 300, 'empty-art');
}
