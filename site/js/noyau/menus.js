// Petits menus ouverts par un bouton : créer, partager, qualité du GIF.

// avant : appelé avec le bouton touché, répond false pour ne pas ouvrir. Le menu s'ouvre du côté où il y a la
// place
export function creeMenu(boutons, m, avant) {
  let bt = boutons[0];
  const deplie = (oui, b) => {
    if (oui) {
      if (b) bt = b;
      const r = bt.getBoundingClientRect();
      const p = m.firstElementChild.style;
      const droite = r.left > innerWidth / 2;
      const bas = r.top < 260;
      p.left = droite ? 'auto' : r.left + 'px';
      p.right = droite ? innerWidth - r.right + 'px' : 'auto';
      p.top = bas ? r.bottom + 10 + 'px' : 'auto';
      p.bottom = bas ? 'auto' : innerHeight - r.top + 10 + 'px';
      p.transformOrigin = `${droite ? 'calc(100% - 20px)' : '60px'} ${bas ? 0 : 100}%`;
      m.classList.toggle('bas', bas);
      m.offsetWidth;
    }
    m.classList.toggle('on', oui);
    bt.setAttribute('aria-expanded', oui);
    if (oui) m.querySelector('button').focus({ preventScroll: true });
  };
  boutons.forEach(b =>
    b.addEventListener('click', () => {
      if (!avant || avant(b) !== false) deplie(true, b);
    }),
  );
  m.addEventListener('click', () => deplie(false)); // à côté, ou sur un choix
  window.addEventListener('resize', () => deplie(false));
  // le menu d'abord, la fenêtre ensuite
  window.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && m.classList.contains('on')) {
        e.stopImmediatePropagation();
        deplie(false);
        bt.focus({ preventScroll: true });
      }
    },
    true,
  );
  return deplie;
}
