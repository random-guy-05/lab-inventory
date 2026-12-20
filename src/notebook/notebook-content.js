const allowed = new Set([
  'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'SUB', 'SUP', 'HR',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD',
]);
const discarded = new Set([
  'SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'VIDEO', 'AUDIO', 'INPUT',
]);

// Only notebook formatting elements cross from stored markup into the live DOM.
export function cleanNotebookHtml(source) {
  const template = document.createElement('template');
  template.innerHTML = source;
  const output = document.createElement('div');
  const pending = Array.from(template.content.childNodes, (node) => [node, output]).reverse();
  while (pending.length) {
    const [node, target] = pending.pop();
    if (node.nodeType === Node.TEXT_NODE) {
      target.append(document.createTextNode(node.data));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || discarded.has(node.tagName)) continue;
    const element = allowed.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : target;
    if (element !== target) target.append(element);
    for (let child = node.lastChild; child; child = child.previousSibling) pending.push([child, element]);
  }
  return output.innerHTML;
}
