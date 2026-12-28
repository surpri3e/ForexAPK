/* تصویرسازی برداری «دفترچه»: آسمان شب، ماه و کوه‌ها برای سربرگ صفحه‌ی اصلی */

const stars = [[34, 28, 1.4], [92, 52, 1], [150, 22, 1.2], [214, 60, 1], [262, 30, 1.6], [318, 70, 1], [360, 24, 1.2], [60, 96, 1], [130, 112, 1.1], [286, 108, 1], [344, 120, 1.3], [196, 16, 1], [240, 96, .9], [20, 150, 1]];

export const heroScene = () => `<svg class="hero-art" viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="hSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1160"/><stop offset=".6" stop-color="#2b1a86"/><stop offset="1" stop-color="#4b2bb0"/></linearGradient>
    <radialGradient id="hMoon" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff7ff"/><stop offset=".55" stop-color="#d8c4ff"/><stop offset="1" stop-color="#9a78f0"/></radialGradient>
    <radialGradient id="hGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#b58cff" stop-opacity=".55"/><stop offset="1" stop-color="#b58cff" stop-opacity="0"/></radialGradient>
    <linearGradient id="hM1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4dff" stop-opacity=".55"/><stop offset="1" stop-color="#3a1f9a" stop-opacity=".1"/></linearGradient>
    <linearGradient id="hM2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a33d0"/><stop offset="1" stop-color="#26157a"/></linearGradient>
    <linearGradient id="hM3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1a86"/><stop offset="1" stop-color="#0a0820"/></linearGradient>
  </defs>
  <rect width="390" height="230" fill="url(#hSky)"/>
  <g class="stars" fill="#fff">${stars.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.45 + (i % 4) * 0.14}" class="tw${i % 3}"/>`).join('')}</g>
  <circle cx="88" cy="118" r="62" fill="url(#hGlow)"/>
  <circle cx="88" cy="118" r="30" fill="url(#hMoon)"/>
  <g fill="#b99cf5" opacity=".45"><circle cx="78" cy="110" r="5"/><circle cx="98" cy="128" r="7"/><circle cx="92" cy="106" r="2.6"/></g>
  <path d="M0 150 L48 118 L92 144 L150 96 L214 148 L262 112 L322 150 L390 108 V230 H0Z" fill="url(#hM1)"/>
  <path d="M0 176 L62 134 L118 170 L188 118 L252 172 L318 128 L390 168 V230 H0Z" fill="url(#hM2)"/>
  <path d="M0 204 L70 172 L140 200 L214 160 L292 200 L346 178 L390 196 V230 H0Z" fill="url(#hM3)"/>
</svg>`;

export const logoMark = (cls = '') => `<img class="${cls}" src="icons/logo.png" alt="" />`;
