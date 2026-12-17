// Hub layout and the rules for which action opens what.
// Coordinates are in the 320x180 logical screen. y grows downward.
export const W = 320;
export const H = 180;
export const GROUND_Y = 148;
export const CEILING_Y = 34;
export const SPAWN = { x: 14, y: GROUND_Y - 16 };

export const THINGS = [
  { id: 'tablet', kind: 'tablet', x: 40, y: GROUND_Y - 28, w: 22, h: 28 },
  { id: 'crystal-github', kind: 'crystal', link: 'github', x: 84, y: 86, w: 10, h: 18 },
  { id: 'crystal-linkedin', kind: 'crystal', link: 'linkedin', x: 106, y: 82, w: 10, h: 18 },
  { id: 'crystal-twitter', kind: 'crystal', link: 'twitter', x: 128, y: 86, w: 10, h: 18 },
  { id: 'lift', kind: 'lift', x: 160, y: GROUND_Y - 2, w: 30, h: 6 },
  { id: 'gate', kind: 'gate', x: 214, y: GROUND_Y - 38, w: 30, h: 38 },
  { id: 'bench', kind: 'bench', x: 270, y: GROUND_Y - 10, w: 30, h: 10 },
];

const RULES = {
  tablet: { up: 'about' },
  crystal: { strike: 'link' },
  lift: { down: 'blog' },
  gate: { up: 'projects' },
  bench: { up: 'hello' },
  // Room things.
  stone: { up: 'read' },
  shrine: { up: 'project' },
  stele: { up: 'post' },
  door: { up: 'leave' },
};

export function triggerFor(kind, event) {
  return RULES[kind]?.[event] ?? null;
}

// Returns a function that lets each key through at most once per cooldown.
export function createGate(cooldownMs = 800, now = () => performance.now()) {
  const last = new Map();
  return (key) => {
    const t = now();
    if (last.has(key) && t - last.get(key) < cooldownMs) return false;
    last.set(key, t);
    return true;
  };
}

export function canMove({ panelOpen, transitioning }) {
  return !panelOpen && !transitioning;
}
