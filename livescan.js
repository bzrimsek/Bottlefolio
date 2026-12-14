/* WHAT THE LIVE DATABASE SAYS ABOUT ITSELF. Run nightly by
 * .github/workflows/livescan.yml.
 *
 *   FIREBASE_SA=<key json> node livescan.js        read the account and judge it
 *   FIREBASE_SA_FILE=<path> node livescan.js       the same, with the key on disk
 *   node livescan.js --selftest                    the judging, against fixtures
 *
 * WHY THIS EXISTS. Every other check in this project proves something about
 * the CODE, graded against a snapshot taken on this machine. Not one of them
 * reads the account. So when the rules capped an offer key at 60 characters
 * and the app built keys up to 120, 45 writes from one person were refused in
 * a day with eighteen checks green, and it was found by reading a log by
 * hand. This is that reading, done by a machine every night.
 *
 * The judging is L.liveFaults, in the engine, so the assertion suite tests
 * it and the wording is written once. This file reads and prints.
 *
 * IT NEVER PRINTS A PERSON'S SHELF, a bottle of theirs or an address. It
 * reads the SHAPE of the database - which keys exist, which records have one
 * end, which belong to an account that is gone. A name only ever appears as
 * a library entry's own, which is public.
 *
 * A FINDING FAILS THE RUN, so GitHub mails it. A clean night says so and
 * exits 0.
 */
const { L } = require('./engine.js')();
const fs = require('fs');
const eng = require('./engine.js');

/* The nodes it reads, and nothing else. Named, because a scan that fetches
   the whole database would pull every shelf in it across the wire for no
   question it asks. */
const NODES = ['shared/catalog/products', 'contrib', 'directory', 'wiped',
               'requests', 'shares', 'sharedWith'];

/* What L.liveFaults calls each one. The library's node is nested; the rest
   are named the same on both sides. */
const AS = { 'shared/catalog/products': 'products' };

/* HOW FAR THE SNAPSHOT HAS DRIFTED FROM THE ACCOUNT IT WAS CUT FROM.
   COUNTS ONLY, over the wire: shallow=true returns a node's keys and not its
   contents, so counting his 390 bottles does not pull 390 bottles into a
   cloud runner for a question that is one number. The sealed files
   themselves never leave BZ's PC, which is why this needs the stamp
   shelf-asof.json rather than reading them. */
async function snapshot(tok) {
  const stampFile = __dirname + '/shelf-asof.json';
  if (!fs.existsSync(stampFile)) {
    console.log('  shelf-asof.json is not here, so the snapshot is not judged'
      + ' — node snapshot.js --write writes it');
    return null;
  }
  const stamp = JSON.parse(fs.readFileSync(stampFile, 'utf8'));
  const { DB } = require('./rules.js');
  const uid = eng.myUid();
  const keys = async path => {
    const r = await fetch(DB + '/bz-apps/whisky/' + path + '.json?shallow=true',
      { headers: { Authorization: 'Bearer ' + tok } });
    if (!r.ok) return null;
    const v = await r.json();
    return v === null ? 0 : Object.keys(v).length;
  };
  const live = {
    bottles: await keys(uid + '/bottles'),
    flights: await keys(uid + '/customFlights'),
    custom: await keys(uid + '/custom'),
    library: await keys('shared/catalog/products')
  };
  console.log('  snapshot cut '
    + Math.floor((Date.now() - stamp.at) / 864e5) + ' days ago: '
    + L.SNAP_PARTS.map(k => k + ' ' + stamp[k] + '/' + live[k]).join(', ')
    + '   (snapshot/account)');
  return L.snapshotDrift(stamp, live, Date.now());
}

async function read(tok, path) {
  const { DB } = require('./rules.js');
  const r = await fetch(DB + '/bz-apps/whisky/' + path + '.json?shallow=false',
    { headers: { Authorization: 'Bearer ' + tok } });
  /* A FAILED READ IS NOT AN EMPTY NODE, and the difference decides whether
     anything may be said about it. null means "did not load"; {} means
     "read, and holds nothing". */
  if (!r.ok) return null;
  const v = await r.json();
  return v === null ? {} : v;
}

async function live() {
  const { token } = require('./rules.js');
  const tok = await token();
  const snap = {};
  for (const path of NODES) {
    const key = AS[path] || path;
    snap[key] = await read(tok, path);
    const n = snap[key] === null ? 'did not load'
      : Object.keys(snap[key]).length + ' keys';
    console.log('  read ' + key + ': ' + n);
  }
  return snap;
}

/* THE CASES THE LIVE DATABASE CANNOT PROVE, because a clean one proves
   nothing about a scan. Each fixture is the smallest shape that shows one
   finding, and the LAST one is the case this whole file exists for: a node
   that did not load must silence the question, not answer it. */
function selftest() {
  /* EVERY FIXTURE IS COMPLETE. A case that leaves a node out is a case where
     that node did not load, so the finding it was written for is silenced
     and the test passes for the wrong reason - which is what the first
     draft of this did for two of its seven. */
  const base = () => ({ products: {}, contrib: {}, directory: {}, wiped: {},
                        requests: {}, shares: {}, sharedWith: {} });
  const of = extra => Object.assign(base(), extra);
  const cases = [
    ['a key the rules would refuse',
      of({ products: { ok_one: {}, ['x'.repeat(121)]: {} } }),
      /keyed in a way the rules refuse/],
    ['an offer waiting over a fortnight',
      of({ contrib: { u1: { weller_107: { name: 'Weller 107', at: 1 } } } }),
      /waited over a fortnight/],
    /* AND AN ANSWERED ONE IS NOT WAITING, however old. A dropped offer keeps
       its place for a fortnight on purpose, with a take-back beside it, so
       without this every offer ever made read as stalled - which is what the
       first live run of this scan reported. */
    ['an offer that was answered is not waiting, however old',
      of({ contrib: { u1: { weller_107: { name: 'Weller 107', at: 1,
        dropped: { why: 'already in as Weller Antique 107' } } } } }),
      null],
    ['and a fresh one is not',
      of({ contrib: { u1: { weller_107: { name: 'Weller 107', at: 39 * 864e5 } } } }),
      null],
    ['a record belonging to a deleted account',
      of({ contrib: { dead: { a_b: {} } }, wiped: { dead: 1 } }),
      /account that has been deleted/],
    ['an ask addressed to a deleted account',
      of({ requests: { alive: { dead: { at: 1 } } }, wiped: { dead: 1 } }),
      /requests\/alive\/dead/],
    ['a share that landed at one end only',
      of({ shares: { owner: { viewer: { at: 1 } } } }),
      /one end only/],
    ['the index without the grant is the other half',
      of({ sharedWith: { viewer: { owner: { at: 1 } } } }),
      /one end only/],
    ['a whole share is not a finding',
      of({ shares: { owner: { viewer: { at: 1 } } },
           sharedWith: { viewer: { owner: { at: 1 } } } }),
      null],
    ['a node that did not load silences its question',
      of({ products: null }),
      /judged nothing about: products/],
    /* ONE BOTTLING FILED TWICE, a letter apart. A quiet night cannot show
       this: on the real library it raises exactly one pair, and that pair
       is a true duplicate. */
    ['two keys one letter apart are one bottling filed twice',
      of({ products: { aged_years: { name: 'Aged Years' },
                       aged_yearu: { name: 'Aged Yearu' } } }),
      /one bottling under two spellings/],
    ['a digit apart is an edition, not a duplicate',
      of({ products: { octomore_14_1: { name: 'A' },
                       octomore_14_2: { name: 'B' } } }),
      null]
  ];
  let bad = 0;
  const NOW = 40 * 864e5;
  cases.forEach(([what, snap, want]) => {
    const said = L.liveFaultsSay(L.liveFaults(snap, NOW));
    const hit = want ? want.test(said) : /nothing to answer/.test(said);
    if (!hit) { bad++; console.log('  ✖ ' + what); console.log(said); }
    else console.log('  ✓ ' + what);
  });
  /* THE SNAPSHOT QUESTION, which the live run can only ever show in one
     state - the state it happens to be in tonight. */
  /* ITS OWN CLOCK, far enough from the epoch that "forty days ago" is still
     a real instant: with the NOW above, `at` came out as 0, which the guard
     reads as no stamp at all - so the case passed by being silenced rather
     than by being right. */
  const SNOW = 400 * 864e5;
  const stamp = { at: SNOW - 3 * 864e5, bottles: 390, flights: 41,
                  custom: 0, library: 756 };
  const match = { bottles: 390, flights: 41, custom: 0, library: 756 };
  const snapCases = [
    ['a snapshot behind the account on one count',
      L.snapshotDrift(stamp, Object.assign({}, match, { library: 764 }), SNOW),
      /library 756 against 764/],
    ['one that matches is not stale, however recently it was cut',
      L.snapshotDrift(stamp, match, SNOW), null],
    ['one that matches but is old is called old, and says why a count is not enough',
      L.snapshotDrift(Object.assign({}, stamp, { at: SNOW - 40 * 864e5 },
        { library: 756 }), match, SNOW),
      /40 days old; the counts still agree/],
    ['and with no stamp nothing is judged',
      L.snapshotDrift(null, match, SNOW), null],
    ['nor on a count the account would not give',
      L.snapshotDrift(stamp, Object.assign({}, match, { library: null }), SNOW),
      null]
  ];
  snapCases.forEach(([what, got, want]) => {
    const hit = want ? (got && want.test(got.what)) : got === null;
    if (!hit) { bad++; console.log('  ✖ ' + what); console.log(String(got && got.what)); }
    else console.log('  ✓ ' + what);
  });

  /* AND THE CASE THAT MUST NOT FIRE: a node read as EMPTY was still read, so
     its question is asked and answers nothing. Told apart from a node that
     did not load by null, and nothing else. */
  if (L.liveFaults(base(), NOW).skipped.length) {
    bad++;
    console.log('  ✖ an empty node that DID load is not skipped');
  } else console.log('  ✓ an empty node that did load is judged, not skipped');
  /* BOTH LISTS COUNTED. It said 10 while running 15, which is the shape of a
     report that has stopped describing its own run. */
  console.log(bad ? '  ' + bad + ' failed'
    : '  ' + (cases.length + snapCases.length)
      + ' cases and the empty case hold');
  return bad;
}

async function main() {
  if (process.argv.indexOf('--selftest') >= 0) {
    process.exit(selftest() ? 1 : 0);
  }
  const snap = await live();
  const res = L.liveFaults(snap, Date.now());
  /* THE SNAPSHOT IS A FIFTH QUESTION, and the only one that is about a file
     in this repository rather than a node in the database. */
  const { token } = require('./rules.js');
  const drift = await snapshot(await token());
  if (drift) res.findings.push(drift);
  console.log('');
  console.log(L.liveFaultsSay(res));
  console.log('');
  /* A SKIPPED NODE IS NOT A PASS. It means the scan could not ask, which is
     the one thing a nightly check must never report as quiet. */
  if (res.findings.length || res.skipped.length) process.exit(1);
  console.log('  ✓ live scan: nothing to answer');
}

main().catch(e => {
  console.log('  ✖ live scan: ' + e.message);
  process.exit(1);
});
