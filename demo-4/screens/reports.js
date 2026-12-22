/* Historique, the reports to print, and the Excel files. */
(() => {
  const { sum } = Rassid;
  const { dt, head, da, pl, opts, esc, num, ic, m, card, donut, bars, mon } = UI;
  const { db, E, today } = Books;
  const { qs } = Nav;
  const { ui, party, accN, docA, docT, due, stmt } = Parts;

  // what the filters of Historique let through, for the screen and for the Excel file
  const moves = () => {
    const { acc, dir, q } = ui.jf;
    return db.pays.filter(
      p =>
        E.settled(p) &&
        (!acc || p.account === acc) &&
        (!dir || p.dir === dir) &&
        (!q || `${p.id} ${p.label} ${E.party(p.party)?.name || ''}`.toLowerCase().includes(q.toLowerCase())),
    );
  };

  function excel(k) {
    const H =
      k === 'J'
        ? [
            ['Date', 'Pièce', 'Nom', 'Libellé', 'Compte', 'Entrée', 'Sortie'],
            ...moves().map(p => [
              dt(p.settledOn),
              p.id,
              E.party(p.party)?.name,
              p.label,
              E.account(p.account)?.name,
              p.dir === 'in' ? p.amount : '',
              p.dir === 'out' ? p.amount : '',
            ]),
          ]
        : [
            ['Nom', 'Pas en retard', '1-30', '31-60', '61-90', '+90', 'Total'],
            ...E.aging(k).rows.map(r => [r.party.name, ...r.b, r.total]),
          ];
    const safe = v => {
        v = String(v ?? '');
        if (/^[=+\-@\t]/.test(v)) v = "'" + v;
        return `"${v.replace(/"/g, '""')}"`;
      },
      a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + H.map(r => r.map(safe).join(';')).join('\r\n')], { type: 'text/csv' }));
    a.download = `rassid-${k === 'J' ? 'journal' : 'balance'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  Screens.journal = () => {
    const f = ui.jf,
      a = qs().get('acc');
    if (a !== null) {
      f.acc = a;
    }
    const l = moves().sort((x, y) => (x.settledOn < y.settledOn ? 1 : x.settledOn > y.settledOn ? -1 : x.id < y.id ? 1 : -1)),
      i = sum(
        l.filter(p => p.dir === 'in'),
        p => p.amount,
      ),
      o = sum(
        l.filter(p => p.dir === 'out'),
        p => p.amount,
      );
    return (
      head(
        'Historique',
        '',
        '<button class="btn" data-a="print">Imprimer</button><button class="btn" data-a="csv" data-v="J">Excel</button>',
        [
          ['Entrées', da(i), pl(l.filter(p => p.dir === 'in').length, 'mouvement')],
          ['Sorties', da(o), pl(l.filter(p => p.dir === 'out').length, 'mouvement')],
          ['Différence', da(i - o)],
        ],
      ) +
      `<section class="panel"><header><div class="filters"><select data-c="jacc" aria-label="Compte">${opts(
        [['', 'Tous les comptes'], ...db.accounts.map(a => [a.id, a.name])],
        f.acc,
      )}</select><select data-c="jdir" aria-label="Sens">${opts(
        [
          ['', 'Entrées et sorties'],
          ['in', 'Entrées'],
          ['out', 'Sorties'],
        ],
        f.dir,
      )}</select><input class="in" data-c="jq" placeholder="Nom, numéro ou libellé" aria-label="Filtrer" value="${esc(f.q)}"></div><span class="mut">${pl(l.length, 'mouvement')}</span></header><div class="x"><table><thead><tr><th>Date</th><th>Pièce</th><th>Nom</th><th>Libellé</th><th>Mode</th><th>Compte</th><th class="n">Entrée</th><th class="n">Sortie</th></tr></thead><tbody>${
        l
          .map(
            p =>
              `<tr><td>${dt(p.settledOn)}</td><td>${p.id}</td><td>${party(p.party)}</td><td>${esc(p.label)}</td><td>${p.method}</td><td>${accN(p.account)}</td><td class="n">${p.dir === 'in' ? num(p.amount) : ''}</td><td class="n">${p.dir === 'out' ? num(p.amount) : ''}</td></tr>`,
          )
          .join('') ||
        `<tr><td colspan="8" class="mut">${
          db.pays.some(E.settled) ? 'Aucun mouvement pour ce filtre.' : 'Aucun mouvement. Vos encaissements et paiements apparaîtront ici.'
        }</td></tr>`
      }</tbody><tfoot><tr><td colspan="6">Total</td><td class="n">${num(i)}</td><td class="n">${num(o)}</td></tr></tfoot></table></div></section>`
    );
  };

  Screens.rapports = () => {
    const box = (k, t, all, one, i) => {
      const a = E.aging(k),
        bal = {};
      a.rows.forEach(r => (bal[r.party.id] = r.total));
      const ps = db.parties.filter(p => p.kind === k).sort((x, y) => (bal[y.id] || 0) - (bal[x.id] || 0));
      return `<section class="panel"><header><h2>${t}</h2><b>${num(a.total)}</b></header><a href="#/rapport/${k}">${ic(i)}<b>Rapport général</b><span>${all}</span></a><label class="pick">${one}<select data-c="rap" ${ps.length ? '' : 'disabled'}><option value="">${ps.length ? 'Choisir un nom' : 'Aucun nom pour le moment'}</option>${ps
        .map(p => `<option value="${p.id}">${esc(p.name)}${bal[p.id] ? `, ${num(bal[p.id])}` : ''}</option>`)
        .join('')}</select></label></section>`;
    };
    return (
      head('Rapports') +
      `<div class="ops">${box('AR', 'Crédit clients', 'Tous les clients, et combien', 'Un seul client', 'clients')}${box(
        'AP',
        'Dettes et charges',
        'Fournisseurs et charges, et combien',
        'Un seul fournisseur ou une charge',
        'fournisseurs',
      )}<section class="panel"><header><h2>Mon argent</h2></header><a href="#/situation">${ic('situation')}<b>Ce que j’ai, ce que je dois</b><span>Banque, caisse, crédits et dettes</span></a><a href="#/flux">${ic('flux')}<b>Mois par mois</b><span>Entrées et sorties</span></a></section></div>`
    );
  };

  // id is AR (all clients), AP (all suppliers and charges), or one person
  Screens.rapport = id => {
    const all = id === 'AR' || id === 'AP',
      p = all ? null : E.party(id),
      day = dt(today, { day: 'numeric', month: 'long', year: 'numeric' }),
      acts = '<a class="btn" href="#/rapports">Tous les rapports</a><button class="btn p" data-a="print">Imprimer</button>';
    if (all) {
      const c = id === 'AR',
        a = E.aging(id),
        rows = a.rows.slice().sort((x, y) => y.total - x.total),
        late = r => r.total - r.b[0],
        G = (
          c
            ? [['', rows]]
            : [
                ['Fournisseurs', rows.filter(r => !E.charge(r.party))],
                ['Charges', rows.filter(r => E.charge(r.party))],
              ]
        ).filter(g => g[1].length),
        adv = sum(
          db.parties.filter(x => x.kind === id),
          x => E.credit(x.id),
        );
      return (
        head(c ? 'Ce que les clients me doivent' : 'Ce que je dois', `Rapport général au ${day}, en dinars.`, acts, [
          ['Total', num(a.total), pl(rows.length, 'nom')],
          ['En retard', num(sum(rows, late)), pl(rows.filter(late).length, 'nom')],
          ['Pas en retard', num(a.b[0])],
        ]) +
        `<section class="panel x">${
          rows.length
            ? `<table><thead><tr><th>Nom</th><th>Téléphone</th><th class="n">Factures</th><th class="n">En retard</th><th class="n">${c ? 'Il me doit' : 'Je dois'}</th></tr></thead><tbody>${G.map(
                ([t, g]) =>
                  (t
                    ? `<tr class="grpc"><td colspan="3">${t}</td><td class="n">${m(sum(g, late))}</td><td class="n">${num(sum(g, r => r.total))}</td></tr>`
                    : '') +
                  g
                    .map(
                      r =>
                        `<tr><td><a href="#/rapport/${r.party.id}">${esc(r.party.name)}</a></td><td>${esc(r.party.tel) || '–'}</td><td class="n">${E.openDocs(id, r.party.id).length}</td><td class="n ${late(r) ? 'red' : ''}">${m(late(r))}</td><td class="n b">${num(r.total)}</td></tr>`,
                    )
                    .join(''),
              ).join(
                '',
              )}</tbody><tfoot><tr><td colspan="3">Total</td><td class="n">${num(sum(rows, late))}</td><td class="n">${num(a.total)}</td></tr></tfoot></table>`
            : `<p class="empty">${c ? 'Aucun client ne vous doit d’argent.' : 'Vous ne devez rien.'}</p>`
        }</section>${adv ? `<p class="foot">Avances déjà ${c ? 'reçues des clients' : 'versées'}, pas déduites ici : ${da(adv)}.</p>` : ''}`
      );
    }
    if (!p) return Screens.none();
    const c = p.kind === 'AR',
      o = E.openDocs(p.kind, id).sort((x, y) => (x.date < y.date ? -1 : 1)),
      s = E.statement(id),
      late = sum(o.filter(E.late), E.open);
    return (
      head(
        esc(p.name),
        `${[c ? 'Client' : E.charge(p) ? 'Charge' : 'Fournisseur', p.city, p.tel]
          .filter(Boolean)
          .map(esc)
          .join(', ')}. Rapport au ${day}, en dinars.`,
        acts,
        [
          [c ? 'Il me doit' : 'Je lui dois', num(s.balance), pl(o.length, 'facture à payer', 'factures à payer')],
          ['En retard', num(late), '', '', late ? 'bad' : ''],
          ['Pas en retard', num(sum(o, E.open) - late)],
        ],
      ) +
      `<section class="panel"><header><h2>Factures pas encore payées</h2></header><div class="x">${
        o.length
          ? `<table><thead><tr><th>Facture</th><th>Libellé</th><th>Date</th><th>À payer avant le</th><th>État</th><th class="n">Montant</th><th class="n">Reste dû</th></tr></thead><tbody>${o
              .map(
                x =>
                  `<tr><td>${docA(x)}</td><td>${esc(x.label)}</td><td>${dt(x.date)}</td><td>${due(x)}</td><td>${docT(x)}</td><td class="n">${num(x.amount)}</td><td class="n b">${num(E.open(x))}</td></tr>`,
              )
              .join('')}</tbody><tfoot><tr><td colspan="6">Total</td><td class="n">${num(sum(o, E.open))}</td></tr></tfoot></table>`
          : '<p class="empty">Aucune facture à payer.</p>'
      }</div></section><section class="panel"><header><h2>Toutes les factures et tous les paiements</h2></header><div class="x">${s.lines.length ? stmt(s) : '<p class="empty">Aucun mouvement.</p>'}</div></section>`
    );
  };

  Screens.situation = () => {
    const p = E.position(),
      ar = E.aging('AR').total,
      ap = E.aging('AP').total,
      ad = sum(
        db.parties.filter(x => x.kind === 'AR'),
        x => E.credit(x.id),
      ),
      sd = sum(
        db.parties.filter(x => x.kind === 'AP'),
        x => E.credit(x.id),
      ),
      R = (t, v) => `<tr><td>${t}</td><td class="n">${num(v)}</td></tr>`,
      A = p.balance + p.inHand + ar + sd,
      L = p.issued + ap + ad;
    const RT = `<nav class="tabs" aria-label="Rapports"><a class="on" href="#/situation">Ce que j’ai, ce que je dois</a><a href="#/flux">Mois par mois</a></nav>`;
    return (
      head(
        'Ce que j’ai, ce que je dois',
        `Au ${dt(today, { day: 'numeric', month: 'long', year: 'numeric' })}, en dinars.`,
        '<button class="btn" data-a="print">Imprimer</button>',
        [
          ['Ce que j’ai', num(A)],
          ['Ce que je dois', num(L)],
          ['Ce qui reste à l’entreprise', num(A - L)],
        ],
      ) +
      RT +
      `<div class="grid">${card(
        'c7',
        'Ce que j’ai',
        `<table><tbody>${p.rows.map(r => R(esc(r.a.name), r.balance)).join('')}${R('Chèques reçus, pas encore encaissés', p.inHand)}${R('Factures clients à encaisser', ar)}${sd ? R('Avances aux fournisseurs', sd) : ''}</tbody><tfoot>${R('Total', A)}</tfoot></table>`,
      )}${card(
        'c5',
        'Répartition',
        donut([['Comptes', p.balance], ['Chèques', p.inHand], ['Factures', ar], ...(sd ? [['Avances', sd]] : [])], 'dinars'),
      )}${card(
        'c7',
        'Ce que je dois',
        `<table><tbody>${R('Chèques donnés, pas encore débités', p.issued)}${(o =>
          R('Dettes fournisseurs', o.sup) + (o.cost ? R('Charges : salaires, CNAS, impôts, loyer…', o.cost) : ''))(
          E.owed(),
        )}${ad ? R('Avances reçues des clients', ad) : ''}</tbody><tfoot>${R('Total', L)}</tfoot></table>`,
      )}${card(
        'c5',
        'À qui je dois le plus',
        `<div class="hb">${(() => {
          const z = E.aging('AP').rows;
          return z
            .slice(0, 4)
            .map(
              x =>
                `<a href="#/tiers/${x.party.id}"><div><span>${esc(x.party.name)}</span><span>${num(x.total)}</span></div><u><i style="width:${(x.b[0] / z[0].total) * 100}%"></i><i style="width:${((x.total - x.b[0]) / z[0].total) * 100}%"></i></u></a>`,
            )
            .join('');
        })()}</div>`,
      )}</div>`
    );
  };

  Screens.flux = () => {
    const l = E.months(),
      n = k => {
        const t = dt(k + '-01', { month: 'long', year: 'numeric' });
        return t[0].toUpperCase() + t.slice(1);
      };
    return (
      head(
        'Mois par mois',
        'L’argent réellement entré et sorti, tous comptes réunis.',
        '<button class="btn" data-a="print">Imprimer</button>',
        [
          ['Entrées, 6 mois', da(sum(l, x => x.in))],
          ['Sorties, 6 mois', da(sum(l, x => x.out))],
          ['Différence', da(sum(l, x => x.net))],
        ],
      ) +
      '<nav class="tabs" aria-label="Rapports"><a href="#/situation">Ce que j’ai, ce que je dois</a><a class="on" href="#/flux">Mois par mois</a></nav>' +
      `<section class="panel"><header><h2>Entrées et sorties</h2></header>${bars(
        l.map(x => ({ l: mon(x.k), in: x.in, out: x.out })),
        { net: 1 },
      )}</section><section class="panel x"><table><thead><tr><th>Mois</th><th class="n">Entrées</th><th class="n">Sorties</th><th class="n">Différence</th></tr></thead><tbody>${l
        .map(
          x =>
            `<tr><td>${n(x.k)}</td><td class="n">${num(x.in)}</td><td class="n">${num(x.out)}</td><td class="n b ${x.net < 0 ? 'red' : ''}">${num(x.net)}</td></tr>`,
        )
        .join(
          '',
        )}</tbody><tfoot><tr><td>Total</td><td class="n">${num(sum(l, x => x.in))}</td><td class="n">${num(sum(l, x => x.out))}</td><td class="n">${num(sum(l, x => x.net))}</td></tr></tfoot></table></section>`
    );
  };

  window.Excel = excel;

  // A polite letter asking one client to pay what is late. Official paper: always in French.
  Screens.relance = id => {
    const p = E.party(id),
      o = p?.kind === 'AR' ? E.openDocs('AR', id).filter(E.late) : [];
    if (!o.length) return Screens.none();
    const total = sum(o, E.open),
      day = new Date(today).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    return (
      head(
        'Lettre de relance',
        esc(p.name),
        `<a class="btn" href="#/tiers/${id}">Retour au client</a><button class="btn p" data-a="print">Imprimer</button>`,
      ) +
      `<section class="panel letter" lang="fr" dir="ltr"><p class="on">Le ${day}</p><p><b>${esc(p.name)}</b>${p.city ? `<br>${esc(p.city)}` : ''}</p>
  <p><b>Objet : relance pour règlement de factures échues</b></p><p>Madame, Monsieur,</p>
  <p>Sauf erreur de notre part, les factures suivantes, arrivées à échéance, restent impayées à ce jour :</p>
  <table><thead><tr><th>Facture</th><th>Date</th><th>Échéance</th><th class="n">Reste à payer (DA)</th></tr></thead><tbody>${o
    .map(d => `<tr><td>${esc(d.ref || d.label)}</td><td>${dt(d.date)}</td><td>${dt(d.due)}</td><td class="n">${num(E.open(d))}</td></tr>`)
    .join('')}</tbody><tfoot><tr><td colspan="3">Total dû</td><td class="n">${num(total)}</td></tr></tfoot></table>
  <p>Soit : ${Words.dinars(total)}.</p>
  <p>Nous vous serions reconnaissants de bien vouloir procéder à leur règlement dans les meilleurs délais. Si ce paiement a été effectué entre-temps, nous vous prions de ne pas tenir compte de ce courrier.</p>
  <p>Veuillez agréer, Madame, Monsieur, l’expression de nos salutations distinguées.</p><p class="on">La Direction</p></section>`
    );
  };
})();
