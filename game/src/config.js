// Senja Slipstream — shared constants and the starting grid's identities.
export const VIEW_W = 1280, VIEW_H = 720;
export const LAPS = 3;
export const TRACK_WIDTH = 196;
export const RACERS = [
  { name: 'Kamu',   color: '#ffcf3f', dark: '#b97e10', helmet: '#fff3c4', skill: 1.00, player: true },
  { name: 'Raka',   color: '#ef476f', dark: '#a4133c', helmet: '#ffd6e0', skill: 0.985 },
  { name: 'Sinta',  color: '#06d6a0', dark: '#047857', helmet: '#d1fae5', skill: 0.975 },
  { name: 'Bimo',   color: '#118ab2', dark: '#0b4f6c', helmet: '#dbeafe', skill: 0.965 },
  { name: 'Dewi',   color: '#9b5de5', dark: '#5a189a', helmet: '#ede9fe', skill: 0.955 },
  { name: 'Joko',   color: '#f15bb5', dark: '#9d174d', helmet: '#fce7f3', skill: 0.945 },
  { name: 'Ayu',    color: '#00bbf9', dark: '#0369a1', helmet: '#e0f2fe', skill: 0.935 },
  { name: 'Rudi',   color: '#8ac926', dark: '#3f6212', helmet: '#ecfccb', skill: 0.925 },
];
export const ITEMS = {
  sambal: { label: 'SAMBAL BOOST', icon: '🌶', color: '#e63946' },
  payung: { label: 'PAYUNG SHIELD', icon: '☂', color: '#118ab2' },
  pisang: { label: 'KULIT PISANG', icon: '🍌', color: '#f4d35e' },
  bara:   { label: 'BOLA BARA', icon: '🔥', color: '#fb8500' },
  bintang:{ label: 'BINTANG SENJA', icon: '★', color: '#ffd60a' },
};
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
export function fmtTime(s) {
  if (!isFinite(s) || s == null) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}
