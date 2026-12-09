/**
 * Schéma de la liaison mesurée (comme dans le cours : OTDR, bobine amorce, connecteurs, bobine de fin).
 * Les longueurs ne sont pas à l'échelle ; les cotes ne sont affichées que si `cotes` est vrai.
 */
import { nombre } from './format.js';

// Couleurs du schéma selon le thème de la page
const COULEURS = {
  clair: { texte: '#1d2a3a', doux: '#5a6b80', evenement: '#8a4b00', repere: '#9aa8b8', inconnu: '#a0281e', fibre: '#2b6fd8' },
  sombre: { texte: '#e2e8f0', doux: '#93a1b3', evenement: '#fbbf24', repere: '#4b5a70', inconnu: '#f87171', fibre: '#60a5fa' },
};
let C = COULEURS.clair;

export function dessinerSchema(canvas, lien, cotes) {
  C = COULEURS[document.documentElement.dataset.theme === 'sombre' ? 'sombre' : 'clair'];
  const ratio = window.devicePixelRatio || 1;
  const L = canvas.clientWidth || 360;
  const H = 128;
  canvas.width = Math.round(L * ratio);
  canvas.height = Math.round(H * ratio);
  canvas.style.height = `${H}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, L, H);

  // Ordre des éléments le long de la fibre
  const items = [];
  let ie = 0;
  const evs = lien.evenements;
  for (const seg of lien.segments) {
    while (ie < evs.length && evs[ie].type !== 'fin' && evs[ie].z <= seg.z0 + 1e-9) items.push(evs[ie++]);
    items.push(seg);
  }
  while (ie < evs.length) items.push(evs[ie++]);

  const poids = (it) => (it.longueur != null ? 3 : it.type === 'fin' ? 2 : 1);
  const total = items.reduce((a, it) => a + poids(it), 0);
  const xDebut = 52;
  const xFin = L - 8;
  const echelle = (xFin - xDebut) / total;
  const yL = 58;
  const police = (t, g = false) => `${g ? 'bold ' : ''}${t}px system-ui, 'Segoe UI', Arial, sans-serif`;

  // Boîtier OTDR
  ctx.fillStyle = '#e9e2d6';
  ctx.strokeStyle = '#7a2c2c';
  ctx.lineWidth = 1.5;
  ctx.fillRect(2, yL - 13, 46, 26);
  ctx.strokeRect(2, yL - 13, 46, 26);
  ctx.fillStyle = '#7a2c2c';
  ctx.font = police(11, true);
  ctx.textAlign = 'center';
  ctx.fillText('OTDR', 25, yL + 4);

  // Fibre
  ctx.strokeStyle = C.fibre;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(48, yL);
  ctx.lineTo(xFin - echelle, yL);
  ctx.stroke();

  const coupe = (t, largeur) => {
    if (ctx.measureText(t).width <= largeur) return t;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > largeur) t = t.slice(0, -1);
    return `${t}…`;
  };

  let x = xDebut;
  for (const it of items) {
    const w = poids(it) * echelle;
    const cx = x + w / 2;
    ctx.textAlign = 'center';
    if (it.longueur != null) {
      if (it.type === 'bobine') {
        ctx.strokeStyle = C.fibre;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, yL - 13, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = C.texte;
      ctx.font = police(10);
      ctx.fillText(coupe(it.nom, w - 2), cx, yL + 20);
      if (cotes) {
        ctx.fillStyle = C.doux;
        ctx.fillText(coupe(`${nombre(it.longueur, 0)} m`, w - 2), cx, yL + 32);
      }
    } else {
      dessinerEvenement(ctx, it, cx, yL);
      ctx.fillStyle = it.type === 'fin' ? C.texte : C.evenement;
      ctx.font = police(10, true);
      const nom = it.nom.replace('Épissure mécanique ', '').replace('Épissure ', '');
      ctx.fillText(coupe(nom, Math.max(w, 40) - 2), cx, yL - 30);
      if (cotes) {
        ctx.fillStyle = C.doux;
        ctx.font = police(10);
        ctx.fillText(`${nombre(it.z, 0)} m`, cx, yL + 50);
        ctx.strokeStyle = C.repere;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, yL + 9);
        ctx.lineTo(cx, yL + 40);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (it.type === 'fin' || it.type === 'coupleur' || it.type === 'courbure' || it.type === 'epissure') {
        ctx.fillStyle = C.inconnu;
        ctx.font = police(11, true);
        ctx.fillText('?', cx, yL + 50);
      }
    }
    x += w;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = C.doux;
  ctx.font = police(10);
  ctx.fillText(cotes ? 'Schéma non à l’échelle' : 'Schéma non à l’échelle — distances à mesurer', 2, H - 4);
}

function dessinerEvenement(ctx, ev, cx, y) {
  ctx.lineWidth = 1.5;
  switch (ev.type) {
    case 'connecteur':
      ctx.fillStyle = '#ffc94d';
      ctx.strokeStyle = '#8a5a00';
      ctx.fillRect(cx - 8, y - 9, 16, 18);
      ctx.strokeRect(cx - 8, y - 9, 16, 18);
      break;
    case 'epissure':
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = C.texte;
      ctx.beginPath();
      ctx.arc(cx, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'mecanique':
      ctx.fillStyle = '#c7ccd4';
      ctx.strokeStyle = C.texte;
      ctx.fillRect(cx - 9, y - 6, 18, 12);
      ctx.strokeRect(cx - 9, y - 6, 18, 12);
      break;
    case 'courbure':
      ctx.strokeStyle = '#d23a2a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, y + 8, 7, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'coupleur':
      ctx.fillStyle = '#7fd38a';
      ctx.strokeStyle = '#1f6b3a';
      ctx.beginPath();
      ctx.moveTo(cx - 9, y);
      ctx.lineTo(cx + 9, y - 11);
      ctx.lineTo(cx + 9, y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'fin':
      if (ev.nom === 'Coupure') {
        ctx.strokeStyle = '#d23a2a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 6, y - 10);
        ctx.lineTo(cx + 2, y - 2);
        ctx.lineTo(cx - 3, y + 2);
        ctx.lineTo(cx + 6, y + 10);
        ctx.stroke();
      } else {
        ctx.fillStyle = C.texte;
        ctx.fillRect(cx - 2, y - 7, 4, 14);
      }
      break;
    default:
      break;
  }
}
