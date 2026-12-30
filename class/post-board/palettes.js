// 배색 목록. head 머리띠, desk 바탕, ink 글자, soft 흐린 글자, main 강조 단추(on 그 글자), wall 판(wallInk 판 글자), memo 메모지 10색(app.js COLORS 순서)
// 색을 고치면 `node test.js`로 글자가 잘 보이는지 확인
(function (root) {
  const P = {
    ink: { n: "먹과 한지", tube: ["#ff9478", "#cbb893"], d: "먹색에 낙관 같은 붉은색 한 점", head: "#2e2c29", desk: "#e9e6df", ink: "#2b2926", soft: "#5e5951", main: "#9c392c", on: "#ffffff", wall: "#cfc9bc", wallInk: "#2b2926", memo: "#f1ebdc #e2d6bd #d8c6b2 #d6b3a3 #c8ccb4 #b9c8c1 #b6c1cb #c5bdca #fbfaf6 #cfccc5" },
    forest: { n: "깊은 숲", tube: ["#eac77e", "#6cc398"], d: "이끼와 나무껍질, 놋쇠 단추", head: "#26392f", desk: "#e5e9e2", ink: "#1f2b24", soft: "#4f5c54", main: "#c6a15b", on: "#1f2b24", wall: "#4c6354", wallInk: "#ffffff", memo: "#e8e2c4 #dccba4 #d9c3b5 #c9a893 #c3d0a8 #aac4ab #b4c9c6 #c5c4cf #f6f6ef #cdd3cc" },
    sea: { n: "안개 낀 바다", tube: ["#ffab84", "#5fb4cc"], d: "청회색 물빛에 모래색", head: "#213a4a", desk: "#e4eaed", ink: "#1b2e3a", soft: "#4b5e6a", main: "#dfa98b", on: "#1b2e3a", wall: "#93abb7", wallInk: "#14252f", memo: "#ebe6d6 #e3cfbd #dcc3c2 #d0a99f #c8d6c6 #b0d0ca #b3cbdb #c0c5dc #f7f9fa #cbd5da" },
    wine: { n: "와인과 장미목", tube: ["#ffb68c", "#e88aa3"], d: "깊은 자주색에 마른 장미색", head: "#4c1f2c", desk: "#efe8e6", ink: "#35191f", soft: "#6a4e53", main: "#d8b48a", on: "#35191f", wall: "#733c49", wallInk: "#ffffff", memo: "#efe2cf #e6cbb2 #e6c5c3 #d3a09f #d1cfb9 #bfccc3 #c3c8d3 #cdbccb #fbf7f4 #d9d0ce" },
    terra: { n: "테라코타", tube: ["#ffa474", "#a5c48c"], d: "구운 흙과 올리브", head: "#99472a", desk: "#f0ebe3", ink: "#3a2419", soft: "#69523f", main: "#3f5145", on: "#ffffff", wall: "#cf9c7d", wallInk: "#33190d", memo: "#f0dcab #ebc49a #e8c3b0 #d99f83 #cfd0a2 #b9c9ae #b8c9c8 #cdbfc4 #fbf6ec #d8cfc3" },
    celadon: { n: "청자", tube: ["#f2dc9a", "#62c9b8"], d: "맑은 비취색과 상아색", head: "#386660", desk: "#e6eeeb", ink: "#1d3531", soft: "#48615b", main: "#efe0b8", on: "#1d3531", wall: "#a9c6bd", wallInk: "#16302b", memo: "#f0ebcf #e6d5b8 #e5cdc3 #cfae9f #cfdcb8 #b5d6c6 #b3d0d6 #c5c9da #fafcf9 #cfdad5" },
    mono: { n: "무채색과 주홍", tube: ["#ff8264", "#b5bcc6"], d: "회색 층층이에 주홍만 하나", head: "#1c1c1e", desk: "#efefef", ink: "#1c1c1e", soft: "#58585c", main: "#c4391f", on: "#ffffff", wall: "#a9aaad", wallInk: "#1c1c1e", memo: "#f7f5f1 #e3e3e3 #f3dcd5 #e8bbaf #cfcfcf #bcbfc2 #d9dee3 #c3c7ce #ffffff #b3b3b3" },
    dawn: { n: "새벽 하늘", tube: ["#ffc08f", "#8f98f0"], d: "남색에 살구빛 여명", head: "#2d3157", desk: "#e8e8f0", ink: "#23264a", soft: "#565978", main: "#f0c7a4", on: "#23264a", wall: "#5c608c", wallInk: "#ffffff", memo: "#eee3cf #ecceb8 #e6c4cb #d3a5b2 #cbd3c3 #b6cdd0 #b7c6e2 #c4bde0 #f8f8fc #d0d1de" },
    retro: { n: "올리브와 겨자", tube: ["#f2c650", "#b9bd62"], d: "오래된 잡지 같은 70년대 색", head: "#55542a", desk: "#ede8d6", ink: "#2f2a18", soft: "#5e573c", main: "#a94e26", on: "#ffffff", wall: "#b8a96c", wallInk: "#2a2512", memo: "#e9cf7c #dfae66 #e0b79c #d39e84 #bfc183 #a3b899 #a5bdb9 #c4b3b9 #faf5e3 #d2cbb5" },
    night: { n: "밤 서재", tube: ["#f0c878", "#8fa3bd"], d: "어두운 방에 램프 하나", dark: 1, head: "#17191d", desk: "#22252b", ink: "#eceae4", soft: "#a9abb0", main: "#d7b377", on: "#22201a", wall: "#30353d", wallInk: "#f3f1eb", card: "#2c3037", btn: "#383d46", field: "#1d2025", edge: "#747a85", memo: "#d9cda6 #d0b291 #cfaeac #c39a91 #b4bd9a #9dbbaf #a2b5c6 #b6afc9 #e6e4de #b0b4ba" },
  };
  for (const p of Object.values(P)) p.memo = p.memo.split(" ");
  const mix = (a, b, n) => `color-mix(in srgb,${a},${b} ${n}%)`, fade = (c, n) => `color-mix(in srgb,${c} ${n}%,transparent)`;
  const css = Object.entries(P).map(([id, p]) => {
    const all = `[data-pal=${id}]`, s = `${all}:not([data-skin=neon])`, neon = `${all}[data-skin=neon]`, night = n => mix(p.head, "#05060c", n);
    const logo = [0, 3, 5].map((m, i) => `${all} .logo span:nth-child(3n+${i + 1}){--c:${p.memo[m]}}`).join("");
    return `${all}{--shade:${p.dark ? "#101114" : p.ink};--hi:${fade(mix(p.wall, "#fff", 55), 60)};--lo:${fade(mix(p.wall, "#000", 58), 62)};--wallc:${p.wall};--wallInk:${p.wallInk}}
${s}[data-skin]{--ink:${p.ink};--soft:${p.soft};--desk:${p.desk};--blue:${p.head};--sticky:${p.main};--on:${p.on};--bar:${p.dark ? "#0e0f12" : p.ink};--btn:${p.btn || "#fff"};--card:${p.card || "#fff"};--field:${p.field || "#fff"};--edge:${p.edge || p.soft};--mink:${p.dark ? "#24221e" : p.ink};--msoft:${p.dark ? "#3d3a34" : mix(p.ink, "#fff", 8)};--focus:${p.main};${p.dark ? "--err:#ffaa9c;" : ""}}
body${s}{background:${p.desk}}${logo}
${s}[data-skin=paper] .memo::before{--pin:${p.main}}${s}[data-skin=clay] .memo::before{background-color:${p.main}}
${neon}{--tube:${p.tube[0]};--tube2:${p.tube[1]};--sticky:${p.tube[0]};--on:#1a1210;--desk:${night(62)};--blue:${night(40)};--btn:${night(28)};--card:${night(48)};--field:${night(74)};--fill:${fade(night(64), 93)};--edge:${mix(p.tube[1], "#000", 35)};--bar:${night(84)};--wallc:${night(50)};--wallInk:#fff}`;
  }).join("\n");
  root.PALETTES = P;
  if (typeof document !== "undefined") { const e = document.createElement("style"); e.textContent = css; document.head.append(e); }
  if (typeof module === "object") module.exports = P;
})(typeof window !== "undefined" ? window : globalThis);
