// Gameplay, mouse input and DOM HUD share a 1280 x 720 logical viewport.
// Only the backing buffer and camera zoom change with screen density.
export const VIEW_ZOOM = 0.75;
export function renderSize(width: number, height: number, dpr: number) {
  const physicalWidth = Math.min(width, (height * 16) / 9) * dpr;
  const units = Math.max(120, Math.min(160, Math.ceil(physicalWidth / 16)));
  return { width: units * 16, height: units * 9 };
}
export function windowSize() {
  // Keep dense phone screens from allocating a desktop-sized WebGL buffer.
  if (navigator.maxTouchPoints && Math.min(innerWidth,innerHeight) < 700) {
    const units = Math.min(96, Math.max(64, Math.ceil(Math.min(innerWidth, innerHeight * 16 / 9) * devicePixelRatio / 16)));
    return { width: units * 16, height: units * 9 };
  }
  return renderSize(innerWidth, innerHeight, window.devicePixelRatio || 1);
}
type View = { scrollX: number; scrollY: number; width: number; height: number };
export function hudToWorld(view: View, x: number, y: number) {
  return {
    x: view.scrollX + view.width / 2 + (x - 640) / VIEW_ZOOM,
    y: view.scrollY + view.height / 2 + (y - 360) / VIEW_ZOOM,
  };
}
export function worldToHud(view: View, x: number, y: number) {
  return {
    x: 640 + (x - view.scrollX - view.width / 2) * VIEW_ZOOM,
    y: 360 + (y - view.scrollY - view.height / 2) * VIEW_ZOOM,
  };
}
