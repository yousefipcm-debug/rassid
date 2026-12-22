/* Who owes what: clients, suppliers, invoices, one person, and the calls to make. */
(() => {
  const { sum } = Rassid;
  const { head, da, pl, esc, num, dt, st, m, AGE, seg, mon, bars, COL, sg, short, opts } = UI;
  const { db, E, today } = Books;
  const { tabs, qs } = Nav;
  const { ui, party, docs, stmt, paysT, notes, docSt, docA, due, err } = Parts;

  const dir = k => () => {
    const c = k === 'AR',
      q = ui.dq.toLowerCase(),
      all = db.parties
        .filter(p => p.kind === k)
        .map(p => {
          const o = E.openDocs(k, p.id),
            pay = db.pays
              .filter(x => x.party === p.id && E.valid(x))
              .map(x => x.date)
              .sort()
              .pop();
          return { p, bal: E.statement(p.id).balance, late: sum(o.filter(E.late), E.open), pay };
        })
        .sort((a, b) => b.bal - a.bal),
      l = all.filter(x => `${x.p.name} ${x.p.city} ${x.p.tel}`.toLowerCase().includes(q));
    return (
      head(c ? 'Crédit clients' : 'Dettes fournisseurs', '', `<a class="btn p" href="#/rapport/${k}">Rapport à imprimer</a>`, [
        ...(c
          ? [['Ils me doivent', da(sum(all, x => x.bal)), `${all.filter(x => x.bal > 0).length} sur ${pl(all.length, 'client')}`]]
          : [
              [
                'Fournisseurs',
                da(
                  sum(
                    all.filter(x => !E.charge(x.p)),
                    x => x.bal,
                  ),
                ),
              ],
              [
                'Charges',
                da(
                  sum(
                    all.filter(x => E.charge(x.p)),
                    x => x.bal,
                  ),
                ),
                'salaires, CNAS, loyer…',
              ],
            ]),
        ['En retard', da(sum(all, x => x.late)), pl(all.filter(x => x.late).length, c ? 'client' : 'fournisseur')],
      ]) +
      tabs(k) +
      `<section class="panel"><header><div class="filters"><input class="in" data-c="dq" placeholder="Nom, ville ou téléphone" aria-label="Filtrer" value="${esc(ui.dq)}"></div><span class="mut">${pl(l.length, 'fiche')}</span></header><div class="x"><table><thead><tr><th>Nom</th><th>Ville</th><th>Contact</th><th>Téléphone</th><th>Dernier paiement</th><th>État</th><th class="n">En retard</th><th class="n">Solde</th></tr></thead><tbody>${
        (c
          ? [['', l]]
          : [
              ['Fournisseurs', l.filter(x => !E.charge(x.p))],
              ['Charges', l.filter(x => E.charge(x.p))],
            ]
        )
          .filter(g => g[1].length)
          .map(
            ([t, g]) =>
              (t ? `<tr class="grpc"><td colspan="7">${t}</td><td class="n">${num(sum(g, x => x.bal))}</td></tr>` : '') +
              g
                .map(
                  x =>
                    `<tr><td>${party(x.p.id)}</td><td>${esc(x.p.city) || '–'}</td><td>${esc(x.p.contact) || '–'}</td><td class="tel">${esc(x.p.tel) || '–'}</td><td>${x.pay ? dt(x.pay) : '–'}</td><td>${
                      x.late ? st('r', 'En retard') : x.bal > 0 ? '' : st('g', 'Rien à payer')
                    }</td><td class="n ${x.late ? 'red' : ''}">${m(x.late)}</td><td class="n b">${m(x.bal)}</td></tr>`,
                )
                .join(''),
          )
          .join('') ||
        `<tr><td colspan="8" class="mut">${
          all.length ? 'Aucune fiche pour ce filtre.' : `Aucun ${c ? 'client' : 'fournisseur'}. Ajoutez-le depuis Opérations.`
        }</td></tr>`
      }</tbody></table></div></section>`
    );
  };

  Screens.clients = dir('AR');

  Screens.fournisseurs = dir('AP');

  Screens.balance = k => {
    const a = E.aging(k),
      c = k === 'AR';
    return (
      head(
        c ? 'Retards des clients' : 'Mes retards de paiement',
        `${da(a.total)}, dont ${da(a.total - a.b[0])} en retard.`,
        `<button class="btn" data-a="print">Imprimer</button><button class="btn" data-a="csv" data-v="${k}">Excel</button>`,
        AGE.map((n, i) => [n, da(a.b[i]), `${a.total ? Math.round((a.b[i] / a.total) * 100) : 0} % du total`]),
      ) +
      tabs(k) +
      `<section class="panel x"><table><thead><tr><th>${c ? 'Client' : 'Fournisseur'}</th><th class="n">Pas en retard</th><th class="n">1 à 30 jours</th><th class="n">31 à 60 jours</th><th class="n">61 à 90 jours</th><th class="n">Plus de 90 jours</th><th class="n">Total</th></tr></thead><tbody>${
        a.rows
          .map(
            r =>
              `<tr><td>${party(r.party.id)}</td>${r.b
                .map((v, i) => `<td class="n ${v && i ? 'h' + Math.min(3, i) : ''}">${m(v)}</td>`)
                .join('')}<td class="n b">${num(r.total)}</td></tr>`,
          )
          .join('') ||
        `<tr><td colspan="7" class="mut">${c ? 'Aucun client ne vous doit d’argent.' : 'Vous ne devez rien pour le moment.'}</td></tr>`
      }</tbody><tfoot><tr><td>Total</td>${a.b.map(v => `<td class="n">${m(v)}</td>`).join('')}<td class="n">${da(a.total)}</td></tr></tfoot></table></section>`
    );
  };

  Screens.liste = k => {
    const c = k === 'AR',
      all = db.docs.filter(d => d.kind === k),
      f = ui.lf[k],
      q = f[1].toLowerCase(),
      op = all.filter(d => E.open(d) > 0),
      F = { ouvertes: d => E.open(d) > 0, retard: d => E.late(d), soldees: d => E.open(d) <= 0, toutes: () => true },
      l = all
        .filter(F[f[0]])
        .filter(d => `${d.ref} ${d.label} ${E.party(d.party).name}`.toLowerCase().includes(q))
        .sort((a, b) => (F.ouvertes(a) && F.ouvertes(b) ? ((a.due || '9999') < (b.due || '9999') ? -1 : 1) : a.date < b.date ? 1 : -1));
    return (
      head(c ? 'Factures clients' : 'Factures fournisseurs', '', '', [
        ['Pas encore payées', op.length, da(sum(op, E.open))],
        ['En retard', op.filter(E.late).length, da(sum(op.filter(E.late), E.open))],
        ['Payées', all.length - op.length, da(sum(all.filter(F.soldees), d => d.amount))],
      ]) +
      tabs(k) +
      `<section class="panel"><header><div class="filters">${seg(
        'lf',
        [
          ['ouvertes', 'Pas encore payées'],
          ['retard', 'En retard'],
          ['soldees', 'Payées'],
          ['toutes', 'Toutes'],
        ],
        f[0],
        'État',
      )}<input class="in" data-c="lq" data-k="${k}" placeholder="Numéro, nom ou libellé" aria-label="Filtrer" value="${esc(f[1])}"></div><span class="mut">${pl(l.length, 'facture')}</span></header><div class="x">${docs(l, true)}</div></section>`
    );
  };

  Screens.tiers = id => {
    const p = E.party(id);
    if (!p) return Screens.none();
    const c = p.kind === 'AR',
      t = qs().get('t') || 'ouvertes',
      s = E.statement(id),
      o = E.openDocs(p.kind, id),
      dl = E.daysToPay(id),
      a = [0, 0, 0, 0, 0];
    o.forEach(d => (a[E.bucket(d)] += E.open(d)));
    const late = sum(o.filter(E.late), E.open),
      cr = E.credit(id);
    const body =
      t === 'releve'
        ? stmt(s)
        : t === 'reglements'
          ? paysT(db.pays.filter(x => x.party === id).reverse())
          : t === 'notes'
            ? notes(id)
            : docs(o);
    const tab = (k, n) => `<a href="#/tiers/${id}?t=${k}" class="${t === k ? 'on' : ''}">${n}</a>`;
    const mo = E.months().map(x => ({
      l: mon(x.k),
      in: sum(
        db.docs.filter(d => d.party === id && !d.opening && d.date.startsWith(x.k)),
        d => d.amount,
      ),
      out: sum(
        db.pays.filter(y => y.party === id && !y.opening && E.valid(y) && y.date.startsWith(x.k)),
        y => y.amount,
      ),
    }));
    return (
      head(
        (t === 'releve' ? '<span class="po">Relevé de compte, </span>' : '') + esc(p.name),
        [c ? 'Client' : E.charge(p) ? 'Charge' : 'Fournisseur', p.city, p.contact, p.tel].filter(Boolean).map(esc).join(', '),
        `${
          t === 'releve'
            ? '<button class="btn" data-a="print">Imprimer</button>'
            : `<a class="btn" href="#/rapport/${id}">Rapport à imprimer</a>`
        }${c && late ? `<a class="btn" href="#/relance/${id}">Lettre de relance</a>` : ''}${
          c
            ? ''
            : `<button class="btn" data-a="charge" data-v="${id}">${E.charge(p) ? 'Mettre dans Fournisseurs' : 'Mettre dans Charges'}</button>`
        }<a class="btn" href="#/modifier/${id}">Modifier</a><a class="btn p" href="#/saisie/${c ? 'encaissement' : 'paiement'}?party=${id}">${c ? 'Encaisser' : 'Payer'}</a>`,
        [
          [c ? 'Il me doit' : 'Je lui dois', da(s.balance), pl(o.length, 'facture à payer', 'factures à payer')],
          ['En retard', da(late), late ? `depuis ${pl(Math.max(...o.map(E.late)), 'jour')}` : 'Rien en retard', '', late ? 'bad' : ''],
          ['Paie en moyenne en', dl === null ? '–' : pl(dl, 'jour')],
          ...(p.limit
            ? [['Crédit encore possible', da(p.limit - s.balance), `plafond ${num(p.limit)}`, '', p.limit < s.balance ? 'bad' : '']]
            : []),
        ],
      ) +
      `<div class="cols ${t === 'releve' ? 'rel' : ''}"><div>
  <section class="panel"><nav class="tabs" aria-label="Rubriques">${tab('ouvertes', 'Factures à payer')}${tab('releve', 'Relevé de compte')}${tab('reglements', 'Paiements')}${c ? tab('notes', 'Appels') : ''}</nav><div class="x">${body}</div></section><section class="panel"><header><h2>Facturé et payé, 6 mois</h2></header>${bars(mo, { n: ['Facturé', 'Payé'] })}</section></div>
  <aside><section class="panel"><header><h2>Par retard</h2></header><dl class="kv leg">${AGE.map(
    (n, i) => `<div><dt style="--c:${COL[i]}">${n}</dt><dd>${m(a[i])}</dd></div>`,
  ).join('')}${cr ? `<div><dt style="--c:#a9baba">Avance</dt><dd>${sg()}−${num(cr)}</dd></div>` : ''}</dl></section></aside></div>`
    );
  };

  Screens.facture = id => {
    const d = E.doc(id);
    if (!d) return Screens.none();
    const c = d.kind === 'AR',
      o = E.open(d),
      ps = db.pays.filter(p => p.alloc.some(a => a.doc === id)),
      pr = E.promise(d);
    return (
      head(
        d.opening ? esc(d.ref) : `Facture ${esc(d.ref)}`,
        `${party(d.party)}, ${esc(d.label)}`,
        (d.spot ? '' : `<a class="btn" href="#/modifier/${id}">Modifier</a>`) +
          (o > 0
            ? `<a class="btn p" href="#/saisie/${c ? 'encaissement' : 'paiement'}?party=${d.party}&doc=${id}">${c ? 'Encaisser' : 'Payer'}</a>`
            : ''),
      ) +
      `<section class="panel"><dl class="fields"><div><dt>Montant</dt><dd class="big">${da(d.amount)}</dd></div><div><dt>Reste dû</dt><dd class="big">${da(o)}</dd></div><div><dt>État</dt><dd>${docSt(d)}</dd></div><div><dt>Numéro Rassid</dt><dd>${d.id}</dd></div><div><dt>Date</dt><dd>${dt(d.date)}</dd></div><div><dt>À payer avant le</dt><dd>${due(d)}</dd></div>${pr ? `<div><dt>Paiement promis</dt><dd>${dt(pr)}</dd></div>` : ''}</dl></section><section class="panel"><header><h2>Paiements de cette facture</h2></header><div class="x">${paysT(ps)}</div></section>`
    );
  };

  Screens.recouvrement = id => {
    const m1 = {};
    E.openDocs('AR')
      .filter(E.late)
      .forEach(d => (m1[d.party] = m1[d.party] || []).push(d));
    const Q = Object.entries(m1)
      .map(([p, l]) => ({ p: E.party(p), l, t: sum(l, E.open), d: Math.max(...l.map(E.late)) }))
      .sort((a, b) => b.t * b.d - a.t * a.d);
    if (!Q.length)
      return (
        head('Appels clients') +
        '<section class="panel"><p class="empty">Aucun client en retard. Les factures échues apparaîtront ici.</p></section>'
      );
    const s = Q.find(q => q.p.id === id) || Q[0];
    const br = Q.filter(q => q.l.some(d => E.promise(d) && E.promise(d) < today)),
      ok = Q.flatMap(q => q.l).filter(d => E.promise(d) >= today);
    return (
      head('Appels clients', 'Commencez par le premier de la liste : c’est le plus important.', '', [
        ['En retard', da(sum(Q, q => q.t)), pl(Q.length, 'client')],
        ['Promis', da(sum(ok, E.open)), pl(ok.length, 'facture')],
        ['Promesses non tenues', da(sum(br, q => q.t)), pl(br.length, 'client'), '', br.length ? 'bad' : ''],
        ['Retard le plus long', pl(Math.max(...Q.map(q => q.d)), 'jour')],
      ]) +
      `<div class="work"><section class="panel"><ul class="queue">${Q.map(q => {
        const pr = q.l.map(E.promise).filter(Boolean).sort().pop();
        return `<li><a href="#/recouvrement/${q.p.id}" class="${q === s ? 'on' : ''}"><b>${esc(q.p.name)}</b><b class="n">${num(q.t)}</b><span>${
          pr ? (pr < today ? 'Promesse manquée du ' : 'Promis pour le ') + short(pr) : 'Retard de ' + pl(q.d, 'jour')
        }</span>${
          pr && pr >= today ? st('g', 'Promis') : pr || (q.d > 45 && q.t > 5e5) ? st('r', 'Urgent') : st('a', 'À appeler')
        }</a></li>`;
      }).join('')}</ul></section>
  <div><section class="panel"><header><h2>${party(s.p.id)}</h2><span>${esc(s.p.contact)}, <b>${esc(s.p.tel)}</b></span></header><div class="x"><table><thead><tr><th>Facture</th><th>À payer avant le</th><th>État</th><th class="n">Reste dû</th><th></th></tr></thead><tbody>${s.l
    .map(
      d =>
        `<tr><td>${docA(d)}<small>${esc(d.label)}</small></td><td>${dt(d.due)}</td><td>${docSt(d)}</td><td class="n b">${num(E.open(d))}</td><td class="n"><a href="#/saisie/encaissement?party=${s.p.id}&doc=${d.id}">Encaisser</a></td></tr>`,
    )
    .join('')}</tbody></table></div></section>
  <section class="panel"><header><h2>Noter un appel</h2></header>${err()}<form data-f="note" data-p="${s.p.id}"><div class="form"><label>Facture<select name="doc">${opts(s.l.map(d => [d.id, `${d.ref}, ${num(E.open(d))}`]))}</select></label><label>Paiement promis le<input class="in" type="date" name="promise" min="${today}"></label><label class="w">Ce que le client a dit<input class="in" name="text" maxlength="200"></label><div style="align-self:end"><button class="btn p">Enregistrer l’appel</button></div></div></form></section><section class="panel"><header><h2>Appels déjà notés</h2></header>${notes(s.p.id)}</section></div></div>`
    );
  };
})();
