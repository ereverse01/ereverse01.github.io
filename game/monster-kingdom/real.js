// 미리 조각해 둔 동물 모델(real/*.bin)을 불러와 색·털·눈을 입힌다.
import * as THREE from 'three';
export const REAL = {}; let META = {};
const pad4 = n => (n + 3) & ~3;
function parse2(buf) {
  const dv = new DataView(buf), nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), nreg = dv.getUint32(12, true), bb = [0, 1, 2, 3, 4, 5].map(i => dv.getFloat32(16 + i * 4, true)); let o = 40;
  const P = new Int16Array(buf, o, nv * 3); o += pad4(nv * 6); const R = new Uint8Array(buf, o, nv * nreg); o += pad4(nv * nreg); const D = new Int32Array(buf, o, ni);
  const pos = new Float32Array(nv * 3); for (let a = 0; a < 3; a++) { let q = 0; for (let i = 0; i < nv; i++) { q += P[a * nv + i]; pos[i * 3 + a] = bb[a] + q / 4095 * (bb[a + 3] - bb[a]); } }
  const I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let v = 0; for (let i = 0; i < ni; i++) { v += D[i]; I[i] = v; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
  return { pos: g.attributes.position, nrm: g.attributes.normal, idx: g.index, reg: R, nreg, nv };
}
const gunzip = async ab => new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
function parse(buf) {
  if (new DataView(buf).getUint32(0, true) === 0x324b4d57) return parse2(buf);
  const dv = new DataView(buf), nv = dv.getUint32(0, true), ni = dv.getUint32(4, true), nreg = dv.getUint32(8, true), ib = dv.getUint32(12, true), bb = [0, 1, 2, 3, 4, 5].map(i => dv.getFloat32(16 + i * 4, true)); let o = 40;
  const P = new Int16Array(buf, o, nv * 3); o += pad4(nv * 6); const N = new Int8Array(buf, o, nv * 3); o += pad4(nv * 3); const R = new Uint8Array(buf, o, nv * nreg); o += pad4(nv * nreg);
  const I = ib === 2 ? new Uint16Array(buf, o, ni) : new Uint32Array(buf, o, ni);
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) { const a = i % 3; pos[i] = bb[a] + (P[i] + 32768) / 65535 * (bb[a + 3] - bb[a]); nrm[i] = N[i] / 127; }
  return { pos: new THREE.BufferAttribute(pos, 3), nrm: new THREE.BufferAttribute(nrm, 3), idx: new THREE.BufferAttribute(I, 1), reg: R, nreg, nv };
}
export async function loadReal(base = 'real/') {
  try { META = await (await fetch(base + 'meta.json')).json(); } catch (e) { return; }
  await Promise.all(Object.keys(META).map(async k => { try {
    let r = await fetch(base + k + '.bin'), z;
    if (r.ok) z = await r.arrayBuffer(); else { const j = await (await fetch(base + k + '.json')).json(); z = Uint8Array.from(atob(j.gz), c => c.charCodeAt(0)); }
    REAL[k] = { ...parse(await gunzip(z)), meta: META[k] }; } catch (e) { console.warn('model', k, e); } }));
}
const C = c => new THREE.Color(c);
export function palette(kind, col) {
  const b = C(col), hsl = {}; b.getHSL(hsl);
  const light = META[kind]?.light ? C(META[kind].light) : b.clone().lerp(C(0xfff4e0), .55);
  return [b, light, C(0x2a1c1c), C(0xe8949e), b.clone().multiplyScalar(.62), C(0xf6f1ea), C(0xf08a2a), C(0x121016)].map((c, i) => META[kind]?.pal?.[i] != null ? C(META[kind].pal[i]) : c);
}
/* 털: 껍질 여러 겹 (각 겹에서 털 가닥 자리만 남김) */
function furMat(base, h, den, len) {
  const m = base.clone(); m.userData.h = h;
  m.onBeforeCompile = sh => {
    sh.uniforms.uH = { value: h }; sh.uniforms.uDen = { value: den }; sh.uniforms.uLen = { value: len };
    sh.vertexShader = 'uniform float uH; uniform float uLen; uniform float uDen; attribute float fm; varying vec3 vFP; varying float vFm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * uH * uLen + vec3(0.,-1.,0.) * uH * uH * uLen * .5; vFP = mat3(.8,.36,-.48, -.6,.48,-.64, .0,.8,.6) * position * uDen; vFm = fm;');
    sh.fragmentShader = 'uniform float uH; varying vec3 vFP; varying float vFm;\nfloat hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { if (vFm < .5) discard; vec3 cp = floor(vFP), fp = fract(vFP) - (.3 + .4 * vec3(hh(cp + 1.7), hh(cp + 3.1), hh(cp + 5.3))); float n = hh(cp), r = length(fp); if (r > .42 * (1. - uH * .8) || n * .75 + .25 < uH) discard; diffuseColor.rgb *= mix(.66, 1.1, uH) * (.92 + .16 * hh(cp + 9.)); }`);
  };
  m.customProgramCacheKey = () => 'fur'; return m;
}
export function realBody(kind, col, { rnd = Math.random, eyeCol = 0x1a1010, toon = false } = {}) {
  const R = REAL[kind]; if (!R) return null; const mt = R.meta, pal = palette(kind, col), g = new THREE.Group(), anims = [], blink = [];
  const cols = new Float32Array(R.nv * 3); for (let v = 0; v < R.nv; v++) { let r = 0, gg = 0, b = 0; for (let i = 0; i < R.nreg; i++) { const w = R.reg[v * R.nreg + i] / 255; if (!w) continue; r += pal[i].r * w; gg += pal[i].g * w; b += pal[i].b * w; } cols[v * 3] = r; cols[v * 3 + 1] = gg; cols[v * 3 + 2] = b; }
  const fm = new Float32Array(R.nv); for (let v = 0; v < R.nv; v++) { let w = 0; for (const i of mt.nofur ?? []) w += R.reg[v * R.nreg + i] / 255; fm[v] = 1 - Math.min(1, w * 1.6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('fm', new THREE.BufferAttribute(fm, 1)); geo.setAttribute('position', R.pos); geo.setAttribute('normal', R.nrm); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.setIndex(R.idx); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: mt.rough ?? (mt.cute ? .45 : .62), clearcoat: mt.coat ?? (mt.cute ? .35 : .15), clearcoatRoughness: .5, sheen: mt.fur ? .6 : mt.cute ? .35 : 0, sheenColor: C(0xffffff), sheenRoughness: .6, transparent: !!mt.opacity, opacity: mt.opacity ?? 1, side: mt.opacity ? THREE.DoubleSide : THREE.FrontSide, depthWrite: !mt.opacity });
  const body = new THREE.Mesh(geo, skin); g.add(body);
  if (mt.fur) { const n = mt.fur.n ?? 14, base = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); for (let i = 1; i <= n; i++) g.add(new THREE.Mesh(geo, furMat(base, i / n, mt.fur.den, mt.fur.len))); }
  // 눈
  const eyeM = new THREE.MeshPhysicalMaterial({ color: eyeCol, roughness: .05, clearcoat: 1, clearcoatRoughness: .02 }), irisM = new THREE.MeshPhysicalMaterial({ color: mt.iris ?? 0x4a2a14, roughness: .2, clearcoat: 1 }), hiM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const FWD = new THREE.Vector3(0, 0, 1), blushM = new THREE.MeshBasicMaterial({ color: 0xff7fa0, transparent: true, opacity: .45, depthWrite: false });
  for (const e of mt.eyes ?? []) for (const s of e.mirror === false ? [1] : [1, -1]) { const sy = e.sy ?? 1;
    const eg = new THREE.Group(), n = new THREE.Vector3(e.n[0] * s, e.n[1], e.n[2]).normalize(); eg.position.set(e.p[0] * s, e.p[1], e.p[2]); eg.quaternion.setFromUnitVectors(FWD, n); { body.updateMatrixWorld(true); const hit = new THREE.Raycaster(eg.position.clone().addScaledVector(n, 3), n.clone().negate()).intersectObject(body, false)[0]; if (hit) eg.position.copy(hit.point).addScaledVector(n, toon ? e.r * .1 : -e.r * (e.sink ?? .35)); }
    const ball = new THREE.Group(), r = toon ? e.r * .5 : e.r; const sp = new THREE.SphereGeometry(1, 32, 24);
    const eb = new THREE.Mesh(sp, eyeM); eb.scale.set(r, r * sy, r * .9); ball.add(eb);
    if (!e.dark && !toon) { const ir = new THREE.Mesh(sp, irisM); ir.scale.set(r * .78, r * .78 * (e.sy ?? 1), r * .2); ir.position.z = r * .72; ball.add(ir); const pu = new THREE.Mesh(sp, eyeM); pu.scale.set(e.slit ? r * .13 : r * .42, (e.slit ? r * .66 : r * .42) * sy, r * .12); pu.position.z = r * .84; ball.add(pu); }
    const hl = new THREE.Mesh(sp, hiM); const hk = toon ? .9 : mt.cute ? 1.45 : 1; hl.scale.set(r * .2 * hk, r * .2 * hk, r * .06); hl.position.set(-r * .3 * s, r * .32 * sy, r * .9); ball.add(hl);
    const h2 = new THREE.Mesh(sp, hiM); h2.scale.set(r * .08 * hk, r * .08 * hk, r * .04); h2.position.set(r * .28 * s, -r * .3, r * .92); ball.add(h2);
    eg.add(ball); g.add(eg); blink.push(ball);
    if (mt.cute && !e.noBlush && !toon) { body.updateMatrixWorld(true); const o = eg.position.clone().add(new THREE.Vector3((Math.sign(eg.position.x) || 1) * r * .75, -r * 1.2, 0));
      const rc = new THREE.Raycaster(o.clone().addScaledVector(n, 3), n.clone().negate()), hit = rc.intersectObject(body, false)[0];
      if (hit) { const nn = hit.face.normal.clone(), bl = new THREE.Mesh(sp, blushM); bl.scale.set(r * .75, r * .45, r * .08); bl.position.copy(hit.point).addScaledVector(nn, -r * .02); bl.quaternion.setFromUnitVectors(FWD, nn); g.add(bl); } }
  }
  // 가는 부위(수염·더듬이·다리·촉수)
  const tubeM = {}; const tm = reg => tubeM[reg] ??= new THREE.MeshPhysicalMaterial({ color: pal[reg], roughness: .5, clearcoat: .3, transparent: !!mt.opacity && reg !== 7, opacity: reg === 5 && mt.whisk ? .85 : (mt.opacity ?? 1) });
  for (const t of mt.tubes ?? []) for (const s of t.mx ? [1, -1] : [1]) {
    const pts = t.pts.map(p => new THREE.Vector3(p[0] * s, p[1], p[2])), curve = new THREE.CatmullRomCurve3(pts);
    const tg = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 6), 1, 8), pp = tg.attributes.position, nn = tg.attributes.normal, seg = Math.max(8, pts.length * 6);
    for (let i = 0; i < pp.count; i++) { const u = Math.floor(i / 9) / seg, rr = t.r[0] + (t.r[1] - t.r[0]) * u, c = curve.getPointAt(Math.min(1, u)); pp.setXYZ(i, c.x + nn.getX(i) * rr, c.y + nn.getY(i) * rr, c.z + nn.getZ(i) * rr); }
    const m = new THREE.Mesh(tg, tm(t.reg ?? 0)); g.add(m);
    if (t.end) { const b = new THREE.Mesh(new THREE.SphereGeometry(t.end, 12, 8), tm(t.endReg ?? t.reg ?? 0)); b.position.copy(pts[pts.length - 1]); g.add(b); }
    if (t.sway) { const pivot = pts[0].clone(), grp = new THREE.Group(); grp.position.copy(pivot); m.position.sub(pivot); grp.add(m); g.add(grp); const ph = rnd() * 6; anims.push(tt => { grp.rotation.x = Math.sin(tt * 2.2 + ph) * t.sway; grp.rotation.z = Math.cos(tt * 1.7 + ph) * t.sway * .6; }); }
  }
  for (const b of mt.balls ?? []) { const m = new THREE.Mesh(new THREE.SphereGeometry(b.r, 16, 12), tm(b.reg ?? 0)); m.position.set(...b.p); g.add(m); }
  // 날개 (그림 무늬 + 투명)
  for (const w of mt.wings ?? []) for (const s of w.single ? [1] : [1, -1]) {
    const tex = wingTex(w, pal), pg = new THREE.PlaneGeometry(w.w, w.h, 12, 8), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) + w.w / 2; pp.setZ(i, -Math.pow(x / w.w, 2) * (w.bend ?? .25)); pp.setX(i, x); pp.setY(i, pp.getY(i) + ((w.hy ?? .5) - .5) * w.h); }
    pg.computeVertexNormals();
    const m = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, alphaTest: .05, side: THREE.DoubleSide, roughness: w.glass ? .05 : .55, clearcoat: w.glass ? 1 : .2, depthWrite: !w.glass, opacity: w.glass ? .85 : 1 }));
    const wg = new THREE.Group(); wg.rotation.order = 'ZYX'; wg.position.set(w.at[0] * s, w.at[1], w.at[2]); wg.scale.x = s; wg.rotation.set(w.rot?.[0] ?? 0, (w.rot?.[1] ?? 0) * s, (w.rot?.[2] ?? 0) * s); wg.add(m); g.add(wg);
    const ph = w.phase ?? 0, base = wg.rotation.y; anims.push(tt => { wg.rotation.y = base + s * Math.sin(tt * (w.speed ?? 3) + ph) * (w.flap ?? .25); });
  }
  const bb = geo.boundingBox;
  return { group: g, body, anims, blink, mt, sx: Math.max(-bb.min.x, bb.max.x), sz: Math.max(-bb.min.z, bb.max.z), top: bb.max.y };
}
function wingTex(w, pal) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * w.h / w.w); const x = c.getContext('2d'), W = c.width, H = c.height;
  const shape = new Path2D(); const pts = w.shape; shape.moveTo(pts[0][0] * W, pts[0][1] * H); for (let i = 1; i < pts.length; i += 2) shape.quadraticCurveTo(pts[i][0] * W, pts[i][1] * H, pts[(i + 1) % pts.length][0] * W, pts[(i + 1) % pts.length][1] * H);
  x.save(); x.clip(shape);
  if (w.glass) { x.fillStyle = 'rgba(235,245,255,.28)'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(60,45,35,.75)'; x.lineWidth = 3; }
  else { const gr = x.createRadialGradient(0, H * .5, 10, 0, H * .5, W); gr.addColorStop(0, '#' + pal[0].clone().lerp(new THREE.Color(0xffffff), .35).getHexString()); gr.addColorStop(.6, '#' + pal[0].getHexString()); gr.addColorStop(1, '#' + pal[4].getHexString()); x.fillStyle = gr; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(30,15,20,.85)'; x.lineWidth = 5; }
  for (const v of w.veins ?? []) { x.beginPath(); x.moveTo(v[0][0] * W, v[0][1] * H); for (let i = 1; i < v.length; i++) x.lineTo(v[i][0] * W, v[i][1] * H); x.stroke(); }
  if (!w.glass) { x.lineWidth = w.bat ? 12 : 34; x.strokeStyle = w.bat ? '#' + pal[4].clone().multiplyScalar(.6).getHexString() : '#1a1014'; x.stroke(shape); x.fillStyle = '#fff'; const n = 9; for (let i = 0; i < n; i++) { const p = w.dots?.[i]; if (!p) break; x.beginPath(); x.arc(p[0] * W, p[1] * H, 7, 0, 7); x.fill(); }
    if (w.eye) { const [ex, ey, er] = w.eye; [[1, '#1a1014'], [.72, '#ffb84a'], [.42, '#1a1014'], [.14, '#ffffff']].forEach(([f, cl]) => { x.fillStyle = cl; x.beginPath(); x.arc(ex * W, ey * H, er * W * f, 0, 7); x.fill(); }); } }
  else { x.lineWidth = 4; x.strokeStyle = 'rgba(60,45,35,.8)'; x.stroke(shape); }
  x.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
