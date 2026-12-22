/* Accueil: the money now, what to do today, and the weeks ahead. */
const Screens = {};
(() => {
  const { sum } = Rassid;
  const { dt, opts, num, seg, head, ic, da, esc, pl, card, bars, short, mon, m, donut, AGE } = UI;
  const { E, db } = Books;
  const { ui, todos, left } = Parts;

  Screens[''] = () => {
    const pos = E.position(),
      pn = E.plan(ui.delay, ui.weeks),
      W = pn.weeks,
      fl = db.floor,
      un = sum(pn.uncounted, E.open),
      nd = sum(pn.undated, E.open),
      start = left(),
      low = pn.low,
      AR = E.aging('AR'),
      AP = E.owed(),
      long = i => dt(i, { day: 'numeric', month: 'long' }),
      first = W.find(w => w.closing < fl),
      T = todos(),
      hand = E.inHand();
    const ctl = `<div class="ctl"><label>Les clients paient <select data-c="delay">${opts(
      [
        [0, 'à la date prévue'],
        [15, '15 jours après'],
        [30, '30 jours après'],
      ],
      ui.delay,
    )}</select></label><label>Alerte sous <input class="in n" data-c="floor" inputmode="numeric" value="${num(fl)}"></label>${seg(
      'weeks',
      [
        [8, '8 semaines'],
        [13, '13 semaines'],
      ],
      ui.weeks,
      'Durée',
    )}</div>`;
    return (
      head(
        'Mon argent',
        first
          ? `Attention : l’argent risque de manquer la semaine du ${long(first.from)}.`
          : `Tout va bien : vous avez assez d’argent pour les ${ui.weeks} prochaines semaines.`,
        `<a class="btn p" href="#/saisie/encaissement">${ic('encaisser')}J’ai reçu de l’argent</a><a class="btn" href="#/saisie/paiement">${ic('payer')}J’ai payé</a>`,
        [
          [
            'En banque et en caisse',
            da(pos.balance),
            `${pos.issued ? `${num(pos.available)} une fois vos chèques débités` : ''}<em>${pos.rows
              .map(x => `<i><u>${esc(x.a.name)}</u><strong>${num(x.balance)}</strong></i>`)
              .join('')}</em>`,
            '/journal',
          ],
          ['Crédit clients', da(AR.total), `${num(AR.total - AR.b[0])} en retard`, '/clients'],
          [
            'Dettes fournisseurs',
            da(AP.sup),
            `${num(AP.supLate)} en retard${AP.cost ? `<em>+ Charges <strong>${num(AP.cost)}</strong></em>` : ''}`,
            '/fournisseurs',
          ],
          ['Chèques à encaisser', da(pos.inHand), pl(hand.length, 'chèque'), '/cheques'],
        ],
        'sq',
      ) +
      `<div class="grid">${
        start.some(x => !x.done)
          ? card(
              'c12 start',
              'Finir la mise en place',
              '<div>' +
                start
                  .map(
                    x =>
                      `<a href="#${x.href}" class="${x.done ? 'done' : ''}">${ic(x.icon)}<b>${x.name}</b><span>${x.done ? 'C’est fait' : x.what}</span></a>`,
                  )
                  .join('') +
                '</div>',
              '<button type="button" class="lk" data-a="nostart">Masquer</button>',
            )
          : ''
      }${card(
        'c7',
        `À faire aujourd’hui (${T.length})`,
        T.length ? `<div class="todo">${T.slice(0, 6).join('')}</div>` : '<p class="empty">Rien en attente aujourd’hui.</p>',
        T.length > 6 ? '<button class="btn s" data-a="inbox">Tout voir</button>' : '',
      )}
  ${card(
    'c5',
    'Qui me doit le plus',
    !AR.rows.length
      ? '<p class="empty">Vos clients apparaîtront ici.</p>'
      : `<div class="hb">${AR.rows
          .slice(0, 5)
          .map(
            x =>
              `<a href="#/tiers/${x.party.id}"><div><span>${esc(x.party.name)}</span><span>${num(x.total)}</span></div><u><i style="width:${(x.b[0] / AR.rows[0].total) * 100}%"></i><i style="width:${((x.total - x.b[0]) / AR.rows[0].total) * 100}%"></i></u></a>`,
          )
          .join('')}</div><p class="foot"><span class="key">Pas en retard</span> &nbsp; <span class="key r">En retard</span></p>`,
    '<a class="lk" href="#/clients">Clients</a>',
  )}</div>
  <button type="button" class="btn more" data-a="more" aria-expanded="${!!ui.more}">${
    ui.more ? 'Voir moins' : 'Voir plus : prévisions, comptes, mois par mois'
  }</button>
  ${
    ui.more
      ? `<div class="grid">${card(
          'c12',
          'Mon argent dans les semaines à venir',
          bars(
            W.map((w, i) => ({ l: i ? short(w.from) : 'En cours', in: w.in, out: w.out, bal: w.closing })),
            { line: 1, floor: fl, click: 1 },
          ) +
            (un
              ? `<p class="foot">Pas compté : ${da(un)} de factures en retard sans date promise. <a class="lk" href="#/recouvrement">Appeler ces clients</a></p>`
              : '') +
            (nd ? `<p class="foot">Pas compté : ${da(nd)} sans date de paiement.</p>` : ''),
          ctl,
        )}
  ${card(
    'c7',
    'Entrées et sorties, 6 mois',
    bars(
      E.months().map(x => ({ l: mon(x.k), in: x.in, out: x.out })),
      { net: 1 },
    ),
    '<a class="lk" href="#/flux">Détail</a>',
  )}
  ${card(
    'c5',
    'Comptes',
    `<div class="x"><table><thead><tr><th>Compte</th><th class="n">Solde</th><th class="n">Chèques émis</th><th class="n">Disponible</th></tr></thead><tbody>${pos.rows
      .map(
        x =>
          `<tr><td><a href="#/journal?acc=${x.a.id}">${esc(x.a.name)}</a><small>${esc(x.a.no) || (x.a.type === 'Caisse' ? 'Espèces' : 'Banque')}</small></td><td class="n">${num(x.balance)}</td><td class="n">${m(x.issued)}</td><td class="n b">${num(x.available)}</td></tr>`,
      )
      .join(
        '',
      )}</tbody><tfoot><tr><td>Total</td><td class="n">${num(pos.balance)}</td><td class="n">${m(pos.issued)}</td><td class="n">${num(pos.available)}</td></tr></tfoot></table></div>`,
  )}
  ${card(
    'c5',
    'Crédit clients, par retard',
    AR.total
      ? donut(
          AGE.map((n, i) => [n, AR.b[i]]),
          'dinars',
        )
      : '<p class="empty">Aucun client ne vous doit d’argent. Saisissez une facture client pour commencer.</p>',
    '<a class="lk" href="#/balance/AR">Retards</a>',
  )}</div>`
      : ''
  }`
    );
  };
})();
