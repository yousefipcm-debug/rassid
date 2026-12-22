/* Putting a mistake right (cancel a payment, change an invoice, a person or an account), and moving money between accounts. */
(() => {
  const { head, da, dt, num, esc, opts, seg, m } = UI;
  const { db, E, today, bank, cash } = Books;
  const { ui, err, party, accN, docA, docSt, paySt } = Parts;

  const MAX = 60;
  const ops = '<a class="btn" href="#/operations">Toutes les opérations</a>';
  const typedOr = (id, x) => (ui.edit?.id === id ? { ...x, ...ui.edit } : x);

  Screens.virement = () => {
    const b = bank(),
      c = cash(),
      x = typedOr('move', { from: b.id, to: c.id, amount: '', date: today });
    if (db.accounts.length < 2)
      return (
        head('Entre la banque et la caisse', '', ops) +
        '<section class="panel"><p class="empty">Ajoutez d’abord votre banque dans Mon entreprise.</p></section>'
      );
    const acc = (n, t) =>
      `<label>${t}<select name="${n}">${opts(
        db.accounts.map(a => [a.id, `${a.name}, ${num(E.available(a.id))}`]),
        x[n],
      )}</select></label>`;
    return (
      head('Entre la banque et la caisse', 'Vous avez retiré ou déposé de l’argent. Le total ne change pas.', ops) +
      `<form class="one" data-f="move" novalidate><section class="panel">${err()}<div class="form easy"><label class="w amt">Combien ?<input class="in" name="amount" inputmode="decimal" placeholder="0" autocomplete="off" data-money value="${esc(x.amount)}"></label>${acc(
        'from',
        'Sorti de',
      )}${acc('to', 'Mis dans')}<label class="w">Date<input class="in" type="date" name="date" value="${esc(x.date)}"></label></div></section><div class="go"><button class="btn p">Enregistrer</button></div></form>`
    );
  };

  const has = (q, ...a) =>
    a.some(x =>
      String(x || '')
        .toLowerCase()
        .includes(q),
    );

  Screens.corriger = () => {
    const pays = ui.fixTab !== 'docs',
      q = ui.fix.trim().toLowerCase(),
      amt = q.replace(/\s/g, '');
    const all = pays
      ? // a transfer is two lines in the books and one mistake to cancel
        db.pays.filter(
          p =>
            !(p.move && p.dir === 'in') &&
            (!q || has(q, p.id, p.label, E.party(p.party)?.name, p.cheque?.num) || (amt && has(amt, p.amount))),
        )
      : db.docs.filter(d => !d.spot && (!q || has(q, d.ref, d.label, E.party(d.party).name) || (amt && has(amt, d.amount))));
    const l = all.slice(-MAX).reverse();
    const payRow = p =>
      `<tr><td>${dt(p.date)}</td><td>${party(p.party) || esc(p.label)}<small>${p.method}${p.cheque ? `, N° ${esc(p.cheque.num)}` : ''}</small></td><td>${
        p.move ? '' : accN(p.account)
      }</td><td>${p.move && !p.off ? '' : paySt(p)}</td><td class="n b">${num(p.amount)}</td><td class="n fx">${
        E.chequeBefore(p) ? `<button type="button" class="btn s" data-a="chqback" data-v="${p.id}">Étape d’avant</button> ` : ''
      }${p.off ? '' : `<button type="button" class="btn s" data-a="off" data-v="${p.id}">Annuler</button>`}</td></tr>`;
    const docRow = d =>
      `<tr><td>${dt(d.date)}</td><td>${party(d.party)}<small>${esc(d.label)}</small></td><td>${docA(d)}</td><td>${docSt(d)}</td><td class="n b">${m(d.amount)}</td><td class="n fx"><a class="btn s" href="#/modifier/${d.id}">Modifier</a></td></tr>`;
    return (
      head('Corriger une erreur', 'Un paiement annulé reste visible, mais il ne compte plus.', ops) +
      `<section class="panel"><header><div class="filters">${seg(
        'fixtab',
        [
          ['pays', 'Paiements'],
          ['docs', 'Factures'],
        ],
        pays ? 'pays' : 'docs',
        'Que corriger',
      )}<input class="in" data-c="fq" placeholder="Nom, numéro ou montant" aria-label="Filtrer" value="${esc(ui.fix)}"></div></header><div class="x">${
        l.length
          ? `<table><thead><tr><th>Date</th><th>Nom</th><th>${pays ? 'Compte' : 'Facture'}</th><th>État</th><th class="n">Montant</th><th></th></tr></thead><tbody>${l.map(pays ? payRow : docRow).join('')}</tbody></table>`
          : `<p class="empty">${q ? 'Rien pour ce filtre.' : 'Rien à corriger pour le moment.'}</p>`
      }</div>${all.length > MAX ? `<p class="foot">Les ${MAX} derniers. Écrivez un nom pour trouver les autres.</p>` : ''}</section>`
    );
  };

  const field = (n, t, v, x = '', cl = '') =>
    `<label class="${cl}">${t}<input class="in" name="${n}" value="${esc(v ?? '')}" autocomplete="off" ${x}></label>`;
  const money = 'inputmode="decimal" data-money';
  const form = (id, title, sub, fields, back, extra = '') =>
    head(title, sub) +
    `<form class="one" data-f="edit" data-id="${id}" novalidate><section class="panel">${err()}<div class="form">${fields}</div></section><div class="go">${extra}<a class="btn" href="#${back}">Retour</a><button class="btn p">Enregistrer</button></div></form>`;

  Screens.modifier = id => {
    const p = E.party(id),
      d = E.doc(id),
      a = E.account(id);
    if (p) {
      const x = typedOr(id, { ...p, limit: p.limit ? num(p.limit) : '' }),
        used = db.docs.some(y => y.party === id) || db.pays.some(y => y.party === id);
      return form(
        id,
        `Modifier ${esc(p.name)}`,
        '',
        field('name', 'Nom', x.name, 'maxlength="120"', 'w') +
          field('tel', 'Téléphone', x.tel, 'inputmode="tel"') +
          field('city', 'Ville', x.city) +
          field('contact', 'Personne à appeler', x.contact) +
          (p.kind === 'AR' ? field('limit', 'Crédit maximum', x.limit, money + ' placeholder="0"') : ''),
        '/tiers/' + id,
        used ? '' : `<button type="button" class="btn del" data-a="delparty" data-v="${id}">Supprimer</button>`,
      );
    }
    if (d && !d.spot) {
      const x = typedOr(id, { ...d, amount: num(d.amount) }),
        paid = E.paid(d);
      return form(
        id,
        d.opening ? `Modifier ${esc(d.ref)}` : `Modifier la facture ${esc(d.ref)}`,
        `${esc(E.party(d.party).name)}${paid ? `, déjà payé ${da(paid)}` : ''}`,
        field('ref', 'Numéro de facture', x.ref) +
          field('amount', 'Montant', x.amount, money) +
          field('date', 'Date', x.date, 'type="date"') +
          field('due', 'À payer avant le', x.due, 'type="date"') +
          field('label', 'Libellé', x.label, '', 'w'),
        '/facture/' + id,
        paid ? '' : `<button type="button" class="btn del" data-a="deldoc" data-v="${id}">Supprimer</button>`,
      );
    }
    if (a) {
      const x = typedOr(id, { ...a, balance: num(E.balance(id)) });
      return form(
        id,
        `Modifier ${esc(a.name)}`,
        'Écrivez ce qu’il y a vraiment aujourd’hui. Rassid corrige le solde de départ.',
        (a.type === 'Banque'
          ? field('name', 'Banque', x.name, 'maxlength="60"') + field('no', 'Numéro de compte', x.no)
          : `<input type="hidden" name="name" value="${esc(a.name)}">`) +
          field('balance', 'Solde aujourd’hui', x.balance, money, a.type === 'Banque' ? '' : 'w'),
        '/entreprise',
      );
    }
    return Screens.none();
  };
})();
