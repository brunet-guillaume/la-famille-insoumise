// Pencher la carte en penchant le téléphone (réglage).
// Seules les variations comptent, et la carte revient doucement au centre quand on garde la pose : rien à
// recalibrer.

import { borne } from '../noyau/outils.js';
import { gardeReglages, reglages } from '../noyau/reglages.js';
import { EFFETS } from '../rendu/effets.js';
import { geste, visee } from './inclinaison.js';

const Orientation = window.DeviceOrientationEvent;
export const capteurPossible = () => !!Orientation && matchMedia('(pointer: coarse)').matches;

const penche = { x: 0, y: 0 };
let dernier = null; // angles précédents : { beta, gamma, t }

// après une rotation de l'écran, les angles repartent de la nouvelle position
export const oublieAngles = () => {
  dernier = null;
};

function surOrientation({ beta, gamma }) {
  if (beta == null) return;
  const t = performance.now();
  if (dernier) {
    const dt = (t - dernier.t) / 1000;
    const db = beta - dernier.beta;
    const dg = gamma - dernier.gamma;
    // au-delà de 40 degrés, ce sont les angles qui ont basculé, pas le téléphone
    if (dt < 1 && Math.abs(db) < 40 && Math.abs(dg) < 40) {
      // téléphone à la verticale : gauche-droite devient imprécis
      const droit = Math.min(1, Math.abs(Math.cos((beta * Math.PI) / 180)) * 3);
      const retour = Math.exp(-dt / 6);
      penche.x = borne(penche.x * retour + (dg / EFFETS.capteur) * droit);
      penche.y = borne(penche.y * retour + db / EFFETS.capteur);
    }
  }
  dernier = { beta, gamma, t };
  geste.capteur = true;
  if (!geste.enCours) Object.assign(visee, penche);
}

// renvoie '' si le capteur répond, sinon 'refus' ou 'absent' ; erreur si l'iPhone attend un toucher pour
// demander l'autorisation
export async function demarreCapteur() {
  if (!Orientation) return 'absent';
  if (Orientation.requestPermission && (await Orientation.requestPermission()) !== 'granted') return 'refus';
  window.addEventListener('deviceorientation', surOrientation);
  for (let k = 0; k < 15 && !geste.capteur; k++) await new Promise(ok => setTimeout(ok, 100));
  if (geste.capteur) return '';
  arreteCapteur();
  return 'absent';
}

export function arreteCapteur() {
  window.removeEventListener('deviceorientation', surOrientation);
  geste.capteur = false;
  oublieAngles();
  Object.assign(penche, { x: 0, y: 0 });
  if (!geste.enCours) Object.assign(visee, { x: 0, y: 0 });
}

// à l'ouverture de l'app, si le réglage est activé : tout de suite si possible, sinon au premier toucher
export function reprendCapteur() {
  if (!reglages.gyro) return;
  const TOUCHERS = ['touchend', 'click'];
  const essaie = async () => {
    const reponse = await demarreCapteur().catch(() => null); // null : l'iPhone attend un toucher
    if (reponse === null) return;
    TOUCHERS.forEach(nom => window.removeEventListener(nom, essaie, true));
    if (reponse !== 'refus') return;
    reglages.gyro = false;
    gardeReglages();
  };
  TOUCHERS.forEach(nom => window.addEventListener(nom, essaie, true));
  essaie();
}
