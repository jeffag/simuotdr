/**
 * Dessin de l'écran de l'OTDR sur un canvas, en coordonnées logiques 800 × 600.
 * Aucune logique de mesure ici : on reçoit l'état à afficher.
 */
import { nombre, distance, graduation, impulsion, portee, duree } from './format.js';

export const LOGIQUE = { l: 800, h: 600 };
/** Zone du graphe : 10 divisions horizontales × 8 verticales. */
export const G = { x: 58, y: 50, w: 600, h: 368 };
/** Colonne des touches de fonction affichées (en face des touches F1 à F5). */
export const SOFT = { x: 668, y: 50, w: 126, h: 368, n: 5 };
/** Vue d'ensemble (en bas à droite). */
export const APERCU = { x: 578, y: 446, w: 216, h: 148 };

export const COULEURS = { A: '#ff5d5d', B: '#45c8ff', C: '#5dff86', D: '#ff86f2' };
const POLICE = "'Consolas', 'DejaVu Sans Mono', 'Courier New', monospace";
const TRACE = '#ffd21f';

export const versPixelX = (vue, d) => G.x + ((d - vue.x0) / (vue.x1 - vue.x0)) * G.w;
export const versDistance = (vue, px) => vue.x0 + ((px - G.x) / G.w) * (vue.x1 - vue.x0);
export const versPixelY = (vue, v) => G.y + G.h - ((v - vue.y0) / (8 * vue.dbdiv)) * G.h;

/** Pas « rond » de graduation (1, 2, 5 × 10^n) proche de la valeur donnée. */
export function pasRond(v) {
  const e = 10 ** Math.floor(Math.log10(v));
  const m = v / e;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e;
}

function texte(ctx, t, x, y, { taille = 13, couleur = '#e6ecff', align = 'left', base = 'alphabetic', gras = false } = {}) {
  ctx.font = `${gras ? 'bold ' : ''}${taille}px ${POLICE}`;
  ctx.fillStyle = couleur;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(t, x, y);
}

/**
 * s = {
 *   eteint, y (Float32Array), mesure (bool), N, dx, vue {x0,x1,y0,dbdiv}, curseurs {A,B,C,D} (m),
 *   actif, reg, fibre, mode, progression (0–1 ou null), message, zoomMode, horloge, apercu {ymin,ymax}
 * }
 */
export function dessinerEcran(ctx, s) {
  ctx.fillStyle = '#081633';
  ctx.fillRect(0, 0, LOGIQUE.l, LOGIQUE.h);
  if (s.eteint) {
    ctx.fillStyle = '#020305';
    ctx.fillRect(0, 0, LOGIQUE.l, LOGIQUE.h);
    return;
  }
  enTete(ctx, s);
  grille(ctx, s);
  if (s.y && s.mesure) dessinerTrace(ctx, s);
  curseurs(ctx, s);
  if (s.message) message(ctx, s.message);
  touches(ctx, s);
  tableau(ctx, s);
  apercu(ctx, s);
}

function enTete(ctx, s) {
  const r = s.reg;
  const g = ctx.createLinearGradient(0, 0, 0, 22);
  g.addColorStop(0, '#2c58b8');
  g.addColorStop(1, '#1d3f8e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 800, 22);
  ctx.fillStyle = '#122b66';
  ctx.fillRect(0, 22, 800, 22);
  texte(ctx, `${s.horloge}   Mode : ${s.mode}`, 6, 16, { taille: 13 });
  texte(ctx, `${s.fibre}  ${r.lambda} nm`, 794, 16, { taille: 13, align: 'right', gras: true, couleur: '#fff7c2' });
  texte(
    ctx,
    `Impulsion ${impulsion(r.impulsion)}   Portée ${portee(r.portee)}   Moy. ${duree(r.moyennage)}   IOR ${nombre(r.ior, 5)}   Pas ${nombre(s.dx, 2)} m`,
    6,
    37,
    { taille: 12, couleur: '#bcd0ff' },
  );
  if (s.progression != null) {
    ctx.fillStyle = '#0b1d4a';
    ctx.fillRect(600, 27, 194, 12);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(600, 27, 194 * s.progression, 12);
    ctx.strokeStyle = '#6f8fd8';
    ctx.strokeRect(600.5, 27.5, 193, 11);
  }
}

function grille(ctx, s) {
  const { vue } = s;
  ctx.fillStyle = '#00081a';
  ctx.fillRect(G.x, G.y, G.w, G.h);
  ctx.save();
  ctx.strokeStyle = 'rgba(96, 140, 215, 0.42)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    const x = Math.round(G.x + (i * G.w) / 10) + 0.5;
    ctx.moveTo(x, G.y);
    ctx.lineTo(x, G.y + G.h);
  }
  for (let j = 1; j < 8; j++) {
    const y = Math.round(G.y + (j * G.h) / 8) + 0.5;
    ctx.moveTo(G.x, y);
    ctx.lineTo(G.x + G.w, y);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#6d8fd0';
  ctx.strokeRect(G.x + 0.5, G.y + 0.5, G.w - 1, G.h - 1);

  // Graduations verticales (dB)
  const decY = vue.dbdiv >= 1 ? (Number.isInteger(vue.y0) ? 0 : 1) : vue.dbdiv >= 0.1 ? 2 : 3;
  for (let j = 0; j <= 8; j += vue.dbdiv < 0.1 ? 2 : 1) {
    const v = vue.y0 + j * vue.dbdiv;
    texte(ctx, nombre(v, decY), G.x - 4, G.y + G.h - (j * G.h) / 8 + 4, { taille: 11, couleur: '#9fb6e0', align: 'right' });
  }
  // Graduations horizontales (distance), toutes les 2 divisions
  const largeurDiv = (vue.x1 - vue.x0) / 10;
  for (let i = 0; i <= 10; i += 2) {
    const d = vue.x0 + i * largeurDiv;
    texte(ctx, graduation(d, largeurDiv), G.x + (i * G.w) / 10, G.y + G.h + 15, {
      taille: 11,
      couleur: '#9fb6e0',
      align: i === 0 ? 'left' : i === 10 ? 'right' : 'center',
    });
  }
  texte(
    ctx,
    `${nombre(vue.dbdiv, vue.dbdiv < 0.1 ? 2 : vue.dbdiv < 1 ? 1 : 0)} dB/div   ${graduation(largeurDiv, largeurDiv / 10)}/div`,
    G.x + 6,
    G.y + 15,
    { taille: 12, couleur: '#ffffff', gras: true },
  );
  texte(ctx, `Zoom ${s.zoomMode}`, G.x + G.w - 6, G.y + 15, { taille: 11, couleur: '#9fb6e0', align: 'right' });
}

function dessinerTrace(ctx, s) {
  const { vue, y, dx, N } = s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(G.x + 1, G.y + 1, G.w - 2, G.h - 2);
  ctx.clip();
  const i0 = Math.max(0, Math.floor(vue.x0 / dx));
  const i1 = Math.min(N - 1, Math.ceil(vue.x1 / dx));
  const n = i1 - i0;
  ctx.strokeStyle = TRACE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (n > G.w * 1.5) {
    // Beaucoup de points par pixel : enveloppe mini/maxi de chaque colonne
    let precedent = i0;
    for (let c = 0; c < G.w; c++) {
      const b = Math.min(i1, Math.floor(versDistance(vue, G.x + c + 1) / dx));
      if (b < precedent) continue;
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = precedent; i <= b; i++) {
        const v = y[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      precedent = b;
      const ya = versPixelY(vue, mx);
      const yb = versPixelY(vue, mn);
      ctx.moveTo(G.x + c + 0.5, ya);
      ctx.lineTo(G.x + c + 0.5, Math.max(yb, ya + 1));
    }
  } else {
    for (let i = i0; i <= i1; i++) {
      const px = versPixelX(vue, i * dx);
      const py = versPixelY(vue, y[i]);
      if (i === i0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  // Points de mesure visibles quand on a assez zoomé
  if (n > 0 && G.w / n >= 6) {
    ctx.fillStyle = '#fff3b0';
    for (let i = i0; i <= i1; i++) {
      const px = versPixelX(vue, i * dx);
      const py = versPixelY(vue, y[i]);
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

/** Niveau de la trace au point de mesure le plus proche d'une distance. */
export function niveau(s, d) {
  if (!s.y || !s.mesure) return NaN;
  const i = Math.round(d / s.dx);
  return i >= 0 && i < s.N ? s.y[i] : NaN;
}

function etiquette(ctx, lettre, x, y, actif) {
  const c = COULEURS[lettre];
  ctx.fillStyle = actif ? c : '#00081a';
  ctx.strokeStyle = c;
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, 16, 16);
  ctx.strokeRect(x + 0.5, y + 0.5, 15, 15);
  texte(ctx, lettre, x + 8, y + 12.5, { taille: 13, couleur: actif ? '#00081a' : c, align: 'center', gras: true });
}

function curseurs(ctx, s) {
  const { vue } = s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(G.x, G.y - 1, G.w, G.h + 2);
  ctx.clip();
  // C et D : lignes verticales (mesure de distance)
  for (const l of ['C', 'D']) {
    const x = Math.round(versPixelX(vue, s.curseurs[l])) + 0.5;
    if (x < G.x || x > G.x + G.w) continue;
    ctx.strokeStyle = COULEURS[l];
    ctx.lineWidth = s.actif === l ? 2 : 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x, G.y);
    ctx.lineTo(x, G.y + G.h);
    ctx.stroke();
    etiquette(ctx, l, x + 3, G.y + 22, s.actif === l);
  }
  // A et B : point sur la trace + ligne horizontale (mesure de niveau)
  for (const l of ['A', 'B']) {
    const x = versPixelX(vue, s.curseurs[l]);
    const v = niveau(s, s.curseurs[l]);
    ctx.strokeStyle = COULEURS[l];
    ctx.fillStyle = COULEURS[l];
    ctx.lineWidth = s.actif === l ? 2 : 1;
    if (Number.isFinite(v)) {
      const y = versPixelY(vue, v);
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(G.x, Math.round(y) + 0.5);
      ctx.lineTo(G.x + G.w, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      if (x >= G.x && x <= G.x + G.w) {
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 7, y);
        ctx.lineTo(x, y + 7);
        ctx.lineTo(x - 7, y);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      }
      const ye = Math.min(Math.max(y - 18, G.y + 2), G.y + G.h - 18);
      etiquette(ctx, l, G.x + (l === 'A' ? 4 : 24), ye, s.actif === l);
    }
    // Repère de position en bas du graphe
    if (x >= G.x && x <= G.x + G.w) {
      ctx.beginPath();
      ctx.moveTo(x, G.y + G.h - 10);
      ctx.lineTo(x - 6, G.y + G.h);
      ctx.lineTo(x + 6, G.y + G.h);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function message(ctx, m) {
  const lignes = m.split('\n');
  const h = 26 + lignes.length * 20;
  const l = 440;
  const x = G.x + (G.w - l) / 2;
  const y = G.y + (G.h - h) / 2;
  ctx.fillStyle = 'rgba(10, 30, 80, 0.92)';
  ctx.fillRect(x, y, l, h);
  ctx.strokeStyle = '#ffd21f';
  ctx.strokeRect(x + 0.5, y + 0.5, l - 1, h - 1);
  lignes.forEach((t, i) => texte(ctx, t, x + l / 2, y + 30 + i * 20, { taille: 15, align: 'center', couleur: '#ffffff' }));
}

export const LIBELLES_TOUCHES = [
  ['Curseur', 'A', 'A'],
  ['Curseur', 'B', 'B'],
  ['Curseur', 'C', 'C'],
  ['Curseur', 'D', 'D'],
  ['Vue', 'complète', null],
];

function touches(ctx, s) {
  const h = SOFT.h / SOFT.n;
  LIBELLES_TOUCHES.forEach(([l1, l2, cle], i) => {
    const y = SOFT.y + i * h + 3;
    const actif = cle && s.actif === cle;
    const g = ctx.createLinearGradient(0, y, 0, y + h - 6);
    g.addColorStop(0, actif ? '#fff8d0' : '#3f6fd0');
    g.addColorStop(1, actif ? '#f2d860' : '#1d438f');
    ctx.fillStyle = g;
    ctx.fillRect(SOFT.x, y, SOFT.w, h - 6);
    ctx.strokeStyle = '#a9c2f5';
    ctx.strokeRect(SOFT.x + 0.5, y + 0.5, SOFT.w - 1, h - 7);
    const couleur = actif ? '#102040' : '#ffffff';
    texte(ctx, l1, SOFT.x + SOFT.w / 2, y + 26, { taille: 13, couleur, align: 'center' });
    texte(ctx, l2, SOFT.x + SOFT.w / 2, y + 50, {
      taille: cle ? 22 : 13,
      couleur: cle && !actif ? COULEURS[cle] : couleur,
      align: 'center',
      gras: true,
    });
  });
}

function tableau(ctx, s) {
  const x0 = 6;
  const y0 = 448;
  ctx.fillStyle = '#0b1f4d';
  ctx.fillRect(x0 - 2, y0 - 4, 566, 150);
  ctx.strokeStyle = '#3d63b5';
  ctx.strokeRect(x0 - 1.5, y0 - 3.5, 565, 149);
  const dec = s.dx < 1 ? 2 : 1;
  texte(ctx, 'Curseur     Distance          Niveau', x0 + 6, y0 + 13, { taille: 13, couleur: '#9fb6e0' });
  ['A', 'B', 'C', 'D'].forEach((l, i) => {
    const y = y0 + 32 + i * 19;
    const d = s.curseurs[l];
    texte(ctx, `${l === s.actif ? '►' : ' '} ${l}`, x0 + 6, y, { taille: 15, couleur: COULEURS[l], gras: true });
    texte(ctx, distance(d, dec), x0 + 210, y, { taille: 15, align: 'right' });
    const v = niveau(s, d);
    texte(ctx, l === 'A' || l === 'B' ? (Number.isFinite(v) ? `${nombre(v, 3)} dB` : '— dB') : '', x0 + 352, y, {
      taille: 15,
      align: 'right',
    });
  });
  // Résultats des mesures
  const yA = niveau(s, s.curseurs.A);
  const yB = niveau(s, s.curseurs.B);
  const dAB = s.curseurs.B - s.curseurs.A;
  const perte = yA - yB;
  const xr = x0 + 372;
  texte(ctx, 'A → B', xr, y0 + 32, { taille: 13, couleur: '#9fb6e0' });
  texte(ctx, `Perte ${Number.isFinite(perte) ? nombre(perte, 3) : '—'} dB`, xr, y0 + 51, { taille: 15, gras: true, couleur: '#ffffff' });
  const lin = Math.abs(dAB) > 0.5 && Number.isFinite(perte) ? perte / (dAB / 1000) : NaN;
  texte(ctx, `${Number.isFinite(lin) ? nombre(lin, 3) : '—'} dB/km`, xr, y0 + 70, { taille: 13, couleur: '#cfdcff' });
  texte(ctx, 'C → D', xr, y0 + 94, { taille: 13, couleur: '#9fb6e0' });
  texte(ctx, `Δ ${distance(s.curseurs.D - s.curseurs.C, dec)}`, xr, y0 + 113, { taille: 15, gras: true, couleur: '#ffffff' });
  texte(ctx, 'Molette : curseur actif   ENTER : curseur suivant', x0 + 6, y0 + 140, { taille: 11, couleur: '#7f98cc' });
}

function apercu(ctx, s) {
  const A = APERCU;
  ctx.fillStyle = '#00081a';
  ctx.fillRect(A.x, A.y, A.w, A.h);
  ctx.strokeStyle = '#3d63b5';
  ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
  if (!s.y || !s.mesure || !s.apercu) {
    texte(ctx, 'Vue d’ensemble', A.x + A.w / 2, A.y + A.h / 2 + 4, { taille: 11, couleur: '#5d78b3', align: 'center' });
    return;
  }
  const { ymin, ymax } = s.apercu;
  const py = (v) => A.y + A.h - 4 - ((v - ymin) / (ymax - ymin)) * (A.h - 8);
  const parCol = (s.N - 1) / (A.w - 4);
  ctx.strokeStyle = TRACE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c < A.w - 4; c++) {
    const a = Math.floor(c * parCol);
    const b = Math.min(s.N - 1, Math.floor((c + 1) * parCol));
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = a; i <= b; i++) {
      if (s.y[i] < mn) mn = s.y[i];
      if (s.y[i] > mx) mx = s.y[i];
    }
    const ya = Math.max(A.y + 2, py(mx));
    const yb = Math.min(A.y + A.h - 2, py(mn));
    ctx.moveTo(A.x + 2 + c + 0.5, ya);
    ctx.lineTo(A.x + 2 + c + 0.5, Math.max(yb, ya + 1));
  }
  ctx.stroke();
  // Cadre de la zone affichée
  const total = (s.N - 1) * s.dx;
  const xa = A.x + 2 + (Math.max(0, s.vue.x0) / total) * (A.w - 4);
  const xb = A.x + 2 + (Math.min(total, s.vue.x1) / total) * (A.w - 4);
  const ya = Math.max(A.y + 1, py(s.vue.y0 + 8 * s.vue.dbdiv));
  const yb = Math.min(A.y + A.h - 1, py(s.vue.y0));
  ctx.strokeStyle = '#ffffff';
  ctx.setLineDash([3, 2]);
  ctx.strokeRect(Math.round(xa) + 0.5, Math.round(ya) + 0.5, Math.max(2, xb - xa), Math.max(2, yb - ya));
  ctx.setLineDash([]);
}
