// Barre « Installer l'app » : seulement dans un navigateur qui sait l'installer, jamais dans l'app installée,
// et plus jamais après la croix.

import { disposeTout } from '../noyau/disposition.js';
import { $ } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { ouvreFenetre } from '../fenetres/fenetres.js';

// Seulement dans un navigateur qui sait installer l'app, jamais dans l'app installée, et plus jamais après la
// croix.
const barre = $('install');

const installee =
  navigator.standalone === true ||
  ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);

let refusee = installee || memoire.lit('lfi-install', '') === 'non';
let invite = null;
let minuteur = 0; // invite : la vraie fenêtre d'installation, fournie par Chrome

const glisser = () => {
  document.body.classList.add('glisse');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => document.body.classList.remove('glisse'), 400);
  disposeTout();
};

const montrer = () => {
  barre.classList.add('off');
  barre.hidden = false;
  barre.style.top = document.querySelector('.info').getBoundingClientRect().bottom + 10 + 'px';
  barre.offsetHeight; // force le point de départ de l'animation
  barre.classList.remove('off');
  glisser();
};

const cacher = () => {
  if (barre.hidden) return;
  barre.classList.add('off');
  glisser();
  setTimeout(() => {
    barre.hidden = true;
  }, 350);
};

const ouvrirAide = id => {
  ouvreFenetre('helpSheet');
  const aide = $('helpSheet');
  aide.scrollTop = $(id).offsetTop - aide.querySelector('header').offsetHeight - 10;
};

// Chrome, Edge, Android : le navigateur prévient quand l'installation est possible
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  if (refusee) return;
  invite = e;
  montrer();
});

window.addEventListener('appinstalled', () => {
  refusee = true;
  cacher();
});

const installer = async () => {
  if (!invite) return;
  const i = invite;
  invite = null; // ne peut servir qu'une fois
  i.prompt();
  await i.userChoice;
  refusee = true;
  cacher(); // acceptée ou non, on n'insiste pas pendant cette visite
};

// iPhone et iPad : aucune API, on montre les étapes. Les navigateurs intégrés (Instagram, Facebook…) ne
// savent pas installer.
const ua = navigator.userAgent;
const iPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ios = iPad || /iPhone|iPod/.test(ua);

if (ios) {
  // Partager est dans le menu ☰ depuis iOS 27 ; avant, et dans Chrome, Firefox ou Edge, il est ailleurs : on
  // ne cite que son nom
  const sansMenu = iPad || /CriOS|FxiOS|EdgiOS/.test(ua) || +(ua.match(/Version\/(\d+)/) || [])[1] < 27;
  $('installGo').hidden = true;
  barre.classList.add('etapes');
  $('installSub').textContent = (sansMenu ? '' : '☰ › ') + "Partager › + Sur l'écran d'accueil";
  $('installTxt').setAttribute('aria-label', "Installer l'app : voir les étapes");
  // dès le départ : la carte ne bouge pas
  if (!refusee && /Safari\//.test(ua) && !/FBAN|FBAV|Instagram|GSA\//.test(ua)) barre.hidden = false;
}

$('installTxt').addEventListener('click', () => (ios ? ouvrirAide('aideIphone') : installer()));
$('installGo').addEventListener('click', installer);

$('installX').addEventListener('click', () => {
  refusee = true;
  memoire.ecrit('lfi-install', 'non');
  cacher();
});
