// La fenêtre Réglages : la main, les reflets et les animations, la sauvegarde.

import { CARTES } from '../donnees/cartes.js';
import { $, texteBouton } from '../noyau/dom.js';
import { animationsReduites, gardeReglages, reglages, sobre } from '../noyau/reglages.js';
import { groupe } from '../jeu/familles.js';
import { refaitMain } from '../jeu/navigation.js';
import { TRI } from '../jeu/ordre.js';
import { arreteCapteur, capteurPossible, demarreCapteur } from '../gestes/capteur.js';
import { ouvreFenetre } from './fenetres.js';
import { auDoigt, telecharge } from '../partage/partage.js';
import { creeSauvegarde, restaure } from '../partage/sauvegarde.js';

export const appliqueReglages = () => {
  document.body.classList.toggle('leger', reglages.leger);
  document.body.classList.toggle('sobre', sobre());
};

appliqueReglages();
animationsReduites.addEventListener('change', appliqueReglages);

// ----- la main -----
function afficheMasques() {
  const vues = new Map();
  TRI.forEach(i => {
    const g = groupe(i);
    if (!vues.has(g)) vues.set(g, i);
  });
  // les familles inventées après les 7
  const l = [...vues].sort(([a], [b]) => (typeof a === 'string') - (typeof b === 'string'));
  const montrees = () => l.filter(([g]) => !reglages.masquees.includes(g)).length;
  $('rFams').textContent = '';
  for (const [g, i] of l) {
    const b = document.createElement('button');
    const on = !reglages.masquees.includes(g);
    b.type = 'button';
    b.style.setProperty('--c', CARTES[i].couleur);
    b.setAttribute('aria-pressed', on);
    b.append(document.createElement('i'), CARTES[i].famille);
    $('rFams').append(b);
    b.addEventListener('click', () => {
      const cache = !reglages.masquees.includes(g);
      $('rFamNote').hidden = !(cache && montrees() < 2);
      if (cache && montrees() < 2) return;
      reglages.masquees = cache ? [...reglages.masquees, g] : reglages.masquees.filter(q => q !== g);
      gardeReglages();
      b.setAttribute('aria-pressed', !cache);
      $('rTout').hidden = montrees() === l.length;
      refaitMain();
    });
  }
  $('rTout').hidden = montrees() === l.length;
  $('rFamNote').hidden = true;
}

$('rTout').addEventListener('click', () => {
  reglages.masquees = [];
  gardeReglages();
  afficheMasques();
  refaitMain();
});

function affichePlacePerso() {
  $('rPerso')
    .querySelectorAll('button')
    .forEach(b => b.setAttribute('aria-checked', b.dataset.v === reglages.perso));
  $('rPersoNote').textContent =
    reglages.perso === 'fin'
      ? 'Après les 42 cartes du jeu, par famille et par numéro.'
      : 'Dans leur famille, par numéro. Une famille inventée se range après les 7 autres.';
}

$('rPerso').addEventListener('click', e => {
  const v = e.target.dataset.v;
  if (!v || v === reglages.perso) return;
  reglages.perso = v;
  gardeReglages();
  affichePlacePerso();
  refaitMain();
});

// ----- reflets et animations -----
const MESSAGES_CAPTEUR = {
  '': 'Les reflets suivent tes mouvements.',
  refus: "L'accès aux mouvements a été refusé. Ferme complètement l'app, rouvre-la, puis réessaie.",
  absent: 'Aucun capteur de mouvement ne répond ici.',
};

$('rGyro').addEventListener('change', async e => {
  const b = e.target;
  $('rGyroNote').textContent = MESSAGES_CAPTEUR[''];
  if (!b.checked) {
    reglages.gyro = false;
    gardeReglages();
    return arreteCapteur();
  }
  b.disabled = true;
  const r = await demarreCapteur().catch(() => 'refus');
  b.disabled = false;
  reglages.gyro = b.checked = !r;
  gardeReglages();
  $('rGyroNote').textContent = MESSAGES_CAPTEUR[r];
});

$('rLeger').addEventListener('change', e => {
  reglages.leger = e.target.checked;
  gardeReglages();
  appliqueReglages();
});

$('rCalme').addEventListener('change', e => {
  reglages.calme = e.target.checked;
  gardeReglages();
  appliqueReglages();
});

// ----- sauvegarde -----
// fichier prêt trop tard pour l'iPhone, qui n'ouvre le partage que juste après un toucher : envoyé au toucher
// suivant
let sauvegardePrete = null;

const noteSauvegarde = s => {
  $('sauveNote').textContent = s;
  if (s) $('sauveNote').scrollIntoView({ block: 'end', behavior: sobre() ? 'auto' : 'smooth' });
};

$('sauveBtn').addEventListener('click', async () => {
  let f = sauvegardePrete;
  sauvegardePrete = null;
  noteSauvegarde('');
  if (!f) {
    try {
      texteBouton('sauveBtn', 'Un instant…', true);
      f = await creeSauvegarde();
    } catch (e) {
      noteSauvegarde('Impossible ici : les cartes ne peuvent pas être lues (navigation privée ?).');
    }
  }
  texteBouton('sauveBtn', 'Sauvegarder');
  if (!f) return;
  if (auDoigt() && navigator.canShare && navigator.canShare({ files: [f] })) {
    try {
      return await navigator.share({ files: [f] });
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') {
        sauvegardePrete = f;
        return texteBouton('sauveBtn', 'Envoyer le fichier');
      }
    }
  }
  telecharge(f);
  noteSauvegarde(`Fichier téléchargé : ${f.name}`);
});

$('restaureBtn').addEventListener('click', () => $('restaureFichier').click());

$('restaureFichier').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const s = n => (n > 1 ? 's' : '');
  $('restaureBtn').disabled = true;
  texteBouton('restaureBtn', 'Un instant…', true);
  noteSauvegarde('');
  try {
    const r = await restaure(f, (k, n) => texteBouton('restaureBtn', `Carte ${k} / ${n}`, true));
    remplitReglages();
    const plus = [
      r.cartes && `${r.cartes} carte${s(r.cartes)} perso`,
      r.jouees && `${r.jouees} carte${s(r.jouees)} jouée${s(r.jouees)}`,
    ].filter(Boolean);
    noteSauvegarde(
      [
        plus.length && `C'est fait : ${plus.join(' et ')} en plus.`,
        r.illisibles && `${r.illisibles} carte${s(r.illisibles)} du fichier illisible${s(r.illisibles)}.`,
        r.manquent &&
          `${r.manquent} carte${s(r.manquent)} pas restaurée${s(r.manquent)} : la mémoire est pleine, ou les polices n'ont pas pu se charger. Recommence : le reste est gardé.`,
      ]
        .filter(Boolean)
        .join(' ') || 'Tout était déjà là, rien à ajouter.',
    );
  } catch (err) {
    noteSauvegarde(
      err.message === 'version'
        ? "Ce fichier vient d'une version plus récente de l'app. Ferme-la puis rouvre-la pour la mettre à jour."
        : err.message === 'format' || err instanceof SyntaxError
          ? "Ce fichier n'est pas une sauvegarde de l'app."
          : 'Impossible ici : les cartes ne peuvent pas être lues (navigation privée ?).',
    );
  }
  $('restaureBtn').disabled = false;
  texteBouton('restaureBtn', 'Restaurer');
});

function remplitReglages() {
  appliqueReglages();
  afficheMasques();
  affichePlacePerso();
  $('rGyroLigne').hidden = !capteurPossible();
  $('rGyro').checked = reglages.gyro;
  $('rGyroNote').textContent = MESSAGES_CAPTEUR[''];
  $('rLeger').checked = reglages.leger;
  $('rCalme').checked = sobre();
  $('rCalme').disabled = animationsReduites.matches;
  $('rCalmeNote').textContent = animationsReduites.matches
    ? 'Déjà demandé dans les réglages de ton appareil.'
    : 'Plus de balancement, de bordure qui tourne ni de confettis.';
}

function ouvreReglages() {
  sauvegardePrete = null;
  texteBouton('sauveBtn', 'Sauvegarder');
  noteSauvegarde('');
  remplitReglages();
  ouvreFenetre('reglSheet');
}

$('reglBtn').addEventListener('click', ouvreReglages);
