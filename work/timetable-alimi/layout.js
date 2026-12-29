// 대시보드 카드 자리 계산 (12칸 눈금). 자리 = {x, y, w, h}
(function (root) {
  const N = 12;
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clamp = p => { const w = Math.min(N, Math.max(2, Math.round(p.w))), h = Math.min(60, Math.max(2, Math.round(p.h))); return { x: Math.min(N - w, Math.max(0, Math.round(p.x))), y: Math.max(0, Math.round(p.y)), w, h }; };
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
  root.LAY = { N, settle, fill, starter, clamp, anyHit };
  if (typeof module !== 'undefined') module.exports = root.LAY;
})(typeof window !== 'undefined' ? window : globalThis);
