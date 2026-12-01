// The city under the sea: the closing scene.
//
// The painting is brought to life with a film matte-painting technique, "camera projection":
// the street is rebuilt as simple 3D surfaces (the floor, the two rows of building fronts, the
// glass barrel vault and a far backdrop for the domed hall), and the painting is projected onto
// them from the spot it was painted from. Move the camera a little and the painting itself shows
// real depth: near shopfronts slide past the far hall, the vault turns overhead.
//
// Everything alive is added in that same 3D space, so it sits in the picture rather than on it:
// water light (caustics) rippling over the street and walls, light from the surface shimmering
// on the glass, shafts of light falling through the vault, specks drifting at real depths,
// fish passing beyond the glass, flickering lanterns with soft halos, swaying kelp and a wet,
// shimmering street.
//
// Framework-free. createCity(el, opts) → { ready, setActive(bool), dispose() }.
import * as THREE from 'three';
import { noise1 } from './boat.js';
import { CITY_IMG, cityFrame } from './cityFrame.js';
import { gpuName, noteGpu, softwareGpu } from './gpu.js';

// ── the painting and where it was painted from (measured on the image, in its pixels) ──
const IMG = CITY_IMG;                 // the art (the 2× file is sampled; these are the measuring units)
const VP = { x: 600, y: 462 };        // vanishing point: the far domed doorway
const F = 857;                        // focal length in image pixels (about a 70° wide lens)
const EYE = 1.6;                      // eye height above the street, metres
const STREET = 10.2;                  // the building fronts, either side of the centre line
const VAULT = { r: 10.3, y: 7.2, end: 62 };   // the glass vault: radius, axis height, where it ends
const FAR = 100;                      // the domed hall and the city beyond

// the lanterns and the lit doorway (image pixels, radius in pixels): they flicker and get halos
const LANTERNS = [
  [91, 283, 30], [276, 355, 22], [413, 418, 14], [462, 437, 10], [480, 453, 8],
  [1094, 260, 32], [940, 347, 22], [852, 383, 16], [786, 421, 12], [734, 438, 10],
  [600, 461, 16, 'door'],
];

/** The first surface a ray from the painter's eye meets, for an image pixel. */
function hit(px, py) {
  const dx = (px - VP.x) / F, dy = -(py - VP.y) / F;     // direction (dx, dy, -1)
  let t = FAR, s = 3;                                    // s: 0 floor, 1 walls, 2 vault, 3 far
  if (dy < 0) { const tf = EYE / -dy; if (tf < t) { t = tf; s = 0; } }
  if (dx !== 0) { const tw = STREET / Math.abs(dx); if (tw < t) { t = tw; s = 1; } }
  const oy = EYE - VAULT.y, a = dx * dx + dy * dy, b = 2 * oy * dy, c = oy * oy - VAULT.r * VAULT.r;
  const tv = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  // only the arch above the springline is glass; below it are the building fronts
  if (tv < t && tv <= VAULT.end && EYE + tv * dy >= VAULT.y) { t = tv; s = 2; }
  return { p: new THREE.Vector3(t * dx, EYE + t * dy, -t), s };
}

// ── shaders ──
const NOISE = /* glsl */`
  vec3 _p3(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec2 _p2(vec2 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec3 _perm(vec3 x){ return _p3(((x*34.0)+1.0)*x); }
  float snoise(vec2 v){
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = _p2(i);
    vec3 p = _perm(_perm(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0); m = m*m; m = m*m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
    vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }
  // water light: the bright, wandering web that sunlight makes through moving water
  float caustic(vec2 q, float t){
    vec2 p = mod(q * 6.28318, 6.28318) - 250.0;     // the pattern lives around -250 and repeats every 2π
    vec2 i = p; float c = 1.0; const float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float tt = t * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 4.0; c = 1.17 - pow(c, 1.4);
    return pow(clamp(c, 0.0, 1.0), 8.0);
  }
`;

const PROJECT = /* glsl */`
  uniform vec4 uProj;   // focal, vp.x, vp.y, eye height
  uniform vec2 uImg;
  // where a point in the street sits in the painting (the painter's eye is fixed; ours moves)
  vec2 paintUv(vec3 p){
    float d = max(-p.z, 0.01);
    vec2 px = vec2(uProj.y + uProj.x * p.x / d, uProj.z - uProj.x * (p.y - uProj.w) / d);
    return vec2(px.x / uImg.x, 1.0 - px.y / uImg.y);
  }
`;

const streetVert = /* glsl */`
  attribute vec4 aSurf;
  varying vec3 vW; varying vec4 vS;
  void main(){ vS = aSurf; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const streetFrag = /* glsl */`
  precision highp float;
  uniform sampler2D uMap, uMask;
  uniform float uTime, uVaultY, uLite, uDebug;
  uniform vec4 uLights[11];
  varying vec3 vW; varying vec4 vS;
  ${PROJECT}
  ${NOISE}
  void main(){
    float floorW = vS.x, wallW = vS.y, vaultW = vS.z;
    float dist = -vW.z;
    vec2 uv = paintUv(vW);
    vec4 m0 = texture2D(uMask, uv);

    // kelp and vines sway (never the street: its warm patches are lantern reflections)
    float sway = m0.b * (1.0 - floorW) * smoothstep(70.0, 20.0, dist);
    uv.x += sway * (sin(uTime * 0.8 + uv.y * 26.0 + uv.x * 7.0) * 0.65 + sin(uTime * 1.6 + uv.y * 57.0) * 0.35) * 0.0019;

    // the sea beyond the glass moves, very slightly, like looking through water
    float glass = m0.r * vaultW;
    uv += glass * vec2(snoise(uv * vec2(9.0, 6.0) + vec2(uTime * 0.07, -uTime * 0.05)),
                       snoise(uv * vec2(7.0, 9.0) - vec2(uTime * 0.05, uTime * 0.06))) * 0.0016;

    // the wet street: reflections break up and re-form
    float near = smoothstep(80.0, 8.0, dist);
    float open = floorW * floorW * floorW;   // only out on the open street, not along the building bases
    uv += open * near * vec2(snoise(vec2(vW.x * 0.7, dist * 0.35) + vec2(uTime * 0.25, -uTime * 0.4)) * 0.0024,
                               snoise(vec2(vW.x * 0.9, dist * 0.5) - uTime * 0.3) * 0.0012);

    vec3 col = texture2D(uMap, uv).rgb;
    vec4 m = texture2D(uMask, uv);

    // lanterns and windows flicker, each lantern on its own flame
    float fl = 0.0, wsum = 0.0;
    for (int i = 0; i < 11; i++) {
      vec4 L = uLights[i];
      vec2 d = (uv - L.xy) * vec2(uImg.x / uImg.y, 1.0);
      float w = exp(-dot(d, d) / (L.z * L.z));
      fl += w * L.w; wsum += w;
    }
    float flick = mix(1.0, fl / max(wsum, 1e-4), smoothstep(0.02, 0.4, wsum));
    float candle = 1.0 + 0.05 * snoise(vec2(uv.x * 40.0, uTime * 1.3));   // lit windows breathe a little
    col *= 1.0 + m.g * ((flick - 1.0) * 1.3 + (candle - 1.0));

    // water light, cast down through the glass onto the street and the building fronts
    vec2 cp = mix(vec2(vW.x, dist), vec2(dist * 0.8 + vW.x * 0.2, vW.y), wallW) * 0.11;
    float lit = (floorW * 0.85 + wallW * 0.4) * exp(-dist / 55.0);
    float ca = (uLite > 0.5 || lit < 0.01) ? 0.0 : caustic(cp, uTime * 0.32);
    vec3 cc = vec3(0.42, 0.86, 1.0) * pow(ca, 0.55) * lit;
    col = 1.0 - (1.0 - col) * (1.0 - cc);

    // light from the surface wanders across the glass panes
    if (glass > 0.01) {
      float ang = atan(vW.x, vW.y - uVaultY);
      float sh = uLite > 0.5 ? 0.35 + 0.35 * snoise(vec2(ang * 4.0 + uTime * 0.05, dist * 0.1 - uTime * 0.04))
                             : caustic(vec2(ang * 0.9, dist * 0.03), uTime * 0.22);
      col += glass * pow(sh, 0.6) * vec3(0.30, 0.72, 0.88) * 0.3 * smoothstep(-1.4, 0.2, -abs(ang));
    }

    // deep water drifting through the far street
    float hz = snoise(vec2(vW.x * 0.05 + uTime * 0.02, vW.y * 0.09 - uTime * 0.012) + dist * 0.012);
    col = mix(col, vec3(0.05, 0.22, 0.30), (hz * 0.5 + 0.5) * smoothstep(25.0, 95.0, dist) * 0.13);

    if (uDebug > 0.5 && uDebug < 1.5) col = vec3(ca);
    if (uDebug > 1.5 && uDebug < 2.5) col = vS.xyz * 0.8 + vS.w * 0.3;
    if (uDebug > 2.5) col = m.rgb;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// shafts of light falling through the vault
const shaftVert = /* glsl */`
  varying vec2 vUv; varying float vD;
  void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vD = -wp.z; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
const shaftFrag = /* glsl */`
  precision highp float;
  uniform float uTime, uSeed, uStrength;
  varying vec2 vUv; varying float vD;
  ${NOISE}
  void main(){
    float x = vUv.x - 0.5;
    float core = exp(-x * x / 0.045);
    float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);    // fades out before the floor and at the glass
    float flow = 0.55 + 0.45 * snoise(vec2(vUv.x * 3.0 + uSeed, vUv.y * 1.2 - uTime * 0.08));
    float breathe = 0.6 + 0.4 * sin(uTime * 0.21 + uSeed * 3.0);
    float a = core * along * flow * breathe * uStrength * smoothstep(110.0, 30.0, vD);
    gl_FragColor = vec4(vec3(0.55, 0.88, 1.0) * a, 1.0);
  }
`;

// specks drifting in the water (and the odd rising bubble)
const speckVert = /* glsl */`
  attribute vec4 aSeed;          // x: size, y: phase, z: kind (0 speck, 1 bubble), w: speed
  uniform float uTime, uPx;
  uniform vec3 uLo, uHi;
  varying float vA, vK;
  void main(){
    vec3 p = position;
    float h = uHi.y - uLo.y;
    if (aSeed.z > 0.5) p.y = uLo.y + mod(p.y - uLo.y + uTime * aSeed.w * 1.4, h);         // bubbles rise
    else p.y = uLo.y + mod(p.y - uLo.y - uTime * aSeed.w * 0.25, h);                     // specks settle
    p.x += sin(uTime * 0.3 + aSeed.y * 6.28) * 0.6 + sin(uTime * 0.13 + p.z) * 0.4;
    p.z += cos(uTime * 0.2 + aSeed.y * 4.0) * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = -mv.z;
    gl_PointSize = clamp(aSeed.x * uPx / d, 1.0, aSeed.z > 0.5 ? 7.0 : 9.0);
    float edge = smoothstep(0.0, 0.08, (p.y - uLo.y) / h) * smoothstep(1.0, 0.85, (p.y - uLo.y) / h);
    vA = edge * smoothstep(95.0, 30.0, d) * smoothstep(6.0, 14.0, d) * (0.35 + 0.65 * fract(aSeed.y * 13.7));
    vK = aSeed.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const speckFrag = /* glsl */`
  precision highp float;
  varying float vA, vK;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = length(c);
    float a = vK > 0.5 ? smoothstep(0.5, 0.36, r) * (0.35 + 0.65 * smoothstep(0.2, 0.45, r)) : smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(vec3(0.62, 0.9, 1.0) * a * vA * 0.55, 1.0);
  }
`;

// soft halos around the lanterns, flickering with their flames
const haloVert = /* glsl */`
  attribute vec2 aHalo;          // x: size, y: light index
  uniform float uPx;
  uniform float uFlick[11];
  varying float vF;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    int i = int(aHalo.y + 0.5);
    float f = 1.0;
    for (int k = 0; k < 11; k++) if (k == i) f = uFlick[k];
    vF = f;
    gl_PointSize = aHalo.x * uPx / -mv.z * (0.9 + 0.15 * f);
    gl_Position = projectionMatrix * mv;
  }
`;
const haloFrag = /* glsl */`
  precision highp float;
  varying float vF;
  void main(){
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-r * r * 5.0) * 0.9 + exp(-r * r * 40.0) * 0.5;
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * a * 0.42 * vF * smoothstep(1.0, 0.7, r), 1.0);
  }
`;

// fish passing beyond the glass, seen only through the panes (the vault's ribs hide them)
const fishVert = /* glsl */`
  attribute vec4 aFish;          // x: school, y: offset along, z: offset across, w: phase
  uniform float uTime, uPx, uR, uVaultY;
  uniform vec4 uSchools[3];      // x: angle, y: depth, z: speed (rad/s), w: radius
  varying vec2 vUvP; varying float vHead, vA;
  ${PROJECT}
  vec3 at(float s, float a, float z, float r){ return vec3(sin(a) * r, uVaultY + cos(a) * r, -z); }
  void main(){
    vec4 S = uSchools[int(aFish.x + 0.5)];
    float wig = sin(uTime * 1.7 + aFish.w * 6.28) * 0.025;
    float a = S.x + aFish.y + wig;
    float z = S.y + aFish.z + sin(uTime * 0.5 + aFish.w * 9.0) * 0.4;
    float r = S.w + fract(aFish.w * 7.3) * 1.5;
    vec3 p = at(0.0, a, z, r);
    vec3 q = at(0.0, a + sign(S.z) * 0.02, z, r);
    vec4 cp = projectionMatrix * viewMatrix * vec4(p, 1.0);
    vec4 cq = projectionMatrix * viewMatrix * vec4(q, 1.0);
    vec2 sd = cq.xy / cq.w - cp.xy / cp.w;
    vHead = atan(sd.y, sd.x);
    float k = uR / r;                                               // the pane it shows through
    vUvP = paintUv(vec3(p.x * k, uVaultY + (p.y - uVaultY) * k, p.z));
    float d = -(viewMatrix * vec4(p, 1.0)).z;
    gl_PointSize = clamp(7.0 * uPx / d, 3.0, 30.0);
    vA = smoothstep(95.0, 55.0, d);
    gl_Position = cp;
  }
`;
const fishFrag = /* glsl */`
  precision highp float;
  uniform sampler2D uMask;
  varying vec2 vUvP; varying float vHead, vA;
  void main(){
    vec2 c = gl_PointCoord - 0.5; c.y = -c.y;
    float cs = cos(-vHead), sn = sin(-vHead);
    vec2 p = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
    float body = smoothstep(1.0, 0.75, length(p / vec2(0.3, 0.1)));
    vec2 t = p - vec2(-0.32, 0.0);                     // the tail, behind the body
    float tail = step(t.x, 0.0) * step(-0.12, t.x) * step(abs(t.y), -t.x * 0.9 + 0.01);
    float shape = max(body, tail);
    if (vUvP.x < 0.0 || vUvP.x > 1.0 || vUvP.y < 0.0 || vUvP.y > 1.0) discard;
    float pane = smoothstep(0.35, 0.75, texture2D(uMask, vUvP).r);
    float a = shape * pane * vA * 0.62;
    if (a < 0.01) discard;
    gl_FragColor = vec4(0.02, 0.10, 0.16, a);
  }
`;

// Quality levels, best first. The scene watches its own frame rate and steps down a level when a device
// can't keep up; past the last level it gives up and the page keeps the still painting.
//   dpr: render sharpness (×CSS pixels) · fx 2: everything · fx 1: no water light · fx 0: also no fish, fewer specks
const LEVELS = [
  { dpr: 1.5, fx: 2 }, { dpr: 1.0, fx: 2 }, { dpr: 0.85, fx: 1 }, { dpr: 0.7, fx: 0 },
];
const LITE_LEVELS = [{ dpr: 1.5, fx: 0 }, { dpr: 1.0, fx: 0 }, { dpr: 0.75, fx: 0 }];

/** Load an image, decoded (and where possible already flipped for WebGL) off the main thread,
 *  so handing it to the GPU is a plain copy rather than a pause. */
async function decoded(url) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  if (img.decode) await img.decode(); else await new Promise((r, j) => { img.onload = r; img.onerror = j; });
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(img, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    catch { /* older browsers: upload the image itself */ }
  }
  return img;
}

const mark = (n) => performance.mark?.(`city:${n}`);

export function createCity(el, { mapUrl, maskUrl, lite = false, onFrame, onGiveUp } = {}) {
  // No real graphics chip (software rendering): don't start at all, keep the still. The hero noted the
  // chip when it started; creating a new context on such a machine can itself freeze for seconds.
  if (softwareGpu()) throw new Error(`software rendering (${gpuName()})`);
  // throws if WebGL isn't available: the caller keeps the still painting
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'default' });
  if (gpuName() === null) {
    noteGpu(renderer.getContext());
    if (softwareGpu()) { renderer.dispose(); renderer.forceContextLoss(); throw new Error(`software rendering (${gpuName()})`); }
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the painting is sampled and written as-is
  renderer.setClearColor(0x07121c, 1);
  const levels = lite ? LITE_LEVELS : LEVELS;
  const forced = new URLSearchParams(location.search).get('cityq');   // ?cityq=0..3 to test a level
  let level = forced != null ? Math.min(+forced, levels.length - 1) : 0;
  let dpr = Math.min(devicePixelRatio || 1, levels[level].dpr);
  renderer.setPixelRatio(dpr);
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const FULL_H = VP.y * 2;                                  // a frame centred on the vanishing point
  const camera = new THREE.PerspectiveCamera((2 * Math.atan(VP.y / F) * 180) / Math.PI, IMG.w / FULL_H, 0.5, 400);
  const home = new THREE.Vector3(0, EYE, 0);
  camera.position.copy(home);

  const textures = [];
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  let dead = false;
  const ready = Promise.all([decoded(mapUrl), decoded(maskUrl)]).then(async (imgs) => {
    if (dead) return;
    const [map, mask] = imgs.map((img) => {
      const t = new THREE.Texture(img);
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) t.flipY = false;   // flipped already
      t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      textures.push(t);
      return t;
    });
    // upload one texture per frame, then compile the shaders in the background where the browser can,
    // so getting ready never freezes the page while someone is scrolling towards it
    mark('decoded'); renderer.initTexture(map); mark('map'); await frame(); if (dead) return;
    renderer.initTexture(mask); mark('mask'); await frame(); if (dead) return;
    build(map, mask); mark('built');
    applyLevel();
    await renderer.compileAsync(scene, camera); mark('compiled');
  });

  const shared = {
    uTime: { value: 0 }, uProj: { value: new THREE.Vector4(F, VP.x, VP.y, EYE) }, uImg: { value: new THREE.Vector2(IMG.w, IMG.h) },
    uPx: { value: 1 }, uVaultY: { value: VAULT.y },
  };
  const flick = new Array(LANTERNS.length).fill(1);
  const lightsU = LANTERNS.map(([x, y, r]) => new THREE.Vector4(x / IMG.w, 1 - y / IMG.h, (r * 1.6) / IMG.h, 1));
  const disposables = [];
  let schools = null, specks = null, fish = null;
  const liteU = { value: lite ? 1 : 0 };

  function build(map, mask) {
    // the street: a dense grid over the painting, each vertex pushed out to the surface it shows
    const GX = lite ? 150 : 220, GY = lite ? 80 : 118;
    const pos = new Float32Array((GX + 1) * (GY + 1) * 3), surf = new Float32Array((GX + 1) * (GY + 1) * 4);
    for (let j = 0, k = 0; j <= GY; j++) for (let i = 0; i <= GX; i++, k++) {
      const { p, s } = hit((i / GX) * IMG.w, (j / GY) * IMG.h);
      pos.set([p.x, p.y, p.z], k * 3); surf[k * 4 + s] = 1;
    }
    const idx = [];
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4));
    geo.setIndex(idx);
    const streetMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uMap: { value: map }, uMask: { value: mask }, uLights: { value: lightsU }, uLite: liteU,
        uDebug: { value: +(new URLSearchParams(location.search).get('citydbg') || 0) } },
      vertexShader: streetVert, fragmentShader: streetFrag, side: THREE.DoubleSide,
    });
    scene.add(new THREE.Mesh(geo, streetMat));
    disposables.push(geo, streetMat);

    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    // shafts of light: tall soft planes from the glass down towards the street
    const SHAFTS = [[-3.6, 20, 2.2, 0.9], [-0.8, 28, 3.0, 1.0], [1.9, 24, 2.0, 0.75], [4.2, 36, 2.6, 0.8], [-2.2, 44, 3.4, 0.9], [0.6, 54, 4.0, 0.7]];
    for (const [x, z, w, k] of SHAFTS) {
      const top = VAULT.y + Math.sqrt(VAULT.r * VAULT.r - x * x) - 0.3;
      const g = new THREE.PlaneGeometry(w, top, 1, 1); g.translate(0, top / 2, 0);
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uSeed: { value: x * 1.7 + z * 0.13 }, uStrength: { value: 0.16 * k } },
        vertexShader: shaftVert, fragmentShader: shaftFrag, ...add, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, 0, -z); mesh.rotation.z = -0.06 + x * 0.012;   // leaning a touch, as if from above-left
      scene.add(mesh); disposables.push(g, m);
    }

    // drifting specks and a few rising bubbles, scattered through the street's volume
    const N = lite ? 260 : 650;
    const sp = new Float32Array(N * 3), sd = new Float32Array(N * 4);
    const R = mulberry(7);
    for (let i = 0; i < N; i++) {
      const bubble = R() < 0.08;
      sp.set([(R() * 2 - 1) * (STREET - 1.2), 0.3 + R() * 15, -(4 + R() * 76)], i * 3);
      sd.set([bubble ? 0.06 + R() * 0.05 : 0.04 + R() * 0.09, R(), bubble ? 1 : 0, 0.3 + R() * 0.7], i * 4);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4));
    const smat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uLo: { value: new THREE.Vector3(-STREET, 0.3, 0) }, uHi: { value: new THREE.Vector3(STREET, 15.3, 0) } },
      vertexShader: speckVert, fragmentShader: speckFrag, ...add,
    });
    specks = new THREE.Points(sg, smat); specks.frustumCulled = false;
    scene.add(specks); disposables.push(sg, smat);

    // lantern halos, just in front of each lantern
    const hp = [], ha = [];
    LANTERNS.forEach(([x, y, r, kind], i) => {
      const { p } = hit(x, y);
      const toward = new THREE.Vector3(0, EYE, 0).sub(p).normalize().multiplyScalar(kind === 'door' ? 2 : 0.4);
      p.add(toward);
      const d = -p.z;
      hp.push(p.x, p.y, p.z);
      ha.push(((r * d) / F) * (kind === 'door' ? 5 : 7), i);
    });
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
    hg.setAttribute('aHalo', new THREE.Float32BufferAttribute(ha, 2));
    const hmat = new THREE.ShaderMaterial({ uniforms: { uPx: shared.uPx, uFlick: { value: flick } }, vertexShader: haloVert, fragmentShader: haloFrag, ...add });
    const halos = new THREE.Points(hg, hmat); halos.frustumCulled = false;
    scene.add(halos); disposables.push(hg, hmat);

    // three schools of fish swimming across the vault, beyond the glass
    if (!lite) {
      schools = [
        { a: -0.9, z: 48, v: 0.022, r: VAULT.r + 2, n: 28 },
        { a: 0.7, z: 58, v: -0.016, r: VAULT.r + 3, n: 36 },
        { a: -0.2, z: 68, v: 0.012, r: VAULT.r + 4, n: 24 },
      ];
      const fa = [], fp = [];
      schools.forEach((s, si) => {
        for (let i = 0; i < s.n; i++) {
          const g1 = R() + R() - 1, g2 = R() + R() - 1;
          fa.push(si, g1 * 0.16, g2 * 4.5, R()); fp.push(0, 0, 0);
        }
      });
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
      fg.setAttribute('aFish', new THREE.Float32BufferAttribute(fa, 4));
      const fmat = new THREE.ShaderMaterial({
        uniforms: { ...shared, uMask: { value: mask }, uR: { value: VAULT.r }, uSchools: { value: schools.map(() => new THREE.Vector4()) } },
        vertexShader: fishVert, fragmentShader: fishFrag, transparent: true, depthTest: false, depthWrite: false,
      });
      fish = new THREE.Points(fg, fmat); fish.frustumCulled = false; fish.renderOrder = 2;
      scene.add(fish); disposables.push(fg, fmat);
      schools.uniform = fmat.uniforms.uSchools;
    }
    resize();
  }

  function applyLevel() {
    const L = levels[level];
    dpr = Math.min(devicePixelRatio || 1, L.dpr);
    renderer.setPixelRatio(dpr);
    liteU.value = lite || L.fx < 2 ? 1 : 0;
    if (fish) fish.visible = L.fx >= 1;
    el.dataset.q = level;   // which level it settled on (handy when testing a device)
    if (specks) specks.geometry.setDrawRange(0, L.fx === 0 ? Math.floor(specks.geometry.attributes.position.count * 0.5) : Infinity);
    resize();
  }

  // ── framing: a crop of the painting that fills the box, with a margin so the camera can move ──
  let view = { x: 0, y: 0, w: IMG.w, h: IMG.h };
  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    view = cityFrame(w, h);
    camera.aspect = IMG.w / FULL_H;
    camera.setViewOffset(IMG.w, FULL_H, view.x, view.y, view.w, view.h);
    renderer.setSize(w, h, false);
    shared.uPx.value = (h * dpr * F) / view.h;   // device pixels per metre, one metre away
    onFrame?.({ view });
  }
  const ro = new ResizeObserver(resize); ro.observe(el);

  // ── motion ──
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  addEventListener('pointermove', onMove, { passive: true });

  // while the page is actively scrolling, draw every other frame: the motion is slow enough that nobody
  // sees the difference, and it leaves the GPU free to keep the scroll itself smooth
  let lastScroll = -1e9;
  const onScroll = () => { lastScroll = performance.now(); };
  addEventListener('scroll', onScroll, { passive: true });

  // watch the frame rate: below ~25 fps for over a second, step down a level; past the last level, give up
  const watch = { from: 0, sum: 0, n: 0, long: 0 };
  function judge(gap, now) {
    if (forced != null || now < watch.from) return;   // let it settle after starting or changing level
    // a single long frame is a stall (a tab switch, garbage collection); three in a row is the device
    if (gap > 250) { if (++watch.long >= 3) giveUp(); return; }
    watch.long = 0;
    watch.sum += gap; watch.n++;
    if (watch.sum < 1200) return;
    const avg = watch.sum / watch.n;
    watch.sum = watch.n = 0;
    if (avg <= 40) return;
    if (level < levels.length - 1) { level++; applyLevel(); watch.from = now + 400; return; }
    giveUp();
  }
  function giveUp() {
    if (dead) return;
    dead = true;
    setActive(false);
    onGiveUp?.();
  }
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); giveUp(); });

  let active = false, raf = 0, t0 = performance.now(), last = t0, drawn = 0, odd = false;
  let firstFrame;
  const first = new Promise((r) => (firstFrame = r));
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const gap = now - last;
    const dt = Math.min(0.05, gap / 1000); last = now;
    if (drawn > 2) judge(gap, now);
    odd = !odd;
    if (odd && now - lastScroll < 220 && drawn > 2) return;
    const t = (now - t0) / 1000;
    shared.uTime.value = t;

    // the camera drifts as if treading water: a slow sway, a gentle push in and back, and the pointer
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 1.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 1.5);
    const k = lite ? 0.7 : 1;
    camera.position.set(
      home.x + (Math.sin(t * 0.045) * 0.22 + pointer.x * 0.26) * k,
      home.y + (Math.sin(t * 0.06 + 1.3) * 0.08 - pointer.y * 0.1) * k,
      home.z - (0.5 - 0.5 * Math.cos(t * 0.035)) * 1.6 * k,
    );

    for (let i = 0; i < LANTERNS.length; i++) {
      const door = LANTERNS[i][3] === 'door';
      const f = 0.8 + 0.2 * noise1(t * (door ? 1.2 : 5.5) + i * 17.3) * (0.6 + 0.4 * noise1(t * 1.7 + i * 3.1)) * 1.6;
      flick[i] = door ? 0.9 + 0.1 * f : f;
      lightsU[i].w = flick[i];
    }
    if (schools?.uniform) schools.forEach((s, i) => {
      // swim across, then loop round to the other side out of view
      const span = 2.6;
      const a = ((((s.a + t * s.v) % span) + span * 1.5) % span) - span / 2;
      schools.uniform.value[i].set(a, s.z, s.v, s.r);
    });

    renderer.render(scene, camera);
    if (drawn === 0) mark('first');
    if (++drawn === 2) firstFrame();
  };

  let started = false;
  function setActive(on) {
    if (on === active) return;
    active = on;
    if (on && !started) { started = true; t0 = performance.now(); }
    if (on) { last = performance.now(); watch.from = last + 700; watch.sum = watch.n = watch.long = 0; raf = requestAnimationFrame(tick); }
    else cancelAnimationFrame(raf);
  }
  const onVis = () => setActive(!document.hidden && wanted);
  let wanted = false;
  document.addEventListener('visibilitychange', onVis);

  return {
    ready: ready.then(() => first),
    get view() { return view; },
    get level() { return level; },
    setActive(on) { wanted = on; ready.then(() => !dead && setActive(on && !document.hidden)); if (!on) setActive(false); },
    dispose() {
      dead = true;
      setActive(false);
      ro.disconnect();
      removeEventListener('pointermove', onMove);
      removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
      disposables.forEach((d) => d.dispose());
      textures.forEach((t) => { t.dispose(); t.image?.close?.(); });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
