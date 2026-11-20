/**
 * SimuOTDR — modèle physique d'un réflectomètre optique temporel (OTDR), sans DOM.
 *
 * Principe : l'appareil envoie une impulsion lumineuse de durée τ dans la fibre et mesure, en
 * fonction du temps, la lumière qui revient :
 *   - la rétrodiffusion de Rayleigh, continue, qui décroît avec l'atténuation de la fibre
 *     (aller + retour, d'où l'affichage en 5·log10 : la pente affichée est l'atténuation « simple »)
 *   - les réflexions de Fresnel ponctuelles (connecteurs, épissures mécaniques, fin de fibre)
 * Le temps est converti en distance avec l'indice de groupe (IOR) réglé sur l'appareil.
 *
 * Ce qui est simulé : largeur spatiale de l'impulsion (zones mortes, événements qui se confondent),
 * hauteur des pics calculée à partir de la réflectance, saturation du récepteur, traîne du
 * récepteur après une forte réflexion, bruit qui dépend de l'impulsion et du temps de moyennage
 * (dynamique), pertes dépendant de la longueur d'onde (macro-courbures), gain apparent entre deux
 * fibres de rétrodiffusion différente, réflexions fantômes (échos), erreur de distance si l'IOR
 * réglé n'est pas celui de la fibre.
 */

export const C0 = 299792458; // vitesse de la lumière dans le vide (m/s)

/** Puissance de référence de l'affichage : y (dB) = 5·log10(P / P_REF). */
export const P_REF = 1e-13;
/** Niveau de saturation du récepteur (même unité relative que la rétrodiffusion). */
export const P_SAT = 4.6e-4;
/** Écart type du bruit pour une impulsion de 10 µs moyennée 3 min (dynamique ≈ 41 dB à 1310 nm). */
const SIGMA_REF = 7.25e-13;
/** Traîne du récepteur : amplitude (1/m) et longueur de base (m). */
const TRAINE_A = 0.0012;
const TRAINE_L = 3.5;

/**
 * Caractéristiques des fibres par longueur d'onde :
 *  alpha    atténuation linéique (dB/km)
 *  bs       coefficient de rétrodiffusion pour une impulsion de 1 ns (dB)
 *  ior      indice de groupe
 *  courbure facteur multiplicatif de la perte des macro-courbures (1 à la 1re longueur d'onde)
 */
export const FIBRES = {
  SM: {
    nom: 'Monomode G.652.D (9/125 µm)',
    court: 'SM',
    lambdas: {
      1310: { alpha: 0.33, bs: -79.4, ior: 1.4677, courbure: 1 },
      1550: { alpha: 0.19, bs: -81.7, ior: 1.4682, courbure: 4 },
    },
    impulsions: [3, 10, 30, 100, 300, 1000, 3000, 10000, 20000],
    portees: [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000],
    refl0: -45,
  },
  MM: {
    nom: 'Multimode OM3 (50/125 µm)',
    court: 'MM',
    lambdas: {
      850: { alpha: 2.4, bs: -68.0, ior: 1.482, courbure: 1 },
      1300: { alpha: 0.6, bs: -75.6, ior: 1.4772, courbure: 1.5 },
    },
    impulsions: [3, 10, 30, 100, 300, 1000],
    portees: [500, 1000, 2000, 5000, 10000],
    refl0: -40,
  },
};

/** Longueur (m) occupée sur la trace par une impulsion de `ns` nanosecondes. */
export function largeurImpulsion(ns, ior) {
  return (C0 * ns * 1e-9) / (2 * ior);
}

/** Pas d'échantillonnage (m) selon la portée : au plus 25 000 points de mesure. */
export function pasEchantillonnage(portee) {
  for (const p of [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8]) if (portee / p <= 25000) return p;
  return 8;
}

/** Écart type du bruit : diminue avec la largeur d'impulsion et avec la racine du temps de moyennage. */
export function sigmaBruit(impulsionNs, tempsS) {
  return SIGMA_REF * Math.sqrt(10000 / impulsionNs) * Math.sqrt(180 / Math.max(tempsS, 0.05));
}

/** Perte (dB) d'un événement à une longueur d'onde donnée. */
export function perteEvenement(ev, lam) {
  if (ev.type === 'fin') return 0;
  if (ev.type === 'courbure') return ev.perte * lam.courbure;
  return ev.perte ?? 0;
}

/** Longueurs d'onde de l'appareil (OTDR quadruple : port multimode et port monomode). */
export const LONGUEURS_ONDE = [850, 1300, 1310, 1550];

/** Type de fibre mesuré à une longueur d'onde. */
export function fibreDe(lambda) {
  return Object.keys(FIBRES).find((f) => FIBRES[f].lambdas[lambda]);
}

/**
 * Transforme un scénario de la bibliothèque en liaison mesurable depuis l'une de ses extrémités.
 * `sens` : 'direct' (depuis l'origine) ou 'inverse' (depuis l'extrémité).
 * `fibre` : 'SM' ou 'MM' pour une liaison qui existe dans les deux versions (sinon celle du scénario).
 * Retourne les tronçons (z0, z1 en mètres réels) et les événements ponctuels (z).
 */
export function preparerLien(scenario, sens = 'direct', fibre = scenario.fibre) {
  const els = scenario.elements.slice();
  const fin = els[els.length - 1].type === 'fin' ? els.pop() : { type: 'fin', nom: 'Fin de fibre', refl: null };
  if (sens === 'inverse') els.reverse();
  const segments = [];
  const evenements = [];
  let z = 0;
  for (const el of els) {
    if (el.longueur != null) {
      segments.push({ ...el, z0: z, z1: z + el.longueur });
      z += el.longueur;
    } else {
      evenements.push({ ...el, z });
    }
  }
  evenements.push({ ...fin, type: 'fin', z });
  return {
    fibre,
    refl0: scenario.refl0 ?? FIBRES[fibre].refl0,
    segments,
    evenements,
    longueur: z,
  };
}

/** Perte de la fibre seule (dB, un sens) entre 0 et z. */
function perteFibre(lien, lam, z) {
  let a = 0;
  for (const s of lien.segments) {
    if (z <= s.z0) break;
    a += (lam.alpha * (s.alphaF ?? 1) * (Math.min(z, s.z1) - s.z0)) / 1000;
  }
  return a;
}

/**
 * Bilan des événements à une longueur d'onde : perte réelle, perte apparente (vue dans ce sens de
 * mesure, qui tient compte d'un changement de coefficient de rétrodiffusion), pertes cumulées.
 */
export function bilan(lien, lambda) {
  const lam = FIBRES[lien.fibre].lambdas[lambda];
  let aEv = 0;
  return lien.evenements.map((ev) => {
    const p = perteEvenement(ev, lam);
    const avant = lien.segments.find((s) => s.z1 === ev.z);
    const apres = lien.segments.find((s) => s.z0 === ev.z);
    const ecartBs = avant && apres ? ((avant.bs ?? 0) - (apres.bs ?? 0)) / 2 : 0;
    const aAvant = aEv + perteFibre(lien, lam, ev.z);
    aEv += p;
    return { ...ev, perteReelle: p, perteApparente: p + ecartBs, aAvant, aApres: aAvant + p };
  });
}

/**
 * Calcule la trace « propre » (sans bruit), en puissance linéaire, pour des réglages donnés.
 * reg : { lambda, impulsion (ns), portee (m), ior }
 */
export function calculerTrace(lien, reg) {
  const lam = FIBRES[lien.fibre].lambdas[reg.lambda];
  const k = reg.ior / lam.ior; // distance réelle = distance affichée × k
  const dx = pasEchantillonnage(reg.portee);
  const N = Math.round(reg.portee / dx) + 1;
  const W = largeurImpulsion(reg.impulsion, reg.ior);
  const K = Math.max(1, Math.round(W / dx));
  const fRefl = K * Math.min(1, W / dx);
  const pb0 = 10 ** (lam.bs / 10) * reg.impulsion;
  const evs = bilan(lien, reg.lambda);
  const x = new Float64Array(N);

  // 1. Rétrodiffusion (avant lissage par l'impulsion)
  const segs = lien.segments;
  let iSeg = 0;
  let iEv = 0;
  let aEv = 0;
  let aSeg = 0;
  for (let i = 0; i < N; i++) {
    const z = i * dx * k;
    if (z >= lien.longueur) break;
    while (iSeg < segs.length && z >= segs[iSeg].z1) {
      aSeg += (lam.alpha * (segs[iSeg].alphaF ?? 1) * (segs[iSeg].z1 - segs[iSeg].z0)) / 1000;
      iSeg++;
    }
    while (iEv < evs.length && evs[iEv].z <= z) aEv += evs[iEv++].perteReelle;
    const s = segs[iSeg];
    if (!s) break;
    const a = aEv + aSeg + (lam.alpha * (s.alphaF ?? 1) * (z - s.z0)) / 1000;
    x[i] = pb0 * 10 ** ((s.bs ?? 0) / 10) * 10 ** (-a / 5);
  }

  // 2. Réflexions de Fresnel (impulsions) et réflexions fantômes
  const ajouter = (d, p) => {
    const i = Math.round(d / dx);
    if (i >= 0 && i < N) x[i] += fRefl * p;
  };
  const refl = [{ d: 0, R: 10 ** (lien.refl0 / 10), aAvant: 0, aApres: 0 }];
  for (const ev of evs) {
    if (ev.refl != null) refl.push({ d: ev.z / k, R: 10 ** (ev.refl / 10), aAvant: ev.aAvant, aApres: ev.aApres });
  }
  for (const r of refl) ajouter(r.d, r.R * 10 ** (-r.aAvant / 5));
  // Fantôme : la lumière réfléchie en j revient, se réfléchit en i, repart vers j et s'y réfléchit
  // encore. L'appareil la reçoit avec le retard d'un aller-retour supplémentaire entre i et j.
  for (let j = 1; j < refl.length; j++) {
    for (let i = 0; i < j; i++) {
      const rj = refl[j];
      const ri = refl[i];
      const p = rj.R * rj.R * ri.R * 10 ** (-rj.aAvant / 5) * 10 ** (-(rj.aAvant - ri.aApres) / 5);
      ajouter(2 * rj.d - ri.d, p);
    }
  }

  // 3. Lissage par l'impulsion (moyenne glissante causale sur sa largeur), traîne et saturation
  const propre = new Float64Array(N);
  const amorti = Math.exp(-dx / (TRAINE_L + 0.2 * W));
  let somme = 0;
  let traine = 0;
  for (let i = 0; i < N; i++) {
    somme += x[i];
    if (i >= K) somme -= x[i - K];
    const p = Math.max(0, somme / K);
    traine = traine * amorti + p * TRAINE_A * dx;
    propre[i] = Math.min(p + traine, P_SAT);
  }

  return { propre, N, dx, W, K, k, pb0, evs, lien, reg };
}

/* Bruit gaussien (Box-Muller) */
let reserve = null;
function gauss() {
  if (reserve !== null) {
    const r = reserve;
    reserve = null;
    return r;
  }
  let u = 0;
  while (u === 0) u = Math.random();
  const v = Math.random();
  const m = Math.sqrt(-2 * Math.log(u));
  reserve = m * Math.sin(2 * Math.PI * v);
  return m * Math.cos(2 * Math.PI * v);
}

/**
 * Ajoute le bruit correspondant à `tempsS` secondes de moyennage et convertit en dB d'affichage.
 * Écrit dans `sortie` (Float32Array de longueur N).
 */
export function bruiter(trace, tempsS, sortie) {
  const s = sigmaBruit(trace.reg.impulsion, tempsS);
  const plancher = s * 0.02;
  const { propre, N } = trace;
  for (let i = 0; i < N; i++) {
    const v = Math.abs(propre[i] + s * gauss());
    sortie[i] = 5 * Math.log10((v > plancher ? v : plancher) / P_REF);
  }
}

/** Niveau (dB d'affichage) d'une puissance linéaire. */
export const enDb = (p) => 5 * Math.log10(p / P_REF);

/* ------------------------------------------------------------------ exercices */

/** Valeur attendue d'une question (distances en mètres réels, avec l'IOR de la fibre). */
export function valeurAttendue(q, lien, lambda) {
  const lam = FIBRES[lien.fibre].lambdas[lambda];
  const evs = bilan(lien, lambda);
  const ev = (nom) => {
    const e = evs.find((x) => x.nom === nom);
    if (!e) throw new Error(`Événement inconnu : ${nom}`);
    return e;
  };
  switch (q.type) {
    case 'distance':
      return ev(q.a).z;
    case 'longueur':
      return Math.abs(ev(q.b).z - ev(q.a).z);
    case 'fantome':
      return 2 * ev(q.a).z;
    case 'perte':
      return ev(q.a).perteApparente;
    case 'perteReelle':
      return ev(q.a).perteReelle;
    case 'perteTotale': {
      const a = ev(q.a);
      const b = ev(q.b);
      const [p, d] = a.z <= b.z ? [a, b] : [b, a];
      return d.aApres - p.aAvant;
    }
    case 'attenuation': {
      const s = lien.segments.find((x) => x.nom === q.a);
      return lam.alpha * (s.alphaF ?? 1);
    }
    case 'fixe':
      return q.valeur;
    default:
      return NaN;
  }
}

/** Tolérance acceptée pour une réponse. */
export function tolerance(q, attendu, dx = 0.1) {
  const v = Math.abs(attendu);
  switch (q.type) {
    case 'distance':
    case 'fantome':
      return Math.max(1.5, 3 * dx, v * 0.005);
    case 'longueur':
      return Math.max(0.6, 3 * dx, v * 0.005);
    case 'perte':
    case 'perteReelle':
    case 'fixe':
      return Math.max(0.06, v * 0.2);
    case 'perteTotale':
      return Math.max(0.12, v * 0.1);
    case 'attenuation':
      return Math.max(0.03, v * 0.15);
    default:
      return 0;
  }
}
