// Pick the start mode. A saved choice wins. Without one, devices that
// cannot play well (touch, narrow, reduced motion) start in simple mode.
export const NARROW_PX = 700;

export function initialMode({ saved, touch, width, reducedMotion }) {
  if (saved === 'game' || saved === 'simple') return saved;
  if (touch || width < NARROW_PX || reducedMotion) return 'simple';
  return 'game';
}
