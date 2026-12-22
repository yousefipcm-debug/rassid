/* Typing something in: money in, money out, invoices, new names, and paying several invoices. */
(() => {
  const { sum, diff } = Rassid;
  const { dt, num, parse, esc, head, opts, ic, da, pl } = UI;
  const { today, E, bank, db } = Books;
  const { qs, NEW } = Nav;
  const { ui, entry, err, docSt, accN, party, docA } = Parts;

  // the usual charges, offered until the owner has their own
  const USUAL = [
    ['Salaires', /salaire|paie|personnel|أجور|رواتب/i, 'الأجور'],
    ['CNAS', /cnas/i, 'CNAS'],
    ['Impôts', /imp[oô]t|ضرائب/i, 'الضرائب'],
    ['Loyer', /loyer|كراء|إيجار/i, 'الكراء'],
    ['Sonelgaz', /sonelgaz|سونلغاز/i, 'سونلغاز'],
  ];

  const SPOT = ['Essence', 'Repas', 'Transport', 'Réparation', 'Fournitures'];

  Screens.saisie = k => {
    const K = Entry.KIND[k];
    if (!K) return Screens.none();
    const key = location.hash;
    if (ui.entry?.key !== key) {
      const thisMonth = dt(today, { month: 'long', year: 'numeric' }).replace(/^./, x => x.toUpperCase());
      const start = entry.blank(k, {
        party: E.party(qs().get('party')),
        doc: E.doc(qs().get('doc')),
        account: bank(),
        ref: k === 'charge' ? thisMonth : '',
      });
      ui.entry = { ...start, key, amount: start.amount ? num(start.amount) : '' };
    }
    const F = ui.entry;
    const c = K.side === 'AR',
      L = c ? 'Client' : 'Fournisseur',
      ps = db.parties.filter(p => p.kind === K.side),
      p = ps.find(x => x.name === F.party),
      o = p ? E.openDocs(K.side, p.id) : [],
      al = sum(Object.values(F.alloc), x => x),
      amt = parse(F.amount);
    const I = (n, l, x = '', cl = '') => `<label class="${cl}">${l}<input class="in" name="${n}" value="${esc(F[n])}" ${x}></label>`;
    const cur = E.available(F.account),
      aft = c ? (F.method === 'Chèque' ? cur : cur + amt) : cur - amt,
      KV = (t, v, x = '') => `<div><dt>${t}</dt><dd class="${x}">${v}</dd></div>`;
    const ops = '<a class="btn" href="#/operations">Toutes les opérations</a>',
      ch = k === 'charge' || !!K.spot;
    if (K.person)
      return (
        head(NEW.find(n => n[0].endsWith(k))[1], 'Le nom suffit. Le reste peut attendre.', ops) +
        `<form data-f="entry" data-k="${k}" novalidate><div class="cols"><div>${err()}<div class="form easy">${I(
          'party',
          c ? 'Nom du client' : 'Nom du fournisseur',
          'autocomplete="off" required',
          'w',
        )}${I('tel', 'Téléphone', 'type="tel" autocomplete="off"')}${I('city', 'Ville', 'autocomplete="off"')}${I(
          'amount',
          c ? 'Il me doit déjà' : 'Je lui dois déjà',
          'inputmode="numeric" autocomplete="off" placeholder="0"',
          'w amt',
        )}${amt > 0 ? I('due', 'À payer avant le (si vous le savez)', 'type="date"', 'w') : ''}</div></div><aside class="sum"><h2>Ce que ça change</h2><dl class="kv">${KV(
          c ? 'Crédit clients, après' : 'Dettes fournisseurs, après',
          num((c ? E.aging('AR').total : E.owed().sup) + amt),
          'b',
        )}</dl><button class="btn p">Enregistrer</button></aside></div></form>`
      );
    const hasBank = bank().type === 'Banque',
      banks = db.accounts.filter(x => x.type === 'Banque'),
      bal = p ? E.statement(p.id).balance : 0,
      owed = sum(o, E.open);
    const fits = x => (K.pays && !K.spot) || c || E.charge(x) === ch,
      top6 = [
        ...(K.spot ? [] : E.aging(K.side).rows)
          .filter(x => fits(x.party))
          .sort((x, y) => y.total - y.b[0] - (x.total - x.b[0]) || y.total - x.total)
          .map(x => ({ n: x.party.name, v: x.total })),
        ...(K.pays && !K.spot
          ? []
          : ps.filter(x => fits(x) && (K.spot || !E.openDocs(K.side, x.id).length)).map(x => ({ n: x.name, v: 0 }))),
        ...(K.spot
          ? SPOT.map(n => (Arabic.on ? Arabic.tr(n) : n))
              .filter(n => !ps.some(x => x.name === n))
              .map(n => ({ n, v: 0 }))
          : []),
        ...(k === 'charge' ? USUAL.filter(u => !ps.some(x => u[1].test(x.name))).map(u => ({ n: u[Arabic.on ? 2 : 0], v: 0 })) : []),
      ].slice(0, ch ? 8 : 6);
    const who =
      I(
        'party',
        K.spot
          ? 'Quelle dépense ?'
          : K.pays
            ? c
              ? 'Qui m’a payé ?'
              : 'Qui ai-je payé ?'
            : c
              ? 'Quel client ?'
              : ch
                ? 'Quelle charge ?'
                : 'Quel fournisseur ?',
        'list="pl" autocomplete="off" required placeholder="Écrivez un nom ou choisissez ci-dessous"',
        'w',
      ) +
      `<datalist id="pl">${ps.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>` +
      (top6.length
        ? `<div class="w chips">${top6
            .map(
              x =>
                `<button type="button" data-a="who" data-v="${esc(x.n)}" aria-pressed="${x.n === F.party}">${esc(x.n)}${x.v ? `<small>${num(x.v)}</small>` : ''}</button>`,
            )
            .join('')}</div>`
        : '');
    const how = `<div class="w"><b>Comment ?</b><div class="how" role="group" aria-label="Comment">${(hasBank
      ? ['Espèces', 'Chèque', 'Virement']
      : ['Espèces']
    )
      .map(x => `<button type="button" data-a="how" data-v="${x}" aria-pressed="${x === F.method}">${x}</button>`)
      .join('')}</div></div>`;
    const acc =
      F.method && F.method !== 'Espèces' && banks.length > 1
        ? `<label class="w">${c ? 'Sur quel compte ?' : 'Depuis quel compte ?'}<select name="account">${opts(
            banks.map(x => [x.id, x.name]),
            F.account,
          )}</select></label>`
        : '';
    const chq =
      F.method === 'Chèque'
        ? I('num', 'Numéro du chèque', 'autocomplete="off"') +
          I('chdue', 'Date du chèque', 'type="date"') +
          (c ? I('bank', 'Banque du chèque') : '')
        : '';
    const inv =
      K.pays && !K.spot && p
        ? `<div class="sec"><h2>Factures payées</h2><span>Les plus anciennes d’abord</span></div>${
            o.length
              ? `<div class="x"><table><tbody>${o
                  .map(
                    d =>
                      `<tr><td>${esc(d.ref)}<small>${esc(d.label)}</small></td><td>${docSt(d)}</td><td class="n">${num(E.open(d))}</td><td class="n"><input class="in n" name="al:${d.id}" inputmode="numeric" placeholder="0" aria-label="Montant payé sur ${esc(d.ref)}" value="${F.alloc[d.id] ? num(F.alloc[d.id]) : ''}"></td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : '<p class="empty">Aucune facture à payer. Le montant sera gardé comme avance.</p>'
          }`
        : '';
    return (
      head(
        NEW.find(n => n[0].endsWith(k))[1],
        F.party && !p && !K.spot ? `« ${esc(F.party)} » est nouveau : sa fiche sera créée.` : '',
        (k === 'paiement' ? '<a class="btn" href="#/paiements">Payer plusieurs factures</a>' : '') + ops,
      ) +
      `<form data-f="entry" data-k="${k}" novalidate><div class="cols"><div>${err()}<div class="form easy">${who}${I(
        'amount',
        'Combien ?',
        'inputmode="numeric" autocomplete="off" placeholder="0"',
        'w amt',
      )}${
        K.pays && !K.spot && owed && amt !== owed
          ? `<div class="w chips"><button type="button" data-a="full" data-v="${owed}">${c ? 'Il a tout payé' : 'J’ai tout payé'}<small>${num(owed)}</small></button></div>`
          : ''
      }${
        K.pays
          ? how + acc + chq
          : I('ref', ch ? 'Pour quel mois ?' : 'Numéro de facture', 'autocomplete="off"') + I('due', 'À payer avant le', 'type="date"')
      }</div>
  <button type="button" class="det" data-a="det" aria-expanded="${!!ui.det}">${ic('right')}Plus de détails<span>${K.pays && !K.spot ? 'date, libellé, factures payées' : 'date, libellé'}</span></button>${
    ui.det ? `<div class="form">${I('date', 'Date', 'type="date"')}${I('label', 'Libellé')}</div>${inv}` : ''
  }</div>
  <aside class="sum"><h2>Ce que ça change</h2><dl class="kv">${
    K.pays
      ? (K.spot
          ? KV('Dépense', num(amt), 'b')
          : KV(c ? 'Il me doit aujourd’hui' : 'Je lui dois aujourd’hui', num(Math.max(0, bal))) +
            KV('Après', num(Math.max(0, bal - amt)), 'b')) +
        (K.spot
          ? ''
          : amt > al
            ? KV('Gardé en avance', num(amt - al))
            : amt < al
              ? KV('Trop réparti sur les factures', num(al - amt), 'red')
              : '') +
        (F.method ? KV(`${accN(F.account)}, après`, num(aft), aft < 0 ? 'red' : '') : '')
      : KV(c ? 'Il me doit aujourd’hui' : 'Je lui dois aujourd’hui', num(bal)) +
        KV(ch ? 'Après cette charge' : 'Après cette facture', num(bal + amt), 'b')
  }</dl>${
    K.pays && F.method === 'Chèque'
      ? `<p class="mut">${
          c
            ? 'Le chèque entrera dans le solde quand la banque l’aura encaissé.'
            : 'Le chèque sortira du solde quand la banque l’aura débité.'
        }</p>`
      : ''
  }<button class="btn p">Enregistrer</button></aside></div></form>`
    );
  };

  Screens.paiements = () => {
    if (!E.openDocs('AP').length)
      return (
        head('Payer plusieurs factures', '', '<a class="btn" href="#/operations">Toutes les opérations</a>') +
        '<section class="panel"><p class="empty">Rien à payer. Saisissez une facture fournisseur et elle apparaîtra ici.</p></section>'
      );
    const l = E.openDocs('AP'),
      { how, lines: sel, total: t, available: av, no } = entry.planMany(ui),
      banks = db.accounts.filter(a => a.type === 'Banque'),
      G = [
        ['En retard', d => E.late(d)],
        ['Dans les 7 jours', d => d.due && !E.late(d) && diff(d.due, today) <= 7],
        ['Plus tard', d => d.due && diff(d.due, today) > 7],
        ['Sans date', d => !d.due],
      ];
    return (
      head(
        'Payer plusieurs factures',
        'Cochez les factures à payer. Pour n’en payer qu’une partie, changez le montant dans « Je paie ».',
        '<a class="btn" href="#/operations">Toutes les opérations</a>',
        [
          [
            'Total à payer',
            da(sum(l, E.open)),
            (o => (o.cost ? `Fournisseurs ${num(o.sup)}<br>Charges ${num(o.cost)}` : pl(l.length, 'facture')))(E.owed()),
          ],
          ...G.filter(([, f], i) => i < 3 || l.some(f)).map(([n, f]) => [
            n,
            da(sum(l.filter(f), E.open)),
            pl(l.filter(f).length, 'facture'),
          ]),
        ],
      ) +
      `<section class="panel x"><table><thead><tr><th></th><th>Fournisseur</th><th>Facture</th><th>À payer avant le</th><th class="n">Reste dû</th><th class="n">Je paie</th></tr></thead><tbody>${G.map(
        ([n, f]) => {
          const g = l.filter(f);
          return g.length
            ? `<tr class="grpc"><td colspan="4">${n}</td><td class="n">${num(sum(g, E.open))}</td><td></td></tr>` +
                g
                  .map(
                    d =>
                      `<tr><td style="width:36px"><input type="checkbox" data-c="pick" value="${d.id}" aria-label="Payer ${esc(d.ref)}" ${ui.pick.has(d.id) ? 'checked' : ''} style="width:17px;height:17px;display:block"></td><td>${party(d.party)}<small>${esc(d.label)}</small></td><td>${docA(d)}</td><td>${E.late(d) || !d.due ? docSt(d) : dt(d.due, { day: 'numeric', month: 'long' })}</td><td class="n b">${num(E.open(d))}</td><td class="n part">${
                        ui.pick.has(d.id)
                          ? `<input class="in n" name="part:${d.id}" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Montant payé sur ${esc(d.ref)}" value="${(x => (x ? num(x) : ''))(ui.part[d.id] ?? E.open(d))}"><small>${(x =>
                              x > 0 ? `Il restera ${num(x)}` : x < 0 ? 'Plus que le reste dû' : 'Payée en entier')(
                              E.open(d) - (ui.part[d.id] ?? E.open(d)),
                            )}</small>`
                          : ''
                      }</td></tr>`,
                  )
                  .join('')
            : '';
        },
      ).join('')}</tbody></table></section>
  <div class="dock"><div class="seg" role="group" aria-label="Mode de paiement">${[
    ...(banks.length ? ['Virement', 'Chèque'] : []),
    'Espèces',
  ]
    .map(m => `<button type="button" data-a="payby" data-v="${m}" aria-pressed="${m === how}">${m}</button>`)
    .join('')}</div>${
    how === 'Espèces'
      ? ''
      : `<select data-c="payFrom" aria-label="Payer depuis">${opts(
          banks.map(a => [a.id, a.name]),
          ui.payFrom,
        )}</select>`
  }${
    how === 'Chèque'
      ? `<label>N° du chèque<input class="in" name="payNum" autocomplete="off" value="${esc(ui.payNum)}"></label><label>Date du chèque<input class="in" type="date" name="payDue" value="${ui.payDue}"></label>`
      : ''
  }<div>${how === 'Espèces' ? 'En caisse' : 'Disponible'}<strong>${num(av)}</strong></div><div>${sel.length ? pl(sel.length, 'facture') : 'Sélection'}<strong>${num(t)}</strong></div><div>Il restera<strong class="${av - t < 0 ? 'red' : ''}">${num(av - t)}</strong></div><button class="btn" data-a="run" ${no ? 'disabled' : ''}>${
    no || { Virement: 'Payer par virement', Chèque: 'Payer par chèque', Espèces: 'Payer en espèces' }[how]
  }</button></div>`
    );
  };
})();
