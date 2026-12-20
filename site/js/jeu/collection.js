// Ma collection : cartes jouées et familles complètes. Une famille complète passe en version holographique.

import { CARTES } from '../donnees/cartes.js';
import { $, annonce } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { bandeau } from './bandeau.js';
import { miniatures } from './eventail.js';
import { cleCarte, couleurFamille, FAMILLES, groupe, NB_JEU, PAR_FAMILLE } from './familles.js';
import { courante } from './navigation.js';
import { lanceEclat } from '../rendu/boucle.js';
import { ouvreFenetre } from '../fenetres/fenetres.js';

export let cartesJouees = new Set(memoire.lit('lfi-played', [])); // voir cleCarte()
const boutonsJoue = [$('playQuick'), $('playBtn')]; // sous la carte, et dans la fenêtre i

// ---------- familles complètes ----------

const jouee = i => cartesJouees.has(cleCarte(i));

const nbJouees = f => {
  const cartes = Array.from({ length: PAR_FAMILLE }, (_, k) => f * PAR_FAMILLE + k);
  return cartes.filter(i => cartesJouees.has(i)).length;
};

const familleComplete = f => nbJouees(f) === PAR_FAMILLE;
const famillesCompletes = () => FAMILLES.map((_, f) => f).filter(familleComplete);
const inventeeComplete = g => CARTES.every(c => c.groupe !== g || cartesJouees.has(c.id));

// Une carte perso rangée dans une des 7 familles doit aussi être jouée, mais n'empêche pas les 6 autres de
// briller.
export function arcEnCiel(i) {
  const g = groupe(i);
  if (typeof g === 'string') return inventeeComplete(g);
  return familleComplete(g) && (i < NB_JEU || jouee(i));
}

// à fêter : les 7 familles, et celles qu'on a inventées à partir de deux cartes
function toutesCompletes() {
  const inventees = CARTES.slice(NB_JEU)
    .map(c => c.groupe)
    .filter(g => typeof g === 'string');
  const aPartirDeDeux = inventees.filter((g, k) => inventees.indexOf(g) !== k);
  return new Set([...famillesCompletes(), ...aPartirDeDeux.filter(inventeeComplete)]);
}

// ---------- affichage ----------

let dejaAffichee = false; // pas d'animation au premier affichage

function animeMiniature(el, ajoutee, retard) {
  el.style.setProperty('--r', retard + 's');
  el.classList.remove('vient', 'part');
  el.offsetWidth; // relance l'animation
  el.classList.add(ajoutee ? 'vient' : 'part');
  clearTimeout(el.finAnimation);
  const fin = () => el.classList.remove('vient', 'part');
  el.finAnimation = setTimeout(fin, (ajoutee ? 950 : 420) + retard * 1000);
}

// la largeur du texte visible, pour que le bouton s'ajuste en glissant
export function largeurJoue() {
  boutonsJoue.forEach(b => {
    const textes = b.querySelector('.txts');
    const visible = textes.children[b.classList.contains('on') ? 1 : 0];
    textes.style.width = visible.offsetWidth + 1 + 'px';
  });
}

function marqueMiniatures() {
  let changees = 0; // les cartes changées d'un coup s'animent l'une après l'autre
  miniatures.forEach((el, i) => {
    const on = jouee(i);
    if (el.classList.contains('played') !== on) {
      el.classList.toggle('played', on);
      if (dejaAffichee) animeMiniature(el, on, Math.min(changees++, 11) * 0.07);
    }
    el.classList.toggle('rare', arcEnCiel(i));
  });
  dejaAffichee = true;
}

function ligneFamille(nom, f) {
  const nb = nbJouees(f);
  const complete = familleComplete(f);
  return `<li class="${complete ? 'done' : ''}" style="--c:${couleurFamille(f)}">
    <span class="n">${f + 1}</span>
    <div>
      <div class="t">${nom}</div>
      <div class="bar"><span style="width:${(nb / PAR_FAMILLE) * 100}%"></span></div>
      <div class="k">${nb} / ${PAR_FAMILLE} cartes jouées</div>
    </div>
    <label><input type="checkbox" data-f="${f}" ${complete ? 'checked' : ''} aria-label="${nom}"></label>
  </li>`;
}

export function afficheCollection() {
  marqueMiniatures();
  $('progTxt').textContent = `${famillesCompletes().length} / 7`;
  $('progDots').innerHTML = FAMILLES.map(
    (_, f) => `<b class="${familleComplete(f) ? 'on' : ''}" style="--c:${couleurFamille(f)}"></b>`,
  ).join('');
  $('fams').innerHTML = FAMILLES.map(ligneFamille).join('');

  const perso = CARTES.slice(NB_JEU);
  const nb = perso.filter(c => cartesJouees.has(c.id)).length;
  $('persoNb').textContent = perso.length ? ` · ${nb} / ${perso.length} jouée${nb > 1 ? 's' : ''}` : '';

  const on = jouee(courante);
  boutonsJoue.forEach(b => {
    b.style.setProperty('--fc', CARTES[courante].couleur);
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? 'Carte jouée' : "J'ai joué cette carte");
  });
  largeurJoue();
}

// ---------- changements ----------

export const gardeCollection = () => memoire.ecrit('lfi-played', [...cartesJouees]);

// quand une famille (ou les 7) vient d'être complétée : annonce et confettis
function fete(avant) {
  const f = [...toutesCompletes()].find(g => !avant.has(g));
  if (f === undefined) return;
  if (typeof f === 'number' && famillesCompletes().length === 7) {
    bandeau('Les 7 familles !', 'Collection complète. Bravo, et bonnes fêtes !', 3600, true);
    return;
  }
  const nom = typeof f === 'number' ? FAMILLES[f] : CARTES.find(c => c.groupe === f).famille;
  bandeau('Famille complète !', `${nom} : ses cartes passent en version holographique.`, 2800);
}

function changeCollection(change, attente = 0) {
  const avant = toutesCompletes();
  change();
  gardeCollection();
  afficheCollection();
  if (attente) setTimeout(fete, attente, avant);
  else fete(avant);
}

function basculeJouee() {
  const brillait = arcEnCiel(courante);
  const visible = !document.querySelector('.sheet.on');
  const bascule = () => {
    const cle = cleCarte(courante);
    if (!cartesJouees.delete(cle)) cartesJouees.add(cle);
  };
  // l'annonce et les confettis attendent que la carte ait fini de se transformer
  changeCollection(bascule, visible ? 2100 : 0);
  if (!jouee(courante)) return;
  if (visible) lanceEclat(!brillait && arcEnCiel(courante));
  annonce('jouee', courante);
}

boutonsJoue.forEach(b => {
  b.addEventListener('click', () => {
    basculeJouee();
    b.classList.remove('pop');
    if (!jouee(courante)) return;
    b.offsetWidth; // relance l'animation
    b.classList.add('pop');
  });
  b.addEventListener('animationend', e => {
    if (e.animationName === 'onde') b.classList.remove('pop');
  });
});

// cocher une famille = ses 6 cartes sont jouées ; la décocher = elle repart de zéro
$('fams').addEventListener('change', e => {
  const f = +e.target.dataset.f;
  changeCollection(() => {
    for (let k = 0; k < PAR_FAMILLE; k++) {
      if (e.target.checked) cartesJouees.add(f * PAR_FAMILLE + k);
      else cartesJouees.delete(f * PAR_FAMILLE + k);
    }
  });
});

const remise = $('resetBtn');

const annuleRemise = () => {
  remise.classList.remove('sure');
  remise.textContent = 'Remettre la collection à zéro';
};

remise.addEventListener('click', () => {
  if (!remise.classList.contains('sure')) {
    remise.classList.add('sure');
    remise.textContent = 'Sûr ? Touche encore pour tout effacer';
    setTimeout(annuleRemise, 3000);
    return;
  }
  cartesJouees = new Set();
  gardeCollection();
  afficheCollection();
  annuleRemise();
});

$('colBtn').addEventListener('click', () => ouvreFenetre('colSheet'));
