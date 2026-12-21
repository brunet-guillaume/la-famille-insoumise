<p align="center">
  <a href="https://lfi.umebrunet.fr"><img src="site/og.jpg" alt="Jeu des 7 Familles Insoumises : 42 cartes pour répondre aux idées reçues pendant les fêtes" width="100%"></a>
</p>

<p align="center">
  <b><a href="https://lfi.umebrunet.fr">Jouer : lfi.umebrunet.fr</a></b>
  &nbsp;·&nbsp; <a href="https://melenchon2027.fr/7familles">Kit officiel à imprimer</a>
  &nbsp;·&nbsp; <a href="#signaler-une-erreur-proposer-une-idée">Signaler une erreur</a>
</p>

Le kit « 7 familles » de la France insoumise, sur ton téléphone. Ton oncle dit qu'on n'a jamais essayé le RN ? Cherche sa carte, lis les arguments, et pose le téléphone sur la table. Une fois la page ouverte, tout marche même sans réseau.

> [!NOTE]
> Projet bénévole, réalisé par un militant. Il n'est ni produit ni validé par la France insoumise. Le [kit officiel](https://melenchon2027.fr/7familles) reste la référence : arguments à jour et version imprimable.

<p align="center">
  <img src="docs/jeu.webp" alt="Une carte holographique au centre, la main en éventail en bas" width="24%">
  <img src="docs/recherche.webp" alt="La recherche : le mot « hôpital » trouve 7 cartes" width="24%">
  <img src="docs/collection.webp" alt="La collection : les familles complètes et celles à finir" width="24%">
  <img src="docs/creation.webp" alt="Crée ta carte : le dessin au doigt et l'aperçu" width="24%">
</p>

## Ce qu'on peut faire

- **Trouver la bonne carte à table.** Une main en éventail à parcourir du doigt, et une recherche qui va jusque dans les arguments : tape « hôpital » ou « RN », les cartes qui répondent sortent.
- **Jouer avec les cartes.** Elles se penchent, se retournent et se zooment. Chaque jour, une carte différente est mise en avant, la même pour tout le monde.
- **Compléter sa collection.** On marque les cartes jouées. Une famille complète passe du doré à l'arc-en-ciel.
- **Créer ses propres cartes.** Une famille existante ou inventée, jusqu'à quatre arguments, un dessin au doigt ou une photo transformée en illustration. Elles portent toujours la mention « Carte perso ».
- **Partager.** Chaque carte part en image, en GIF animé ou par un lien. Le lien d'une carte perso contient toute la carte, photo comprise : rien ne passe par un serveur.
- **S'en servir partout.** L'app s'installe sur l'écran d'accueil (iPhone et Android), marche hors-ligne et se met à jour toute seule.

Pas de compte, pas de cookie, pas de mesure d'audience : tes cartes et ta collection restent sur ton appareil.

## Signaler une erreur, proposer une idée

- **Le kit officiel a changé, ou une carte contient une erreur ?** Dans l'app, « Signaler une mise à jour du kit » (aide et fenêtre i) prépare un mail. Avec un compte GitHub, il y a aussi [ce formulaire](https://github.com/brunet-guillaume/la-famille-insoumise/issues/new?template=maj-kit.yml).
- **Une idée, un bug ?** Ouvre une [issue](https://github.com/brunet-guillaume/la-famille-insoumise/issues/new), même en deux lignes.
- **Envie de toucher au code ?** La suite est pour toi.

## Comment une carte devient holographique

<table align="center">
  <tr>
    <td align="center"><img src="docs/carte-1.webp" alt="La carte du kit, telle quelle" width="210"></td>
    <td align="center"><img src="docs/carte-2.webp" alt="Son masque : fond rouge, pastille verte, illustration bleue" width="210"></td>
    <td align="center"><img src="docs/carte-3.webp" alt="La carte dans l'app, avec ses reflets" width="210"></td>
    <td align="center"><img src="docs/carte.gif" alt="Le GIF fabriqué par l'app" width="222"></td>
  </tr>
  <tr>
    <td align="center">la carte du kit</td>
    <td align="center">son masque</td>
    <td align="center">dans l'app</td>
    <td align="center">le GIF à partager</td>
  </tr>
</table>

Pour chaque carte, un script repère trois zones dans l'image du kit : le fond (rouge), la pastille du numéro (vert) et l'illustration (bleu). La carte graphique du téléphone dessine ensuite un reflet différent sur chaque zone, selon l'inclinaison : poussière d'étoiles sur le fond, glace craquelée sur la pastille, bandes irisées sur l'illustration. Les textes restent nets. Tout se passe dans [`site/js/rendu/shaders.js`](site/js/rendu/shaders.js).

## Lancer le projet

Ni framework, ni dépendance, ni compilation : du HTML, du CSS et du JavaScript que le navigateur lit directement. Il faut juste un petit serveur local.

```sh
git clone https://github.com/brunet-guillaume/la-famille-insoumise.git
cd la-famille-insoumise/site
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000. Une fois la page visitée, elle est gardée en mémoire pour le hors-ligne : pendant que tu modifies le code, coche **Bypass for network** (onglet *Application → Service workers* des outils de Chrome).

### Où trouver quoi

```
site/                l'app, telle qu'elle est publiée
├─ index.html        la page : boutons, fenêtres, textes
├─ css/              un fichier par partie de l'écran
├─ js/
│  ├─ app.js         le point de départ : lance tout, dans l'ordre
│  ├─ donnees/       les 42 cartes : noms, idées reçues, arguments
│  ├─ jeu/           la main, la carte affichée, la collection, la carte du jour
│  ├─ gestes/        pencher, retourner, zoomer
│  ├─ rendu/         les reflets (WebGL)
│  ├─ fenetres/      arguments, recherche, réglages, aide
│  ├─ accueil/       premiers gestes, astuces, installation, hors-ligne
│  ├─ perso/         « Crée ta carte » : formulaire, dessin, photo, rangement
│  ├─ partage/       image, GIF, lien, sauvegarde
│  └─ noyau/         ce dont tout le reste se sert
├─ cards/            les cartes en grand et leurs masques
├─ thumbs/           les miniatures de la main
├─ polices/          polices libres de « Crée ta carte »
└─ sw.js             le mode hors-ligne et les mises à jour
outils/              régénère les cartes depuis le PDF du kit
docker/              pour héberger l'app soi-même (facultatif)
```

Chaque fichier commence par une phrase qui dit à quoi il sert. Le code est en français.

### Proposer une modification

1. Modifie les fichiers de `site/`.
2. Depuis la racine du dépôt, lance `python3 outils/maj_contenu.py --version`. Sans cette étape, les apps déjà installées ne verraient pas la mise à jour.
3. Ouvre une pull request, avec une capture si ça se voit à l'écran.

> [!IMPORTANT]
> Les liens de cartes perso déjà envoyés doivent rester lisibles. Le code de `site/js/partage/lien/` est donc figé : lis l'en-tête de [`lien.js`](site/js/partage/lien/lien.js) avant d'y toucher.

## Pour l'entretien du site

<details>
<summary><b>Mettre les cartes à jour depuis un nouveau PDF du kit</b></summary>

### À distance, depuis un téléphone

1. Télécharge le PDF sur le site du kit officiel.
2. Ouvre une issue dans ce dépôt, glisses-y le PDF et ajoute l'étiquette `regen`.
3. Quelques minutes plus tard, une réponse dans l'issue donne le lien d'une pull request : planche des 42 cartes avec leurs masques, avant/après, textes modifiés et avertissements. Si rien n'a changé, la réponse le dit.
4. Relis, puis fusionne : le site se met à jour. Pour relancer, remets l'étiquette.

Seul le propriétaire du dépôt peut lancer la régénération. Elle se lance aussi à la main dans **Actions → Régénérer les cartes**, avec l'adresse du PDF. Il faut autoriser une fois GitHub Actions à créer des pull requests (**Settings → Actions → General**).

### Sur un ordinateur

```sh
# macOS
brew install poppler
pip3 install opencv-python numpy pillow

python3 outils/maj_contenu.py chemin/vers/Kit_7_familles.pdf --bilan bilan
```

Le script découpe les pages 4 à 45 (cartes) et 48 (dos), calcule les masques, extrait le nom, l'idée reçue et les arguments de chaque carte, puis met à jour `site/js/donnees/cartes.js` et la version du cache hors-ligne. Seules les cartes vraiment modifiées sont remplacées, et le dossier `bilan/` montre ce qui a changé. Si la mise en page du kit change, ajuste les constantes en haut du script.

</details>

<details>
<summary><b>Publier</b></summary>

Le workflow `.github/workflows/pages.yml` publie `site/` sur GitHub Pages à chaque push sur `main`. Dans **Settings → Pages**, choisis **Source : GitHub Actions**.

Pour un domaine personnalisé, modifie `site/CNAME`, ajoute un enregistrement DNS `CNAME` vers `<utilisateur>.github.io`, puis renseigne le domaine dans **Settings → Pages**. Pour héberger l'app soi-même, voir `docker/`.

</details>

## Droits

- **Code** (HTML, CSS, JavaScript, shaders, scripts) : licence MIT, voir [`LICENSE`](LICENSE).
- **Polices** de « Crée ta carte » (Anybody et Archivo) : licence SIL Open Font License, voir [`site/polices/LICENCE.txt`](site/polices/LICENCE.txt).
- **Textes du jeu** (idées reçues, arguments, noms des cartes) : La France insoumise, sous licence [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr), selon les [mentions légales](https://lafranceinsoumise.fr/mentions-legales/) de son site. Ils sont repris du kit « 7 familles » et mis en forme pour le téléphone. Pour les réutiliser : citer La France insoumise, pas d'usage commercial, même licence.
- **Illustrations, logos et visuels du jeu** : © La France insoumise.

Le contenu du jeu n'est pas couvert par la licence MIT. Il sera retiré sur simple demande de la France insoumise.

La France insoumise est libre de reprendre, modifier ou héberger ce projet.
