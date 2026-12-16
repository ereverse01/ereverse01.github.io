// node build2.js 출력폴더 [종류…]  → 종류.bin(gzip v2) + meta.json
import { sculpt, pack2 } from './sdf.js';
import { KINDS } from './kinds.js';
import { KINDS2 } from './kinds2.js';
import { CUTE, cutify } from './cute.js';
import fs from 'fs';
const out = process.argv[2], only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });
const metaPath = out + '/meta.json', meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath)) : {};
for (const [k, def0] of Object.entries({ ...KINDS, ...KINDS2 })) {
  if (only.length && !only.includes(k)) continue;
  const def = cutify(def0, CUTE[k] ?? { eyeK: 1 });
  const t = Date.now(), m = sculpt(def.parts, { cell: def.cell ?? .03, noise: def.noise ?? 0 }), b = pack2(m);
  fs.writeFileSync(`${out}/${k}.bin`, b);
  const { parts, cell, noise, ...rest } = def; meta[k] = rest;
  console.log(k, 'verts', m.pos.length / 3, (b.length / 1024).toFixed(0) + 'KB', Date.now() - t + 'ms');
}
fs.writeFileSync(metaPath, JSON.stringify(meta));
