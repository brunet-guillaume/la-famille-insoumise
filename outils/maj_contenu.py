#!/usr/bin/env python3
"""
Régénère le contenu de l'app à partir du PDF du kit « 7 familles ».

    python3 outils/maj_contenu.py chemin/vers/kit.pdf      # cartes + textes + cache
    python3 outils/maj_contenu.py --version                 # seulement la version du cache
                                                           # (après une modif de code)
    python3 outils/maj_contenu.py kit.pdf --bilan dossier   # en plus : bilan des changements
                                                           # (bilan.md, planche.jpg, avant-apres.jpg)

Sur GitHub, .github/workflows/regen.yml fait la même chose à distance et ouvre une pull request.

Ce que fait le script :
  1. découpe les pages-cartes du PDF en images haute définition (site/cards/NN.jpg)
     et en miniatures pour la main (site/thumbs/NN.jpg) ;
  2. calcule pour chaque carte un masque (site/cards/NN-mask.png) qui dit au shader
     où poser chaque effet : R = fond extérieur, G = pastille du numéro, B = illustration ;
  3. extrait le nom, l'idée reçue et les arguments de chaque carte ;
  4. réécrit les données CARDS / TEXTS dans site/index.html ;
  5. met à jour la liste des fichiers en cache, leurs empreintes et la version du service
     worker, pour que les apps déjà installées se mettent à jour toutes seules.

Une image quasi identique à celle du dépôt n'est pas remplacée : d'une machine à l'autre, le
rendu du PDF varie de quelques nuances, et toutes les apps retéléchargeraient tout pour rien.

Dépendances : poppler (pdftoppm, pdftotext), Python 3 avec opencv-python, numpy, pillow.
    macOS : brew install poppler && pip3 install opencv-python numpy pillow
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile
from xml.etree import ElementTree as ET

ICI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(ICI, '..', 'site'))

# Mise en page du kit (décembre 2026) : 7 familles de 6 cartes, pages 4 à 45, dos page 48.
PREMIERE_CARTE, DERNIERE_CARTE, PAGE_DOS = 4, 45, 48
CARTES_PAR_FAMILLE = 6
FAMILLES = ['Les dégoûtés', '« En même temps »', '« Oui, mais… »',
            'Se fait du souci pour les plus riches', 'Accro aux TikToks de Bardella',
            'Regarde trop la télé', 'Ne parle pas de politique']
COULEURS = ['#63b83c', '#4f40a1', '#f68132', '#fbcf17', '#4ac0c6', '#3755ae', '#c5167d']
# Pastille du numéro (en pixels, rendu à 300 dpi) : centre et rayon
PASTILLE = (645, 127, 111.5)
TAILLE_CARTE = (1241, 1749)
TAILLE_MINIATURE = (240, 338)
PAGES_DU_KIT = 48

# Écart (0 à 255) à partir duquel une petite zone de la carte est considérée comme modifiée.
# Mesuré sur le kit : d'une machine à l'autre, 3,5 au plus en gris et 10 en couleur ; une virgule ajoutée donne 44.
SEUIL_GRIS, SEUIL_COULEUR = 12, 25
# Part de la carte couverte par chaque masque, en % : au-delà, le masque est sans doute raté.
# Les 42 cartes de décembre 2026 vont de 13,6 à 35,4 (illustration), 0,50 à 0,59 (pastille) et 16,5 à 19,4 (fond).
AIRES = {'illustration': (12, 37), 'pastille': (0.45, 0.65), 'fond': (15.5, 20.5)}
ARGUMENTS = (3, 4)

# Fichiers qui changent d'une version à l'autre : toujours retéléchargés par le service worker
MUTABLES = ['./', 'index.html', 'manifest.webmanifest', 'apple-touch-icon.png',
            'icon-192.png', 'icon-512.png', 'favicon.ico', 'favicon-32.png']


def run(*cmd):
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


# ---------------------------------------------------------------- images et masques
def meme_image(a, b):
    """Vrai si deux rendus ne diffèrent que par le bruit (compression, lissage), même dans la zone la plus différente."""
    import cv2
    if a is None or b is None or a.shape != b.shape:
        return False
    a, b = (cv2.GaussianBlur(i, (5, 5), 0) for i in (a, b))
    h, w = a.shape[:2]
    pire = lambda d, n: cv2.resize(d.astype('float32'), (w // n, h // n), interpolation=cv2.INTER_AREA).max()
    gris = cv2.absdiff(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.cvtColor(b, cv2.COLOR_BGR2GRAY))
    return pire(gris, 12) < SEUIL_GRIS and pire(cv2.absdiff(a, b).max(axis=2), 24) < SEUIL_COULEUR


def images(pdf, tmp, tout=False):
    """Met à jour les images modifiées. Renvoie {page: ancienne image} et les avertissements sur les masques."""
    import cv2, numpy as np
    from PIL import Image
    modifiees, avertissements = {}, []
    run('pdftoppm', '-f', str(PREMIERE_CARTE), '-l', str(DERNIERE_CARTE), '-r', '300', '-png', pdf, f'{tmp}/p')
    run('pdftoppm', '-f', str(PAGE_DOS), '-l', str(PAGE_DOS), '-r', '300', '-png', pdf, f'{tmp}/dos')
    os.makedirs(f'{SITE}/cards', exist_ok=True)
    os.makedirs(f'{SITE}/thumbs', exist_ok=True)
    cx, cy, R = PASTILLE
    for p in range(PREMIERE_CARTE, DERNIERE_CARTE + 1):
        src = next(f for f in os.listdir(tmp) if f.startswith('p-') and int(f[2:-4]) == p)
        im = cv2.imread(f'{tmp}/{src}')
        h, w = im.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w]

        # fond extérieur : remplissage depuis le coin, s'arrête aux contours noirs des encadrés
        m = np.zeros((h + 2, w + 2), np.uint8)
        cv2.floodFill(im.copy(), m, (8, 8), 0, (28,) * 3, (28,) * 3, cv2.FLOODFILL_MASK_ONLY | 8 | (255 << 8))
        fond = m[1:-1, 1:-1]

        # pastille : couleur dominante de l'anneau, puis tout ce qui a cette couleur dans le cercle
        r2 = (xx - cx) ** 2 + (yy - cy) ** 2
        anneau = (r2 > 88 ** 2) & (r2 < 100 ** 2)
        px = im[anneau].reshape(-1, 3).astype(int)
        px = px[px.mean(1) > 50]
        couleur = np.median(px, 0)
        d = np.linalg.norm(im.astype(int) - couleur, axis=2)
        pastille = ((d < 45) & (r2 < R ** 2) & (fond == 0)).astype(np.uint8) * 255

        # illustration : on remplit le fond clair du grand cadre, le plus gros bloc restant est le dessin
        m2 = np.zeros((h + 2, w + 2), np.uint8)
        cv2.floodFill(im.copy(), m2, (int(0.075 * w), int(0.90 * h)), 0, (14,) * 3, (14,) * 3,
                      cv2.FLOODFILL_MASK_ONLY | 8 | (255 << 8))
        clair = m2[1:-1, 1:-1]
        ys, xs = np.where(clair > 0)
        dedans = np.zeros_like(clair)
        dedans[ys.min():ys.max(), xs.min():xs.max()] = 255
        reste = ((clair == 0) & (dedans > 0)).astype(np.uint8) * 255
        n, lab, st, _ = cv2.connectedComponentsWithStats(reste, 8)
        k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        cnts, _ = cv2.findContours((lab == k).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        illus = np.zeros_like(clair)
        cv2.drawContours(illus, cnts, -1, 255, -1)

        flou = lambda a: cv2.GaussianBlur(a, (3, 3), 0)
        for nom, m3 in (('illustration', illus), ('pastille', pastille), ('fond', fond)):
            aire, (mini, maxi) = (m3 > 127).mean() * 100, AIRES[nom]
            if not mini <= aire <= maxi:
                avertissements.append(f'Page {p} : masque « {nom} » anormal, {aire:.2f} % de la carte au lieu de {mini} à {maxi} %'.replace('.', ','))

        ancienne = cv2.imread(f'{SITE}/cards/{p:02d}.jpg')
        complet = all(os.path.exists(f'{SITE}/{x}') for x in (f'cards/{p:02d}-mask.png', f'thumbs/{p:02d}.jpg'))
        if complet and not tout and meme_image(ancienne, im):
            print(f'  carte page {p} : inchangée')
            continue
        modifiees[p] = ancienne
        # ordre BGR d'OpenCV : B = illustration, G = pastille, R = fond
        cv2.imwrite(f'{SITE}/cards/{p:02d}-mask.png', np.dstack([flou(illus), flou(pastille), flou(fond)]))
        cv2.imwrite(f'{SITE}/cards/{p:02d}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 82])
        cv2.imwrite(f'{SITE}/thumbs/{p:02d}.jpg', cv2.resize(im, TAILLE_MINIATURE, interpolation=cv2.INTER_AREA),
                    [cv2.IMWRITE_JPEG_QUALITY, 80])
        print(f'  carte page {p} : MODIFIÉE')

    dos = next(f for f in os.listdir(tmp) if f.startswith('dos-'))
    neuf, ancien = Image.open(f'{tmp}/{dos}').convert('RGB').resize(TAILLE_CARTE), cv2.imread(f'{SITE}/back.jpg')
    if not tout and meme_image(ancien, cv2.cvtColor(np.array(neuf), cv2.COLOR_RGB2BGR)):
        print('  dos : inchangé')
    else:
        modifiees[PAGE_DOS] = ancien
        neuf.save(f'{SITE}/back.jpg', quality=84)
        print('  dos : MODIFIÉ')
    return modifiees, avertissements


# ---------------------------------------------------------------- textes
def textes(pdf):
    xml = run('pdftotext', '-f', str(PREMIERE_CARTE), '-l', str(DERNIERE_CARTE), '-bbox-layout', pdf, '-')
    xml = xml[xml.index('<doc>'):xml.index('</doc>') + 6]
    root = ET.fromstring(xml.replace('&', '&amp;').replace('&amp;amp;', '&amp;'))

    def joindre(lignes):
        out = ''
        for l in lignes:
            if out.endswith('-') and l[:1].islower():
                out = out[:-1] + l          # césure en fin de ligne
            elif out:
                out += ' ' + l
            else:
                out = l
        out = re.sub(r'\s+', ' ', out).strip()
        return re.sub(r'(\d) (e|er|ème|re)\b', r'\1\2', out)   # « 4 e » → « 4e » (exposants)

    cartes, txt = [], []
    pages = [p for p in root.iter() if p.tag.endswith('page')]
    for i, page in enumerate(pages):
        blocs = []
        for b in page.iter():
            if not b.tag.endswith('block'):
                continue
            lignes = [' '.join(w.text for w in l.iter() if w.tag.endswith('word')) for l in b if l.tag.endswith('line')]
            blocs.append((float(b.get('yMin')), float(b.get('xMin')), lignes))
        blocs.sort()
        # le nom est le premier bloc à gauche, en haut de la carte (la famille est à droite)
        haut_gauche = [ls for y, x, ls in blocs if y < 50 and x < 60]
        nom = re.sub(r'\s*\d+\s*$', '', ' '.join(haut_gauche[0])).strip().title() if haut_gauche else ''
        idee = joindre([l for y, x, ls in blocs if 55 < y < 120 and x < 60 for l in ls])
        if not nom or not idee:
            sys.exit(f'Page {PREMIERE_CARTE + i} : nom ou idée reçue introuvable. La mise en page du kit a sans doute changé, '
                     'ajuste les constantes en haut de outils/maj_contenu.py.')
        args = [joindre(ls) for y, x, ls in blocs if y > 140 and 40 < x < 70]
        f = i // CARTES_PAR_FAMILLE
        cartes.append({'p': PREMIERE_CARTE + i, 'n': nom, 'f': FAMILLES[f]})
        txt.append({'num': i % CARTES_PAR_FAMILLE + 1, 'idea': idee, 'args': args, 'c': COULEURS[f]})
        print(f'  {nom} ({FAMILLES[f]}) : {len(args)} arguments')
    return cartes, txt


def lire_donnees():
    """Les cartes et textes actuellement dans index.html."""
    t = open(f'{SITE}/index.html', encoding='utf-8').read()
    return [json.loads(re.search(rf'^  const {nom} = (\[.*\]);', t, re.M)[1]) for nom in ('CARDS', 'TEXTS')]


def ecrire_donnees(cartes, txt):
    path = f'{SITE}/index.html'
    t = open(path, encoding='utf-8').read()
    lignes = t.split('\n')
    for nom, val in (('CARDS', cartes), ('TEXTS', txt)):
        debut = f'  const {nom} = '
        idx = [i for i, l in enumerate(lignes) if l.startswith(debut)]
        if len(idx) != 1:
            sys.exit(f'Impossible de trouver « const {nom} = » dans index.html')
        l = lignes[idx[0]]
        fin = l[l.rindex('];') + 2:]   # garde le commentaire éventuel après le tableau
        lignes[idx[0]] = debut + json.dumps(val, ensure_ascii=False) + ';' + fin
    t = '\n'.join(lignes)
    open(path, 'w', encoding='utf-8').write(t)


# ---------------------------------------------------------------- cache hors-ligne
def version_cache():
    fichiers = ['./'] + sorted(
        os.path.relpath(os.path.join(r, f), SITE).replace(os.sep, '/')
        for r, _, fs in os.walk(SITE) for f in fs
        if f not in ('sw.js', 'sw-files.json', 'og.jpg', 'CNAME', '.nojekyll', '.DS_Store'))
    h, empreintes = hashlib.sha1(), {}
    for f in fichiers[1:]:
        octets = open(f'{SITE}/{f}', 'rb').read()
        h.update(octets)
        if f not in MUTABLES:
            empreintes[f] = hashlib.sha1(octets).hexdigest()[:10]
    json.dump(fichiers, open(f'{SITE}/sw-files.json', 'w'))
    sw = open(f'{SITE}/sw.js', encoding='utf-8').read()
    sw = re.sub(r"const VERSION = 'cartes-[0-9a-z]+';", f"const VERSION = 'cartes-{h.hexdigest()[:10]}';", sw)
    sw = re.sub(r'const FILES = \[.*?\];', 'const FILES = ' + json.dumps(fichiers) + ';', sw, flags=re.S)
    sw = re.sub(r'const MUTABLE = \[.*?\];', 'const MUTABLE = ' + json.dumps(MUTABLES).replace('","', '", "') + ';', sw, flags=re.S)
    sw = re.sub(r'const EMPREINTES = \{.*?\};', 'const EMPREINTES = ' + json.dumps(empreintes) + ';', sw, flags=re.S)
    open(f'{SITE}/sw.js', 'w', encoding='utf-8').write(sw)
    print(f'  {len(fichiers)} fichiers en cache, version cartes-{h.hexdigest()[:10]}')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pdf', nargs='?', help='PDF du kit « 7 familles »')
    ap.add_argument('--version', action='store_true', help='mettre à jour seulement la version du cache')
    ap.add_argument('--bilan', metavar='DOSSIER', help='écrire dans ce dossier un bilan des changements')
    ap.add_argument('--tout', action='store_true', help='réécrire toutes les images, même inchangées (après une modif des masques)')
    a = ap.parse_args()
    if a.version:
        print('Cache hors-ligne…')
        version_cache()
        print('Terminé.')
        return
    if not a.pdf:
        ap.error('indique le PDF du kit, ou --version')
    for outil in ('pdftoppm', 'pdftotext', 'pdfinfo'):
        if not shutil.which(outil):
            sys.exit(f'{outil} introuvable : installe poppler (macOS : brew install poppler)')
    pages = int(re.search(r'^Pages:\s+(\d+)', run('pdfinfo', a.pdf), re.M)[1])
    if pages != PAGES_DU_KIT:
        sys.exit(f'Ce PDF a {pages} pages au lieu de {PAGES_DU_KIT} : ce n\'est pas le bon fichier, ou le kit a changé de mise en page. '
                 'Dans ce cas, ajuste les constantes en haut de outils/maj_contenu.py.')
    avant = lire_donnees()
    print('Textes…')
    apres = textes(a.pdf)            # en premier : si la mise en page a changé, on s'arrête avant de toucher aux images
    with tempfile.TemporaryDirectory() as tmp:
        print('Images et masques…')
        modifiees, avertissements = images(a.pdf, tmp, a.tout)
    ecrire_donnees(*apres)
    for c, x in zip(*apres):
        if len(x['args']) not in ARGUMENTS:
            avertissements.append(f"Page {c['p']}, {c['n']} ({c['f']}) : {len(x['args'])} argument(s) au lieu de {' ou '.join(map(str, ARGUMENTS))}")
    print('Cache hors-ligne…')
    version_cache()
    for x in avertissements:
        print('  ATTENTION', x)
    if a.bilan:
        import bilan
        n, m = bilan.ecrire(a.bilan, SITE, range(PREMIERE_CARTE, DERNIERE_CARTE + 1), modifiees, avant, apres, avertissements)
        print(f'Bilan : {n} image(s) et {m} texte(s) modifiés, voir {a.bilan}/bilan.md')
    print('Terminé.')


if __name__ == '__main__':
    main()
