// How the painted person meets the water. The live page uses 'boat' (heroScene.js); the others are the
// studies it was chosen from, kept for comparison:
//   ?fig=soft     the person stays in the water: a wavering, wet waterline, ripples spreading from them,
//                 and a soft contact shadow on the water
//   ?fig=boat     the person sits in a small wooden rowboat; its side hides the painting's straight cut
//   ?fig=lantern  the rowboat with a small lantern on a pole at the bow
//   ?fig=water    the earlier version: a straight cut sunk just under the surface
// painted.js calls these; heroScene.js reads ?fig.
import * as THREE from 'three';

export const FIG_STYLES = ['soft', 'boat', 'lantern'];

// ── shared bits ──
const NOISE = /* glsl */`
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;

/**
 * Ripples on the water around whatever sits in it: rings that spread out slowly, a bright contact line
 * where the water meets the body or hull, and a soft dark pool under it. Lies flat on the water, in the
 * frame of `parent` (so an elongated footprint follows a boat's heading).
 * rx, rz: the footprint's half-size (metres) · warm: a world position whose candle light tints the near rings
 */
export function addRipples(api, parent, { rx = 0.32, rz = 0.2, reach = 0.9, contact = 0.22, time } = {}) {
  const size = (Math.max(rx, rz) + reach) * 2;
  const uniforms = {
    uTime: time, uR: { value: new THREE.Vector2(rx, rz) }, uReach: { value: reach }, uMirror: api.shared.uMirror, uContact: { value: contact },
    uLight: { value: new THREE.Vector3() }, uGlow: { value: 0 },
    uRim: { value: new THREE.Color(api.PAL.rim) }, uWarm: { value: new THREE.Color(api.PAL.glow) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uReach, uMirror, uGlow, uContact; uniform vec2 uR; uniform vec3 uLight, uRim, uWarm; varying vec2 vP; varying vec3 vW;
      ${NOISE}
      void main(){
        if (uMirror > .5) discard;                  // flat on the water: nothing to reflect
        // distance outside the footprint (an ellipse), in metres
        vec2 q = vP / uR; float e = length(q);
        float a = atan(q.y, q.x);
        float wob = (n2(vec2(a * 2.5, uTime * .35)) - .5) * .05;
        float d = (e - 1.) * min(uR.x, uR.y) + wob;
        if (d < -.04) discard;
        // the contact line: water climbing the body, thin and bright, wavering
        float contact = exp(-pow(max(d, 0.) / .012, 2.)) * (.55 + .45 * n2(vec2(a * 6., uTime * .8)));
        // rings: three at a time, spreading and fading
        float rings = 0.;
        for (int k = 0; k < 3; k++) {
          float ph = fract(uTime / 5.5 + float(k) / 3.);
          float r = ph * uReach;
          float w = .012 + ph * .03;
          float broken = smoothstep(.25, .65, n2(vec2(a * 4. + float(k) * 7., ph * 3. + float(k))));
          rings += exp(-pow((d - r) / w, 2.)) * (1. - ph) * (1. - ph) * broken;
        }
        // a soft dark pool right under it
        float pool = (1. - smoothstep(-.04, .3, d)) * .35;
        // candle light warms the near side
        float warm = uGlow / (1. + 18. * dot(vW - uLight, vW - uLight));
        vec3 lineCol = mix(uRim * .8, uWarm * 1.1, clamp(warm, 0., .85));
        float line = contact * uContact + rings * .2;
        float fade = 1. - smoothstep(uReach * .6, uReach, d);
        float alpha = clamp(line + pool, 0., 1.) * fade;
        vec3 col = line > 0. ? lineCol * line / max(line + pool, 1e-3) : vec3(0.);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 1;
  parent.add(mesh);
  return { mesh, uniforms, update(lightPos, glow) { uniforms.uLight.value.copy(lightPos); uniforms.uGlow.value = glow; } };
}

/** The person card's waterline for ?fig=soft: GLSL dropped into painted.js's fragment shader. */
export const SOFT_EDGE = /* glsl */`
  // a wavering waterline instead of a straight cut: the painting thins into the water along a moving,
  // uneven edge, darker and cooler as it goes under
  float wl = .03 + .012 * sin(vUv.x * 38. + uTime * 1.3) + .008 * sin(vUv.x * 91. - uTime * 2.1) + .012 * (n2(vec2(vUv.x * 22., uTime * .4)) - .5);
  float under = 1. - smoothstep(wl - .01, wl + .045, vY);      // 1 at and below the line
  col = mix(col, uWater * .6 + col * .3, under * .8);
  a *= smoothstep(wl - .04, wl, vY);                            // gone just under it`;
export const SOFT_NOISE = NOISE;

// ── the rowboat ──
// A small clinker-built rowboat (each plank overlapping the one below), old and much used. Outside: worn
// dark blue-green paint, rubbed back to wood along the edges. Inside: bare wood, ribs, three seats, a
// pair of oars laid along the seats. A wineglass transom at the stern, a stem post at the bow.
// It is painted to match the person, not rendered: mostly near-black, with the shapes found by their
// lit edges. The moon (behind, upper left) catches edges in a saturated cool blue; the candle in their
// hands lights the inside in orange that falls off fast; the light sits in a few broad values whose
// boundaries are broken by dry-brush strokes.
// Boat space: x along the length (stern −, bow +), z across, y up, the water at 0. u: −1 stern … 1 bow.
const L = 1.5, W = 0.35, STRAKES = 5, LAP = 0.013;
const halfWidth = (u) => (u >= 0 ? W * Math.pow(Math.max(0, 1 - Math.pow(u, 1.7)), 0.6) : W * (1 - 0.36 * u * u));
const sheer = (u) => 0.15 + 0.055 * u * u + 0.11 * Math.pow(Math.max(u, 0), 3);   // low amidships, sweeping up to the bow
const keel = (u) => -0.12 + 0.05 * u * u + 0.14 * Math.pow(Math.max(u, 0), 4);
// a point on the (unlapped) hull: s 0 at the keel … 1 at the rail, side −1 (near, +z) or +1 (far, −z)
function section(u, s, side, out) {
  const a = s * Math.PI * 0.5, top = sheer(u), bot = keel(u);
  return out.set((u * L) / 2, top - (top - bot) * Math.pow(Math.cos(a), 0.6), -side * halfWidth(u) * Math.sin(a));
}
// outward across the section at (u, s): perpendicular to the hull's line there, away from the centre line
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function outward(u, s, side, p) {
  section(u, Math.min(s + 0.01, 1), side, _a); section(u, Math.max(s - 0.01, 0), side, _b);
  const uy = _a.y - _b.y, uz = _a.z - _b.z, l = Math.hypot(uy, uz) || 1;
  let ny = -uz / l, nz = uy / l;
  if (ny * (p.y - sheer(u)) + nz * p.z < 0) { ny = -ny; nz = -nz; }
  return [ny, nz];
}

/** The hull: every plank its own strip, with a small step (the "land") where it overlaps the one below. */
function hullGeometry() {
  const NU = 72, R = 5, pos = [], uv = [], part = [], idx = [];
  const p = new THREE.Vector3();
  // walk across the hull from the near rail, down to the keel, up to the far rail; each plank's rows
  // carry their own vertices so the overlap stays a crisp edge
  const rows = [];   // [s, side, lapOffset, strake, kind]
  for (let k = STRAKES - 1; k >= 0; k--) {
    for (let j = 0; j <= R; j++) { const f = 1 - j / R; rows.push([(k + f) / STRAKES, -1, LAP * (1 - f), k, 0]); }
    if (k > 0) rows.push(null);   // break between planks
  }
  rows.push(null);
  for (let k = 0; k < STRAKES; k++) {
    if (k > 0) rows.push(null);
    for (let j = 0; j <= R; j++) { const f = j / R; rows.push([(k + f) / STRAKES, 1, LAP * (1 - f), k, 0]); }
  }
  // the lands: between the top of plank k−1 (no offset) and the bottom of plank k (offset), on each side
  const lands = [];
  for (let k = 1; k < STRAKES; k++) for (const side of [-1, 1]) lands.push([k / STRAKES, side, k]);

  const strip = (list) => {
    const start = pos.length / 3;
    for (let i = 0; i <= NU; i++) {
      const u = -1 + (2 * i) / NU, uu = Math.min(u, 0.995);
      for (const [s, side, lap, strake, kind] of list) {
        section(uu, s, side, p);
        const [ny, nz] = outward(uu, s, side, p);
        p.y += ny * lap; p.z += nz * lap;
        pos.push(p.x, p.y, p.z); uv.push(u, s); part.push(strake + kind * 10);
      }
    }
    const n = list.length;
    for (let i = 0; i < NU; i++) for (let j = 0; j < n - 1; j++) {
      const a = start + i * n + j, b = a + n;
      idx.push(a, a + 1, b, b, a + 1, b + 1);   // wound so the outside of the hull is its front face
    }
  };
  let cur = [];
  for (const r of rows) { if (r) cur.push(r); else { if (cur.length > 1) strip(cur); cur = []; } }
  if (cur.length > 1) strip(cur);
  for (const [s, side, k] of lands) {
    // ordered across the hull like the planks (near side runs downward, far side upward)
    const lo = [s, side, 0, k, 1], hi = [s, side, LAP, k, 1];
    strip(side < 0 ? [hi, lo] : [lo, hi]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The transom: the stern's flat board, filling the hull's section at u = −1 (its "wineglass" shape). */
function transomGeometry() {
  const p = new THREE.Vector3(), pts = [];
  for (let j = 0; j <= 24; j++) { section(-1, 1 - j / 24, -1, p); pts.push(new THREE.Vector2(p.z, p.y)); }
  for (let j = 1; j <= 24; j++) { section(-1, j / 24, 1, p); pts.push(new THREE.Vector2(p.z, p.y)); }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateY(Math.PI / 2); g.translate(-L / 2, 0, 0);
  return g;
}

const tube = (pts, r, seg = 60, radial = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, radial, false);
function railPoints(side, lift = 0, inset = 0) {
  const p = new THREE.Vector3(), pts = [];
  for (let i = 0; i <= 40; i++) {
    const u = -1 + (2 * i) / 40;
    section(Math.min(u, 0.985), 1, side, p);
    p.y += lift; p.z *= 1 - inset;
    pts.push(p.clone());
  }
  return pts;
}
/** A rib across the inside at u: follows the hull a little inboard. */
function ribGeometry(u) {
  const p = new THREE.Vector3(), pts = [];
  for (let j = 0; j <= 16; j++) {
    const t = j / 16, side = t < 0.5 ? -1 : 1, s = Math.abs(t - 0.5) * 2;
    section(u, Math.max(s, 0.02) * 0.97, side, p);
    p.y += 0.014; p.z *= 0.92;
    pts.push(p.clone());
  }
  return tube(pts, 0.008, 40, 4);
}
function seatGeometry(u, h, depth = 0.1) {
  const w = halfWidth(u) * 2 * 0.95;
  const g = new THREE.BoxGeometry(depth, 0.02, w);
  g.translate((u * L) / 2, h, 0);
  return g;
}
/** An oar: a round loom, a flat blade. Built along +x from the handle; placed by `from` → `to`. */
function oarGeometry(from, to) {
  const len = from.distanceTo(to);
  const loom = new THREE.CylinderGeometry(0.011, 0.013, len * 0.72, 7); loom.rotateZ(Math.PI / 2); loom.translate(len * 0.36, 0, 0);
  const grip = new THREE.CylinderGeometry(0.014, 0.014, len * 0.08, 7); grip.rotateZ(Math.PI / 2); grip.translate(len * 0.04, 0, 0);
  const blade = new THREE.BoxGeometry(len * 0.24, 0.006, 0.075); blade.translate(len * 0.85, 0, 0);
  const parts = [grip, loom, blade];
  const g = new THREE.BufferGeometry();
  const pos = [], nrm = [], idx = [];
  for (const q of parts) {
    const off = pos.length / 3, P = q.attributes.position, N = q.attributes.normal, I = q.index;
    for (let k = 0; k < P.count; k++) { pos.push(P.getX(k), P.getY(k), P.getZ(k)); nrm.push(N.getX(k), N.getY(k), N.getZ(k)); }
    for (let k = 0; k < I.count; k++) idx.push(I.getX(k) + off);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  const dir = to.clone().sub(from).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir));
  g.translate(from.x, from.y, from.z);
  return g;
}

// the painting's palette, in linear light
const PAINT_GLSL = /* glsl */`
  const vec3 DEEP  = vec3(.003, .008, .02);    // the shadows: near-black navy (the shirt's darks)
  const vec3 PAINT = vec3(.005, .016, .03);    // outside: old paint, a deep blue-green, in shadow
  const vec3 WOOD  = vec3(.075, .036, .016);   // bare wood
  const vec3 STRIPE = vec3(.075, .04, .016);   // a faded ochre line just under the rail
  const vec3 RIM   = vec3(.10, .30, .85);      // the moon's edge light: saturated cool blue
  const vec3 EMBER = vec3(1., .42, .11);       // candle light
  const vec3 HOT   = vec3(1., .74, .42);       // candle light, closest
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  // a few broad values: x stepped at each threshold, the step's edge broken by the brush
  // (the brush scales the light rather than adding to it, so where there is no light there is no paint)
  float band(float x, float th, float brush){ return smoothstep(th - .03, th + .03, x * (1. + (brush - .5) * .9)); }
`;

/** One paint material for every part. kind: 0 hull · 1 transom · 2 bare wood (ribs, seats, oars) · 3 rail */
function paintMaterial(api, uniforms, kind) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uKind: { value: kind } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aPart; varying float vPart; varying vec2 vUv; varying vec3 vW, vN, vL;
      void main(){ vPart = aPart; vUv = uv; vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uLight, uLantern, uMoonDir; uniform float uGlow, uLanternOn, uMirror, uKind;
      varying float vPart; varying vec2 vUv; varying vec3 vW, vN, vL;
      ${NOISE}
      ${PAINT_GLSL}
      void main(){
        bool front = gl_FrontFacing;
        vec3 N = normalize(vN); if (!front) N = -N;
        bool outside = uKind < .5 ? front : uKind < 1.5 ? !front : false;
        bool land = vPart > 9.5;
        // dry brush: strokes along the planks, crossed by a second, looser set (as on the shirt)
        vec2 bp = vec2(vL.x, vL.y * 1.4 + vL.z * .6);
        float brush = .6 * n2(rot(.08) * bp * vec2(3.5, 34.)) + .4 * n2(rot(-.7) * bp * vec2(10., 24.) + 4.);
        float fine = n2(rot(.5) * bp * vec2(18., 120.));
        // what it's made of: painted outside (rubbed back to wood on edges and high spots), wood inside
        float edgeWear = 0.;
        if (uKind < .5 && outside) {
          float f = fract(vUv.y * ${STRAKES}.);
          // the proud lower lip of each plank is what gets knocked: rubbed back to wood there, in patches
          edgeWear = (1. - smoothstep(.0, .14, f)) * smoothstep(.55, .85, n2(vec2(vL.x * 7., vUv.y * 30.))) * .7;
        }
        vec3 mat = outside ? mix(PAINT, WOOD, max(edgeWear, 0.)) : WOOD;
        // a thin painted line just under the rail, worn through in places
        if (uKind < .5 && outside && !land) {
          float stripe = smoothstep(.962, .968, vUv.y) * (1. - smoothstep(.988, .994, vUv.y));
          float worn = smoothstep(.35, .8, n2(vec2(vL.x * 14., vUv.y * 40.)) * .7 + brush * .45);
          mat = mix(mat, STRIPE, stripe * (1. - worn * .75));
        }
        // rails and stem: painted with the hull, worn back to wood only on top where hands and oars rub
        if (uKind > 2.5 && uKind < 3.5) mat = mix(PAINT * 1.3, WOOD, smoothstep(.35, .8, N.y) * (.55 + .45 * smoothstep(.3, .6, n2(vL.xz * 18.))));
        // light
        vec3 M = normalize(uMoonDir), V = normalize(cameraPosition - vW);
        float moon = max(dot(N, M), 0.);
        float grazing = 1. - abs(dot(N, V));
        // the moon only reaches what faces up and back toward it: tops of rails, the stem, far edges
        float rim = pow(grazing, 1.2) * smoothstep(.05, .55, dot(N, M)) + smoothstep(.55, .95, dot(N, M)) * .5;
        vec3 Lc = uLight - vW; float dc = dot(Lc, Lc);
        float candle = uGlow * (max(dot(N, normalize(Lc)), 0.) * .8 + .2) / (1. + 26. * dc);
        // the candle is inside the boat: the outside of the hull and transom stays dark, except the very
        // top of the topmost plank, where the light spills over the rail
        if (outside) candle *= uKind < .5 ? smoothstep(.9, 1., vUv.y) * max(dot(N, normalize(Lc)), 0.) : 0.;
        vec3 Lt = uLantern - vW; float dt = dot(Lt, Lt);
        float lamp = uLanternOn * (max(dot(N, normalize(Lt)), 0.) * .75 + .25) / (1. + 20. * dt);
        float warm = candle + lamp;
        // paint it: dark ground, a lifted value where the moon reaches, the blue edge, then the warm light
        float lifted = uKind > 1.5 && uKind < 2.5 ? 0. : band(moon, .4, brush);   // seats and oars sit in the hull's shadow
        vec3 col = mix(DEEP, mat, .5 + .4 * lifted) * (.72 + .5 * brush) * (.88 + .24 * fine);
        if (land) col *= .3;                                           // the shadow under each plank's edge
        // each plank's lower edge stands proud of the one below and catches a thin line of moonlight
        if (uKind < .5 && !land) {
          float f = fract(vUv.y * ${STRAKES}.);
          float lip = (1. - smoothstep(0., .1, f)) * (outside ? 1. : .4) * smoothstep(.35, .7, n2(vec2(vL.x * 6., vUv.y * 9.)));
          col += RIM * lip * .05;
        }
        // a little cool light thrown up from the water onto the lower hull
        col += RIM * .012 * max(-N.y, 0.) * (outside ? 1. : 0.) * (.6 + .6 * brush);
        // dry-brush scuffs: a few lighter, broken drags of paint across the dark hull, as on the trousers
        if (outside) col += vec3(.012, .02, .03) * smoothstep(.62, .82, n2(rot(.05) * bp * vec2(2.2, 26.) + 9.)) * smoothstep(.4, .7, fine);
        // inside, the hull's own wall shades the seats and oars from the moon: only their edges catch it
        float rimAmt = (.55 * band(rim, .5, brush) + .45 * band(rim, .78, brush)) * (outside || uKind > 2.5 ? 1. : uKind > 1.5 ? .08 * grazing : .35);
        col += RIM * rimAmt * (.22 + .12 * fine) * (land ? .3 : 1.);
        float w1 = band(warm, .08, brush), w2 = band(warm, .28, brush), w3 = band(warm, .62, brush);
        vec3 lit = mat * EMBER * 7. + EMBER * .05;
        col = mix(col, lit * (.55 + .45 * brush), w1 * .55);
        col = mix(col, mat * HOT * 9. + EMBER * .12, w2 * .6);
        col = mix(col, HOT * .55, w3 * .5);
        // wet and dark just above the water, with a little weed
        float wet = 1. - smoothstep(0., .06, vW.y + (n2(vL.xz * 25.) - .5) * .02);
        col = mix(col, DEEP * vec3(.9, 1.2, 1.), wet * .75);
        if (uMirror > .5) col *= .5;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

/**
 * The rowboat, with the person sitting in the stern. Returns { group, update }.
 * at: where the person sits (x, z) · heading: which way the bow points (radians, 0 = +x)
 */
export function addRowboat(api, { at, heading = -0.3, lantern = false, time }) {
  const uniforms = {
    uLight: { value: new THREE.Vector3() }, uGlow: { value: 1 },
    uMoonDir: { value: new THREE.Vector3(-0.45, 0.8, -0.6).normalize() }, uMirror: api.shared.uMirror,
    uLantern: { value: new THREE.Vector3() }, uLanternOn: { value: 0 },
  };
  const mat = [0, 1, 2, 3].map((k) => paintMaterial(api, uniforms, k));
  const group = new THREE.Group();
  const add = (g, k) => { const m = new THREE.Mesh(g, mat[k]); group.add(m); return m; };

  add(hullGeometry(), 0);
  add(transomGeometry(), 1);
  // rails: a capping strip along each side, slightly proud of the hull
  for (const side of [-1, 1]) add(tube(railPoints(side, 0.006, -0.02), 0.017, 80, 6), 3);
  // stem post at the bow, standing a little above the rail
  const stem = [];
  for (let i = 0; i <= 10; i++) { const u = 0.78 + 0.22 * (i / 10), p = new THREE.Vector3(); section(Math.min(u, 0.995), 0, 1, p); stem.push(p); }
  const stemTop = new THREE.Vector3(L / 2 + 0.01, sheer(1) + 0.05, 0);
  stem.push(stemTop);
  add(tube(stem, 0.016, 30, 6), 3);
  // ribs inside, between the seats
  for (const u of [-0.72, -0.18, 0.05, 0.32, 0.5, 0.68]) add(ribGeometry(u), 2);
  // seats: the stern seat they sit on, the rowing thwart, a small bow seat
  const seatU = -0.42;
  add(seatGeometry(seatU, 0.07, 0.16), 2);
  add(seatGeometry(0.12, 0.1, 0.1), 2);
  add(seatGeometry(0.6, 0.15, 0.07), 2);
  // oarlocks on the rails by the thwart
  for (const side of [-1, 1]) {
    const p = new THREE.Vector3(); section(0.12, 1, side, p);
    const lock = new THREE.TorusGeometry(0.02, 0.005, 5, 10, Math.PI); lock.translate(p.x, p.y + 0.03, p.z);
    add(lock, 3);
  }
  // the oars, laid in along the seats: handles by the stern seat, blades resting on the bow seat
  const oarA = oarGeometry(new THREE.Vector3((-0.3 * L) / 2, 0.11, 0.07), new THREE.Vector3((0.74 * L) / 2, 0.175, -0.06));
  const oarB = oarGeometry(new THREE.Vector3((-0.22 * L) / 2, 0.12, -0.1), new THREE.Vector3((0.7 * L) / 2, 0.18, 0.08));
  add(oarA, 2); add(oarB, 2);

  let lamp = null;
  if (lantern) {
    // a pole lashed to the stem, bent over at the top, with a small paper lantern hanging from it
    const base = stemTop.clone().add(new THREE.Vector3(-0.03, -0.04, 0));
    const top = base.clone().add(new THREE.Vector3(0.0, 0.5, 0));
    const tip = top.clone().add(new THREE.Vector3(0.12, -0.02, 0));
    add(tube([base, top.clone().add(new THREE.Vector3(-0.01, -0.12, 0)), top, tip], 0.008, 30, 5), 3);
    const shadeMat = new THREE.ShaderMaterial({
      uniforms: { uMirror: api.shared.uMirror, uFlick: { value: 1 } },
      vertexShader: /* glsl */`varying vec3 vN, vL; void main(){ vN = normalize(normalMatrix * normal); vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */`uniform float uMirror, uFlick; varying vec3 vN, vL;
        void main(){ float rim = 1. - abs(vN.z); float ribs = .8 + .2 * smoothstep(.3, .5, abs(fract(vL.y * 38.) - .5));
          vec3 col = mix(vec3(1., .74, .42), vec3(1., .42, .11) * .7, rim) * ribs * uFlick;
          if (uMirror > .5) col *= .6; gl_FragColor = vec4(col, 1.); }`,
    });
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), shadeMat);
    shade.scale.set(1, 1.25, 1);
    shade.position.copy(tip).add(new THREE.Vector3(0, -0.08, 0));
    group.add(shade);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,200,130,0.8)'); grd.addColorStop(0.3, 'rgba(255,140,50,0.28)'); grd.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.setScalar(0.34);
    api.scene.add(glow);
    const light = api.addBoat({ s: 0.1, keep: true, power: 0.95 });
    light.mesh.visible = false; light.mesh.raycast = () => {};
    lamp = { shade, shadeMat, glow, light };
  }

  // place it: the stern seat under the person. `holder` sits still on the water (heading, place; the
  // ripples lie on it); `group` rocks.
  const holder = new THREE.Group();
  holder.rotation.y = -heading;
  const off = new THREE.Vector3((seatU * L) / 2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -heading);
  holder.position.set(at.x - off.x, 0, at.z - off.z);
  holder.add(group);
  api.scene.add(holder);

  const ripples = addRipples(api, holder, { rx: L * 0.48, rz: W * 0.95, reach: 0.75, contact: 0.07, time });   // an oval footprint round a pointed hull: keep its line faint
  const tmp = new THREE.Vector3();
  return {
    group,
    // the boat rocks gently; returns how high it sits right now (the person rides with it)
    update(t, lightPos, glow) {
      const bob = Math.sin(t * 0.9) * 0.008;
      group.position.y = bob;
      group.rotation.z = Math.sin(t * 0.7 + 1) * 0.016;
      group.rotation.x = Math.sin(t * 0.55) * 0.012;
      uniforms.uLight.value.copy(lightPos); uniforms.uGlow.value = glow;
      ripples.update(lightPos, glow);
      if (lamp) {
        group.updateMatrixWorld();
        lamp.shade.getWorldPosition(tmp);
        uniforms.uLantern.value.copy(tmp);
        const f = lamp.light.glow ? lamp.light.glow / 0.95 : 1;
        uniforms.uLanternOn.value = f;
        lamp.shadeMat.uniforms.uFlick.value = 0.85 + 0.2 * f;
        lamp.glow.position.copy(tmp);
        lamp.glow.material.opacity = 0.5 * f;
        lamp.light.follow = (b) => { b.group.position.copy(tmp); b.onWater = 0.5; };
      }
      return bob;
    },
  };
}
