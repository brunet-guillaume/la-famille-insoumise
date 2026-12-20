// Petites fonctions sans lien avec la page : nombres, courbes d'animation, images.

export const deuxChiffres = n => String(n).padStart(2, '0');
export const borne = (v, mini = -1, maxi = 1) => Math.max(mini, Math.min(maxi, v));
export const melange = (a, b, t) => a + (b - a) * t;

// courbes d'animation, de 0 à 1
export const doux = p => p * p * (3 - 2 * p);
export const ralentit = p => 1 - Math.pow(1 - p, 3);
export const accelereEtRalentit = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

export const rebondit = p => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

// limite : en millisecondes, pour ne pas attendre sans fin un réseau qui ne répond plus
export const chargeImage = (adresse, limite) =>
  new Promise((ok, non) => {
    const image = new Image();
    image.onload = () => ok(image);
    image.onerror = non;
    image.src = adresse;
    if (limite) setTimeout(non, limite, new Error('réseau trop lent'));
  });

export const enBlob = (canvas, type, qualite) =>
  new Promise((ok, non) => {
    canvas.toBlob(b => (b ? ok(b) : non(new Error('image vide'))), type, qualite);
  });
