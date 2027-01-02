// 거리장(SDF)으로 동물을 한 덩어리로 조각하고, 표면 그물(surface nets)로 메시를 뽑는다.
const hyp = Math.hypot;
function rotM(rx = 0, ry = 0, rz = 0) { // 월드→로컬 (역회전) 3x3
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rz*Ry*Rx (three.js XYZ 순서) ; 역행렬 = 전치
  const m = [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz, cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz, -sy, sx * cy, cx * cy];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}
export function E(c, r, rot, o = {}) { // 타원체
  const M = rot ? rotM(...rot) : null, [rx, ry, rz] = r;
  const d = (x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2]; if (M) { const a = M[0] * px + M[1] * py + M[2] * pz, b = M[3] * px + M[4] * py + M[5] * pz, e = M[6] * px + M[7] * py + M[8] * pz; px = a; py = b; pz = e; }
    const k0 = hyp(px / rx, py / ry, pz / rz), k1 = hyp(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
  return { d, bc: c, br: Math.max(rx, ry, rz), ...o };
}
export const S = (c, r, o = {}) => ({ d: (x, y, z) => hyp(x - c[0], y - c[1], z - c[2]) - r, bc: c, br: r, ...o });
export function C(a, b, r1, r2 = r1, o = {}) { // 둥근 원뿔 (IQ)
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const d = (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const xx = (px * l2 - bx * yy) ** 2 + (py * l2 - by * yy) ** 2 + (pz * l2 - bz * yy) ** 2, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * xx;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(xx + z2) * il2 - r2; if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(xx + y2) * il2 - r1; return (Math.sqrt(xx * a2 * il2) + yy * rr) * il2 - r1; };
  return { d, bc: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], br: Math.sqrt(l2) / 2 + Math.max(r1, r2), ...o };
}
export const chain = (pts, o = {}) => { const out = []; for (let i = 0; i < pts.length - 1; i++) out.push(C(pts[i][0], pts[i + 1][0], pts[i][1], pts[i + 1][1], { k: .02, ...o })); return out; };
export function T(c, R, r, rot, o = {}) { // 도넛 (XZ 평면)
  const M = rot ? rotM(...rot) : null;
  return { d: (x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2]; if (M) { const a = M[0] * px + M[1] * py + M[2] * pz, b = M[3] * px + M[4] * py + M[5] * pz, e = M[6] * px + M[7] * py + M[8] * pz; px = a; py = b; pz = e; } return hyp(hyp(px, pz) - R, py) - r; }, bc: c, br: R + r, ...o };
}

const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);

export function sculpt(parts, { cell = .03, nreg = 8, noise = 0 } = {}) {
  parts = parts.flat(5).filter(Boolean);
  for (const p of parts) { p.k ??= .08; p.op ??= 'add'; p.reg ??= 0; }
  const pd = (p, x, y, z) => { if (p.mx) x = Math.abs(x); if (p.mz) z = Math.abs(z); return p.d(x, y, z); };
  const lb = (p, x, y, z) => { if (p.mx) x = Math.abs(x); if (p.mz) z = Math.abs(z); return hyp(x - p.bc[0], y - p.bc[1], z - p.bc[2]) - p.br; };
  const f = (x, y, z) => { let d = 1e9; for (const p of parts) { const l = lb(p, x, y, z);
      if (p.op === 'add') { if (l > d + p.k) continue; d = d > 1e8 ? pd(p, x, y, z) : smin(d, pd(p, x, y, z), p.k); }
      else { if (l > p.k) continue; d = smax(d, -pd(p, x, y, z), p.k); } }
    if (noise) d += noise * Math.sin(x * 23.1 + Math.sin(z * 17.3)) * Math.sin(y * 19.7 + 1.3) * Math.sin(z * 21.3 + x * 3.1);
    return d; };
  // 경계
  let mn = [1e9, 1e9, 1e9], mxx = [-1e9, -1e9, -1e9];
  for (const p of parts) if (p.op === 'add') for (const sx of p.mx ? [-1, 1] : [1]) for (const sz of p.mz ? [-1, 1] : [1]) { const c = [p.bc[0] * sx, p.bc[1], p.bc[2] * sz]; for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], c[i] - p.br - p.k); mxx[i] = Math.max(mxx[i], c[i] + p.br + p.k); } }
  mn = mn.map(v => v - cell * 2); mxx = mxx.map(v => v + cell * 2);
  const nx = Math.ceil((mxx[0] - mn[0]) / cell) + 1, ny = Math.ceil((mxx[1] - mn[1]) / cell) + 1, nz = Math.ceil((mxx[2] - mn[2]) / cell) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(mn[0] + i * cell, mn[1] + j * cell, mn[2] + k * cell);
  // 표면 그물: 칸마다 꼭짓점 하나
  const V = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), cid = (i, j, k) => (k * (ny - 1) + j) * (nx - 1) + i;
  const pos = [];
  const E12 = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { cv[q] = F[id(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1))]; if (cv[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E12) { if ((cv[a] < 0) === (cv[b] < 0)) continue; const t = cv[a] / (cv[a] - cv[b]); sx += (a & 1) + (((b & 1) - (a & 1)) * t); sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t); sz += ((a >> 2) & 1) + ((((b >> 2) & 1) - ((a >> 2) & 1)) * t); n++; }
    V[cid(i, j, k)] = pos.length / 3; pos.push(mn[0] + (i + sx / n) * cell, mn[1] + (j + sy / n) * cell, mn[2] + (k + sz / n) * cell);
  }
  // 면
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = F[id(i, j, k)] < 0;
    if (i < nx - 1 && v0 !== (F[id(i + 1, j, k)] < 0)) quad(V[cid(i, j - 1, k - 1)], V[cid(i, j, k - 1)], V[cid(i, j, k)], V[cid(i, j - 1, k)], !v0);
    if (j < ny - 1 && v0 !== (F[id(i, j + 1, k)] < 0)) quad(V[cid(i - 1, j, k - 1)], V[cid(i - 1, j, k)], V[cid(i, j, k)], V[cid(i, j, k - 1)], !v0);
    if (k < nz - 1 && v0 !== (F[id(i, j, k + 1)] < 0)) quad(V[cid(i - 1, j - 1, k)], V[cid(i, j - 1, k)], V[cid(i, j, k)], V[cid(i - 1, j, k)], !v0);
  }
  // 표면에 붙이기(뉴턴) + 법선 + 부위 색 가중치
  const nv = pos.length / 3, nrm = new Float32Array(nv * 3), reg = new Uint8Array(nv * nreg), e = cell * .5;
  const grad = (x, y, z) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
  for (let v = 0; v < nv; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    for (let it = 0; it < 2; it++) { const d = f(x, y, z), g = grad(x, y, z), gl = g[0] ** 2 + g[1] ** 2 + g[2] ** 2; if (gl < 1e-12) break; const s = d * 2 * e / gl; x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    const g = grad(x, y, z), gl = hyp(...g) || 1; nrm[v * 3] = g[0] / gl; nrm[v * 3 + 1] = g[1] / gl; nrm[v * 3 + 2] = g[2] / gl;
    // 색: 표면에 가까운 부품일수록 큰 가중치
    const w = new Float32Array(nreg); let dmin = 1e9; const ds = [];
    for (const p of parts) { if (lb(p, x, y, z) > .4) continue; const d = Math.abs(pd(p, x, y, z)); ds.push([p, d]); if (d < dmin) dmin = d; }
    let tot = 0;
    for (const [p, d] of ds) { const bw = Math.max(p.cb ?? p.k * .5, .015), t = 1 - (d - dmin) / bw; if (t <= 0) continue; const ww = t * t * (p.cw ?? 1); let r = typeof p.reg === 'function' ? p.reg(x, y, z) : p.reg;
      if (Array.isArray(r)) r.forEach((q, i) => { if (q) { w[i] += ww * q; tot += ww * q; } }); else { w[r] += ww; tot += ww; } }
    for (let i = 0; i < nreg; i++) reg[v * nreg + i] = Math.round(255 * w[i] / (tot || 1));
  }
  return { pos: new Float32Array(pos), nrm, reg, idx: nv < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), nreg };
}

// 저장 형식: [u32 nv, u32 ni, u32 nreg, u32 idxBytes] [f32 bbox 6] [i16 pos*3 양자화] [i8 nrm*3] [u8 reg*nreg] [idx]
export function pack(m) {
  const nv = m.pos.length / 3, ni = m.idx.length, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], m.pos[i * 3 + a]); mx[a] = Math.max(mx[a], m.pos[i * 3 + a]); }
  const ib = m.idx.BYTES_PER_ELEMENT, pad4 = n => (n + 3) & ~3;
  const sz = 16 + 24 + pad4(nv * 6) + pad4(nv * 3) + pad4(nv * m.nreg) + ni * ib, buf = new ArrayBuffer(sz), dv = new DataView(buf); let o = 0;
  [nv, ni, m.nreg, ib].forEach(v => { dv.setUint32(o, v, true); o += 4; }); [...mn, ...mx].forEach(v => { dv.setFloat32(o, v, true); o += 4; });
  const P = new Int16Array(buf, o, nv * 3); for (let i = 0; i < nv * 3; i++) { const a = i % 3; P[i] = Math.round(((m.pos[i] - mn[a]) / (mx[a] - mn[a] || 1)) * 65535 - 32768); } o += pad4(nv * 6);
  const N = new Int8Array(buf, o, nv * 3); for (let i = 0; i < nv * 3; i++) N[i] = Math.round(m.nrm[i] * 127); o += pad4(nv * 3);
  new Uint8Array(buf, o, nv * m.nreg).set(m.reg); o += pad4(nv * m.nreg);
  (ib === 2 ? new Uint16Array(buf, o, ni) : new Uint32Array(buf, o, ni)).set(m.idx);
  return Buffer.from(buf);
}

// v2 저장 형식(작게): 'WMK2' [u32 nv, ni, nreg] [f32 bbox 6] [i16 위치 델타(12비트, 축별)] [u8 reg*nreg] [i32 면 번호 델타] → gzip
import zlib from 'zlib';
export function pack2(m) {
  const nv = m.pos.length / 3, ni = m.idx.length, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], m.pos[i * 3 + a]); mx[a] = Math.max(mx[a], m.pos[i * 3 + a]); }
  const pad4 = n => (n + 3) & ~3, sz = 16 + 24 + pad4(nv * 6) + pad4(nv * m.nreg) + ni * 4, buf = new ArrayBuffer(sz), dv = new DataView(buf); let o = 0;
  [0x324b4d57, nv, ni, m.nreg].forEach(v => { dv.setUint32(o, v, true); o += 4; }); [...mn, ...mx].forEach(v => { dv.setFloat32(o, v, true); o += 4; });
  const P = new Int16Array(buf, o, nv * 3); for (let a = 0; a < 3; a++) { let prev = 0; for (let i = 0; i < nv; i++) { const q = Math.round(((m.pos[i * 3 + a] - mn[a]) / (mx[a] - mn[a] || 1)) * 4095); P[a * nv + i] = q - prev; prev = q; } } o += pad4(nv * 6);
  new Uint8Array(buf, o, nv * m.nreg).set(m.reg); o += pad4(nv * m.nreg);
  const I = new Int32Array(buf, o, ni); let prev = 0; for (let i = 0; i < ni; i++) { I[i] = m.idx[i] - prev; prev = m.idx[i]; }
  return zlib.gzipSync(Buffer.from(buf), { level: 9 });
}
