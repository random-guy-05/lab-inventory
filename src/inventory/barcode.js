const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*';
const patterns = [
  0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064,
  0x109, 0x049, 0x148, 0x019, 0x118, 0x058, 0x00d, 0x10c, 0x04c, 0x01c,
  0x103, 0x043, 0x142, 0x013, 0x112, 0x052, 0x007, 0x106, 0x046, 0x016,
  0x181, 0x0c1, 0x1c0, 0x091, 0x190, 0x0d0, 0x085, 0x184, 0x0c4, 0x0a8,
  0x0a2, 0x08a, 0x02a, 0x094,
];

export function barcode(id) {
  const value = id.toUpperCase();
  if (!value || value.length > 80 || [...value].some((char) => char === '*' || !alphabet.includes(char))) return '';
  let x = 12;
  const bars = [];
  for (const char of '*' + value + '*') {
    const pattern = patterns[alphabet.indexOf(char)];
    for (let element = 0; element < 9; element++) {
      const width = pattern & (1 << (8 - element)) ? 3 : 1;
      if (element % 2 === 0) bars.push('<rect x="' + x + '" width="' + width + '" height="44"/>');
      x += width;
    }
    x++;
  }
  return '<svg role="img" aria-label="Code 39 barcode" viewBox="0 0 ' + (x + 11) + ' 44" ' +
    'xmlns="http://www.w3.org/2000/svg">' + bars.join('') + '</svg><code>' + value + '</code>';
}
