/* The frame around the pages: top bar, side menu, drawing a page, side panel, search and short messages. */
const Shell = (() => {
  const { num, da, dt, pl, esc, head, ic, LOGO } = UI;
  const { db, E, today } = Books;
  const { MENU, APPS, NEW, path } = Nav;
  const { ui, err, todos, setup } = Parts;
  const $ = s => document.querySelector(s);

  const langBtn = () =>
    `<button type="button" class="btn s lang" data-a="lang" lang="${Arabic.on ? 'fr' : 'ar'}">${Arabic.on ? 'Français' : 'عربي'}</button>`;
  const brand = () => (db.co.logo ? setup.img(db.co.logo, 4400, 190, 40, 'px', db.co.name) : LOGO + 'Rassid');

  function drawTop() {
    document.body.classList.toggle('su', !!db.setup);
    $('#lh').innerHTML = setup.letter(db.co) + `<p>Imprimé le ${dt(today)}</p>`;
    $('#fav').href = db.co.logo
      ? db.co.logo.src
      : 'data:image/svg+xml,' + encodeURIComponent(LOGO.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
    if (db.setup) {
      $('#side').innerHTML = '';
      $('#top').innerHTML = `<div><span class="logo">${brand()}</span></div><div></div><div class="r">${langBtn()}</div>`;
      return;
    }
    const n = todos().length,
      date = dt(today, { day: 'numeric', month: 'long', year: 'numeric' });
    const left = `<button class="burger" data-a="menu" aria-label="Ouvrir le menu">${ic('menu')}</button><a class="logo" href="#/">${brand()}</a>`;
    const search = `<button class="find" data-a="cmd">${ic('search')}Rechercher</button>`;
    const plus = `<button class="ibtn" data-a="cmd" aria-label="Nouvelle saisie">${ic('plus')}</button>`;
    const bell = `<button class="ibtn" data-a="inbox" aria-label="${n} choses à faire">${ic('bell')}${n ? `<i>${n}</i>` : ''}</button>`;
    const company = `<a class="co" href="#/entreprise" title="Mon entreprise"><div><b>${esc(db.co.name) || 'Mon entreprise'}</b><small>${date}</small></div></a>`;
    $('#top').innerHTML = `<div>${left}</div>${search}<div class="r">${langBtn()}${plus}${bell}${company}</div>`;
    drawSide();
  }

  function drawSide() {
    // a client or supplier page lights up the right menu line
    const here = path()
      .slice(1)
      .replace(/^tiers\/(.+)/, (_, id) => 'tiers/' + E.party(id)?.kind);
    const on = starts => (starts.some(x => (x === '' ? here === '' : here.startsWith(x))) ? 'on' : '');
    const tab = ([href, name, icon, starts]) => `<a class="nav ${on(starts)}" href="#${href}">${ic(icon)}${name}</a>`;
    const fold = `<button type="button" class="nav fin" data-a="fin" aria-expanded="${!!ui.fin}" aria-controls="fin">${ic('finance')}<span>Finance${ic('right')}</span></button>`;
    $('#side').innerHTML = `${tab(MENU[0])}${fold}<div id="fin"><div>${MENU.slice(1).map(tab).join('')}</div></div>`;
  }

  // keep: same page, so the scroll and the field being typed in stay where they are
  function render(keep) {
    const [name, arg] = path().slice(1).split('/');
    const el = document.activeElement,
      y = scrollY,
      was = { name: keep && el?.name, c: keep && el?.dataset?.c, value: el?.value };
    drawTop();
    const page = Object.hasOwn(Screens, name) ? Screens[name] : Screens.none;
    $('#main').innerHTML = db.setup ? setup.view(err()) : page(arg);
    const company = db.co.name || 'Rassid',
      title = $('#main h1').textContent.replace('Relevé de compte, ', '');
    document.title = db.setup || !name ? company : `${Arabic.tr(title)}, ${company}`;
    scrollTo(0, keep ? y : 0);
    if (keep) refocus(was);
  }
  function refocus({ name, c, value }) {
    const same = x => c !== 'pick' || x.value === value;
    const n = name ? document.getElementsByName(name)[0] : c ? [...document.querySelectorAll(`[data-c="${c}"]`)].find(same) : null;
    if (!n) return;
    n.focus({ preventScroll: true });
    if (n.tagName !== 'INPUT' || ['checkbox', 'date'].includes(n.type)) return;
    try {
      n.setSelectionRange(n.value.length, n.value.length);
    } catch {
      // some fields have no text cursor
    }
  }
  // Going to another page fades softly; without browser support, or with reduced motion, it changes at once.
  function glide() {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) return render();
    document.startViewTransition(() => render()).ready.catch(() => {});
  }

  let timer;
  const toast = text => {
    const e = $('#toast');
    e.textContent = text;
    e.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => e.classList.remove('on'), 3500);
  };

  const shut = () => ['#sheet', '#cmd', '#menu'].forEach(x => $(x).close());
  const closeBtn = () => `<button class="ic" data-a="shut" aria-label="Fermer">${ic('close')}</button>`;
  const sheet = (html, link) => {
    const s = $('#sheet'),
      full = link ? `<a class="btn s" href="#${link}" data-full>${ic('open')}Ouvrir en grand</a>` : '';
    s.innerHTML = `<div class="bar">${closeBtn()}${full}</div>${html}`;
    if (!s.open) s.showModal();
  };
  const menu = () => {
    shut();
    const line = ([href, icon, name, what]) => `<a href="#${href}">${ic(icon)}<b>${name}</b><span>${what}</span></a>`;
    const groups = APPS.map(([title, lines]) => `<section><h2>${title}</h2>${lines.map(line).join('')}</section>`).join('');
    $('#menu').innerHTML = `<div class="bar"><span class="logo">${brand()}</span>${closeBtn()}</div><div class="m">${groups}</div>`;
    $('#menu').showModal();
  };
  const inbox = () => {
    const T = todos(),
      list = T.join('') || '<p class="empty">Rien en attente aujourd’hui.</p>';
    sheet(`${head('À faire', pl(T.length, 'action'))}<div class="todo">${list}</div>`);
  };

  // Search: pages, then people, invoices and cheques, then new entries
  function find(text) {
    const q = text.trim().toLowerCase(),
      digits = q.replace(/\s/g, '');
    if (!q) return [];
    const says = (...a) =>
      a.some(x =>
        String(x || '')
          .toLowerCase()
          .includes(q),
      );
    const costs = v => /^\d{3,}$/.test(digits) && String(v).startsWith(digits);
    const people = db.parties
      .filter(p => says(p.name, p.tel, p.city))
      .map(p => [`/tiers/${p.id}`, p.name, p.kind === 'AR' ? 'Client' : 'Fournisseur']);
    const docs = db.docs
      .filter(d => says(d.ref) || costs(d.amount))
      .reverse()
      .map(d => [`/facture/${d.id}`, `${d.ref}, ${E.party(d.party).name}`, da(d.amount)]);
    const cheques = db.pays
      .filter(p => p.cheque && !p.off && (says(p.cheque.num) || costs(p.amount)))
      .map(p => [`/tiers/${p.party}?t=reglements`, `Chèque ${p.cheque.num}, ${E.party(p.party)?.name || p.label}`, da(p.amount)]);
    return [...people, ...docs, ...cheques].slice(0, 8);
  }
  let chosen = 0;
  const hits = () => {
    const q = $('#q').value,
      asked = q.trim().toLowerCase(),
      said = t => `${t} ${Arabic.tr(t)}`.toLowerCase().includes(asked);
    const pages = asked
      ? APPS.flatMap(a => a[1])
          .filter(x => said(x[2]))
          .map(x => [x[0], x[2], 'Page'])
      : [];
    const fresh = NEW.filter(n => said(n[1])).map(n => [n[0], n[1], '']);
    const list = [...pages, ...find(q), ...fresh];
    chosen = Math.max(0, Math.min(chosen, list.length - 1));
    const line = ([href, name, what], i) =>
      `<a href="#${href}" class="${i === chosen ? 'on' : ''}" data-full>${esc(name)}<span>${esc(what)}</span></a>`;
    $('#hits').innerHTML = list.length ? list.map(line).join('') : '<p>Aucun résultat.</p>';
  };
  const search = {
    open() {
      if (db.setup) return;
      shut();
      $('#q').value = '';
      search.restart();
      $('#cmd').showModal();
      $('#q').focus();
    },
    restart() {
      chosen = 0;
      hits();
    },
    move(by) {
      chosen += by;
      hits();
      $('#hits .on')?.scrollIntoView({ block: 'nearest' });
    },
    go() {
      const hit = $('#hits .on');
      if (!hit) return;
      shut();
      location.hash = hit.getAttribute('href');
    },
  };

  // Français or عربي. The choice is kept on this computer. Paper is always in French.
  function setLang(on) {
    const h = document.documentElement;
    Arabic.on = on;
    h.lang = on ? 'ar' : 'fr';
    h.dir = on ? 'rtl' : 'ltr';
    Arabic.fixed([...document.querySelectorAll('#side,#menu,#sheet,#cmd,#q')]);
    render(1);
  }

  return { $, drawTop, render, glide, toast, sheet, shut, menu, inbox, search, setLang };
})();
