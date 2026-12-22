/* Small pieces every page uses: numbers, dates, icons, cards and charts. They know nothing about the company's data.
   num 1 500 000 · da with "DA" · m a dash for zero · dt date · short "3 janv." · pl "2 factures" · esc makes typed text safe · st a state word */
const UI = (() => {
  const { sum } = Rassid;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Arabic: a mark keeps the sign on the left of the number
  const sg = () => (Arabic.on ? '\u200e' : '');
  const num = v => (v < 0 ? sg() + '−' : '') + String(Math.abs(Math.round(v))).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const m = v => (v ? num(v) : '<span class="mut">–</span>');
  const da = v => num(v) + (Arabic.on ? '\u00a0دج' : '\u00a0DA');
  const parse = Rassid.amount;
  const dt = (iso, o) =>
    new Date(iso + 'T12:00:00Z').toLocaleDateString(Arabic.on && o ? 'ar-DZ-u-nu-latn' : 'fr-FR', {
      timeZone: 'UTC',
      ...(o || { day: '2-digit', month: '2-digit', year: 'numeric' }),
    });
  const short = iso => dt(iso, { day: 'numeric', month: 'short' });
  const mon = k => dt(k + '-01', { month: 'short' }).replace('.', '');
  const pl = (n, s, p) => `${n} ${n > 1 ? p || s + 's' : s}`;
  const st = (c, t) => `<span class="st ${c}">${t}</span>`;
  const ic = k =>
    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[(Arabic.on && { left: 'right', right: 'left' }[k]) || k]}</svg>`;
  const LOGO =
    '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><rect x="8" y="8" width="54" height="54" rx="13" stroke="#3bb3a4" stroke-width="12"/><rect x="38" y="38" width="54" height="54" rx="13" stroke="#dd8d3d" stroke-width="12"/><path d="M30 62h16" stroke="#3bb3a4" stroke-width="12"/></svg>';
  // the logo's two linked squares, repeated flat like tiles
  const ART = `<svg class="art" viewBox="0 0 620 200" preserveAspectRatio="xMaxYMid slice" fill="none" aria-hidden="true"><defs><pattern id="tl" width="92" height="92" patternUnits="userSpaceOnUse" patternTransform="translate(18 8)"><g stroke-width="7"><rect x="14" y="14" width="64" height="64" rx="14" stroke="#2f9d8f"/>${[
    [-32, -32],
    [60, -32],
    [-32, 60],
    [60, 60],
  ]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="64" height="64" rx="14" stroke="#c98443"/>`)
    .join(
      '',
    )}</g></pattern><linearGradient id="g4"><stop offset=".08" stop-color="#0b3438"/><stop offset="1" stop-color="#0b3438" stop-opacity=".45"/></linearGradient></defs><path fill="url(#tl)" d="M0 0h620v200H0z"/><path fill="url(#g4)" d="M0 0h620v200H0z"/></svg>`;
  const head = (t, sub = '', acts = '', k = [], sq = '') =>
    `<div class="ph ${sq ? '' : 'plain'}"><div class="t">${sq ? ART : ''}<div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="acts">${acts}</div></div>${
      k.length
        ? `<div class="kpi ${sq}">${k
            .map(([l, v, s = '', h, c = '']) => {
              const g = h ? 'a' : 'div';
              return `<${g} ${h ? `href="#${h}"` : ''}><span>${l}</span><b class="${c}">${v}</b><small>${s || '&nbsp;'}</small></${g}>`;
            })
            .join('')}</div>`
        : ''
    }</div>`;
  const card = (c, t, body, right = '') => `<section class="card ${c}"><header><h2>${t}</h2>${right}</header>${body}</section>`;
  const opts = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}"${k == v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const seg = (a, l, v, n) =>
    `<div class="seg" role="group" aria-label="${n}">${l
      .map(([k, t]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k == v}">${t}</button>`)
      .join('')}</div>`;
  const COL = ['#1b8276', '#e9b872', '#e08f45', '#cf6040', '#94250f'];
  const AGE = ['Pas en retard', '1 à 30 jours', '31 à 60 jours', '61 à 90 jours', 'Plus de 90 jours'];
  const donut = (l, label) => {
    const T = sum(l, x => x[1]) || 1,
      R = 70,
      P = 2 * Math.PI * R;
    let o = 0;
    return `<div class="donut"><div class="d"><svg viewBox="0 0 176 176" fill="none" aria-hidden="true"><circle cx="88" cy="88" r="${R}" stroke="#eaf0f0" stroke-width="24"/>${l
      .map(([n, v], i) => {
        const w = (v / T) * P,
          a = `<circle cx="88" cy="88" r="${R}" stroke="${COL[i]}" stroke-width="24" stroke-dasharray="${Math.max(0, w - 2)} ${P}" stroke-dashoffset="${-o}" transform="rotate(-90 88 88)"/>`;
        o += w;
        return v ? a : '';
      })
      .join('')}</svg><div><b>${num(sum(l, x => x[1]))}</b><span>${label}</span></div></div><dl class="leg">${l
      .map(([n, v], i) => `<div><dt style="--c:${COL[i]}">${n}</dt><dd>${m(v)}</dd></div>`)
      .join('')}</dl></div>`;
  };
  // grouped bars, balance line and the matching table share one set of columns
  const bars = (C, o = {}) => {
    if (!o.line && C.every(c => !c.in && !c.out))
      return '<p class="empty">Rien pour le moment. Le graphique apparaîtra avec vos premières saisies.</p>';
    const all = C.flatMap(c => [c.in, c.out, c.bal ?? 0]),
      hi = Math.max(...all, o.floor || 0, 1),
      lo = Math.min(0, ...all),
      stp = [1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8, 1e9].find(x => (hi - lo) / x <= 4.6) || hi,
      top = Math.ceil(hi / stp) * stp,
      bot = Math.floor(lo / stp) * stp,
      y = v => ((top - v) / (top - bot)) * 100,
      tk = [];
    for (let v = bot; v <= top + 1; v += stp) tk.push(v);
    const G = `style="grid-template-columns:104px repeat(${C.length},minmax(0,1fr))"`,
      h = v => (v / (top - bot)) * 100,
      low = c => o.floor && c.bal < o.floor;
    const rw = (c, t, f) => `<div class="g rw ${c}" ${G}><span>${t}</span>${C.map(f).join('')}</div>`;
    return `<div class="fc"><div class="g plot" ${G}><div class="ax">${tk
      .map(v => `<span style="top:${y(v)}%">${v ? (v / 1e6).toLocaleString('fr-FR') + ' M' : '0'}</span>`)
      .join('')}</div><div class="area">${tk
      .map(v => `<u class="${v ? '' : 'z'}" style="top:${y(v)}%"></u>`)
      .join('')}${o.floor ? `<u class="f" style="top:${y(o.floor)}%"></u>` : ''}${C.map(
      (c, i) =>
        `<${o.click ? `button data-a="week" data-v="${i}"` : 'div'} class="col" aria-label="${c.l} : entrées ${num(c.in)}, sorties ${num(c.out)}" title="Voir le détail"><i class="a" style="bottom:${100 - y(0)}%;height:${h(c.in)}%"></i><i class="b" style="bottom:${100 - y(0)}%;height:${h(c.out)}%"></i></${o.click ? 'button' : 'div'}>`,
    ).join('')}${
      o.line
        ? `<svg viewBox="0 0 ${C.length * 100} 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${C.map((c, i) => `${i * 100 + 50},${y(c.bal)}`).join(' ')}" fill="none" stroke="#0b3438" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>${C.map(
            (c, i) =>
              `<em class="${low(c) ? 'low' : ''}" style="inset-inline-start:${((i + 0.5) / C.length) * 100}%;top:${y(c.bal)}%"></em>`,
          ).join('')}`
        : ''
    }</div></div>${rw('h', '', c => `<span>${c.l}</span>`)}${rw(
      '',
      `<span class="key">${o.n?.[0] || 'Entrées'}</span>`,
      c => `<span>${m(c.in)}</span>`,
    )}${rw('', `<span class="key o">${o.n?.[1] || 'Sorties'}</span>`, c => `<span>${m(c.out)}</span>`)}${
      o.line
        ? rw('k', '<span class="key l">Solde</span>', c => `<span class="${low(c) ? 'red' : ''}">${num(c.bal)}</span>`)
        : o.net
          ? rw('k', 'Différence', c => `<span class="${c.in < c.out ? 'red' : ''}">${num(c.in - c.out)}</span>`)
          : ''
    }</div>`;
  };

  return { esc, sg, num, m, da, parse, dt, short, mon, pl, st, ic, LOGO, head, card, opts, seg, COL, AGE, donut, bars };
})();
