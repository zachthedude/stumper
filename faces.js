// Bot faces: one look per bot, shared by the levels (app.js) and the home stage (home.js).
const HEADS = {
  circle: '<circle cx="32" cy="35" r="22"/>',
  square: '<rect x="11" y="14" width="42" height="42" rx="11"/>',
  hex: '<path d="M32 12 52 23.5v23L32 58 12 46.5v-23Z"/>',
  tall: '<rect x="14" y="10" width="36" height="48" rx="18"/>',
};
const EXTRAS = {
  tuft: '<path d="M27 14c0-5 2-8 5-9M32 13c1-5 3-8 7-9" fill="none"/>',
  cap: '<path d="M14 24c1-13 35-13 36 0Z" fill="var(--ink)"/><path d="M44 23h14" fill="none"/>',
  bow: '<path d="M46 14l9-5v11zM46 14l-9-5v11z" fill="#fff"/>',
  antenna: '<path d="M32 13V5" fill="none"/><circle cx="32" cy="5" r="3" fill="#fff"/>',
  none: '',
};
const eyePair = (r, pupil, dy = 0) => [25, 39].map((x) =>
  `<circle cx="${x}" cy="32" r="${r}" fill="#fff"/><circle cx="${x + 1}" cy="${32 + dy}" r="${pupil}" fill="var(--ink)" stroke="none" class="pp"/>`).join('');
const EYES = {
  dot: eyePair(5, 2.2),
  wide: eyePair(6.5, 2.6),
  glasses: eyePair(6, 2.2) + '<path d="M31 32h2" fill="none"/>',
  sleepy: [25, 39].map((x) => `<path d="M${x - 6} 31a6 6 0 0 0 12 0Z" fill="#fff"/>`).join(''),
};
export function face(b, mood = 'idle') {
  const eyes = mood === 'trapped' ? eyePair(6.5, 1.8, -3) : mood === 'lucky' ? '<path d="M20 33q5-6 10 0M34 33q5-6 10 0" fill="none"/>' : EYES[b.face.eyes];
  const mouth = mood === 'trapped' ? '<circle cx="32" cy="45" r="3.2" fill="var(--ink)"/>'
    : mood === 'lucky' ? '<path d="M24 42q8 8 16 0" fill="none"/>' : '<path d="M27 45h10" fill="none"/>';
  return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><g stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="${b.color}">${EXTRAS[b.face.extra]}${HEADS[b.face.head]}${eyes}${mouth}</g></svg>`;
}


// A standing bot for the home stage: the same head scaled 2.5x on a body with a class name tag.
const TORSO = 'M62 150H138Q154 150 156 166L162 226Q164 240 150 240H50Q36 240 38 226L44 166Q46 150 62 150Z';
const ARMS = 'M54 168Q30 190 36 224M146 168Q170 190 164 224';
export function figure(b) {
  return `<svg class="fig" viewBox="0 0 200 250" aria-hidden="true"><g stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round">
    <path d="${ARMS}" fill="none" stroke-width="27"/><path d="${ARMS}" fill="none" stroke="${b.color}" stroke-width="14.5"/>
    <rect x="88" y="126" width="24" height="30" fill="${b.color}" stroke-width="6.25"/>
    <path d="${TORSO}" fill="${b.color}" stroke="none"/>
    <path d="M40 204 38 226Q36 240 50 240H150Q164 240 162 226L160 204Z" fill="#000" fill-opacity=".14" stroke="none"/>
    <path d="${TORSO}" fill="none" stroke-width="6.25"/>
    <rect x="66" y="170" width="68" height="33" rx="7" fill="#fff" stroke-width="4"/><text x="100" y="193">${b.name}</text>
    <g transform="translate(20 -2) scale(2.5)" stroke-width="2.5" fill="${b.color}">${EXTRAS[b.face.extra]}${HEADS[b.face.head]}${EYES[b.face.eyes]}<path d="M26 44q6 5 12 0" fill="none"/></g>
  </g></svg>`;
}
