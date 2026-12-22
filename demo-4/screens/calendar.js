/* Calendrier, and the side panels for one day or one week. */
(() => {
  const { sum, diff, add } = Rassid;
  const { head, dt, da, pl, ic, esc, num } = UI;
  const { E, today, db } = Books;
  const { ui, flowT } = Parts;

  const dues = () => {
    const o = [];
    E.inHand().forEach(p => o.push({ date: p.cheque.due, amt: p.amount, pay: p, k: 'cheques' }));
    E.issued().forEach(p => o.push({ date: p.cheque.due, amt: p.amount, pay: p, k: 'issued', out: 1 }));
    E.openDocs('AR').forEach(d => {
      const pr = E.promise(d),
        ok = pr && pr >= today;
      o.push({ date: ok ? pr : d.due, amt: E.open(d), doc: d, k: ok ? 'promises' : 'clients', late: !ok && d.due < today });
    });
    E.openDocs('AP').forEach(d => o.push({ date: d.due, amt: E.open(d), doc: d, k: 'bills', out: 1, late: d.due < today }));
    return o.filter(x => x.date); // a debt without a date has no place here
  };

  const flat = w =>
    Object.entries(w.cells)
      .flatMap(([k, l]) => l.map(x => ({ ...x, k, out: k === 'issued' || k === 'bills' })))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

  const weekSheet = i => {
    const w = E.plan(ui.delay, ui.weeks).weeks[i];
    return (
      head(`Semaine du ${dt(w.from, { day: 'numeric', month: 'long' })}`, `Solde de départ : ${da(w.opening)}`, '', [
        ['Entrées', da(w.in)],
        ['Sorties', da(w.out)],
        ['Solde', da(w.closing), '', '', w.closing < db.floor ? 'bad' : ''],
      ]) + flowT(flat(w))
    );
  };

  const daySheet = d => {
    const l = dues().filter(x => x.date === d);
    return (
      head(
        dt(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()),
        '',
        '',
        [
          [
            'À recevoir',
            da(
              sum(
                l.filter(x => !x.out),
                x => x.amt,
              ),
            ),
          ],
          [
            'À payer',
            da(
              sum(
                l.filter(x => x.out),
                x => x.amt,
              ),
            ),
          ],
        ],
      ) + flowT(l)
    );
  };

  Screens.calendrier = () => {
    const [Y, M] = today.split('-').map(Number),
      b = new Date(Date.UTC(Y, M - 1 + ui.cal, 1, 12)),
      k = b.toISOString().slice(0, 7),
      s0 = Rassid.sunday(k + '-01'),
      all = dues(),
      mo = all.filter(x => x.date.startsWith(k)),
      i = mo.filter(x => !x.out),
      o = mo.filter(x => x.out),
      t = dt(k + '-01', { month: 'long', year: 'numeric' }),
      last = new Date(Date.UTC(Y, M + ui.cal, 0, 12)).toISOString().slice(0, 10),
      nd = Math.ceil((diff(last, s0) + 1) / 7) * 7;
    return (
      head('Calendrier', '', '', [
        ['À recevoir ce mois', da(sum(i, x => x.amt)), pl(i.length, 'paiement')],
        ['À payer ce mois', da(sum(o, x => x.amt)), pl(o.length, 'paiement')],
        [
          'Déjà en retard',
          da(
            sum(
              mo.filter(x => x.late),
              x => x.amt,
            ),
          ),
          pl(mo.filter(x => x.late).length, 'paiement'),
        ],
      ]) +
      `<section class="panel"><header><h2>${t[0].toUpperCase() + t.slice(1)}</h2><div class="filters"><button class="btn s" data-a="cal" data-v="-1" aria-label="Mois précédent">${ic('left')}</button><button class="btn s" data-a="cal" data-v="0">Aujourd’hui</button><button class="btn s" data-a="cal" data-v="1" aria-label="Mois suivant">${ic('right')}</button></div></header><div class="x"><div class="cal">${[
        'Dimanche',
        'Lundi',
        'Mardi',
        'Mercredi',
        'Jeudi',
        'Vendredi',
        'Samedi',
      ]
        .map(x => `<b>${x}</b>`)
        .join('')}${Array.from({ length: nd }, (_, n) => {
        const d = add(s0, n),
          l = all.filter(x => x.date === d),
          c = (d.startsWith(k) ? '' : 'off ') + (d === today ? 'now' : ''),
          body = `<span class="d">${+d.slice(8)}</span>${l
            .slice(0, 3)
            .map(
              x =>
                `<p class="${x.late ? 'lt' : x.out ? '' : 'inn'}"><span>${esc(E.party((x.doc || x.pay).party)?.name || '')}</span><span>${num(x.amt / 1000)}k</span></p>`,
            )
            .join('')}${l.length > 3 ? `<small>et ${l.length - 3} de plus</small>` : ''}`;
        return l.length ? `<button class="${c}" data-a="day" data-v="${d}">${body}</button>` : `<div class="${c}">${body}</div>`;
      }).join('')}</div></div></section>`
    );
  };

  window.Panels = { week: weekSheet, day: daySheet };
})();
