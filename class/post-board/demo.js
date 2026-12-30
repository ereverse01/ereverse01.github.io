// 체험 모드: config.js 의 API_URL 이 비어 있을 때 apps-script.gs 대신 이 기기 안에서 같은 일을 함
window.demoApi = (() => {
  const KEY = "postboard.demo";
  const ago = m => Date.now() - m * 60000;
  const pic = () => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 420;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 420); sky.addColorStop(0, "#f7b267"); sky.addColorStop(1, "#f4845f");
    g.fillStyle = sky; g.fillRect(0, 0, 640, 420);
    g.fillStyle = "#fff3d6"; g.beginPath(); g.arc(450, 170, 52, 0, 7); g.fill();
    [["#a4506c", 250, 90], ["#6d3b5e", 310, 60], ["#3d2645", 365, 30]].forEach(([col, y, amp], k) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 420);
      for (let x = 0; x <= 640; x += 8) g.lineTo(x, y + Math.sin(x / 90 + k * 2) * amp / 2);
      g.lineTo(640, 420); g.fill();
    });
    return c.toDataURL("image/jpeg", .8);
  };
  const seed = () => ({
    boards: [
      { id: "sample01", title: "우리 동네의 좋은 점", klass: "1반", act: "생각 나누기", theme: "plain.sea.drop", at: ago(200) },
      { id: "sample02", title: "우리 동네의 좋은 점", klass: "2반", act: "생각 나누기", theme: "grid.dawn.emboss", at: ago(190) },
      { id: "sample03", title: "오늘 배운 것 한 줄", klass: "1반", act: "수업 마무리", theme: "night.dawn.neon", at: ago(90) },
    ],
    posts: [
      ["sample01", "p1aaaaaa", "", "초록우산", "공원이 가까워요", "학교 끝나고 10분만 걸으면 큰 나무가 있는 공원이 나와요. 여름에도 시원해요.", "green", 0, 60],
      ["sample01", "p2aaaaaa", "", "노을사냥꾼", "뒷산에서 본 노을", "해 질 때 올라가면 이런 색이 보여요!", "pink", 640 / 420, 48],
      ["sample01", "p3aaaaaa", "", "빵순이", "시장 골목 빵집", "아침 8시에 가면 갓 나온 소금빵을 살 수 있어요.", "yellow", 0, 35],
      ["sample01", "p4aaaaaa", "", "달리는거북", "도서관", "조용하고 창가 자리가 좋아요. 시험 기간에는 일찍 가야 앉을 수 있어요.", "blue", 0, 20],
      ["sample01", "r1aaaaaa", "p2aaaaaa", "초록우산", "", "우와, 몇 시쯤 올라가면 돼요?", "white", 0, 40],
      ["sample01", "r2aaaaaa", "p2aaaaaa", "노을사냥꾼", "", "요즘은 5시 전에 가야 해요.", "white", 0, 38],
      ["sample01", "r3aaaaaa", "p3aaaaaa", "달리는거북", "", "저도 거기 단골이에요.", "white", 0, 30],
      ["sample02", "p5aaaaaa", "", "별사탕", "버스가 많아요", "어디든 한 번에 갈 수 있어요.", "orange", 0, 100],
      ["sample03", "p6aaaaaa", "", "고래밥", "관찰하기", "그림을 볼 때 먼저 천천히 관찰하면 더 많이 보인다는 걸 배웠다.", "purple", 0, 30],
    ].map(([board, id, parent, name, title, text, color, ratio, m]) => ({ board, id, parent, name, title, text, color, ratio, at: ago(m), del: "demo" })),
    photos: { p2aaaaaa: pic() },
  });
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!db) db = seed();
  // 꾸미기가 생기기 전에 만들어 둔 샘플 판도 새 모습으로
  for (const s of seed().boards) { const b = db.boards.find(x => x.id === s.id); if (b && !b.theme.includes(".")) b.theme = s.theme; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } };
  const strip = p => { const { del, ...o } = p; return o; };
  const find = id => db.boards.find(b => b.id === id && !b.deleted);

  return async b => {
    await new Promise(r => setTimeout(r, 120));
    const bd = find(b.board);
    switch (b.action) {
      case "boards": return { ok: true, boards: db.boards.filter(x => !x.deleted).map(x => ({ ...x, count: db.posts.filter(p => p.board === x.id && !p.parent).length })) };
      case "all": return { ok: true, boards: db.boards.filter(x => !x.deleted), posts: db.posts.map(strip) };
      case "createBoard": db.boards.push({ id: b.id, title: b.title || "제목 없는 판", klass: b.klass, act: b.act, theme: b.theme, at: Date.now() }); break;
      case "editBoard": {
        const x = find(b.id); if (!x) return { ok: false, error: "noboard" };
        if (b.deleted) x.deleted = true; else Object.assign(x, { title: b.title || "제목 없는 판", klass: b.klass, act: b.act, theme: b.theme });
        break;
      }
      case "load": return bd ? { ok: true, rev: "", board: { ...bd }, posts: db.posts.filter(p => p.board === b.board).map(strip) } : { ok: false, error: "noboard" };
      case "photos": return { ok: true, photos: Object.fromEntries(b.ids.map(i => [i, db.photos[i] || ""])) };
      case "add": {
        if (!bd) return { ok: false, error: "noboard" };
        db.posts.push({ board: b.board, id: b.id, parent: b.parent || "", name: b.name, title: b.title || "", text: b.text, color: b.color, ratio: b.photo ? b.ratio : 0, at: Date.now(), del: b.del });
        if (b.photo) db.photos[b.id] = b.photo;
        if (!save()) { db.posts.pop(); delete db.photos[b.id]; return { ok: false, error: "storage" }; }
        return { ok: true };
      }
      case "remove":
        db.posts.filter(p => p.id === b.id || p.parent === b.id).forEach(p => delete db.photos[p.id]);
        db.posts = db.posts.filter(p => p.id !== b.id && p.parent !== b.id);
        break;
    }
    save();
    return { ok: true };
  };
})();
