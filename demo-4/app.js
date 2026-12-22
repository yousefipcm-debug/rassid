/* What happens when the owner clicks, types or saves. Pages are in screens/, money rules in engine.js and entry.js. */
(() => {
  const { num, da, pl, parse } = UI;
  const { db, E, today, save, bank, cash, isCash, KEY, PC } = Books;
  const { path, qs } = Nav;
  const { ui, setup, entry } = Parts;
  const { $, drawTop, render, glide, toast, sheet, shut, menu, inbox, search, setLang } = Shell;
  Books.onFail = () => toast('Attention : l’enregistrement n’a pas marché. Ne fermez pas Rassid et vérifiez la place libre sur le disque.');

  const CHEQUE_SAID = {
    remis: 'Chèque déposé en banque.',
    encaisse: 'Chèque encaissé, solde mis à jour.',
    rejete: 'Chèque refusé. La facture est de nouveau due.',
    debite: 'Chèque débité, solde mis à jour.',
  };

  // A button that destroys something asks for a second click. True on the second one.
  const sure = (b, text) => {
    if (b.dataset.sure) return true;
    b.dataset.sure = 1;
    b.textContent = text;
    return false;
  };
  const list = path => path.split('.').reduce((o, k) => o[k], db);
  const done = (why, text) => {
    if (!why) save();
    render(1);
    toast(why || text);
  };

  // One line per button: data-a gives the name, data-v the value (v), b is the button itself
  const CLICK = {
    shut,
    menu,
    inbox,
    cmd: search.open,
    print: () => print(),
    csv: v => Excel(v),
    week: v => sheet(Panels.week(+v)),
    day: v => sheet(Panels.day(v)),
    det() {
      ui.det = !ui.det;
      render(1);
    },
    more() {
      ui.more = !ui.more;
      render(1);
    },
    fin(_, b) {
      ui.fin = !ui.fin;
      Keep.set('rassid-fin', ui.fin ? 1 : '', 'sessionStorage');
      b.setAttribute('aria-expanded', ui.fin);
    },
    lang() {
      setLang(!Arabic.on);
      try {
        Keep.set('rassid-lang', Arabic.on ? 'ar' : 'fr');
        PC?.setLanguage(Arabic.on ? 'ar' : 'fr');
      } catch {
        // the choice is only lost at the next opening
      }
    },
    cal(v) {
      ui.cal = +v ? ui.cal + +v : 0;
      render(1);
    },
    weeks(v) {
      ui.weeks = +v;
      render(1);
    },
    lf(v) {
      ui.lf[path().split('/')[2]][0] = v;
      render(1);
    },

    // entry form
    who(v) {
      ui.entry.party = v;
      entry.spread(ui.entry);
      render(1);
    },
    full(v) {
      ui.entry.amount = num(+v);
      entry.spread(ui.entry);
      render(1);
    },
    how(v) {
      const f = ui.entry;
      f.method = v;
      if (v === 'Espèces') f.account = cash().id;
      else if (!f.account || isCash(f.account)) f.account = bank().id;
      render(1);
    },
    charge(v) {
      const p = E.party(v);
      p.charge = !E.charge(p);
      save();
      render(1);
      toast(`${p.name} est maintenant dans ${p.charge ? 'Charges' : 'Fournisseurs'}.`);
    },

    // cheques and paying several invoices
    chqdir(v, _, e) {
      e.preventDefault();
      ui.chq = v;
      render(1);
    },
    chq(v, b) {
      E.setCheque(b.dataset.i, v);
      save();
      render(1);
      if ($('#sheet').open) inbox();
      toast(CHEQUE_SAID[v]);
    },
    payby(v) {
      if (v === 'Espèces') ui.payFrom = cash().id;
      else {
        ui.payBy = v;
        if (isCash(ui.payFrom)) ui.payFrom = bank().id;
      }
      render(1);
    },
    run() {
      if (entry.planMany(ui).no) return render(1);
      const { how, count } = entry.recordMany(ui);
      ui.pick.clear();
      Object.assign(ui, { part: {}, payNum: '', payDue: today });
      save();
      render(1);
      toast(
        how === 'Chèque'
          ? 'Chèque enregistré. Il sortira du solde quand la banque l’aura débité.'
          : `${pl(count, 'paiement enregistré', 'paiements enregistrés')}.`,
      );
    },

    // putting a mistake right
    fixtab(v) {
      ui.fixTab = v;
      render(1);
    },
    off(v, b) {
      if (sure(b, 'Cliquez encore pour annuler')) done(E.cancelPay(v), 'Paiement annulé. Les soldes sont remis comme avant.');
    },
    chqback: v => done(E.undoCheque(v), 'Le chèque est revenu à l’étape d’avant.'),
    deldoc(v, b) {
      if (!sure(b, 'Cliquez encore pour supprimer')) return;
      const { party } = E.doc(v),
        why = E.removeDoc(v);
      if (!why) location.hash = '/tiers/' + party;
      done(why, 'Facture supprimée.');
    },
    delparty(v, b) {
      if (!sure(b, 'Cliquez encore pour supprimer')) return;
      const { kind } = E.party(v),
        why = E.removeParty(v);
      if (!why) location.hash = kind === 'AR' ? '/clients' : '/fournisseurs';
      done(why, 'Fiche supprimée.');
    },

    // lists and first days
    rowadd(_, b) {
      const k = b.dataset.k,
        rows = list(k);
      rows.push({});
      save();
      render(1);
      $(`[data-s^="${k}.${rows.length - 1}."]`).focus();
    },
    rowdel(_, b) {
      const k = b.dataset.k,
        rows = list(k);
      rows.splice(+b.dataset.i, 1);
      if (!rows.length) rows.push({});
      save();
      render(1);
    },
    nostart() {
      db.start.hide = true;
      save();
      render(1);
      toast('Vous retrouverez ces pages dans Opérations.');
    },
    none(v) {
      db.start[v] = true;
      save();
      location.hash = '/';
    },
    nologo() {
      db.co.logo = null;
      save();
      render(1);
    },

    // copies
    async copy() {
      const text = Copies.write(db, today),
        name = `rassid-copie-${today}.json`;
      if (PC) {
        const kept = await PC.saveCopy(text, name); // null: the owner closed the window
        if (kept === false) toast('La copie n’a pas été enregistrée. Choisissez un autre endroit.');
        if (!kept) return;
      }
      db.copied = today;
      save();
      if (PC) {
        render(1);
        return toast('Copie enregistrée.');
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      render(1);
    },
    async copies() {
      sheet(Panels.copies(await PC.copies()));
    },
    async pccopy(v) {
      offerCopy(await PC.readCopy(v));
    },
    async takecopy() {
      if (!(await Books.keep())) return toast('Rassid n’a pas pu garder vos données actuelles à côté. Rien n’a été changé.');
      useBooks(ui.copy.books);
    },
    async wipe(_, b) {
      if (!sure(b, 'Cliquez encore pour tout effacer')) return;
      if (!(await Books.keep())) return toast('Rassid n’a pas pu garder vos données actuelles à côté. Rien n’a été changé.');
      useBooks(Rassid.blank());
    },
  };

  function useBooks(books) {
    Books.replace(books);
    Object.assign(ui, { copy: null, entry: null, edit: null, payFrom: bank()?.id, err: '' });
    ui.pick.clear();
    shut();
    location.hash = '/';
    render();
    if (!db.setup) toast('Votre copie est en place.');
  }
  // During the first questions there is nothing to lose. Later the owner sees what will be replaced.
  function offerCopy(text) {
    try {
      ui.copy = Copies.read(text);
      ui.err = '';
    } catch (e) {
      ui.err = e.message;
      render(1);
      return toast(e.message);
    }
    if (db.setup) return useBooks(ui.copy.books);
    sheet(Panels.replace(ui.copy));
  }

  document.addEventListener('click', e => {
    if (e.target.tagName === 'DIALOG') return shut();
    const invoice = e.target.closest('a[href^="#/facture/"]');
    if (invoice && !('full' in invoice.dataset) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      const id = invoice.getAttribute('href').split('/')[2];
      return sheet(Screens.facture(id), '/facture/' + id);
    }
    if (e.target.closest('dialog a')) shut();
    const b = e.target.closest('[data-a]');
    if (b && Object.hasOwn(CLICK, b.dataset.a)) CLICK[b.dataset.a](b.dataset.v, b, e);
  });

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      search.open();
    }
    if (e.target.id === 'q') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        search.move(e.key === 'ArrowDown' ? 1 : -1);
      }
      if (e.key === 'Enter') search.go();
    }
    // Enter in a setup table opens the next line
    const row = e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.dataset?.s?.match(/^((?:setup|draft)\.\w+)\.\d+\./);
    if (row) {
      e.preventDefault();
      $(`[data-a=rowadd][data-k="${row[1]}"]`).click();
    }
  });

  // A field with data-s="co.name" writes straight into db.co.name
  const setPath = t => {
    const keys = t.dataset.s.split('.'),
      last = keys.pop(),
      side = $('#sside');
    keys.reduce((o, k) => o[k], db)[last] = t.value;
    save();
    if (side) side.innerHTML = setup.preview(db.co);
    if ($('#lsum')) $('#lsum').innerHTML = Panels.listSum();
    if (t.dataset.s.startsWith('co.')) drawTop();
  };

  document.addEventListener('paste', e => {
    const cell = e.target.dataset?.s?.match(/^draft\.(clients|suppliers)\.(\d+)\.name$/);
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!cell || !/[\n\t]/.test(text.trim())) return;
    e.preventDefault();
    const n = setup.paste(cell[1], +cell[2], text);
    save();
    render(1);
    toast(`${pl(n, 'ligne ajoutée', 'lignes ajoutées')}. Vérifiez les montants et les dates.`);
  });

  function typeInEntry({ name, value }) {
    const f = ui.entry;
    if (name.startsWith('al:')) {
      const v = parse(value),
        doc = name.slice(3);
      if (v > 0) f.alloc[doc] = v;
      else delete f.alloc[doc];
      return render(1);
    }
    f[name] = name !== 'amount' ? value : parse(value) ? num(parse(value)) : '';
    if (name === 'amount' || name === 'party') entry.spread(f);
    if (['amount', 'party', 'method', 'account'].includes(name)) render(1);
  }
  document.addEventListener('input', e => {
    const t = e.target,
      c = t.dataset.c;
    if (t.dataset.s) return setPath(t);
    if (t.id === 'q') return search.restart();
    if (t.form?.dataset.f === 'entry' && t.name) return typeInEntry(t);
    if (c === 'fq') ui.fix = t.value;
    else if (c === 'jq') ui.jf.q = t.value;
    else if (c === 'dq') ui.dq = t.value;
    else if (c === 'lq') ui.lf[t.dataset.k][1] = t.value;
    else if (t.name?.startsWith('part:')) ui.part[t.name.slice(5)] = parse(t.value);
    else if (t.name === 'payNum') ui.payNum = t.value;
    else return;
    render(1);
  });

  async function readLogo(file) {
    if (!file) return;
    try {
      db.co.logo = await Setup.readLogo(file);
      ui.err = '';
      save();
    } catch {
      ui.err = 'Rassid ne peut pas lire cette image. Choisissez un logo en PNG, JPG ou SVG.';
    }
    render(1);
  }
  // An Excel file goes in the table first: nothing is written in the books before the owner has looked
  async function readList(file, k) {
    if (!file) return;
    ui.err = '';
    try {
      const people = Sheet.people(await Sheet.read(file));
      if (!people.length) throw Error('Rassid n’a trouvé aucun nom dans ce fichier. Mettez les noms dans une colonne « Nom ».');
      db.draft[k] = [...Rassid.typed(db.draft[k]), {}]; // after what is already typed, without the empty lines
      setup.fill(k, db.draft[k].length - 1, people);
      save();
      toast(`${pl(people.length, 'ligne ajoutée', 'lignes ajoutées')}. Vérifiez les montants et les dates.`);
    } catch (e) {
      ui.err = e.constructor === Error ? e.message : 'Rassid ne peut pas lire ce fichier.';
    }
    render(1);
  }
  const CHANGE = {
    delay: t => (ui.delay = +t.value),
    payFrom: t => (ui.payFrom = t.value),
    jdir: t => (ui.jf.dir = t.value),
    floor(t) {
      db.floor = Math.max(0, parse(t.value));
      save();
    },
    pick(t) {
      delete ui.part[t.value];
      ui.pick[t.checked ? 'add' : 'delete'](t.value);
    },
    jacc(t) {
      ui.jf.acc = t.value;
      if (qs().has('acc')) history.replaceState(null, '', '#/journal');
    },
  };
  document.addEventListener('change', e => {
    const t = e.target,
      c = t.dataset.c;
    if (t.id === 'logo') return readLogo(t.files[0]);
    if (t.id === 'xl') return readList(t.files[0], t.dataset.k);
    if (t.id === 'copy') {
      const [file] = t.files;
      t.value = ''; // the same file can be chosen again
      return file?.text().then(offerCopy);
    }
    if ('money' in t.dataset && t.value.trim()) {
      t.value = num(parse(t.value));
      if (t.dataset.s) setPath(t);
      return;
    }
    if (c === 'rap') {
      if (t.value) location.hash = '/rapport/' + t.value;
      return;
    }
    if (t.name === 'payDue') ui.payDue = t.value;
    else if (c && Object.hasOwn(CHANGE, c)) CHANGE[c](t);
    else return;
    render(1);
  });

  // One form, one function: x is what was typed. Each gives the reason when it refuses.
  const short = why =>
    `Pas assez d’argent : il reste ${da(why.short)} sur ${why.account}. Changez de compte ou mettez un montant plus petit.`;
  const SUBMIT = {
    setup() {
      const why = Rassid.check(db);
      if (why) return why;
      const books = Rassid.create(db, today);
      Books.replace(books);
      ui.payFrom = bank().id;
      location.hash = '/';
      render();
      toast('Rassid est prêt.');
    },
    list(_, f) {
      const k = f.dataset.k,
        { draft } = db,
        chq = k === 'cheques',
        why = chq ? entry.refuseCheques(draft.chIn, draft.chOut) : entry.refusePeople(k, draft[k]);
      if (why) return why;
      const n = chq ? entry.recordCheques(draft.chIn, draft.chOut) : entry.recordPeople(k, draft[k]);
      delete db.draft;
      if (db.start) db.start[k] = true;
      save();
      location.hash = chq ? '/cheques' : k === 'clients' ? '/clients' : '/fournisseurs';
      toast(`${chq ? pl(n, 'chèque') : pl(n, k === 'clients' ? 'client' : 'fournisseur')} : c’est enregistré.`);
    },
    edit(x, f) {
      const id = f.dataset.id,
        party = E.party(id),
        doc = E.doc(id);
      ui.edit = { id, ...x };
      const why = party ? entry.refuseParty(id, x) : doc ? entry.refuseDoc(id, x) : entry.refuseAccount(id, x);
      if (why) return why;
      if (party) entry.changeParty(id, x);
      else if (doc) entry.changeDoc(id, x);
      else {
        Object.assign(E.account(id), { name: x.name.trim(), no: (x.no || '').trim() });
        E.setBalance(id, parse(x.balance));
      }
      save();
      location.hash = party ? `/tiers/${id}` : doc ? `/facture/${id}` : '/entreprise';
      toast('C’est corrigé.');
    },
    move(x) {
      ui.edit = { id: 'move', ...x };
      const why = entry.refuseMove(x);
      if (why) return why.account ? short(why) : why;
      E.transfer({ ...x, amount: parse(x.amount) });
      save();
      location.hash = '/journal';
      toast(`C’est noté : ${da(parse(x.amount))}, rangé dans Historique.`);
    },
    acc(x) {
      const name = x.name.trim(),
        why = entry.refuseAccount(null, x);
      if (why) return why;
      db.accounts.splice(-1, 0, { id: 'B' + (db.accounts.length + 1), name, no: x.no.trim(), type: 'Banque', opening: parse(x.amount) });
      save();
      render(1);
      toast('Banque ajoutée.');
    },
    note(x, f) {
      if (!x.text.trim() && !x.promise) return 'Écrivez ce que le client a dit ou choisissez une date.';
      if (x.promise && x.promise < today) return 'La date promise est déjà passée.';
      db.notes.push({ doc: x.doc, party: f.dataset.p, at: today, text: x.text.trim() || 'Appel.', promise: x.promise || null });
      save();
      render(1);
      toast(x.promise ? 'Appel noté, avec la date promise.' : 'Appel noté.');
    },
    entry() {
      const f = ui.entry,
        K = Entry.KIND[f.kind],
        why = entry.refuse(f);
      if (entry.hidden(f)) ui.det = true;
      if (why?.account) return short(why);
      if (why) return why;
      const { party, amount, place } = entry.record(f);
      ui.entry = null;
      save();
      location.hash = `/tiers/${party.id}` + (K.person ? '' : `?t=${K.pays ? 'reglements' : 'ouvertes'}`);
      toast(K.person ? `${party.name} est ajouté, rangé dans ${place}.` : `C’est noté : ${da(amount)}, rangé dans ${place}.`);
    },
  };
  document.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    ui.err = '';
    const why = SUBMIT[f.dataset.f](Object.fromEntries(new FormData(f)), f);
    if (!why) return;
    ui.err = why;
    render(1);
    $('.err').scrollIntoView({ block: 'center' });
  });

  addEventListener('hashchange', () => {
    shut();
    ui.err = '';
    ui.dq = '';
    ui.edit = null;
    if (!path().startsWith('/saisie')) ui.entry = null;
    glide();
  });
  // Another window changed the books, or a new day started: read them again, unless something is being typed
  addEventListener('storage', e => {
    if (e.key === KEY && !ui.entry) location.reload();
  });
  const typing = () => ui.entry || ui.edit || document.activeElement?.matches('input:not([type=checkbox]),select,textarea');
  function newDay() {
    if (!typing() && new Date().toLocaleDateString('sv') !== today) location.reload();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) newDay();
  });
  // the app may stay open all night
  setInterval(newDay, 60000);
  let back = false;
  addEventListener('beforeprint', () => {
    if (!Arabic.on) return;
    back = true;
    setLang(false);
  });
  addEventListener('afterprint', () => {
    if (!back) return;
    back = false;
    setLang(true);
  });

  // names typed by the owner are never translated
  Arabic.watch(document, () =>
    Arabic.setNames([
      ...db.parties.flatMap(p => [p.name, p.city, p.contact]),
      ...db.accounts.filter(a => a.type === 'Banque').map(a => a.name),
      db.co.name,
      db.co.activity,
      db.co.address,
    ]),
  );
  save();
  let lang = null;
  try {
    lang = PC ? PC.language : (Books.DEMO && /[?&]lang=(ar|fr)/.exec(location.search)?.[1]) || Keep.get('rassid-lang');
  } catch {
    // French when the browser keeps nothing
  }
  setLang(lang === 'ar');
  scrollTo(0, 0);
  if (Books.notice) sheet(UI.head('Attention', Books.notice));
})();
