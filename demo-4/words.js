/* An amount in French words, as written on official papers: 1 250 000 -> "Un million deux cent cinquante mille dinars algériens". */
(function (root) {
  const UNITS =
    'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' ');
  const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

  // last: nothing follows, so "quatre-vingts" and "deux cents" keep their s
  function under100(n, last) {
    if (n < 20) return UNITS[n];
    if (n < 70) {
      const u = n % 10;
      return TENS[(n - u) / 10] + (u === 0 ? '' : u === 1 ? ' et un' : '-' + UNITS[u]);
    }
    if (n < 80) return n === 71 ? 'soixante et onze' : 'soixante-' + UNITS[n - 60];
    return n === 80 ? (last ? 'quatre-vingts' : 'quatre-vingt') : 'quatre-vingt-' + UNITS[n - 80];
  }
  function under1000(n, last) {
    const r = n % 100,
      h = (n - r) / 100;
    const hundreds = h === 0 ? '' : h === 1 ? 'cent' : UNITS[h] + (r === 0 && last ? ' cents' : ' cent');
    return [hundreds, r ? under100(r, last) : ''].filter(Boolean).join(' ');
  }
  function dinars(amount) {
    const all = Math.round(Math.abs(amount) * 100),
      cents = all % 100,
      n = (all - cents) / 100;
    const [bn, mn, th, rest] = [Math.floor(n / 1e9), Math.floor(n / 1e6) % 1000, Math.floor(n / 1e3) % 1000, n % 1000];
    const parts = [
      bn && (bn === 1 ? 'un milliard' : `${under1000(bn, true)} milliards`),
      mn && (mn === 1 ? 'un million' : `${under1000(mn, true)} millions`),
      th && (th === 1 ? 'mille' : `${under1000(th, false)} mille`),
      rest && under1000(rest, true),
    ].filter(Boolean);
    const text =
      (parts.join(' ') || 'zéro') +
      ((bn || mn) && !th && !rest ? ' de dinars algériens' : n > 1 ? ' dinars algériens' : ' dinar algérien') +
      (cents ? ` et ${under100(cents, true)} centime${cents > 1 ? 's' : ''}` : '');
    return text[0].toUpperCase() + text.slice(1);
  }
  const api = { dinars };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Words = api;
})(typeof window !== 'undefined' ? window : globalThis);
