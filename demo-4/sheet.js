/* Reads a list of clients or suppliers from an Excel (.xlsx) or CSV file: name, phone, amount, date. Nothing leaves the computer. */
(function (root) {
  const MAX_FILE = 15e6,
    MAX_ROWS = 5000;
  const NOT_EXCEL = 'Rassid ne peut pas lire ce fichier. Dans Excel, choisissez « Enregistrer sous » puis « Classeur Excel (.xlsx) ».';

  // ---- the .xlsx file is a zip of small XML files ----
  async function unzip(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
      files = {};
    let end = bytes.length - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw Error(NOT_EXCEL);
    let at = v.getUint32(end + 16, true);
    for (let n = v.getUint16(end + 10, true); n > 0; n--) {
      if (v.getUint32(at, true) !== 0x02014b50) throw Error(NOT_EXCEL);
      const len = v.getUint16(at + 28, true),
        name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + len));
      files[name] = {
        how: v.getUint16(at + 10, true),
        size: v.getUint32(at + 20, true),
        full: v.getUint32(at + 24, true),
        at: v.getUint32(at + 42, true),
      };
      at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return async name => {
      const f = files[name];
      if (!f) return '';
      if (f.full > 150e6) throw Error('Ce fichier est trop grand.');
      const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true),
        data = bytes.subarray(start, start + f.size);
      const out =
        f.how === 0
          ? data
          : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      return new TextDecoder().decode(out).replace(/<(\/?)[A-Za-z]\w*:(?=\w)/g, '<$1'); // <x:row> and <row> are the same
    };
  }
  const plain = s =>
    s.replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, w) =>
      w ? { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[w.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +d),
    );
  const attr = (s, k) => plain(s.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`))?.[1] ?? '');
  const words = xml =>
    [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(x => plain(x[1] || '')).join('');
  const column = ref => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

  async function xlsx(bytes) {
    const get = await unzip(bytes),
      book = await get('xl/workbook.xml');
    if (!book) throw Error(NOT_EXCEL);
    const sheets = [...book.matchAll(/<sheet\b([^>]*)>/g)].map(x => x[1]),
      first = sheets.find(x => !/state="(very)?hidden"/i.test(x)) || sheets[0] || '',
      rel = [...(await get('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b([^>]*)>/g)]
        .map(x => x[1])
        .find(x => attr(x, 'Id') === attr(first, '\\w+:id')),
      target = rel ? attr(rel, 'Target') : 'worksheets/sheet1.xml';
    const shared = [...(await get('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(x => words(x[1] || ''));
    const xml = await get(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    const rows = [];
    for (const [, inside] of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      if (rows.length > MAX_ROWS) break;
      const row = [];
      for (const [, a, body = ''] of (inside || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(a, 'r'),
          type = attr(a, 't'),
          v = plain(body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? '');
        const value =
          type === 's'
            ? shared[+v]
            : type === 'inlineStr'
              ? words(body)
              : type === 'str' || type === 'd'
                ? v
                : type || v === ''
                  ? ''
                  : Number(v);
        row[ref ? column(ref) : row.length] = value;
      }
      rows.push(Array.from(row, x => x ?? ''));
    }
    return rows;
  }

  // ---- CSV: Excel writes ; or , and sometimes old Windows letters ----
  function csv(bytes) {
    let s;
    try {
      s = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      s = new TextDecoder('windows-1252').decode(bytes);
    }
    s = s.replace(/^\ufeff/, '');
    const line = s.split(/\r?\n/).find(x => x.trim()) || '',
      sep = [';', '\t', ','].sort((a, b) => line.split(b).length - line.split(a).length)[0],
      rows = [];
    let row = [''],
      quoted = false;
    for (let i = 0; i < s.length && rows.length <= MAX_ROWS; i++) {
      const c = s[i];
      if (quoted) {
        if (c !== '"') row[row.length - 1] += c;
        else if (s[i + 1] === '"') row[row.length - 1] += s[i++];
        else quoted = false;
      } else if (c === '"' && row.at(-1) === '') quoted = true;
      else if (c === sep) row.push('');
      else if (c === '\n') {
        rows.push(row);
        row = [''];
      } else if (c !== '\r') row[row.length - 1] += c;
    }
    return row.some(Boolean) ? [...rows, row] : rows;
  }

  const read = async file => {
    if (file.size > MAX_FILE) throw Error('Ce fichier est trop grand.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return xlsx(bytes);
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw Error(NOT_EXCEL); // the old .xls
    if (bytes.subarray(0, 2000).includes(0)) throw Error(NOT_EXCEL);
    return csv(bytes);
  };

  // ---- which column is what ----
  const bare = x =>
    String(x ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  const HEAD = {
    name: [
      /^(nom|name|raison sociale|client|clients|fournisseur|fournisseurs|tiers)$/,
      /raison sociale|\bnom\b|الاسم|اسم|زبون|زبائن|مورد/,
      /^(?!.*(code|n°|num|ref)).*(client|fournisseur|tiers)/,
    ],
    tel: [/\btel|phone|mobile|portable|gsm|هاتف|تليفون/],
    amount: [/reste|solde|creance|dette|\bdu\b|doit|الباقي|الرصيد|دين|كريدي/, /montant|total|ttc|المبلغ/],
    due: [/echeance|avant le|الاستحقاق|موعد/, /date|تاريخ/],
  };
  const date = v => {
    if (typeof v === 'number') return v > 20000 && v < 80000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : '';
    const s = String(v ?? '').trim(),
      a = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\s|$)/),
      b = s.match(/^(\d{4})-(\d\d)-(\d\d)/),
      iso = a ? `${a[3].length === 2 ? '20' + a[3] : a[3]}-${a[2].padStart(2, '0')}-${a[1].padStart(2, '0')}` : b ? b[0] : '';
    const t = iso && new Date(iso + 'T12:00:00Z');
    return t && !isNaN(t) && t.toISOString().slice(0, 10) === iso ? iso : ''; // 31/02 is not a date
  };
  const phone = v => {
    const s = String(v ?? '').trim();
    return /^[2-7]\d{7,8}$/.test(s) ? '0' + s : s; // Excel drops the first 0
  };
  const isNumber = v => typeof v === 'number' || /^-?[\d\s\u00a0\u202f.,]+(da|dzd|دج)?$/i.test(String(v).trim());

  function columns(rows) {
    const wide = Math.max(0, ...rows.map(r => r.length));
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
      const cells = rows[i].map(x => (typeof x === 'string' ? bare(x) : '')),
        at = {},
        taken = new Set();
      for (const k of Object.keys(HEAD))
        for (const re of HEAD[k]) {
          const j = cells.findIndex((c, j) => c && c.length < 40 && !taken.has(j) && re.test(c));
          if (j < 0) continue;
          at[k] = j;
          taken.add(j);
          break;
        }
      if (at.name !== undefined && (Object.keys(at).length > 1 || wide === 1)) return { at, from: i + 1 };
    }
    // no titles: look at what is inside
    const cols = Array.from({ length: wide }, (_, j) => rows.map(r => r[j] ?? '').filter(x => String(x).trim() !== '')),
      most = (l, f) => l.length > 0 && l.filter(f).length > l.length / 2;
    const pick = (f, not = []) => cols.findIndex((l, j) => !not.includes(j) && most(l, f));
    const due = pick(x => typeof x === 'string' && date(x)),
      tel = pick(x => /^(\+213|0)?[2-7]\d{7,8}$/.test(String(x).replace(/[\s.-]/g, '')), [due]),
      name = pick(x => typeof x === 'string' && /\p{L}/u.test(x), [due, tel]),
      money = pick(isNumber, [due, tel, name]);
    const at = { name, tel, amount: money, due };
    Object.keys(at).forEach(k => at[k] < 0 && delete at[k]);
    return { at, from: 0 };
  }

  // Rows of any sheet -> [{ name, tel, amount, due }], ready for the owner to check
  const people = rows => {
    const { at, from } = columns(rows);
    if (at.name === undefined) return [];
    const cell = (r, k) => (at[k] === undefined ? '' : (r[at[k]] ?? ''));
    return rows
      .slice(from)
      .map(r => ({
        name: String(cell(r, 'name')).trim(),
        tel: phone(cell(r, 'tel')),
        amount: cell(r, 'amount'),
        due: date(cell(r, 'due')),
      }))
      .filter(x => x.name && !/^(sous[- ])?total|^المجموع/.test(bare(x.name)));
  };

  const api = { read, people };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Sheet = api;
})(this);
