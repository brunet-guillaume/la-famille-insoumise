# Jeu des 7 Familles Insoumises

Adaptation numérique **non officielle** du jeu des 7 familles de la France insoumise : 42 cartes holographiques à pencher du doigt, une main en éventail pour retrouver la bonne carte à table, et un mode hors-ligne pour les repas sans réseau.

**Démo :** https://lfi.umebrunet.fr
**Kit officiel, arguments à jour et version imprimable :** https://melenchon2027.fr/7familles

> Projet bénévole, réalisé par un militant. Il n'est ni produit ni validé par la France insoumise.

## Fonctionnalités

- **Cartes holographiques en WebGL** : foil doré, holo arc-en-ciel, fond « cosmos brossé », pastille en glace craquelée, relief de l'encre et reflet, calculés par un shader à partir de masques propres à chaque carte.
- **Main en éventail** façon tarot et Dock du Mac : on parcourt les cartes du doigt et on tape pour jouer une carte.
- **Geste** : on penche la carte au doigt, on tape pour la retourner, on pince pour zoomer.
- **Recherche** : on tape un mot entendu à table, l'app trouve les cartes qui en parlent, jusque dans les arguments.
- **Carte du jour** : la même pour tout le monde, calculée avec la date.
- **Partage** : chaque carte part en image, en GIF animé, ou par un lien court qui s'ouvre directement dessus.
- **Fenêtre i** : l'idée reçue et les arguments de la carte en grand.
- **Ma collection** : on marque les cartes jouées. Une famille complète passe du doré à l'holo arc-en-ciel.
- **Crée ta carte** : famille existante ou inventée, arguments, dessin au doigt et photo transformée en illustration. Les cartes restent sur l'appareil et portent la mention « Carte perso ». Leur lien de partage contient toute la carte, sans serveur.
- **Réglages** : familles affichées dans la main, place des cartes perso, reflets qui suivent l'inclinaison du téléphone, effets allégés, moins d'animations, sauvegarde et restauration dans un fichier.
- **Hors-ligne et installable** sur l'écran d'accueil (iPhone et Android). Les mises à jour se font toutes seules.

Tout tient dans une seule page (`site/index.html`), sans framework ni étape de compilation.

## Structure

```
site/          l'app telle qu'elle est publiée (GitHub Pages sert ce dossier)
  index.html   page, styles, shader WebGL et logique du jeu
  sw.js        service worker (mode hors-ligne et mises à jour)
  cards/       cartes en haute définition + masques des effets
  thumbs/      miniatures pour la main
  polices/     polices de « Crée ta carte », réduites aux caractères utiles
outils/
  maj_contenu.py   régénère cartes, masques, textes et cache depuis le PDF du kit
  bilan.py         planche, avant/après et textes modifiés, à relire avant de publier
docker/        variante auto-hébergée (nginx), facultative
```

## Signaler une mise à jour du kit

Le kit officiel a changé ? Dans l'app, le bouton « Signaler une mise à jour du kit » (aide et fenêtre i) prépare un mail, avec le nom de la carte affichée. Avec un compte GitHub, on peut aussi remplir [ce formulaire](https://github.com/brunet-guillaume/la-famille-insoumise/issues/new?template=maj-kit.yml).

## Mettre à jour le contenu depuis un nouveau PDF du kit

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

Le script découpe les pages 4 à 45 (cartes) et 48 (dos), calcule les masques, extrait le nom, l'idée reçue et les arguments de chaque carte, puis met à jour `site/index.html` et la version du cache hors-ligne. Seules les cartes vraiment modifiées sont remplacées, et le dossier `bilan/` montre ce qui a changé. Si la mise en page du kit change, ajuste les constantes en haut du script.

Après une modification du code seulement :

```sh
python3 outils/maj_contenu.py --version
```

Sans cette étape, les apps déjà installées garderaient l'ancienne version en cache.

## Publier

Le workflow `.github/workflows/pages.yml` publie `site/` sur GitHub Pages à chaque push sur `main`. Dans **Settings → Pages**, choisis **Source : GitHub Actions**.

Pour un domaine personnalisé, modifie `site/CNAME`, ajoute un enregistrement DNS `CNAME` vers `<utilisateur>.github.io`, puis renseigne le domaine dans **Settings → Pages**. Pour la variante auto-hébergée, voir `docker/`.

## Droits

- **Code** (HTML, CSS, JavaScript, shaders, scripts) : licence MIT, voir `LICENSE`.
- **Polices** de « Crée ta carte » (Anybody et Archivo) : licence SIL Open Font License, voir `site/polices/LICENCE.txt`.
- **Contenu du jeu** (illustrations, textes des cartes, logos, visuels) : © La France insoumise. Il est repris ici d'après le kit « 7 familles », diffusé par le mouvement pour être partagé, et n'est pas couvert par la licence MIT. Il sera retiré sur simple demande de la France insoumise.

La France insoumise est libre de reprendre, modifier ou héberger ce projet.
