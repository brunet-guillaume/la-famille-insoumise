// Mes cartes : les dessiner en pleine qualité, les ranger dans la main et dans la collection.

import { CARTES } from '../donnees/cartes.js';
import { $, mainEl } from '../noyau/dom.js';
import { enBlob } from '../noyau/outils.js';
import { reglages } from '../noyau/reglages.js';
import { alerte, bandeau } from '../jeu/bandeau.js';
import { cartesJouees, gardeCollection } from '../jeu/collection.js';
import { miniatures, rangeMain } from '../jeu/eventail.js';
import { couleurFamille, groupe, NB_JEU } from '../jeu/familles.js';
import { arrivee, attendPose, courante, metAuCentre, montre } from '../jeu/navigation.js';
import { MAIN, ordonne, RANG, TRI } from '../jeu/ordre.js';
import { lanceEclat } from '../rendu/boucle.js';
import { oublieTextures } from '../rendu/textures.js';
import { fermeFenetre } from '../fenetres/fenetres.js';
import { completeCalques } from './atelier.js';
import { base } from './base.js';
import { ouvreFormulaire } from './formulaire.js';
import * as CartePerso from './modele.js';
import { clefFamille, majusculePhrase, majusculesNom } from './noms.js';
import { ouvrePhoto } from './photo.js';

// c : la carte à ranger ; dessin : de quoi la dessiner en pleine qualité. Renvoie la carte avec ses images,
// prête à écrire
export async function dessineImages(c, dessin) {
  const r = CartePerso.rendre(dessin);
  const m = document.createElement('canvas');
  m.width = 240;
  m.height = 338;
  const x = m.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(r.image, 0, 0, 240, 338);
  const [image, masque, mini] = await Promise.all([
    enBlob(r.image, 'image/jpeg', 0.9),
    enBlob(r.masque, 'image/png'),
    enBlob(m, 'image/jpeg', 0.85),
  ]);
  r.image.width = r.masque.width = m.width = 0;
  return { ...c, cree: c.cree || Date.now(), maj: Date.now(), image, masque, mini };
}

export const enregistre = async (c, dessin) => base.ecrit(await dessineImages(c, dessin));

// une carte déjà enregistrée, redessinée d'après ses données
export async function redessine(c) {
  const i = completeCalques(c.illus);
  const photo = i.photo ? await ouvrePhoto(i.photo) : null;
  try {
    return await dessineImages(c, { ...c, famille: familleDe(c), illus: { ...i, photo } });
  } finally {
    if (photo) photo.width = 0;
  }
}

// f : 0 à 6, sinon une famille inventée
export const ouVa = f =>
  reglages.perso === 'famille' && typeof f === 'number'
    ? 'dans ta main, avec le reste de sa famille'
    : 'au bout de ta main';

// elle sort de la main vers le centre, puis le reflet et l'annonce
export async function montreNouvelle(id, titre) {
  const i = CARTES.findIndex(c => c.id === id);
  if (i < 0) return;
  let texte = `Elle est ${ouVa(groupe(i))}.`;
  if (await montre(i)) texte += ' Sa famille est de nouveau affichée.';
  if (!titre) return;
  setTimeout(() => {
    if (courante === i && !arrivee) lanceEclat(false);
  }, 800);
  setTimeout(bandeau, 2700, titre, texte, 2600, false);
}

// ----- mes cartes : dans la main, et dans la collection -----
export async function chargeMesCartes() {
  let l;
  try {
    l = await base.liste();
  } catch (e) {
    return console.error(e); // illisibles pour l'instant : celles déjà dans la main y restent
  }
  await attendPose();
  const avant = CARTES[courante];
  const rang = RANG[courante] ?? 0;
  const anciennes = CARTES.slice(NB_JEU);
  CARTES.length = miniatures.length = NB_JEU;
  for (const c of l) {
    // pas modifiée : on garde son image déjà prête
    let k = anciennes.find(a => a.id === c.id && a.maj === c.maj);
    if (!k) {
      const el = document.createElement('i');
      const url = URL.createObjectURL(c.mini);
      el.style.backgroundImage = `url(${url})`;
      el.classList.toggle('played', cartesJouees.has(c.id));
      k = {
        id: c.id,
        maj: c.maj,
        el,
        url,
        nom: majusculesNom(c.nom),
        num: c.num,
        idee: c.idee,
        args: c.args,
        ...(c.famille === 'perso'
          ? {
              famille: majusculePhrase(c.famNom),
              groupe: clefFamille(c.famNom),
              couleur: CartePerso.nuances(c.famCouleur).moyen,
            }
          : {
              famille: CARTES[c.famille * 6].famille,
              groupe: c.famille,
              couleur: couleurFamille(c.famille),
            }),
        teinte: c.famCouleur,
      };
    }

    CARTES.push(k);
    miniatures.push(k.el);
    if (k.el.parentNode !== mainEl) mainEl.append(k.el);
  }

  ordonne();
  rangeMain();
  // la carte affichée a pu changer de place, être modifiée ou supprimée
  let i = CARTES.indexOf(avant);
  if (i < 0) i = CARTES.findIndex(c => c.id && c.id === avant.id);
  if (RANG[i] == null) i = MAIN[Math.min(rang, MAIN.length - 1)];
  await metAuCentre(i, avant);
  for (const a of anciennes) {
    if (!CARTES.includes(a)) {
      a.el.remove();
      URL.revokeObjectURL(a.url);
      oublieTextures(a);
    }
  }
  listeMesCartes();
}

function listeMesCartes() {
  const ul = $('perso');
  ul.textContent = '';
  // par famille, comme dans la main
  for (const c of TRI.filter(i => i >= NB_JEU).map(i => CARTES[i])) {
    const li = document.createElement('li');
    const im = document.createElement('img');
    const t = document.createElement('button');
    const s = document.createElement('span');
    const x = document.createElement('button');
    im.src = c.url;
    im.alt = '';
    t.className = 't';
    t.textContent = c.nom;
    s.textContent = `${c.famille} ·\u00a0modifier`;
    t.append(s);
    t.addEventListener('click', () => {
      fermeFenetre();
      ouvreFormulaire(c.id);
    });
    x.className = 'suppr';
    x.textContent = 'Supprimer';
    x.addEventListener('click', async () => {
      if (!x.classList.contains('sure')) {
        x.classList.add('sure');
        x.textContent = 'Sûr ?';
        setTimeout(() => {
          x.classList.remove('sure');
          x.textContent = 'Supprimer';
        }, 3000);
        return;
      }
      try {
        await base.efface(c.id);
      } catch (e) {
        return alerte('Carte pas supprimée', "Ferme l'app, rouvre-la, puis réessaie.");
      }
      cartesJouees.delete(c.id);
      gardeCollection();
      chargeMesCartes();
    });
    li.append(im, t, x);
    ul.append(li);
  }
}

export const familleDe = c => (c.famille === 'perso' ? { nom: c.famNom, couleur: c.famCouleur } : c.famille);
