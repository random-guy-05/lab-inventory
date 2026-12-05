// Vector illustrations drawn for this app. Every function returns an inline SVG string,
// so artwork stays sharp at any size and needs no image files.

let uid = 0;
const next = (prefix) => prefix + '-' + (++uid);

const palettes = {
  blue: { bg: '#e8eefd', bg2: '#d7e1fb', wall: '#f3f6fe', accent: '#3d63e6', soft: '#c5d2f6' },
  teal: { bg: '#e3f4f1', bg2: '#cbe9e3', wall: '#f1faf8', accent: '#1f9e8f', soft: '#b5ddd5' },
  violet: { bg: '#eeebfc', bg2: '#ddd6f8', wall: '#f7f5fe', accent: '#6a54d8', soft: '#cdc4f2' },
  sand: { bg: '#fbf2e3', bg2: '#f3e2c6', wall: '#fdf8ef', accent: '#d08a1e', soft: '#ecd5ad' },
};
const ink = '#14216b';
const steel = '#c9d1e6';
const white = '#ffffff';

function hash(text = '') {
  let value = 0;
  for (const char of String(text)) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}
const paletteFor = (seed) => palettes[Object.keys(palettes)[hash(seed) % 4]];

function frame(width, height, palette, body, label = '') {
  const id = next('art');
  return `<svg class="art" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}" ${label ? '' : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.bg}"/><stop offset="1" stop-color="${palette.bg2}"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#${id})"/>${body}</svg>`;
}

/* ---------- Space banners (400 × 150) ---------- */

function labScene(p) {
  const tubes = ['#ef6f6c', '#f2b441', p.accent, '#2bb5a8', '#8c7ae6', '#ef6f6c'];
  return `
  <rect x="318" y="20" width="58" height="58" rx="4" fill="${p.wall}" stroke="${p.soft}" stroke-width="2"/>
  <path d="M347 20v58M318 49h58" stroke="${p.soft}" stroke-width="2"/>
  <rect x="34" y="52" width="120" height="5" rx="2" fill="${ink}" opacity=".85"/>
  <rect x="42" y="30" width="14" height="22" rx="3" fill="${white}"/><rect x="45" y="25" width="8" height="6" rx="1.5" fill="${p.accent}"/>
  <rect x="42" y="40" width="14" height="6" fill="${p.soft}"/>
  <rect x="62" y="36" width="12" height="16" rx="3" fill="#f2b441"/><rect x="65" y="31" width="6" height="6" rx="1.5" fill="${ink}"/>
  <rect x="80" y="26" width="16" height="26" rx="3" fill="${white}"/><rect x="83" y="21" width="10" height="6" rx="1.5" fill="#ef6f6c"/>
  <rect x="80" y="38" width="16" height="7" fill="#ffd9d8"/>
  <rect x="102" y="34" width="12" height="18" rx="3" fill="#2bb5a8" opacity=".85"/><rect x="105" y="29" width="6" height="6" rx="1.5" fill="${ink}"/>
  <rect x="120" y="30" width="14" height="22" rx="3" fill="${white}"/><rect x="123" y="25" width="8" height="6" rx="1.5" fill="#8c7ae6"/>
  <rect x="0" y="104" width="400" height="46" fill="${white}" opacity=".7"/>
  <rect x="0" y="98" width="400" height="8" fill="${ink}" opacity=".9"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${12 + i * 66}" y="112" width="58" height="34" rx="3" fill="none" stroke="${p.soft}" stroke-width="2"/><rect x="${36 + i * 66}" y="118" width="10" height="3" rx="1.5" fill="${p.soft}"/>`).join('')}
  <path d="M84 62h12v12l15 21q2 3-2 3H71q-4 0-2-3l15-21z" fill="${white}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M74.6 87h30.8l5.6 8q2 3-2 3H71q-4 0-2-3z" fill="${p.accent}" opacity=".85"/>
  <rect x="82" y="58" width="16" height="5" rx="2" fill="${ink}"/>
  <path d="M122 70h28v24a4 4 0 0 1-4 4h-20a4 4 0 0 1-4-4z" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
  <path d="M124.4 82h23.2v12a2 2 0 0 1-2 2h-19.2a2 2 0 0 1-2-2z" fill="#2bb5a8" opacity=".8"/>
  <path d="M128 76h6M128 82h4" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
  ${tubes.map((color, i) => `<rect x="${172 + i * 11}" y="62" width="7" height="30" rx="3.5" fill="${white}" stroke="${ink}" stroke-width="1.6"/><rect x="${172.8 + i * 11}" y="${74 + (i % 3) * 3}" width="5.4" height="${16 - (i % 3) * 3}" rx="2.7" fill="${color}"/><rect x="${171 + i * 11}" y="58" width="9" height="5" rx="1.5" fill="${color}"/>`).join('')}
  <rect x="164" y="84" width="76" height="14" rx="3" fill="${p.accent}"/>
  <rect x="164" y="84" width="76" height="4" rx="2" fill="${white}" opacity=".25"/>
  <rect x="268" y="92" width="48" height="6" rx="3" fill="${ink}"/>
  <path d="M305 92V58a8 8 0 0 0-8-8h-6" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
  <g transform="rotate(-24 286 58)"><rect x="281" y="40" width="11" height="32" rx="3" fill="${white}" stroke="${ink}" stroke-width="2.4"/><rect x="282.5" y="31" width="8" height="10" rx="2" fill="${ink}"/></g>
  <rect x="274" y="78" width="30" height="4" rx="2" fill="${p.accent}"/>
  <rect x="289" y="68" width="5" height="9" rx="1.5" fill="${ink}"/>`;
}

function officeScene(p) {
  const binders = [p.accent, '#f2b441', '#ef6f6c', '#2bb5a8', p.soft, '#8c7ae6'];
  return `
  <rect x="34" y="18" width="92" height="56" rx="4" fill="${p.wall}" stroke="${p.soft}" stroke-width="2"/>
  <path d="M46 60l16-14 12 9 18-20 22 15" fill="none" stroke="${p.accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="114" cy="30" r="5" fill="#f2b441"/>
  <rect x="290" y="22" width="86" height="128" rx="3" fill="${white}" opacity=".85"/>
  <rect x="290" y="22" width="86" height="128" rx="3" fill="none" stroke="${ink}" stroke-width="2.4"/>
  <path d="M290 62h86M290 102h86" stroke="${ink}" stroke-width="2.4"/>
  ${binders.map((color, i) => `<rect x="${298 + i * 12}" y="${30 + (i % 2) * 4}" width="9" height="${30 - (i % 2) * 4}" rx="1.5" fill="${color}"/>`).join('')}
  ${binders.slice(0, 4).map((color, i) => `<rect x="${300 + i * 13}" y="70" width="10" height="30" rx="1.5" fill="${color}" ${i === 3 ? 'transform="rotate(12 305 100)"' : ''}/>`).join('')}
  <rect x="300" y="128" width="26" height="20" rx="2" fill="${p.soft}"/><rect x="332" y="120" width="34" height="28" rx="2" fill="#f3e2c6"/>
  <rect x="0" y="100" width="270" height="7" rx="2" fill="${ink}" opacity=".9"/>
  <rect x="18" y="107" width="6" height="43" fill="${ink}" opacity=".8"/><rect x="246" y="107" width="6" height="43" fill="${ink}" opacity=".8"/>
  <rect x="190" y="107" width="56" height="40" rx="2" fill="${white}" opacity=".9" stroke="${ink}" stroke-width="2"/>
  <path d="M190 127h56" stroke="${ink}" stroke-width="2"/><rect x="212" y="114" width="12" height="3" rx="1.5" fill="${ink}"/><rect x="212" y="134" width="12" height="3" rx="1.5" fill="${ink}"/>
  <rect x="52" y="44" width="76" height="48" rx="4" fill="${ink}"/>
  <rect x="56" y="48" width="68" height="40" rx="2" fill="${white}"/>
  <rect x="62" y="70" width="8" height="14" rx="1" fill="${p.accent}"/><rect x="74" y="62" width="8" height="22" rx="1" fill="${p.accent}"/><rect x="86" y="66" width="8" height="18" rx="1" fill="${p.soft}"/><rect x="98" y="56" width="8" height="28" rx="1" fill="${p.accent}"/><rect x="110" y="64" width="8" height="20" rx="1" fill="${p.soft}"/>
  <rect x="62" y="53" width="26" height="3" rx="1.5" fill="${ink}" opacity=".5"/>
  <path d="M86 92h8l3 8H83z" fill="${ink}"/>
  <rect x="140" y="56" width="52" height="36" rx="4" fill="${ink}"/>
  <rect x="144" y="60" width="44" height="28" rx="2" fill="${white}"/>
  ${[0, 1, 2, 3].map((i) => `<rect x="149" y="${65 + i * 5.5}" width="${30 - (i % 2) * 10}" height="2.5" rx="1.2" fill="${i ? p.soft : p.accent}"/>`).join('')}
  <path d="M162 92h8l3 8h-14z" fill="${ink}"/>
  <path d="M120 98h20" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
  <rect x="222" y="86" width="16" height="14" rx="2" fill="${white}" stroke="${ink}" stroke-width="2"/><path d="M238 90h4a3 3 0 0 1 0 6h-4" fill="none" stroke="${ink}" stroke-width="2"/>
  <path d="M262 100l-4-20h20l-4 20z" fill="${p.accent}"/>
  <path d="M268 80c-8-10-14-14-20-12 4 6 10 10 20 12zM268 80c2-14 8-22 16-24-1 10-6 18-16 24zM268 80c-2-12-8-20-14-26 6 0 14 12 14 26z" fill="#2bb5a8"/>`;
}

function storageScene(p) {
  const shelf = (x) => `
    <rect x="${x}" y="18" width="7" height="132" fill="${ink}"/><rect x="${x + 147}" y="18" width="7" height="132" fill="${ink}"/>
    ${[52, 94, 136].map((y) => `<rect x="${x}" y="${y}" width="154" height="6" fill="${ink}"/>`).join('')}`;
  const box = (x, y, w, h, fill, label = true) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="2" fill="${fill}"/>
    <rect x="${x}" y="${y - h}" width="${w}" height="${Math.min(6, h / 4)}" rx="2" fill="${white}" opacity=".3"/>
    ${label ? `<rect x="${x + w / 2 - 8}" y="${y - h / 2 - 4}" width="16" height="9" rx="1.5" fill="${white}"/>` : ''}`;
  const card = '#e7c48e';
  return `
  <rect x="0" y="140" width="400" height="10" fill="${white}" opacity=".6"/>
  ${shelf(30)}${shelf(216)}
  ${box(42, 52, 40, 26, card)}${box(86, 52, 30, 20, card)}${box(120, 52, 50, 30, p.accent, false)}
  <rect x="128" y="30" width="34" height="4" rx="2" fill="${white}" opacity=".6"/>
  ${box(42, 94, 56, 28, p.soft, false)}${box(102, 94, 36, 32, card)}${box(142, 94, 34, 22, card)}
  ${box(42, 136, 34, 30, card)}${box(80, 136, 44, 24, '#2bb5a8', false)}${box(128, 136, 48, 32, card)}
  ${box(228, 52, 34, 28, card)}${box(266, 52, 44, 22, '#f2b441', false)}${box(314, 52, 40, 30, card)}
  ${box(228, 94, 46, 24, card)}${box(278, 94, 34, 32, p.accent, false)}${box(316, 94, 38, 26, card)}
  ${box(228, 136, 60, 30, p.soft, false)}${box(292, 136, 30, 22, card)}${box(326, 136, 28, 34, card)}
  <path d="M112 30v-6M100 30h24" stroke="none"/>`;
}

function coldScene(p) {
  const freezer = (x, color, temp) => `
    <rect x="${x}" y="22" width="78" height="122" rx="6" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <rect x="${x}" y="22" width="78" height="22" rx="6" fill="${ink}"/>
    <rect x="${x}" y="36" width="78" height="8" fill="${ink}"/>
    <rect x="${x + 8}" y="28" width="30" height="11" rx="2" fill="#0d1650"/>
    <text x="${x + 23}" y="36.5" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="8" font-weight="700" fill="#7ff0d8">${temp}</text>
    <circle cx="${x + 66}" cy="33" r="3" fill="${color}"/>
    <rect x="${x + 64}" y="62" width="5" height="40" rx="2.5" fill="${steel}" stroke="${ink}" stroke-width="1.6"/>
    <path d="M${x + 10} 136h58" stroke="${p.soft}" stroke-width="3" stroke-linecap="round"/>
    <path d="M${x + 12} 56l6 6M${x + 18} 56l-6 6M${x + 15} 54v10" stroke="${p.soft}" stroke-width="1.6" stroke-linecap="round"/>`;
  return `
  <rect x="0" y="140" width="400" height="10" fill="${white}" opacity=".6"/>
  ${freezer(28, '#2bb5a8', '−80°')}${freezer(118, '#2bb5a8', '−80°')}${freezer(208, '#f2b441', '−20°')}
  <ellipse cx="338" cy="58" rx="28" ry="8" fill="${steel}" stroke="${ink}" stroke-width="2.4"/>
  <path d="M310 58v76a28 8 0 0 0 56 0V58" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
  <ellipse cx="338" cy="58" rx="28" ry="8" fill="${steel}" stroke="${ink}" stroke-width="2.4"/>
  <rect x="330" y="40" width="16" height="14" rx="2" fill="${ink}"/>
  <path d="M322 40c0-8 32-8 32 0" fill="none" stroke="${ink}" stroke-width="3"/>
  <rect x="318" y="84" width="40" height="18" rx="2" fill="${p.accent}"/>
  <text x="338" y="96" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="8" font-weight="700" fill="${white}">LN₂</text>`;
}

export function spaceKind(space) {
  const name = (space.name || '').toLowerCase();
  if (/cold|freez|cryo/.test(name)) return 'cold';
  if (/storage|stock|warehouse/.test(name) && !/reagent/.test(name)) return 'storage';
  if (/office|desk|admin|qc prep/.test(name)) return 'office';
  return ['lab', 'office', 'storage', 'cold'].includes(space.art) ? space.art : 'lab';
}

export function spaceArt(space) {
  const p = paletteFor(space.name);
  const scene = { lab: labScene, office: officeScene, storage: storageScene, cold: coldScene }[spaceKind(space)];
  return frame(400, 150, p, scene(p));
}

/* ---------- Instruments (240 × 150) ---------- */

const shadow = (cx, w) => `<ellipse cx="${cx}" cy="132" rx="${w}" ry="5" fill="${ink}" opacity=".1"/>`;
const screen = (x, y, w, h, p) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#0d1650"/>
  <path d="M${x + 5} ${y + h - 6}l${w * 0.2} -${h * 0.35} ${w * 0.18} ${h * 0.18} ${w * 0.22} -${h * 0.4} ${w * 0.2} ${h * 0.22}" fill="none" stroke="#7ff0d8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="${x + 5}" y="${y + 4}" width="${w * 0.35}" height="2.5" rx="1.2" fill="${p.soft}" opacity=".7"/>`;
const vents = (x, y, n, gap = 5, len = 18) => Array.from({ length: n }, (_, i) =>
  `<path d="M${x} ${y + i * gap}h${len}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>`).join('');
const body = (x, y, w, h, r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${white}" stroke="${ink}" stroke-width="2.4"/>`;

const instruments = {
  cytometer: (p) => `${shadow(120, 86)}
    ${body(38, 52, 164, 78)}
    <path d="M38 70h164" stroke="${ink}" stroke-width="2"/>
    <path d="M60 52l12-18h96l12 18" fill="${steel}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    ${screen(52, 80, 62, 38, p)}
    <rect x="132" y="80" width="56" height="38" rx="4" fill="${p.bg}" stroke="${ink}" stroke-width="1.6"/>
    <rect x="152" y="18" width="10" height="20" rx="2" fill="${white}" stroke="${ink}" stroke-width="2"/>
    <rect x="153.5" y="26" width="7" height="10" rx="1.5" fill="${p.accent}"/>
    <circle cx="142" cy="60" r="3" fill="#2bb5a8"/><circle cx="152" cy="60" r="3" fill="${p.accent}"/><circle cx="162" cy="60" r="3" fill="#f2b441"/>
    ${vents(140, 88, 5, 6, 40)}`,
  bioanalyzer: (p) => `${shadow(120, 64)}
    ${body(62, 66, 116, 62)}
    <path d="M66 66l10-28h88l10 28" fill="${steel}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="96" y="42" width="48" height="18" rx="2" fill="${white}" stroke="${ink}" stroke-width="1.6"/>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<circle cx="${108 + c * 12}" cy="${46.5 + r * 3.6}" r="1.3" fill="${p.accent}"/>`).join('')).join('')}
    <rect x="76" y="80" width="40" height="8" rx="4" fill="${p.accent}"/>
    <circle cx="160" cy="84" r="5" fill="#2bb5a8"/>
    ${vents(76, 100, 4, 6, 88)}`,
  cycler: (p) => `${shadow(120, 70)}
    ${body(56, 60, 128, 70)}
    <path d="M60 60l8-30h104l8 30" fill="${steel}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="98" y="38" width="44" height="6" rx="3" fill="${ink}" opacity=".7"/>
    ${screen(68, 72, 58, 40, p)}
    ${vents(138, 76, 7, 5, 34)}
    <circle cx="160" cy="118" r="3" fill="#2bb5a8"/>`,
  centrifuge: (p) => `${shadow(120, 66)}
    ${body(58, 50, 124, 80)}
    <ellipse cx="120" cy="50" rx="62" ry="13" fill="${steel}" stroke="${ink}" stroke-width="2.4"/>
    <ellipse cx="120" cy="47" rx="40" ry="7" fill="${white}" stroke="${ink}" stroke-width="2"/>
    <ellipse cx="120" cy="46" rx="16" ry="3" fill="${p.accent}"/>
    ${screen(72, 72, 52, 26, p)}
    <circle cx="146" cy="85" r="10" fill="${p.bg}" stroke="${ink}" stroke-width="2"/><path d="M146 79v6" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
    <rect x="166" y="80" width="8" height="10" rx="2" fill="#ef6f6c"/>
    ${vents(72, 110, 3, 6, 96)}`,
  autoclave: (p) => `${shadow(120, 72)}
    ${body(52, 24, 136, 106, 10)}
    <rect x="52" y="24" width="136" height="20" rx="10" fill="${steel}" stroke="${ink}" stroke-width="2.4"/>
    <rect x="52" y="34" width="136" height="10" fill="${steel}"/><path d="M52 44h136" stroke="${ink}" stroke-width="2.4"/>
    <circle cx="110" cy="86" r="32" fill="${p.bg}" stroke="${ink}" stroke-width="2.4"/>
    <circle cx="110" cy="86" r="22" fill="${white}" stroke="${ink}" stroke-width="2"/>
    <path d="M110 64v-6M110 114v-6" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="138" y="80" width="26" height="8" rx="4" fill="${ink}"/>
    <circle cx="168" cy="62" r="10" fill="${white}" stroke="${ink}" stroke-width="2"/><path d="M168 62l5-4" stroke="#ef6f6c" stroke-width="2" stroke-linecap="round"/>
    <rect x="66" y="30" width="30" height="8" rx="2" fill="#0d1650"/><circle cx="174" cy="34" r="3" fill="#2bb5a8"/>`,
  spectro: (p) => `${shadow(120, 60)}
    <path d="M70 128h80l6-18H64z" fill="${white}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="70" y="72" width="22" height="40" rx="4" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <path d="M81 72V54a6 6 0 0 1 6-6h28" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>
    <rect x="108" y="44" width="16" height="10" rx="3" fill="${p.accent}"/>
    <circle cx="116" cy="106" r="6" fill="${steel}" stroke="${ink}" stroke-width="2"/><circle cx="116" cy="106" r="2" fill="${p.accent}"/>
    <path d="M150 112l18-58h34l-14 58z" fill="#0d1650" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M166 96l8-14 6 6 8-16" fill="none" stroke="#7ff0d8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="156" y="110" width="40" height="18" rx="3" fill="${white}" stroke="${ink}" stroke-width="2.4"/>`,
  microscope: (p) => `${shadow(120, 76)}
    <rect x="70" y="118" width="80" height="12" rx="4" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <path d="M132 118V52a12 12 0 0 0-12-12h-12" fill="none" stroke="${ink}" stroke-width="12" stroke-linecap="round"/>
    <path d="M132 118V52a12 12 0 0 0-12-12h-12" fill="none" stroke="${white}" stroke-width="6" stroke-linecap="round"/>
    <rect x="86" y="88" width="44" height="7" rx="2" fill="${steel}" stroke="${ink}" stroke-width="2"/>
    <rect x="98" y="58" width="16" height="28" rx="3" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <rect x="102" y="76" width="8" height="10" rx="2" fill="${ink}"/>
    <g transform="rotate(-28 104 40)"><rect x="96" y="20" width="14" height="24" rx="3" fill="${white}" stroke="${ink}" stroke-width="2.4"/><rect x="97.5" y="12" width="11" height="9" rx="2" fill="${ink}"/></g>
    <rect x="150" y="70" width="58" height="60" rx="6" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <rect x="160" y="80" width="38" height="10" rx="2" fill="#0d1650"/>
    <path d="M132 100h18" stroke="${p.accent}" stroke-width="4"/>
    <circle cx="168" cy="110" r="4" fill="${p.accent}"/><circle cx="180" cy="110" r="4" fill="#2bb5a8"/><circle cx="192" cy="110" r="4" fill="#ef6f6c"/>
    <circle cx="146" cy="104" r="6" fill="${steel}" stroke="${ink}" stroke-width="2"/>`,
  plate: (p) => `${shadow(120, 80)}
    ${body(48, 40, 144, 80)}
    <path d="M48 58h144" stroke="${ink}" stroke-width="2"/>
    ${screen(140, 66, 40, 26, p)}
    <rect x="60" y="92" width="72" height="10" rx="2" fill="${steel}" stroke="${ink}" stroke-width="2"/>
    <path d="M56 112h80l8 14H48z" fill="${white}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
    ${[0, 1, 2].map((r) => Array.from({ length: 8 }, (_, c) => `<circle cx="${66 + c * 9.5 - r * 1.4}" cy="${116 + r * 3.4}" r="1.5" fill="${(r + c) % 3 ? p.accent : '#2bb5a8'}"/>`).join('')).join('')}
    <circle cx="64" cy="49" r="3" fill="#2bb5a8"/><rect x="74" y="47" width="40" height="4" rx="2" fill="${p.soft}"/>
    ${vents(140, 102, 2, 6, 40)}`,
  generic: (p) => `${shadow(120, 70)}
    ${body(54, 44, 132, 86)}
    ${screen(68, 58, 64, 40, p)}
    <circle cx="160" cy="70" r="11" fill="${p.bg}" stroke="${ink}" stroke-width="2"/><path d="M160 63v7" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="152" cy="94" r="3" fill="#2bb5a8"/><circle cx="162" cy="94" r="3" fill="${p.accent}"/><circle cx="172" cy="94" r="3" fill="#f2b441"/>
    ${vents(68, 108, 3, 6, 104)}`,
};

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
  const p = paletteFor(item.name);
  return frame(240, 150, p, instruments[instrumentKind(item)](p));
}

/* ---------- Freezer (320 × 150) ---------- */

export function freezerArt(entry) {
  const p = paletteFor(entry.name + 'freezer');
  const temp = /−20|-20/.test(entry.description || '') ? '−20°' : /4 ?°|fridge/i.test(entry.description || '') ? '4°' : '−80°';
  return frame(320, 150, p, `
    <rect x="0" y="138" width="320" height="12" fill="${white}" opacity=".6"/>
    <ellipse cx="160" cy="138" rx="58" ry="5" fill="${ink}" opacity=".12"/>
    <rect x="112" y="14" width="96" height="124" rx="8" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
    <rect x="112" y="14" width="96" height="26" rx="8" fill="${ink}"/><rect x="112" y="30" width="96" height="10" fill="${ink}"/>
    <rect x="122" y="21" width="38" height="13" rx="2" fill="#0d1650"/>
    <text x="141" y="31" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="9.5" font-weight="700" fill="#7ff0d8">${temp}</text>
    <circle cx="196" cy="27" r="3.5" fill="#2bb5a8"/>
    <rect x="190" y="62" width="6" height="44" rx="3" fill="${steel}" stroke="${ink}" stroke-width="1.6"/>
    <path d="M124 124h58" stroke="${p.soft}" stroke-width="3" stroke-linecap="round"/>
    <path d="M128 52l7 7M135 52l-7 7M131.5 50v11" stroke="${p.soft}" stroke-width="1.8" stroke-linecap="round"/>
    <g opacity=".9">
      <rect x="40" y="96" width="50" height="42" rx="3" fill="${white}" stroke="${ink}" stroke-width="2"/>
      ${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<circle cx="${51 + c * 9.5}" cy="${106 + r * 10}" r="3" fill="${(r * 4 + c) % 5 ? p.accent : '#f2b441'}" opacity="${(r * 4 + c) % 3 ? 1 : .35}"/>`).join('')).join('')}
      <rect x="230" y="78" width="50" height="60" rx="3" fill="${white}" stroke="${ink}" stroke-width="2"/>
      <path d="M230 98h50M230 118h50" stroke="${ink}" stroke-width="2"/>
      <rect x="238" y="84" width="16" height="9" rx="1.5" fill="${p.soft}"/><rect x="238" y="104" width="16" height="9" rx="1.5" fill="${p.accent}"/><rect x="238" y="124" width="16" height="9" rx="1.5" fill="${p.soft}"/>
    </g>`);
}

/* ---------- Brand mark and empty states ---------- */

export function brandMark(size = 32) {
  const id = next('mark');
  return `<svg class="brand-mark" width="${size}" height="${size}" style="width:${size}px;height:${size}px;flex:0 0 ${size}px" viewBox="0 0 32 32" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b7bff"/><stop offset="1" stop-color="#2c3fd6"/></linearGradient></defs>
    <rect width="32" height="32" rx="8" fill="url(#${id})"/>
    <rect x="6.5" y="6.5" width="19" height="19" rx="4" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
    ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      const lit = r === 1 && c === 2;
      const empty = (r === 2 && c === 2) || (r === 0 && c === 1);
      return `<circle cx="${11 + c * 5}" cy="${11 + r * 5}" r="1.9" fill="${lit ? '#7ff0d8' : '#fff'}" opacity="${empty ? .35 : 1}"/>`;
    }).join('')).join('')}
  </svg>`;
}

export function emptyArt(kind = 'document') {
  const p = palettes.blue;
  const glyphs = {
    activity: `<circle cx="60" cy="46" r="22" fill="${white}" stroke="${ink}" stroke-width="2.4"/><path d="M60 34v12l8 6" fill="none" stroke="${p.accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
    freezer: `<rect x="42" y="16" width="36" height="56" rx="4" fill="${white}" stroke="${ink}" stroke-width="2.4"/><path d="M42 36h36" stroke="${ink}" stroke-width="2.4"/>
       <path d="M71 23v7M71 42v10" stroke="${p.accent}" stroke-width="3" stroke-linecap="round"/><circle cx="54" cy="26" r="2.5" fill="${p.soft}"/>`,
    supplies: `<path d="M36 34l24-12 24 12v26L60 72 36 60z" fill="${white}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
       <path d="M36 34l24 12 24-12M60 46v26" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/><path d="M48 28l24 12" stroke="${p.accent}" stroke-width="3" stroke-linecap="round"/>`,
    instrument: `<path d="M44 70h32M52 70v-9M47 60h22a5 5 0 0 0 5-5v-9" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
       <rect x="52" y="18" width="12" height="26" rx="2" fill="${white}" stroke="${ink}" stroke-width="2.4" transform="rotate(-20 58 31)"/>
       <circle cx="74" cy="46" r="5" fill="${p.accent}"/>`,
  };
  const glyph = glyphs[kind] ?? `<rect x="40" y="18" width="40" height="52" rx="4" fill="${white}" stroke="${ink}" stroke-width="2.4"/>
       <path d="M48 32h24M48 40h24M48 48h14" stroke="${p.soft}" stroke-width="3" stroke-linecap="round"/>
       <circle cx="76" cy="62" r="11" fill="${p.accent}"/><path d="M71 62l3.5 3.5L81 59" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="empty-art" viewBox="0 0 120 92" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="60" cy="80" rx="44" ry="6" fill="${p.bg2}"/><circle cx="60" cy="44" r="38" fill="${p.bg}"/>${glyph}</svg>`;
}
