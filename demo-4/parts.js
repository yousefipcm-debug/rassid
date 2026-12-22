/* Pieces shared by several pages that read the books: names, states, tables and the to-do list.
   ui is what the owner is looking at now (filters, open sections, the form being typed); it is never saved. */
const Parts = (() => {
  const { esc, st, dt, num, m, short, sg, pl, ic, head, opts } = UI;
  const { diff } = Rassid;
  const { today, bank, E, db, DEMO } = Books;

  const ui = {
    fin: !!Keep.get('rassid-fin', 'sessionStorage'),
    delay: 0,
    weeks: 8,
    cal: 0,
    lf: { AR: ['ouvertes', ''], AP: ['ouvertes', ''] },
    dq: '',
    aging: 'AR',
    pick: new Set(),
    part: {},
    payBy: 'Virement',
    payNum: '',
    payDue: today,
    payFrom: bank()?.id,
    chq: 'in',
    jf: { acc: '', dir: '', q: '' },
    err: '',
    entry: null,
    edit: null, // what is typed in the small forms: correction, transfer
    fix: '',
    fixTab: 'pays',
  };
  const err = () => (ui.err ? `<div class="err" role="alert">${esc(ui.err)}</div>` : '');
  const party = id => {
    const p = E.party(id);
    return p ? `<a href="#/tiers/${p.id}">${esc(p.name)}</a>` : '';
  };
  const accN = id => esc(E.account(id)?.name);
  const docA = d => `<a href="#/facture/${d.id}">${esc(d.ref)}</a>`;
  const due = d => (d.due ? dt(d.due) : 'Sans date');
  const docSt = d =>
    E.open(d) <= 0
      ? st('g', 'Payée')
      : E.late(d)
        ? st('r', `Retard ${E.late(d)} j`)
        : E.paid(d)
          ? st('a', 'Payée en partie')
          : st('', d.due ? 'Pas en retard' : 'Sans date');
  // in a list, an invoice with nothing wrong stays silent
  const docT = d => (E.open(d) > 0 && !E.late(d) && !E.paid(d) ? '' : docSt(d));
  const CH = {
    portefeuille: ['a', 'À déposer'],
    remis: ['', 'Déposé en banque'],
    encaisse: ['g', 'Encaissé'],
    rejete: ['r', 'Refusé'],
    emis: ['a', 'Donné, pas encore débité'],
    debite: ['g', 'Débité'],
  };
  const paySt = p => (p.off ? st('', 'Annulé') : p.cheque ? st(...CH[p.cheque.status]) : st('g', p.dir === 'in' ? 'Reçu' : 'Payé'));
  const docs = (l, who) =>
    l.length
      ? `<table><thead><tr><th>Facture</th>${who ? '<th>Nom</th>' : ''}<th>Libellé</th><th>Date</th><th>À payer avant le</th><th>État</th><th class="n">Montant</th><th class="n">Reste dû</th></tr></thead><tbody>${l
          .map(
            d =>
              `<tr><td>${docA(d)}</td>${who ? `<td>${party(d.party)}</td>` : ''}<td>${esc(d.label)}</td><td>${dt(d.date)}</td><td>${due(d)}</td><td>${docT(d)}</td><td class="n">${num(d.amount)}</td><td class="n b">${m(E.open(d))}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : '<p class="empty">Aucune facture ici.</p>';
  const paysT = l =>
    l.length
      ? `<table><thead><tr><th>Pièce</th><th>Date</th><th>Mode</th><th>Compte</th><th>État</th><th class="n">Montant</th></tr></thead><tbody>${l
          .map(
            p =>
              `<tr><td>${p.id}</td><td>${dt(p.date)}</td><td>${p.method}${
                p.cheque ? `<small>N° ${esc(p.cheque.num)}, ${esc(p.cheque.bank)}</small>` : ''
              }</td><td>${esc(E.account(p.account).name)}</td><td>${paySt(p)}</td><td class="n">${num(p.amount)}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : '<p class="empty">Aucun paiement enregistré.</p>';
  const stmt = s =>
    `<table><thead><tr><th>Date</th><th>Pièce</th><th>Libellé</th><th class="n">Facturé</th><th class="n">Réglé</th><th class="n">Solde</th></tr></thead><tbody>${s.lines
      .map(
        l =>
          `<tr><td>${dt(l.date)}</td><td>${l.doc ? docA(l.doc) : l.pay.id}</td><td>${l.doc ? esc(l.doc.label) : 'Règlement, ' + l.pay.method.toLowerCase()}</td><td class="n">${m(l.plus)}</td><td class="n">${m(l.minus)}</td><td class="n b">${num(l.bal)}</td></tr>`,
      )
      .join('')}</tbody></table>`;
  const notes = id => {
    const l = db.notes.filter(n => n.party === id).sort((a, b) => (a.at < b.at ? 1 : -1));
    return l.length
      ? l
          .map(
            n =>
              `<div class="note"><time>${dt(n.at)}</time>, facture ${esc(E.doc(n.doc).ref)}<br>${esc(n.text)}${n.promise ? ` <b>Paiement promis le ${dt(n.promise)}.</b>` : ''}</div>`,
          )
          .join('')
      : '<p class="empty">Aucun appel noté pour ce client.</p>';
  };
  const TY = { cheques: 'Chèque reçu', clients: 'Facture client', promises: 'Promesse', issued: 'Chèque émis', bills: 'À payer' };
  const flowT = l =>
    l.length
      ? `<table><thead><tr><th>Nom</th><th>Type</th><th>Date</th><th class="n">Montant</th></tr></thead><tbody>${l
          .map(x => {
            const o = x.doc || x.pay;
            return `<tr><td>${party(o.party) || esc(o.label)}<small>${x.doc ? esc(x.doc.ref) : 'N° ' + esc(x.pay.cheque.num)}, ${esc(o.label)}</small></td><td>${st(x.out ? 'a' : 'g', TY[x.k])}</td><td>${short(x.date)}</td><td class="n b">${sg()}${x.out ? '−' : '+'}${num(x.amt)}</td></tr>`;
          })
          .join('')}</tbody></table>`
      : '<p class="empty">Aucun mouvement prévu.</p>';
  // a week without a copy kept outside this computer
  const oldCopy = () => !DEMO && !!db.started && diff(today, db.copied || db.started) >= 7;
  // What is left to fill in after the first questions: [address, icon, title, what for, done]
  const LEFT = [
    ['clients', '/ajouter/clients', 'clients', 'Vos clients', 'Qui vous doit de l’argent', () => db.parties.some(p => p.kind === 'AR')],
    [
      'suppliers',
      '/ajouter/fournisseurs',
      'fournisseurs',
      'Vos fournisseurs',
      'À qui vous devez',
      () => db.parties.some(p => p.kind === 'AP' && !E.charge(p)),
    ],
    ['cheques', '/ajouter/cheques', 'cheques', 'Vos chèques', 'Pas encore passés à la banque', () => db.pays.some(p => p.cheque)],
    ['company', '/entreprise', 'home', 'Votre entreprise', 'Logo et coordonnées', () => !!(db.co.logo || db.co.tel || db.co.address)],
  ];
  const left = () =>
    !db.start || db.start.hide
      ? []
      : LEFT.map(([key, href, icon, name, what, done]) => ({ href, icon, name, what, done: !!db.start[key] || done() }));
  function todos() {
    const L = [],
      add1 = (h, t, s, v, b) =>
        L.push(`<div class="i"><a href="#${h}"><b>${t}</b></a><div class="n">${num(v)}</div><span>${s}</span>${b}</div>`),
      go = (h, t) => `<a class="btn s" href="#${h}">${t}</a>`;
    if (oldCopy())
      L.push(
        `<div class="i"><a href="#/entreprise"><b>Copie de sécurité</b></a><div class="n"></div><span>Gardez-en une hors du PC, chaque semaine</span>${go('/entreprise', 'Faire une copie')}</div>`,
      );
    E.inHand()
      .filter(p => p.cheque.status === 'portefeuille' && p.cheque.due <= today)
      .forEach(p =>
        add1(
          '/tiers/' + p.party,
          esc(E.party(p.party).name),
          `Chèque ${esc(p.cheque.num)} à déposer`,
          p.amount,
          `<button class="btn s" data-a="chq" data-i="${p.id}" data-v="remis">Déposer</button>`,
        ),
      );
    E.openDocs('AP')
      .filter(E.late)
      .forEach(d =>
        add1(
          '/tiers/' + d.party,
          esc(E.party(d.party).name),
          `À payer, ${pl(E.late(d), 'jour')} de retard`,
          E.open(d),
          go(`/saisie/paiement?party=${d.party}&doc=${d.id}`, 'Payer'),
        ),
      );
    E.plan()
      .uncounted.sort((a, b) => E.open(b) - E.open(a))
      .forEach(d => {
        const pr = E.promise(d);
        add1(
          '/tiers/' + d.party,
          esc(E.party(d.party).name),
          pr ? `Avait promis pour le ${short(pr)}` : `Vous doit depuis ${pl(E.late(d), 'jour')}`,
          E.open(d),
          go('/recouvrement/' + d.party, 'Appeler'),
        );
      });
    return L;
  }
  const setup = Setup({ esc, num, ic, head, opts, amount: Rassid.amount, db: () => db, copies: !!(Books.PC && Books.notice) });
  const entry = Entry({ db, E, today, month: Arabic.month });

  return { ui, err, party, accN, docA, docSt, docT, due, CH, paySt, docs, paysT, stmt, notes, flowT, todos, left, setup, entry };
})();
