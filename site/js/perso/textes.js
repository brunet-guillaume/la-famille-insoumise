// Les textes de la carte : nom, idée, un à quatre arguments, et la touche Entrée qui passe au champ suivant.

import { $ } from '../noyau/dom.js';
import { aChange } from './apercu.js';
import { atelier, fenetreCreer } from './atelier.js';
import { suisChamp } from './clavier.js';
import { noteChangement, noteFamille, proposeNumero } from './familles.js';
import { majusculePhrase, majusculesNom } from './noms.js';

const EXEMPLES = [
  'Le premier argument qui te vient',
  'Un chiffre ou un exemple',
  'Une question à lui retourner',
  'Le mot de la fin',
];

export const ajusteHauteur = t => {
  const y = fenetreCreer.scrollTop;
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 3 + 'px';
  fenetreCreer.scrollTop = y;
};

const lignesArguments = () => [...$('cArgs').querySelectorAll('.arg:not(.part)')];

export function afficheArguments() {
  $('cArgs').textContent = '';
  atelier.carte.args = atelier.carte.args.filter(a => a.trim());
  if (!atelier.carte.args.length) atelier.carte.args = [''];
  atelier.carte.args.forEach(ajouteArgument);
  numerote();
}

function ajouteArgument(valeur) {
  const d = document.createElement('div');
  const t = document.createElement('textarea');
  const x = document.createElement('button');
  d.className = 'arg';
  t.rows = 2;
  t.maxLength = 520;
  t.value = valeur;
  t.addEventListener('input', () => {
    atelier.carte.args[lignesArguments().indexOf(d)] = t.value;
    ajusteHauteur(t);
    aChange();
    suisChamp();
  });
  // laissé vide : il disparaît. Un peu après, pour que le bouton qu'on est en train de toucher ne bouge pas
  // sous le doigt
  t.addEventListener('blur', () =>
    setTimeout(() => {
      if (document.activeElement !== t && !t.value.trim()) retireArgument(d);
    }, 250),
  );
  x.type = 'button';
  x.innerHTML = '<svg width="12" height="12" aria-hidden="true"><use href="#croix"/></svg>';
  x.addEventListener('click', () => retireArgument(d));
  d.append(t, x);
  $('cArgs').append(d);
  ajusteHauteur(t);
  return t;
}

function numerote() {
  const l = lignesArguments();
  l.forEach((d, i) => {
    const [t, x] = d.children;
    t.placeholder = EXEMPLES[i];
    t.setAttribute('aria-label', `Argument ${i + 1}`);
    t.enterKeyHint = i < 3 ? 'next' : 'done';
    x.hidden = l.length < 2;
    x.setAttribute('aria-label', `Retirer l'argument ${i + 1}`);
  });
  $('cPlus').hidden = l.length >= 4;
}

function retireArgument(d) {
  const i = lignesArguments().indexOf(d);
  if (!atelier.carte || i < 0 || atelier.carte.args.length < 2) return;
  atelier.carte.args.splice(i, 1);
  const h = d.offsetHeight;
  d.classList.add('part');
  numerote();
  aChange();
  d.animate(
    [
      { height: h + 'px', opacity: 1 },
      { height: 0, opacity: 0 },
    ],
    { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180, easing: 'ease-out' },
  ).onfinish = () => d.remove();
  suisChamp();
}

function argumentSuivant() {
  const vide = lignesArguments().find(d => !d.firstChild.value.trim());
  if (vide) return vaAuChamp(vide.firstChild);
  if (atelier.carte.args.length >= 4) return;
  atelier.carte.args.push('');
  const t = ajouteArgument('');
  numerote();
  vaAuChamp(t);
  aChange();
}

$('cPlus').addEventListener('click', argumentSuivant);

// ----- touche Entrée : champ suivant, dans l'ordre de la fenêtre -----
export const CHAMPS = 'input[type=text], input[type=number], textarea';

function vaAuChamp(t) {
  t.focus({ preventScroll: document.body.classList.contains('saisie') });
  if (t.type !== 'number') t.setSelectionRange(t.value.length, t.value.length);
}

function toucheEntree(t) {
  const d = t.closest('.arg');
  if (d) {
    if (!t.value.trim()) return t.blur(); // rien à ajouter : on ferme le clavier, et la ligne vide s'en va
    const l = lignesArguments();
    const suite = l[l.indexOf(d) + 1];
    return suite ? vaAuChamp(suite.firstChild) : l.length < 4 ? argumentSuivant() : t.blur();
  }
  const l = [...$('cForm').querySelectorAll(CHAMPS)].filter(q => q.offsetParent);
  vaAuChamp(l[l.indexOf(t) + 1]);
}

$('cForm').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && e.target.matches(CHAMPS)) {
    e.preventDefault();
    toucheEntree(e.target);
  }
});

// certains claviers Android n'envoient pas la touche, seulement le retour à la ligne
$('cForm').addEventListener('beforeinput', e => {
  if (/^insert(LineBreak|Paragraph)$/.test(e.inputType) && e.target.matches('textarea')) {
    e.preventDefault();
    toucheEntree(e.target);
  }
});

for (const [id, cle] of [
  ['cNom', 'nom'],
  ['cIdee', 'idee'],
  ['cFamTxt', 'famNom'],
]) {
  $(id).addEventListener('input', e => {
    atelier.carte[cle] = e.target.value;
    if (id === 'cIdee') ajusteHauteur(e.target);
    if (id === 'cFamTxt') {
      noteChangement();
      proposeNumero();
      noteFamille();
    }
    aChange();
    suisChamp();
  });
}

for (const [id, cle, f] of [
  ['cNom', 'nom', s => majusculesNom(s)],
  ['cFamTxt', 'famNom', s => majusculePhrase(s)],
]) {
  $(id).addEventListener('blur', e => {
    if (atelier.carte) e.target.value = atelier.carte[cle] = f(atelier.carte[cle]);
  });
}

$('cNum').addEventListener('input', e => {
  atelier.carte.num = Math.min(99, Math.max(0, parseInt(e.target.value, 10) || 0));
  atelier.carte.numChoisi = !!atelier.carte.num;
  aChange();
});

$('cNum').addEventListener('focus', e => setTimeout(() => e.target.select())); // taper remplace le numéro

// laissé vide : le numéro qui suit revient
$('cNum').addEventListener('blur', () => {
  if (atelier.carte && !atelier.carte.num) {
    proposeNumero();
    aChange();
  }
});
