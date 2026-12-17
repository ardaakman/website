// The text panel. It is HTML so the text stays sharp, selectable and clickable.
const panel = () => document.getElementById('panel');
let onCloseCb = null;

// Wrap each word of the text nodes in a span that fades in after the one before.
function typewriter(root) {
  let i = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(part); continue; }
      const span = document.createElement('span');
      span.className = 'tw';
      span.style.animationDelay = `${Math.min(i++ * 28, 2400)}ms`;
      span.textContent = part;
      frag.append(span);
    }
    node.replaceWith(frag);
  }
}

export function openPanel({ title = '', html, onClose = null }) {
  const p = panel();
  p.querySelector('#panel-title').textContent = title;
  const body = p.querySelector('#panel-body');
  body.innerHTML = html;
  typewriter(body);
  p.classList.remove('done');
  p.hidden = false;
  onCloseCb = onClose;
}

export function closePanel() {
  const p = panel();
  if (p.hidden) return;
  p.hidden = true;
  const cb = onCloseCb;
  onCloseCb = null;
  cb?.();
}

export function isPanelOpen() {
  return !panel().hidden;
}

// Clicking the dim area closes the panel; clicking the text shows it all at once.
export function wirePanel() {
  const p = panel();
  p.addEventListener('click', (e) => {
    if (e.target === p) closePanel();
    else p.classList.add('done');
  });
}
