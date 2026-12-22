/* Opérations: the list of everything that can be done, and the cheques. */
(() => {
  const { sum } = Rassid;
  const { head, da, pl, st, num, dt, esc, ic } = UI;
  const { db, today } = Books;
  const { OPS } = Nav;
  const { ui, CH, party, accN } = Parts;

  // w = 1: the Opérations version, open cheques only, with buttons. w = 0: the same list to read.
  const cheques = w => {
    const inn = ui.chq === 'in',
      G = inn ? (w ? ['portefeuille', 'remis'] : ['portefeuille', 'remis', 'rejete', 'encaisse']) : w ? ['emis'] : ['emis', 'debite'],
      l = db.pays.filter(p => p.cheque && !p.off && p.dir === ui.chq && G.includes(p.cheque.status));
    const act = p =>
      !w
        ? ''
        : {
            portefeuille: `<button class="btn s" data-a="chq" data-i="${p.id}" data-v="remis">Déposer</button>`,
            remis: `<button class="btn s" data-a="chq" data-i="${p.id}" data-v="encaisse">Encaissé</button> <button class="btn s" data-a="chq" data-i="${p.id}" data-v="rejete">Refusé</button>`,
            emis: `<button class="btn s" data-a="chq" data-i="${p.id}" data-v="debite">Débité</button>`,
          }[p.cheque.status] || '';
    return (
      head(
        w ? 'Suivre un chèque' : 'Chèques',
        w
          ? 'Dites ce que la banque a fait du chèque. Le solde se met à jour tout seul.'
          : 'Un chèque reçu entre dans le solde seulement quand la banque l’a encaissé.',
        w
          ? '<a class="btn" href="#/operations">Toutes les opérations</a>'
          : '<a class="btn" href="#/calendrier">Voir au calendrier</a><a class="btn" href="#/operations/cheques">Suivre un chèque</a>',
        (() => {
          const z = (d, s) => db.pays.filter(p => p.cheque && !p.off && p.dir === d && p.cheque.status === s),
            k = (n, l) => [n, da(sum(l, p => p.amount)), pl(l.length, 'chèque')];
          return [
            k('À déposer', z('in', 'portefeuille')),
            k('Déposés, en attente', z('in', 'remis')),
            k('Refusés par la banque', z('in', 'rejete')),
            k('Donnés, pas encore débités', z('out', 'emis')),
          ];
        })(),
      ) +
      `<nav class="tabs" aria-label="Sens"><a href="#/cheques" data-a="chqdir" data-v="in" class="${inn ? 'on' : ''}">Reçus</a><a href="#/cheques" data-a="chqdir" data-v="out" class="${inn ? '' : 'on'}">Donnés</a></nav><section class="panel x">${
        l.length
          ? ''
          : `<p class="empty">Aucun chèque ${
              w
                ? 'à suivre pour le moment.'
                : inn
                  ? 'reçu. Appuyez sur « J’ai reçu de l’argent » et choisissez Chèque.'
                  : 'donné. Appuyez sur « J’ai payé » et choisissez Chèque.'
            }</p>`
      }<table ${l.length ? '' : 'hidden'}><thead><tr><th>Date du chèque</th><th>${inn ? 'Reçu de' : 'Donné à'}</th><th>Numéro</th><th>Banque</th><th>Compte</th><th class="n">Montant</th><th></th></tr></thead>${G.map(
        g => {
          const r = l.filter(p => p.cheque.status === g).sort((a, b) => (a.cheque.due < b.cheque.due ? -1 : 1)),
            done = ['encaisse', 'debite'].includes(g),
            v = done ? r.slice(-5).reverse() : r;
          return r.length
            ? `<tbody><tr class="grpc"><td colspan="5">${st(...CH[g])}${done ? ', les 5 derniers' : ''}</td><td class="n">${done ? '' : num(sum(r, p => p.amount))}</td><td></td></tr>${v
                .map(
                  p =>
                    `<tr><td class="${p.cheque.due < today && !done ? 'b' : ''}">${dt(p.cheque.due)}</td><td>${party(p.party) || esc(p.label)}</td><td>${esc(p.cheque.num)}</td><td>${esc(p.cheque.bank)}</td><td>${accN(p.account)}</td><td class="n">${num(p.amount)}</td><td class="n">${act(p)}</td></tr>`,
                )
                .join('')}</tbody>`
            : '';
        },
      ).join('')}</table></section>`
    );
  };

  Screens.operations = k =>
    k === 'cheques'
      ? cheques(1)
      : head('Opérations', '', '<a class="btn" href="#/corriger">Corriger une erreur</a>') +
        `<div class="ops">${OPS.map(
          ([t, l]) =>
            `<section class="panel"><header><h2>${t}</h2></header>${l
              .map(([h, i, n, d]) => `<a href="#${h}">${ic(i)}<b>${n}</b><span>${d}</span></a>`)
              .join('')}</section>`,
        ).join('')}</div>`;

  Screens.cheques = () => cheques(0);
})();
