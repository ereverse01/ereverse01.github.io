// 시간표 알리미 아이콘. 그림(ART) 한 벌을 10가지 스타일(STYLES)로 그림. 모두 직접 그린 것
// ART: 카드 이름: [색, 몸통, 안쪽 무늬("D" 무늬 색, "C" 몸통 색)]
(function (root) {
  const S = (d, w) => '<path d="' + d + '" fill="none" stroke="D" stroke-width="' + (w || 4.5) + '" stroke-linecap="round" stroke-linejoin="round"/>', F = d => '<path d="' + d + '" fill="D"/>';
  const ART = {
    cal: ['#4f7fd6','M18 13h28a9 9 0 0 1 9 9v24a9 9 0 0 1-9 9H18a9 9 0 0 1-9-9V22a9 9 0 0 1 9-9z',S('M22 8v9M42 8v9M17 27h30')+F('M20 34h6v6h-6zM29 34h6v6h-6zM38 34h6v6h-6zM20 43h6v6h-6zM29 43h6v6h-6z')],
    next: ['#7a62cf','M8 32a24 24 0 1 0 48 0a24 24 0 1 0-48 0',S('M32 18v14l10 7',5)],
    meal: ['#e08a3c','M8 31h48c0 11-6 18-13 21v4H21v-4C14 49 8 42 8 31z',S('M17 39c1 3 3 5 6 7')+'<path d="M23 23c-4-5 4-7 0-13M33 23c-4-5 4-7 0-13M43 23c-4-5 4-7 0-13" fill="none" stroke="C" stroke-width="4" stroke-linecap="round"/>'],
    todo: ['#3f9f78','M19 9h26a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H19A10 10 0 0 1 9 45V19A10 10 0 0 1 19 9z',S('M21 33l8 8 15-18',6)],
    bell: ['#d9a02b','M32 7c3 0 5 2 5 5 8 2 12 9 12 17 0 9 3 12 6 17H9c3-5 6-8 6-17 0-8 4-15 12-17 0-3 2-5 5-5z','<path d="M24 50a8 7 0 0 0 16 0z" fill="C"/>'+S('M23 28c0-4 2-7 5-8',4)],
    links: ['#3b9cc4','M6 30L54 9q4-1 3 3L46 53q-1 4-5 1L29 44l-8 9q-3 2-3-2l0-14L7 33q-3-2-1-3z',S('M19 37L46 19 29 43',3.5)],
    week: ['#3f8fa8', 'M15 10h34a7 7 0 0 1 7 7v30a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7V17a7 7 0 0 1 7-7z', S('M9 23h46M24 24v29M40 24v29M9 38h46', 3.5)],
    today: ['#4b86c6', 'M16 11h32a7 7 0 0 1 7 7v30a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7V18a7 7 0 0 1 7-7z', S('M29 23h17M29 33h17M29 43h11') + F('M16 20h6v6h-6zM16 30h6v6h-6zM16 40h6v6h-6z')],
    cls: ['#3f8f6b', 'M11 11h42a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H41l5 9h-7l-5-9h-4l-5 9h-7l5-9H11a4 4 0 0 1-4-4V15a4 4 0 0 1 4-4z', S('M17 22h18M17 31h28', 4.5)],
    ros: ['#c8703f', 'M32 8a12 12 0 1 1 0 24a12 12 0 1 1 0-24zM10 56c0-13 9-20 22-20s22 7 22 20z', S('M24 48h16', 4.5)],
    sros: ['#a45fb5', 'M7 14c9-4 18-4 25 1 7-5 16-5 25-1v36c-9-3-18-3-25 2-7-5-16-5-25-2z', S('M32 17v31M14 24q6-2 11 0M14 34q6-2 11 0M39 24q6-2 11 0M39 34q6-2 11 0', 3.5)],
    search: ['#5277c9', 'M27 7a20 20 0 0 1 16.500 31.200L56 50q3 4 0 6t-6 0L38 43.600A20 20 0 1 1 27 7z', '<circle cx="27" cy="27" r="11.500" fill="D"/>' + '<path d="M20.500 27a6.500 6.500 0 0 1 6.500-6.500" fill="none" stroke="C" stroke-width="3" stroke-linecap="round"/>'],
    memo: ['#cf9a2e', 'M16 8h32a7 7 0 0 1 7 7v26L41 56H16a7 7 0 0 1-7-7V15a7 7 0 0 1 7-7z', S('M19 21h26M19 31h26M19 41h11', 4.5)],
    dday: ['#cf5570', 'M12 10a4 4 0 0 1 8 0c9-4 16 5 34 0-4 8-4 15 0 23-18 5-25-4-34 0v21a4 4 0 0 1-8 0z', S('M27 18.500q8 3 17 2', 4)],
  };
  const hx = c => (c.length === 4 ? c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : 0, [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16))), mix = (c, t, k) => { const a = hx(c), b = hx(t); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); }, L = (c, k) => mix(c, '#ffffff', k), K = (c, k) => mix(c, '#1a1030', k);
  const put = (m, d, c) => m[2].replace(/"D"/g, '"' + d + '"').replace(/"C"/g, '"' + (c || m[0]) + '"'), P = (m, f, x) => '<path d="' + m[1] + '" fill="' + f + '" ' + (x || '') + '/>';
  const lg = (id, a, b) => '<linearGradient id="' + id + '" x2="0" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
  const STYLES = {
    clay: { n: '점토 말랑', d: (m,i)=>'<defs><filter id="'+i+'" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b"/><feOffset in="b" dx="3" dy="3.500" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="hi"/><feFlood flood-color="#fff" flood-opacity=".6"/><feComposite in2="hi" operator="in" result="h"/><feOffset in="b" dx="-3" dy="-4" result="p"/><feComposite in="SourceAlpha" in2="p" operator="out" result="lo"/><feFlood flood-color="#3a1030" flood-opacity=".32"/><feComposite in2="lo" operator="in" result="l"/><feGaussianBlur in="SourceAlpha" stdDeviation="2.500"/><feOffset dy="4"/><feComponentTransfer result="s"><feFuncA type="linear" slope=".28"/></feComponentTransfer><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/><feMergeNode in="h"/><feMergeNode in="l"/></feMerge></filter></defs><g filter="url(#'+i+')">'+P(m,L(m[0],.12),'stroke="'+L(m[0],.12)+'" stroke-width="3" stroke-linejoin="round"')+'</g><g filter="url(#'+i+')">'+put(m,'#fffaf5',L(m[0],.12))+'</g>' },
    coat: { n: '입체 코팅', d: (m,i)=>'<defs>'+lg(i,L(m[0],.45),m[0])+'</defs><g transform="translate(0 5)">'+P(m,K(m[0],.38))+put(m,'none',K(m[0],.38))+'</g>'+P(m,'url(#'+i+')','stroke="#ffffff" stroke-opacity=".55" stroke-width="1.500"')+'<g transform="translate(0 1.500)" opacity=".35">'+put(m,K(m[0],.6),'none')+'</g>'+put(m,'#fff',L(m[0],.2)) },
    jelly: { n: '젤리', d: (m,i)=>'<defs>'+lg(i,L(m[0],.25),K(m[0],.08))+'<clipPath id="'+i+'c"><path d="'+m[1]+'"/></clipPath></defs>'+P(m,K(m[0],.2),'opacity=".25" transform="translate(0 4)"')+P(m,'url(#'+i+')')+put(m,'#ffffff')+'<g clip-path="url(#'+i+'c)"><ellipse cx="32" cy="13" rx="30" ry="17" fill="#fff" opacity=".38"/><ellipse cx="32" cy="60" rx="18" ry="7" fill="#fff" opacity=".28"/></g>' },
    neon: { n: '네온', d: (m,i)=>{const c=L(m[0],.55);const g='<path d="'+m[1]+'" fill="none" stroke="'+c+'" stroke-width="2.800" stroke-linejoin="round"/>'+put(m,c,c).replace(/stroke-width="[\d.]+"/g,'stroke-width="2.800"');return '<defs><filter id="'+i+'" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.200"/></filter></defs><g filter="url(#'+i+')" opacity=".95">'+g+'</g>'+g.replace(/stroke-width="2.800"/g,'stroke-width="3.600"')} },
    keycap: { n: '키캡', d: (m,i)=>'<rect x="3" y="7" width="58" height="55" rx="13" fill="'+K(m[0],.25)+'"/><rect x="3" y="2" width="58" height="52" rx="13" fill="'+m[0]+'"/><rect x="8" y="5" width="48" height="43" rx="10" fill="'+L(m[0],.22)+'"/><g transform="translate(14 8.500) scale(.56)">'+P(m,'#fff')+put(m,m[0],'#fff')+'</g>' },
    badge: { n: '앱 배지', d: (m,i)=>'<defs>'+lg(i,L(m[0],.18),K(m[0],.12))+'</defs><rect x="3" y="3" width="58" height="58" rx="17" fill="url(#'+i+')"/><g transform="translate(12.500 12.500) scale(.61)">'+P(m,'#fff')+put(m,m[0],'#fff')+'</g>' },
    paper: { n: '종이컷', d: (m,i)=>'<g transform="translate(5 5)">'+P(m,K(m[0],.55))+'</g><g transform="translate(2.500 2.500)">'+P(m,L(m[0],.5))+'</g>'+P(m,m[0])+put(m,'#fffaf0') },
    sticker: { n: '스티커', d: (m,i)=>'<defs><filter id="'+i+'" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2.500" stdDeviation="2" flood-color="#28324a" flood-opacity=".4"/></filter></defs><g filter="url(#'+i+')">'+P(m,'#fff','stroke="#fff" stroke-width="9" stroke-linejoin="round"')+put(m,'none','#fff').replace(/stroke-width="4"/,'stroke-width="12"')+'</g>'+P(m,m[0])+put(m,'#fff') },
    line: { n: '두 톤 선 그림', d: (m,i,dark)=>{const d=dark?L(m[0],.8):K(m[0],.35);return '<g transform="translate(3 3)">'+P(m,dark?K(m[0],.1):L(m[0],.65))+'</g><path d="'+m[1]+'" fill="'+(m[-1]==='꽃'?'none':'none')+'" stroke="'+d+'" stroke-width="2.600" stroke-linejoin="round"/>'+put(m,d,d).replace(/stroke-width="[\d.]+"/g,'stroke-width="2.600"')} },
    emboss: { n: '볼록', d: (m,i)=>'<defs><filter id="'+i+'" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="-3" dy="-3" stdDeviation="2.500" flood-color="#fff"/><feDropShadow dx="3.500" dy="3.500" stdDeviation="2.800" flood-color="#a9b5c9"/></filter></defs><circle cx="32" cy="32" r="28" fill="#e6ebf3" filter="url(#'+i+')"/><g transform="translate(10 10) scale(.69)">'+P(m,m[0])+put(m,'#e6ebf3')+'</g>' },
  };
  let n = 0;
  // 스타일, 그림 이름, 어두운 카드인지, 한 가지 색으로 그릴 때의 색 → SVG
  function draw(style, art, dark, color, size) {
    if (!STYLES[style] || !ART[art]) return '';
    const m = [color || ART[art][0], ART[art][1], ART[art][2]]; if (dark && !color) m[0] = L(m[0], .15);
    let x = STYLES[style].d(m, 'ic' + n++, dark);
    if (style === 'neon' && !dark) x = '<rect x="-3" y="-2" width="70" height="70" rx="18" fill="#141026"/><g transform="translate(6.500 7) scale(.8)">' + x + '</g>';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + (size || 64) + '" height="' + (size || 64) + '" viewBox="-5 -4 74 74">' + x + '</svg>';
  }
  const url = (...a) => { const s = draw(...a); return s ? 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")' : 'none'; };
  root.ICON = { ART, STYLES, draw, url };
  if (typeof module !== 'undefined') module.exports = root.ICON;
})(typeof window !== 'undefined' ? window : globalThis);
