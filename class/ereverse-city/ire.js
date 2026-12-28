/* 이레(머리를 묶고 고양이 가방을 멘 안내 캐릭터) 모델: 예전 세계지도(world.js)와 본도 지도(hub.js)가 함께 쓴다. */
var EreverseIre = (function () {
"use strict";
const M = EreverseModels.M;
function mesh(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; return m; }
  function smoothen(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry, q = g.parameters || {}; let n = null;
      if (g.type === "SphereGeometry") n = new THREE.SphereGeometry(q.radius, Math.max(q.widthSegments, 40), Math.max(q.heightSegments, 28), q.phiStart, q.phiLength, q.thetaStart, q.thetaLength);
      else if (g.type === "CylinderGeometry") n = new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, Math.max(q.radialSegments, 32), q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength);
      else if (g.type === "ConeGeometry") n = new THREE.ConeGeometry(q.radius, q.height, Math.max(q.radialSegments, 32), q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength);
      else if (g.type === "TorusGeometry") n = new THREE.TorusGeometry(q.radius, q.tube, Math.max(q.radialSegments, 16), Math.max(q.tubularSegments, 64), q.arc);
      else if (g.type === "CircleGeometry") n = new THREE.CircleGeometry(q.radius, Math.max(q.segments, 64), q.thetaStart, q.thetaLength);
      if (n) o.geometry = n;
      if (o.material && o.material.flatShading) { o.material = o.material.clone(); o.material.flatShading = false; o.material.needsUpdate = true; }
    });
  }
  function makeIre() {
    const fig = new THREE.Group();
    const skin = M(0xf6d2b8), hair = M(0x3b2618), dress = M(0xe87a6a), top = M(0xf59ac0), shoe = M(0x1e2440);
    const jeans = M(0x3f6aa8), seam = M(0x2c4d80);
    const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.055, 0.56, 0); legR.position.set(0.055, 0.56, 0); fig.add(legL, legR);
    [legL, legR].forEach(l => { l.add(mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.5, 8), jeans, 0, -0.25, 0)); l.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.03, 8), seam, 0, -0.47, 0)); l.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.13), shoe, 0, -0.52, 0.025)); });
    fig.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.13, 10), jeans, 0, 0.6, 0));
    fig.add(mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.025, 10), M(0x6b4a2a), 0, 0.665, 0));
    fig.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.24, 10), top, 0, 0.8, 0));
    const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.13, 0.9, 0); armR.position.set(0.13, 0.9, 0); fig.add(armL, armR);
    [armL, armR].forEach((a, i) => { a.add(mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.3, 6), top, 0, -0.15, 0)); a.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), skin, 0, -0.31, 0)); a.rotation.z = i ? -0.15 : 0.15; });
    fig.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 6), skin, 0, 0.95, 0));
    fig.add(mesh(new THREE.SphereGeometry(0.14, 14, 10), skin, 0, 1.08, 0));
    const hr = mesh(new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), hair, 0, 1.1, -0.015); fig.add(hr);
    fig.add(mesh(new THREE.SphereGeometry(0.155, 14, 10, Math.PI, Math.PI, 0, Math.PI * 0.62), hair, 0, 1.1, -0.015));
    fig.add(mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.17, 14, 1, true, Math.PI / 2, Math.PI), hair, 0, 1.03, -0.03));
    [-1, 1].forEach(sd => { const lock = mesh(new THREE.BoxGeometry(0.05, 0.26, 0.12), hair, sd * 0.14, 0.98, -0.02); lock.rotation.z = sd * 0.08; fig.add(lock); });
    fig.add(mesh(new THREE.BoxGeometry(0.3, 0.24, 0.05), hair, 0, 1.0, -0.15));
    const bang = mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), hair, 0, 1.17, 0.1); bang.rotation.x = -0.4; fig.add(bang);
    fig.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), hair, 0, 1.12, -0.16)); // bun
    [-0.05, 0.05].forEach(x => fig.add(mesh(new THREE.SphereGeometry(0.016, 6, 5), M(0x1e2440), x, 1.09, 0.13)));
    [-0.08, 0.08].forEach(x => fig.add(mesh(new THREE.SphereGeometry(0.022, 6, 5), M(0xf4a0a0), x, 1.05, 0.115)));
    // backpack: a round white tabby-cat face with a red bow tie (original design)
    const pack = new THREE.Group(); pack.position.set(0, 0.78, -0.17); fig.add(pack);
    const white = M(0xfdfcf8), black = M(0x1e2440), red = M(0xe03a3e);
    pack.add(mesh(new THREE.BoxGeometry(0.3, 0.32, 0.12), M(0xf3efe6), 0, -0.02, 0.02));
    const face = mesh(new THREE.SphereGeometry(0.19, 16, 12), white, 0, 0.02, -0.06); face.scale.set(1.12, 0.92, 0.6); pack.add(face);
    [-1, 1].forEach(s => { const ear = mesh(new THREE.ConeGeometry(0.065, 0.11, 8), white, s * 0.12, 0.2, -0.06); ear.rotation.z = -s * 0.35; pack.add(ear);
      const inner = mesh(new THREE.ConeGeometry(0.035, 0.06, 8), M(0xf7b8c4), s * 0.12, 0.2, -0.085); inner.rotation.z = -s * 0.35; pack.add(inner); });
    [-0.07, 0.07].forEach(x => { const e = mesh(new THREE.SphereGeometry(0.022, 8, 6), black, x, 0.03, -0.17); e.scale.set(1, 1.3, 0.6); pack.add(e); });
    pack.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), M(0xf28aa0), 0, -0.01, -0.175));
    const mouth = mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI), black, 0, -0.03, -0.17); mouth.rotation.z = Math.PI; pack.add(mouth);
    [-1, 1].forEach(s => [-0.025, 0.01].forEach(y => { const w = mesh(new THREE.BoxGeometry(0.09, 0.006, 0.006), black, s * 0.17, y, -0.14); w.rotation.z = s * y * 6; pack.add(w); }));
    // tabby stripes on the forehead and a bow tie under the chin (original design)
    [-0.04, 0, 0.04].forEach((x, i) => { const st = mesh(new THREE.BoxGeometry(0.018, 0.06 - (i % 2) * 0.015, 0.01), M(0x9aa0b4), x, 0.14, -0.155); st.rotation.x = -0.5; pack.add(st); });
    const bow = new THREE.Group(); bow.position.set(0, -0.15, -0.12); pack.add(bow);
    [-1, 1].forEach(s => { const lobe = mesh(new THREE.ConeGeometry(0.06, 0.1, 8), red, s * 0.055, 0, 0); lobe.rotation.z = s * Math.PI / 2; bow.add(lobe); });
    bow.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), red, 0, 0, 0));
    // straps
    [-0.09, 0.09].forEach(x => fig.add(mesh(new THREE.BoxGeometry(0.035, 0.3, 0.02), M(0xe03a3e), x, 0.84, 0.1)));
    smoothen(fig);
    return { fig, legL, legR, armL, armR, pack };
  }
return { make: makeIre, smoothen: smoothen };
})();
