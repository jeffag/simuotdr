/** Mise en forme des nombres en français (virgule décimale, espace des milliers). */

export const borner = (v, min, max) => Math.min(max, Math.max(min, v));

/** nombre(1234.5, 2) → « 1 234,50 » */
export function nombre(v, decimales = 2) {
  if (!Number.isFinite(v)) return '—';
  const s = v.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return s.replace(/ | /g, ' ').replace('-', '−');
}

/** Distance avec unité adaptée : m en dessous de 10 km, km au-delà. */
export function distance(m, decimales = 2) {
  if (!Number.isFinite(m)) return '—';
  if (Math.abs(m) >= 10000) return `${nombre(m / 1000, 4)} km`;
  return `${nombre(m, decimales)} m`;
}

/** Libellé court d'une graduation de distance. */
export function graduation(m, pas) {
  if (pas >= 1000) return `${nombre(m / 1000, pas >= 10000 ? 0 : 1)} km`;
  const dec = pas >= 10 ? 0 : pas >= 1 ? 1 : 2;
  return `${nombre(m, dec)} m`;
}

/** Durée d'impulsion : 10 ns, 1 µs… */
export function impulsion(ns) {
  return ns >= 1000 ? `${nombre(ns / 1000, 0)} µs` : `${ns} ns`;
}

/** Portée : 500 m, 2 km… */
export function portee(m) {
  return m >= 1000 ? `${nombre(m / 1000, 0)} km` : `${m} m`;
}

/** Temps de moyennage : 30 s, 3 min… */
export function duree(s) {
  return s >= 60 ? `${nombre(s / 60, 0)} min` : `${nombre(s, 0)} s`;
}

/** Lit un nombre saisi (« 2,5 », « 0.25 », « 1 200 »). NaN si invalide. */
export function lireNombre(texte) {
  const s = String(texte).trim().replace(/[\s  ]+/g, '').replace(',', '.').replace('−', '-');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}
