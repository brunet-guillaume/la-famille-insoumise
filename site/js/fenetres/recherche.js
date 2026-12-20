// Recherche : un mot entendu à table, et les cartes qui y répondent.

import { CARTES } from '../donnees/cartes.js';
import { $ } from '../noyau/dom.js';
import { deuxChiffres } from '../noyau/outils.js';
import { FAMILLES, groupe, NB_JEU } from '../jeu/familles.js';
import { montre } from '../jeu/navigation.js';
import { RANG, TRI } from '../jeu/ordre.js';
import { fermeFenetre, ouvreFenetre } from './fenetres.js';
import { ouvreFormulaire } from '../perso/formulaire.js';

const champ = $('rechChamp');

const THEMES = [
  'Voter',
  'Retraites',
  'SMIC',
  'Impôts',
  'Les riches',
  'RN',
  'Immigration',
  'Sécurité',
  'Nucléaire',
  'Europe',
  'Gaza',
  'Hôpital',
];

const VIDES = new Set(
  'le la les un une de du des au aux et ou que qui quoi est sont pas ne on il elle ils elles je tu nous vous ce ca cette ces se sa son ses en dans pour par avec sur plus tout tous faut va vont fait dit dire pense trouve croit parle'.split(
    ' ',
  ),
);

// mots voisins, cherchés aussi, mais qui comptent moins
const PROCHES = {
  abstention: 'vote',
  abstenir: 'vote',
  ecologie: 'climat',
  ecolo: 'climat',
  chomeur: 'chomage',
  israel: 'gaza',
  palestine: 'gaza',
  guerre: 'ukraine',
  journaliste: 'presse',
  media: 'presse',
  argent: 'budget',
  patron: 'entreprise',
  securite: 'insecurite',
  delinquance: 'insecurite',
  immigration: 'immigr',
  immigre: 'immigr',
  migrant: 'immigr',
  etranger: 'immigr',
  flic: 'police',
  salaire: 'smic',
  smic: 'salaire',
  sante: 'hopital',
  hopital: 'sante',
};

// sans accents ni majuscules, lettre pour lettre : les positions restent celles du texte d'origine
const sansAccents = s =>
  s
    .split('')
    .map(l => (l === '’' ? "'" : l.normalize('NFD')[0].toLowerCase()))
    .join('');

const LETTRE = /[a-z0-9œæ]/;

// où le mot commence dans le texte (au début d'un mot seulement : « rn » ne trouve pas « tourner »)
function debutsDeMots(texte, mot) {
  const l = [];
  for (let k = texte.indexOf(mot); k >= 0; k = texte.indexOf(mot, k + 1)) {
    if (!k || !LETTRE.test(texte[k - 1])) l.push(k);
  }
  return l;
}

let FICHES = [];

function prepareFiches() {
  FICHES = TRI.map(i => {
    const c = CARTES[i];
    return {
      i,
      nom: sansAccents(c.nom),
      fam: sansAccents(i < NB_JEU ? FAMILLES[groupe(i)] : c.famille),
      idee: sansAccents(c.idee),
      args: c.args.map(sansAccents),
    };
  });
}

// l'idée et le personnage comptent plus que les arguments, et le nom de la famille (« … les plus riches ») le
// moins
const pointsPour = (f, m) =>
  (debutsDeMots(f.idee, m).length ? 6 : 0) +
  (debutsDeMots(f.nom, m).length ? 5 : 0) +
  (debutsDeMots(f.fam, m).length ? 1 : 0) +
  Math.min(4, f.args.reduce((s, a) => s + debutsDeMots(a, m).length, 0) * 2);

// ce qu'on cherche pour un mot : lui au singulier (le pluriel commence pareil) et son voisin ; sinon une
// forme plus courte. [mot, poids]
function formes(m) {
  const un = m.length > 4 ? m.replace(/s$/, '') : m;
  const la = q => FICHES.some(f => pointsPour(f, q));
  const oe = un.replace('oe', 'œ');
  const l = [
    [la(oe) ? oe : un, 1],
    [PROCHES[un], 0.4],
  ].filter(([q]) => q && la(q));
  if (l.length) return l;
  for (let k = un.length - 1; k >= Math.max(5, Math.ceil(un.length / 2)); k--) {
    if (la(un.slice(0, k))) return [[un.slice(0, k), 1]];
  }
  return l;
}

function cherche(q) {
  const tous = sansAccents(q)
    .split(/[^a-z0-9œæ]+/)
    .filter(m => m.length > 1);
  const utiles = tous.filter(m => !VIDES.has(m));
  if (!tous.length) return null;
  const groupes = [...new Set(utiles.length ? utiles : tous)].map(formes).filter(g => g.length);
  const l = FICHES.map(f => {
    const p = groupes.map(g => Math.max(...g.map(([m, w]) => pointsPour(f, m) * w)));
    return { i: f.i, f, trouves: p.filter(Boolean).length, score: p.reduce((a, b) => a + b, 0) };
  });
  const mieux = Math.max(0, ...l.map(x => x.trouves));
  return {
    mots: groupes.flat().map(([m]) => m),
    l: mieux ? l.filter(x => x.trouves === mieux).sort((a, b) => b.score - a.score) : [],
  };
}

// écrit le texte avec les mots trouvés surlignés, jusqu'à la fin du mot
function surligne(el, texte, mots, debut = 0, fin = texte.length) {
  const p = sansAccents(texte);
  const z = [];
  for (const m of mots) {
    for (const k of debutsDeMots(p, m)) {
      let e = k + m.length;
      while (e < p.length && LETTRE.test(p[e])) e++;
      z.push([k, e]);
    }
  }
  z.sort((a, b) => a[0] - b[0]);
  let k = debut;
  for (const [a, b] of z) {
    if (a < k || b > fin) continue;
    const s = document.createElement('mark');
    s.textContent = texte.slice(a, b);
    el.append(texte.slice(k, a), s);
    k = b;
  }
  el.append(texte.slice(k, fin));
}

function extrait(f, mots) {
  // le passage de l'argument où le mot se trouve, coupé entre deux mots
  for (const [n, a] of f.args.entries()) {
    const k = Math.min(...mots.flatMap(m => debutsDeMots(a, m)));
    if (k === Infinity) continue;
    const t = CARTES[f.i].args[n];
    let d = Math.max(0, k - 45);
    let e = Math.min(t.length, k + 75);
    if (d) d = t.indexOf(' ', d) + 1;
    if (e < t.length) e = t.lastIndexOf(' ', e);
    const q = document.createElement('q');
    if (d) q.append('… ');
    surligne(q, t, mots, d, e);
    if (e < t.length) q.append(' …');
    return q;
  }
}

function afficheResultats() {
  const q = cherche(champ.value);
  const r = q || { mots: [], l: FICHES.map(f => ({ i: f.i, f })) };
  const ul = $('rechListe');
  ul.textContent = '';
  $('rechThemes').hidden = !!q;
  $('rechCree').hidden = !q || !!r.l.length;
  $('rechNote').textContent = !q
    ? 'Ou choisis dans la liste :'
    : r.l.length
      ? `${r.l.length} carte${r.l.length > 1 ? 's' : ''}`
      : 'Aucune carte là-dessus. Essaie un autre mot, ou écris la tienne.';
  for (const { i, f } of r.l) {
    const c = CARTES[i];
    const li = document.createElement('li');
    const b = document.createElement('button');
    const im = document.createElement('img');
    const s = document.createElement('span');
    const t = document.createElement('b');
    const m = document.createElement('small');
    b.type = 'button';
    im.src = c.url || `thumbs/${deuxChiffres(c.page)}.jpg`;
    im.alt = '';
    im.loading = 'lazy';
    surligne(t, CARTES[i].idee, r.mots);
    surligne(m, `${c.nom} · ${c.famille}${i < NB_JEU ? '' : ' · carte perso'}`, r.mots);
    if (RANG[i] == null) m.append(' · famille masquée');
    s.append(t, m);
    if (r.mots.length && !r.mots.some(x => debutsDeMots(f.idee, x).length)) {
      const e = extrait(f, r.mots);
      if (e) s.append(e);
    }
    b.append(im, s);
    b.addEventListener('click', () => {
      fermeFenetre();
      montre(i);
    });
    li.append(b);
    ul.append(li);
  }
}

for (const n of THEMES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = n;
  b.addEventListener('click', () => {
    champ.value = n;
    champ.blur();
    afficheResultats();
    $('rechSheet').scrollTop = 0;
  });
  $('rechThemes').append(b);
}

champ.addEventListener('input', () => {
  afficheResultats();
  $('rechSheet').scrollTop = 0;
});

champ.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (matchMedia('(pointer: coarse)').matches) champ.blur();
  else $('rechListe').querySelector('button')?.click();
});

champ.addEventListener('focus', () =>
  document.body.classList.toggle('saisie', matchMedia('(pointer: coarse)').matches),
);

champ.addEventListener('blur', () => document.body.classList.remove('saisie'));
// faire défiler range le clavier
$('rechSheet').addEventListener('touchmove', () => champ.blur(), { passive: true });

$('rechCree').addEventListener('click', () => {
  fermeFenetre();
  ouvreFormulaire();
});

export function ouvreRecherche() {
  champ.value = '';
  prepareFiches();
  afficheResultats();
  ouvreFenetre('rechSheet');
  champ.focus({ preventScroll: true });
}

$('rechBtn').addEventListener('click', ouvreRecherche);
