// Partager une carte : en image, en GIF ou par un lien.

import { CARTES } from '../donnees/cartes.js';
import { $, texteBouton } from '../noyau/dom.js';
import { creeMenu } from '../noyau/menus.js';
import { enBlob } from '../noyau/outils.js';
import { arcEnCiel } from '../jeu/collection.js';
import { courante } from '../jeu/navigation.js';
import { imagesDe } from '../rendu/textures.js';
import { completeCalques, LARGEUR_CADRE } from '../perso/atelier.js';
import { base } from '../perso/base.js';
import { familleDe } from '../perso/mes-cartes.js';
import * as CartePerso from '../perso/modele.js';
import { ouvrePhoto } from '../perso/photo.js';
import { encodeGif } from './gif.js';
import * as Lien from './lien/lien.js';
import { creeScene, hauteurImage } from './vitrine.js';

async function creeLien(id) {
  const [c] = await Promise.all([base.lit(id), CartePerso.charge()]);
  const i = completeCalques(c.illus);
  const ph = i.photo ? await ouvrePhoto(i.photo) : null;
  const vu = { ...i, photo: ph };
  const toile = document.createElement('canvas');
  const h = CartePerso.rendre({ ...c, famille: familleDe(c), illus: null }, { image: toile }).hauteur;
  const o = CartePerso.pose(vu, h);
  toile.width = 0;
  const gris =
    ph && CartePerso.cadrage(vu, Lien.LARGEUR_PHOTO, Math.round((h * Lien.LARGEUR_PHOTO) / LARGEUR_CADRE));
  if (ph) ph.width = 0;
  const traits = i.traits.map(t => ({
    ...t,
    e: t.e * o.k,
    p: t.p.map(([x, y]) => [x * o.k + o.x, y * o.k + o.y]),
  }));
  return {
    url: location.origin + location.pathname + Lien.ecrit({ ...c, illus: { ...i, traits, h0: h } }, gris),
    photo: !!ph,
  };
}

// préparé dès l'ouverture de la fenêtre : l'iPhone n'ouvre le menu de partage que si on le lui demande tout
// de suite après le toucher
let partage = { cle: '', url: '' };

// où en est le partage : dans le bouton de la fenêtre i, et sous celui de l'écran principal
const etatPartage = (texte = 'Partager', charge) => {
  texteBouton('partageBtn', texte, charge);
  if (texte !== 'Partager') texteBouton('partDit', texte, charge);
  $('partDit').classList.toggle('on', texte !== 'Partager');
  $('partDit').classList.toggle('offre', !!offre);
};

export function preparePartage(c) {
  const cle = c.id ? c.id + c.maj : 'jeu' + CARTES.indexOf(c);
  if (partage.cle === cle) return;
  const p = (partage = { cle, url: '', c, prets: {}, faits: {} });
  const siPhoto = oui =>
    document.querySelectorAll('.siPhoto').forEach(s => {
      s.hidden = !oui;
    });
  clearTimeout(minuteurEtat);
  offre = null;
  etatPartage();
  siPhoto(false);
  $('partageLong').hidden = true;
  if (!c.id) {
    p.url = `${location.origin}${location.pathname}#${CARTES.indexOf(c) + 1}`;
    return;
  }
  p.attente = creeLien(c.id)
    .then(({ url, photo }) => {
      p.url = url;
      if (p === partage) {
        siPhoto(photo);
        $('partageLong').hidden = url.length < 1000;
      }
    })
    .catch(() => {
      p.cle = ''; // on réessaiera à la prochaine ouverture du menu
    });
}

// la carte penchée, avec ses reflets : une image, ou une boucle animée ; delai en centièmes de seconde
const GIFS = {
  leger: { l: 360, nb: 56, delai: 5 },
  fluide: { l: 480, nb: 94, delai: 3 },
  hd: { l: 720, nb: 94, delai: 3 },
};

const prepareVue = async p => {
  const [d] = await Promise.all([imagesDe(p.c), CartePerso.charge()]);
  return { face: d[0], masque: d[1], or: p.or, perso: !!p.c.id };
};

const enFichier = (p, b, ext) =>
  new File(
    [b],
    `carte-${p.c.id ? '' : CARTES.indexOf(p.c) + 1 + '-'}${
      p.c.nom
        .toLowerCase()
        .replace(/œ/g, 'oe')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'perso'
    }.${ext}`,
    { type: b.type },
  );

// p.prets garde les fichiers finis et p.faits les calculs en cours ; un seul GIF à la fois : en choisir un
// autre arrête le précédent
function prepareImage(p) {
  const prets = p.prets;
  return (p.faits.image ||= (async () => {
    const v = creeScene(await prepareVue(p), 1440, 1.5);
    try {
      prets.image = enFichier(p, await enBlob(v.pose(0.6, -0.55, 2, -1, 16), 'image/jpeg', 0.92), 'jpg');
    } finally {
      v.ferme();
    }
  })().catch(() => {
    p.faits.image = null; // on réessaiera
  }));
}

function prepareGif(p, q) {
  const prets = p.prets;
  const { l, nb, delai } = GIFS[q];
  const h = hauteurImage(l);
  if (prets[q] || p.gif === q) return p.faits[q];
  p.gif = q;
  p.avance = 0;
  const tour = (p.tour = {});
  return (p.faits[q] = (async () => {
    const d = await prepareVue(p);
    if (p.tour !== tour) return;
    const v = creeScene(d, l);
    try {
      // un tour complet de l'inclinaison et du scintillement : la boucle se referme sans saut
      const image = i => {
        const a = (i / nb) * 2 * Math.PI;
        v.pose(Math.sin(a) * 0.6, Math.cos(a) * 0.35, a / 0.7, -1, 16);
        return v.x.getImageData(0, 0, l, h);
      };
      const g = await encodeGif({
        l,
        h,
        nb,
        delai,
        image,
        avance: n => {
          p.avance = n;
          p.suit?.(n);
        },
        encore: () => p.tour === tour && partage === p,
      });
      if (g) prets[q] = enFichier(p, g, 'gif');
    } finally {
      v.ferme();
    }
  })()
    .catch(() => {})
    .then(() => {
      if (p.tour === tour) p.gif = '';
    }));
}

let minuteurEtat = 0;

const signale = s => {
  etatPartage(s);
  clearTimeout(minuteurEtat);
  minuteurEtat = setTimeout(() => etatPartage(), 2200);
};

async function copieLien(u) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(u);
    ok = true;
  } catch (e) {}
  signale(ok ? 'Lien copié' : 'Impossible ici');
}

export const auDoigt = () => navigator.share && matchMedia('(pointer: coarse)').matches;

$('menuLien').addEventListener('click', async () => {
  const p = partage;
  p.suit = null;
  if (!p.url) {
    etatPartage('Un instant…', true);
    await p.attente;
    etatPartage();
  }
  if (!p.url) return signale('Échec, réessaie');
  if (!auDoigt()) return copieLien(p.url);
  try {
    await navigator.share({ url: p.url });
  } catch (e) {
    if (e.name !== 'AbortError') copieLien(p.url);
  }
});

// fichier prêt trop tard pour l'iPhone, qui n'ouvre le partage que juste après un toucher : le bouton
// l'envoie au toucher suivant
let offre = null;

async function envoieFichier(f, quoi) {
  if (auDoigt() && navigator.canShare && navigator.canShare({ files: [f] })) {
    try {
      return await navigator.share({ files: [f] });
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') {
        clearTimeout(minuteurEtat);
        offre = [f, quoi];
        return etatPartage('Envoyer ' + quoi);
      }
    }
  }
  telecharge(f);
  signale('Téléchargé');
}

export function telecharge(f) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

$('menuImage').addEventListener('click', async () => {
  const p = partage;
  p.suit = null;
  if (!p.prets.image) {
    clearTimeout(minuteurEtat);
    etatPartage('Un instant…', true);
    await prepareImage(p);
    if (p !== partage) return;
    etatPartage();
  }
  if (p.prets.image) envoieFichier(p.prets.image, "l'image");
  else signale('Échec, réessaie');
});

$('gifMenu')
  .querySelectorAll('button')
  .forEach(b =>
    b.addEventListener('click', async () => {
      const p = partage;
      const q = b.dataset.q;
      if (!p.prets[q]) {
        const fin = prepareGif(p, q);
        const dis = (p.suit = n => etatPartage(n ? `GIF ${Math.round(n * 100)} %` : 'Un instant…', true));
        clearTimeout(minuteurEtat);
        dis(p.avance);
        await fin;
        if (p !== partage || p.suit !== dis) return;
        p.suit = null;
        etatPartage();
      }
      if (p.prets[q]) envoieFichier(p.prets[q], 'le GIF');
      else signale('Échec, réessaie');
    }),
  );

let boutonTouche = $('partageBtn'); // le bouton touché : celui de l'écran principal ou celui de la fenêtre i
// ouvert par le premier menu, jamais par le bouton
const ouvreQualites = creeMenu([$('partageBtn')], $('gifMenu'), () => false);

$('menuGif').addEventListener('click', () => {
  const p = partage;
  setTimeout(ouvreQualites, 0, true, boutonTouche);
  setTimeout(() => {
    if (!p.gif) prepareGif(p, 'fluide');
  }, 260);
});

const envoieOffre = () => {
  const o = offre;
  offre = null;
  etatPartage();
  envoieFichier(...o);
};

$('partDit').addEventListener('click', () => {
  if (offre) envoieOffre();
});

creeMenu([$('partageBtn'), $('partBtn')], $('partageMenu'), b => {
  boutonTouche = b;
  preparePartage(CARTES[courante]);
  if (offre) {
    envoieOffre();
    return false;
  }
  $('menuNote').hidden = b !== $('partBtn') || !CARTES[courante].id; // la fenêtre i le dit déjà
  const p = partage;
  const or = arcEnCiel(courante) ? 0 : 1;
  const doigt = auDoigt();
  [
    ['menuImage', "l'image"],
    ['menuGif', 'le GIF'],
    ['menuLien', 'le lien'],
  ].forEach(([id, n]) => {
    $(id).lastElementChild.textContent =
      (doigt ? 'Envoyer ' : n === 'le lien' ? 'Copier ' : 'Télécharger ') + n;
  });
  // la carte vient d'être jouée : ses reflets ont changé
  if (p.or !== or) Object.assign(p, { or, prets: {}, faits: {}, gif: '', tour: null });
  // prête avant le choix : l'iPhone n'ouvre le partage que juste après un toucher
  setTimeout(() => prepareImage(p), 260);
});
