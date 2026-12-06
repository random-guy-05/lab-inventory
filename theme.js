// Light and dark themes. Dark mode is derived from the light stylesheet when the page loads,
// so every screen is covered without a second hand-maintained palette.
(() => {
  const key = 'lab-inventory-theme';
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');
  const read = () => { try { return localStorage.getItem(key) || 'system'; } catch { return 'system'; } };
  const apply = () => {
    const choice = read();
    root.dataset.themeChoice = choice;
    root.dataset.theme = choice === 'system' ? (media.matches ? 'dark' : 'light') : choice;
  };

  // Elements that are dark in both themes keep their colors.
  const keep = /\.rail|auth-showcase|preview-|\.chip-|brand-mark|auth-points|#notice/;
  const custom = { '--line': 'border', '--muted': 'text', '--panel': 'background', '--blue': 'text' };

  function hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function rgb([h, s, l]) {
    if (!s) return [l, l, l].map((v) => Math.round(v * 255));
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
  }
  function shift(color, role) {
    const parts = color.match(/[\d.]+/g)?.map(Number);
    if (!parts || parts.length < 3) return color;
    const alpha = parts.length > 3 ? parts[3] : 1;
    let [h, s, l] = hsl(parts.slice(0, 3));
    if (role === 'background') {
      if (l >= .94) { l = .085 + (l - .94) * .75; s *= .55; }        // page and card surfaces; white becomes the raised surface
      else if (l >= .8) { l = .15 + (1 - l) * .35; s *= .7; }         // tinted panels, pills, hovers
      else return color;                                              // accents and already-dark fills stay as they are
    } else if (role === 'border') {
      if (l >= .78) { l = .2 + (1 - l) * .45; s *= .5; } else return color;
    } else if (role === 'text') {
      if (l < .5) l = Math.min(.93, 1 - l * .85); else return color;
    } else return color;
    const [r, g, b] = rgb([h, s, l]);
    return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  }
  const named = { white: 'rgb(255, 255, 255)', black: 'rgb(0, 0, 0)' };
  function toRgb(token) {
    if (named[token]) return named[token];
    if (!token.startsWith('#')) return token;
    let hex = token.slice(1);
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join('');
    const [r, g, b, a] = [0, 2, 4, 6].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Number.isNaN(a) ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
  }
  const colorToken = /rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b|\b(?:white|black)\b/g;
  const mapColors = (value, role) => value.replace(colorToken, (match) => shift(toRgb(match), role));
  const roles = [
    ['color', 'text'], ['caret-color', 'text'], ['text-decoration-color', 'text'], ['fill', 'text'],
    ['background', 'background'], ['background-color', 'background'], ['background-image', 'background'],
    ['border-top-color', 'border'], ['border-right-color', 'border'], ['border-bottom-color', 'border'], ['border-left-color', 'border'],
    ['outline-color', 'border'],
  ];
  function scope(selector) {
    return selector.split(',').map((part) => {
      part = part.trim();
      if (part.startsWith(':root')) return part.replace(':root', ':root[data-theme="dark"]');
      if (/^html\b/.test(part)) return part.replace(/^html/, 'html[data-theme="dark"]');
      return ':root[data-theme="dark"] ' + part;
    }).join(', ');
  }
  function convert(rules) {
    let css = '';
    for (const rule of rules) {
      if (rule.cssRules && rule.media) {
        if (/prefers-color-scheme|print/.test(rule.media.mediaText)) continue;
        const inner = convert(rule.cssRules);
        if (inner) css += `@media ${rule.media.mediaText} {${inner}}`;
        continue;
      }
      if (!rule.selectorText || !rule.style) continue;
      const fixed = keep.test(rule.selectorText);
      const out = [];
      // Every color declaration is restated, converted or not, so the original cascade order holds in dark mode.
      for (const [property, role] of roles) {
        const value = rule.style.getPropertyValue(property);
        if (!value) continue;
        const next = fixed ? value : mapColors(value, role);
        out.push(`${property}: ${next}${rule.style.getPropertyPriority(property) ? ' !important' : ''}`);
      }
      for (let i = 0; i < rule.style.length; i++) {
        const property = rule.style[i];
        if (!custom[property] || fixed) continue;
        const value = rule.style.getPropertyValue(property).trim();
        const probe = document.createElement('i');
        probe.style.color = value;
        document.head.append(probe);
        const resolved = getComputedStyle(probe).color;
        probe.remove();
        out.push(`${property}: ${shift(resolved, custom[property])}`);
      }
      if (out.length) css += `${scope(rule.selectorText)} { ${out.join('; ')} }\n`;
    }
    return css;
  }
  function build() {
    let css = ':root[data-theme="dark"] { color-scheme: dark; }\n';
    for (const sheet of document.styleSheets) {
      if (sheet.ownerNode?.id === 'dark-theme') continue;
      try { css += convert(sheet.cssRules); } catch { /* Cross-origin font sheets have no readable rules. */ }
    }
    css += ':root[data-theme="dark"] .art { filter: brightness(.92) saturate(.9); }\n' +
      ':root[data-theme="dark"] .empty-art { filter: brightness(.62) saturate(.85) contrast(1.05); }\n' +
      ':root[data-theme="dark"] .well:not(.empty) { background: color-mix(in srgb, var(--tc, var(--t-other)) 22%, #171a2c); border-color: color-mix(in srgb, var(--tc, var(--t-other)) 45%, #171a2c); color: #e8eaf6; }\n' +
      ':root[data-theme="dark"] .well:not(.empty):hover { background: color-mix(in srgb, var(--tc, var(--t-other)) 32%, #171a2c); }\n';
    let style = document.getElementById('dark-theme');
    if (!style) { style = document.createElement('style'); style.id = 'dark-theme'; document.head.append(style); }
    style.textContent = css;
  }

  apply();
  build();
  media.addEventListener('change', apply);
  window.labTheme = {
    choice: read,
    set(choice) {
      try { localStorage.setItem(key, choice); } catch { /* The theme still applies for this page view. */ }
      apply();
    },
  };
})();
