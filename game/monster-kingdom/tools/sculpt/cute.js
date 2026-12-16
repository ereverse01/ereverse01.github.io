// 귀여운 캐릭터 비율: 몸 변형(bp 기준 bs배) + 머리 부위(sel) 확대(piv 기준 hs배) + 눈 크기(eyeK)
export const CUTE = {
  dog: { bs: [1, .8, 1], sel: p => p[1] > 2.15, piv: [0, 2.45, .45], hs: [1.55, 1.55, 1.2], eyeK: 2.2 },
  cat: { bs: [1, .82, 1], sel: p => p[1] > 1.9, piv: [0, 2.15, .35], hs: [1.5, 1.5, 1.25], eyeK: 2.0 },
  rabbit: { bs: [1, .8, 1], sel: p => p[1] > 1.45, piv: [0, 1.7, .4], hs: [1.45, 1.4, 1.2], eyeK: 1.9 },
  bear: { bs: [1, .78, 1], sel: p => p[1] > 2.55, piv: [0, 2.8, .3], hs: [1.5, 1.5, 1.2], eyeK: 2.2 },
  whale: { bp: [0, 1.3, 0], bs: [.8, 1.15, 1.15], eyeK: 2.0 },
  fish: { bp: [0, 1.4, 0], bs: [.85, 1.08, 1.1], eyeK: 1.5 },
  jelly: { eyeK: 1.7 },
  chick: { bs: [1, .9, 1], sel: p => p[1] > 1.45, piv: [0, 1.8, .3], hs: [1.3, 1.3, 1.2], eyeK: 2.0 },
  butterfly: { sel: p => p[1] > 2.3, piv: [0, 2.45, .15], hs: [1.5, 1.5, 1.5], eyeK: 1.4 },
  bee: { bp: [0, 1.0, 0], bs: [.9, 1.08, 1.08], sel: p => p[0] > .85, piv: [1.0, 1.1, 0], hs: [1.4, 1.4, 1.4], eyeK: 1.35 },
};
export function cutify(def, cfg) {
  if (!cfg) return def;
  const bp = cfg.bp ?? [0, 0, 0], bs = cfg.bs ?? [1, 1, 1], hs = cfg.hs ?? [1, 1, 1], sel = cfg.sel ?? (() => false);
  const B = p => p.map((v, i) => bp[i] + (v - bp[i]) * bs[i]), Bi = p => p.map((v, i) => bp[i] + (v - bp[i]) / bs[i]);
  const pv = cfg.piv ? B(cfg.piv) : [0, 0, 0], H = p => p.map((v, i) => pv[i] + (v - pv[i]) * hs[i]), Hi = p => p.map((v, i) => pv[i] + (v - pv[i]) / hs[i]);
  const T = (p, head) => head ? H(B(p)) : B(p), Ti = (p, head) => head ? Bi(Hi(p)) : Bi(p);
  const parts = def.parts.flat(5).filter(Boolean).map(pt => {
    const head = sel(pt.bc), mn = Math.min(...bs, ...(head ? hs.map((h, i) => h * bs[i]) : [9])), mx = Math.max(...bs, ...(head ? hs.map((h, i) => h * bs[i]) : [0]));
    const d0 = pt.d, r0 = pt.reg;
    return { ...pt, d: (x, y, z) => { const q = Ti([x, y, z], head); return d0(q[0], q[1], q[2]) * mn; }, bc: T(pt.bc, head), br: pt.br * mx,
      reg: typeof r0 === 'function' ? (x, y, z) => { const q = Ti([x, y, z], head); return r0(q[0], q[1], q[2]); } : r0 };
  });
  const tp = p => T(p, sel(p));
  const out = { ...def, parts };
  out.eyes = def.eyes?.map(e => ({ ...e, p: tp(e.p), r: e.r * cfg.eyeK }));
  out.tubes = def.tubes?.map(t => ({ ...t, pts: t.pts.map(tp), r: t.r.map(v => v * (sel(t.pts[0]) ? Math.max(...hs) : 1)) }));
  out.balls = def.balls?.map(b => ({ ...b, p: tp(b.p) }));
  out.wings = def.wings?.map(w => ({ ...w, at: B(w.at) }));
  out.pad = { ...def.pad }; if (def.pad.p) out.pad.p = B(def.pad.p); else { const q = B([def.pad.x ?? 0, def.pad.y, 0]); out.pad.x = q[0]; out.pad.y = q[1]; }
  delete out.fur; out.cute = 1;
  return out;
}
