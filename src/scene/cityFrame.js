// Which part of the city painting fills a box of a given size (in the painting's measuring pixels).
// Shared by the live scene and the still image shown before it (and instead of it, for reduced motion),
// so the two line up exactly when the scene fades in over the still.
export const CITY_IMG = { w: 1200, h: 637 };
export const CITY_MARGIN = 0.065;   // kept free around the crop so the camera can drift without showing an edge

export function cityFrame(boxW, boxH) {
  const { w: W, h: H } = CITY_IMG, A = boxW / boxH;
  let vw, vh;
  if (A >= W / H) { vw = W * (1 - 2 * CITY_MARGIN); vh = vw / A; }
  else { vh = H * (1 - 2 * CITY_MARGIN); vw = vh * A; }
  const x = (W - vw) / 2;
  // a wide box keeps the vault and the street, and gives up some sea at the top first
  const y = Math.min(H * (1 - CITY_MARGIN) - vh, Math.max(H * CITY_MARGIN, H * 0.56 - vh * 0.5));
  return { x, y, w: vw, h: vh };
}
