// 대시보드 카드 자리 계산 (너비 12칸). 자리 = {x, y, w, h}. 너비는 1/16칸, 높이는 1/4칸씩 바뀐다 (2의 거듭제곱이라 소수 오차가 없음)
(function (root) {
  const N = 12, SX = 16, SY = 4, rx = v => Math.round(v * SX) / SX, ry = v => Math.round(v * SY) / SY;
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clamp = p => { const w = Math.min(N, Math.max(1, rx(p.w))), h = Math.min(60, Math.max(2, ry(p.h))); return { x: Math.min(N - w, Math.max(0, rx(p.x))), y: Math.max(0, ry(p.y)), w, h }; };
  // 끄는 카드의 가장자리가 다른 카드나 화면 끝에 아주 가까우면(tx, ty 이내) 딱 맞춘다. size: 크기를 바꾸는 중인지
  function snap(p, others, size, tx, ty) {
    const q = { ...p }, near = (v, list, t) => { let best = null; list.forEach(e => { const d = Math.abs(e - v); if (d <= t && (best === null || d < Math.abs(best - v))) best = e; }); return best; };
    [['x', 'w', tx, [0, N]], ['y', 'h', ty, [0]]].forEach(([a, s, t, edge]) => {
      const list = edge.concat(others.flatMap(o => [o[a], o[a] + o[s]])), end = near(p[a] + p[s], list, t);
      if (size) { if (end !== null) q[s] = end - p[a]; return; }
      const start = near(p[a], list, t);
      if (start !== null) q[a] = start; else if (end !== null) q[a] = end - p[s];
    });
    return q;
  }
  // first(방금 움직인 카드)는 그 자리에 두고, 겹치는 카드만 아래로 민다
  function settle(lay, first) {
    const keys = Object.keys(lay).sort((a, b) => (b === first) - (a === first) || lay[a].y - lay[b].y || lay[a].x - lay[b].x), done = {};
    keys.forEach(k => {
      const p = clamp(lay[k]);
      for (let o; (o = Object.values(done).find(q => hit(p, q)));) p.y = o.y + o.h;
      done[k] = p;
    });
    return done;
  }
  // 자리가 없는 카드를 빈자리에 넣는다. size = {이름: [너비, 높이]}
  function fill(lay, keys, size) {
    const out = {};
    keys.filter(k => lay[k]).forEach(k => { out[k] = clamp(lay[k]); });
    keys.filter(k => !lay[k]).forEach(k => {
      const [w, h] = size[k] || [4, 8];
      for (let y = 0; !out[k]; y++) for (let x = 0; x <= N - w; x++) { const p = { x, y, w, h }; if (!Object.values(out).some(q => hit(p, q))) { out[k] = p; break; } }
    });
    return settle(out);
  }
  // 처음 배치에서 고른 카드만 남기고, 통째로 빈 줄은 당겨 올린다
  function starter(base, keys, size) {
    const out = {}; keys.forEach(k => { if (base[k]) out[k] = { ...base[k] }; });
    const rows = new Set(); Object.values(out).forEach(p => { for (let y = p.y; y < p.y + p.h; y++) rows.add(y); });
    Object.values(out).forEach(p => { let gap = 0; for (let y = 0; y < p.y; y++) if (!rows.has(y)) gap++; p.y -= gap; });
    return fill(out, keys, size);
  }
  const anyHit = lay => { const v = Object.values(lay); return v.some((a, i) => v.some((b, j) => j > i && hit(a, b))); };
  root.LAY = { N, snap, settle, fill, starter, clamp, anyHit };
  if (typeof module !== 'undefined') module.exports = root.LAY;
})(typeof window !== 'undefined' ? window : globalThis);
