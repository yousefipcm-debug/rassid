/* Writing in the books: what may be recorded, why it is refused, and what it changes. No screen code here.
   A form is what the owner is typing: start it with blank(), then refuse(form) gives the reason or null, then record(form). */
(function (root) {
  const { add, sum, amount: parse, typed } = typeof module !== 'undefined' ? require('./engine.js') : root.Rassid;

  // side: AR = clients, AP = suppliers and charges. pays: money moves now. person: only a new name.
  // spot: bought and paid at once, so the bill and its payment are written together.
  const KIND = {
    encaissement: { label: 'Encaissement', side: 'AR', pays: true },
    paiement: { label: 'Paiement', side: 'AP', pays: true },
    depense: { label: 'Dépense', side: 'AP', pays: true, spot: true },
    'facture-client': { label: 'Facture client', side: 'AR' },
    'facture-fournisseur': { label: 'Facture fournisseur', side: 'AP' },
    charge: { label: 'Charge', side: 'AP' },
    'nouveau-client': { label: 'Client', side: 'AR', person: true },
    'nouveau-fournisseur': { label: 'Fournisseur', side: 'AP', person: true },
  };
  const DATE_ORDER = '« À payer avant le » doit être après la date de la facture.';

  // month(text) must give the same answer for one month written in French or in Arabic
  function Entry({ db, E, today, month }) {
    const same = (a, b) => a.toLowerCase() === b.toLowerCase();
    const known = form => db.parties.find(p => p.kind === KIND[form.kind].side && same(p.name, form.party.trim()));
    const given = form => sum(Object.values(form.alloc), x => x);
    const place = p => (p.kind === 'AR' ? 'Crédit clients' : E.charge(p) ? 'Charges' : 'Dettes fournisseurs');

    const blank = (kind, { party, doc, account, ref = '' }) => ({
      kind,
      party: party ? party.name : '',
      date: today,
      due: KIND[kind].person ? '' : add(today, 30),
      amount: doc ? E.open(doc) : 0,
      method: account.type === 'Banque' ? '' : 'Espèces',
      account: account.id,
      num: '',
      bank: '',
      chdue: today,
      tel: '',
      city: '',
      ref,
      label: '',
      alloc: doc ? { [doc.id]: E.open(doc) } : {},
      only: doc ? doc.id : null,
    });

    // Shares the amount over the open invoices, oldest first. The invoice the owner came from goes first.
    const spread = form => {
      const K = KIND[form.kind],
        p = db.parties.find(x => x.name === form.party && x.kind === K.side);
      form.alloc = {};
      if (!K.pays || K.spot || !p) return;
      const docs = E.openDocs(K.side, p.id);
      if (form.only) docs.sort((a, b) => (b.id === form.only) - (a.id === form.only));
      E.spread(docs, parse(form.amount)).forEach(a => (form.alloc[a.doc] = a.amt));
    };

    const refusePerson = (form, amount) => {
      if (known(form)) return `« ${form.party.trim()} » existe déjà.`;
      if (amount < 0) return 'Indiquez un montant supérieur à zéro.';
      return null;
    };
    const refusePayment = (form, amount) => {
      const K = KIND[form.kind];
      if (!form.method) return 'Choisissez comment : espèces, chèque ou virement.';
      if (form.date > today) return 'La date ne peut pas être dans le futur. Pour un chèque daté plus tard, utilisez la date du chèque.';
      if (form.method === 'Chèque' && (!form.num.trim() || !form.chdue)) return 'Indiquez le numéro et la date du chèque.';
      if (given(form) > amount) return 'Le montant réglé sur les factures dépasse le montant saisi.';
      if (Object.entries(form.alloc).some(([doc, amt]) => amt > E.open(E.doc(doc)))) return 'Un montant dépasse le reste dû de la facture.';
      const left = E.available(form.account);
      if (K.side === 'AP' && amount > left) return { short: left, account: E.account(form.account).name };
      return null;
    };
    const refuseInvoice = form => {
      const charge = form.kind === 'charge',
        p = known(form);
      if (!form.ref.trim()) return charge ? 'Indiquez le mois.' : 'Indiquez le numéro de facture.';
      if (!form.due || form.due < form.date) return DATE_ORDER;
      if (p && db.docs.some(d => d.party === p.id && month(d.ref) === month(form.ref)))
        return charge ? 'Cette charge est déjà enregistrée pour ce mois.' : 'Cette facture est déjà enregistrée pour ce nom.';
      return null;
    };

    // Null when the form can be recorded. Otherwise the reason: a sentence, or { short, account } when the money is not there.
    const refuse = form => {
      const K = KIND[form.kind],
        amount = parse(form.amount);
      if (!form.party.trim())
        return form.kind === 'charge'
          ? 'Indiquez la charge.'
          : K.spot
            ? 'Indiquez la dépense.'
            : `Indiquez le ${K.side === 'AR' ? 'client' : 'fournisseur'}.`;
      if (K.person) return refusePerson(form, amount);
      if (amount <= 0) return 'Indiquez un montant supérieur à zéro.';
      if (!form.date) return 'Indiquez la date.';
      return K.pays ? refusePayment(form, amount) : refuseInvoice(form);
    };
    // The reason may be in a field hidden behind "Plus de détails"
    const hidden = form => {
      const K = KIND[form.kind],
        amount = parse(form.amount);
      if (K.person || !form.party.trim() || amount <= 0) return false;
      return !form.date || (!!K.pays && (form.date > today || given(form) > amount));
    };

    // A debt from before Rassid. No date is fine: it is then never called late.
    const oldDebt = (p, ref, due, amount, label = 'Report du solde antérieur') =>
      E.addDoc({ kind: p.kind, party: p.id, ref, date: due && due < today ? due : today, due: due || null, amount, label, opening: true });
    const recordPerson = (form, amount) => {
      const p = E.addParty(form.party.trim(), KIND[form.kind].side);
      p.tel = form.tel.trim();
      p.city = form.city.trim();
      if (amount > 0) oldDebt(p, 'Solde de départ', form.due, amount);
      return { party: p, amount, place: place(p) };
    };
    // Only call it when refuse(form) is null. Gives back the person, the amount and where the owner will find it.
    const record = form => {
      const K = KIND[form.kind],
        amount = parse(form.amount),
        client = K.side === 'AR',
        cheque = form.method === 'Chèque';
      if (K.person) return recordPerson(form, amount);
      const old = known(form),
        p = old || E.addParty(form.party.trim(), K.side);
      if (!old && (form.kind === 'charge' || K.spot)) p.charge = true;
      if (!K.pays) {
        E.addDoc({
          kind: K.side,
          party: p.id,
          ref: form.ref.trim(),
          date: form.date,
          due: form.due,
          amount,
          label: form.label.trim() || K.label,
        });
        return { party: p, amount, place: place(p) };
      }
      const label = form.label.trim();
      let bill = null;
      if (K.spot) {
        bill = E.addDoc({ kind: 'AP', party: p.id, ref: K.label, date: form.date, due: form.date, amount, label: label || p.name });
        form.alloc = { [bill.id]: amount };
      }
      const pay = {
        dir: client ? 'in' : 'out',
        party: p.id,
        account: form.account,
        method: form.method,
        date: form.date,
        amount,
        label: label || (K.spot ? p.name : 'Règlement'),
        alloc: Object.entries(form.alloc).map(([doc, amt]) => ({ doc, amt })),
      };
      if (cheque)
        pay.cheque = {
          num: form.num.trim(),
          bank: client ? form.bank.trim() : E.account(form.account).name,
          due: form.chdue,
          status: client ? 'portefeuille' : 'emis',
        };
      const done = E.addPay(pay);
      if (bill) bill.spot = done.id;
      return { party: p, amount, place: cheque ? 'Chèques' : 'Historique' };
    };

    // Several supplier invoices at once. choice: { pick, part, payFrom, payBy, payNum, payDue }
    const planMany = choice => {
      const how = E.account(choice.payFrom)?.type === 'Caisse' ? 'Espèces' : choice.payBy,
        cheque = how === 'Chèque';
      const lines = E.openDocs('AP')
        .filter(d => choice.pick.has(d.id))
        .map(d => ({ d, amt: choice.part[d.id] ?? E.open(d) }));
      const total = sum(lines, x => x.amt),
        available = E.available(choice.payFrom);
      const reason = () => {
        if (!lines.length) return 'Cochez une facture';
        if (lines.some(x => x.amt > E.open(x.d))) return 'Montant trop élevé';
        if (lines.some(x => x.amt <= 0)) return 'Indiquez le montant';
        if (cheque && new Set(lines.map(x => x.d.party)).size > 1) return 'Un seul fournisseur par chèque';
        if (cheque && !choice.payNum.trim()) return 'Indiquez le n° du chèque';
        if (cheque && !choice.payDue) return 'Indiquez la date du chèque';
        return available < total ? 'Solde insuffisant' : '';
      };
      return { how, lines, total, available, no: reason() };
    };
    const recordMany = choice => {
      const { how, lines } = planMany(choice);
      const pay = (xs, more) =>
        E.addPay({
          dir: 'out',
          party: xs[0].d.party,
          account: choice.payFrom,
          method: how,
          date: today,
          amount: sum(xs, x => x.amt),
          label: xs.length > 1 ? 'Règlement' : xs[0].d.label,
          alloc: xs.map(x => ({ doc: x.d.id, amt: x.amt })),
          ...more,
        });
      // One cheque pays all the ticked invoices of one supplier; it leaves the account when the bank debits it.
      if (how === 'Chèque')
        pay(lines, { cheque: { num: choice.payNum.trim(), bank: E.account(choice.payFrom).name, due: choice.payDue, status: 'emis' } });
      else lines.forEach(x => pay([x]));
      return { how, count: lines.length };
    };

    // ---- Lists typed or read from Excel: who owes what, and the cheques not yet passed at the bank ----
    const T = x => String(x || '').trim();
    const SIDE = { clients: 'AR', suppliers: 'AP' };
    const unreadable = v => T(v) !== '' && !/\d/.test(T(v));
    const refusePeople = (list, rows) => {
      const l = typed(rows);
      if (!l.length) return 'La liste est vide. Écrivez au moins un nom.';
      if (l.some(x => !T(x.name))) return 'Il manque un nom sur une ligne.';
      const bad = l.find(x => unreadable(x.amount) || parse(x.amount) < 0);
      if (bad) return `${T(bad.name)} : le montant n’est pas bon.`;
      const old = l.find(x => db.parties.some(p => p.kind === SIDE[list] && same(p.name, T(x.name))));
      return old ? `« ${T(old.name)} » est déjà dans Rassid. Retirez cette ligne.` : null;
    };
    // The same name on two lines is one person with two debts
    const recordPeople = (list, rows) => {
      const fresh = {};
      typed(rows).forEach(x => {
        const key = T(x.name).toLowerCase(),
          it = (fresh[key] = fresh[key] || { p: E.addParty(T(x.name), SIDE[list]), n: 0 });
        it.p.tel = it.p.tel || T(x.tel);
        if (parse(x.amount) > 0) oldDebt(it.p, 'Solde de départ' + (it.n++ ? ` ${it.n}` : ''), x.due, parse(x.amount));
      });
      return Object.keys(fresh).length;
    };
    const refuseCheques = (received, given) => {
      const l = [...typed(received), ...typed(given)];
      if (!l.length) return 'La liste est vide. Écrivez au moins un chèque.';
      if (!db.accounts.some(a => a.type === 'Banque')) return 'Pour noter un chèque, ajoutez d’abord votre banque dans Mon entreprise.';
      const bad = l.find(x => !T(x.party) || !T(x.num) || parse(x.amount) <= 0 || !x.due);
      return bad ? `Chèque ${T(bad.num) || T(bad.party) || 'sans numéro'} : indiquez le nom, le numéro, le montant et la date.` : null;
    };
    // A cheque already given pays a debt that is not in the lists above, so if it bounces the debt comes back
    const recordCheques = (received, given) => {
      const banks = db.accounts.filter(a => a.type === 'Banque');
      const put = (rows, side, dir) =>
        typed(rows).forEach(x => {
          const p = db.parties.find(y => y.kind === side && same(y.name, T(x.party))) || E.addParty(T(x.party), side),
            amount = parse(x.amount),
            account = banks.find(b => b.id === x.account) || banks[0],
            doc = oldDebt(p, `Chèque ${T(x.num)}`, x.due, amount, 'Facture réglée par chèque');
          E.addPay({
            dir,
            party: p.id,
            account: account.id,
            method: 'Chèque',
            date: today,
            amount,
            label: 'Chèque de départ',
            opening: true,
            alloc: [{ doc: doc.id, amt: amount }],
            cheque: {
              num: T(x.num),
              bank: dir === 'in' ? T(x.bank) : account.name,
              due: x.due,
              status: dir === 'out' ? 'emis' : x.status === 'remis' ? 'remis' : 'portefeuille',
            },
          });
        });
      put(received, 'AR', 'in');
      put(given, 'AP', 'out');
      return typed(received).length + typed(given).length;
    };

    // ---- Changing what is already written ----
    const refuseDoc = (id, x) => {
      const d = E.doc(id),
        amount = parse(x.amount);
      if (!T(x.ref)) return 'Indiquez le numéro de facture.';
      if (amount <= 0) return 'Indiquez un montant supérieur à zéro.';
      if (amount < E.paid(d)) return 'Le montant ne peut pas être plus petit que ce qui est déjà payé.';
      if (!x.date) return 'Indiquez la date.';
      if (!d.opening && (!x.due || x.due < x.date)) return DATE_ORDER;
      if (!d.opening && !d.spot && db.docs.some(o => o !== d && o.party === d.party && month(o.ref) === month(x.ref)))
        return 'Cette facture est déjà enregistrée pour ce nom.';
      return null;
    };
    const changeDoc = (id, x) => {
      const d = E.doc(id);
      Object.assign(d, { ref: T(x.ref), amount: parse(x.amount), date: x.date, due: x.due || null, label: T(x.label) || d.label });
    };
    const refuseParty = (id, x) => {
      const p = E.party(id);
      if (!T(x.name)) return 'Indiquez le nom.';
      if (db.parties.some(o => o !== p && o.kind === p.kind && same(o.name, T(x.name)))) return `« ${T(x.name)} » existe déjà.`;
      return parse(x.limit) < 0 ? 'Indiquez un montant supérieur à zéro.' : null;
    };
    const changeParty = (id, x) => {
      const p = E.party(id);
      if (p.kind === 'AP') p.charge = E.charge(p); // a new name must not move it between Fournisseurs and Charges
      Object.assign(p, { name: T(x.name), tel: T(x.tel), city: T(x.city), contact: T(x.contact), limit: parse(x.limit) });
    };
    const refuseAccount = (id, x) => {
      if (!T(x.name)) return 'Donnez un nom à la banque.';
      return db.accounts.some(a => a.id !== id && same(a.name, T(x.name))) ? 'Cette banque existe déjà.' : null;
    };
    const refuseMove = x => {
      const amount = parse(x.amount);
      if (!x.from || !x.to || x.from === x.to) return 'Choisissez deux comptes différents.';
      if (amount <= 0) return 'Indiquez un montant supérieur à zéro.';
      if (!x.date || x.date > today) return 'La date ne peut pas être dans le futur.';
      const left = E.available(x.from);
      return amount > left ? { short: left, account: E.account(x.from).name } : null;
    };

    return {
      blank,
      spread,
      refuse,
      hidden,
      record,
      planMany,
      recordMany,
      refusePeople,
      recordPeople,
      refuseCheques,
      recordCheques,
      refuseDoc,
      changeDoc,
      refuseParty,
      changeParty,
      refuseAccount,
      refuseMove,
    };
  }

  Entry.KIND = KIND;
  if (typeof module !== 'undefined') module.exports = Entry;
  else root.Entry = Entry;
})(this);
