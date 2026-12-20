// Avant de fermer le formulaire : la carte a-t-elle des changements qui seraient perdus ?

import { atelier } from './atelier.js';

// ce qui compte dans la carte ; pas l'onglet ouvert, ni les espaces, ni un argument laissé vide
export function etatCarte() {
  const { nom, num, famille, famNom, famCouleur, idee, args, illus } = atelier.carte;
  const { traits, photo, x, y, zoom, style } = illus;
  const textes = [nom, idee, ...args].map(t => t.trim()).filter(Boolean);
  const inventee = famille === 'perso' && [famNom.trim(), famCouleur];
  const cadrage = !!atelier.photo && [x, y, zoom, style];
  return { photo, reste: JSON.stringify([textes, +num, famille, inventee, traits, cadrage]) };
}

// une nouvelle carte est gardée en brouillon : rien à perdre, sauf si le brouillon n'a pas pu être écrit
export function changementsPerdus() {
  const { carte, depart, enregistrement, sansBrouillon } = atelier;
  if (!carte || enregistrement) return false;
  if (!depart) return sansBrouillon;
  const etat = etatCarte();
  return etat.photo !== depart.photo || etat.reste !== depart.reste;
}
