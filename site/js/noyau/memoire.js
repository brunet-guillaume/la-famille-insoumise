// Ce que le navigateur retient d'une visite à l'autre (localStorage) : collection, réglages, astuces déjà vues.
// Les cartes perso, plus lourdes, sont dans IndexedDB (voir perso/base.js).

export const memoire = {
  lit(cle, defaut) {
    try {
      return JSON.parse(localStorage.getItem(cle)) ?? defaut;
    } catch (e) {
      return defaut;
    }
  },
  ecrit(cle, valeur) {
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {}
  },
};
