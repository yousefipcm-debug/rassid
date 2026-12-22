/* First start (three questions), the tables where a list is typed, the company form and the logo sizing. */
(function (root) {
  // Same visual weight for a square or a very wide logo, inside a maximum box
  const fit = (g, area, W, H) => {
    const r = g.w / g.h,
      h = Math.min(H, W / r, Math.sqrt(area / r));
    return [Math.round(h * r * 10) / 10, Math.round(h * 10) / 10];
  };

  // Trim empty edges, shrink, and spot white logos that would vanish on white paper
  async function readLogo(file) {
    const url = URL.createObjectURL(file),
      im = new Image();
    try {
      im.src = url;
      await im.decode();
      const nw = im.naturalWidth || 600,
        nh = im.naturalHeight || 300,
        k = Math.min(1, 1200 / Math.max(nw, nh)),
        w = Math.max(1, Math.round(nw * k)),
        h = Math.max(1, Math.round(nh * k));
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
        x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, w, h);
      const p = x.getImageData(0, 0, w, h).data;
      let l = w,
        t = h,
        r = -1,
        b = -1,
        n = 0,
        white = 0,
        clear = 0;
      for (let i = 0, j = 0; i < p.length; i += 4, j++) {
        if (p[i + 3] < 16) {
          clear++;
          continue;
        }
        const pale = p[i] > 244 && p[i + 1] > 244 && p[i + 2] > 244;
        n++;
        if (pale) white++;
        p[i + 3] = pale ? 1 : 2;
      }
      if (!n) throw Error('vide');
      const pale = clear > w * h * 0.05 && white > n * 0.85;
      if (white === n && !pale) throw Error('vide');
      for (let j = 0; j < w * h; j++) {
        const a = p[j * 4 + 3];
        if (a === 2 || (pale && a === 1)) {
          const X = j % w,
            Y = (j - X) / w;
          if (X < l) l = X;
          if (X > r) r = X;
          if (Y < t) t = Y;
          if (Y > b) b = Y;
        }
      }
      const cw = r - l + 1,
        ch = b - t + 1,
        z = Math.min(1, 640 / cw, 320 / ch),
        o = Object.assign(document.createElement('canvas'), {
          width: Math.max(1, Math.round(cw * z)),
          height: Math.max(1, Math.round(ch * z)),
        }),
        y = o.getContext('2d');
      y.imageSmoothingQuality = 'high';
      y.drawImage(c, l, t, cw, ch, 0, 0, o.width, o.height);
      return { src: o.toDataURL('image/png'), w: o.width, h: o.height, plate: pale };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function Setup(c) {
    const { esc, num, ic, head, amount, opts } = c,
      U = {};
    const val = v => esc(v ?? '');
    const inp = (path, v, label, x = '', cl = '') =>
      `<input class="in ${cl}" data-s="${path}" value="${val(v)}" aria-label="${label}" autocomplete="off" ${x}>`;
    const money = 'inputmode="decimal" data-money';
    U.img = (g, area, W, H, u, name) => {
      const [w, h] = fit(g, area, W, H);
      return `<span class="lg ${g.plate ? 'plate' : ''}"><img src="${esc(g.src)}" alt="${esc(name || 'Logo')}" style="width:${w}${u};height:${h}${u}"></span>`;
    };
    U.letter = (co, u = 'mm', k = 1) => {
      const L = [co.address, co.tel && `Tél. ${co.tel}`].filter(Boolean),
        I = [co.rc && `RC ${co.rc}`, co.nif && `NIF ${co.nif}`, co.nis && `NIS ${co.nis}`].filter(Boolean);
      return `<div class="lt">${co.logo ? U.img(co.logo, 900 * k * k, 75 * k, 26 * k, u, co.name) : ''}<div><b>${esc(co.name) || 'Votre entreprise'}</b>${co.activity ? `<span>${esc(co.activity)}</span>` : ''}${L.length ? `<span>${L.map(esc).join(', ')}</span>` : ''}${I.length ? `<span>${I.map(esc).join(', ')}</span>` : ''}</div></div>`;
    };
    U.company = co => {
      const f = (k, l, x = '', cl = '') => `<label class="${cl}">${l}${inp('co.' + k, co[k], l, x)}</label>`;
      return `<div class="form">${f('name', 'Nom de l’entreprise', 'maxlength="80"', 'w')}
      <div class="w"><b>Logo</b><div class="drop">${
        co.logo
          ? U.img(co.logo, 9000, 260, 80, 'px', co.name)
          : '<span class="mut">PNG, JPG ou SVG. Rassid coupe les bords vides et choisit la bonne taille.</span>'
      }<label class="btn">${co.logo ? 'Changer' : 'Choisir le logo'}<input type="file" id="logo" accept="image/*"></label>${
        co.logo ? '<button type="button" class="btn" data-a="nologo">Retirer</button>' : ''
      }</div></div>
      ${f('activity', 'Activité')}${f('tel', 'Téléphone', 'inputmode="tel"')}${f('address', 'Adresse', '', 'w')}${f('rc', 'Registre de commerce (RC)')}${f('nif', 'NIF')}${f('nis', 'NIS')}</div>`;
    };
    U.preview = co =>
      `<h2>Vos pages imprimées</h2><div class="paper">${U.letter(co, 'px', 2.1)}<strong>Retards des clients</strong><i></i><i></i><i></i><i></i><i></i></div>`;
    // An editable table. path is where the lines are kept in db, for example draft.clients. cols: [field, title, attributes, width, choices]
    U.rows = (path, l, cols, addT) =>
      `<div class="rows" style="--k:${cols.map(x => x[3] || '1fr').join(' ')} 36px"><div class="rh" ${l.length ? '' : 'hidden'}>${cols
        .map(x => `<span>${x[1]}</span>`)
        .join('')}<span></span></div>${l
        .map(
          (r, i) =>
            `<div class="rw1">${cols
              .map(
                ([k, t, x, , choices]) =>
                  `<label><span>${t}</span>${
                    choices
                      ? `<select data-s="${path}.${i}.${k}" aria-label="${t}">${opts(choices, r[k] ?? choices[0][0])}</select>`
                      : inp(`${path}.${i}.${k}`, r[k], t, x || '', x === money ? 'n1' : '')
                  }</label>`,
              )
              .join(
                '',
              )}<button type="button" class="ic" data-a="rowdel" data-k="${path}" data-i="${i}" aria-label="Retirer la ligne ${i + 1}">${ic('close')}</button></div>`,
        )
        .join('')}</div><button type="button" class="btn s addr" data-a="rowadd" data-k="${path}">${ic('plus')}${addT}</button>`;
    U.people = (list, l, owes) =>
      U.rows(
        `draft.${list}`,
        l,
        [
          ['name', 'Nom', '', '1.7fr'],
          ['tel', 'Téléphone', 'inputmode="tel"'],
          ['amount', owes, money],
          ['due', 'À payer avant le', 'type="date"', '150px'],
        ],
        'Ajouter une ligne',
      );
    U.cheques = (dir, l, banks) =>
      U.rows(
        `draft.${dir}`,
        l,
        [
          ['party', dir === 'chIn' ? 'Reçu de' : 'Donné à', '', '1.5fr'],
          ['num', 'Numéro'],
          ...(dir === 'chIn' ? [['bank', 'Sa banque']] : []),
          ['amount', 'Montant', money],
          ['due', 'Date du chèque', 'type="date"', '150px'],
          ...(dir === 'chIn'
            ? [
                [
                  'status',
                  'Où est-il',
                  '',
                  '1.1fr',
                  [
                    ['portefeuille', 'Chez vous'],
                    ['remis', 'À la banque'],
                  ],
                ],
              ]
            : []),
          ...(banks.length > 1 ? [['account', 'Votre compte', '', '1fr', banks.map(b => [b.id, b.name])]] : []),
        ],
        dir === 'chIn' ? 'Ajouter un chèque reçu' : 'Ajouter un chèque donné',
      );
    // First start: three answers, then the app opens
    U.view = err => {
      const d = c.db();
      return (
        head('Bienvenue dans Rassid', 'Trois réponses et vous commencez. Le reste peut attendre.') +
        `<form class="first" data-f="setup" novalidate><section class="panel">${err}<div class="form easy">${label(
          'co.name',
          d.co.name,
          '1. Le nom de votre entreprise',
          'maxlength="80"',
        )}</div>
      <div class="q"><b>2. Votre argent à la banque aujourd’hui</b><p class="mut">Pas de compte en banque ? Laissez vide.</p></div>${U.rows(
        'setup.banks',
        d.setup.banks,
        [
          ['name', 'Banque', 'placeholder="BNA, CPA, BADR…"', '1.4fr'],
          ['amount', 'Solde aujourd’hui', money],
        ],
        'Ajouter une autre banque',
      )}
      <div class="form easy q">${label('setup.cash', d.setup.cash, '3. L’argent liquide dans votre caisse', money + ' placeholder="0"')}</div></section>
      <div class="go"><button class="btn p">Commencer</button></div>
      <p class="old">Vous aviez déjà Rassid sur un autre PC ? <label class="lk">Reprendre ma copie<input type="file" id="copy" accept=".json,.rassid"></label></p>${
        c.copies ? '<p class="old"><button type="button" class="btn" data-a="copies">Copies gardées sur ce PC</button></p>' : ''
      }</form>`
      );
    };
    const label = (path, v, t, x) => `<label class="w">${t}${inp(path, v, t, x)}</label>`;
    // A block copied from Excel: name, phone, amount, date
    U.paste = (list, i, text) => {
      const rows = text
        .replace(/\r/g, '')
        .split('\n')
        .filter(x => x.trim())
        .map(x => x.split('\t'));
      return U.fill(list, i, Sheet.people(rows));
    };
    // Puts people read from Excel in the table, from line i. The owner checks them before saving.
    U.fill = (list, i, people) => {
      c.db().draft[list].splice(i, 1, ...people.map(x => ({ ...x, amount: amount(x.amount) ? num(amount(x.amount)) : '' })));
      return people.length;
    };
    return U;
  }
  root.Setup = Setup;
  root.Setup.readLogo = readLogo;
  root.Setup.fit = fit;
})(window);
