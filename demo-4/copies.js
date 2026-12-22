/* Backup copies: the books written to one file, and read back. A file is checked completely before it replaces anything. */
(function (root) {
  const FORMAT = 'rassid-copie';
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const text = x => typeof x === 'string';
  const id = x => text(x) && /^[\w-]{1,40}$/.test(x);
  const day = x => text(x) && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(new Date(x));
  const money = x => typeof x === 'number' && Number.isFinite(x);
  const opt = (x, f) => x === undefined || x === null || f(x);
  const METHODS = ['Espèces', 'Chèque', 'Virement', 'Transfert'];
  const STATES = { in: ['portefeuille', 'remis', 'encaisse', 'rejete'], out: ['emis', 'debite'] };

  const good = b => {
    if (!isObj(b) || !['accounts', 'parties', 'docs', 'pays', 'notes'].every(k => Array.isArray(b[k]) && b[k].every(isObj))) return false;
    const ids = {};
    for (const k of ['accounts', 'parties', 'docs', 'pays']) {
      ids[k] = new Set(b[k].map(x => x.id));
      if (ids[k].size !== b[k].length || ![...ids[k]].every(id)) return false;
    }
    const share = a => isObj(a) && ids.docs.has(a.doc) && money(a.amt);
    const cheque = p =>
      isObj(p.cheque) && text(p.cheque.num) && text(p.cheque.bank) && day(p.cheque.due) && STATES[p.dir].includes(p.cheque.status);
    const settled = p => (p.cheque ? !['encaisse', 'debite'].includes(p.cheque.status) : false) || day(p.settledOn);
    const { co, seq } = b,
      logo = co?.logo;
    return (
      b.accounts.length > 0 &&
      b.accounts.every(a => text(a.name) && text(a.no) && ['Banque', 'Caisse'].includes(a.type) && money(a.opening)) &&
      b.parties.every(
        p => text(p.name) && ['AR', 'AP'].includes(p.kind) && ['tel', 'city', 'contact'].every(k => opt(p[k], text)) && opt(p.limit, money),
      ) &&
      b.docs.every(
        d =>
          ['AR', 'AP'].includes(d.kind) &&
          ids.parties.has(d.party) &&
          text(d.ref) &&
          text(d.label) &&
          day(d.date) &&
          opt(d.due, day) &&
          money(d.amount),
      ) &&
      b.pays.every(
        p =>
          ['in', 'out'].includes(p.dir) &&
          opt(p.party, x => ids.parties.has(x)) &&
          ids.accounts.has(p.account) &&
          METHODS.includes(p.method) &&
          opt(p.label, text) &&
          day(p.date) &&
          money(p.amount) &&
          Array.isArray(p.alloc) &&
          p.alloc.every(share) &&
          opt(p.cheque, () => cheque(p)) &&
          opt(p.off, day) &&
          settled(p),
      ) &&
      b.notes.every(n => ids.docs.has(n.doc) && ids.parties.has(n.party) && text(n.text) && day(n.at) && opt(n.promise, day)) &&
      isObj(seq) &&
      Object.values(seq).every(money) &&
      opt(b.floor, money) &&
      isObj(co) &&
      ['name', 'activity', 'address', 'tel', 'rc', 'nif', 'nis'].every(k => opt(co[k], text)) &&
      opt(logo, x => isObj(x) && /^data:image\/(png|jpeg|svg\+xml|webp);/.test(x.src) && money(x.w) && money(x.h))
    );
  };

  const write = (db, today) => {
    const { draft, setup, ...books } = db;
    return JSON.stringify({ format: FORMAT, version: 1, date: today, books });
  };
  // Gives the books, or throws the reason in words the owner understands
  const read = raw => {
    let f;
    try {
      f = JSON.parse(raw);
    } catch {
      throw Error('Ce fichier n’est pas une copie de Rassid.');
    }
    if (!isObj(f) || f.format !== FORMAT) throw Error('Ce fichier n’est pas une copie de Rassid.');
    if (f.version !== 1) throw Error('Cette copie vient d’une version plus récente de Rassid. Mettez Rassid à jour.');
    if (!good(f.books)) throw Error('Cette copie est abîmée. Choisissez-en une autre.');
    const { draft, setup, ...books } = f.books;
    return { books, date: day(f.date) ? f.date : null };
  };

  const api = { write, read };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Copies = api;
})(this);
