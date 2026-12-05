// One shared tooltip for every element with data-tip or title. It appears on hover and on keyboard focus,
// so status dots, icon buttons, and box positions all explain themselves the same way.
export function installTooltips() {
  const tip = document.createElement('div');
  tip.id = 'tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let target = null;
  let timer = 0;

  function source(node) {
    const element = node?.closest?.('[data-tip], [title]');
    if (!element || element.closest('#tooltip')) return null;
    // Native title tooltips are slow and unstyled, so their text moves to data-tip.
    if (element.hasAttribute('title')) {
      if (element.title && !element.dataset.tip) element.dataset.tip = element.title;
      element.removeAttribute('title');
    }
    return element.dataset.tip ? element : null;
  }
  function place() {
    if (!target?.isConnected) return hide();
    const box = target.getBoundingClientRect();
    tip.style.left = '0px';
    tip.style.top = '0px';
    const { width, height } = tip.getBoundingClientRect();
    const above = box.top - height - 8;
    const top = above > 8 ? above : box.bottom + 8;
    const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), innerWidth - width - 8);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    tip.dataset.side = above > 8 ? 'top' : 'bottom';
  }
  function show(element, delay) {
    clearTimeout(timer);
    target = element;
    timer = setTimeout(() => {
      const [title, ...rest] = element.dataset.tip.split('\n');
      tip.replaceChildren();
      const heading = document.createElement('strong');
      heading.textContent = title;
      tip.append(heading);
      for (const line of rest) {
        const row = document.createElement('span');
        row.textContent = line;
        tip.append(row);
      }
      tip.hidden = false;
      place();
    }, delay);
  }
  function hide() {
    clearTimeout(timer);
    target = null;
    tip.hidden = true;
  }
  document.addEventListener('mouseover', (event) => {
    const element = source(event.target);
    if (element === target) return;
    if (element) show(element, tip.hidden ? 250 : 0);
    else hide();
  });
  document.addEventListener('focusin', (event) => {
    const element = source(event.target);
    if (element && event.target.matches(':focus-visible')) show(element, 0);
    else hide();
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(); });
  addEventListener('scroll', () => { if (!tip.hidden) place(); }, true);
}
