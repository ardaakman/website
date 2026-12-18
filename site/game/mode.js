// Pick the page for this device. There is no button to switch: a keyboard device gets the game,
// and touch or narrow screens, which cannot play it, get the plain page.
export const NARROW_PX = 700;

export function initialMode({ touch, width }) {
  return touch || width < NARROW_PX ? 'simple' : 'game';
}
