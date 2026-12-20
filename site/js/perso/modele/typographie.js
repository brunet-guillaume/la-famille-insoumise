// Les textes sur une carte : polices, largeurs, règles françaises, coupures de lignes et de mots.

export const POLICES = {
  titre: 'perso-titre',
  famille: 'perso-famille',
  texte: 'perso-texte',
  chiffre: 'perso-chiffre',
};

export const majuscules = s => s.toLocaleUpperCase('fr');

// typographie française : apostrophes courbes, espaces insécables devant : ; ! ? » %
export const propre = s =>
  (s || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/'/g, '’')
    .replace(/\.\.\./g, '…')
    .replace(/ ([:;!?»%€])/g, '\u00a0$1')
    .replace(/« /g, '«\u00a0');

const PETITS_MOTS = new Set([
  'FAMILLE',
  'DES',
  'DU',
  'DE',
  'LA',
  'LE',
  'LES',
  'QUI',
  'NE',
  'SE',
  'AUX',
  'AU',
  'À',
  'EN',
  'TROP',
  'PAS',
  'TOUT',
  'TOUJOURS',
  'ACCRO',
]);

// « Famille des gens pressés » → FAMILLE DES / GENS PRESSÉS
export function lignesFamille(nom) {
  const m = majuscules(propre(nom)).split(' ').filter(Boolean);
  if (m[0] !== 'FAMILLE') m.unshift('FAMILLE');
  let k = 1;
  while (k < m.length - 1 && PETITS_MOTS.has(m[k])) k++;
  const gros = m.slice(k);
  if (!gros.length) return ['*FAMILLE'];
  return [m.slice(0, k).join(' '), ...coupeEnDeux(gros.join(' '), 12).map(l => '*' + l)];
}

// deux lignes les plus égales possible, si le texte dépasse « seuil » caractères
export function coupeEnDeux(s, seuil) {
  const m = s.replace(/-/g, '- ').split(' ').filter(Boolean);
  if (s.length <= seuil || m.length < 2) return [s];
  let best = null;
  for (let k = 1; k < m.length; k++) {
    const a = m.slice(0, k).join(' ').replace(/- /g, '-');
    const b = m.slice(k).join(' ').replace(/- /g, '-');
    const d = Math.max(a.length, b.length);
    if (!best || d < best.d) best = { d, l: [a, b] };
  }
  return best.l;
}

// ---------- mesures ----------
const mesure = document.createElement('canvas').getContext('2d');
const largeurs = new Map();
const capitales = {};

// largeur à 100 px, gardée en mémoire : elle est proportionnelle au corps
export function largeur(s, police, corps) {
  const cle = police + s;
  let w = largeurs.get(cle);
  if (w === undefined) {
    mesure.font = `100px ${police}`;
    w = mesure.measureText(s).width;
    largeurs.set(cle, w);
  }
  return (w * corps) / 100;
}

export function capitale(police) {
  if (!capitales[police]) {
    mesure.font = `100px ${police}`;
    capitales[police] = mesure.measureText('H').actualBoundingBoxAscent / 100;
  }
  return capitales[police];
}

// ---------- césures ----------
const VOY = /[aeiouyàâäéèêëîïôöùûüœæ]/i;
const LIES = /^(?:[bcdfgkptv][lr]|ch|ph|th|gn|qu|gu)$/i;
const cesuresConnues = new Map();

// positions où l'on peut couper un mot, d'après les syllabes : au moins 2 lettres avant et 3 après
function cesures(mot) {
  if (cesuresConnues.has(mot)) return cesuresConnues.get(mot);
  const pos = [];
  for (const { 0: s, index } of mot.matchAll(/\p{L}{5,}/gu)) {
    if (s === majuscules(s)) continue; // pas de sigle coupé
    const voyelle = i => VOY.test(s[i]) && !(/u/i.test(s[i]) && /q/i.test(s[i - 1] || ''));
    for (let i = 1; i < s.length; i++) {
      if (!voyelle(i) || voyelle(i - 1)) continue; // i : début d'un groupe de voyelles
      let d = i - 1;
      while (d > 0 && !voyelle(d - 1)) d--; // consonnes d … i-1
      if (d === 0) continue;
      let c = i - 1;
      if (i - d >= 2 && LIES.test(s.slice(i - 2, i))) c = i - 2;
      const reste = s.slice(c);
      if (
        c < 2 ||
        reste.length < 3 ||
        /^[xy]/i.test(reste) ||
        /^[^aeiouyàâäéèêëîïôöùûüœæ]+(?:e|es|ent)$/i.test(reste) ||
        /^[qg]ue?s?$/i.test(reste)
      ) {
        continue;
      }
      pos.push(index + c);
    }
  }
  cesuresConnues.set(mot, pos);
  return pos;
}

// ---------- paragraphe justifié ----------
// Choisit toutes les coupures ensemble pour que les espaces soient les plus réguliers possible.
export function paragraphe(texte, corps, large) {
  const mots = texte.split(' ');
  const esp = largeur(' ', POLICES.texte, corps);
  const w = s => largeur(s, POLICES.texte, corps);
  const etats = new Map([['0,0', { cout: 0, avant: null }]]);
  const file = [[0, 0]];
  const fin = mots.length + ',0';
  const vu = new Set(['0,0']);
  while (file.length) {
    file.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [m0, c0] = file.shift();
    const cle0 = m0 + ',' + c0;
    const e0 = etats.get(cle0);
    if (m0 >= mots.length) continue;
    const ligne = [];
    let somme = 0;
    const essaie = (dernier, cle, suite, coupe) => {
      const l = [...ligne, dernier];
      const s = somme + w(dernier);
      const n = l.length - 1;
      const final = cle === fin;
      const e = n ? (large - s) / n / esp : s > large ? 0 : s / large > 0.97 ? 1 : 9;
      if (n ? e < 0.7 : s > large * 1.001 && !(ligne.length === 0 && !coupe)) return false;
      let cout = final && e > 1 ? 0 : e < 1 ? ((1 - e) / 0.3) ** 2 * 30 : (e - 1) ** 2 * 14;
      if (coupe) cout += 42 + (c0 ? 60 : 0) + (dernier.length < 4 ? 70 : 0); // éviter « fi-nisses »
      // pas de petit mot seul en dernière ligne
      if (final && m0 === mots.length - 1 && mots[m0].length < 5) cout += 30;
      const total = e0.cout + cout;
      const deja = etats.get(cle);
      if (!deja || total < deja.cout) {
        etats.set(cle, { cout: total, avant: cle0, mots: l, naturel: final && e > 1 });
      }
      if (!vu.has(cle)) {
        vu.add(cle);
        file.push(suite);
      }
      return true;
    };
    for (let m = m0; m < mots.length; m++) {
      const debut = m === m0 ? c0 : 0;
      const mot = mots[m];
      for (const c of cesures(mot)) {
        if (c > debut) essaie(mot.slice(debut, c) + '-', m + ',' + c, [m, c], true);
      }
      const reste = mot.slice(debut);
      if (
        !essaie(reste, m + 1 + ',0', [m + 1, 0], false) &&
        somme + w(reste) + ligne.length * esp * 0.7 > large
      ) {
        break;
      }
      ligne.push(reste);
      somme += w(reste);
    }
  }
  const lignes = [];
  let k = fin;
  if (!etats.has(fin)) return { lignes: mots.map(m => ({ mots: [m], naturel: true })) };
  while (etats.get(k).avant !== null) {
    lignes.unshift(etats.get(k));
    k = etats.get(k).avant;
  }
  return { lignes };
}

let chargement;

// chaque police a droit à deux essais ; le second passe par fetch, au cas où le navigateur bloque le
// chargement direct
async function police(role, adresse) {
  let f;
  try {
    f = await new FontFace(POLICES[role], `url(${adresse})`).load();
  } catch (e) {
    const r = await fetch(adresse);
    if (!r.ok) throw e;
    f = await new FontFace(POLICES[role], await r.arrayBuffer()).load();
  }
  document.fonts.add(f);
}

export const charge = (base = 'polices/') =>
  (chargement ||= Promise.all(
    ['titre', 'famille', 'texte', 'chiffre'].map(q =>
      police(q, `${base}${q === 'chiffre' ? 'chiffres' : q}.woff2`),
    ),
  ).catch(e => {
    chargement = null;
    throw e;
  }));
