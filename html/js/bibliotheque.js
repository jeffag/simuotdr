/**
 * Bibliothèque de liaisons à mesurer.
 *
 * Chaque scénario décrit la liaison depuis le port de l'OTDR :
 * `fibres` : types de fibre dans lesquels la liaison existe (850/1300 nm = MM, 1310/1550 nm = SM) ;
 * à défaut, seulement `fibre`.
 *   - éléments à longueur : { type: 'bobine' | 'fibre', nom, longueur (m), bs? (écart de rétrodiffusion, dB) }
 *   - événements ponctuels : 'connecteur' { perte, refl }, 'epissure' { perte }, 'mecanique' { perte, refl },
 *     'courbure' { perte à la 1re longueur d'onde }, 'coupleur' { perte }, 'fin' { refl ou null }
 * refl = réflectance en dB (−14,7 dB : connecteur PC laissé ouvert ; −55 à −65 dB : connecteur APC).
 * Les noms d'événements doivent être uniques (les questions y font référence).
 */

export const BIBLIOTHEQUE = [
  {
    id: 'cours',
    fibres: ['SM', 'MM'], // mesurable aux 4 longueurs d'onde
    titre: 'Liaison du cours (BA + liaison + BF)',
    fibre: 'SM',
    cotes: true,
    description:
      "Le montage du cours : bobine amorce (BA) de 500 m, liaison à certifier de 200 m entre les connecteurs C1 et C2, " +
      'bobine de fin (BF) de 500 m. Le bout de la bobine de fin est un connecteur laissé ouvert : forte réflexion.',
    defauts: { lambda: 1310, impulsion: 10, portee: 2000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 500 },
      { type: 'connecteur', nom: 'C1', perte: 0.32, refl: -52 },
      { type: 'fibre', nom: 'Liaison à certifier', longueur: 200 },
      { type: 'connecteur', nom: 'C2', perte: 0.41, refl: -49 },
      { type: 'bobine', nom: 'Bobine de fin', longueur: 500 },
      { type: 'fin', nom: 'Fin de fibre', refl: -14.7 },
    ],
    questions: [
      { texte: 'Distance du connecteur C1', type: 'distance', a: 'C1', unite: 'm' },
      { texte: 'Longueur de la liaison à certifier (de C1 à C2)', type: 'longueur', a: 'C1', b: 'C2', unite: 'm' },
      { texte: 'Longueur totale de fibre (distance de la fin de fibre)', type: 'distance', a: 'Fin de fibre', unite: 'm' },
      { texte: 'Perte du connecteur C1', type: 'perte', a: 'C1', unite: 'dB' },
      { texte: 'Perte du connecteur C2', type: 'perte', a: 'C2', unite: 'dB' },
      { texte: 'Affaiblissement linéique de la bobine amorce', type: 'attenuation', a: 'Bobine amorce', unite: 'dB/km' },
    ],
  },
  {
    id: 'campus',
    fibres: ['SM', 'MM'], // mesurable aux 4 longueurs d'onde
    titre: 'Liaison inter-bâtiments monomode (2,4 km)',
    fibre: 'SM',
    cotes: true,
    description:
      'Liaison entre deux bâtiments : tiroirs optiques C1 et C2, une épissure par fusion dans une chambre de tirage et ' +
      'une courbure trop serrée dans un fourreau. Mesurez la courbure à 1310 nm puis à 1550 nm : que constatez-vous ?',
    defauts: { lambda: 1310, impulsion: 30, portee: 5000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 1000 },
      { type: 'connecteur', nom: 'C1', perte: 0.28, refl: -55 },
      { type: 'fibre', nom: 'Tronçon 1', longueur: 650 },
      { type: 'epissure', nom: 'Épissure E1', perte: 0.06 },
      { type: 'fibre', nom: 'Tronçon 2', longueur: 920 },
      { type: 'courbure', nom: 'Courbure', perte: 0.22 },
      { type: 'fibre', nom: 'Tronçon 3', longueur: 830 },
      { type: 'connecteur', nom: 'C2', perte: 0.45, refl: -47 },
      { type: 'bobine', nom: 'Bobine de fin', longueur: 1000 },
      { type: 'fin', nom: 'Fin de fibre', refl: -14.7 },
    ],
    questions: [
      { texte: 'Distance du connecteur C1', type: 'distance', a: 'C1', unite: 'm' },
      { texte: "Distance de l'épissure E1", type: 'distance', a: 'Épissure E1', unite: 'm' },
      { texte: 'Distance de la courbure', type: 'distance', a: 'Courbure', unite: 'm' },
      { texte: 'Perte de la courbure (à la longueur d’onde choisie)', type: 'perte', a: 'Courbure', unite: 'dB' },
      { texte: 'Longueur de la liaison (de C1 à C2)', type: 'longueur', a: 'C1', b: 'C2', unite: 'm' },
      { texte: 'Affaiblissement linéique du tronçon 2', type: 'attenuation', a: 'Tronçon 2', unite: 'dB/km' },
      { texte: 'Perte totale de la liaison, connecteurs compris (C1 → C2)', type: 'perteTotale', a: 'C1', b: 'C2', unite: 'dB' },
    ],
  },
  {
    id: 'ftth',
    titre: 'FTTH : mesure depuis la prise abonné (PTO)',
    fibre: 'SM',
    cotes: true,
    bidirectionnel: false,
    refl0: -55,
    description:
      'Raccordement FTTH mesuré depuis la PTO vers le NRO : connecteurs APC (presque pas de réflexion), épissures au ' +
      'PBO et au PM, coupleur 1:8 qui fait chuter la trace d’environ 10 dB. Augmentez l’impulsion si la fin est noyée dans le bruit.',
    defauts: { lambda: 1310, impulsion: 30, portee: 10000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 500 },
      { type: 'connecteur', nom: 'PTO', perte: 0.25, refl: -60 },
      { type: 'fibre', nom: 'Câble de branchement', longueur: 85 },
      { type: 'epissure', nom: 'PBO', perte: 0.05 },
      { type: 'fibre', nom: 'Câble de distribution', longueur: 1150 },
      { type: 'epissure', nom: 'Épissure PM', perte: 0.04 },
      { type: 'coupleur', nom: 'Coupleur 1:8', perte: 10.6 },
      { type: 'fibre', nom: 'Câble de transport', longueur: 2600 },
      { type: 'epissure', nom: 'Boîte de jonction', perte: 0.07 },
      { type: 'fibre', nom: 'Transport (suite)', longueur: 1850 },
      { type: 'connecteur', nom: 'Tiroir NRO', perte: 0.3, refl: -58 },
      { type: 'fibre', nom: 'Jarretière NRO', longueur: 15 },
      { type: 'fin', nom: 'Port OLT', refl: -40 },
    ],
    questions: [
      { texte: 'Distance de la PTO (fin de la bobine amorce)', type: 'distance', a: 'PTO', unite: 'm' },
      { texte: 'Longueur du câble de branchement (PTO → PBO)', type: 'longueur', a: 'PTO', b: 'PBO', unite: 'm' },
      { texte: 'Distance PTO → coupleur', type: 'longueur', a: 'PTO', b: 'Coupleur 1:8', unite: 'm' },
      { texte: 'Perte du coupleur 1:8', type: 'perte', a: 'Coupleur 1:8', unite: 'dB' },
      { texte: 'Distance PTO → tiroir du NRO', type: 'longueur', a: 'PTO', b: 'Tiroir NRO', unite: 'm' },
    ],
  },
  {
    id: 'longue',
    titre: 'Liaison longue distance (41 km)',
    fibre: 'SM',
    cotes: true,
    description:
      'Liaison de transport : touret de câble tous les 4 km, donc une épissure par fusion tous les 4 km. Il faut une ' +
      'impulsion longue pour voir la fin. Une épissure semble « gagner » de la puissance : un tronçon vient d’un autre lot de fibre.',
    defauts: { lambda: 1550, impulsion: 1000, portee: 50000, moyennage: 60 },
    elements: (() => {
      const pertes = [0.04, 0.07, 0.03, 0.11, 0.05, 0.03, 0.08, 0.06, 0.04];
      const longueurs = [4020, 4110, 3980, 4050, 4090, 4010, 4130, 3960, 4070, 3540];
      const els = [
        { type: 'bobine', nom: 'Bobine amorce', longueur: 2000 },
        { type: 'connecteur', nom: 'C1', perte: 0.3, refl: -50 },
      ];
      longueurs.forEach((l, i) => {
        els.push({ type: 'fibre', nom: `Touret ${i + 1}`, longueur: l, bs: i === 5 ? 0.3 : 0 });
        if (i < pertes.length) els.push({ type: 'epissure', nom: `E${i + 1}`, perte: pertes[i] });
      });
      els.push({ type: 'fin', nom: 'Fin de fibre', refl: -14.7 });
      return els;
    })(),
    questions: [
      { texte: 'Longueur de la liaison (de C1 à la fin de fibre)', type: 'longueur', a: 'C1', b: 'Fin de fibre', unite: 'm' },
      { texte: 'Distance de l’épissure E4 (la plus forte)', type: 'distance', a: 'E4', unite: 'm' },
      { texte: 'Perte de l’épissure E4', type: 'perte', a: 'E4', unite: 'dB' },
      { texte: 'Perte apparente de l’épissure E5 (dans ce sens)', type: 'perte', a: 'E5', unite: 'dB' },
      { texte: 'Affaiblissement linéique du touret 3', type: 'attenuation', a: 'Touret 3', unite: 'dB/km' },
    ],
  },
  {
    id: 'coupure',
    fibres: ['SM', 'MM'], // mesurable aux 4 longueurs d'onde
    titre: 'Recherche de coupure (dérangement)',
    fibre: 'SM',
    cotes: false,
    bidirectionnel: false,
    description:
      'Un engin de chantier a sectionné le câble. La fibre s’arrête net à la cassure : la trace tombe dans le bruit. ' +
      'Indiquez à l’équipe d’intervention la distance de la coupure depuis le tiroir C1.',
    defauts: { lambda: 1310, impulsion: 100, portee: 5000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 500 },
      { type: 'connecteur', nom: 'C1', perte: 0.35, refl: -50 },
      { type: 'fibre', nom: 'Câble', longueur: 1240 },
      { type: 'epissure', nom: 'Boîte E1', perte: 0.08 },
      { type: 'fibre', nom: 'Câble (suite)', longueur: 1137 },
      { type: 'fin', nom: 'Coupure', refl: -38 },
    ],
    questions: [
      { texte: 'Distance de la boîte d’épissure E1 depuis C1', type: 'longueur', a: 'C1', b: 'Boîte E1', unite: 'm' },
      { texte: 'Distance de la coupure depuis le tiroir C1', type: 'longueur', a: 'C1', b: 'Coupure', unite: 'm' },
      { texte: 'Perte du connecteur C1', type: 'perte', a: 'C1', unite: 'dB' },
    ],
  },
  {
    id: 'multimode',
    titre: 'Réseau multimode OM3 de bâtiment',
    fibre: 'MM',
    cotes: true,
    description:
      'Rocade multimode avec deux tiroirs de brassage reliés par un cordon de 3 m. Avec une impulsion longue, les deux ' +
      'connecteurs B1 et B2 se confondent (zone morte) : réduisez l’impulsion pour les séparer.',
    defauts: { lambda: 850, impulsion: 30, portee: 2000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 300 },
      { type: 'connecteur', nom: 'C1', perte: 0.3, refl: -40 },
      { type: 'fibre', nom: 'Rocade', longueur: 185 },
      { type: 'connecteur', nom: 'B1', perte: 0.45, refl: -38 },
      { type: 'fibre', nom: 'Cordon de brassage', longueur: 3 },
      { type: 'connecteur', nom: 'B2', perte: 0.4, refl: -38 },
      { type: 'fibre', nom: 'Distribution', longueur: 240 },
      { type: 'connecteur', nom: 'C2', perte: 0.35, refl: -42 },
      { type: 'bobine', nom: 'Bobine de fin', longueur: 300 },
      { type: 'fin', nom: 'Fin de fibre', refl: -14.7 },
    ],
    questions: [
      { texte: 'Distance du connecteur C1', type: 'distance', a: 'C1', unite: 'm' },
      { texte: 'Longueur de la rocade (C1 → B1)', type: 'longueur', a: 'C1', b: 'B1', unite: 'm' },
      { texte: 'Longueur du cordon de brassage (B1 → B2)', type: 'longueur', a: 'B1', b: 'B2', unite: 'm' },
      { texte: 'Perte du connecteur C1', type: 'perte', a: 'C1', unite: 'dB' },
      { texte: 'Affaiblissement linéique de la bobine amorce (à la longueur d’onde choisie)', type: 'attenuation', a: 'Bobine amorce', unite: 'dB/km' },
    ],
  },
  {
    id: 'fantome',
    fibres: ['SM', 'MM'], // mesurable aux 4 longueurs d'onde
    titre: 'Réflexion fantôme (écho)',
    fibre: 'SM',
    cotes: true,
    refl0: -30,
    description:
      'Une épissure mécanique mal faite réfléchit beaucoup de lumière, et le connecteur de l’OTDR est sale. La lumière ' +
      'fait des allers-retours : des pics « fantômes » apparaissent, sans perte, à des distances qui ne correspondent à rien.',
    defauts: { lambda: 1310, impulsion: 10, portee: 5000, moyennage: 30 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 500 },
      { type: 'connecteur', nom: 'C1', perte: 0.3, refl: -50 },
      { type: 'fibre', nom: 'Tronçon 1', longueur: 250 },
      { type: 'mecanique', nom: 'Épissure mécanique M1', perte: 0.5, refl: -20 },
      { type: 'fibre', nom: 'Tronçon 2', longueur: 1050 },
      { type: 'connecteur', nom: 'C2', perte: 0.35, refl: -48 },
      { type: 'bobine', nom: 'Bobine de fin', longueur: 500 },
      { type: 'fin', nom: 'Fin de fibre', refl: -14.7 },
    ],
    questions: [
      { texte: 'Distance de l’épissure mécanique M1', type: 'distance', a: 'Épissure mécanique M1', unite: 'm' },
      { texte: 'Perte de l’épissure mécanique M1', type: 'perte', a: 'Épissure mécanique M1', unite: 'dB' },
      { texte: 'Distance du pic fantôme situé dans le tronçon 2', type: 'fantome', a: 'Épissure mécanique M1', unite: 'm' },
      { texte: 'Perte mesurée au passage de ce pic fantôme', type: 'fixe', valeur: 0, unite: 'dB' },
    ],
  },
  {
    id: 'gain',
    titre: 'Gain apparent : mesure dans les deux sens',
    fibre: 'SM',
    cotes: true,
    description:
      'Un tronçon de fibre d’un autre fabricant rétrodiffuse davantage. Dans un sens, l’épissure E1 semble faire gagner ' +
      'de la puissance ! Mesurez E1 dans les deux sens (bouton « Sens de mesure ») : la vraie perte est la moyenne des deux mesures.',
    defauts: { lambda: 1550, impulsion: 100, portee: 10000, moyennage: 60 },
    elements: [
      { type: 'bobine', nom: 'Bobine amorce', longueur: 1000 },
      { type: 'connecteur', nom: 'C1', perte: 0.3, refl: -52 },
      { type: 'fibre', nom: 'Fibre A', longueur: 2200 },
      { type: 'epissure', nom: 'E1', perte: 0.07 },
      { type: 'fibre', nom: 'Fibre B (autre fabricant)', longueur: 1800, bs: 0.5 },
      { type: 'epissure', nom: 'E2', perte: 0.06 },
      { type: 'fibre', nom: 'Fibre A (suite)', longueur: 1500 },
      { type: 'connecteur', nom: 'C2', perte: 0.35, refl: -50 },
      { type: 'bobine', nom: 'Bobine de fin', longueur: 1000 },
      { type: 'fin', nom: 'Fin de fibre', refl: -14.7 },
    ],
    questions: [
      { texte: 'Perte apparente de E1 dans ce sens de mesure (négative si gain)', type: 'perte', a: 'E1', unite: 'dB' },
      { texte: 'Perte apparente de E2 dans ce sens de mesure', type: 'perte', a: 'E2', unite: 'dB' },
      { texte: 'Vraie perte de E1 (moyenne des deux sens)', type: 'perteReelle', a: 'E1', unite: 'dB' },
    ],
  },
];

/** Génère une liaison inconnue pour un exercice (valeurs tirées au hasard). */
export function liaisonAleatoire() {
  const r = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.round(r(a, b));
  const arrondi = (v, n = 2) => Number(v.toFixed(n));
  const mm = Math.random() < 0.3;
  const ba = mm ? ri(2, 4) * 100 : ri(5, 10) * 100;
  const longueur = mm ? ri(150, 600) : ri(700, 4500);
  const nbEpissures = mm ? 0 : ri(1, 3);
  const courbure = !mm && Math.random() < 0.4;

  // Découpage de la liaison en morceaux, avec un événement entre deux morceaux
  const internes = [];
  for (let i = 1; i <= nbEpissures; i++) internes.push({ type: 'epissure', nom: `E${i}`, perte: arrondi(r(0.02, 0.15)) });
  if (courbure) internes.splice(ri(0, internes.length), 0, { type: 'courbure', nom: 'Défaut D', perte: arrondi(r(0.1, 0.35)) });
  const coupes = internes.map(() => r(0.12, 0.88)).sort((a, b) => a - b);
  const bornes = [0, ...coupes.map((c) => Math.round(c * longueur)), longueur];

  const reflC = () => (mm ? ri(-45, -35) : ri(-55, -42));
  const elements = [
    { type: 'bobine', nom: 'Bobine amorce', longueur: ba },
    { type: 'connecteur', nom: 'C1', perte: arrondi(r(0.15, 0.6)), refl: reflC() },
  ];
  for (let i = 0; i < bornes.length - 1; i++) {
    elements.push({ type: 'fibre', nom: `Liaison (${i + 1})`, longueur: bornes[i + 1] - bornes[i] });
    if (internes[i]) elements.push(internes[i]);
  }
  elements.push({ type: 'connecteur', nom: 'C2', perte: arrondi(r(0.15, 0.6)), refl: reflC() });
  elements.push({ type: 'bobine', nom: 'Bobine de fin', longueur: ba });
  elements.push({ type: 'fin', nom: 'Fin de fibre', refl: -14.7 });

  const total = 2 * ba + longueur;
  const portee = [500, 1000, 2000, 5000, 10000].find((p) => p >= total * 1.15) ?? 10000;
  const questions = [
    { texte: 'Distance du connecteur C1', type: 'distance', a: 'C1', unite: 'm' },
    { texte: 'Longueur de la liaison à certifier (C1 → C2)', type: 'longueur', a: 'C1', b: 'C2', unite: 'm' },
    { texte: 'Perte du connecteur C1', type: 'perte', a: 'C1', unite: 'dB' },
    { texte: 'Perte du connecteur C2', type: 'perte', a: 'C2', unite: 'dB' },
  ];
  for (const ev of internes) {
    questions.push({ texte: `Distance de ${ev.nom} depuis C1`, type: 'longueur', a: 'C1', b: ev.nom, unite: 'm' });
    questions.push({ texte: `Perte de ${ev.nom}`, type: 'perte', a: ev.nom, unite: 'dB' });
  }
  questions.push({ texte: 'Perte totale de la liaison, connecteurs compris (C1 → C2)', type: 'perteTotale', a: 'C1', b: 'C2', unite: 'dB' });

  return {
    id: 'aleatoire',
    titre: 'Exercice : liaison inconnue (tirée au hasard)',
    fibre: mm ? 'MM' : 'SM',
    fibres: ['SM', 'MM'],
    cotes: false,
    description:
      `Liaison ${mm ? 'multimode' : 'monomode'} inconnue, avec bobine amorce et bobine de fin. Choisissez des réglages ` +
      'adaptés, repérez les événements puis mesurez-les. « Nouvelle liaison » en tire une autre.',
    defauts: { lambda: mm ? 850 : 1310, impulsion: mm ? 10 : longueur > 2500 ? 100 : 30, portee, moyennage: 30 },
    elements,
    questions,
  };
}
