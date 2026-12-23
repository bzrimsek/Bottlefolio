/* THE LIBRARY FILLS ITS OWN GAPS, once a night (BZ, 2026-09-28: "will I need
 * to keep pushing the button or can the library self heal?").
 *
 *   FIREBASE_SA=... GAS_LOOKUP_URL=... node libfill.js
 *   LIBFILL_BUDGET=100   how many lookups one run may spend (default 100)
 *   LIBFILL_DRY=1        work out what it would ask and write nothing
 *
 * Run nightly by .github/workflows/libfill.yml. Until this existed the only
 * thing that filled an entry already in the library was an admin pressing
 * "Look up N due" - the automatic intake handles OFFERS arriving, not gaps in
 * what is already there. So the library sat on 437 entries with something
 * findable missing and waited to be asked.
 *
 * IT ASKS THE SAME QUESTIONS THE BUTTON ASKS. L.libraryLists decides what is
 * due, L.lookupUrl builds the request, L.parseLookup reads the answer,
 * L.enhanceDiff works out what may be written and L.recordLookup keeps the
 * ledger - every one of them the door the app already uses, so the button and
 * the job cannot come to disagree about what "short of something" means.
 *
 * IT NEVER OVERWRITES. enhanceDiff fills what is absent and nothing else, and
 * the write is a PATCH of exactly those fields.
 *
 * THE LEDGER IS WHY ASKING FOR A CASK IS SAFE. Most whisky carries no finish,
 * so most of those questions come back empty - and L.shouldLookUp rests an
 * entry longer after each empty answer and stops asking at L.MISS_GIVE_UP. A
 * question with no answer costs a few lookups once, not a lookup every night.
 *
 * NOTHING PRIVATE IS PRINTED. The library is a shared catalogue of whiskies
 * and its names are public, but the workflow log is public too, so this prints
 * counts and a short sample rather than the run.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { token, DB } = require('./rules.js');
const { L } = require('./engine.js')();

const BUDGET = Math.max(1, Number(process.env.LIBFILL_BUDGET || 100));
const DRY = !!process.env.LIBFILL_DRY;
/* THE SERVICE'S OWN ADDRESS, built from the deployment the gate already
   deploys to rather than kept as a second secret that could drift from it.
   GAS_LOOKUP_URL still wins when it is set, for a one-off run against
   somewhere else. */
const BASE = process.env.GAS_LOOKUP_URL
  || (process.env.GAS_DEPLOYMENT_ID
    ? 'https://script.google.com/macros/s/' + process.env.GAS_DEPLOYMENT_ID
      + '/exec'
    : '');

const say = s => console.log('  ' + s);

/* AN IDENTITY FOR A JOB THAT HAS NOBODY SIGNED IN. The service asks who is
   calling: lookup.gs verifies a Firebase ID token and answers the account id,
   so a nightly run with no person behind it is refused, which is exactly what
   the first dry run came back with for every entry.

   The service account signs a custom token for a fixed job identity, Identity
   Toolkit exchanges it for an ID token, and that is what the service checks.
   Google's own flow, and no new dependency: crypto signs the JWT.

   The web API key is read out of index.html rather than kept as a secret. It
   identifies the project and authorises nothing - every protection rests on
   firebase-rules.json - which is why it can sit in a public file. The key that
   SIGNS is FIREBASE_SA, which the gate already holds. */
const JOB_UID = 'libfill-job';

function serviceAccount() {
  const raw = process.env.FIREBASE_SA
    || (process.env.FIREBASE_SA_FILE
      ? fs.readFileSync(process.env.FIREBASE_SA_FILE, 'utf8') : '');
  if (!raw) throw new Error('no key - set FIREBASE_SA or FIREBASE_SA_FILE');
  return JSON.parse(raw);
}

function webApiKey() {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const m = html.match(/apiKey:\s*'([^']+)'/);
  if (!m) throw new Error('no apiKey in index.html');
  return m[1];
}

async function idToken() {
  const sa = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const body = b64({
    iss: sa.client_email, sub: sa.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.'
      + 'identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid: JOB_UID
  });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + body)
    .sign(sa.private_key, 'base64url');
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/'
    + 'accounts:signInWithCustomToken?key=' + webApiKey(),
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: head + '.' + body + '.' + sig,
        returnSecureToken: true }) });
  const j = await r.json();
  if (!r.ok || !j.idToken) {
    throw new Error('could not sign in as the job: '
      + ((j.error && j.error.message) || ('HTTP ' + r.status)));
  }
  return j.idToken;
}

/* The library's own corner of the database. The ledger lives beside the
   products so every device and this job read one answer to "when was this
   last asked", rather than each keeping a private opinion. */
const PRODUCTS = '/bz-apps/whisky/shared/catalog/products';
/* The canon, so a house is filed the way the library spells it rather than
   with its town and country appended (L.houseCanon). */
const REF = '/bz-apps/whisky/shared/ref';
const LEDGER = '/bz-apps/whisky/shared/catalog/fillLedger';

async function main() {
  if (!BASE) {
    throw new Error('no service address - set GAS_DEPLOYMENT_ID '
      + 'or GAS_LOOKUP_URL');
  }
  const t = await token();
  const at = p => DB + p + '.json?access_token=' + t;
  /* Who the service will be told is asking. */
  const who = await idToken();

  const products = L.libraryFromValue(await (await fetch(at(PRODUCTS))).json())
    || {};
  /* NOT FATAL. Without the canon a house is written as the service spelled it,
     which is what happened before this read existed. */
  let ref = null;
  try { ref = await (await fetch(at(REF))).json(); } catch (e) { ref = null; }
  const ledger = (await (await fetch(at(LEDGER))).json()) || {};
  const rows = L.libraryRows(products);
  const today = L.todayISO();
  /* THE SERVICE'S OWN BUILD, so an entry given up on is asked again the first
     time the service differs from the one that gave the empty answers - and
     only about what a label must state. Nothing to set and nothing to
     remember: the re-ask is a property of the service changing. */
  /* THE RUN ITSELF IS runFill, and what is above this line is the only part
     that touches the network for its own sake. Everything below used to be
     welded into this function around a bare `fetch`, which is why this was
     the one money-spending nightly job with no --selftest while intake,
     livescan and logwatch all have one. */
  const out = await runFill({
    rows: rows, products: products, ref: ref, ledger: ledger, today: today,
    budget: BUDGET, dry: DRY,
    ask: q => fetch(L.lookupUrl(BASE, q.name, q.want)
      + '&idToken=' + encodeURIComponent(who))
      .then(r => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
  });
  if (!out) return;
  const wrote = out.wrote;
  Object.assign(ledger, out.ledger);

  /* One PATCH per entry, of exactly the fields that were absent. A whole-entry
     write would put back whatever this job happened to read at the start, and
     a person may have edited it since. */
  for (const k of Object.keys(wrote)) {
    const r = await fetch(DB + PRODUCTS + '/' + encodeURIComponent(k)
      + '.json?access_token=' + t,
      { method: 'PATCH', body: JSON.stringify(wrote[k]) });
    if (!r.ok) throw new Error('writing ' + k + ': HTTP ' + r.status);
  }
  const lr = await fetch(DB + LEDGER + '.json?access_token=' + t,
    { method: 'PUT', body: JSON.stringify(ledger) });
  if (!lr.ok) throw new Error('writing the ledger: HTTP ' + lr.status);
  say('written, and the ledger now holds ' + Object.keys(ledger).length
    + ' entries');
}

/* WHAT A NIGHT DOES, with the asking handed in. `ask` takes {name, url, want}
   and answers the service's raw reply; main passes the real one and the
   selftest passes a stub, which is the only way to hold the cases a quiet
   queue cannot prove - above all that a DRY RUN ASKS NOTHING. That guard sat
   BELOW the asking until 2026-12-09, so the one command for finding out what
   a run would cost cost exactly what the run cost, and nothing could have
   caught it coming back. Answers {wrote, ledger, tally}, or null when there
   was nothing to do. */
async function runFill(o) {
  const rows = o.rows, products = o.products || {}, ref = o.ref || null;
  const ledger = Object.assign({}, o.ledger || {});
  const today = o.today, budget = Math.max(0, Number(o.budget) || 0);
  const NOW = Number(o.now) || Date.now();
  const lists = L.libraryLists(rows, ledger, today, L.GS_BUILD, NOW);
  /* TWO KINDS OF WORK OUT OF ONE BUDGET, split by L.fillSplit: gap-filling
     shrinks and a price refresh never does, so gaps taken first with nothing
     held back would starve the refresh on any library that still has a gap. */
  const split = L.fillSplit(budget, lists.todo.length,
    (lists.prices || []).length);

  const again = lists.todo.filter(r => r.again).length;
  say(rows.length + ' entries, ' + lists.done.length + ' complete, '
    + lists.todo.length + ' due, ' + lists.waiting.length + ' resting'
    + (lists.stopped ? ', ' + lists.stopped + ' given up on' : '')
    + (again ? ' - ' + again + ' of them asked again, on service '
      + L.GS_BUILD : ''));
  if ((lists.prices || []).length) {
    say((lists.prices || []).length + ' due a market price - '
      + split.prices + ' of them tonight');
  }
  if (!lists.todo.length && !split.prices) { say('nothing to ask'); return null; }

  /* The thinnest first: L.libraryLists scores each row, and an entry that is
     short of more is worth more when the night's budget runs out. */
  const due = lists.todo.slice().sort((a, b) => a.score - b.score)
    .slice(0, split.gaps);
  /* ALREADY COLDEST-FIRST out of L.libraryLists, so this only takes the
     night's share off the front. */
  const priceRows = (lists.prices || []).slice(0, split.prices);
  say('asking about ' + due.length + ' of them'
    + (o.dry ? ' (dry run, nothing written)' : ''));

  /* A DRY RUN SPENDS NOTHING. This guard used to sit BELOW the asking, so
     every lookup had already been made and charged for by the time the run
     printed "nothing written": the one command for finding out what a run
     would cost cost exactly as much as the run. The same fault intake.js was
     fixed for, and the reason the size of a re-ask could not be measured
     without paying for it. */
  if (o.dry) {
    const by = {};
    due.forEach(r => (r.missing || []).forEach(g => { by[g] = (by[g] || 0) + 1; }));
    Object.keys(by).sort((x, y) => by[y] - by[x]).forEach(g => {
      say('  would ask ' + by[g] + ' about ' + g);
    });
    due.filter(r => r.again).slice(0, 10).forEach(r => say('  again: '
      + String(r.name).slice(0, 42) + ' - ' + (r.missing || []).join(', ')
      + ' (' + r.misses + ' empty answer' + (r.misses === 1 ? '' : 's')
      + ' from an older service)'));
    if (priceRows.length) {
      say('  would ask ' + priceRows.length + ' about a market price');
      priceRows.slice(0, 5).forEach(r => say('    ' + String(r.name).slice(0, 42)
        + (r.seenAt ? ' - last read '
          + Math.floor((NOW - r.seenAt) / 86400000) + ' days ago'
          : ' - never read')));
    }
    say('dry run: ' + (due.length + priceRows.length) + ' lookup(s) would be '
      + 'spent, nothing asked and nothing written');
    return null;
  }

  let filled = 0, empty = 0, failed = 0, kept = 0;
  const wrote = {};
  for (const row of due) {
    const p = products[row.k];
    let res = null;
    try {
      /* Cask rides along - see wantFor. */
      const want = wantFor(row, p);
      res = L.parseLookup(await o.ask({ name: row.name, want: want }),
        { name: row.name, needIdentity: false });
    } catch (e) {
      failed++;
      ledger[row.k] = L.recordLookup(ledger, row.k, 'empty', today, L.GS_BUILD)[row.k];
      continue;
    }
    /* WHAT MAY BE WRITTEN: what the entry does not already say, and nothing
       else. The same door the bottle page uses. */
    /* AND THE CANON, so a house arrives spelled the way the library files it
       rather than with its town and country appended. */
    const add = res ? L.enhanceDiff(p, res, ref) : null;
    /* AND THE ONE TRY A VAGUE NOTE GETS IS SPENT, whatever the answer was.
       Asked against the entry as it would stand, so a run that improved the
       note writes no mark and the note is simply not vague any more; one that
       answered "dark fruits" again settles it, and the entry stops being
       offered on every run for ever (BZ, 2026-10-03: "One try at improving
       vague then done"). */
    const settled = L.keptVague(Object.assign({}, p, add || {}));
    if (!add || !Object.keys(add).length) {
      empty++;
      ledger[row.k] = L.recordLookup(ledger, row.k, 'empty', today, L.GS_BUILD)[row.k];
      if (settled) { wrote[row.k] = settled; kept++; }
      continue;
    }
    filled++;
    wrote[row.k] = settled ? Object.assign({}, add, settled) : add;
    if (settled) kept++;
    ledger[row.k] = L.recordLookup(ledger, row.k, 'found', today, L.GS_BUILD)[row.k];
  }
  /* THE PRICE PASS. It does NOT touch the lookup ledger: that ledger rests a
     whole ENTRY, so an empty price answer would stop its gaps being asked
     about too. What paces this is `secAsk`, written whatever came back, so a
     bottling no shop lists is asked again in L.SEC_STALE_DAYS rather than
     every night - and the stamp goes on even when the answer is empty, which
     is the whole of why it exists. */
  let priced = 0, noPrice = 0;
  for (const row of priceRows) {
    const p = products[row.k];
    let res = null;
    try {
      res = L.parseLookup(await o.ask({ name: row.name,
        want: ['market price'] }), { name: row.name, needIdentity: false,
        now: NOW });
    } catch (e) {
      failed++;
      continue;                       // no stamp: it was never really asked
    }
    const add = res ? L.enhanceDiff(p, res, ref) : null;
    const put = Object.assign({}, add || {}, { secAsk: NOW });
    if (add && typeof add.sec === 'number') priced++; else noPrice++;
    wrote[row.k] = Object.assign({}, wrote[row.k] || {}, put);
  }
  if (priceRows.length) {
    say(priced + ' market price(s) read, ' + noPrice + ' had none to read');
  }
  if (kept) say(kept + ' vague note(s) kept after their one try');

  say(filled + ' filled, ' + empty + ' had nothing to add, ' + failed
    + ' would not answer');
  const fields = {};
  Object.keys(wrote).forEach(k => Object.keys(wrote[k])
    .forEach(f => { fields[f] = (fields[f] || 0) + 1; }));
  if (Object.keys(fields).length) {
    say('fields written: ' + Object.keys(fields).sort()
      .map(f => f + ' ' + fields[f]).join(', '));
  }

  return { wrote: wrote, ledger: ledger,
    tally: { filled: filled, empty: empty, failed: failed, kept: kept,
      asked: due.length, priced: priced, noPrice: noPrice,
      askedPrices: priceRows.length, fields: fields } };
}

/* WHAT TO ASK ABOUT ONE ENTRY. Cask rides along on a request that was being
   made anyway: it is not a library gap - most whisky has no finish, and
   calling 327 entries incomplete for ever would be the same absent-is-missing
   fault - but naming it steers the search at no extra cost, and enhanceDiff
   writes any field the entry lacks. Two thirds of BZ's shelf had no cask
   recorded, which capped the winey reading on his taste profile. Its own
   function so the selftest can hold the one rule in it. */
function wantFor(row, p) {
  return (row.missing || []).concat(p && p.fin ? [] : ['cask']);
}

/* ===================================================================
   THE CASES A QUIET QUEUE CANNOT PROVE.

   A complete library asks nothing, writes nothing and prints "nothing to
   ask" - which looks identical whether this file is right or wrong. These
   drive runFill with a stub asker, so every rule that belongs to THIS file
   rather than to the engine is held: what gets asked, in what order, how
   many, what each answer does to the ledger, and what is written.

   The engine's own rules (which entry is due, what may be written) are the
   assertion suite's and are not restated here - rule 30d.
   =================================================================== */
function selftest() {
  let bad = 0;
  const quiet = console.log;
  const eq = (what, got, want) => {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) return;
    quiet('  \u2717 ' + what + '\n      got  ' + g + '\n      want ' + w);
    bad++;
  };
  const TODAY = '2026-12-10';
  const NOWT = Date.parse('2026-12-10T12:00:00Z');
  /* Four entries short of different things, so the sort and the budget have
     something real to order. `at` is required by the rules on every entry. */
  const PRODUCTS = {
    a: { k: 'a', name: 'A Bourbon', at: 1, dist: 'A', sub: 'bourbon' },
    b: { k: 'b', name: 'B Bourbon', at: 1, dist: 'B', sub: 'bourbon',
         proof: 100, fin: 'sherry' },
    c: { k: 'c', name: 'C Bourbon', at: 1 },
    d: { k: 'd', name: 'D Bourbon', at: 1, dist: 'D', sub: 'bourbon',
         proof: 90, tn: { nose: 'dark fruits', palate: 'dark fruits' } }
  };
  const rows = L.libraryRows(PRODUCTS);

  /* A run that records what it was asked, and answers what it is told to. */
  const spy = answers => {
    const seen = [];
    return { seen: seen, ask: q => {
      seen.push(q);
      const a = answers[q.name];
      if (a === 'throw') return Promise.reject(new Error('HTTP 500'));
      return Promise.resolve(a || {});
    } };
  };
  const run = (opts, answers) => {
    const sp = spy(answers || {});
    console.log = () => {};
    return runFill(Object.assign({ rows: rows, products: PRODUCTS, ref: null,
      ledger: {}, today: TODAY, budget: 100, dry: false, ask: sp.ask }, opts))
      .then(out => { console.log = quiet; return { out: out, asked: sp.seen }; })
      .catch(e => { console.log = quiet; throw e; });
  };

  return run({ dry: true }).then(r => {
    /* THE ONE THAT MATTERS. The dry guard sat BELOW the asking until
       2026-12-09, so "what would this cost" cost exactly what the run cost.
       Nothing could have caught it coming back. */
    eq('a dry run asks nobody anything', r.asked.length, 0);
    eq('and writes nothing', r.out, null);

    return run({ ledger: {} }, { 'C Bourbon': 'throw' });
  }).then(r => {
    /* EVERY DUE ENTRY IS ASKED ONCE, and the thinnest first: L.libraryLists
       scores a row and a lower score is shorter of more, so an entry missing
       the most is worth the budget when it runs out. */
    const names = r.asked.map(q => q.name);
    eq('every due entry is asked exactly once',
      names.length, new Set(names).size);
    eq('the emptiest is asked first', names[0], 'C Bourbon');
    /* CASK RIDES ALONG ONLY WHERE THERE IS NONE. B already carries a finish,
       so asking for one would be a question with a known answer. */
    const byName = {};
    r.asked.forEach(q => { byName[q.name] = q.want; });
    eq('an entry with no finish is asked about cask',
      byName['A Bourbon'].indexOf('cask') >= 0, true);
    eq('and one that already has a finish is not',
      (byName['B Bourbon'] || []).indexOf('cask') >= 0, false);
    /* A REFUSED ANSWER IS NOT A FILL, and it still costs the entry a miss -
       the service said nothing, so asking again tomorrow would spend the
       same lookup on the same silence. */
    eq('a service that would not answer is counted as a failure',
      r.out.tally.failed >= 1, true);
    eq('and nothing is written for it', !!r.out.wrote.c, false);
    eq('but the ledger records the miss', (r.out.ledger.c || {}).no, 1);
    /* AND THE MISS NAMES THE SERVICE that gave it, which is what lets a
       later build re-ask without re-asking everything for ever. */
    eq('the miss names the service build',
      (r.out.ledger.c || {}).gs, L.GS_BUILD);

    /* A REPLY WITH NO NAME ON IT IS NOTHING, however many facts it carries -
       L.parseLookup refuses it when there is no name, no note, no age, no
       price, no cask and no mash. Proof and distillery are two of the four
       things this job asks about most, so a run can spend a lookup, get both
       back, and correctly write nothing. Stated here because it looks like a
       bug from the outside and is the engine's rule. */
    return run({}, { 'A Bourbon': { proof: 101, distillery: 'A Distillery' } });
  }).then(r => {
    eq('a reply carrying only a proof and a house is not an answer',
      !!r.out.wrote.a, false);
    eq('and it costs the entry a miss like any other empty answer',
      (r.out.ledger.a || {}).no, 1);

    return run({}, { 'A Bourbon': { name: 'A Bourbon', proof: 101,
      distillery: 'A Distillery' } });
  }).then(r => {
    /* AN ANSWER THAT ADDS SOMETHING IS A FILL, stamped found, and only the
       absent fields travel - the write is a PATCH, so a whole-entry write
       would put back whatever this job read at the start and lose an edit
       somebody made since. */
    eq('an answer that adds something is a fill',
      r.out.tally.filled >= 1, true);
    eq('and the ledger says found, not a miss',
      [(r.out.ledger.a || {}).ok, (r.out.ledger.a || {}).no], [1, 0]);
    eq('only absent fields are written',
      Object.keys(r.out.wrote.a || {}).indexOf('name'), -1);
    /* AN EMPTY ANSWER IS NOT A FAILURE and is not a fill. */
    eq('an entry nothing came back for is counted as empty',
      r.out.tally.empty >= 1, true);

    /* A BUDGET IS A CEILING ON LOOKUPS, which is money. */
    return run({ budget: 1 });
  }).then(r => {
    eq('a budget of one spends one', r.asked.length, 1);
    return run({ budget: 0 });
  }).then(r => {
    eq('a budget of none spends none', r.asked.length, 0);
    /* AND A COMPLETE LIBRARY ANSWERS null RATHER THAN AN EMPTY RUN, which is
       what tells main there is nothing to write. */
    console.log = () => {};
    return runFill({ rows: [], products: {}, ref: null, ledger: {},
      today: TODAY, budget: 100, dry: false,
      ask: () => Promise.reject(new Error('must not ask')) });
  }).then(out => {
    console.log = quiet;
    eq('an empty library asks nothing and answers nothing', out, null);

    /* ===== THE PRICE PASS, ON ITS OWN FIXTURE =====
       A separate library rather than two more rows in PRODUCTS: every case
       above counts what was asked and in what order, and a `limited` entry
       added there would have changed all of them. The fixture this project
       already learned not to share. These entries are COMPLETE, so the gap
       queue is empty and only the refresh can be asking. */
    const PRICED = {
      p1: { k: 'p1', name: 'Allocated One', at: 1, dist: 'A', sub: 'bourbon',
            proof: 100, scar: 'limited', msrp: 70, fin: 'sherry',
            mash: '75% corn, 21% rye, 4% malted barley',
            tn: { nose: 'cherry cola and clove', palate: 'oak and orange' },
            tnFrom: 'a', tnSrc: 'distiller' },
      p2: { k: 'p2', name: 'Ordinary One', at: 1, dist: 'B', sub: 'bourbon',
            proof: 90, scar: 'standard', msrp: 30, fin: 'sherry',
            mash: '75% corn, 21% rye, 4% malted barley',
            tn: { nose: 'sweet corn and honey', palate: 'vanilla and cream' },
            tnFrom: 'a', tnSrc: 'distiller' },
      p3: { k: 'p3', name: 'Freshly Read', at: 1, dist: 'C', sub: 'bourbon',
            proof: 95, scar: 'exclusive', msrp: 80, fin: 'sherry',
            mash: '75% corn, 21% rye, 4% malted barley',
            tn: { nose: 'fig and leather', palate: 'clove and cocoa' },
            tnFrom: 'a', tnSrc: 'distiller',
            sec: 250, secAt: NOWT - 86400000, secAsk: NOWT - 86400000 }
    };
    const prows = L.libraryRows(PRICED);
    const prun = (opts, answers) => {
      const sp = spy(answers || {});
      console.log = () => {};
      return runFill(Object.assign({ rows: prows, products: PRICED,
        ref: null, ledger: {}, today: TODAY, budget: 100, dry: false,
        now: NOWT, ask: sp.ask }, opts))
        .then(o2 => { console.log = quiet; return { out: o2, asked: sp.seen }; })
        .catch(e => { console.log = quiet; throw e; });
    };

    return prun({ dry: true }).then(r => {
      /* THE SAME RULE THE GAP PASS LEARNED, which this pass could have
         broken again: the figure is money and a dry run must cost none. */
      eq('a dry run asks nobody about a price either', r.asked.length, 0);

      return prun({}, { 'Allocated One': { listings: [
        { title: 'Allocated One 750ml', price: 240, shop: 'A Shop' },
        { title: 'Allocated One 750ml', price: 310, shop: 'B Shop' }] } });
    }).then(r => {
      const names = r.asked.map(q => q.name);
      /* ONLY WHERE MSRP IS THE WRONG ANSWER. Shops sell a standard bottle at
         about the maker's price, so asking about one buys a figure the entry
         already holds. */
      eq('an ordinary release is never asked about a market price',
        names.indexOf('Ordinary One'), -1);
      /* AND NOT ONE READ LAST WEEK. */
      eq('a price already fresh is not asked again',
        names.indexOf('Freshly Read'), -1);
      eq('the allocated one is asked', names.indexOf('Allocated One') >= 0,
        true);
      eq('and it is asked about a market price',
        (r.asked[0].want || []).indexOf('market price') >= 0, true);
      /* THE CHEAPEST OF THE LISTINGS, because replacing one means buying the
         cheapest you can find. */
      eq('the cheapest listing is what gets written',
        r.out.wrote.p1.sec, 240);
      eq('and it is dated', r.out.wrote.p1.secAt, NOWT);
      eq('and the ask is stamped', r.out.wrote.p1.secAsk, NOWT);
      /* THE MAKER'S PRICE IS NEVER OVERWRITTEN by a price pass. */
      eq('the maker price is left alone',
        Object.keys(r.out.wrote.p1).indexOf('msrp'), -1);

      /* THE ONE THAT MATTERS HERE. A bottling no shop lists answers nothing,
         writes no `sec`, and would be due again every night for ever - so
         the stamp goes on whatever came back. */
      return prun({}, {});
    }).then(r => {
      eq('an empty answer still stamps the ask', r.out.wrote.p1.secAsk, NOWT);
      eq('and writes no price', typeof r.out.wrote.p1.sec, 'undefined');
      eq('and is counted as having none to read', r.out.tally.noPrice, 1);

      /* AND A SERVICE THAT WILL NOT ANSWER IS NOT AN ASK: stamping there
         would rest the entry for 90 days over a network fault. */
      return prun({}, { 'Allocated One': 'throw' });
    }).then(r => {
      eq('a refused call leaves no stamp',
        Object.keys(r.out.wrote).indexOf('p1'), -1);

      quiet(bad ? '  \u2716 ' + bad + ' selftest case(s) failed'
        : '  \u2713 libfill selftest: 31 cases, incl. a dry run that asks '
          + 'nobody anything and an empty price answer that still stamps');
      return bad;
    });
  });
}

if (process.argv.indexOf('--selftest') >= 0) {
  selftest().then(bad => process.exit(bad ? 1 : 0))
    .catch(e => {
      console.error('libfill selftest threw: ' + ((e && e.stack) || e));
      process.exit(1);
    });
} else {
  main().catch(e => {
    console.error('libfill failed: ' + ((e && e.message) || e));
    process.exit(1);
  });
}
