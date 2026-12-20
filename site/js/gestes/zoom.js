// Zoomer dans la carte : pincement au doigt, molette ou pincement du trackpad. Zoomée, elle se déplace au doigt.

import { plateau, scene } from '../noyau/dom.js';
import { borne } from '../noyau/outils.js';
import { geste, visee } from './inclinaison.js';

const ZOOM_MAX = 3;
// la carte rejoint (versZ, versX, versY)
export const zoom = { z: 1, x: 0, y: 0, versZ: 1, versX: 0, versY: 0 };

const doigts = new Map(); // pointerId → { x, y }
let pincement = null;
let glissement = null;

// garde au moins un bout de carte à l'écran
function retiens() {
  const limite = (taille, ecran) => Math.max(0, (taille * zoom.versZ - ecran) / 2 + taille * 0.25) + 20;
  const x = limite(scene.clientWidth, innerWidth);
  const y = limite(scene.clientHeight, innerHeight);
  zoom.versX = borne(zoom.versX, -x, x);
  zoom.versY = borne(zoom.versY, -y, y);
}

// zoome autour d'un point de l'écran : ce point reste sous le doigt ou le curseur
function zoomeVers(z, point, depart = { z: zoom.versZ, x: zoom.versX, y: zoom.versY }) {
  z = borne(z, 1, ZOOM_MAX);
  const r = scene.getBoundingClientRect();
  const x = point.x - (r.left + r.width / 2);
  const y = point.y - (r.top + r.height / 2);
  if (z <= 1.001) {
    Object.assign(zoom, { versZ: 1, versX: 0, versY: 0 });
  } else {
    const k = z / depart.z;
    Object.assign(zoom, { versZ: z, versX: x - (x - depart.x) * k, versY: y - (y - depart.y) * k });
  }
  retiens();
  document.body.classList.toggle('zoomed', zoom.versZ > 1.02);
}

export function annuleZoom() {
  Object.assign(zoom, { versZ: 1, versX: 0, versY: 0 });
  document.body.classList.remove('zoomed');
}

export function animeZoom(dt) {
  const k = Math.min(1, dt * 16);
  zoom.z += (zoom.versZ - zoom.z) * k;
  zoom.x += (zoom.versX - zoom.x) * k;
  zoom.y += (zoom.versY - zoom.y) * k;
}

// distance et milieu des deux doigts
function ecartement() {
  const [a, b] = doigts.values();
  return { d: Math.hypot(a.x - b.x, a.y - b.y), milieu: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

plateau.addEventListener(
  'pointerdown',
  e => {
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 2) {
      pincement = { ...ecartement(), depart: { z: zoom.versZ, x: zoom.versX, y: zoom.versY } };
      glissement = null;
      geste.appui = null;
      geste.enCours = false;
      Object.assign(visee, { x: 0, y: 0 });
    } else if (zoom.versZ > 1.02) {
      glissement = { x: e.clientX, y: e.clientY, depart: { x: zoom.versX, y: zoom.versY } };
    }
  },
  true,
);

plateau.addEventListener(
  'pointermove',
  e => {
    if (!doigts.has(e.pointerId)) return;
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pincement && doigts.size >= 2) {
      const { d, milieu } = ecartement();
      const { depart } = pincement;
      zoomeVers((depart.z * d) / pincement.d, milieu, {
        z: depart.z,
        x: depart.x + milieu.x - pincement.milieu.x,
        y: depart.y + milieu.y - pincement.milieu.y,
      });
    } else if (glissement) {
      const dx = e.clientX - glissement.x;
      const dy = e.clientY - glissement.y;
      zoom.versX = glissement.depart.x + dx;
      zoom.versY = glissement.depart.y + dy;
      retiens();
      if (Math.hypot(dx, dy) > 10) geste.appui = null; // un déplacement n'est pas un toucher
    }
  },
  true,
);

for (const nom of ['pointerup', 'pointercancel']) {
  plateau.addEventListener(
    nom,
    e => {
      doigts.delete(e.pointerId);
      if (doigts.size < 2) pincement = null;
      if (doigts.size) return;
      glissement = null;
      if (zoom.versZ < 1.08) annuleZoom();
    },
    true,
  );
}

plateau.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const k = e.ctrlKey ? 0.012 : 0.0025; // ctrlKey = pincement du trackpad
    zoomeVers(zoom.versZ * Math.exp(-e.deltaY * k), { x: e.clientX, y: e.clientY });
    if (zoom.versZ < 1.03) annuleZoom();
  },
  { passive: false },
);

// Safari sur iPhone : on empêche le zoom de la page elle-même
for (const nom of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(nom, e => e.preventDefault(), { passive: false });
}
