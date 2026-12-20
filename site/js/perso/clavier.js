// Le clavier du téléphone recouvre la page sans la prévenir : seul visualViewport donne la partie encore visible.

import { redispose } from '../noyau/disposition.js';
import { $ } from '../noyau/dom.js';
import { fenetreCreer } from './atelier.js';
import { CHAMPS } from './textes.js';

const visible = window.visualViewport;
let hauteurRepos = 0;
let largeurVue = 0;
let defilement = 0; // repos : hauteur visible sans clavier
const enSaisie = () => document.body.classList.contains('saisie');

function suisClavier() {
  if (!visible) return;
  if (visible.width !== largeurVue || (!enSaisie() && visible.height > hauteurRepos)) {
    largeurVue = visible.width;
    hauteurRepos = visible.height;
  }
  const avant = fenetreCreer.classList.contains('clavier');
  const ouvert = hauteurRepos - visible.height > 120;
  fenetreCreer.style.setProperty('--vt', visible.offsetTop + 'px');
  fenetreCreer.style.setProperty('--vh', visible.height + 'px');
  fenetreCreer.classList.toggle('clavier', ouvert);
  // Android : clavier fermé avec la touche retour
  if (avant && !ouvert && enSaisie()) {
    document.activeElement.blur();
    redispose();
  }
  if (enSaisie()) suisChamp();
}

visible?.addEventListener('resize', suisClavier);
visible?.addEventListener('scroll', suisClavier);

// amène le champ actif juste sous l'aperçu, et l'y garde pendant que le clavier s'ouvre et que l'aperçu rétrécit
export function suisChamp() {
  if (!enSaisie()) return;
  cancelAnimationFrame(defilement);
  const fin = performance.now() + 600;
  const vite = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pas = () => {
    const t = document.activeElement;
    if (!enSaisie() || !fenetreCreer.contains(t)) return;
    const f = fenetreCreer.getBoundingClientRect();
    const a = $('cVue').getBoundingClientRect();
    const r = (t.closest('label, .arg') || t).getBoundingClientRect();
    // le premier argument garde son titre
    const titre = t.closest('.arg:first-child') ? t.closest('fieldset').getBoundingClientRect().top : r.top;
    const haut = (a.right < r.left ? f.top + 70 : a.bottom) + 6;
    const bas = f.bottom - 24; // grand écran : l'aperçu est à côté
    // plus haut que la place disponible : on montre la fin si c'est là qu'on écrit
    const d = r.height > bas - haut && t.selectionEnd > t.value.length / 2 ? r.bottom - bas : titre - haut;
    if (Math.abs(d) >= 1) fenetreCreer.scrollTop += vite ? d : Math.sign(d) * Math.max(1, Math.abs(d) * 0.24);
    if (performance.now() < fin) defilement = requestAnimationFrame(pas);
  };
  defilement = requestAnimationFrame(pas);
}

// le doigt a toujours raison
fenetreCreer.addEventListener('touchmove', () => cancelAnimationFrame(defilement), { passive: true });

fenetreCreer.addEventListener('focusin', e => {
  const oui = e.target.matches(CHAMPS) && matchMedia('(pointer: coarse)').matches;
  if (oui) suisClavier(); // avant l'ouverture : note la hauteur au repos
  document.body.classList.toggle('saisie', oui);
  suisChamp();
});

fenetreCreer.addEventListener('focusout', () => document.body.classList.remove('saisie'));
