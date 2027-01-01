// 성경 목록과 읽기 순서 계산 (화면과 test.js가 함께 씀)
(function (root) {
  const BOOKS = ("창세기,창,50,gen,Genesis|출애굽기,출,40,exo,Exodus|레위기,레,27,lev,Leviticus|민수기,민,36,num,Numbers|신명기,신,34,deu,Deuteronomy|" +
    "여호수아,수,24,jos,Joshua|사사기,삿,21,jdg,Judges|룻기,룻,4,rut,Ruth|사무엘상,삼상,31,1sa,1 Samuel|사무엘하,삼하,24,2sa,2 Samuel|" +
    "열왕기상,왕상,22,1ki,1 Kings|열왕기하,왕하,25,2ki,2 Kings|역대상,대상,29,1ch,1 Chronicles|역대하,대하,36,2ch,2 Chronicles|에스라,스,10,ezr,Ezra|" +
    "느헤미야,느,13,neh,Nehemiah|에스더,에,10,est,Esther|욥기,욥,42,job,Job|시편,시,150,psa,Psalm|잠언,잠,31,pro,Proverbs|전도서,전,12,ecc,Ecclesiastes|" +
    "아가,아,8,sng,Song of Solomon|이사야,사,66,isa,Isaiah|예레미야,렘,52,jer,Jeremiah|예레미야애가,애,5,lam,Lamentations|에스겔,겔,48,ezk,Ezekiel|" +
    "다니엘,단,12,dan,Daniel|호세아,호,14,hos,Hosea|요엘,욜,3,jol,Joel|아모스,암,9,amo,Amos|오바댜,옵,1,oba,Obadiah|요나,욘,4,jnh,Jonah|미가,미,7,mic,Micah|" +
    "나훔,나,3,nam,Nahum|하박국,합,3,hab,Habakkuk|스바냐,습,3,zep,Zephaniah|학개,학,2,hag,Haggai|스가랴,슥,14,zec,Zechariah|말라기,말,4,mal,Malachi|" +
    "마태복음,마,28,mat,Matthew|마가복음,막,16,mrk,Mark|누가복음,눅,24,luk,Luke|요한복음,요,21,jhn,John|사도행전,행,28,act,Acts|로마서,롬,16,rom,Romans|" +
    "고린도전서,고전,16,1co,1 Corinthians|고린도후서,고후,13,2co,2 Corinthians|갈라디아서,갈,6,gal,Galatians|에베소서,엡,6,eph,Ephesians|" +
    "빌립보서,빌,4,php,Philippians|골로새서,골,4,col,Colossians|데살로니가전서,살전,5,1th,1 Thessalonians|데살로니가후서,살후,3,2th,2 Thessalonians|" +
    "디모데전서,딤전,6,1ti,1 Timothy|디모데후서,딤후,4,2ti,2 Timothy|디도서,딛,3,tit,Titus|빌레몬서,몬,1,phm,Philemon|히브리서,히,13,heb,Hebrews|" +
    "야고보서,약,5,jas,James|베드로전서,벧전,5,1pe,1 Peter|베드로후서,벧후,3,2pe,2 Peter|요한일서,요일,5,1jn,1 John|요한이서,요이,1,2jn,2 John|" +
    "요한삼서,요삼,1,3jn,3 John|유다서,유,1,jud,Jude|요한계시록,계,22,rev,Revelation")
    .split("|").map((s, i) => { const p = s.split(","); return { no: i + 1, name: p[0], short: p[1], count: +p[2], bsk: p[3], en: p[4] }; });

  // [책 번호, 첫 장, 끝 장, 건너뛸 장들]. 관리자가 화면에서 바꾸면 서버에 저장된 것이 쓰인다.
  const DEFAULT_PLAN = {
    start: "2027-01-04",
    items: [
      [41, 1, 16], [50, 1, 4], [8, 1, 4], [59, 1, 5],
      [1, 1, 50, [5, 10, 36]], [2, 1, 20],
      [43, 1, 21], [49, 1, 6], [62, 1, 5],
      [9, 1, 31], [10, 1, 12],
      [42, 1, 24], [44, 1, 28],
      [45, 1, 16], [48, 1, 6], [51, 1, 4],
      [16, 1, 13, [7, 11, 12]], [17, 1, 10], [27, 1, 6], [32, 1, 4],
      [21, 1, 12], [23, 40, 55], [60, 1, 5]
    ]
  };

  const key = (b, c) => "b" + b + "c" + c;
  const parse = k => { const m = /^b(\d+)c(\d+)$/.exec(k || ""); if (!m) return null; const b = BOOKS[m[1] - 1]; return b && +m[2] >= 1 && +m[2] <= b.count ? { b: +m[1], c: +m[2], book: b } : null; };
  const unit = b => b === 19 ? "편" : "장";
  const label = k => { const p = parse(k); return p ? p.book.name + " " + p.c + unit(p.b) : ""; };
  const short = k => { const p = parse(k); return p ? p.book.short + " " + p.c : ""; };

  // 날짜는 모두 "2027-01-04" 글자로 다룬다
  const ms = d => Date.parse(d + "T00:00:00Z");
  const addDays = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
  const dow = d => new Date(ms(d)).getUTCDay(); // 0 = 주일
  const monday = d => addDays(d, -((dow(d) + 6) % 7));
  const today = now => new Date((now || Date.now()) + 9 * 36e5).toISOString().slice(0, 10); // 한국 날짜

  function chaptersOf(item) {
    const skip = item[3] || [], out = [];
    for (let c = item[1]; c <= item[2]; c++) if (!skip.includes(c)) out.push(key(item[0], c));
    return out;
  }

  // 월~토에 한 장씩, 주일은 쉼
  function schedule(plan) {
    const days = [];
    let d = plan.start;
    plan.items.forEach((it, i) => chaptersOf(it).forEach(k => {
      if (dow(d) === 0) d = addDays(d, 1);
      days.push({ date: d, key: k, item: i });
      d = addDays(d, 1);
    }));
    const byDate = {};
    days.forEach(x => byDate[x.date] = x);
    return { days, byDate, start: days.length ? days[0].date : plan.start, end: days.length ? days[days.length - 1].date : plan.start };
  }

  const api = { BOOKS, DEFAULT_PLAN, key, parse, unit, label, short, addDays, dow, monday, today, chaptersOf, schedule };
  if (typeof module !== "undefined") module.exports = api; else root.Plan = api;
})(this);
