// The text panel. It is HTML so the text stays sharp, selectable and clickable.
import { makeChat, moveChoice, pickChoice } from './dialog.js';

const panel = () => document.getElementById('panel');
let onCloseCb = null;
let chat = null; // the choices on show, if the box is a chat
let onChoiceCb = null;
const mouse = { x: -1, y: -1 }; // where the mouse was last seen

// Wrap each word of the text nodes in a span that fades in after the one before.
function typewriter(root) {
  let i = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    // A link stays in one piece, so its underline does too.
    const parts = node.parentElement.closest('a') ? [node.textContent] : node.textContent.split(/(\s+)/);
    for (const part of parts) {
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

// Opens the box. With `choices` ({ label, reply }) it is a chat: the choices are listed under
// the text, and picking one shows its reply there, the choices staying so you can ask the rest.
export function openPanel({ title = '', html, choices = null, onChoice = null, onClose = null }) {
  const p = panel();
  p.querySelector('#panel-title').textContent = title;
  setBody(html);
  p.hidden = false;
  onCloseCb = onClose;
  chat = choices?.length ? makeChat(choices) : null;
  onChoiceCb = onChoice;
  renderChoices();
}

function setBody(html) {
  const body = panel().querySelector('#panel-body');
  body.innerHTML = html;
  typewriter(body);
  panel().classList.remove('done');
}

function renderChoices() {
  const list = panel().querySelector('#panel-choices');
  list.innerHTML = '';
  list.hidden = !chat;
  if (!chat) return;
  chat.choices.forEach((ch, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1; // the keys work through the page, so the buttons never need focus
    b.className = `choice${i === chat.sel ? ' sel' : ''}${chat.picked.includes(i) ? ' asked' : ''}`;
    b.innerHTML = `<span class="num">${i + 1}</span>${ch.label}`;
    b.addEventListener('click', (e) => { e.stopPropagation(); choose(i); });
    // Only a mouse that really moves picks: the box can open under a still one.
    b.addEventListener('mousemove', (e) => {
      if (e.clientX === mouse.x && e.clientY === mouse.y) return;
      chat.sel = i;
      showSel();
    });
    li.append(b);
    list.append(li);
  });
}

// A reply shows in the box; a goodbye closes it; an act (open the post, follow the link) is
// left to the game, which closes the box itself.
// Moves the highlight without rebuilding the buttons, so a click on one always lands.
function showSel() {
  panel().querySelectorAll('#panel-choices .choice').forEach((b, i) => b.classList.toggle('sel', i === chat.sel));
}

function choose(i) {
  const ch = pickChoice(chat, i);
  const cb = onChoiceCb;
  if (ch.close) { closePanel(); return; }
  if (ch.reply) { setBody(ch.reply); renderChoices(); }
  cb?.(ch, i);
}

export function closePanel() {
  const p = panel();
  if (p.hidden) return;
  p.hidden = true;
  chat = null;
  onChoiceCb = null;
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
  // In a chat: up and down (or w and s) move, enter or space picks, 1-9 pick straight away.
  document.addEventListener('keydown', (e) => {
    if (p.hidden || !chat) return;
    const n = Number(e.key);
    if (['ArrowUp', 'w'].includes(e.key)) moveChoice(chat, -1);
    else if (['ArrowDown', 's'].includes(e.key)) moveChoice(chat, 1);
    else if (e.key === 'Enter' || e.key === ' ') { choose(chat.sel); e.preventDefault(); return; }
    else if (n >= 1 && n <= chat.choices.length) { choose(n - 1); return; }
    else return;
    e.preventDefault();
    showSel();
  });
  for (const type of ['mousemove', 'mousedown']) {
    document.addEventListener(type, (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  }
  p.querySelector('#panel-close').addEventListener('click', closePanel);
  p.addEventListener('click', (e) => {
    if (e.target === p) closePanel();
    else p.classList.add('done');
  });
}
