// Les cartes perso restent sur l'appareil, dans IndexedDB :
// { id, cree, maj, nom, num, famille, famNom, famCouleur, idee, args, illus, image, masque, mini }

export const base = {
  ouvre() {
    return (this.db ||= new Promise((ok, non) => {
      const r = indexedDB.open('lfi-perso', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('cartes', { keyPath: 'id' });
      r.onsuccess = () => {
        r.result.onclose = () => {
          this.db = null;
        };
        ok(r.result);
      };
      r.onerror = () => {
        this.db = null;
        non(r.error);
      };
    }));
  },
  async fait(mode, f, encore = true) {
    const db = await this.ouvre();
    try {
      return await new Promise((ok, non) => {
        const t = db.transaction('cartes', mode);
        const r = f(t.objectStore('cartes'));
        t.oncomplete = () => ok(r.result);
        t.onerror = t.onabort = () => non(t.error);
      });
    } catch (e) {
      // l'iPhone coupe parfois la connexion d'une app restée en arrière-plan : on la rouvre, une fois
      if (!encore || !['InvalidStateError', 'UnknownError'].includes(e?.name)) throw e;
      this.db = null;
      return this.fait(mode, f, false);
    }
  },
  // images rangées en données brutes : en navigation privée, Safari refuse les Blob dans IndexedDB
  TYPES: { image: 'image/jpeg', masque: 'image/png', mini: 'image/jpeg' },
  sort(c) {
    if (!c) return c;
    for (const k in this.TYPES) if (c[k]) c[k] = new Blob([c[k]], { type: this.TYPES[k] });
    if (c.illus.photo) c.illus.photo = new Blob([c.illus.photo], { type: 'image/jpeg' });
    return c;
  },
  async liste() {
    return (await this.fait('readonly', s => s.getAll()))
      .filter(c => c.id !== 'brouillon')
      .sort((a, b) => a.cree - b.cree)
      .map(c => this.sort(c));
  },
  async lit(id) {
    return this.sort(await this.fait('readonly', s => s.get(id)));
  },
  async ecrit(...cartes) {
    const brut = async v => (v instanceof Blob ? new Response(v).arrayBuffer() : v);
    const l = [];
    for (const c of cartes) {
      const d = { ...c, illus: { ...c.illus, photo: await brut(c.illus.photo) } };
      for (const k in this.TYPES) if (c[k]) d[k] = await brut(c[k]);
      l.push(d);
    }
    // en une seule fois : toutes les cartes, ou aucune
    return this.fait('readwrite', s => l.map(d => s.put(d)).pop());
  },
  efface(id) {
    return this.fait('readwrite', s => s.delete(id));
  },
};
