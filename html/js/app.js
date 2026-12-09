/**
 * SimuOTDR — interface : façade de l'appareil, acquisition, curseurs, zoom, exercices.
 */
import { FIBRES, LONGUEURS_ONDE, fibreDe, preparerLien, calculerTrace, bruiter, enDb, sigmaBruit, bilan, valeurAttendue, tolerance, P_SAT } from './modele.js';
import { BIBLIOTHEQUE, liaisonAleatoire } from './bibliotheque.js';
import { dessinerEcran, niveau, LOGIQUE, G, SOFT, APERCU, versDistance, versPixelX, versPixelY, LIBELLES_TOUCHES } from './ecran.js';
import { dessinerSchema } from './schema.js';
import { nombre, distance, impulsion, portee, duree, lireNombre, borner } from './format.js';

const $ = (id) => document.getElementById(id);
const PROF = new URLSearchParams(location.search).has('prof');
const MOYENNAGES = [5, 10, 30, 60, 180];
const DBDIV = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
const ZOOMS = ['H+V', 'H', 'V'];
const LETTRES = ['A', 'B', 'C', 'D'];

const etat = {
  scenario: null,
  sens: 'direct',
  fibre: 'SM', // type de fibre mesuré : suit la longueur d'onde choisie
  lien: null,
  reg: { lambda: 1310, impulsion: 10, portee: 2000, moyennage: 30, ior: 1.4677 },
  trace: null,
  y: null,
  mesure: false,
  acq: null, // { type: 'avg' | 'reel', debut, duree, dernier }
  vue: { x0: 0, x1: 2000, y0: 0, dbdiv: 5 },
  curseurs: { A: 0, B: 0, C: 0, D: 0 },
  actif: 'A',
  zoomMode: 'H+V',
  eteint: false,
  apercu: null,
  message: '',
  sale: true,
};

/* ================================================================ écran */
const canvas = $('ecran');
const ctx = canvas.getContext('2d');

function ajusterCanvas() {
  const ratio = Math.min(2.5, (window.devicePixelRatio || 1) * echelleAppareil);
  const l = Math.round(LOGIQUE.l * Math.max(1, ratio) * 0.855);
  const h = Math.round(LOGIQUE.h * Math.max(1, ratio) * 0.855);
  // Réaffecter la taille efface le canvas : seulement si elle change
  if (canvas.width !== l || canvas.height !== h) {
    canvas.width = l;
    canvas.height = h;
  }
  etat.sale = true;
}

function horloge() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function libelleMode() {
  if (etat.acq?.type === 'reel') return 'Temps réel';
  if (etat.acq?.type === 'avg') {
    const t = etat.reg.moyennage * etat.acq.progression;
    return `Moyennage ${duree(Math.max(1, Math.round(t)))} / ${duree(etat.reg.moyennage)}`;
  }
  return etat.mesure ? 'Moyennage terminé' : 'Arrêt';
}

function dessiner() {
  const t = etat.trace;
  ctx.setTransform(canvas.width / LOGIQUE.l, 0, 0, canvas.height / LOGIQUE.h, 0, 0);
  dessinerEcran(ctx, {
    eteint: etat.eteint,
    y: etat.y,
    mesure: etat.mesure,
    N: t ? t.N : 0,
    dx: t ? t.dx : 1,
    vue: etat.vue,
    curseurs: etat.curseurs,
    actif: etat.actif,
    reg: etat.reg,
    fibre: FIBRES[etat.lien?.fibre ?? 'SM'].court,
    mode: libelleMode(),
    progression: etat.acq?.type === 'avg' ? etat.acq.progression : null,
    message: etat.message,
    zoomMode: etat.zoomMode,
    horloge: horloge(),
    apercu: etat.apercu,
  });
  const actif = etat.curseurs[etat.actif];
  $('molette').setAttribute('aria-valuetext', `Curseur ${etat.actif} : ${distance(actif)}`);
}

function boucle(t) {
  const a = etat.acq;
  if (a && etat.trace) {
    if (a.type === 'avg') {
      a.progression = Math.min(1, (t - a.debut) / a.duree);
      if (t - a.dernier > 70 || a.progression === 1) {
        bruiter(etat.trace, Math.max(0.3, etat.reg.moyennage * a.progression), etat.y);
        etat.mesure = true;
        a.dernier = t;
        etat.sale = true;
      }
      if (a.progression === 1) {
        etat.acq = null;
        majApercu();
        majBoutons();
      }
    } else if (t - a.dernier > 140) {
      bruiter(etat.trace, 0.3, etat.y);
      etat.mesure = true;
      a.dernier = t;
      etat.sale = true;
    }
  }
  if (etat.sale) {
    etat.sale = false;
    dessiner();
  }
  requestAnimationFrame(boucle);
}

// L'horloge de l'écran avance même sans action
setInterval(() => (etat.sale = true), 20000);

/* ================================================================ acquisition */
function lancerMoyennage() {
  if (etat.eteint || !etat.trace) return;
  if (etat.acq?.type === 'avg') {
    arreter();
    return;
  }
  const debut = performance.now();
  etat.acq = { type: 'avg', debut, duree: 700 + 360 * Math.sqrt(etat.reg.moyennage), dernier: 0, progression: 0 };
  etat.message = '';
  majApercu();
  $('mesurer').classList.remove('attention');
  majBoutons();
}

function basculerTempsReel() {
  if (etat.eteint || !etat.trace) return;
  if (etat.acq?.type === 'reel') {
    arreter();
    return;
  }
  etat.acq = { type: 'reel', dernier: 0 };
  etat.message = '';
  majApercu();
  $('mesurer').classList.remove('attention');
  majBoutons();
}

function arreter() {
  if (!etat.acq) return;
  etat.acq = null;
  majApercu();
  majBoutons();
  etat.sale = true;
}

function majBoutons() {
  $('tAvg').classList.toggle('actif', etat.acq?.type === 'avg');
  $('tReel').classList.toggle('actif', etat.acq?.type === 'reel');
  $('mesurer').textContent = etat.acq?.type === 'avg' ? '■ Arrêter la mesure' : '▶ Lancer la mesure (AVG)';
  etat.sale = true;
}

/** Bornes verticales de la vue d'ensemble, d'après la trace propre. */
function majApercu() {
  if (!etat.trace) return;
  const bruit = enDb(sigmaBruit(etat.reg.impulsion, etat.reg.moyennage));
  etat.apercu = { ymin: bruit - 6, ymax: enDb(P_SAT) + 1 };
  etat.sale = true;
}

/* ================================================================ calcul de la trace */
function reconstruire({ garderCurseurs = true, garderVue = false } = {}) {
  arreter();
  const ancienne = etat.trace;
  etat.lien = preparerLien(etat.scenario, etat.sens, etat.fibre);
  etat.trace = calculerTrace(etat.lien, etat.reg);
  etat.y = new Float32Array(etat.trace.N);
  etat.mesure = false;
  etat.apercu = null;
  const max = (etat.trace.N - 1) * etat.trace.dx;
  if (!garderCurseurs || !ancienne) placerCurseurs();
  else for (const l of LETTRES) etat.curseurs[l] = accrocher(Math.min(etat.curseurs[l], max));
  if (!garderVue || !ancienne) vueComplete();
  else {
    etat.vue.x1 = Math.min(etat.vue.x1, max);
    etat.vue.x0 = Math.min(etat.vue.x0, etat.vue.x1 - 10 * etat.trace.dx);
  }
  etat.message = 'Réglages modifiés.\nAppuyez sur AVG (ou REAL TIME) pour mesurer.';
  majInfos();
  majCorrection();
  etat.sale = true;
}

function placerCurseurs() {
  const L = Math.min(etat.reg.portee, etat.lien.longueur);
  etat.curseurs = {
    A: accrocher(L * 0.1),
    B: accrocher(L * 0.3),
    C: accrocher(L * 0.15),
    D: accrocher(L * 0.55),
  };
}

/** Ramène une distance sur le point de mesure le plus proche. */
function accrocher(d) {
  const t = etat.trace;
  const i = borner(Math.round(d / t.dx), 0, t.N - 1);
  return i * t.dx;
}

function vueComplete() {
  const t = etat.trace;
  const max = (t.N - 1) * t.dx;
  // Échelle verticale qui loge la trace entière, du bruit jusqu'aux plus hauts niveaux
  const bruit = enDb(sigmaBruit(etat.reg.impulsion, etat.reg.moyennage));
  let haut = 0;
  for (let i = 0; i < t.N; i++) if (t.propre[i] > haut) haut = t.propre[i];
  const ymax = enDb(haut) + 1;
  const ymin = bruit - 4;
  const dbdiv = DBDIV.find((d) => 8 * d >= ymax - ymin) ?? 10;
  const y0 = Math.floor(ymin / dbdiv) * dbdiv;
  etat.vue = { x0: 0, x1: max, y0, dbdiv };
  etat.sale = true;
}

/* ================================================================ curseurs et vue */
const largeurVue = () => etat.vue.x1 - etat.vue.x0;
const distanceMax = () => (etat.trace.N - 1) * etat.trace.dx;

function centrerSur(d) {
  const w = largeurVue();
  const max = distanceMax();
  const x0 = borner(d - w / 2, 0, Math.max(0, max - w));
  etat.vue.x0 = x0;
  etat.vue.x1 = x0 + w;
}

function suivre(d) {
  const w = largeurVue();
  const marge = w * 0.02;
  if (d < etat.vue.x0 + marge || d > etat.vue.x1 - marge) centrerSur(d);
}

function choisir(l) {
  etat.actif = l;
  suivre(etat.curseurs[l]);
  etat.sale = true;
}

function curseurSuivant() {
  choisir(LETTRES[(LETTRES.indexOf(etat.actif) + 1) % 4]);
}

/** Déplace le curseur actif d'un nombre de points de mesure. */
function deplacer(points) {
  const t = etat.trace;
  if (!t || etat.eteint) return;
  const d = accrocher(etat.curseurs[etat.actif] + points * t.dx);
  etat.curseurs[etat.actif] = d;
  suivre(d);
  etat.sale = true;
}

/** Un cran de molette : environ un pixel d'écran, accéléré si l'on tourne vite. */
let dernierCran = 0;
let acceleration = 1;
function crans(n, fin = false, accelerer = true) {
  const t = etat.trace;
  if (!t) return;
  const maintenant = performance.now();
  acceleration = accelerer && maintenant - dernierCran < 60 ? Math.min(acceleration * 1.3, 12) : 1;
  dernierCran = maintenant;
  const parPixel = largeurVue() / G.w / t.dx;
  const pas = fin ? 1 : Math.max(1, Math.round(parPixel * acceleration));
  deplacer(n * pas);
}

function zoomer(sens) {
  const t = etat.trace;
  if (!t || etat.eteint) return;
  const horiz = etat.zoomMode !== 'V';
  const vert = etat.zoomMode !== 'H';
  const d = etat.curseurs[etat.actif];
  if (horiz) {
    const max = distanceMax();
    const wMin = Math.max(30 * t.dx, 2);
    let w = sens > 0 ? largeurVue() / 2 : largeurVue() * 2;
    w = borner(w, wMin, max);
    etat.vue.x1 = etat.vue.x0 + w;
    centrerSur(d);
  }
  if (vert) {
    const i = DBDIV.indexOf(etat.vue.dbdiv);
    const j = borner(i + (sens > 0 ? -1 : 1), 0, DBDIV.length - 1);
    if (j !== i) {
      // Centre vertical : niveau de A ou B ; pour C ou D, niveau médian de la trace visible
      const v =
        etat.actif === 'A' || etat.actif === 'B'
          ? niveau({ y: etat.y, mesure: etat.mesure, dx: t.dx, N: t.N }, d)
          : niveauMedian();
      const centre = Number.isFinite(v) ? v : etat.vue.y0 + 4 * etat.vue.dbdiv;
      etat.vue.dbdiv = DBDIV[j];
      etat.vue.y0 = Math.round((centre - 4 * DBDIV[j]) / DBDIV[j]) * DBDIV[j];
    }
  }
  etat.sale = true;
}

/** Niveau médian de la trace dans la fenêtre affichée (insensible aux pics). */
function niveauMedian() {
  const t = etat.trace;
  if (!etat.mesure) return NaN;
  const i0 = Math.max(0, Math.floor(etat.vue.x0 / t.dx));
  const i1 = Math.min(t.N - 1, Math.ceil(etat.vue.x1 / t.dx));
  const pas = Math.max(1, Math.floor((i1 - i0) / 400));
  const v = [];
  for (let i = i0; i <= i1; i += pas) v.push(etat.y[i]);
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

function decalerVertical(div) {
  etat.vue.y0 += div * etat.vue.dbdiv;
  etat.sale = true;
}

function toucheFonction(i) {
  if (etat.eteint) return;
  const cle = LIBELLES_TOUCHES[i][2];
  if (cle) choisir(cle);
  else vueComplete();
}

/* ================================================================ façade */
function relier(id, action, repetition = false) {
  const b = $(id);
  if (!repetition) {
    b.addEventListener('click', action);
    return;
  }
  // Maintenir appuyé = répétition
  let minuterie = null;
  const stop = () => {
    clearTimeout(minuterie);
    clearInterval(minuterie);
    minuterie = null;
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    action();
    minuterie = setTimeout(() => (minuterie = setInterval(action, 70)), 380);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
}

document.querySelectorAll('.tf[data-f]').forEach((b) => b.addEventListener('click', () => toucheFonction(Number(b.dataset.f))));
relier('tMenu', () => {
  const aide = $('aide');
  aide.open = true;
  aide.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
relier('tEsc', arreter);
relier('tFile', enregistrerImage);
relier('tZoomPlus', () => zoomer(1));
relier('tZoomMoins', () => zoomer(-1));
relier('tScale', () => {
  etat.zoomMode = ZOOMS[(ZOOMS.indexOf(etat.zoomMode) + 1) % ZOOMS.length];
  etat.sale = true;
});
relier('tHaut', () => decalerVertical(-1), true);
relier('tBas', () => decalerVertical(1), true);
relier('tGauche', () => deplacer(-Math.max(1, Math.round(largeurVue() / 50 / etat.trace.dx))), true);
relier('tDroite', () => deplacer(Math.max(1, Math.round(largeurVue() / 50 / etat.trace.dx))), true);
relier('tEnter', curseurSuivant);
relier('tSetup', () => {
  const p = $('pReglages');
  p.scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('rImpulsion').focus({ preventScroll: true });
});
relier('tAvg', lancerMoyennage);
relier('tReel', basculerTempsReel);
relier('tMarche', () => {
  etat.eteint = !etat.eteint;
  if (etat.eteint) arreter();
  etat.sale = true;
});
$('mesurer').addEventListener('click', lancerMoyennage);

/* ---- molette : on la fait tourner en la glissant, ou avec la roulette de la souris */
const molette = $('molette');
const face = $('moletteFace');
let angleMolette = 0;
let rotation = null;

function tournerMolette(degres) {
  angleMolette += degres;
  face.style.transform = `rotate(${angleMolette}deg)`;
}

function angleDe(e) {
  const r = molette.getBoundingClientRect();
  return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
}

molette.addEventListener('pointerdown', (e) => {
  molette.setPointerCapture(e.pointerId);
  rotation = { angle: angleDe(e), reste: 0 };
  molette.style.cursor = 'grabbing';
});
molette.addEventListener('pointermove', (e) => {
  if (!rotation) return;
  const a = angleDe(e);
  let delta = a - rotation.angle;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  rotation.angle = a;
  tournerMolette(delta);
  rotation.reste += delta;
  const PAS = 9; // degrés par cran
  while (Math.abs(rotation.reste) >= PAS) {
    const s = Math.sign(rotation.reste);
    rotation.reste -= s * PAS;
    crans(s, e.shiftKey);
  }
});
for (const ev of ['pointerup', 'pointercancel']) {
  molette.addEventListener(ev, () => {
    rotation = null;
    molette.style.cursor = '';
  });
}
molette.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const s = Math.sign(e.deltaY || e.deltaX);
    tournerMolette(s * 9);
    crans(s, e.shiftKey);
  },
  { passive: false },
);
molette.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    tournerMolette(9);
    crans(1, e.shiftKey);
    e.preventDefault();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    tournerMolette(-9);
    crans(-1, e.shiftKey);
    e.preventDefault();
  }
});

/* ---- écran : glisser un curseur ou la vue, roulette = molette */
function versLogique(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * LOGIQUE.l, y: ((e.clientY - r.top) / r.height) * LOGIQUE.h };
}

function dansZone(p, z) {
  return p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h;
}

let glisse = null;

function curseurSous(p) {
  const s = { y: etat.y, mesure: etat.mesure, dx: etat.trace.dx, N: etat.trace.N };
  let meilleur = null;
  let dMin = 12;
  for (const l of LETTRES) {
    const x = versPixelX(etat.vue, etat.curseurs[l]);
    let d;
    if (l === 'C' || l === 'D') d = Math.abs(x - p.x);
    else {
      const v = niveau(s, etat.curseurs[l]);
      const y = Number.isFinite(v) ? versPixelY(etat.vue, v) : G.y + G.h - 5;
      d = Math.hypot(x - p.x, (y - p.y) * 0.6);
    }
    if (d < dMin) {
      dMin = d;
      meilleur = l;
    }
  }
  return meilleur;
}

canvas.addEventListener('pointerdown', (e) => {
  if (etat.eteint || !etat.trace) return;
  const p = versLogique(e);
  if (dansZone(p, SOFT)) {
    toucheFonction(Math.floor((p.y - SOFT.y) / (SOFT.h / SOFT.n)));
    return;
  }
  if (dansZone(p, APERCU)) {
    centrerSur(((p.x - APERCU.x - 2) / (APERCU.w - 4)) * distanceMax());
    etat.sale = true;
    return;
  }
  if (!dansZone(p, G)) return;
  canvas.setPointerCapture(e.pointerId);
  const l = curseurSous(p);
  if (l) {
    etat.actif = l;
    glisse = { type: 'curseur' };
    etat.curseurs[l] = accrocher(borner(versDistance(etat.vue, p.x), 0, distanceMax()));
  } else {
    glisse = { type: 'vue', p, vue: { ...etat.vue } };
    canvas.style.cursor = 'grabbing';
  }
  etat.sale = true;
});

canvas.addEventListener('pointermove', (e) => {
  if (!glisse) return;
  const p = versLogique(e);
  if (glisse.type === 'curseur') {
    etat.curseurs[etat.actif] = accrocher(borner(versDistance(etat.vue, p.x), etat.vue.x0, etat.vue.x1));
  } else {
    const v = glisse.vue;
    const w = v.x1 - v.x0;
    const max = distanceMax();
    const x0 = borner(v.x0 - ((p.x - glisse.p.x) / G.w) * w, 0, Math.max(0, max - w));
    etat.vue.x0 = x0;
    etat.vue.x1 = x0 + w;
    etat.vue.y0 = v.y0 + ((p.y - glisse.p.y) / G.h) * 8 * v.dbdiv;
  }
  etat.sale = true;
});

for (const ev of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(ev, () => {
    glisse = null;
    canvas.style.cursor = '';
  });
}

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (etat.eteint) return;
    const s = Math.sign(e.deltaY || e.deltaX);
    if (e.ctrlKey) zoomer(-s);
    else {
      tournerMolette(s * 9);
      crans(s, e.shiftKey);
    }
  },
  { passive: false },
);

/* ---- clavier */
document.addEventListener('keydown', (e) => {
  const cible = e.target;
  if (cible.matches('input, select, textarea') || cible === molette) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key;
  let traite = true;
  if (k === 'ArrowRight') crans(1, e.shiftKey, false);
  else if (k === 'ArrowLeft') crans(-1, e.shiftKey, false);
  else if (k === 'ArrowUp') decalerVertical(-1);
  else if (k === 'ArrowDown') decalerVertical(1);
  else if (k === '+' || k === '=') zoomer(1);
  else if (k === '-' || k === '_') zoomer(-1);
  else if (k === 'Home' || k === '0') vueComplete();
  else if (k === 'Enter' && !cible.matches('button')) curseurSuivant();
  else if (/^[abcd]$/i.test(k)) choisir(k.toUpperCase());
  else traite = false;
  if (traite) e.preventDefault();
});

/* ---- mise à l'échelle de l'appareil : il remplit la largeur ET la hauteur de la fenêtre (pleine page) */
const LARGEUR_APPAREIL = 1060;
const HAUTEUR_APPAREIL = 650;
const CORDON = 46; // place au-dessus de l'appareil pour le cordon jaune du port optique
let echelleAppareil = 1;
let taillePrecedente = '';
function adapterEchelle() {
  const zone = $('echelle');
  const scene = $('scene');
  const l = zone.clientWidth;
  // Hauteur disponible : la fenêtre moins la barre du haut (sauf en plein écran), les marges de la scène
  // et la ligne des raccourcis
  const plein = document.fullscreenElement === scene;
  const style = getComputedStyle(scene);
  const h =
    innerHeight -
    (plein ? 0 : $('barre').offsetHeight) -
    parseFloat(style.paddingTop) -
    parseFloat(style.paddingBottom) -
    $('sousScene').offsetHeight;
  const cle = `${l}x${h}`;
  if (cle === taillePrecedente) return; // la hauteur de la zone change à cause de nous : rien à refaire
  taillePrecedente = cle;
  const parLargeur = (l - 14) / (LARGEUR_APPAREIL + 14);
  // En hauteur, l'appareil ne descend pas sous 60 % de la largeur disponible (fenêtres très basses : on défile)
  const parHauteur = Math.max(h, 300) / (HAUTEUR_APPAREIL + CORDON + 4);
  echelleAppareil = Math.min(1.8, parLargeur, Math.max(parHauteur, parLargeur * 0.6));
  const x = Math.max(0, (l - (LARGEUR_APPAREIL + 14) * echelleAppareil) / 2);
  const haut = CORDON * echelleAppareil;
  $('appareil').style.transform = `translate(${x + 12 * echelleAppareil}px, ${haut}px) scale(${echelleAppareil})`;
  zone.style.height = `${HAUTEUR_APPAREIL * echelleAppareil + haut + 4}px`;
  ajusterCanvas();
}
new ResizeObserver(adapterEchelle).observe($('echelle'));
addEventListener('resize', adapterEchelle);
document.addEventListener('fullscreenchange', adapterEchelle);

/* ---- barre du haut : plein écran et résumé de la mesure */
$('pleinEcran').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else $('scene').requestFullscreen?.().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  $('pleinEcran').textContent = document.fullscreenElement ? '✕ Quitter le plein écran' : '⛶ Plein écran';
});

/* ---- thème clair / sombre (le choix est mémorisé, sinon on suit l'appareil) */
function appliquerTheme(t) {
  document.documentElement.dataset.theme = t;
  dessinerSchemaLien();
}
$('theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'sombre' ? 'clair' : 'sombre';
  try {
    localStorage.setItem('theme', t);
  } catch {
    /* stockage indisponible : le choix vaut pour la page */
  }
  appliquerTheme(t);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!localStorage.getItem('theme')) appliquerTheme(e.matches ? 'sombre' : 'clair');
});

function majPuces() {
  $('pLiaison').textContent = etat.scenario.titre.replace(/\s*\(.*$/, '').replace(/^Exercice : /, '');
  $('pLambda').textContent = `${etat.reg.lambda} nm ${etat.lien.fibre === 'MM' ? 'MM' : 'SM'}`;
  $('pImpulsion').textContent = impulsion(etat.reg.impulsion);
  $('pPortee').textContent = portee(etat.reg.portee);
}

function enregistrerImage() {
  const lien = $('telecharger');
  lien.download = `simuotdr_${etat.scenario.id}_${etat.reg.lambda}nm.png`;
  lien.href = canvas.toDataURL('image/png');
  lien.click();
}

/* ================================================================ panneaux */
function remplirSelect(sel, valeurs, libelle, valeur) {
  sel.innerHTML = '';
  for (const v of valeurs) {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = libelle(v);
    sel.append(o);
  }
  sel.value = String(valeur);
}

/** Types de fibre dans lesquels la liaison choisie existe. */
const fibresPossibles = () => etat.scenario.fibres ?? [etat.scenario.fibre];

/** Valeur de la liste la plus proche (en rapport) d'une valeur donnée. */
const plusProche = (liste, v) => liste.reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a));

function remplirReglages() {
  const f = FIBRES[etat.fibre];
  const sel = $('rLambda');
  remplirSelect(sel, LONGUEURS_ONDE, (v) => `${v} nm (${FIBRES[fibreDe(v)].court === 'MM' ? 'multimode' : 'monomode'})`, etat.reg.lambda);
  for (const o of sel.options) {
    const possible = fibresPossibles().includes(fibreDe(Number(o.value)));
    o.disabled = !possible;
    if (!possible) o.textContent += ' — pas sur cette liaison';
  }
  remplirSelect($('rImpulsion'), f.impulsions, impulsion, etat.reg.impulsion);
  remplirSelect($('rPortee'), f.portees, portee, etat.reg.portee);
  remplirSelect($('rMoyennage'), MOYENNAGES, duree, etat.reg.moyennage);
  $('rIor').value = nombre(etat.reg.ior, 4);
}

function majInfos() {
  majPuces();
  const t = etat.trace;
  const f = FIBRES[etat.lien.fibre];
  const lam = f.lambdas[etat.reg.lambda];
  $('fibreInfo').textContent = `${f.nom} · ${nombre(lam.alpha, 2)} dB/km à ${etat.reg.lambda} nm`;
  const morte = t.W;
  let html =
    `Impulsion de ${impulsion(etat.reg.impulsion)} ≈ ${distance(morte, morte < 10 ? 1 : 0)} de fibre (zone morte minimale) · ` +
    `${t.N.toLocaleString('fr-FR')} points de mesure, un tous les ${nombre(t.dx, 2)} m.`;
  if (etat.reg.portee < etat.lien.longueur) {
    html += ' <span class="alerte">La portée est plus courte que la fibre : la fin n’est pas visible.</span>';
  }
  if (Math.abs(etat.reg.ior - lam.ior) > 0.00005) {
    html += ` <span class="alerte">IOR différent de celui de la fibre (${nombre(lam.ior, 4)}) : les distances seront fausses.</span>`;
  }
  $('infoReglages').innerHTML = html;
}

function chargerScenario(sc) {
  etat.scenario = sc;
  etat.sens = 'direct';
  document.querySelector('input[name="sens"][value="direct"]').checked = true;
  $('sensZone').hidden = sc.bidirectionnel === false;
  $('nouvelle').hidden = sc.id !== 'aleatoire';
  etat.fibre = sc.fibre;
  const f = FIBRES[sc.fibre];
  etat.reg = { ...sc.defauts, ior: f.lambdas[sc.defauts.lambda].ior };
  $('description').textContent = sc.description;
  remplirReglages();
  reconstruire({ garderCurseurs: false });
  dessinerSchemaLien();
  construireQuestions();
  lancerMoyennage();
}

function dessinerSchemaLien() {
  dessinerSchema($('schema'), etat.lien, etat.scenario.cotes || PROF);
}

function changerReglage() {
  const lambda = Number($('rLambda').value);
  if (lambda !== etat.reg.lambda) {
    etat.reg.lambda = lambda;
    const fibre = fibreDe(lambda);
    if (fibre !== etat.fibre) {
      // Passage au port multimode (850/1300 nm) ou monomode (1310/1550 nm) : même liaison, autre fibre
      etat.fibre = fibre;
      const f = FIBRES[fibre];
      $('rImpulsion').value = String(plusProche(f.impulsions, Number($('rImpulsion').value)));
      $('rPortee').value = String(plusProche(f.portees, Number($('rPortee').value)));
    }
    etat.reg.ior = FIBRES[fibre].lambdas[lambda].ior; // l'OTDR mémorise un IOR par longueur d'onde
  }
  etat.reg.impulsion = Number($('rImpulsion').value);
  const ancienne = etat.reg.portee;
  etat.reg.portee = Number($('rPortee').value);
  etat.reg.moyennage = Number($('rMoyennage').value);
  remplirReglages(); // listes d'impulsions et de portées propres au port choisi
  reconstruire({ garderVue: ancienne === etat.reg.portee });
  if (ancienne !== etat.reg.portee) vueComplete();
  $('mesurer').classList.add('attention');
  effacerVerdicts();
}

for (const id of ['rLambda', 'rImpulsion', 'rPortee', 'rMoyennage']) $(id).addEventListener('change', changerReglage);

$('rIor').addEventListener('change', () => {
  const v = lireNombre($('rIor').value);
  if (!(v >= 1.3 && v <= 1.7)) {
    $('rIor').value = nombre(etat.reg.ior, 4);
    return;
  }
  etat.reg.ior = v;
  reconstruire({ garderVue: true });
  $('mesurer').classList.add('attention');
});
$('iorFibre').addEventListener('click', () => {
  etat.reg.ior = FIBRES[etat.fibre].lambdas[etat.reg.lambda].ior;
  $('rIor').value = nombre(etat.reg.ior, 4);
  reconstruire({ garderVue: true });
  $('mesurer').classList.add('attention');
});

document.querySelectorAll('input[name="sens"]').forEach((r) =>
  r.addEventListener('change', () => {
    etat.sens = r.value;
    reconstruire({ garderCurseurs: false });
    dessinerSchemaLien();
    effacerVerdicts();
    $('mesurer').classList.add('attention');
  }),
);

const choix = $('choixScenario');
BIBLIOTHEQUE.forEach((sc, i) => {
  const o = document.createElement('option');
  o.value = sc.id;
  o.textContent = `${i + 1}. ${sc.titre} — ${(sc.fibres ?? [sc.fibre]).map((f) => FIBRES[f].court).join(' / ')}`;
  choix.append(o);
});
const oAlea = document.createElement('option');
oAlea.value = 'aleatoire';
oAlea.textContent = `${BIBLIOTHEQUE.length + 1}. Exercice : liaison inconnue (au hasard)`;
choix.append(oAlea);

choix.addEventListener('change', () => {
  const sc = choix.value === 'aleatoire' ? liaisonAleatoire() : BIBLIOTHEQUE.find((s) => s.id === choix.value);
  chargerScenario(sc);
});
$('nouvelle').addEventListener('click', () => chargerScenario(liaisonAleatoire()));

/* ---- exercice */
function construireQuestions() {
  const ol = $('questions');
  ol.innerHTML = '';
  $('score').textContent = '';
  etat.scenario.questions.forEach((q, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span></span><div class="saisie"><input type="text" inputmode="decimal" aria-label="" /> <span class="unite"></span> <span class="verdict"></span> <span class="attendu"></span></div>`;
    li.firstElementChild.textContent = q.texte;
    li.querySelector('input').setAttribute('aria-label', q.texte);
    li.querySelector('input').dataset.q = String(i);
    li.querySelector('.unite').textContent = q.unite;
    ol.append(li);
  });
}

function effacerVerdicts() {
  document.querySelectorAll('#questions .verdict, #questions .attendu').forEach((s) => {
    s.textContent = '';
    s.className = s.classList.contains('verdict') ? 'verdict' : 'attendu';
  });
  $('score').textContent = '';
}

function verifier() {
  let justes = 0;
  let repondues = 0;
  document.querySelectorAll('#questions li').forEach((li, i) => {
    const q = etat.scenario.questions[i];
    const saisie = lireNombre(li.querySelector('input').value);
    const verdict = li.querySelector('.verdict');
    const attenduEl = li.querySelector('.attendu');
    const attendu = valeurAttendue(q, etat.lien, etat.reg.lambda);
    const tol = tolerance(q, attendu, etat.trace.dx);
    attenduEl.textContent = PROF ? `(attendu ${nombre(attendu, q.unite === 'm' ? 1 : 2)} ± ${nombre(tol, q.unite === 'm' ? 1 : 2)})` : '';
    if (!Number.isFinite(saisie)) {
      verdict.textContent = li.querySelector('input').value.trim() ? '? nombre illisible' : '';
      verdict.className = 'verdict ko';
      return;
    }
    repondues++;
    if (Math.abs(saisie - attendu) <= tol) {
      justes++;
      verdict.textContent = '✓ correct';
      verdict.className = 'verdict ok';
    } else {
      verdict.textContent = saisie > attendu ? '✗ trop grand' : '✗ trop petit';
      verdict.className = 'verdict ko';
    }
  });
  $('score').textContent = repondues ? `${justes} / ${etat.scenario.questions.length}` : '';
}
$('verifier').addEventListener('click', verifier);

/* ---- tableau des événements (professeur : ajouter ?prof à l'adresse) */
const TYPES = {
  connecteur: 'Connecteur',
  epissure: 'Épissure fusion',
  mecanique: 'Épissure méca.',
  courbure: 'Courbure',
  coupleur: 'Coupleur',
  fin: 'Fin',
};

function majCorrection() {
  if (!PROF) return;
  $('pCorrection').hidden = false;
  const k = etat.trace.k;
  const evs = bilan(etat.lien, etat.reg.lambda);
  let html = '<tr><th>N°</th><th>Événement</th><th>Distance (m)</th><th>Perte (dB)</th><th>Réflect. (dB)</th><th>Cumul (dB)</th></tr>';
  evs.forEach((e, i) => {
    const perte = e.type === 'fin' ? '—' : nombre(e.perteApparente, 2);
    const refl = e.refl != null ? nombre(e.refl, 1) : '—';
    html += `<tr><td>${i + 1}</td><td>${e.nom} <small>(${TYPES[e.type]})</small></td><td>${nombre(e.z / k, 2)}</td><td>${perte}</td><td>${refl}</td><td>${nombre(e.aApres, 2)}</td></tr>`;
  });
  $('tableEvenements').innerHTML = html;
}

/* ================================================================ démarrage */
adapterEchelle();
chargerScenario(BIBLIOTHEQUE[0]);
window.addEventListener('resize', dessinerSchemaLien);
requestAnimationFrame(boucle);
// Pour l'inspection depuis la console du navigateur
window.simuotdr = etat;
