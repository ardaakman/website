// Says where you are: marks one entry in the top menu, hangs the room's name in the garden,
// and names the browser tab. Works on its own too, when the garden cannot run.
const ROOM = { hub: 'home', about: 'about', projects: 'projects', blog: 'blog', burrow: 'interests' };
const SECTION = { bio: 'about', work: 'projects', writing: 'blog', interests: 'interests', hello: '' };

let room = /^#\/([a-z]+)/.exec(location.hash)?.[1] ?? 'hub'; // right from the start, before the garden has loaded

// The last section to have reached the top of the window is the one you are reading. The line is near
// enough to the top that a short section still counts when its link is followed.
function place() {
  const line = 200;
  const parts = Object.keys(SECTION).map((id) => document.getElementById(id)).filter(Boolean);
  // At the very end the last sections cannot reach the line, so trust the link that was followed.
  const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const asked = parts.find((p) => `#${p.id}` === location.hash);
  if (atEnd && asked) return SECTION[asked.id];
  const part = parts.findLast((p) => p.getBoundingClientRect().top <= line);
  return part ? SECTION[part.id] : ROOM[room];
}

function mark() {
  const here = place();
  for (const a of document.querySelectorAll('.top nav a')) {
    if (here && a.textContent === here) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}

export function enterRoom(name) {
  room = name;
  document.getElementById('title').textContent = name === 'hub' ? '' : name;
  document.title = name === 'hub' ? 'Arda Akman' : `${name} · Arda Akman`;
  mark();
}

addEventListener('scroll', mark, { passive: true });
addEventListener('resize', mark);
addEventListener('hashchange', mark);
mark();

// Home is the top of this page, with the traveller back in the garden: no need to load it again.
for (const a of document.querySelectorAll('.top a[href="/"]')) {
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash) location.hash = '#/';
    scrollTo({ top: 0 });
  });
}
