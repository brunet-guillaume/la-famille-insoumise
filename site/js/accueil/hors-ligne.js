// Hors-ligne : le service worker (sw.js) garde toute l'app en mémoire, et la page dit où il en est.

import { $ } from '../noyau/dom.js';

const hint = $('hint');

const dit = (txt, fade) => {
  hint.textContent = txt;
  hint.style.transition = 'opacity .6s';
  hint.style.opacity = '';
  if (fade) setTimeout(() => (hint.style.opacity = '0'), 4000);
};

if (!('serviceWorker' in navigator) || !('caches' in window)) {
  dit('Hors-ligne indisponible ici : ouvre la page dans Safari (pas en navigation privée)');
} else {
  navigator.serviceWorker
    .register('sw.js')
    .then(reg => {
      // une app installée peut rester des jours en arrière-plan sans jamais se recharger : on cherche une
      // mise à jour à son retour
      let vu = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - vu > 600000) {
          vu = Date.now();
          reg.update().catch(() => {});
        }
      });
    })
    .catch(err => dit('Hors-ligne : erreur ' + ((err && err.message) || err)));
  // une nouvelle version vient de s'installer : on recharge une fois pour l'afficher
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    // pas au milieu d'une création
    const recharge = () =>
      document.querySelector('#creerSheet.on') ? setTimeout(recharge, 500) : location.reload();
    recharge();
  });
  let total = null;
  let tries = 0;
  const check = async () => {
    try {
      if (total == null) {
        const r = await fetch('sw-files.json', { cache: 'no-store' }).catch(() => null);
        if (r && r.ok) total = (await r.json()).length;
      }
      const names = (await caches.keys()).filter(k => k.startsWith('cartes-'));
      let n = 0;
      for (const k of names) n = Math.max(n, (await (await caches.open(k)).keys()).length);
      if (total && n >= total) {
        dit('✓ Disponible hors-ligne', true);
        return;
      }
      if (!navigator.onLine && n) {
        dit('Hors-ligne', true);
        return;
      }
      dit(`Mise en cache… ${n} / ${total ?? '?'}`);
    } catch (err) {
      dit('Hors-ligne : ' + ((err && err.message) || err));
    }
    // sans réponse du serveur, on espace les essais au lieu d'insister chaque seconde
    if (++tries < 400) setTimeout(check, total == null ? Math.min(1000 * tries, 30000) : 1000);
  };
  check();
}
