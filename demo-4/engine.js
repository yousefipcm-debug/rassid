/* The money rules. No screen code here. Amounts are whole dinars.
   A payment with `off` was cancelled by the owner: it stays visible but counts for nothing.
   A debt with no `due` has no agreed date: it is never late and never in the forecast. */
(function (root) {
  const add = (iso, n) => {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const diff = (a, b) => Math.round((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5);
  const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const sunday = iso => add(iso, -new Date(iso + 'T12:00:00Z').getUTCDay());

  function Engine(db, today) {
    const E = {};
    const valid = p => !p.off && !(p.cheque && p.cheque.status === 'rejete');
    // money has really moved on the account
    const settled = p => !p.off && (!p.cheque || p.cheque.status === 'encaisse' || p.cheque.status === 'debite');
    E.valid = valid;
    E.settled = settled;
    E.party = id => db.parties.find(p => p.id === id);
    // Running costs (salaries, CNAS, taxes, rent, power) are paid like suppliers but shown apart. The owner's own choice (p.charge) wins over the name.
    E.charge = p =>
      !!p &&
      p.kind === 'AP' &&
      (p.charge ??
        (/أجور|رواتب|كراء|إيجار|ضرائب|سونلغاز|تأمين/.test(p.name) ||
          /\b(salaires?|paie|personnel|cnas|casnos|cacobatph|impots?|taxes?|g50|loyers?|sonelgaz|electricite|seaal|algerie telecom|assurances?)\b/.test(
            p.name
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase(),
          )));
    E.owed = () => {
      const r = { sup: 0, supLate: 0, cost: 0, costLate: 0 };
      E.openDocs('AP').forEach(d => {
        const k = E.charge(E.party(d.party)) ? 'cost' : 'sup',
          v = E.open(d);
        r[k] += v;
        if (E.late(d)) r[k + 'Late'] += v;
      });
      return r;
    };
    E.doc = id => db.docs.find(d => d.id === id);
    E.account = id => db.accounts.find(a => a.id === id);
    // What is paid on each invoice, counted once and kept until a payment changes
    let paid = null;
    E.changed = () => (paid = null);
    E.paid = d => {
      if (!paid) {
        paid = new Map();
        queueMicrotask(E.changed);
        db.pays.filter(valid).forEach(p => p.alloc.forEach(a => paid.set(a.doc, (paid.get(a.doc) || 0) + a.amt)));
      }
      return paid.get(d.id) || 0;
    };
    E.open = d => d.amount - E.paid(d);
    E.late = d => (d.due && E.open(d) > 0 ? Math.max(0, diff(today, d.due)) : 0);
    E.openDocs = (kind, party) =>
      db.docs
        .filter(d => d.kind === kind && (!party || d.party === party) && E.open(d) > 0)
        .sort((a, b) => ((a.due || '9999') < (b.due || '9999') ? -1 : 1));
    E.unallocated = p => (valid(p) ? p.amount - sum(p.alloc, a => a.amt) : 0);
    E.credit = party =>
      sum(
        db.pays.filter(p => p.party === party),
        E.unallocated,
      );
    E.balance = (acc, date) =>
      E.account(acc).opening +
      sum(
        db.pays.filter(p => p.account === acc && settled(p) && (!date || p.settledOn <= date)),
        p => (p.dir === 'in' ? p.amount : -p.amount),
      );
    E.issued = acc =>
      db.pays.filter(p => valid(p) && p.dir === 'out' && p.cheque && p.cheque.status === 'emis' && (!acc || p.account === acc));
    E.inHand = () => db.pays.filter(p => valid(p) && p.dir === 'in' && p.cheque && ['portefeuille', 'remis'].includes(p.cheque.status));
    E.available = acc => E.balance(acc) - sum(E.issued(acc), p => p.amount);
    E.position = () => {
      const rows = db.accounts.map(a => ({
        a,
        balance: E.balance(a.id),
        issued: sum(E.issued(a.id), p => p.amount),
        available: E.available(a.id),
      }));
      return {
        rows,
        balance: sum(rows, r => r.balance),
        issued: sum(rows, r => r.issued),
        available: sum(rows, r => r.available),
        inHand: sum(E.inHand(), p => p.amount),
      };
    };
    E.bucket = d => {
      const l = E.late(d);
      return l === 0 ? 0 : l <= 30 ? 1 : l <= 60 ? 2 : l <= 90 ? 3 : 4;
    };
    E.aging = kind => {
      const m = {};
      E.openDocs(kind).forEach(d => {
        const r = (m[d.party] = m[d.party] || { party: E.party(d.party), b: [0, 0, 0, 0, 0], total: 0, docs: [] });
        r.b[E.bucket(d)] += E.open(d);
        r.total += E.open(d);
        r.docs.push(d);
      });
      const rows = Object.values(m).sort((a, b) => b.total - a.total);
      return { rows, b: [0, 1, 2, 3, 4].map(i => sum(rows, r => r.b[i])), total: sum(rows, r => r.total) };
    };
    E.promise = d => {
      const n = db.notes.filter(n => n.doc === d.id && n.promise).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
      return n ? n.promise : null;
    };
    // Weekly plan. Late client money without a promise is never counted.
    E.plan = (delay = 0, n = 8) => {
      const start = sunday(today),
        weeks = [];
      for (let i = 0; i < n; i++)
        weeks.push({
          from: add(start, 7 * i),
          to: add(start, 7 * i + 6),
          cells: { cheques: [], clients: [], promises: [], issued: [], bills: [] },
        });
      const horizon = weeks[n - 1].to,
        uncounted = [],
        undated = [];
      const put = (key, date, amt, item) => {
        if (date > horizon) return;
        const w = weeks.find(w => date <= w.to);
        w.cells[key].push({ date, amt, ...item });
      };
      E.inHand().forEach(p => put('cheques', p.cheque.due, p.amount, { pay: p }));
      E.issued().forEach(p => put('issued', p.cheque.due, p.amount, { pay: p }));
      E.openDocs('AR').forEach(d => {
        const pr = E.promise(d),
          amt = E.open(d);
        if (pr && pr >= today) put('promises', pr, amt, { doc: d });
        else if (!d.due) undated.push(d);
        else if (d.due < today) uncounted.push(d);
        else put('clients', add(d.due, delay), amt, { doc: d });
      });
      E.openDocs('AP').forEach(d => (d.due ? put('bills', d.due, E.open(d), { doc: d }) : undated.push(d)));
      let bal = sum(db.accounts, a => E.balance(a.id));
      weeks.forEach(w => {
        w.opening = bal;
        const c = w.cells,
          t = k => sum(c[k], x => x.amt);
        w.t = { cheques: t('cheques'), clients: t('clients'), promises: t('promises'), issued: t('issued'), bills: t('bills') };
        w.in = w.t.cheques + w.t.clients + w.t.promises;
        w.out = w.t.issued + w.t.bills;
        bal = w.closing = w.opening + w.in - w.out;
      });
      return { weeks, uncounted, undated, low: weeks.reduce((a, w) => (w.closing < a.closing ? w : a)) };
    };
    // Same plan, day by day, for the curve. Today is the real balance; anything already due lands tomorrow.
    E.daily = (delay, n) => {
      const w = E.plan(delay, n).weeks,
        by = {};
      w.forEach(x =>
        Object.entries(x.cells).forEach(([key, l]) =>
          l.forEach(i => {
            const d = i.date <= today ? add(today, 1) : i.date;
            (by[d] = by[d] || []).push({ ...i, sign: key === 'issued' || key === 'bills' ? -1 : 1 });
          }),
        ),
      );
      const r = [];
      let bal = w[0].opening;
      for (let d = today; d <= w[n - 1].to; d = add(d, 1)) {
        const items = by[d] || [];
        bal += sum(items, i => i.sign * i.amt);
        r.push({ date: d, bal, items });
      }
      return r;
    };
    E.statement = id => {
      const k = E.party(id).kind,
        L = [];
      db.docs.filter(d => d.party === id).forEach(d => L.push({ date: d.date, doc: d, plus: d.amount, minus: 0 }));
      db.pays.filter(p => p.party === id && valid(p)).forEach(p => L.push({ date: p.date, pay: p, plus: 0, minus: p.amount }));
      L.sort((a, b) => (a.date === b.date ? b.plus - a.plus : a.date < b.date ? -1 : 1));
      let b = 0;
      L.forEach(l => {
        b += l.plus - l.minus;
        l.bal = b;
      });
      return { lines: L, balance: b, kind: k };
    };
    E.daysToPay = id => {
      const l = db.docs
        .filter(d => d.party === id && !d.opening && E.open(d) <= 0)
        .map(d => {
          const ps = db.pays.filter(p => valid(p) && p.alloc.some(a => a.doc === d.id));
          return diff(
            ps
              .map(p => p.date)
              .sort()
              .pop(),
            d.date,
          );
        });
      return l.length ? Math.round(sum(l, x => x) / l.length) : null;
    };
    E.months = (n = 6) => {
      const r = [];
      let [y, m] = today.split('-').map(Number);
      for (let i = 0; i < n; i++) {
        r.unshift(`${y}-${String(m).padStart(2, '0')}`);
        if (--m === 0) {
          m = 12;
          y--;
        }
      }
      return r.map(k => {
        const f = dir =>
          sum(
            db.pays.filter(p => p.dir === dir && !p.move && settled(p) && p.settledOn.startsWith(k)),
            p => p.amount,
          );
        const i = f('in'),
          o = f('out');
        return { k, in: i, out: o, net: i - o };
      });
    };
    E.spread = (docs, amount) => {
      let left = amount;
      return docs
        .map(d => {
          const a = Math.min(left, E.open(d));
          left -= a;
          return { doc: d.id, amt: a };
        })
        .filter(a => a.amt > 0);
    };
    const next = pre => {
      db.seq[pre] = (db.seq[pre] || 0) + 1;
      return `${pre}-${String(db.seq[pre]).padStart(5, '0')}`;
    };
    E.addParty = (name, kind) => {
      const last = Math.max(db.parties.length, ...db.parties.map(p => +(/^p(\d+)$/.exec(p.id)?.[1] || 0)));
      const p = { id: 'p' + (last + 1), name, kind, city: '', tel: '', contact: '', limit: 0 };
      db.parties.push(p);
      return p;
    };
    E.addDoc = o => {
      const d = { id: next(o.kind === 'AR' ? 'FC' : 'FF'), ...o };
      db.docs.push(d);
      return d;
    };
    E.addPay = o => {
      if (sum(o.alloc, a => a.amt) > o.amount) throw Error('Le montant affecté dépasse le règlement.');
      o.alloc.forEach(a => {
        if (a.amt > E.open(E.doc(a.doc))) throw Error('Le montant affecté dépasse le reste dû.');
      });
      const p = { id: next(o.dir === 'in' ? 'ENC' : 'DEC'), settledOn: o.cheque ? null : o.date, ...o };
      db.pays.push(p);
      E.changed();
      return p;
    };
    E.setCheque = (id, status) => {
      const p = db.pays.find(p => p.id === id);
      p.cheque.status = status;
      p.settledOn = settled(p) ? today : null;
      E.changed();
    };

    // ---- Putting a mistake right. Each gives back the reason when it cannot be done, or null when it is done. ----
    const pay = id => db.pays.find(p => p.id === id);
    const BEFORE = { remis: 'portefeuille', encaisse: 'remis', rejete: 'remis', debite: 'emis' };
    E.chequeBefore = p => (p.cheque && !p.off && BEFORE[p.cheque.status]) || null;
    E.undoCheque = id => {
      const p = pay(id),
        before = E.chequeBefore(p);
      if (!before) return 'Ce chèque n’a pas d’étape à annuler.';
      if (p.cheque.status === 'rejete' && p.alloc.some(a => a.amt > E.open(E.doc(a.doc))))
        return 'La facture a déjà été payée autrement. Annulez d’abord l’autre paiement.';
      E.setCheque(id, before);
      return null;
    };
    // Both sides of a transfer go together, and an expense paid on the spot goes with its payment
    E.cancelPay = id => {
      const p = pay(id);
      if (!p || p.off) return 'Ce paiement est déjà annulé.';
      const all = p.move ? db.pays.filter(x => x.move === p.move) : [p];
      all.forEach(x => (x.off = today));
      E.changed();
      db.docs.filter(d => d.spot === p.id).forEach(d => forget(d.id));
      return null;
    };
    const forget = id => {
      db.docs = db.docs.filter(d => d.id !== id);
      db.notes = db.notes.filter(n => n.doc !== id);
      db.pays.forEach(p => (p.alloc = p.alloc.filter(a => a.doc !== id)));
      E.changed();
    };
    E.removeDoc = id => {
      if (E.paid(E.doc(id)) > 0) return 'Un paiement est déjà noté sur cette facture. Annulez d’abord ce paiement.';
      forget(id);
      return null;
    };
    E.removeParty = id => {
      if (db.docs.some(d => d.party === id) || db.pays.some(p => p.party === id))
        return 'Cette fiche a déjà des factures ou des paiements. Elle ne peut pas être supprimée.';
      db.parties = db.parties.filter(p => p.id !== id);
      return null;
    };
    E.setBalance = (acc, value) => {
      E.account(acc).opening += value - E.balance(acc);
    };
    // Money that only changes place: it is neither earned nor spent
    E.transfer = ({ from, to, amount, date }) => {
      const move = next('MVT'),
        line = (dir, account) =>
          E.addPay({
            dir,
            party: null,
            account,
            method: 'Transfert',
            date,
            amount,
            label: `${E.account(from).name} → ${E.account(to).name}`,
            alloc: [],
            move,
          });
      line('out', from);
      line('in', to);
      return move;
    };
    return E;
  }

  function seed(today) {
    const D = n => add(today, n),
      db = { accounts: [], parties: [], docs: [], pays: [], notes: [], seq: {}, floor: 1500000 };
    db.accounts = [
      { id: 'BNA', name: 'BNA Compte courant', no: '001 00612 0300 4471 18', type: 'Banque', opening: 0 },
      { id: 'CPA', name: 'CPA Compte courant', no: '004 00118 4000 2290 53', type: 'Banque', opening: 0 },
      { id: 'CAISSE', name: 'Caisse principale', no: '', type: 'Caisse', opening: 0 },
    ];
    const target = { BNA: 3284500, CPA: 1846200, CAISSE: 412800 };
    const P = (id, name, kind, city, contact, tel, limit) => db.parties.push({ id, name, kind, city, contact, tel, limit: limit || 0 });
    P('c1', 'Promotion Les Orangers', 'AR', 'Blida', 'M. Kamel', '0550 00 00 01', 5000000);
    P('c2', 'Entreprise Zahra BTP', 'AR', 'Alger', 'Mme Samia', '0550 00 00 02', 3000000);
    P('c3', 'Quincaillerie du Port', 'AR', 'Oran', 'M. Reda', '0550 00 00 03', 800000);
    P('c4', 'Ateliers Benslama', 'AR', 'Médéa', 'M. Nadir', '0550 00 00 04', 1500000);
    P('c5', 'Coopérative El Fellah', 'AR', 'Aïn Defla', 'M. Tahar', '0550 00 00 05', 1200000);
    P('c6', 'Hôtel Le Rivage', 'AR', 'Tipaza', 'Mme Lynda', '0550 00 00 06', 1000000);
    P('c7', 'Menuiserie Alu Centre', 'AR', 'Boufarik', 'M. Walid', '0550 00 00 07', 900000);
    P('s1', 'Aciers du Tell', 'AP', 'Alger', 'Service ventes', '0550 00 00 11');
    P('s2', 'Import Matériaux Est', 'AP', 'Sétif', 'M. Farès', '0550 00 00 12');
    P('s3', 'Transport Haddad', 'AP', 'Blida', 'M. Haddad', '0550 00 00 13');
    P('s4', 'CNAS', 'AP', 'Blida', 'Cotisations', '');
    P('s5', 'Direction des impôts', 'AP', 'Blida', 'G50', '');
    P('s6', 'Salaires du personnel', 'AP', '', '12 employés', '');
    P('s7', 'Loyer du dépôt', 'AP', 'Beni Mered', 'Propriétaire', '0550 00 00 17');
    P('s8', 'Sonelgaz', 'AP', 'Blida', '', '');
    const E = Engine(db, today);
    const doc = (kind, party, ref, date, term, amount, label) =>
      E.addDoc({ kind, party, ref, date: D(date), due: D(date + term), amount, label });
    const pay = (dir, d, date, account, method, amount, ch) => {
      const p = E.addPay({
        dir,
        party: d.party,
        account,
        method,
        date: D(date),
        amount,
        label: d.label,
        alloc: [{ doc: d.id, amt: amount }],
        ...(ch ? { cheque: ch } : {}),
      });
      if (ch && settledStatus(ch.status)) p.settledOn = D(date + 3);
      return p;
    };
    const settledStatus = s => s === 'encaisse' || s === 'debite';
    // six months of finished business
    const sale = [1840000, 960000, 1420000, 730000, 2110000, 580000, 1265000];
    for (let m = 6; m >= 1; m--) {
      const o = -30 * m;
      for (let i = 0; i < 4; i++) {
        const k = (m * 3 + i) % 7,
          a = sale[(m + i * 2) % 7],
          d = doc('AR', 'c' + (k + 1), `F26-${200 - m * 12 + i}`, o - 25 + i * 5, 30, a, 'Vente de matériaux');
        const dt = o - 2 + i * 6;
        if (i % 2) pay('in', d, dt, 'BNA', 'Virement', a);
        else
          pay('in', d, dt, i ? 'CPA' : 'BNA', 'Chèque', a, {
            num: String(700100 + m * 10 + i),
            bank: 'BEA',
            due: D(dt),
            status: 'encaisse',
          });
      }
      [
        ['s6', 1180000, 'Salaires', 'BNA'],
        ['s7', 180000, 'Loyer', 'CPA'],
        ['s4', 306000, 'Cotisations', 'BNA'],
        ['s1', 1350000 + m * 60000, 'Tôles et profilés', 'BNA'],
        ['s3', 145000, 'Livraisons', 'CAISSE'],
        ['s2', 640000 + m * 25000, 'Visserie et panneaux', 'CPA'],
      ].forEach((x, i) => {
        const d = doc('AP', x[0], `R${m}${i}-26`, o - 8 + i * 3, 10, x[1], x[2]);
        pay('out', d, o + i * 3, x[3], x[3] === 'CAISSE' ? 'Espèces' : 'Virement', x[1]);
      });
    }
    // open business
    const a = doc('AR', 'c1', 'F26-201', -78, 30, 1960000, 'Charpente, lot 2');
    pay('in', a, -40, 'BNA', 'Virement', 700000);
    doc('AR', 'c1', 'F26-214', -20, 45, 1480000, 'Charpente, lot 3');
    const z = doc('AR', 'c2', 'F26-207', -52, 30, 1325000, 'Panneaux sandwich');
    doc('AR', 'c2', 'F26-219', -12, 30, 890000, 'Bardage');
    doc('AR', 'c3', 'F26-198', -128, 30, 412000, 'Visserie');
    const q = doc('AR', 'c4', 'F26-210', -44, 30, 760000, 'Profilés');
    doc('AR', 'c5', 'F26-216', -17, 30, 645000, 'Couverture hangar');
    doc('AR', 'c6', 'F26-221', -8, 60, 980000, 'Structure terrasse');
    doc('AR', 'c7', 'F26-222', -5, 30, 318000, 'Tubes');
    const h = doc('AR', 'c5', 'F26-205', -38, 30, 540000, 'Tôles nervurées');
    pay('in', h, -2, 'BNA', 'Chèque', 540000, { num: '4471902', bank: 'BADR', due: D(0), status: 'portefeuille' });
    const g = doc('AR', 'c7', 'F26-208', -35, 30, 286000, 'Tubes');
    pay('in', g, -3, 'CPA', 'Chèque', 286000, { num: '0081337', bank: 'BDL', due: D(-1), status: 'portefeuille' });
    const v = doc('AR', 'c6', 'F26-212', -30, 30, 430000, 'Garde-corps');
    pay('in', v, -1, 'BNA', 'Chèque', 430000, { num: '2290645', bank: 'CPA', due: D(16), status: 'portefeuille' });
    const w = doc('AR', 'c2', 'F26-204', -46, 30, 615000, 'Accessoires');
    pay('in', w, -6, 'BNA', 'Chèque', 615000, { num: '7730018', bank: 'BEA', due: D(-5), status: 'remis' });
    db.notes.push(
      { doc: z.id, party: 'c2', at: D(-3), text: 'Mme Samia attend un virement de son client.', promise: D(13) },
      { doc: a.id, party: 'c1', at: D(-15), text: 'Pas de réponse, rappeler.', promise: null },
      { doc: q.id, party: 'c4', at: D(-9), text: 'Promet un chèque en fin de semaine.', promise: D(-4) },
    );
    const b1 = doc('AP', 's1', 'AT-8841', -36, 30, 1640000, 'Tôles et profilés');
    doc('AP', 's1', 'AT-8907', -14, 30, 2150000, 'Poutrelles HEA');
    doc('AP', 's2', '2026/1177', -21, 30, 870000, 'Panneaux');
    doc('AP', 's3', 'TH-339', -10, 15, 128000, 'Livraisons');
    doc('AP', 's6', 'Décembre', 0, 9, 1180000, 'Salaires');
    doc('AP', 's6', 'Janvier', 0, 40, 1180000, 'Salaires');
    doc('AP', 's4', 'T4', 0, 24, 918000, 'Cotisations');
    doc('AP', 's5', 'G50 décembre', 0, 29, 402000, 'TVA et retenues');
    doc('AP', 's7', 'Janvier', 0, 10, 180000, 'Loyer');
    doc('AP', 's8', 'E-55210', -9, 20, 46500, 'Électricité');
    pay('out', b1, -4, 'BNA', 'Chèque', 900000, { num: '1180452', bank: 'BNA', due: D(4), status: 'emis' });
    const y = doc('AP', 's2', '2026/1150', -40, 30, 520000, 'Fixations');
    pay('out', y, -7, 'CPA', 'Chèque', 520000, { num: '5520117', bank: 'CPA', due: D(12), status: 'emis' });
    db.accounts.forEach(x => {
      x.opening = target[x.id] - E.balance(x.id);
    });
    return db;
  }
  // Reads 1 500 000, 1.500.000, 1,500,000.00 or 1500,50. Result in whole dinars.
  const amount = v => {
    if (typeof v === 'number') return Math.round(v);
    let s = String(v ?? '')
      .replace(/−/g, '-')
      .replace(/[^\d,.-]/g, '');
    if (/^-?\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(s)) s = s.replace(/[.,]/g, '');
    else {
      const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
      if (i >= 0) s = s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1);
    }
    return Math.round(Number(s)) || 0;
  };
  const typed = l => l.filter(x => ['name', 'no', 'tel', 'amount', 'due', 'party', 'num', 'bank'].some(k => String(x[k] || '').trim()));
  const T = x => String(x || '').trim();
  const blank = () => ({
    accounts: [],
    parties: [],
    docs: [],
    pays: [],
    notes: [],
    seq: {},
    floor: 0,
    co: { name: '', activity: '', address: '', tel: '', rc: '', nif: '', nis: '', logo: null },
    setup: { banks: [{}], cash: '' },
  });
  // Why the three first answers cannot be used yet, in words the owner understands. Empty text when all is fine.
  const check = d => {
    const banks = typed(d.setup.banks),
      names = banks.map(b => T(b.name).toLowerCase()),
      twice = banks.find((b, i) => names.indexOf(names[i]) !== i);
    if (!T(d.co.name)) return 'Indiquez le nom de votre entreprise.';
    if (names.includes('')) return 'Donnez un nom à chaque banque.';
    if (twice) return `« ${T(twice.name)} » est écrit deux fois. Ajoutez un détail au nom, par exemple l’agence.`;
    if (amount(d.setup.cash) < 0) return 'L’argent dans la caisse ne peut pas être négatif.';
    return '';
  };
  // Turns the first answers into the starting books. `start` is the short list of what is left to fill in.
  const create = (d, today) => {
    const why = check(d);
    if (why) throw Error(why);
    const { setup, ...rest } = blank(),
      db = { ...rest, co: { ...d.co, name: T(d.co.name) }, started: today, start: {} };
    typed(d.setup.banks).forEach((b, i) =>
      db.accounts.push({ id: 'B' + (i + 1), name: T(b.name), no: '', type: 'Banque', opening: amount(b.amount) }),
    );
    db.accounts.push({ id: 'CAISSE', name: 'Caisse', no: '', type: 'Caisse', opening: amount(d.setup.cash) });
    return db;
  };
  const api = { Engine, amount, typed, blank, check, create, seed, add, diff, sum, sunday };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Rassid = api;
})(this);
