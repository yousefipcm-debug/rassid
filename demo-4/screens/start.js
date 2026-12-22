/* Adding a whole list at once (clients, suppliers, cheques) by typing or from Excel, and the panels about backup copies. */
(() => {
  const { sum, typed, amount, Engine } = Rassid;
  const { head, da, dt, pl, esc, ic } = UI;
  const { db, today } = Books;
  const { ui, err, setup } = Parts;

  const LIST = {
    clients: {
      k: 'clients',
      title: 'Vos clients',
      sub: 'Écrivez ce que chacun vous doit aujourd’hui.',
      owes: 'Il vous doit',
      total: 'Vos clients vous doivent',
    },
    fournisseurs: {
      k: 'suppliers',
      title: 'Vos fournisseurs',
      sub: 'Écrivez ce que vous devez à chacun.',
      owes: 'Vous lui devez',
      total: 'Vous devez',
    },
    cheques: { k: 'cheques', title: 'Vos chèques', sub: 'Ceux que vous avez reçus ou donnés et que la banque n’a pas encore passés.' },
  };

  Screens.ajouter = name => {
    if (!Object.hasOwn(LIST, name)) return Screens.none();
    const L = LIST[name],
      { k } = L,
      chq = k === 'cheques';
    db.draft = { clients: [{}, {}, {}], suppliers: [{}, {}, {}], chIn: [{}], chOut: [{}], ...db.draft };
    const D = db.draft;
    const file = `<div class="drop"><span>Vous avez déjà une liste dans Excel ? Rassid la lit, et vous vérifiez avant d’enregistrer.</span><label class="btn">Choisir le fichier Excel<input type="file" id="xl" data-k="${k}" accept=".xlsx,.xls,.csv,.txt"></label></div>`;
    const none = db.start && !db.start[k] ? `<button type="button" class="btn" data-a="none" data-v="${k}">Je n’en ai pas</button>` : '';
    const banks = db.accounts.filter(a => a.type === 'Banque');
    return (
      head(L.title, L.sub, '<a class="btn" href="#/operations">Toutes les opérations</a>') +
      `<form data-f="list" data-k="${k}" novalidate><section class="panel">${err()}${
        chq
          ? `<div class="sec"><h2>Chèques reçus</h2></div>${setup.cheques('chIn', D.chIn, banks)}<div class="sec"><h2>Chèques donnés</h2></div>${setup.cheques('chOut', D.chOut, banks)}`
          : `<div class="xl">${file}</div>${setup.people(k, D[k], L.owes)}<p class="foot">La date peut rester vide.</p>`
      }</section><div class="go"><div id="lsum">${Panels.listSum()}</div>${none}<button class="btn p">Enregistrer</button></div></form>`
    );
  };

  const total = l => sum(typed(l), x => Math.max(0, amount(x.amount)));
  // The running total under the list being typed
  const listSum = () => {
    const L = LIST[location.hash.split('/')[2]],
      D = db.draft;
    if (!L || !D) return '';
    if (L.k === 'cheques') return `<span>Reçus <b>${da(total(D.chIn))}</b></span><span>Donnés <b>${da(total(D.chOut))}</b></span>`;
    return `<span>${pl(typed(D[L.k]).length, 'nom')}</span><span>${L.total} <b>${da(total(D[L.k]))}</b></span>`;
  };

  // Copies the PC app made by itself: [{ id, date, time, usb }]
  const copies = l =>
    head('Copies automatiques', 'Rassid en fait une chaque jour. Choisissez celle à reprendre.') +
    (l.length
      ? `<table><tbody>${l
          .map(
            c =>
              `<tr><td><b>${dt(c.date, { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${esc(c.time)}${c.usb ? ', sur la clé' : ''}</small></td><td class="n"><button type="button" class="btn s" data-a="pccopy" data-v="${esc(c.id)}">Reprendre</button></td></tr>`,
          )
          .join('')}</tbody></table>`
      : '<p class="empty">Aucune copie pour le moment.</p>');

  const replace = ({ books, date }) => {
    const E = Engine(books, today),
      row = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    return (
      head('Reprendre cette copie ?', 'Elle remplace tout ce qui est dans Rassid. Vos données actuelles sont gardées à côté.') +
      `<dl class="kv">${row('Entreprise', esc(books.co.name))}${date ? row('Date de la copie', dt(date)) : ''}${row('Banque et caisse', da(E.position().balance))}${row(
        'Crédit clients',
        da(E.aging('AR').total),
      )}${row('Dettes fournisseurs', da(E.aging('AP').total))}</dl><div class="go"><button type="button" class="btn" data-a="shut">Annuler</button><button type="button" class="btn p" data-a="takecopy">Reprendre cette copie</button></div>`
    );
  };

  Object.assign(Panels, { listSum, copies, replace });
})();
