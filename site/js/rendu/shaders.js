// Les shaders de la carte : tout le dessin de la grande carte se fait ici, pixel par pixel.
// uRare vaut 1 pour le doré, le rendu par défaut, et 0 pour l'holo arc-en-ciel des familles complètes.

// un rectangle qui couvre tout le canvas
export const SOMMETS = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); // origine en haut à gauche
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uMask;  // masque : R = fond extérieur, G = pastille du numéro, B = illustration
uniform vec2  uTexel;
uniform vec2  uPtr;     // position de la lumière sur la carte (0..1)
uniform vec2  uTilt;    // inclinaison (-1..1)
uniform float uTime;
uniform float uAspect;  // hauteur / largeur
uniform float uLarg;    // largeur du canvas en pixels
uniform vec4  uOn;      // holo de l'illustration, fond et pastille, paillettes, relief de l'encre
uniform float uGlare;
uniform vec4  uBr;      // densité stries, force stries, netteté reflet, vitesse reflet
uniform float uDust;    // quantité de paillettes du fond
uniform float uBrAng;   // angle des stries (radians)
uniform float uBack;     // 1 quand on voit le dos
uniform float uRare;     // 1 = foil doré (par défaut) ; 0 = holo arc-en-ciel, récompense d'une famille complète
uniform float uRareB;    // la même chose derrière le reflet, quand il transforme la carte
uniform float uEclat;    // avancée du reflet qui balaie la carte (0 à 1), négatif : aucun
float gRare = 1.0;       // valeur au pixel courant
uniform float uMode;     // motif du fond : 0 étoiles, 1 brossé, 2 cosmos, 3 cosmos + brossé

// ---------- utilitaires ----------
float hash1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2  hash2(vec2 p){ float n = hash1(p); return vec2(n, hash1(p + n + 17.17)); }

// arc-en-ciel spectral doux (inspiré des films holographiques)
vec3 spectrumRaw(float t){
  vec3 c = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  return pow(max(c, 0.0), vec3(1.6)) * 1.25;   // max : un arrondi juste sous 0 donnerait un point noir
}
// or en bandes contrastées : bronze profond → or → reflet presque blanc
vec3 metalOr(float t){
  float w = pow(max(0.5 + 0.5 * cos(6.28318 * t), 0.0), 1.6);
  vec3 gold = mix(vec3(0.42, 0.22, 0.03), vec3(1.0, 0.72, 0.18), smoothstep(0.0, 0.6, w));
  return mix(gold, vec3(1.45, 1.3, 0.95), smoothstep(0.7, 1.0, w));
}
// doré (gRare = 1, le rendu par défaut) : l'arc-en-ciel vire à l'or, avec des reflets champagne
vec3 spectrum(float t){
  vec3 s = spectrumRaw(t);
  float l = dot(s, vec3(0.333));
  return mix(s, metalOr(t) * (0.75 + 0.5 * l), gRare * 0.85);
}

float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
// étoile à 5 branches (distance signée, d'après Inigo Quilez)
float sdStar5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
float box(vec2 uv, vec4 r, float s){
  vec2 a = smoothstep(r.xy, r.xy + s, uv);
  vec2 b = 1.0 - smoothstep(r.zw - s, r.zw, uv);
  return a.x * a.y * b.x * b.y;
}

// petites étoiles à quatre branches qui scintillent avec l'inclinaison et le temps ; « allume » les force au passage du reflet
float paillettes(vec2 p, vec2 t, float grille, float allume){
  vec2 sg = p * grille;
  vec2 si = floor(sg), sf = fract(sg) - 0.5;
  vec2 sr = hash2(si + 3.7);
  vec2 sd = sf - (sr - 0.5) * 0.6;
  float live = step(0.55, hash1(si + 9.1));
  float tw = pow(max(0.0, sin(sr.x * 6.28 + dot(t, sr * 2.0 - 1.0) * 9.0 + uTime * 0.7)), 16.0);
  tw = max(tw, allume * step(0.5, sr.y) * 1.2);
  float cross = exp(-abs(sd.x) * 60.0) * exp(-abs(sd.y) * 9.0) + exp(-abs(sd.y) * 60.0) * exp(-abs(sd.x) * 9.0);
  float core = exp(-dot(sd, sd) * 260.0);
  return (cross * 0.55 + core) * tw * live;
}

float luma(vec2 uv){ return dot(texture2D(uTex, uv).rgb, vec3(0.299, 0.587, 0.114)); }

void main(){
  vec2 uv = vUv;
  if (uBack > 0.5) {
    uv.x = 1.0 - uv.x;                    // vu de dos, le plan est inversé
    uv = 0.5 + (uv - 0.5) * 0.98;         // léger zoom pour rogner les bords du visuel
  }
  // ---------- reflet qui balaie la carte, du coin bas gauche au coin haut droit ----------
  gRare = uRare;
  float eclat = 0.0, halo = 0.0;
  if (uEclat >= 0.0) {
    float de = vUv.x * 0.42 + (1.0 - vUv.y) * 0.58 - mix(-0.22, 1.22, uEclat);
    eclat = exp(-de * de * 260.0);                         // bande nette
    halo = exp(-de * de * (de < 0.0 ? 16.0 : 60.0));       // traîne plus longue derrière elle
    gRare = mix(uRareB, uRare, smoothstep(-0.07, 0.03, de));
  }
  vec3 base = texture2D(uTex, uv).rgb;
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  // l'encre noire reste de l'encre : pas de foil dessus
  float paper = smoothstep(0.16, 0.42, lum);

  // dos d'une famille complète : le ciel de la photo devient holographique, le portrait reste intact
  float dore = uBack * (1.0 - gRare), ciel = 0.0;
  if (dore > 0.0) {
    ciel = dore * (1.0 - smoothstep(0.38, 0.50, uv.y)) * max(1.0 - smoothstep(0.22, 0.29, uv.y), smoothstep(0.15, 0.40, base.r - base.b));
    paper = mix(paper, 1.0, ciel);
  }

  // ---------- zones de la carte ----------
  vec3 msk = texture2D(uMask, uv).rgb;
  float frame = mix(msk.r, ciel, uBack);   // au dos : pas de foil, sauf le ciel des familles complètes
  float badge = msk.g * (1.0 - uBack);   // anneau et chiffre du numéro
  float illus = msk.b * (1.0 - uBack);   // illustration, détectée carte par carte
  float textP = box(uv, vec4(0.052, 0.20, 0.948, 0.978), 0.003) * (1.0 - illus) * (1.0 - frame) * (1.0 - badge);

  vec2 t = uTilt;
  float ang = clamp(length(t), 0.0, 1.0);
  vec2 p = (uv - 0.5) * vec2(1.0, uAspect);

  // ---------- calque 1 : holo linéaire (illustration) ----------
  float band = dot(p, normalize(vec2(1.0, 1.35))) * 1.25 + t.x * 0.75 - t.y * 0.55;
  vec3 rb = spectrum(band);
  float fine = 0.75 + 0.25 * sin(dot(p, vec2(-1.35, 1.0)) * 520.0);       // micro-gravure
  float sweep = 0.55 + 0.45 * sin(band * 9.0 + 1.2);                        // bandes larges
  float vis = max(0.30 + 0.70 * smoothstep(0.03, 0.65, ang), halo);                     // plus visible quand on penche
  vec3 holo = rb * fine * sweep * vis;

  // ---------- calque 2 : motif du fond (4 variantes, voir uMode ; l'app utilise la 3) ----------
  vec3 ice = vec3(0.0);
  if (uMode < 0.5) {
    // étoiles en quinconce, comme les ★ de la carte
    vec2 sg2 = p * vec2(16.0, 16.0);
    float row = floor(sg2.y);
    sg2.x += mod(row, 2.0) * 0.5;
    vec2 c = fract(sg2) - 0.5;
    float sd = sdStar5(c * vec2(1.0, -1.0), 0.30, 0.42);
    float star = 1.0 - smoothstep(-0.02, 0.02, sd);
    float rim  = exp(-abs(sd) * 40.0);
    vec3 sc = spectrum(band * 1.3 + dot(floor(sg2), vec2(0.07, 0.11)));
    ice = sc * star * (0.55 + 0.75 * vis) + vec3(1.0) * rim * 0.35 * vis
        + spectrum(band + 0.3) * 0.22 * vis * (1.0 - star);
  } else {
    // métal brossé : stries fines + reflet large et doux
    vec2 bd = vec2(cos(uBrAng), sin(uBrAng));
    vec2 q = vec2(dot(p, bd), dot(p, vec2(-bd.y, bd.x)));
    float br = vnoise(vec2(q.x * 3.0, q.y * 420.0 * uBr.x)) * 0.6 + vnoise(vec2(q.x * 9.0, q.y * 900.0 * uBr.x)) * 0.4;
    float stri = mix(1.0, 0.35 + 1.3 * br, uBr.y);   // force des stries
    float sheen = pow(max(0.5 + 0.5 * cos((q.x * 2.2 + (t.x * 1.4 - t.y * 1.0) * uBr.w) * 3.14159), 0.0), uBr.z);
    vec3 brushed = spectrum(band * 0.8 + br * 0.12) * (0.25 + 0.9 * sheen) * stri * (0.45 + 0.55 * vis);

    // cosmos : nébuleuse douce + poussière d'étoiles
    float n = fbm(p * 3.2 + t * 0.35);
    float n2 = fbm(p * 7.0 - t * 0.5 + 4.0);
    vec3 neb = spectrum(n * 1.4 + band * 0.6) * (0.35 + 0.65 * smoothstep(0.35, 0.8, n));
    vec2 dg = p * 90.0; vec2 di = floor(dg); vec2 df = fract(dg) - hash2(di);
    float dust = step(0.82, hash1(di)) * exp(-dot(df, df) * 60.0);
    float dtw = pow(max(0.0, sin(hash1(di + 2.0) * 6.28 + dot(t, hash2(di + 5.0) * 2.0 - 1.0) * 8.0)), 6.0);
    vec3 cosmos = neb * (0.5 + 0.5 * vis) + vec3(1.0) * dust * dtw * 1.4 + spectrum(n2) * 0.12;

    if (uMode < 1.5) ice = brushed;
    else if (uMode < 2.5) ice = cosmos;
    else {
      // cosmos + brossé : les couleurs de la nébuleuse, gravées par les stries et balayées par le reflet
      vec3 tint = spectrum(n * 1.4 + band * 0.6 + br * 0.08);
      ice = tint * (0.30 + 1.0 * sheen) * stri * (0.45 + 0.55 * vis)
          + vec3(1.0) * dust * dtw * (0.6 + 0.8 * sheen) * 1.3 * uDust;
    }
  }

  // ---------- calque 2 bis : glace craquelée sur le numéro ----------
  vec3 vor = vec3(0.0);
  if (badge > 0.001) {
    vec2 g = p * 30.0;
    vec2 gi = floor(g), gf = fract(g);
    float md = 8.0, md2 = 8.0; vec2 mid = vec2(0.0);
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++){
      vec2 o = vec2(float(i), float(j));
      vec2 r = o + hash2(gi + o) * 0.9 + 0.05 - gf;
      float d = dot(r, r);
      if (d < md){ md2 = md; md = d; mid = gi + o; }
      else if (d < md2){ md2 = d; }
    }
    vec2 hn = hash2(mid * 1.71) * 2.0 - 1.0;
    float hh = hash1(mid * 3.11);
    float facet = pow(max(0.0, cos(dot(hn, t) * 6.0 + hh * 6.28 + band * 2.5)), 4.0);
    float edgeV = smoothstep(0.0, 0.07, sqrt(md2) - sqrt(md));
    vor = spectrum(hh * 0.6 + dot(t, hn) * 0.6 + band) * (0.25 + 1.1 * facet) * (0.55 + 0.45 * edgeV);
  }

  // ---------- calque 3 : paillettes ----------
  float spark = paillettes(p, t, 42.0, halo);

  // ---------- calque 4 : relief de l'encre ----------
  vec2 e = uTexel * 1.6;
  float hL = 1.0 - luma(uv - vec2(e.x, 0.0));
  float hR = 1.0 - luma(uv + vec2(e.x, 0.0));
  float hU = 1.0 - luma(uv - vec2(0.0, e.y));
  float hD = 1.0 - luma(uv + vec2(0.0, e.y));
  vec3 n = normalize(vec3((hL - hR) * 2.2, (hD - hU) * 2.2, 1.0));
  vec3 L = normalize(vec3(uPtr.x - 0.5, 0.5 - uPtr.y, 0.55));
  float diff = dot(n, L) - L.z;
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);

  // ---------- composition ----------
  vec3 col = base;

  // le foil remplace la teinte du papier par l'arc-en-ciel, en gardant sa luminosité
  float l2 = pow(lum, 1.3);
  // holo : on change la teinte sans jamais assombrir (même luminance, un peu plus claire)
  vec3 hue = rb * fine;
  float hl = max(dot(hue, vec3(0.299, 0.587, 0.114)), 0.06);
  vec3 tintH = max(base, hue / hl * lum * 1.12);
  tintH = 1.0 - (1.0 - tintH) * (1.0 - hue * 0.18 * sweep * vis);   // léger éclat en screen
  vec3 tintI = base * 0.40 + ice  * (0.45 + 1.10 * l2);
  float sH = illus * uOn.x * (0.35 + 0.45 * vis) * (0.55 + 0.45 * sweep) * paper;
  float sI = frame * uOn.y * clamp(length(ice) * 1.1, 0.0, 0.9) * paper;
  col = mix(col, tintH, sH);
  // au dos : même principe que l'illustration, on change la teinte sans assombrir la photo
  float il = max(dot(ice, vec3(0.299, 0.587, 0.114)), 0.06);
  vec3 tintB = max(base, ice / il * lum * 1.1);
  tintI = mix(tintI, tintB, uBack);
  sI *= mix(1.0, 0.5, uBack);
  col = mix(col, tintI, sI);
  // numéro : facettes de glace
  float vl = max(dot(vor, vec3(0.299, 0.587, 0.114)), 0.06);
  // luminosité fixe : le foil du numéro a le même éclat quelle que soit la couleur de la famille
  vec3 tintV = vor / vl * 0.62 + vor * 0.25 + 0.06;
  col = mix(col, tintV, badge * uOn.y * 0.92);
  col += textP * rb * 0.05 * vis * uOn.x * paper;

  // relief : l'encre est un vernis brillant, le papier prend l'ombrage
  col += diff * 0.55 * uOn.w * (1.0 - 0.8 * uBack);   // la trame de la photo n'a pas besoin de relief
  col += spec * (1.0 - paper) * 0.55 * uOn.w * (0.4 + 0.6 * ang);

  col += spark * mix(vec3(1.0), rb, 0.45) * paper * (illus + frame) * uOn.z * (0.4 + 0.8 * ang) * 1.6;

  // reflet spéculaire principal
  vec2 gp = (uv - uPtr) * vec2(1.0, uAspect);
  float d2 = dot(gp, gp);
  float glare = mix(exp(-d2 * 3.5) * 0.32 + exp(-d2 * 45.0) * 0.22, exp(-d2 * 2.6) * 0.27 + exp(-d2 * 30.0) * 0.03, uBack);   // au dos : plus large, presque sans point brillant
  col += glare * uGlare * (0.35 + 0.65 * ang) * vec3(1.0, 0.98, 0.94);
  // ombre douce côté opposé à la lumière
  col *= 1.0 - 0.18 * (1.0 - 0.6 * uBack) * uGlare * smoothstep(0.2, 1.1, length(gp)) * ang;

  // lumière du reflet : forte sur le foil, légère sur le texte pour qu'il reste lisible
  col += (eclat * 0.75 + halo * 0.16) * mix(vec3(1.0, 0.95, 0.84), rb, 0.35) * (0.30 + 0.70 * clamp(illus + frame + badge, 0.0, 1.0)) * (0.25 + 0.75 * paper);

  // arrondi de la carte (4,2 % de la largeur), lissé sur un pixel ; les bords droits restent opaques
  vec2 demi = vec2(0.5, 0.5 * uAspect);
  vec2 q = abs((vUv - 0.5) * vec2(1.0, uAspect)) - demi + 0.042;
  float bord = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.042;
  float px = 0.5 / uLarg;

  // cadre du dos, parallèle à l'arrondi de la carte : blanc, puis doré et étoilé quand la famille est complète
  if (uBack > 0.5) {
    const float LARGE = 0.026;                              // en largeur de carte
    vec3 cadre = vec3(0.95, 0.94, 0.96) * (0.95 + 0.35 * glare) + eclat * 0.2;
    if (dore > 0.0) {
      vec3 dor = metalOr(dot(p, vec2(0.55, 0.75)) + dot(t, vec2(0.45, 0.35)) + fbm(p * 5.0 + t * 0.4) * 0.5);
      dor = mix(dor, vec3(0.93, 0.66, 0.20), 0.35);         // adoucit les bandes : un métal, pas des rayures
      dor *= 1.0 + 0.25 * (1.0 - smoothstep(0.0, 0.005, -bord));   // arête claire au bord extérieur
      dor += vec3(1.0, 0.97, 0.88) * (paillettes(p, t, 40.0, halo) * 2.2 + paillettes(p + 3.3, t, 62.0, halo) * 1.8 + eclat * 0.6);
      cadre = mix(cadre, dor, dore);
    }
    col = mix(col, cadre, 1.0 - smoothstep(LARGE - px, LARGE + px, -bord));
  }
  // couleur prémultipliée par la transparence : avec premultipliedAlpha: false, Safari iOS garde des coins carrés
  float a = 1.0 - smoothstep(-px, px, bord);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a, a);
}
`;
