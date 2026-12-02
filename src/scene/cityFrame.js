// Which part of the city painting fills a box of a given size (in the painting's measuring pixels).
// Shared by the live scene and the still image shown before it (and instead of it, for reduced motion),
// so the two line up exactly when the scene fades in over the still.
export const CITY_IMG = { w: 1536, h: 1024 };
export const CITY_MARGIN = 0.065;
// where the painting was painted from (measured on it): the vanishing point, focal length (painting
// pixels) and eye height (metres). The live scene's camera is built from these.
export const CITY_CAM = { vp: { x: 795, y: 740 }, f: 900, eye: 1.6 };

/**
 * Where a point in the city's space (metres: x across, y up, z away from the viewer) lands in a box showing
 * the city, in CSS pixels, with the camera at cam (its position in the scene; null: where it was painted from).
 * Also returns how many CSS pixels a metre is at that depth.
 */
export function cityPoint(x, y, z, boxW, boxH, cam = null) {
  const { vp, f, eye } = CITY_CAM;
  const v = cityFrame(boxW, boxH), k = boxW / v.w;
  const cx = cam ? cam.x : 0, cy = cam ? cam.y : eye, d = z + (cam ? cam.z : 0);
  const px = vp.x + (f * (x - cx)) / d, py = vp.y - (f * (y - cy)) / d;
  return { x: (px - v.x) * k, y: (py - v.y) * k, m: (f / d) * k };
}   // kept free around the crop so the camera can drift without showing an edge

export function cityFrame(boxW, boxH) {
  const { w: W, h: H } = CITY_IMG, A = boxW / boxH;
  let vw, vh;
  if (A >= W / H) { vw = W * (1 - 2 * CITY_MARGIN); vh = vw / A; }
  else { vh = H * (1 - 2 * CITY_MARGIN); vw = vh * A; }
  const x = (W - vw) / 2;
  // a wide box keeps the vault and the street, and gives up some sea at the top first
  const y = Math.min(H * (1 - CITY_MARGIN) - vh, Math.max(H * CITY_MARGIN, H * 0.6 - vh * 0.5));
  return { x, y, w: vw, h: vh };
}
