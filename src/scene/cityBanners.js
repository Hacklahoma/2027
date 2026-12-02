// The sponsors' banners, unrolling from the city's glass vault once the city is built.
// Each is a cloth hanging from a rod on two cords tied to the vault's ribs. It waits rolled up, then
// unrolls down into view and sways in the water. Its logo is stitched in its tier's metal thread
// (gold, silver, bronze) and glows like the hero's wordmark. Hung alternately left and right down the
// avenue, highest tier nearest (layout in src/sponsors.js). Banners further back are cut shorter (as
// they'd look if they were all the same size), with their logos higher up the cloth. They're never
// hazed or softened by distance: the sponsors stay clear.
//
// Two ways to show them (src/sponsors.js picks; the page uses 'float'):
//   float: each banner stands in the street on a stone block (painted stone, cut from the city painting).
//     The block and the rolled banner come out of the water with the buildings; once the city is built,
//     floats on the banner's two top points carry it up out of its roll, trailing bubbles that rise and
//     clear, and it's left swaying in the water, most at the top. Lower and nearer than hanging, so the
//     sponsors sit at eye level in the middle of the view.
//   hang (?banners=hang): the first version, unrolling down from the glass vault.
import * as THREE from 'three';
import stoneUrl from '../assets/city2/stone.webp';

export const TIERS = {
  gold:   { w: 2.85, l: 8.8, metal: '#f0c46a' },
  silver: { w: 2.5, l: 8.0, metal: '#e8eef2' },
  bronze: { w: 2.15, l: 6.8, metal: '#dc9a5e' },
};
// floating banners are shorter (all of one is in view, floats to weight)
const FLOAT_LEN = { gold: 4.1, silver: 3.6, bronze: 3.0 };
const FLOAT_W = { gold: 2.4, silver: 2.15, bronze: 1.85 };
const LOGO_AT = { hang: 0.74, float: 0.42 };   // the logo's centre, as a share of the way down the cloth

const vert = /* glsl */`
  uniform float uTime, uDrop, uL, uSeed, uKick, uFloat;
  varying vec2 vUv; varying vec3 vV; varying float vRoll;
  // q: how free this part of the cloth is (0 where it's held), v: where it is along the cloth
  vec3 sway(float q, float v, float x){
    float a = q * q;
    return vec3(sin(uTime * 0.45 + uSeed) * 0.10 * a, uFloat * sin(uTime * 0.7 + uSeed) * 0.05 * q,
      sin(uTime * 0.6 + v * 2.2 + uSeed) * 0.22 * a + sin(x * 1.8 + uTime * 1.1 - v * 5.0) * 0.045 * q
      + uKick * sin(v * 3.2 - uTime * 3.4) * q * 0.5);
  }
  void main(){
    vUv = uv;
    float v = 1.0 - uv.y, x = position.x, d = uDrop;
    vec3 p;
    if (v <= d) { p = vec3(x, -v * uL, 0.0); vRoll = 0.0; }
    else {
      // the rest is wound in a roll hanging at the bottom of what's out
      float r = 0.045 + 0.12 * sqrt(1.0 - d);
      float th = (v - d) * uL / r;
      float rr = max(0.025, r * (1.0 - 0.12 * th / 6.2832));
      p = vec3(x, -d * uL - r - rr * sin(th) + r, -r + rr * cos(th) + 0.0);
      p.y -= 0.0;
      vRoll = 1.0;
    }
    // hanging: held at the top, free at the bottom. floating: held at the roll, free at the top
    float q = uFloat > 0.5 ? d - min(v, d) : min(v, d);
    p.y += uFloat * d * uL;
    p.z += (sin(x * 5.2 + uSeed) * 0.035 + sin(x * 9.7 - uSeed * 2.0) * 0.015) * (0.4 + 0.6 * q);
    p += sway(q, min(v, d), x);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vV = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */`
  precision highp float;
  uniform sampler2D uTex, uGlow;
  uniform float uTime, uSeed, uIn;   // uIn: 0..1 through its arrival out of the water
  uniform vec3 uMetal;
  varying vec2 vUv; varying vec3 vV; varying float vRoll;
  const vec3 DEEP = vec3(0.045, 0.16, 0.25);
  void main(){
    vec4 c = texture2D(uTex, vUv, -0.5);   // crisp: the logos stay sharp even far down the avenue
    if (c.a < 0.5) discard;
    vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
    if (!gl_FrontFacing) n = -n;
    // light from the surface above, and the water's own glow
    float l = 0.62 + 0.5 * clamp(dot(n, normalize(vec3(0.35, 0.55, 0.75))), 0.0, 1.0);
    vec3 col = c.rgb;
    float thread = smoothstep(0.35, 0.6, dot(col, vec3(0.333)));         // the stitched metal
    col *= mix(vec3(0.82, 0.93, 1.0) * l, vec3(1.08) * (0.85 + 0.15 * l), thread);   // the stitching stays bright
    // metal thread catches the light as the cloth moves
    col += thread * pow(clamp(dot(n, normalize(vec3(-0.2, 0.5, 0.85))), 0.0, 1.0), 6.0) * 0.35;
    // the name glows, like the hero's wordmark: its face lit from within (not shaded by the folds), and
    // two soft halos around it, breathing over seven seconds
    vec2 halo = texture2D(uGlow, vUv).rg;
    float breathe = 0.82 + 0.18 * sin(uTime * 0.8976 + uSeed);
    float face = thread * smoothstep(0.12, 0.35, halo.r);
    col = mix(col, c.rgb * 1.12, face);
    col += uMetal * (halo.r * 0.42 + halo.g * 0.3) * breathe * (1.0 - face * 0.6);
    if (!gl_FrontFacing) col = vec3(0.05, 0.08, 0.12) * l;  // the plain back of the cloth
    col = mix(col, DEEP, (1.0 - smoothstep(0.1, 0.95, uIn)) * 0.65);
    gl_FragColor = vec4(col, smoothstep(0.0, 0.6, uIn));
  }
`;

// bubbles trailing the floats as a banner rises, and a fizz from its block as it settles; they rise and clear
const bubVert = /* glsl */`
  attribute vec4 aBub;           // x: born (s after the build-in starts), y: size (m), z: seed, w: life (s)
  uniform float uAge, uPx;
  varying float vA, vBig;
  void main(){
    float age = uAge - aBub.x, size = aBub.y, sd = aBub.z, life = aBub.w;
    float big = smoothstep(0.035, 0.08, size);
    float k = clamp(age / life, 0.0, 1.0);
    vec3 p = position;
    p.y += age * (0.3 + size * 6.5) * (0.8 + fract(sd * 3.3) * 0.45);
    p.x += sin(age * (4.0 + fract(sd * 5.7) * 3.0) + sd * 6.28) * 0.05 * big + sin(age * 0.9 + sd * 17.0) * 0.1 * age * (1.0 - big);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(size * (1.0 + k * 0.3) * uPx / -mv.z, 1.2, 14.0);
    vA = step(0.0, age) * step(age, life) * smoothstep(0.0, 0.1, k) * smoothstep(1.0, 0.55, k) * (0.55 + 0.45 * fract(sd * 13.3));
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
    float a = mix(smoothstep(0.5, 0.05, r) * 1.15, ring * 0.6 + glint * 0.8, vBig);
    gl_FragColor = vec4(vec3(0.66, 0.92, 1.0) * a * vA * 0.7, 1.0);
  }
`;
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
const RISE = 2.8, EMERGE = 2.8;

/** The banner's cloth, painted on a canvas: fabric, metal trim, the spark, the logo (or the name), the tier. */
function cloth({ tier, logo, name, l, w, mode }) {
  const T = TIERS[tier];
  const rnd = mulberry(name.length * 97 + 5);   // the same weave every time
  const W = 512, H = Math.round((W * l) / w);
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);
  // the swallowtail cut at the free end: the bottom when hanging, the top when floating
  const up = mode === 'float', tail = W * (up ? 0.26 : 0.34);
  const shape = () => {
    g.beginPath();
    if (up) { g.moveTo(0, 0); g.lineTo(W / 2, tail); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(0, H); }
    else { g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W / 2, H - tail); g.lineTo(0, H); }
    g.closePath();
  };
  g.save(); shape(); g.clip();
  // deep ink-blue fabric, a little lighter down the middle, with a woven grain
  const bg = g.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#123a5a'); bg.addColorStop(0.5, '#1f5680'); bg.addColorStop(1, '#123a5a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.04})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 6 + rnd() * 30);
  }
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, rnd() < 0.5 ? 'rgba(120,170,210,0.06)' : 'rgba(0,10,25,0.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // metal trim: a band along the edges and the tail
  g.strokeStyle = T.metal; g.globalAlpha = 0.55; g.lineWidth = 9; shape(); g.stroke(); g.globalAlpha = 0.8;
  g.lineWidth = 2.5; g.beginPath();
  const m = 26;
  if (up) { g.moveTo(m, m * 1.6); g.lineTo(W / 2, tail + m * 0.9); g.lineTo(W - m, m * 1.6); g.lineTo(W - m, H - m); g.lineTo(m, H - m); }
  else { g.moveTo(m, m); g.lineTo(W - m, m); g.lineTo(W - m, H - m * 1.6); g.lineTo(W / 2, H - tail - m * 0.9); g.lineTo(m, H - m * 1.6); }
  g.closePath(); g.stroke();
  g.globalAlpha = 1;
  // the spark, then the logo, then the tier, in the lower part (where it hangs into view)
  const cx = W / 2, cy = H * LOGO_AT[mode];
  const star = (ctx, x, y, r) => {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 - Math.PI / 2, rr = k % 2 ? r * 0.22 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  };
  g.fillStyle = T.metal;
  g.fillRect(cx - 120, cy - 92, 240, 2); g.fillRect(cx - 120, cy + 92, 240, 2);
  g.font = '600 20px "DM Sans", Arial, sans-serif'; g.textAlign = 'center';
  g.fillText(tier.toUpperCase().split('').join('  '), cx, cy + 130);
  // the spark and the name: on the cloth, with a face that runs from near-white down to the metal (as the
  // hero's wordmark does), and the same shapes in white for the glow
  const face = g.createLinearGradient(0, cy - 150, 0, cy + 60);
  face.addColorStop(0, mixHex(T.metal, '#ffffff', 0.75)); face.addColorStop(1, mixHex(T.metal, '#ffffff', 0.2));
  const mark = (ctx, fill) => {
    ctx.fillStyle = fill; star(ctx, cx, cy - 130, 22);
    if (logo) {
      const lw = W * 0.8, lh = Math.min(160, (lw * logo.height) / logo.width), lw2 = (lh * logo.width) / logo.height;
      const off = document.createElement('canvas'); off.width = Math.ceil(lw2 * 2); off.height = Math.ceil(lh * 2);
      const o = off.getContext('2d'); o.drawImage(logo, 0, 0, lw2 * 2, lh * 2);
      o.globalCompositeOperation = 'source-in'; o.setTransform(2, 0, 0, 2, -(cx - lw2 / 2) * 2, -(cy - lh / 2) * 2);
      o.fillStyle = fill; o.fillRect(0, 0, W, H);
      ctx.drawImage(off, cx - lw2 / 2, cy - lh / 2, lw2, lh);
    } else {
      ctx.textAlign = 'center';
      const [a, ...rest] = name.split(' ');
      ctx.font = '600 70px "Cormorant Garamond", Georgia, serif'; ctx.fillText(a.toUpperCase(), cx, cy + 12);
      if (rest.length) { ctx.font = '500 23px "DM Sans", Arial, sans-serif'; ctx.fillText(rest.join(' ').toUpperCase().split('').join(' '), cx, cy + 52); }
    }
  };
  mark(g, face);
  g.restore();

  // the glow: the mark, softened twice (a tight halo in red, a wide one in green), at a quarter size
  const GW = 128, GH = Math.round((GW * H) / W);
  const mask = document.createElement('canvas'); mask.width = GW; mask.height = GH;
  const mk = mask.getContext('2d'); mk.scale(GW / W, GW / W); mark(mk, '#fff');
  const soft = (k, tint) => {
    const sm = document.createElement('canvas'); sm.width = Math.max(2, Math.round(GW / k)); sm.height = Math.max(2, Math.round(GH / k));
    const sc = sm.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(mask, 0, 0, sm.width, sm.height);
    const out = document.createElement('canvas'); out.width = GW; out.height = GH;
    const oc = out.getContext('2d'); oc.imageSmoothingQuality = 'high'; oc.drawImage(sm, 0, 0, GW, GH);
    oc.globalCompositeOperation = 'source-in'; oc.fillStyle = tint; oc.fillRect(0, 0, GW, GH);
    return out;
  };
  const glow = document.createElement('canvas'); glow.width = GW; glow.height = GH;
  const gc = glow.getContext('2d'); gc.fillStyle = '#000'; gc.fillRect(0, 0, GW, GH);
  gc.globalCompositeOperation = 'lighter';
  gc.drawImage(soft(3, '#f00'), 0, 0); gc.drawImage(soft(3, '#f00'), 0, 0);
  gc.drawImage(soft(9, '#0f0'), 0, 0); gc.drawImage(soft(9, '#0f0'), 0, 0); gc.drawImage(soft(9, '#0f0'), 0, 0);
  return { cv, glow };
}

function mixHex(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}

/**
 * Hang the banners. list: [{ name, tier, logo (url, optional), x, z, at }] (x, z: where it hangs, metres;
 * at: seconds after the build-in starts that it unrolls). vaultY(x): the vault's height at x.
 * orderAt(z): the draw order that puts a thing at depth z between the right buildings and mist.
 */
const V = new THREE.Vector3();

export async function hangBanners(scene, { list, mode = 'hang', vaultY, orderAt, uTime, uPx }) {
  const float = mode === 'float';
  const load = (url) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; });
  const [stoneImg, ...logos] = await Promise.all([float ? load(stoneUrl) : null, ...list.map((b) => (b.logo ? load(b.logo) : null))]);
  await document.fonts?.ready;
  const items = [], disposables = [];
  let stoneTex = null;
  if (float) {
    // the floats are glass: a soft light from above for them
    scene.add(new THREE.HemisphereLight(0xa8dcff, 0x0b1c28, 2.2));
    const sun = new THREE.DirectionalLight(0xd8f4ff, 1.6); sun.position.set(-3, 10, 6); scene.add(sun);   // the glint on the glass
    if (stoneImg) { stoneTex = new THREE.Texture(stoneImg); stoneTex.colorSpace = THREE.NoColorSpace; stoneTex.needsUpdate = true; disposables.push(stoneTex); }
  }
  const R = mulberry(23);
  const bp = [], ba = [];          // the banners' bubbles, all in one set of points
  const bubble = (x, y, z, born, size, life) => { bp.push(x, y, z); ba.push(born, size, R(), life); };

  list.forEach((b, i) => {
    const T = TIERS[b.tier];
    const w = float ? FLOAT_W[b.tier] : T.w;
    // hanging: further back, shorter (the far ones would look shorter if they were all the same size)
    const l = float ? FLOAT_LEN[b.tier] : T.l * Math.min(1, Math.max(0.72, 1 - (b.z - 13) * 0.03));
    const art = cloth({ ...b, logo: logos[i], l, w, mode });
    const tex = new THREE.CanvasTexture(art.cv);
    tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 16;
    const glowTex = new THREE.CanvasTexture(art.glow); glowTex.colorSpace = THREE.NoColorSpace;
    const metal = new THREE.Color(mixHex(T.metal, '#ffffff', 0.3));
    const g = new THREE.PlaneGeometry(w, l, 14, 60); g.translate(0, -l / 2, 0);   // y 0 at the top edge
    // (the vertex shader rebuilds y from the uv; the plane only gives it x and the uvs)
    const u = { uTex: { value: tex }, uTime, uDrop: { value: 0 }, uL: { value: l }, uSeed: { value: i * 2.3 }, uKick: { value: 0 },
      uFloat: { value: float ? 1 : 0 }, uIn: { value: float ? 0 : 1 },
      uGlow: { value: glowTex }, uMetal: { value: new THREE.Vector3(metal.r, metal.g, metal.b) } };
    // it writes depth, so drifting specks behind it don't show through the cloth
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, transparent: true, depthWrite: true });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
    const group = new THREE.Group();
    group.add(mesh);
    const order = orderAt(b.z);
    const parts = [], fades = [];
    let topG = null;
    const side = b.x < 0 ? -1 : 1;
    if (!float) {
      const cord = b.cord ?? 0.7, top = vaultY(b.x) - cord;   // the rod hangs on cords below the rib
      group.position.set(b.x, top, -b.z);
      // the rod, with metal finials, and two cords up to the rib
      const rodM = new THREE.MeshBasicMaterial({ color: new THREE.Color(T.metal).multiplyScalar(0.55) });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w + 0.3, 8), rodM); rod.rotation.z = Math.PI / 2; rod.position.y = 0.03;
      const fin = new THREE.SphereGeometry(0.07, 10, 8);
      const f1 = new THREE.Mesh(fin, rodM), f2 = new THREE.Mesh(fin, rodM); f1.position.set(-(w / 2 + 0.17), 0.03, 0); f2.position.set(w / 2 + 0.17, 0.03, 0);
      const cordG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2 + 0.1, 0.03, 0), new THREE.Vector3(-w / 2 + 0.25, cord, 0), new THREE.Vector3(w / 2 - 0.25, cord, 0), new THREE.Vector3(w / 2 - 0.1, 0.03, 0)]);
      const cordM = new THREE.LineBasicMaterial({ color: 0x0c1a24 });
      parts.push(rod, f1, f2, new THREE.Line(cordG, cordM));
      disposables.push(rodM, rod.geometry, fin, cordG, cordM);
    } else {
      // a block of the city's own stone, the rolled banner resting on top of it
      const SH = 0.55, base = SH + 0.06;
      group.position.set(b.x, base, -b.z);
      const sw = Math.min(1.05, w * 0.5);
      const shade = (k) => { const mm = new THREE.MeshBasicMaterial({ map: stoneTex, color: new THREE.Color(k, k, k), transparent: true }); fades.push([mm, k]); disposables.push(mm); return mm; };
      const sG = new THREE.BoxGeometry(sw, SH, 0.62);
      // faces: +x, −x, top, bottom, front, back (the painting already has its light; the sides are in shade)
      const stone = new THREE.Mesh(sG, [shade(0.62), shade(0.62), shade(1.15), shade(0.4), shade(1.0), shade(0.5)]);
      stone.position.set(0, -base + SH / 2, -0.04);
      const brass = new THREE.MeshLambertMaterial({ color: new THREE.Color(T.metal).multiplyScalar(0.8), transparent: true });
      fades.push([brass, 1]); disposables.push(brass);
      const ringG = new THREE.TorusGeometry(0.07, 0.018, 6, 14);
      const ring = new THREE.Mesh(ringG, brass); ring.position.set(0, -0.02, 0.27);
      const lineM = new THREE.LineBasicMaterial({ color: 0x0a1822, transparent: true });
      fades.push([lineM, 1]); disposables.push(lineM);
      const tieG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2 + 0.08, -0.02, -0.05), new THREE.Vector3(0, -0.04, 0.27), new THREE.Vector3(w / 2 - 0.08, -0.02, -0.05)]);
      const rollRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, w + 0.16, 8), brass); rollRod.rotation.z = Math.PI / 2; rollRod.position.z = -0.08;
      parts.push(stone, ring, new THREE.Line(tieG, lineM), rollRod);
      // the floats, tied to the swallowtail's two points
      topG = new THREE.Group();
      const floatG = new THREE.SphereGeometry(0.16, 16, 12);
      const glass = new THREE.MeshPhongMaterial({ color: 0xa9dcea, transparent: true, opacity: 0.78, emissive: 0x2a6676, specular: 0xffffff, shininess: 60 });   // pale sea-glass
      fades.push([glass, 0.78]); disposables.push(glass);
      const fl = new THREE.Mesh(floatG, glass), fr = new THREE.Mesh(floatG, glass);
      fl.position.set(-w / 2 + 0.1, 0.4, 0); fr.position.set(w / 2 - 0.1, 0.44, 0);
      const upG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2 + 0.02, 0, 0), new THREE.Vector3(-w / 2 + 0.1, 0.27, 0)]);
      const upG2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(w / 2 - 0.02, 0, 0), new THREE.Vector3(w / 2 - 0.1, 0.31, 0)]);
      topG.add(fl, fr, new THREE.Line(upG, lineM), new THREE.Line(upG2, lineM));
      for (const o of topG.children) o.renderOrder = order;
      parts.push(topG);
      disposables.push(sG, ringG, tieG, rollRod.geometry, floatG, upG, upG2);

      // bubbles: a fizz from the block as it settles, a trail from the floats as it rises, a puff when it's up
      const inAt = b.inAt ?? 0.7, wx = b.x, wz = -b.z;
      for (let k = 0; k < 16 + Math.floor(R() * 10); k++)
        bubble(wx + (R() - 0.5) * sw * 1.4, 0.15 + R() * SH, wz + 0.3 + (R() - 0.5) * 0.3, inAt + EMERGE * 0.45 + Math.pow(R(), 1.5) * 1.6, 0.02 + Math.pow(R(), 2) * 0.07, 1.6 + R() * 1.4);
      // the trail: from both floats, in uneven clusters, and some off the cloth's edges as it unrolls
      for (let k = 0; k < 54; k++) {
        const t = Math.pow(R(), 0.8), h = base + ease(t) * l, sd = R() < 0.5 ? 1 : -1, edge = R() < 0.3;
        bubble(wx + sd * (w / 2 - (edge ? 0 : 0.1)) + (R() - 0.5) * 0.25, h + (edge ? -R() * 0.6 * l * ease(t) : 0.3), wz + (R() - 0.5) * 0.3,
          b.at + t * RISE + R() * 0.15, 0.022 + Math.pow(R(), 2.2) * 0.1, 1.3 + R() * 1.5);
      }
      for (let k = 0; k < 14; k++)
        bubble(wx + (R() - 0.5) * w, base + l + 0.15 + R() * 0.35, wz + (R() - 0.5) * 0.3, b.at + RISE - 0.2 + R() * 0.6, 0.022 + Math.pow(R(), 2) * 0.08, 1.6 + R() * 1.3);
    }
    for (const o of parts) { group.add(o); o.renderOrder = order; }
    mesh.renderOrder = order;
    scene.add(group);
    disposables.push(tex, glowTex, g, m);
    items.push({ b, u, group, w, l, topG, fades, side, x: b.x });
  });

  let bubbles = null;
  if (bp.length) {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bg.setAttribute('aBub', new THREE.Float32BufferAttribute(ba, 4));
    const bm = new THREE.ShaderMaterial({ uniforms: { uAge: { value: -1 }, uPx }, vertexShader: bubVert, fragmentShader: bubFrag,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    bubbles = new THREE.Points(bg, bm); bubbles.frustumCulled = false; bubbles.renderOrder = 16;
    scene.add(bubbles); disposables.push(bg, bm);
  }

  return {
    /** age: seconds since the build-in started (negative: not yet). */
    update(age) {
      if (bubbles) bubbles.material.uniforms.uAge.value = age;
      for (const it of items) {
        if (float) {
          // out of the water with the buildings: drifting in a little from its side as the murk clears
          const a = Math.min(1, Math.max(0, (age - (it.b.inAt ?? 0.7)) / EMERGE));
          it.u.uIn.value = age < 0 ? 0 : a;
          it.group.position.x = it.x + it.side * 0.08 * it.b.z * (1 - easeOut(a));
          const op = Math.min(1, a / 0.6);
          for (const [mm, k] of it.fades) mm.opacity = op * (k < 1 && !mm.isMeshBasicMaterial ? k : 1);
          for (const [mm, k] of it.fades) if (mm.isMeshBasicMaterial) mm.color.setScalar(k * (0.35 + 0.65 * Math.min(1, a / 0.95)));
        }
        const s = age - it.b.at, D = float ? RISE : 2.2;
        const k = Math.min(1, Math.max(0, s / D));
        // hanging: it falls slowly at first, then the roll's weight carries it down, easing at the end
        // floating: the floats lift it, slowly at first, then they carry it up
        it.u.uDrop.value = ease(k);
        it.u.uKick.value = s > D ? 0.5 * Math.exp(-(s - D) * 1.1) : 0;
        if (it.topG) {
          // the same sway the shader gives the cloth's top edge (q = d, v = 0)
          const d = it.u.uDrop.value, t = uTime.value, sd = it.u.uSeed.value, a = d * d;
          it.topG.position.set(Math.sin(t * 0.45 + sd) * 0.1 * a, d * it.l + Math.sin(t * 0.7 + sd) * 0.05 * d,
            Math.sin(t * 0.6 + sd) * 0.22 * a + it.u.uKick.value * Math.sin(-t * 3.4) * d * 0.5);
        }
      }
    },
    /** Where each banner's logo is on screen (CSS pixels), once it's up; null before. */
    rects(camera, cw, ch) {
      return items.map((it) => {
        if (it.u.uDrop.value < 0.97) return null;
        const H = (512 * it.l) / it.w, px = it.l / H;           // metres per canvas pixel
        const yc = (float ? it.l : 0) - LOGO_AT[mode] * it.l, top = yc + 160 * px, bot = yc - 145 * px, hw = it.w * 0.42;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of [[-hw, top], [hw, top], [-hw, bot], [hw, bot]]) {
          V.set(x, y, 0).add(it.group.position).project(camera);
          const sx = ((V.x + 1) / 2) * cw, sy = ((1 - V.y) / 2) * ch;
          x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
        }
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      });
    },
    dispose() { disposables.forEach((d) => d.dispose()); },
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
