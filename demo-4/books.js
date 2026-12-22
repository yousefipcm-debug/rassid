/* The books: the one saved copy of the company's data, and the money engine that reads it.
   Everyone shares the same `db` object. To put other books in its place, call replace(), never assign db.
   In the PC app the books live in a file kept by the app (window.rassidBooks); in a browser they live in the browser. */

// The browser's own memory. A private window can refuse it: then nothing is kept, and nothing breaks.
const Keep = {
  get(k, box = 'localStorage') {
    try {
      return window[box].getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v, box = 'localStorage') {
    try {
      window[box].setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
};
const Books = (() => {
  const DEMO = document.documentElement.hasAttribute('data-demo');
  const PC = DEMO ? null : window.rassidBooks || null;
  // The demo opened with ?vide starts at the first questions. What is typed in a demo goes when its tab is closed.
  const EMPTY = DEMO && /[?&]vide(=|&|$)/.test(location.search);
  const BOX = DEMO ? 'sessionStorage' : 'localStorage';
  const KEY = EMPTY ? 'rassid-demo-4-vide' : DEMO ? 'rassid-demo-4' : 'rassid-erp-1';
  const today = new Date().toLocaleDateString('sv');
  const COMPANY = {
    name: 'Sarl Exemple Négoce',
    activity: 'Matériaux de construction',
    address: 'Zone industrielle, Blida',
    tel: '0550 00 00 00',
    rc: '',
    nif: '',
    nis: '',
    logo: null,
  };

  let notice = '';
  function stored() {
    if (PC) {
      const { text, recovered } = PC.load();
      if (recovered) notice = recovered;
      return text ? JSON.parse(text) : null;
    }
    let raw = null;
    try {
      raw = Keep.get(KEY, BOX);
      return JSON.parse(raw);
    } catch {
      // unreadable books are put aside, not lost
      if (raw) Keep.set(KEY + '-abime', raw, BOX);
      return null;
    }
  }
  function load() {
    let saved = stored();
    // The example starts fresh every day. A real company is never reset.
    const fresh = DEMO ? !saved || (saved.day && saved.day !== today) : !saved;
    if (fresh) saved = { ...(DEMO && !EMPTY ? Rassid.seed(today) : Rassid.blank()), day: today };
    saved.co = saved.co || COMPANY;
    return saved;
  }

  const db = load();
  const E = Rassid.Engine(db, today);

  // onFail is set by app.js: it tells the owner when the books could not be saved
  const books = { db, E, today, DEMO, PC, KEY, notice, onFail: () => {} };
  const write = text => {
    if (PC)
      return PC.save(text).then(
        ok => ok || books.onFail(),
        () => books.onFail(),
      );
    Keep.set(KEY, text, BOX) || DEMO || books.onFail();
  };
  books.save = () => write(JSON.stringify(db));
  books.replace = next => {
    Object.keys(db).forEach(k => delete db[k]);
    Object.assign(db, next);
    E.changed();
    return books.save();
  };
  // Puts the present books aside before something replaces them. True when it is done.
  books.keep = async () => {
    if (PC) return PC.keep();
    try {
      localStorage.setItem(KEY + '-avant', JSON.stringify(db));
      return true;
    } catch {
      return false;
    }
  };
  books.bank = () => db.accounts.find(a => a.type === 'Banque') || db.accounts[0];
  books.cash = () => db.accounts.find(a => a.type === 'Caisse') || books.bank();
  books.isCash = id => E.account(id)?.type === 'Caisse';
  return books;
})();
