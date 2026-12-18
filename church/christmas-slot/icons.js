// 릴 그림 7개 (직접 그린 SVG)
export const ICONS = ['tree', 'gift', 'hat', 'deer', 'wreath', 'snow', 'bell'];
export const ICON_NAME = { tree: '트리', gift: '선물상자', hat: '산타모자', deer: '루돌프', wreath: '리스', snow: '눈사람', bell: '종' };
// 셋 다 같으면 칭찬 릴레이가 되는 그림
export const PRAISE_ICONS = ['hat', 'deer', 'wreath', 'snow', 'bell'];

const DEFS = `<g id="tree" stroke="#3b2a26" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
  <rect x="43" y="82" width="14" height="12" rx="2" fill="#8b5a2b"/>
  <polygon points="50,18 70,42 61,42 78,63 64,63 84,86 16,86 36,63 22,63 39,42 30,42" fill="#2f9e5b"/>
  <circle cx="45" cy="48" r="4" fill="#e53935"/><circle cx="58" cy="57" r="4" fill="#f2c14e"/>
  <circle cx="40" cy="72" r="4" fill="#f2c14e"/><circle cx="54" cy="74" r="4" fill="#e53935"/><circle cx="66" cy="80" r="4" fill="#4fc3f7"/>
  <polygon points="50,3 52.6,9.6 59.5,10 54.2,14.4 55.9,21.2 50,17.4 44.1,21.2 45.8,14.4 40.5,10 47.4,9.6" fill="#f2c14e"/>
</g>
<g id="gift" stroke="#3b2a26" stroke-width="3" stroke-linejoin="round">
  <rect x="18" y="46" width="64" height="42" rx="4" fill="#e04848"/>
  <rect x="13" y="34" width="74" height="15" rx="3" fill="#c93434"/>
  <rect x="44" y="34" width="12" height="54" fill="#f2c14e"/>
  <path d="M50 34 C40 16 22 22 32 34 Z" fill="#f2c14e"/>
  <path d="M50 34 C60 16 78 22 68 34 Z" fill="#f2c14e"/>
  <circle cx="50" cy="33" r="5" fill="#e0a82e"/>
</g>
<g id="hat" stroke="#3b2a26" stroke-width="3" stroke-linejoin="round">
  <path d="M20 72 Q28 30 60 22 Q82 18 84 46 L75 44 Q70 33 60 40 Q72 56 80 72 Z" fill="#e04848"/>
  <rect x="13" y="66" width="74" height="18" rx="9" fill="#ffffff"/>
  <circle cx="80" cy="48" r="9" fill="#ffffff"/>
</g>
<g id="deer" stroke-linejoin="round" stroke-linecap="round">
  <g stroke="#8b5a2b" stroke-width="5" fill="none">
    <path d="M38 36 L28 12 M31 20 L19 15 M34 28 L22 27"/>
    <path d="M62 36 L72 12 M69 20 L81 15 M66 28 L78 27"/>
  </g>
  <g stroke="#3b2a26" stroke-width="3">
    <ellipse cx="27" cy="44" rx="9" ry="5" fill="#b07845" transform="rotate(-25 27 44)"/>
    <ellipse cx="73" cy="44" rx="9" ry="5" fill="#b07845" transform="rotate(25 73 44)"/>
    <ellipse cx="50" cy="58" rx="22" ry="27" fill="#b07845"/>
    <ellipse cx="50" cy="73" rx="14" ry="10" fill="#ecd2ad"/>
    <circle cx="50" cy="66" r="8" fill="#e53935"/>
  </g>
  <circle cx="42" cy="51" r="3.5" fill="#3b2a26"/><circle cx="58" cy="51" r="3.5" fill="#3b2a26"/>
  <circle cx="43" cy="50" r="1.2" fill="#fff"/><circle cx="59" cy="50" r="1.2" fill="#fff"/>
  <circle cx="47.5" cy="63.5" r="2.2" fill="#fff" opacity=".8"/>
  <path d="M45 78 Q50 81 55 78" stroke="#3b2a26" stroke-width="2.5" fill="none"/>
</g>
<g id="wreath" stroke-linejoin="round">
  <circle cx="50" cy="48" r="28" fill="none" stroke="#3b2a26" stroke-width="22"/>
  <circle cx="50" cy="48" r="28" fill="none" stroke="#2f8f4e" stroke-width="16"/>
  <g fill="#3fb36a" stroke="#3b2a26" stroke-width="2">
    <ellipse cx="50" cy="20" rx="7" ry="4"/><ellipse cx="72" cy="30" rx="7" ry="4" transform="rotate(45 72 30)"/>
    <ellipse cx="78" cy="50" rx="7" ry="4" transform="rotate(90 78 50)"/><ellipse cx="28" cy="30" rx="7" ry="4" transform="rotate(-45 28 30)"/>
    <ellipse cx="22" cy="50" rx="7" ry="4" transform="rotate(90 22 50)"/><ellipse cx="30" cy="68" rx="7" ry="4" transform="rotate(45 30 68)"/>
    <ellipse cx="70" cy="68" rx="7" ry="4" transform="rotate(-45 70 68)"/>
  </g>
  <g fill="#e53935" stroke="#3b2a26" stroke-width="2">
    <circle cx="60" cy="22" r="3.5"/><circle cx="64" cy="25" r="3.5"/><circle cx="24" cy="40" r="3.5"/>
    <circle cx="77" cy="40" r="3.5"/><circle cx="40" cy="22" r="3.5"/><circle cx="24" cy="60" r="3.5"/><circle cx="78" cy="60" r="3.5"/>
  </g>
  <g fill="#e04848" stroke="#3b2a26" stroke-width="3">
    <path d="M47 76 L40 94 L45 92 L48 96 L50 78 Z"/><path d="M53 76 L60 94 L55 92 L52 96 L50 78 Z"/>
    <path d="M50 76 L34 66 L34 84 Z"/><path d="M50 76 L66 66 L66 84 Z"/>
    <circle cx="50" cy="76" r="5"/>
  </g>
</g>
<g id="snow" stroke="#3b2a26" stroke-width="3" stroke-linejoin="round">
  <circle cx="50" cy="72" r="21" fill="#ffffff"/>
  <circle cx="50" cy="40" r="15" fill="#ffffff"/>
  <rect x="40" y="9" width="20" height="18" rx="2" fill="#3b2a26"/>
  <rect x="32" y="25" width="36" height="5" rx="2" fill="#3b2a26"/>
  <rect x="40" y="20" width="20" height="5" fill="#e04848" stroke="none"/>
  <polygon points="50,40 64,43 50,46" fill="#ff9800"/>
  <path d="M35 53 Q50 60 65 53 L65 59 Q50 66 35 59 Z" fill="#e04848"/>
  <rect x="56" y="58" width="8" height="16" rx="2" fill="#e04848"/>
  <circle cx="44" cy="36" r="2" fill="#3b2a26" stroke="none"/><circle cx="56" cy="36" r="2" fill="#3b2a26" stroke="none"/>
  <circle cx="50" cy="70" r="2.5" fill="#3b2a26" stroke="none"/><circle cx="50" cy="80" r="2.5" fill="#3b2a26" stroke="none"/>
</g>
<g id="bell" stroke="#3b2a26" stroke-width="3" stroke-linejoin="round">
  <circle cx="50" cy="84" r="6" fill="#e0a82e"/>
  <path d="M50 20 C34 20 30 36 30 50 C30 62 24 68 20 74 L80 74 C76 68 70 62 70 50 C70 36 66 20 50 20 Z" fill="#f2c14e"/>
  <rect x="17" y="72" width="66" height="9" rx="4.5" fill="#e0a82e"/>
  <path d="M40 30 Q36 42 37 56" stroke="#fff" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>
  <path d="M50 20 C42 6 30 10 38 20 Z" fill="#e04848"/><path d="M50 20 C58 6 70 10 62 20 Z" fill="#e04848"/>
  <circle cx="50" cy="19" r="4.5" fill="#c93434"/>
</g>`;

export function injectIcons() {
  if (document.getElementById('xmas-icon-defs')) return;
  const d = document.createElement('div');
  d.innerHTML = '<svg id="xmas-icon-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + DEFS + '</defs></svg>';
  document.body.prepend(d.firstChild);
}
export const icon = id => `<svg viewBox="0 0 100 100" class="ic ic-${id}" aria-label="${ICON_NAME[id]}"><use href="#${id}"/></svg>`;
