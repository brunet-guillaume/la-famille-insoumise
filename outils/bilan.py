"""
Bilan d'une régénération, à relire avant de publier (appelé par maj_contenu.py --bilan) :
  planche.jpg      les 42 cartes avec leurs masques en surimpression, cartes modifiées encadrées
  avant-apres.jpg  les cartes modifiées, ancienne et nouvelle version côte à côte
  bilan.md         résumé, avertissements et textes modifiés
"""
import difflib, os
import cv2, numpy as np

MAX_AVANT_APRES = 12
MAX_TEXTE = 45000      # une pull request GitHub accepte 65 536 caractères


def _surimpression(carte, masque, taille):
    """Fond en rouge, pastille en vert, illustration en bleu : les mêmes couleurs que dans le fichier du masque."""
    c = cv2.resize(carte, taille, interpolation=cv2.INTER_AREA).astype(float)
    m = cv2.resize(masque, taille, interpolation=cv2.INTER_AREA).astype(float)
    a = m.max(axis=2, keepdims=True) / 255 * 0.5
    return (c * (1 - a) + m * a).astype(np.uint8)


def _legende(img, texte, couleur=(235, 235, 235)):
    bande = np.full((30, img.shape[1], 3), 24, np.uint8)
    cv2.putText(bande, texte, (6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.55, couleur, 1, cv2.LINE_AA)
    return np.vstack([bande, img])


def planche(site, pages, modifiees, dossier, colonnes=6, taille=(240, 338)):
    cases = []
    for p in pages:
        v = _surimpression(cv2.imread(f'{site}/cards/{p:02d}.jpg'), cv2.imread(f'{site}/cards/{p:02d}-mask.png'), taille)
        change = p in modifiees
        if change:
            cv2.rectangle(v, (2, 2), (taille[0] - 3, taille[1] - 3), (0, 190, 255), 5)
        v = _legende(v, f'page {p}' + (' : modifiee' if change else ''), (0, 190, 255) if change else (170, 170, 170))
        cases.append(cv2.copyMakeBorder(v, 5, 5, 5, 5, cv2.BORDER_CONSTANT, value=(24, 24, 24)))
    while len(cases) % colonnes:
        cases.append(np.full_like(cases[0], 24))
    lignes = [np.hstack(cases[i:i + colonnes]) for i in range(0, len(cases), colonnes)]
    cv2.imwrite(f'{dossier}/planche.jpg', np.vstack(lignes), [cv2.IMWRITE_JPEG_QUALITY, 82])


def avant_apres(site, modifiees, dossier, taille=(500, 705)):
    """modifiees : {page: ancienne image, ou None si la carte n'existait pas}. 48 désigne le dos."""
    lignes = []
    for p, avant in list(modifiees.items())[:MAX_AVANT_APRES]:
        apres = cv2.imread(f'{site}/cards/{p:02d}.jpg' if os.path.exists(f'{site}/cards/{p:02d}.jpg') else f'{site}/back.jpg')
        paire = [np.full((taille[1], taille[0], 3), 40, np.uint8) if i is None else cv2.resize(i, taille, interpolation=cv2.INTER_AREA)
                 for i in (avant, apres)]
        lignes.append(np.hstack([cv2.copyMakeBorder(_legende(i, f'page {p} : {nom}'), 6, 6, 6, 6, cv2.BORDER_CONSTANT, value=(24, 24, 24))
                                 for i, nom in zip(paire, ('avant', 'apres'))]))
    if lignes:
        cv2.imwrite(f'{dossier}/avant-apres.jpg', np.vstack(lignes), [cv2.IMWRITE_JPEG_QUALITY, 84])


def _lignes(carte, texte):
    return [f"Nom : {carte['n']}", f"Idée reçue : {texte['idea']}"] + [f'Argument {i} : {a}' for i, a in enumerate(texte['args'], 1)]


def textes_modifies(avant, apres):
    """Liste de (titre de la carte, lignes « diff ») pour les cartes dont le texte a changé."""
    anciens = {c['p']: _lignes(c, t) for c, t in zip(*avant)}
    out = []
    for c, t in zip(*apres):
        a, b = anciens.get(c['p'], []), _lignes(c, t)
        if a != b:
            d = [l for l in difflib.ndiff(a, b) if l[0] in '+-']
            out.append((f"{c['n']} ({c['f']}, page {c['p']})", d))
    return out


def ecrire(dossier, site, pages, modifiees, avant, apres, avertissements):
    os.makedirs(dossier, exist_ok=True)
    planche(site, pages, modifiees, dossier)
    avant_apres(site, modifiees, dossier)
    txt = textes_modifies(avant, apres)
    s = lambda n, mot: f"{n} {mot}{'s' if n > 1 else ''}"

    md = [f"**{s(len(modifiees), 'image')} et {s(len(txt), 'texte')} à mettre à jour**, sur {len(pages)} cartes.", '']
    if avertissements:
        md += ['## ⚠️ À vérifier', ''] + [f'- {a}' for a in avertissements] + ['']
    else:
        md += ["Aucun avertissement : nombre d'arguments et masques dans les valeurs habituelles.", '']
    if txt:
        md += ['## Textes modifiés', '']
        taille = 0
        for i, (titre, d) in enumerate(txt):
            bloc = [f'**{titre}**', '', '```diff', *d, '```', '']
            taille += sum(map(len, bloc))
            if taille > MAX_TEXTE:
                md += [f'… et {s(len(txt) - i, "autre carte")} : voir le détail dans les fichiers modifiés.', '']
                break
            md += bloc
    if modifiees:
        md += ['## Avant / après', '']
        if len(modifiees) > MAX_AVANT_APRES:
            md += [f'Les {MAX_AVANT_APRES} premières, sur {len(modifiees)}.', '']
        md += ['![Avant et après](avant-apres.jpg)', '']
    md += ['## Les 42 cartes et leurs masques', '', 'Rouge : fond. Vert : pastille. Bleu : illustration. Cadre orange : image modifiée.', '',
           '![Planche des cartes](planche.jpg)', '']
    open(f'{dossier}/bilan.md', 'w', encoding='utf-8').write('\n'.join(md))
    return len(modifiees), len(txt)
