// Service worker : tout le jeu est mis en cache au premier chargement,
// ensuite l'app s'ouvre sans réseau. Version = empreinte des fichiers.
const VERSION = 'cartes-1013e0c737';
const FILES = ["./", "apple-touch-icon.png", "back.jpg", "cards/04-mask.png", "cards/04.jpg", "cards/05-mask.png", "cards/05.jpg", "cards/06-mask.png", "cards/06.jpg", "cards/07-mask.png", "cards/07.jpg", "cards/08-mask.png", "cards/08.jpg", "cards/09-mask.png", "cards/09.jpg", "cards/10-mask.png", "cards/10.jpg", "cards/11-mask.png", "cards/11.jpg", "cards/12-mask.png", "cards/12.jpg", "cards/13-mask.png", "cards/13.jpg", "cards/14-mask.png", "cards/14.jpg", "cards/15-mask.png", "cards/15.jpg", "cards/16-mask.png", "cards/16.jpg", "cards/17-mask.png", "cards/17.jpg", "cards/18-mask.png", "cards/18.jpg", "cards/19-mask.png", "cards/19.jpg", "cards/20-mask.png", "cards/20.jpg", "cards/21-mask.png", "cards/21.jpg", "cards/22-mask.png", "cards/22.jpg", "cards/23-mask.png", "cards/23.jpg", "cards/24-mask.png", "cards/24.jpg", "cards/25-mask.png", "cards/25.jpg", "cards/26-mask.png", "cards/26.jpg", "cards/27-mask.png", "cards/27.jpg", "cards/28-mask.png", "cards/28.jpg", "cards/29-mask.png", "cards/29.jpg", "cards/30-mask.png", "cards/30.jpg", "cards/31-mask.png", "cards/31.jpg", "cards/32-mask.png", "cards/32.jpg", "cards/33-mask.png", "cards/33.jpg", "cards/34-mask.png", "cards/34.jpg", "cards/35-mask.png", "cards/35.jpg", "cards/36-mask.png", "cards/36.jpg", "cards/37-mask.png", "cards/37.jpg", "cards/38-mask.png", "cards/38.jpg", "cards/39-mask.png", "cards/39.jpg", "cards/40-mask.png", "cards/40.jpg", "cards/41-mask.png", "cards/41.jpg", "cards/42-mask.png", "cards/42.jpg", "cards/43-mask.png", "cards/43.jpg", "cards/44-mask.png", "cards/44.jpg", "cards/45-mask.png", "cards/45.jpg", "css/annonces.css", "css/base.css", "css/boutons.css", "css/carte.css", "css/collection.css", "css/creer.css", "css/fenetres.css", "css/grand-ecran.css", "css/guide.css", "css/installation.css", "css/main.css", "css/recherche.css", "css/reglages.css", "css/titre.css", "favicon-32.png", "favicon.ico", "icon-192.png", "icon-512.png", "index.html", "js/accueil/astuces.js", "js/accueil/bulle.js", "js/accueil/guide.js", "js/accueil/hors-ligne.js", "js/accueil/installation.js", "js/app.js", "js/donnees/cartes.js", "js/fenetres/aide.js", "js/fenetres/fenetres.js", "js/fenetres/infos.js", "js/fenetres/recherche.js", "js/fenetres/reglages.js", "js/gestes/capteur.js", "js/gestes/inclinaison.js", "js/gestes/zoom.js", "js/jeu/bandeau.js", "js/jeu/collection.js", "js/jeu/etiquette.js", "js/jeu/eventail.js", "js/jeu/familles.js", "js/jeu/navigation.js", "js/jeu/ordre.js", "js/jeu/ouverture.js", "js/jeu/reflet-du-jour.js", "js/jeu/titre.js", "js/noyau/disposition.js", "js/noyau/dom.js", "js/noyau/memoire.js", "js/noyau/menus.js", "js/noyau/outils.js", "js/noyau/recharge.js", "js/noyau/reglages.js", "js/noyau/touches.js", "js/partage/gif.js", "js/partage/lien/codeur.js", "js/partage/lien/dessin.js", "js/partage/lien/lien.js", "js/partage/lien/photo.js", "js/partage/lien/textes.js", "js/partage/partage.js", "js/partage/recue.js", "js/partage/sauvegarde.js", "js/partage/vitrine.js", "js/perso/apercu.js", "js/perso/atelier.js", "js/perso/base.js", "js/perso/cadre.js", "js/perso/changements.js", "js/perso/clavier.js", "js/perso/familles.js", "js/perso/formulaire.js", "js/perso/mes-cartes.js", "js/perso/modele.js", "js/perso/modele/carte.js", "js/perso/modele/couleurs.js", "js/perso/modele/illustration.js", "js/perso/modele/styles.js", "js/perso/modele/typographie.js", "js/perso/noms.js", "js/perso/photo.js", "js/perso/textes.js", "js/rendu/boucle.js", "js/rendu/effets.js", "js/rendu/programme.js", "js/rendu/shaders.js", "js/rendu/textures.js", "js/rendu/tranche.js", "js/rendu/webgl.js", "manifest.webmanifest", "polices/LICENCE.txt", "polices/chiffres.woff2", "polices/famille.woff2", "polices/texte.woff2", "polices/titre.woff2", "thumbs/04.jpg", "thumbs/05.jpg", "thumbs/06.jpg", "thumbs/07.jpg", "thumbs/08.jpg", "thumbs/09.jpg", "thumbs/10.jpg", "thumbs/11.jpg", "thumbs/12.jpg", "thumbs/13.jpg", "thumbs/14.jpg", "thumbs/15.jpg", "thumbs/16.jpg", "thumbs/17.jpg", "thumbs/18.jpg", "thumbs/19.jpg", "thumbs/20.jpg", "thumbs/21.jpg", "thumbs/22.jpg", "thumbs/23.jpg", "thumbs/24.jpg", "thumbs/25.jpg", "thumbs/26.jpg", "thumbs/27.jpg", "thumbs/28.jpg", "thumbs/29.jpg", "thumbs/30.jpg", "thumbs/31.jpg", "thumbs/32.jpg", "thumbs/33.jpg", "thumbs/34.jpg", "thumbs/35.jpg", "thumbs/36.jpg", "thumbs/37.jpg", "thumbs/38.jpg", "thumbs/39.jpg", "thumbs/40.jpg", "thumbs/41.jpg", "thumbs/42.jpg", "thumbs/43.jpg", "thumbs/44.jpg", "thumbs/45.jpg"];

// empreinte de chaque fichier : on ne retélécharge que ceux qui ont changé, et on refuse une mauvaise version
const EMPREINTES = {"apple-touch-icon.png": "dc75886857", "back.jpg": "5127f9cc47", "cards/04-mask.png": "65a2d7e683", "cards/04.jpg": "73e4a1944a", "cards/05-mask.png": "23b54348c3", "cards/05.jpg": "94ba58d7d0", "cards/06-mask.png": "7556d5c677", "cards/06.jpg": "f25c8ec859", "cards/07-mask.png": "5f44cfb152", "cards/07.jpg": "cae681329c", "cards/08-mask.png": "333fa32689", "cards/08.jpg": "25b3869ead", "cards/09-mask.png": "1126a34ab6", "cards/09.jpg": "a2ec082cf6", "cards/10-mask.png": "a0f103e8d3", "cards/10.jpg": "b5731a6044", "cards/11-mask.png": "569dd7a736", "cards/11.jpg": "522456f040", "cards/12-mask.png": "933eeecd8f", "cards/12.jpg": "2726a25d05", "cards/13-mask.png": "cde66f301f", "cards/13.jpg": "60e7a6349e", "cards/14-mask.png": "bec8ab63c8", "cards/14.jpg": "d815862708", "cards/15-mask.png": "8e16b3fd0e", "cards/15.jpg": "12f804fa13", "cards/16-mask.png": "81ba353044", "cards/16.jpg": "241562ae00", "cards/17-mask.png": "fad06efc1f", "cards/17.jpg": "0e60faeea4", "cards/18-mask.png": "48f98aec15", "cards/18.jpg": "97470e1501", "cards/19-mask.png": "4c7c081bee", "cards/19.jpg": "d6d836523b", "cards/20-mask.png": "977922ef00", "cards/20.jpg": "e7be030a14", "cards/21-mask.png": "7a2f691937", "cards/21.jpg": "3e817004ff", "cards/22-mask.png": "0c99e2b2ae", "cards/22.jpg": "9055cb2b85", "cards/23-mask.png": "77f90df78d", "cards/23.jpg": "f15b55d3bd", "cards/24-mask.png": "30094c75d8", "cards/24.jpg": "72cd649373", "cards/25-mask.png": "c41715ac72", "cards/25.jpg": "1f691965ee", "cards/26-mask.png": "67a49a4fe5", "cards/26.jpg": "4a5936dee5", "cards/27-mask.png": "d0c55b023f", "cards/27.jpg": "fd3f410c1f", "cards/28-mask.png": "688a19e6bb", "cards/28.jpg": "82a1cd9daf", "cards/29-mask.png": "73dae8476e", "cards/29.jpg": "9af8afa081", "cards/30-mask.png": "9476530b30", "cards/30.jpg": "9b9125a426", "cards/31-mask.png": "421724b3d5", "cards/31.jpg": "379658be43", "cards/32-mask.png": "7a274434a0", "cards/32.jpg": "18d058e37f", "cards/33-mask.png": "78ce69e354", "cards/33.jpg": "6632f9a173", "cards/34-mask.png": "b232f18f98", "cards/34.jpg": "2e311a0b55", "cards/35-mask.png": "2397cba5e3", "cards/35.jpg": "d9a021f1b9", "cards/36-mask.png": "f50e257d9a", "cards/36.jpg": "73cddce92c", "cards/37-mask.png": "dbf042f093", "cards/37.jpg": "c09135846f", "cards/38-mask.png": "8f4f962c8e", "cards/38.jpg": "1b71999749", "cards/39-mask.png": "ea7f5efab9", "cards/39.jpg": "dc70005ab1", "cards/40-mask.png": "43e363016f", "cards/40.jpg": "951feae6d5", "cards/41-mask.png": "ce27ae390a", "cards/41.jpg": "0a848e2768", "cards/42-mask.png": "b77bcf9715", "cards/42.jpg": "e9964c0176", "cards/43-mask.png": "11534e078a", "cards/43.jpg": "168cf1e085", "cards/44-mask.png": "95a1339301", "cards/44.jpg": "7d030919a1", "cards/45-mask.png": "afed5dcf14", "cards/45.jpg": "5c0da941da", "css/annonces.css": "9ec613fa76", "css/base.css": "8cdab6dac9", "css/boutons.css": "5c5cbd4469", "css/carte.css": "e787927c3d", "css/collection.css": "d985a2eecc", "css/creer.css": "f39951285a", "css/fenetres.css": "eb13164625", "css/grand-ecran.css": "4ab24cce70", "css/guide.css": "4f4cd370fc", "css/installation.css": "222ce91982", "css/main.css": "6053ec9127", "css/recherche.css": "8018dff4cb", "css/reglages.css": "6bbbac40e3", "css/titre.css": "23245288fa", "favicon-32.png": "351c122029", "favicon.ico": "5cde060410", "icon-192.png": "8cfdb8abcd", "icon-512.png": "c06e9dcd90", "index.html": "d4b12f93bd", "js/accueil/astuces.js": "1ff6e3bd09", "js/accueil/bulle.js": "e35afbb293", "js/accueil/guide.js": "9bdf310777", "js/accueil/hors-ligne.js": "3b1626c9de", "js/accueil/installation.js": "cee2396516", "js/app.js": "77cb5aad7d", "js/donnees/cartes.js": "4342d6ee9d", "js/fenetres/aide.js": "b20e263db7", "js/fenetres/fenetres.js": "b2ef4b5182", "js/fenetres/infos.js": "313055c337", "js/fenetres/recherche.js": "847c861444", "js/fenetres/reglages.js": "4bca1210d9", "js/gestes/capteur.js": "eecf196771", "js/gestes/inclinaison.js": "303916e116", "js/gestes/zoom.js": "69cdaf1b8e", "js/jeu/bandeau.js": "bdbaecb0d6", "js/jeu/collection.js": "052481953e", "js/jeu/etiquette.js": "8d1627a945", "js/jeu/eventail.js": "a54168d8c0", "js/jeu/familles.js": "ff3587a1fb", "js/jeu/navigation.js": "8428065968", "js/jeu/ordre.js": "41b18cb654", "js/jeu/ouverture.js": "b9496e3a64", "js/jeu/reflet-du-jour.js": "b49a5e7cea", "js/jeu/titre.js": "700acf6bb6", "js/noyau/disposition.js": "c3bfca2f35", "js/noyau/dom.js": "9dd0e14cb8", "js/noyau/memoire.js": "432cc28be6", "js/noyau/menus.js": "73408ddedc", "js/noyau/outils.js": "98aa0217f8", "js/noyau/recharge.js": "5290a24a75", "js/noyau/reglages.js": "c0a9f2a3aa", "js/noyau/touches.js": "05776e6936", "js/partage/gif.js": "4cfebe19d4", "js/partage/lien/codeur.js": "3fc1d7db7a", "js/partage/lien/dessin.js": "f210b3a491", "js/partage/lien/lien.js": "4b6eca4129", "js/partage/lien/photo.js": "fc25c73d40", "js/partage/lien/textes.js": "7403bc189f", "js/partage/partage.js": "0e1983f921", "js/partage/recue.js": "2f4c262c06", "js/partage/sauvegarde.js": "53d26d217b", "js/partage/vitrine.js": "fbc5093291", "js/perso/apercu.js": "5e34e18f8d", "js/perso/atelier.js": "e026fc6bc2", "js/perso/base.js": "a26b663e3b", "js/perso/cadre.js": "98ebb7a97a", "js/perso/changements.js": "3c9f477a2f", "js/perso/clavier.js": "b08ad6dca9", "js/perso/familles.js": "4773ccf039", "js/perso/formulaire.js": "48fc5d568a", "js/perso/mes-cartes.js": "6e88df9ac6", "js/perso/modele.js": "c6f1b9847d", "js/perso/modele/carte.js": "b6ce4c6508", "js/perso/modele/couleurs.js": "d4d275d2db", "js/perso/modele/illustration.js": "b1927b796e", "js/perso/modele/styles.js": "db1eb199c7", "js/perso/modele/typographie.js": "1d1b944aa7", "js/perso/noms.js": "bc17498483", "js/perso/photo.js": "a267aec038", "js/perso/textes.js": "5f90fb766f", "js/rendu/boucle.js": "ebe3c56e29", "js/rendu/effets.js": "d8e475a5e3", "js/rendu/programme.js": "570beb4d5f", "js/rendu/shaders.js": "ad823f46bf", "js/rendu/textures.js": "bb0395e388", "js/rendu/tranche.js": "b8c7cd895b", "js/rendu/webgl.js": "db04224d8c", "manifest.webmanifest": "de0dfa68d3", "polices/LICENCE.txt": "73d4fd2a79", "polices/chiffres.woff2": "7edaa94509", "polices/famille.woff2": "97e842bdc3", "polices/texte.woff2": "922c8607cf", "polices/titre.woff2": "def0950a09", "thumbs/04.jpg": "4954a9d648", "thumbs/05.jpg": "a6fba653d6", "thumbs/06.jpg": "78105e414f", "thumbs/07.jpg": "d46faf8c83", "thumbs/08.jpg": "8ba4af7c42", "thumbs/09.jpg": "017187233f", "thumbs/10.jpg": "650c7b47a9", "thumbs/11.jpg": "83287c1260", "thumbs/12.jpg": "975bceb910", "thumbs/13.jpg": "f6d752cc5c", "thumbs/14.jpg": "2dbe4aa3db", "thumbs/15.jpg": "5131f7721c", "thumbs/16.jpg": "984743f650", "thumbs/17.jpg": "f88ea1ea56", "thumbs/18.jpg": "58f74f1fe8", "thumbs/19.jpg": "6a29e48b4d", "thumbs/20.jpg": "0a522c8992", "thumbs/21.jpg": "2b83da8ffc", "thumbs/22.jpg": "76e2b484e7", "thumbs/23.jpg": "d6254b4f75", "thumbs/24.jpg": "2697e6e180", "thumbs/25.jpg": "d2f33c3eb6", "thumbs/26.jpg": "dbc49c2be6", "thumbs/27.jpg": "a96ee0e189", "thumbs/28.jpg": "feadeb5d8a", "thumbs/29.jpg": "9e72c63557", "thumbs/30.jpg": "576be7e380", "thumbs/31.jpg": "8afe4cda1e", "thumbs/32.jpg": "82beb1b172", "thumbs/33.jpg": "f8af8f22f1", "thumbs/34.jpg": "f87f9dd35b", "thumbs/35.jpg": "4b078d72cc", "thumbs/36.jpg": "235144623b", "thumbs/37.jpg": "a0461ef611", "thumbs/38.jpg": "4496bd59fd", "thumbs/39.jpg": "ad03d2aa39", "thumbs/40.jpg": "a7d30c332e", "thumbs/41.jpg": "55cf738b6b", "thumbs/42.jpg": "8a16baca8d", "thumbs/43.jpg": "1f665e1dec", "thumbs/44.jpg": "2d18a620d1", "thumbs/45.jpg": "65c57d8cf9", "./": "d4b12f93bd"};

const empreinte = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await r.arrayBuffer()))]
  .map(o => o.toString(16).padStart(2, '0')).join('').slice(0, 10);

// la page, les styles et le code vont ensemble : s'il en manque un, l'installation échoue, l'ancienne version
// reste en place, et le navigateur réessaiera plus tard. Une image manquante n'empêche rien.
const essentiel = f => f === './' || /\.(html|css|js)$/.test(f);

// un fichier inchangé (même empreinte) est repris de l'ancien cache au lieu d'être retéléchargé
async function range(cache, f) {
  if (await cache.match(f)) return;
  const attendue = EMPREINTES[f];
  const ancien = await caches.match(f);
  if (ancien && await empreinte(ancien.clone()) === attendue) return cache.put(f, ancien);
  // l'empreinte dans l'adresse évite l'ancien fichier d'un cache intermédiaire ; celui de GitHub n'en tient pas
  // compte et peut le servir encore dix minutes, d'où la vérification
  const r = await fetch(`${f}?v=${attendue}`, { cache: 'reload' });
  if (!r.ok) throw new Error(`${f} : ${r.status}`);
  if (await empreinte(r.clone()) !== attendue) throw new Error(`${f} : mauvaise version`);
  await cache.put(f, r);
}

// le réseau d'un téléphone a des trous : trois essais pour un fichier essentiel. Une image ratée sera
// redemandée par la page (voir js/accueil/hors-ligne.js)
async function insiste(cache, f, essai = 1) {
  try {
    await range(cache, f);
  } catch (err) {
    if (!essentiel(f)) return;
    if (essai === 3) throw err;
    await new Promise(ok => setTimeout(ok, 1500 * essai));
    await insiste(cache, f, essai + 1);
  }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // par petits lots, les fichiers essentiels d'abord
    const liste = [...FILES.filter(essentiel), ...FILES.filter(f => !essentiel(f))];
    for (let i = 0; i < liste.length; i += 6) {
      await Promise.all(liste.slice(i, i + 6).map(f => insiste(cache, f)));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // la liste sert seulement à vérifier le cache : le service worker la connaît déjà, pas besoin du réseau
  if (req.url.endsWith('sw-files.json')) { e.respondWith(new Response(JSON.stringify(FILES), { headers: { 'Content-Type': 'application/json' } })); return; }
  e.respondWith(
    caches.open(VERSION).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./') : null);
      if (hit) return hit;
      // une image ratée à l'installation : vérifiée et rangée maintenant
      const f = decodeURI(new URL(req.url).pathname).slice(new URL('./', location).pathname.length);
      if (EMPREINTES[f]) {
        try {
          await range(c, f);
          return await c.match(f);
        } catch {}
      }
      return fetch(req).catch(() => Response.error());
    })
  );
});
