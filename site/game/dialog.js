// A chat in the text box: a list of choices, one picked at a time. Pure logic, no drawing.
export function makeChat(choices) {
  return { choices, sel: 0, picked: [] };
}

// Up and down move the highlight, wrapping round at the ends.
export function moveChoice(c, delta) {
  const n = c.choices.length;
  c.sel = (((c.sel + delta) % n) + n) % n;
  return c;
}

// Picks the highlighted choice, or choice `i`, and gives it back. Each choice is remembered once.
export function pickChoice(c, i = c.sel) {
  c.sel = i;
  if (!c.picked.includes(i)) c.picked.push(i);
  return c.choices[i];
}
