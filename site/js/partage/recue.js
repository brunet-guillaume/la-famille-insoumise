// Carte reçue par un lien : montrée avant d'être gardée.

import { CARTES } from '../donnees/cartes.js';
import { $, respire, texteBouton } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { enBlob } from '../noyau/outils.js';
import { montre } from '../jeu/navigation.js';
import { carteDuLien } from '../jeu/ouverture.js';
import { fenetreOuverte, fermeFenetre, ouvreFenetre } from '../fenetres/fenetres.js';
import { atelier, COULEURS_LIBRES } from '../perso/atelier.js';
import { chargeMesCartes, enregistre, familleDe, montreNouvelle, ouVa } from '../perso/mes-cartes.js';
import * as CartePerso from '../perso/modele.js';
import * as Lien from './lien/lien.js';

let recue = null;

async function prepareRecue(s, c = Lien.lit(s)) {
  await CartePerso.charge();
  const g = c.illus;
  const illus = {
    mode: g.gris ? 'photo' : 'dessin',
    traits: g.traits,
    h0: g.h0,
    photo: null,
    x: 0.5,
    y: 0.5,
    zoom: 1,
    style: g.style,
  };
  if (g.gris) {
    const p = document.createElement('canvas');
    p.width = g.l;
    p.height = g.h;
    const x = p.getContext('2d');
    const im = x.createImageData(g.l, g.h);
    g.gris.forEach((v, k) => {
      im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v;
      im.data[k * 4 + 3] = 255;
    });
    x.putImageData(im, 0, 0);
    illus.photo = p;
  }
  if (c.famille === 'perso') c.famNom ||= 'Ma famille';
  // copie : le moteur y garde ses calculs, à ne pas enregistrer
  return {
    s,
    deja: CARTES.some(q => q.id === c.id),
    c: { ...c, famCouleur: c.famCouleur || COULEURS_LIBRES[0], illus },
    dessin: { ...c, famille: familleDe(c), illus: { ...illus } },
  };
}

async function gardeRecue({ c, dessin }) {
  const photo = c.illus.photo ? await enBlob(c.illus.photo, 'image/jpeg', 0.92) : null;
  await enregistre({ ...c, illus: { ...c.illus, photo } }, dessin);
  await chargeMesCartes();
}

export async function recoit(texte, colle) {
  await atelier.enregistrement; // une carte est en train d'être enregistrée
  const du = carteDuLien(texte);
  if (du >= 0) {
    fermeFenetre();
    await montre(du);
    return true;
  }
  const s = Lien.trouve(texte || '');
  if (!s) return false;
  // envoyée depuis Safari (~ à la fin) : elle y a déjà été vue et acceptée, on la range tout de suite
  if (colle && texte.includes(s + '~')) {
    try {
      const q = await prepareRecue(s);
      if (!q.deja) await gardeRecue(q);
      fermeFenetre();
      montreNouvelle(q.c.id, q.deja ? '' : 'Carte ajoutée !');
      return true;
    } catch (e) {} // la fenêtre ci-dessous dira ce qui ne va pas
  }
  fermeFenetre();
  recue = null;
  ouvreFenetre('recuSheet');
  for (const q of ['recuVue', 'recuBtn', 'recuApp', 'recuNote', 'recuEtapes', 'recuMaj']) $(q).hidden = true;
  $('recuTxt').hidden = false;
  $('recuTitle').textContent = 'Une carte pour toi';
  $('recuTxt').textContent = 'Un instant…';
  let c;
  try {
    c = Lien.lit(s);
  } catch (e) {
    $('recuTitle').textContent = 'Lien illisible';
    $('recuTxt').textContent =
      e.message === 'version'
        ? "Cette carte vient d'une version plus récente de l'app. Ferme-la puis rouvre-la pour la mettre à jour."
        : "Ce lien est incomplet. Demande qu'on te le renvoie, et copie-le en entier.";
    return true;
  }
  try {
    recue = await prepareRecue(s, c);
  } catch (e) {
    $('recuTxt').textContent =
      "Les polices de la carte n'ont pas pu se charger. Vérifie ta connexion, puis rouvre le lien.";
    return true;
  }
  const deja = recue.deja;
  CartePerso.rendre(recue.dessin, { image: $('recuVue') });
  $('recuVue').hidden = false;
  $('recuVue').setAttribute('aria-label', `Carte ${c.nom}, ${c.idee}`);
  $('recuSheet').style.setProperty(
    '--fc',
    (c.famille === 'perso' ? CartePerso.nuances(c.famCouleur) : CartePerso.COULEURS[c.famille]).moyen,
  );
  $('recuTxt').textContent = deja
    ? `Tu as déjà cette carte, elle est ${ouVa(c.famille)}.`
    : `Quelqu'un te l'a envoyée. Garde-la et elle ira ${ouVa(c.famille)}.`;
  texteBouton('recuBtn', deja ? 'Voir la carte' : 'Ajouter à mes cartes');
  $('recuBtn').hidden = false;
  // sur iPhone, un lien s'ouvre toujours dans Safari, jamais dans l'app installée, et rien n'est commun aux
  // deux (cache compris, vérifié sur iOS 27)
  $('recuApp').hidden = $('recuNote').hidden = !(navigator.standalone === false && navigator.maxTouchPoints);
  $('recuChoix').classList.toggle('app', memoire.lit('lfi-app', '') === 'oui');
  return true;
}

$('recuBtn').addEventListener('click', async () => {
  if (!recue) return;
  const q = recue;
  const id = q.c.id;
  if (q.deja) {
    fermeFenetre();
    return montreNouvelle(id);
  }
  $('recuBtn').disabled = true;
  texteBouton('recuBtn', 'Un instant…', true);
  await respire();
  try {
    await gardeRecue(q);
    fermeFenetre();
    montreNouvelle(id, 'Carte ajoutée !');
  } catch (err) {
    $('recuTxt').textContent =
      "La carte n'a pas pu être enregistrée : la mémoire du navigateur est pleine ou bloquée (navigation privée).";
  }
  $('recuBtn').disabled = false;
  texteBouton('recuBtn', 'Ajouter à mes cartes');
});

$('recuApp').addEventListener('click', async () => {
  if (!recue) return;
  try {
    await navigator.clipboard.writeText(location.origin + location.pathname + '#c' + recue.s + '~');
  } catch (e) {
    $('recuTxt').textContent =
      "Copie impossible ici. Copie le lien depuis ton message, puis colle-le dans l'app.";
    return;
  }
  memoire.ecrit('lfi-app', 'oui');
  $('recuTitle').textContent = 'Plus que deux gestes';
  for (const q of ['recuTxt', 'recuBtn', 'recuApp', 'recuNote']) $(q).hidden = true;
  $('recuEtapes').hidden = $('recuMaj').hidden = false;
});

export const oublieLien = () => {
  recue = null;
  if (Lien.trouve(location.hash)) history.replaceState(null, '', location.pathname + location.search);
};

export async function colle() {
  let s = null;
  try {
    s = await navigator.clipboard.readText();
  } catch (e) {}
  if (await recoit(s, true)) return;
  if (!fenetreOuverte || fenetreOuverte.id !== 'colSheet') {
    fermeFenetre();
    ouvreFenetre('colSheet');
  }
  $('colleTxt').textContent = s
    ? "Ce que tu as copié n'est pas un lien de carte. Colle-le ici :"
    : 'Colle ici le lien que tu as reçu :';
  $('colleChamp').value = '';
  $('colle').hidden = false;
  $('colleChamp').focus();
}

$('collerBtn').addEventListener('click', colle);

$('colleChamp').addEventListener('input', async e => {
  if (await recoit(e.target.value, true)) $('colle').hidden = true;
});

window.addEventListener('hashchange', () => recoit(location.hash));
