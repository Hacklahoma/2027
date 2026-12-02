// The city under the sea: the closing scene, built from layers.
//
// The painting (our own, in the hero's style) comes in seven pieces: the empty avenue under its glass
// tunnel, and six buildings, each complete (peeled out of the painting front to back, so nothing behind
// a building is ever missing). Like a film's multiplane camera:
//   · the avenue is projected onto a rebuilt 3D tunnel (floor, glass walls, vault, the hall at the end),
//     so the camera's slow drift shows real depth;
//   · each building is a painted card standing at its own depth on the avenue.
// When the section comes into view the city assembles itself, far to near: each building comes out of
// the deep water, drifting a little in from its own side as the murk clears and the ripple of the water
// settles; then its lantern and windows warm up, and only then do their reflections appear on the stone.
//
// The life from before carries on in the same 3D space: water light (caustics) on the avenue and the
// facades, light from the surface shimmering on the glass, shafts of light, drifting specks, fish beyond
// the glass, swaying kelp.
//
// Framework-free. createCity(el, opts) → { ready, play(), setActive(bool), view, level, dispose() }.
import * as THREE from 'three';
import { noise1 } from './boat.js';
import { CITY_CAM, CITY_IMG, cityFrame } from './cityFrame.js';
import { gpuName, noteGpu, softwareGpu } from './gpu.js';
import LAYERS from '../assets/city2/city-layers.json';

// ── where the painting was painted from (measured on it, in its 1536×1024 pixels) ──
const IMG = CITY_IMG;
const VP = CITY_CAM.vp;              // vanishing point: the hall's doorway, where the curbs meet
const F = CITY_CAM.f;                 // focal length in painting pixels
const EYE = CITY_CAM.eye;             // eye height above the avenue, metres
const WALL = 9.0;                     // the tunnel's glass walls, either side of the centre line
const SPRING = 6.5, CROWN = 14.3;     // the walls turn into the vault at 6.5 m; its crown is at 14.3 m
const FAR = 120;                      // the hall at the end

// each building: where its base meets the avenue (painting y) sets its depth; which side it comes from;
// when it arrives (s); and its lantern(s) for the halo (painting x, y, radius)
// haze: how much deep water stays between us and it (far ones sit back into the sea)
// bubbles: where along its foot (painting x) a stream of bubbles rises as it settles
const BUILDINGS = [
  { name: 'far-left',   side: -1, baseY: 800, at: 0.0,  haze: 0.13, lamps: [[616, 710, 17]], bubbles: [560, 630] },
  { name: 'far-right',  side: 1,  baseY: 800, at: 0.3,  haze: 0.13, lamps: [[999, 702, 18]], bubbles: [975, 1060] },
  { name: 'mid-left',   side: -1, baseY: 838, at: 0.8,  haze: 0.05, lamps: [[466, 640, 24]], bubbles: [400, 500] },
  { name: 'mid-right',  side: 1,  baseY: 842, at: 1.1,  haze: 0.05, lamps: [[1167, 659, 30]], bubbles: [1110, 1220] },
  { name: 'near-left',  side: -1, baseY: 882, at: 1.6,  haze: 0.0,  lamps: [[269, 526, 30]], bubbles: [180, 280] },
  { name: 'near-right', side: 1,  baseY: 884, at: 1.9,  haze: 0.0,  lamps: [[1361, 608, 34], [1277, 158, 20]], bubbles: [1260, 1390] },
];
const EMERGE = 2.8;   // seconds each building takes to come out of the water
const DRIFT = 0.06;   // how far it drifts in from its side, as a share of the frame's width
const DOOR = [790, 700, 30];
const HALL = { x0: 668, x1: 922, y0: 512, y1: 772 };   // the domed hall: under the vault's far end, not glass

const depthAt = (py) => (F * EYE) / Math.max(4, py - VP.y);
const toWorld = (px, py, z) => new THREE.Vector3(((px - VP.x) * z) / F, EYE - ((py - VP.y) * z) / F, -z);

/** The first surface of the empty avenue that a ray from the painter's eye meets. */
function hit(px, py) {
  const dx = (px - VP.x) / F, dy = -(py - VP.y) / F;     // direction (dx, dy, -1)
  let t = FAR, s = 3;                                    // s: 0 floor, 1 glass walls, 2 vault, 3 far
  // the hall stands at the far end, in front of the glass behind it
  const ex = (px - (HALL.x0 + HALL.x1) / 2) / ((HALL.x1 - HALL.x0) / 2), ey = (py - (HALL.y0 + HALL.y1) / 2) / ((HALL.y1 - HALL.y0) / 2);
  if (ex * ex + ey * ey < 1 && py < VP.y + 4) return { p: new THREE.Vector3(dx * FAR, EYE + dy * FAR, -FAR), s: 3 };
  if (dy < 0) { const tf = EYE / -dy; if (tf < t) { t = tf; s = 0; } }
  if (dx !== 0) {
    const tw = WALL / Math.abs(dx);
    if (tw < t && EYE + tw * dy <= SPRING) { t = tw; s = 1; }
  }
  // the vault: half an ellipse from the springline (WALL across, CROWN − SPRING up)
  const B = CROWN - SPRING, oy = EYE - SPRING;
  const a = (dx / WALL) ** 2 + (dy / B) ** 2, b = (2 * oy * dy) / (B * B), c = (oy / B) ** 2 - 1;
  const disc = b * b - 4 * a * c;
  if (disc > 0) {
    const tv = (-b + Math.sqrt(disc)) / (2 * a);
    if (tv > 0 && tv < t && EYE + tv * dy >= SPRING) { t = tv; s = 2; }
  }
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
  float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  // how much a painted colour is lamp light (warm and bright)
  float warmth(vec3 c){ return smoothstep(0.1, 0.35, c.r - c.b) * smoothstep(0.3, 0.65, lum(c)); }
  // the same colour with its lamp light taken out: what the stone looks like before the lights come on
  vec3 unlit(vec3 c){ float l = lum(c); return vec3(l * 0.45, l * 0.72, l * 0.95) * 0.8; }
`;

const PROJECT = /* glsl */`
  uniform vec4 uProj;   // focal, vp.x, vp.y, eye height
  uniform vec2 uImg;
  vec2 paintUv(vec3 p){
    float d = max(-p.z, 0.01);
    vec2 px = vec2(uProj.y + uProj.x * p.x / d, uProj.z - uProj.x * (p.y - uProj.w) / d);
    return vec2(px.x / uImg.x, 1.0 - px.y / uImg.y);
  }
`;

const baseVert = /* glsl */`
  attribute vec4 aSurf;
  varying vec3 vW; varying vec4 vS;
  void main(){ vS = aSurf; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const baseFrag = /* glsl */`
  precision highp float;
  uniform sampler2D uMap;
  uniform float uTime, uLite, uDebug, uOnL, uOnR, uDoor;
  uniform vec2 uStir;   // the water light brightening as each side's buildings arrive
  varying vec3 vW; varying vec4 vS;
  ${PROJECT}
  ${NOISE}
  void main(){
    float floorW = vS.x, glassW = vS.y + vS.z;
    float dist = -vW.z;
    vec2 uv = paintUv(vW);
    vec3 c0 = texture2D(uMap, uv).rgb;
    float glass = glassW * smoothstep(0.12, 0.26, c0.b - c0.r);

    // the water beyond the glass moves, a little, like looking through water
    uv += glass * vec2(snoise(uv * vec2(9.0, 6.0) + vec2(uTime * 0.07, -uTime * 0.05)),
                       snoise(uv * vec2(7.0, 9.0) - vec2(uTime * 0.05, uTime * 0.06))) * 0.0012;
    // the wet avenue: reflections break up and re-form
    float open = floorW * floorW * floorW;
    float near = smoothstep(90.0, 6.0, dist);
    uv += open * near * vec2(snoise(vec2(vW.x * 0.7, dist * 0.35) + vec2(uTime * 0.25, -uTime * 0.4)) * 0.0024,
                             snoise(vec2(vW.x * 0.9, dist * 0.5) - uTime * 0.3) * 0.0012);

    vec3 col = texture2D(uMap, uv).rgb;

    // the lamps' reflections on the stone only appear once the buildings that cast them have lit up
    float on = mix(uOnL, uOnR, smoothstep(-1.5, 1.5, vW.x));
    float door = smoothstep(9.0, 2.5, abs(vW.x));                     // the hall's own light is always there
    float w = warmth(col) * floorW * (1.0 - door);
    col = mix(col, unlit(col) * 1.25, w * (1.0 - on) * 0.9);
    // the hall's doorway breathes, like the lanterns
    col *= 1.0 + warmth(col) * smoothstep(60.0, 110.0, dist) * (uDoor - 1.0) * 1.2;

    // water light, cast down through the glass onto the avenue
    vec2 cp = vec2(vW.x, dist) * 0.11;
    float lit = floorW * 0.85 * exp(-dist / 55.0);
    lit *= 1.0 + mix(uStir.x, uStir.y, smoothstep(-1.5, 1.5, vW.x));
    float ca = (uLite > 0.5 || lit < 0.01) ? 0.0 : caustic(cp, uTime * 0.32);
    col = 1.0 - (1.0 - col) * (1.0 - vec3(0.42, 0.86, 1.0) * pow(ca, 0.55) * lit);

    // light from the surface wanders across the glass panes
    if (glass > 0.01) {
      float ang = atan(vW.x, vW.y - ${SPRING.toFixed(1)});
      float sh = uLite > 0.5 ? 0.35 + 0.35 * snoise(vec2(ang * 4.0 + uTime * 0.05, dist * 0.1 - uTime * 0.04))
                             : caustic(vec2(ang * 0.9, dist * 0.03), uTime * 0.22);
      col += glass * pow(sh, 0.8) * vec3(0.30, 0.72, 0.88) * 0.11 * smoothstep(2.0, 12.0, vW.y) * smoothstep(110.0, 40.0, dist);
    }

    // deep water drifting down the far end of the avenue
    float hz = snoise(vec2(vW.x * 0.05 + uTime * 0.02, vW.y * 0.09 - uTime * 0.012) + dist * 0.012);
    col = mix(col, vec3(0.05, 0.22, 0.30), (hz * 0.5 + 0.5) * smoothstep(25.0, 110.0, dist) * 0.12);

    if (uDebug > 0.5 && uDebug < 1.5) col = vec3(ca);
    if (uDebug > 1.5 && uDebug < 2.5) col = vS.xyz * 0.8 + vS.w * 0.3;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// a building: a painted card standing at its depth on the avenue
const cardVert = /* glsl */`
  varying vec2 vUv; varying vec3 vW;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const cardFrag = /* glsl */`
  precision highp float;
  uniform sampler2D uTex;
  uniform float uTime, uFlick, uOn, uLite, uSeed, uTexel, uT, uHaze;   // uT: 0..1 through its arrival (plain time)
  varying vec2 vUv; varying vec3 vW;
  ${NOISE}
  const vec3 DEEP = vec3(0.045, 0.16, 0.25);   // the water's deep teal, sampled from the tunnel
  void main(){
    vec2 uv = vUv;
    // coming out of the water: seen through moving water at first, settling as it arrives,
    // and soft at first (a blurrier copy of itself), coming into focus
    float still = 1.0 - uT;
    uv += still * still * vec2(sin(uv.y * 38.0 + uTime * 2.1 + uSeed), cos(uv.x * 27.0 + uTime * 1.7)) * 0.006;
    float soft = (1.0 - smoothstep(0.0, 0.85, uT)) * 3.5;
    // kelp on the ledges sways (green, and not the stone)
    vec4 c0 = texture2D(uTex, uv, soft);
    float kelp = smoothstep(0.02, 0.08, c0.g - c0.b) * smoothstep(-0.02, 0.04, c0.g - c0.r);
    uv.x += kelp * sin(uTime * 0.9 + uv.y * 30.0 + uSeed) * uTexel * 2.2;
    vec4 c = texture2D(uTex, uv, soft);
    if (c.a < 0.004) discard;
    vec3 col = c.rgb;
    float w = warmth(col);
    // its lantern and windows: dark until the building has arrived, then flickering on its own flame
    col = mix(unlit(col) * 1.2, col * (1.0 + w * (uFlick - 1.0) * 1.3), mix(1.0 - w * 0.9, 1.0, uOn));
    // the water light plays over the facade too, softly
    if (uLite < 0.5) {
      float ca = caustic(vec2(vW.x * 0.12 - vW.z * 0.04, vW.y * 0.12), uTime * 0.32);
      col = 1.0 - (1.0 - col) * (1.0 - vec3(0.42, 0.86, 1.0) * pow(ca, 0.6) * 0.16 * (1.0 - w));
    }
    // deep water between us and it: a little always for the far ones, all of it before it arrives
    float murk = clamp(uHaze * (1.0 - w * 0.7) + (1.0 - smoothstep(0.1, 0.95, uT)) * 0.65, 0.0, 1.0);
    col = mix(col, DEEP, murk);
    gl_FragColor = vec4(col, c.a * smoothstep(0.0, 0.6, uT));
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
    float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    float flow = 0.55 + 0.45 * snoise(vec2(vUv.x * 3.0 + uSeed, vUv.y * 1.2 - uTime * 0.08));
    float breathe = 0.6 + 0.4 * sin(uTime * 0.21 + uSeed * 3.0);
    float a = core * along * flow * breathe * uStrength * smoothstep(120.0, 30.0, vD);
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
    if (aSeed.z > 0.5) p.y = uLo.y + mod(p.y - uLo.y + uTime * aSeed.w * 1.4, h);
    else p.y = uLo.y + mod(p.y - uLo.y - uTime * aSeed.w * 0.25, h);
    p.x += sin(uTime * 0.3 + aSeed.y * 6.28) * 0.6 + sin(uTime * 0.13 + p.z) * 0.4;
    p.z += cos(uTime * 0.2 + aSeed.y * 4.0) * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = -mv.z;
    gl_PointSize = clamp(aSeed.x * uPx / d, 1.0, aSeed.z > 0.5 ? 7.0 : 9.0);
    float edge = smoothstep(0.0, 0.08, (p.y - uLo.y) / h) * smoothstep(1.0, 0.85, (p.y - uLo.y) / h);
    vA = edge * smoothstep(110.0, 30.0, d) * smoothstep(6.0, 14.0, d) * (0.35 + 0.65 * fract(aSeed.y * 13.7));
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

// sea mist: a soft sheet across the avenue, densest along the street. It thins into wisps and drifts
// outward as the buildings on its side arrive, and settles to a faint haze
const mistVert = /* glsl */`
  varying vec2 vP; varying float vD;
  void main(){ vP = position.xy; vec4 wp = modelMatrix * vec4(position, 1.0); vD = -wp.z; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
const mistFrag = /* glsl */`
  precision highp float;
  uniform float uTime, uSeed, uA;
  uniform vec2 uDen, uOut;     // per side (left, right): how dense, how far it has drifted outward
  varying vec2 vP; varying float vD;
  ${NOISE}
  void main(){
    float side = smoothstep(-2.5, 2.5, vP.x);
    float d = mix(uDen.x, uDen.y, side);
    float x = vP.x - sign(vP.x) * mix(uOut.x, uOut.y, side) * 2.2;
    vec2 q = vec2(x * 0.15 + uTime * 0.035 + uSeed, vP.y * 0.34 - uTime * 0.012);
    float n = 0.65 * snoise(q) + 0.35 * snoise(q * 2.3 + vec2(-uTime * 0.03, uSeed));
    float m = n * 0.5 + 0.5;
    // where there's mist: everywhere when dense; only its thicker wisps as it thins
    float cover = smoothstep(0.0, 0.45, m + d - 0.72);
    // hugging the street, taller when dense; its top edge is ragged
    float h = vP.y + n * 0.7;
    float v = exp(-max(h, 0.0) / (1.0 + 2.8 * d));
    float walls = smoothstep(${WALL.toFixed(1)}, ${(WALL - 2.5).toFixed(1)}, abs(vP.x)) * 0.5 + 0.5;
    float a = uA * cover * v * walls * (0.35 + 0.65 * d) * (0.45 + 0.55 * m) * smoothstep(0.0, 0.25, vP.y + 0.05);
    // silt catching the light: paler than the water around it, palest in its thickest folds
    vec3 col = mix(vec3(0.12, 0.31, 0.39), vec3(0.34, 0.60, 0.68), smoothstep(0.25, 0.9, m));
    gl_FragColor = vec4(col, a);
  }
`;

// bubbles escaping as a building settles: uneven bursts from around its foot and ledges, a fizz of tiny
// ones or a few big ones with small ones trailing, and the odd straggler. Big bubbles rise faster and
// wobble; tiny ones dawdle and drift with the water
const bubVert = /* glsl */`
  attribute vec4 aBub;           // x: building, y: delay (s), z: size (m), w: seed
  uniform float uTime, uPx;
  uniform float uStart[6];       // scene time each building's bubbles start
  varying float vA, vBig;
  void main(){
    float age = uTime - uStart[int(aBub.x + 0.5)] - aBub.y;
    float size = aBub.z, sd = aBub.w;
    float big = smoothstep(0.035, 0.08, size);
    float life = mix(1.6, 2.8, big) + fract(sd * 7.1) * 1.6;
    float k = clamp(age / life, 0.0, 1.0);
    vec3 p = position;
    float v = (0.28 + size * 7.5) * (0.8 + fract(sd * 3.3) * 0.45);
    p.y += age * v + age * age * 0.08 * big;
    // big ones zigzag; small ones are carried off sideways by the water
    p.x += sin(age * (4.0 + fract(sd * 5.7) * 3.0) + sd * 6.28) * (0.03 + 0.07 * fract(sd * 9.1)) * big;
    p.x += sin(age * 0.9 + sd * 17.0) * 0.12 * age * (1.0 - big);
    p.z += cos(age * 0.7 + sd * 11.0) * 0.08 * age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(size * (1.0 + k * 0.3) * uPx / -mv.z, 1.2, 14.0);
    float fadeOut = smoothstep(1.0, mix(0.5, 0.75, big), k);
    vA = step(0.0, age) * step(age, life) * smoothstep(0.0, 0.1, k) * fadeOut * (0.55 + 0.45 * fract(sd * 13.3));
    vBig = big;
    gl_Position = projectionMatrix * mv;
  }
`;
const bubFrag = /* glsl */`
  precision highp float;
  varying float vA, vBig;
  void main(){
    if (vA < 0.01) discard;
    vec2 c = gl_PointCoord - 0.5; float r = length(c);
    float ring = smoothstep(0.5, 0.4, r) * (0.2 + 0.8 * smoothstep(0.18, 0.44, r));
    float glint = smoothstep(0.14, 0.0, length(c - vec2(-0.14, -0.14)));
    float dot = smoothstep(0.5, 0.05, r);        // a tiny bubble is just a point of light
    float a = mix(dot * 1.15, ring * 0.6 + glint * 0.8, vBig);
    gl_FragColor = vec4(vec3(0.66, 0.92, 1.0) * a * vA * 0.7, 1.0);
  }
`;

// soft halos around the lanterns
const haloVert = /* glsl */`
  attribute float aSize;
  uniform float uPx, uGlow;
  varying float vF;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vF = uGlow;
    gl_PointSize = aSize * uPx / -mv.z * (0.9 + 0.15 * uGlow);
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

// fish passing beyond the glass, seen only through the panes
const fishVert = /* glsl */`
  attribute vec4 aFish;          // x: school, y: offset along, z: offset across, w: phase
  uniform float uTime, uPx;
  uniform vec4 uSchools[3];      // x: angle, y: depth, z: speed (rad/s), w: radius scale
  varying vec2 vUvP; varying float vHead, vA;
  ${PROJECT}
  vec3 at(float a, float z, float k){
    // a point on an ellipse k times the vault's size, beyond the glass
    return vec3(sin(a) * ${WALL.toFixed(1)} * k, ${SPRING.toFixed(1)} + cos(a) * ${(CROWN - SPRING).toFixed(1)} * k, -z);
  }
  void main(){
    vec4 S = uSchools[int(aFish.x + 0.5)];
    float wig = sin(uTime * 1.7 + aFish.w * 6.28) * 0.025;
    float a = S.x + aFish.y + wig;
    float z = S.y + aFish.z + sin(uTime * 0.5 + aFish.w * 9.0) * 0.4;
    float k = S.w + fract(aFish.w * 7.3) * 0.15;
    vec3 p = at(a, z, k);
    vec3 q = at(a + sign(S.z) * 0.02, z, k);
    vec4 cp = projectionMatrix * viewMatrix * vec4(p, 1.0);
    vec4 cq = projectionMatrix * viewMatrix * vec4(q, 1.0);
    vec2 sd = cq.xy / cq.w - cp.xy / cp.w;
    vHead = atan(sd.y, sd.x);
    vUvP = paintUv(at(a, z, 1.0));            // the pane it shows through
    float d = -(viewMatrix * vec4(p, 1.0)).z;
    gl_PointSize = clamp(3.6 * uPx / d, 2.0, 16.0);
    vA = smoothstep(130.0, 60.0, d);
    gl_Position = cp;
  }
`;
const fishFrag = /* glsl */`
  precision highp float;
  uniform sampler2D uMap;
  varying vec2 vUvP; varying float vHead, vA;
  void main(){
    vec2 c = gl_PointCoord - 0.5; c.y = -c.y;
    float cs = cos(-vHead), sn = sin(-vHead);
    vec2 p = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
    float body = smoothstep(1.0, 0.75, length(p / vec2(0.3, 0.1)));
    vec2 t = p - vec2(-0.32, 0.0);
    float tail = step(t.x, 0.0) * step(-0.12, t.x) * step(abs(t.y), -t.x * 0.9 + 0.01);
    float shape = max(body, tail);
    if (vUvP.x < 0.0 || vUvP.x > 1.0 || vUvP.y < 0.0 || vUvP.y > 1.0) discard;
    vec3 g = texture2D(uMap, vUvP).rgb;
    float pane = smoothstep(0.16, 0.28, g.b - g.r);
    float a = shape * pane * vA * 0.38;
    if (a < 0.01) discard;
    gl_FragColor = vec4(0.03, 0.12, 0.19, a);
  }
`;

// Quality levels, best first. The scene watches its own frame rate and steps down a level when a device
// can't keep up; past the last level it gives up and the page keeps the still painting.
//   dpr: render sharpness (×CSS pixels) · fx 2: everything · fx 1: no water light · fx 0: also no fish, fewer specks
const LEVELS = [
  { dpr: 1.5, fx: 2 }, { dpr: 1.0, fx: 2 }, { dpr: 0.85, fx: 1 }, { dpr: 0.7, fx: 0 },
];
const LITE_LEVELS = [{ dpr: 1.5, fx: 0 }, { dpr: 1.0, fx: 0 }, { dpr: 0.75, fx: 0 }];

/** Load an image, decoded (and where possible already flipped for WebGL) off the main thread. */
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
const smooth01 = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
// a long, soft ease-out: it keeps slowing all the way into place (no overshoot)
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
// a lamp coming on: it warms up over most of a second, with one soft waver
const warmUp = (age) => {
  if (age <= 0) return 0;
  const x = Math.min(1, age / 1.1);
  return smooth01(x) * (1 - 0.18 * Math.sin(x * Math.PI) * Math.sin(age * 9));
};

/**
 * Mount the city into `el`. urls: { base, layers: { 'far-left': url, … } }.
 * Nothing moves until play() is called (the page calls it once the section is well in view); before
 * that the avenue stands empty. opts.assembled: start with the city already built (no build-in).
 */
export function createCity(el, { urls, lite = false, assembled = false, onFrame, onGiveUp, banners: bannerList, bannerMode = 'float', onBanners, onCamera } = {}) {
  // No real graphics chip (software rendering): don't start at all, keep the still.
  if (softwareGpu()) throw new Error(`software rendering (${gpuName()})`);
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'default' });
  if (gpuName() === null) {
    noteGpu(renderer.getContext());
    if (softwareGpu()) { renderer.dispose(); renderer.forceContextLoss(); throw new Error(`software rendering (${gpuName()})`); }
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the painting is sampled and written as-is
  renderer.setClearColor(0x07121c, 1);
  const levels = lite ? LITE_LEVELS : LEVELS;
  const params = new URLSearchParams(location.search);
  const forced = params.get('cityq');                         // ?cityq=0..3 to test a level
  let level = forced != null ? Math.min(+forced, levels.length - 1) : 0;
  let dpr = Math.min(devicePixelRatio || 1, levels[level].dpr);
  renderer.setPixelRatio(dpr);
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // the camera's full frame is centred on the vanishing point (the painter's line of sight)
  const FULL_W = 2 * Math.max(VP.x, IMG.w - VP.x), FULL_H = 2 * Math.max(VP.y, IMG.h - VP.y);
  const camera = new THREE.PerspectiveCamera((2 * Math.atan(FULL_H / 2 / F) * 180) / Math.PI, FULL_W / FULL_H, 0.5, 400);
  const home = new THREE.Vector3(0, EYE, 0);
  camera.position.copy(home);

  const shared = {
    uTime: { value: 0 }, uProj: { value: new THREE.Vector4(F, VP.x, VP.y, EYE) }, uImg: { value: new THREE.Vector2(IMG.w, IMG.h) },
    uPx: { value: 1 },
  };
  const liteU = { value: lite ? 1 : 0 };
  const onL = { value: 0 }, onR = { value: 0 }, doorU = { value: 1 };
  const stirU = { value: new THREE.Vector2() };
  const textures = [], disposables = [];
  const cards = [];
  let schools = null, specks = null, fish = null, bubbles = null, banners = null;
  const mists = [];
  let dead = false;

  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const texture = (img) => {
    const t = new THREE.Texture(img);
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) t.flipY = false;   // flipped already
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    textures.push(t);
    return t;
  };

  const ready = (async () => {
    const names = BUILDINGS.map((b) => b.name);
    const imgs = await Promise.all([decoded(urls.base), ...names.map((n) => decoded(urls.layers[n]))]);
    if (dead) return;
    mark('decoded');
    const [baseTex, ...layerTex] = imgs.map(texture);
    // one upload per frame, then compile in the background: getting ready never freezes the page
    for (const t of [baseTex, ...layerTex]) { renderer.initTexture(t); await frame(); if (dead) return; }
    mark('uploaded');
    build(baseTex, layerTex);
    mark('built');
    applyLevel();
    await renderer.compileAsync(scene, camera);
    mark('compiled');
  })();

  function build(baseTex, layerTex) {
    // the empty avenue: a dense grid over the painting, each vertex pushed out to the surface it shows
    const GX = lite ? 150 : 220, GY = lite ? 100 : 146;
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
    const baseMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uMap: { value: baseTex }, uLite: liteU, uOnL: onL, uOnR: onR, uDoor: doorU, uStir: stirU,
        uDebug: { value: +(params.get('citydbg') || 0) } },
      vertexShader: baseVert, fragmentShader: baseFrag, side: THREE.DoubleSide,
    });
    const base = new THREE.Mesh(geo, baseMat); base.renderOrder = 0;
    scene.add(base);
    disposables.push(geo, baseMat);

    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    // the buildings: each a card at the depth where it stands on the avenue, its lantern halos with it
    BUILDINGS.forEach((b, i) => {
      const r = LAYERS.layers[b.name];
      const z = depthAt(b.baseY);
      const tl = toWorld(r.x, r.y, z), br = toWorld(r.x + r.w, r.y + r.h, z);
      const w = br.x - tl.x, h = tl.y - br.y;
      const g = new THREE.PlaneGeometry(w, h);
      const tex = layerTex[i];
      const m = new THREE.ShaderMaterial({
        uniforms: { ...shared, uTex: { value: tex }, uLite: liteU, uFlick: { value: 1 }, uOn: { value: 0 },
          uSeed: { value: i * 1.7 }, uTexel: { value: 1 / (tex.image.width || 512) }, uT: { value: 0 }, uHaze: { value: b.haze } },
        vertexShader: cardVert, fragmentShader: cardFrag, transparent: true, depthWrite: false,
      });
      const mesh = new THREE.Mesh(g, m);
      const group = new THREE.Group();
      group.add(mesh);
      mesh.position.set((tl.x + br.x) / 2, (tl.y + br.y) / 2, -z);
      mesh.renderOrder = 10 + i;   // far to near

      // halos: just in front of each lantern, moving with the building
      const hp = [], hs = [];
      for (const [lx, ly, lr] of b.lamps) {
        const p = toWorld(lx, ly, z - 0.3);
        hp.push(p.x, p.y, p.z); hs.push(((lr * z) / F) * 6.5);
      }
      const hg = new THREE.BufferGeometry();
      hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
      hg.setAttribute('aSize', new THREE.Float32BufferAttribute(hs, 1));
      const hm = new THREE.ShaderMaterial({ uniforms: { uPx: shared.uPx, uGlow: { value: 0 } }, vertexShader: haloVert, fragmentShader: haloFrag, ...add });
      const halo = new THREE.Points(hg, hm); halo.frustumCulled = false; halo.renderOrder = 10 + i;
      group.add(halo);
      scene.add(group);
      disposables.push(g, m, hg, hm);

      cards.push({ b, group, mesh, mat: m, halo: hm, z, x0: tl.x, x1: br.x, phase: i * 13.1 });
    });

    // sea mist: sheets across the avenue between the rows of buildings, so each building comes out
    // through mist in front of it, with mist still behind it. row: the pair whose arrival clears it
    // (-1: all of that side's); lag: how long after that pair starts coming in it starts clearing.
    const MIST = lite ? [{ z: 19, order: 11.5, a: 0.5, rest: 0.18, row: -1, lag: 0.3 }] : [
      { z: 31, order: 9.5, a: 0.5, rest: 0.22, row: 0, lag: 0.9 },    // behind the far pair
      { z: 19, order: 11.5, a: 0.48, rest: 0.16, row: 0, lag: 0.3 },  // between the far and middle pairs
      { z: 12, order: 13.5, a: 0.42, rest: 0.1, row: 1, lag: 0.3 },   // between the middle and nearest pairs
    ];
    MIST.forEach((s, i) => {
      const g = new THREE.PlaneGeometry(2 * WALL, 7.5, 1, 1); g.translate(0, 3.75, 0);
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uSeed: { value: i * 4.3 }, uA: { value: s.a },
          uDen: { value: new THREE.Vector2(1, 1) }, uOut: { value: new THREE.Vector2() } },
        vertexShader: mistVert, fragmentShader: mistFrag, transparent: true, depthWrite: false,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.z = -s.z; mesh.renderOrder = s.order;
      scene.add(mesh); disposables.push(g, m);
      mists.push({ ...s, mesh, u: m.uniforms });
    });

    // bubbles: uneven bursts around each building, different for every one
    {
      const R2 = mulberry(11);
      const bp = [], ba = [];
      const bubble = (i, x, y, z, delay, size) => { bp.push(x, y, z); ba.push(i, delay, size, R2()); };
      cards.forEach((c, i) => {
        const [a0, a1] = c.b.bubbles, span = a1 - a0;
        const wx = (px) => ((px - VP.x) * c.z) / F;
        const bursts = 3 + Math.floor(R2() * 5);
        for (let k = 0; k < bursts; k++) {
          const x = wx(a0 - span * 0.4 + R2() * span * 1.8);
          const y = R2() < 0.25 ? 0.6 + R2() * 2.2 : 0.05 + R2() * 0.2;     // now and then from a ledge or doorway
          const z = -(c.z - 0.4) + (R2() - 0.5) * 0.6;
          const at = Math.pow(R2(), 1.5) * 2.6;
          if (R2() < 0.55) {
            // a fizz of tiny ones
            const n = 8 + Math.floor(R2() * 14), spread = 0.05 + R2() * 0.2;
            for (let j = 0; j < n; j++) bubble(i, x + (R2() - 0.5) * spread, y + R2() * 0.1, z, at + R2() * (0.3 + R2() * 0.9), 0.016 + Math.pow(R2(), 2) * 0.03);
          } else {
            // a few big ones, small ones trailing
            const nb = 1 + Math.floor(R2() * 3), ns = 2 + Math.floor(R2() * 5);
            for (let j = 0; j < nb; j++) bubble(i, x + (R2() - 0.5) * 0.15, y, z, at + j * (0.15 + R2() * 0.35), 0.06 + R2() * 0.07);
            for (let j = 0; j < ns; j++) bubble(i, x + (R2() - 0.5) * 0.25, y, z, at + 0.1 + R2() * 0.9, 0.015 + R2() * 0.03);
          }
        }
        // the odd straggler, late
        const lone = Math.floor(R2() * 4);
        for (let j = 0; j < lone; j++) bubble(i, wx(a0 - span * 0.5 + R2() * span * 2), 0.05 + R2() * 1.5, -(c.z - 0.4), 1 + R2() * 3.5, 0.02 + Math.pow(R2(), 3) * 0.09);
      });
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      bg.setAttribute('aBub', new THREE.Float32BufferAttribute(ba, 4));
      const bm = new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uPx: shared.uPx, uStart: { value: cards.map(() => 1e9) } },
        vertexShader: bubVert, fragmentShader: bubFrag, ...add,
      });
      bubbles = new THREE.Points(bg, bm); bubbles.frustumCulled = false; bubbles.renderOrder = 16;
      scene.add(bubbles); disposables.push(bg, bm);
    }

    // the hall's doorway has a halo too
    {
      const z = FAR - 2, p = toWorld(DOOR[0], DOOR[1], z);
      const hg = new THREE.BufferGeometry();
      hg.setAttribute('position', new THREE.Float32BufferAttribute([p.x, p.y, p.z], 3));
      hg.setAttribute('aSize', new THREE.Float32BufferAttribute([((DOOR[2] * z) / F) * 5], 1));
      const hm = new THREE.ShaderMaterial({ uniforms: { uPx: shared.uPx, uGlow: doorU }, vertexShader: haloVert, fragmentShader: haloFrag, ...add });
      const halo = new THREE.Points(hg, hm); halo.frustumCulled = false; halo.renderOrder = 5;
      scene.add(halo); disposables.push(hg, hm);
    }

    // shafts of light: tall soft planes from the glass down towards the avenue
    const SHAFTS = [[-3.2, 22, 2.2, 0.9], [-0.6, 30, 3.0, 1.0], [1.9, 26, 2.0, 0.75], [3.8, 40, 2.6, 0.8], [-2.0, 50, 3.4, 0.9], [0.6, 62, 4.0, 0.7]];
    for (const [x, z, w, k] of SHAFTS) {
      const top = SPRING + (CROWN - SPRING) * Math.sqrt(Math.max(0, 1 - (x / WALL) ** 2)) - 0.3;
      const g = new THREE.PlaneGeometry(w, top, 1, 1); g.translate(0, top / 2, 0);
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uSeed: { value: x * 1.7 + z * 0.13 }, uStrength: { value: 0.16 * k } },
        vertexShader: shaftVert, fragmentShader: shaftFrag, ...add, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, 0, -z); mesh.rotation.z = -0.06 + x * 0.012; mesh.renderOrder = 30;
      scene.add(mesh); disposables.push(g, m);
    }

    // drifting specks and a few rising bubbles, through the tunnel's volume
    const R = mulberry(7);
    const N = lite ? 260 : 650;
    const sp = new Float32Array(N * 3), sd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const bubble = R() < 0.08;
      sp.set([(R() * 2 - 1) * (WALL - 1.2), 0.3 + R() * 12, -(4 + R() * 90)], i * 3);
      sd.set([bubble ? 0.06 + R() * 0.05 : 0.04 + R() * 0.09, R(), bubble ? 1 : 0, 0.3 + R() * 0.7], i * 4);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4));
    const smat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uLo: { value: new THREE.Vector3(-WALL, 0.3, 0) }, uHi: { value: new THREE.Vector3(WALL, 12.3, 0) } },
      vertexShader: speckVert, fragmentShader: speckFrag, ...add,
    });
    specks = new THREE.Points(sg, smat); specks.frustumCulled = false; specks.renderOrder = 40;
    scene.add(specks); disposables.push(sg, smat);

    // three schools of fish swimming across the vault, beyond the glass
    if (!lite) {
      schools = [
        { a: -0.9, z: 55, v: 0.02, k: 1.6, n: 26 },
        { a: 0.7, z: 72, v: -0.015, k: 1.75, n: 34 },
        { a: -0.2, z: 90, v: 0.011, k: 1.9, n: 22 },
      ];
      const fa = [], fp = [];
      schools.forEach((s, si) => {
        for (let i = 0; i < s.n; i++) { const g1 = R() + R() - 1, g2 = R() + R() - 1; fa.push(si, g1 * 0.16, g2 * 4.5, R()); fp.push(0, 0, 0); }
      });
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
      fg.setAttribute('aFish', new THREE.Float32BufferAttribute(fa, 4));
      const fmat = new THREE.ShaderMaterial({
        uniforms: { ...shared, uMap: { value: baseTex }, uSchools: { value: schools.map(() => new THREE.Vector4()) } },
        vertexShader: fishVert, fragmentShader: fishFrag, transparent: true, depthTest: false, depthWrite: false,
      });
      fish = new THREE.Points(fg, fmat); fish.frustumCulled = false; fish.renderOrder = 2;
      scene.add(fish); disposables.push(fg, fmat);
      schools.uniform = fmat.uniforms.uSchools;
    }
    placeCards(assembled ? 1e6 : -1);
    resize();

    // the sponsors' banners, unrolling from the vault once the city is built (scene/cityBanners.js)
    if (bannerList?.length) {
      const vaultY = (x) => SPRING + (CROWN - SPRING) * Math.sqrt(Math.max(0, 1 - (x / WALL) ** 2));
      // drawn after any mist in front of them (the sponsors stay clear), still behind nearer buildings
      const orderAt = (z) => {
        const next = Math.min(99, ...cards.filter((c) => c.z < z).map((c) => c.mesh.renderOrder));
        const before = [...cards.map((c) => c.mesh.renderOrder), ...mists.map((m) => m.order)].filter((o) => o < next);
        return Math.max(0, ...before) + 0.05;
      };
      import('./cityBanners.js').then(({ hangBanners }) => hangBanners(scene, { mode: bannerMode, uPx: shared.uPx, list: lite ? bannerList.map((b) => ({ ...b, x: b.x * (b.z < 16 ? 0.82 : 0.68) })) : bannerList, vaultY, orderAt, uTime: shared.uTime }))
        .then((b) => { if (dead) b.dispose(); else { banners = b; disposables.push(b); } });
    }
  }

  // ── the build-in ──
  let playAt = assembled ? -1e6 : null;   // scene time when the city starts assembling
  function placeCards(t) {
    let sumL = 0, sumR = 0;
    for (const c of cards) {
      const age = playAt == null ? -1 : t - playAt - c.b.at;
      const p = easeOut(age / EMERGE);
      // drift in from its side: the same share of the frame for every building, whatever its depth
      const drift = c.b.side * DRIFT * ((view.w * c.z) / F);
      c.group.position.x = drift * (1 - p);
      c.mat.uniforms.uT.value = Math.min(1, Math.max(0, age / EMERGE));
      const on = warmUp(age - EMERGE * 0.55);
      c.on = on;
      c.mat.uniforms.uOn.value = on;
      if (c.b.side < 0) sumL += on; else sumR += on;
      c.age = age;
    }
    onL.value = sumL / 3; onR.value = sumR / 3;

    // the water light brightens briefly on each side as a building there lands
    let sl = 0, sr = 0;
    for (const c of cards) {
      const x = (c.age - EMERGE * 0.6) / 0.7, s = c.age < 0 ? 0 : Math.exp(-x * x) * 0.22;
      if (c.b.side < 0) sl += s; else sr += s;
    }
    stirU.value.set(Math.min(sl, 0.3), Math.min(sr, 0.3));

    // the mist on each side clears as its pair arrives
    const clear = (c, lag) => smooth01((c.age - lag) / (EMERGE * 1.1));
    for (const m of mists) {
      for (const [k, side] of [[0, -1], [1, 1]]) {
        const mine = cards.filter((c) => c.b.side === side && (m.row < 0 || cards.indexOf(c) >> 1 === m.row));
        const p = mine.reduce((s, c) => s + clear(c, m.lag), 0) / mine.length;
        m.u.uDen.value.setComponent(k, m.rest + (1 - m.rest) * (1 - p));
        m.u.uOut.value.setComponent(k, p);
      }
    }
    if (bubbles) cards.forEach((c, i) => {
      bubbles.material.uniforms.uStart.value[i] = playAt == null ? 1e9 : playAt + c.b.at + EMERGE * 0.3;
    });
  }

  function applyLevel() {
    const L = levels[level];
    dpr = Math.min(devicePixelRatio || 1, L.dpr);
    renderer.setPixelRatio(dpr);
    liteU.value = lite || L.fx < 2 ? 1 : 0;
    if (fish) fish.visible = L.fx >= 1;
    // weaker devices: one sheet of mist, no bubbles
    mists.forEach((m, i) => { m.mesh.visible = lite || L.fx >= 1 || i === 1; });
    if (bubbles) bubbles.visible = lite ? level < levels.length - 1 : L.fx >= 1;
    el.dataset.q = level;   // which level it settled on (handy when testing a device)
    if (specks) specks.geometry.setDrawRange(0, L.fx === 0 ? Math.floor(specks.geometry.attributes.position.count * 0.5) : Infinity);
    resize();
  }

  // ── framing: a crop of the painting that fills the box, with a margin so the camera can move ──
  let view = { x: 0, y: 0, w: IMG.w, h: IMG.h };
  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    view = cityFrame(w, h);
    camera.aspect = FULL_W / FULL_H;
    camera.setViewOffset(FULL_W, FULL_H, view.x + FULL_W / 2 - VP.x, view.y + FULL_H / 2 - VP.y, view.w, view.h);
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

  // while the page is actively scrolling, draw every other frame (except during the build-in)
  let lastScroll = -1e9;
  const onScroll = () => { lastScroll = performance.now(); };
  addEventListener('scroll', onScroll, { passive: true });

  // watch the frame rate: below ~25 fps for over a second, step down a level; past the last level, give up
  const watch = { from: 0, sum: 0, n: 0, long: 0 };
  function judge(gap, now) {
    if (forced != null || now < watch.from) return;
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
    const t = (now - t0) / 1000;
    const building = playAt != null && t - playAt < 8;
    odd = !odd;
    if (odd && !building && now - lastScroll < 220 && drawn > 2) return;
    step(t, dt);
  };

  // one frame of the scene at scene time t (seconds)
  function step(t, dt) {
    shared.uTime.value = t;

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 1.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 1.5);
    const k = lite ? 0.7 : 1;
    // small on purpose: the buildings are flat paintings at their depths, and big moves pull them apart
    // from how they were painted (near ones slide off the ones behind); this keeps just a breath of depth
    camera.position.set(
      home.x + (Math.sin(t * 0.045) * 0.09 + pointer.x * 0.12) * k,
      home.y + (Math.sin(t * 0.06 + 1.3) * 0.035 - pointer.y * 0.05) * k,
      home.z - (0.5 - 0.5 * Math.cos(t * 0.035)) * 0.3 * k,
    );

    placeCards(t);
    banners?.update(playAt == null ? -1 : t - playAt);
    for (const c of cards) {
      const f = 0.8 + 0.2 * noise1(t * 5.5 + c.phase) * (0.6 + 0.4 * noise1(t * 1.7 + c.phase * 0.3)) * 1.6;
      c.mat.uniforms.uFlick.value = f;
      c.halo.uniforms.uGlow.value = f * c.on;
    }
    doorU.value = 0.92 + 0.08 * noise1(t * 1.2 + 3.3) * 1.6;
    if (schools?.uniform) schools.forEach((s, i) => {
      const span = 2.6;
      const a = ((((s.a + t * s.v) % span) + span * 1.5) % span) - span / 2;
      schools.uniform.value[i].set(a, s.z, s.v, s.k);
    });

    renderer.render(scene, camera);
    if (banners && onBanners) onBanners(banners.rects(camera, el.clientWidth, el.clientHeight));
    // for things the page lays over the scene (the sponsors' logos): where the camera is, how far into the build-in
    onCamera?.(camera.position, playAt == null ? -1 : t - playAt, t);
    if (drawn === 0) mark('first');
    if (++drawn === 2) firstFrame();
  }

  // ?cityrec: for recording a video of the build-in. The scene keeps no clock of its own; a recorder
  // drives it frame by frame (window.__cityRec.frame(seconds)) so every frame lands exactly on time.
  const rec = params.has('cityrec');
  if (rec) {
    window.__cityRec = {
      ready,
      play(at) { playAt = at; },
      frame(sec) { step(sec, 1 / 30); renderer.getContext().finish?.(); return true; },
    };
  }

  let started = false;
  function setActive(on) {
    if (rec) { if (on && !drawn) ready.then(() => { step(0, 0); step(0, 0); }); return; }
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
    /** Start the build-in (once). */
    play() { if (!rec && playAt == null) playAt = (performance.now() - t0) / 1000; },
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
