const MARGIN = 0.03; // free space kept around the station, as a fraction of the screen

// How far to move something on one axis so that it lies between the two edges. Everything is a
// fraction of the screen. If it is larger than the free space, it goes in the middle.
export function shiftInside(center, radius, start, end) {
  const low = start + MARGIN + radius;
  const high = end - MARGIN - radius;
  const wanted = low > high ? (start + end) / 2 : Math.min(Math.max(center, low), high);
  return wanted - center;
}

// The part of the screen a panel covers: a side sheet the right, a bottom sheet the bottom.
export function coveredBy(panel, screen) {
  if (!panel || panel.width === 0 || panel.height === 0) return { right: 0, bottom: 0 };
  if (panel.width < screen.width) return { right: panel.width / screen.width, bottom: 0 };
  return { right: 0, bottom: panel.height / screen.height };
}
