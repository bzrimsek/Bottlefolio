/* THE FIREBASE RULES, RUN - not read.
 *
 *   node rulestest.js
 *
 * Starts the Firebase database emulator with firebase-rules.json and tries,
 * as a stranger, a signed-in person, somebody else and an admin, everything
 * each may and may not do - and the sequences that matter, like a share
 * granted and then read, then revoked and read again.
 *
 * WHY. Until 2026-09-16 every rules change was checked by reading it. The
 * emulator is Google's own rules engine, so a rule that reads right and
 * behaves wrong fails here before it deploys.
 *
 * AND IT IS PROVEN ABLE TO FAIL: the same suite runs a second time against
 * rules broken on purpose, and must catch each break.
 *
 * Then syncemu.js drives two devices through the sync faults that have cost
 * the most, against the same emulator.
 *
 * Needs Java. BZ, 2026-09-16: it runs in the cloud gate only; on a machine
 * without Java it says it was skipped, never that it passed. In the cloud
 * (CI set) a missing Java is a failure.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROJECT = 'demo-bottlefolio';

if (process.argv.indexOf('--inner') < 0) {
  const java = spawnSync('java', ['-version']);
  if (java.error || java.status !== 0) {
    if (process.env.CI) {
      console.log('  ✖ rules: no Java on this runner, so the rules were not tested');
      process.exit(1);
    }
    console.log('  · rules: SKIPPED here - no Java. The cloud gate runs them.');
    process.exit(0);
  }
  const bin = path.join(__dirname, 'node_modules', '.bin',
    process.platform === 'win32' ? 'firebase.cmd' : 'firebase');
  const r = spawnSync(bin, ['emulators:exec', '--only', 'database,auth',
    '--project', PROJECT, 'node rulestest.js --inner'],
    { cwd: __dirname, stdio: 'inherit', shell: process.platform === 'win32' });
  /* THE VERDICT LAST. emulators:exec prints its own startup and shutdown
     lines around the inner run, so the END of this step - which is what a
     gate log shows at a glance - said nothing about the rules at all. The
     inner run still prints its own counts above; this is the line the step
     finishes on. */
  const ok = r.status === 0;
  console.log(ok ? '✓ all rules checks pass'
    : '✖ the rules checks failed ('
      + (r.status === null ? 'the emulator did not run' : 'exit ' + r.status)
      + ')');
  process.exit(ok ? 0 : 1);
}

const { initializeTestEnvironment, assertSucceeds, assertFails } =
  require('@firebase/rules-unit-testing');
const { ref, get, set, update, remove } = require('firebase/database');

const RULES = fs.readFileSync(path.join(__dirname, 'firebase-rules.json'), 'utf8');
const W = 'bz-apps/whisky/';

/* Every check, as [name, expected: 'ok'|'refused', async (as) => promise]. */
async function suite(env) {
  const results = [];
  const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).database();
  const seed = async (p, v) => env.withSecurityRulesDisabled(c => set(ref(c.database(), W + p), v));
  const check = async (name, want, fn) => {
    try {
      await (want === 'ok' ? assertSucceeds(fn()) : assertFails(fn()));
      results.push({ name, ok: true });
    } catch (e) {
      results.push({ name, ok: false, why: String((e && e.message) || e).slice(0, 160) });
    }
  };
  const at = () => Date.now();
  const r = (uid, p) => ref(as(uid), W + p);

  await env.clearDatabase();
  await seed('admins/admin', true);

  /* A PERSON'S OWN SHELF. */
  await check('you can write your own shelf', 'ok', () => set(r('alice', 'alice/bottles'), [{ id: 'B1', k: 'a' }]));
  await check('you can read your own shelf', 'ok', () => get(r('alice', 'alice')));
  await check('nobody else can read it', 'refused', () => get(r('bob', 'alice')));
  await check('nobody else can write it', 'refused', () => set(r('bob', 'alice/bottles'), []));
  await check('an admin cannot read it', 'refused', () => get(r('admin', 'alice')));
  /* Real data: an empty list is no data, which Firebase reads as a delete. */
  await check('an admin cannot write into it', 'refused', () => set(r('admin', 'alice/bottles'), [{ id: 'B9', k: 'x' }]));
  await check('an admin can delete it', 'ok', () => remove(r('admin', 'alice')));
  await check('a stranger cannot read anything', 'refused', () => get(r(null, 'alice')));

  /* THE SHARED LIBRARY. */
  const entry = { name: 'Ardbeg Ten', at: at() };
  await check('anybody signed in can read the library', 'ok', () => get(r('alice', 'shared/catalog/products')));
  await check('a stranger cannot read the library', 'refused', () => get(r(null, 'shared/catalog/products')));
  await check('a signed-in person cannot create a library entry', 'refused', () => set(r('alice', 'shared/catalog/products/ardbeg_ten'), entry));
  await check('an admin can', 'ok', () => set(r('admin', 'shared/catalog/products/ardbeg_ten'), entry));
  await check('a person cannot change one', 'refused', () => update(r('alice', 'shared/catalog/products/ardbeg_ten'), { proof: 92 }));
  await check('nor delete one', 'refused', () => remove(r('alice', 'shared/catalog/products/ardbeg_ten')));
  await check('an admin can change a field', 'ok', () => update(r('admin', 'shared/catalog/products/ardbeg_ten'), { proof: 92 }));
  await check('an entry needs a timestamp', 'refused', () => set(r('admin', 'shared/catalog/products/x'), { name: 'No Stamp' }));
  await check('a name over 200 characters is refused', 'refused', () => set(r('admin', 'shared/catalog/products/y'), { name: 'x'.repeat(201), at: at() }));
  await check('a timestamp in the future is refused', 'refused', () => set(r('admin', 'shared/catalog/products/z'), { name: 'Later', at: at() + 3600000 }));
  await check('a person cannot write the removals', 'refused', () => set(r('alice', 'shared/removed/ardbeg_ten'), { at: at() }));

  /* OFFERS TO THE LIBRARY. */
  const offer = { name: 'Springbank 10', at: at(), by: 'Alice' };
  await check('you can offer a bottle', 'ok', () => set(r('alice', 'contrib/alice/springbank_10'), offer));
  await check('an offer cannot carry its own verdict', 'refused', () => set(r('alice', 'contrib/alice/x1'), Object.assign({ vetted: { verdict: 'in' } }, offer)));
  await check('an offer name over 300 characters is refused', 'refused', () => set(r('alice', 'contrib/alice/x2'), { name: 'x'.repeat(301), at: at() }));
  await check('a key that is not a slug is refused', 'refused', () => set(r('alice', 'contrib/alice/Not A Slug'), offer));
  /* A LONG NAME MAKES A LONG SLUG, and this rule capped it at 60 while
     L.libKey builds one up to 120 - the only cap in the file that did, the
     other two already saying 120. So a bottle whose name ran past about
     nine words could not be offered by anybody, and the refusal arrived as
     PERMISSION_DENIED, which reads as "you are not allowed" rather than
     "that name is too long". One account hit it 45 times in one evening,
     and 89 of the library's own 764 entries are keyed past 60 - every one
     of them a bottle the library HOLDS and no contributor could offer. */
  await check('a slug as long as the app builds is taken', 'ok',
    () => set(r('alice', 'contrib/alice/' + 'a'.repeat(120)), offer));
  await check('and one longer than that is refused', 'refused',
    () => set(r('alice', 'contrib/alice/' + 'a'.repeat(121)), offer));
  await check('you cannot offer in somebody else’s name', 'refused', () => set(r('bob', 'contrib/alice/y'), offer));

  /* A CORRECTION TRAVELS ON THE SAME ROW, which is the point of the shape:
     an addition is refused where the entry exists and a correction only
     makes sense where it does, but the DATABASE cannot tell those apart -
     it holds a queue, not a library - so what it has to bound is the field
     list itself. Anything but lowercase names separated by single commas is
     a way to say something else in that field. */
  await check('you can offer a correction', 'ok',
    () => set(r('alice', 'contrib/alice/fix_ok'),
      Object.assign({ fix: 'proof,dist' }, offer)));
  await check('one field is a correction too', 'ok',
    () => set(r('alice', 'contrib/alice/fix_one'),
      Object.assign({ fix: 'proof' }, offer)));
  await check('a correction field list over the cap is refused', 'refused',
    () => set(r('alice', 'contrib/alice/fix_long'),
      Object.assign({ fix: 'a'.repeat(121) }, offer)));
  await check('a correction naming nothing is refused', 'refused',
    () => set(r('alice', 'contrib/alice/fix_empty'),
      Object.assign({ fix: '' }, offer)));
  await check('a correction that is not a field list is refused', 'refused',
    () => set(r('alice', 'contrib/alice/fix_junk'),
      Object.assign({ fix: 'proof, dist' }, offer)));
  await check('a correction with a trailing comma is refused', 'refused',
    () => set(r('alice', 'contrib/alice/fix_comma'),
      Object.assign({ fix: 'proof,' }, offer)));
  await check('you cannot drop your own offer as if an admin', 'refused', () => set(r('alice', 'contrib/alice/springbank_10/dropped'), { why: 'x', at: at() }));
  await check('an admin can drop it', 'ok', () => set(r('admin', 'contrib/alice/springbank_10/dropped'), { why: 'adds nothing', at: at() }));
  await check('an admin can read every offer', 'ok', () => get(r('admin', 'contrib')));
  await check('nobody else can read your offers', 'refused', () => get(r('bob', 'contrib/alice')));
  await check('a barcode offer with a real code is taken', 'ok', () => set(r('alice', 'contrib/alice/upc/012345678905'), { name: 'Ardbeg Ten', at: at() }));
  await check('a barcode that is not twelve digits is refused', 'refused', () => set(r('alice', 'contrib/alice/upc/1234'), { name: 'Ardbeg Ten', at: at() }));

  /* WHO IS HERE, AND WHO IS SUSPENDED. */
  const stats = { name: 'Alice', at: at(), version: '2.4.22' };
  await check('you can write your own stats', 'ok', () => set(r('alice', 'stats/alice'), stats));
  await check('an admin can suspend you', 'ok', () => set(r('admin', 'stats/alice/suspended'), true));
  await check('you cannot lift your own suspension', 'refused', () => set(r('alice', 'stats/alice/suspended'), false));
  await check('your next save does not lift it either', 'ok', () => update(r('alice', 'stats/alice'), { at: at() }));
  await check('and it is still there', 'ok', async () => {
    let v = null;
    await env.withSecurityRulesDisabled(async c => {
      v = (await get(ref(c.database(), W + 'stats/alice/suspended'))).val();
    });
    if (v !== true) throw new Error('suspension was lost');
  });
  await check('you cannot read somebody else’s stats', 'refused', () => get(r('bob', 'stats/alice')));
  await check('an admin can read them', 'ok', () => get(r('admin', 'stats')));

  /* WHAT'S POPULAR. */
  const list = { at: at(), shelf: { ardbeg_ten: 'Ardbeg Ten' }, poured: {} };
  await check('you can save your popular list', 'ok', () => set(r('alice', 'popular/in/alice'), list));
  await check('a key that is not a library key is refused', 'refused', () => set(r('alice', 'popular/in/alice'), { at: at(), shelf: { 'Bad Key': 'x' } }));
  await check('a list carries nothing but its parts', 'refused', () => set(r('alice', 'popular/in/alice'), Object.assign({ extra: 1 }, list)));
  await check('nobody else can read your list', 'refused', () => get(r('bob', 'popular/in/alice')));
  await check('an admin cannot read your list either', 'refused', () => get(r('admin', 'popular/in/alice')));
  await check('nobody can write somebody else’s list', 'refused', () => set(r('bob', 'popular/in/alice'), list));
  await check('anybody signed in can read the totals', 'ok', () => get(r('bob', 'popular/totals')));
  await check('a stranger cannot', 'refused', () => get(r(null, 'popular/totals')));
  await check('no person can write the totals', 'refused', () => set(r('alice', 'popular/totals'), { people: 99 }));
  await check('not even an admin', 'refused', () => set(r('admin', 'popular/totals'), { people: 99 }));

  /* SHARING, AS A SEQUENCE. */
  await check('you can publish your shelf view', 'ok', () => set(r('alice', 'view/alice'), { name: 'Alice', bottles: [] }));
  await check('a buddy cannot read it before a share', 'refused', () => get(r('bob', 'view/alice')));
  await check('you can grant a share', 'ok', () => set(r('alice', 'shares/alice/bob'), { at: at() }));
  await check('now the buddy can read it', 'ok', () => get(r('bob', 'view/alice')));
  await check('somebody else still cannot', 'refused', () => get(r('carol', 'view/alice')));
  await check('the buddy cannot grant a share on your behalf', 'refused', () => set(r('bob', 'shares/alice/carol'), { at: at() }));
  await check('you can revoke it', 'ok', () => remove(r('alice', 'shares/alice/bob')));
  await check('and then the buddy cannot read it', 'refused', () => get(r('bob', 'view/alice')));

  /* AND THE COPY OF YOUR SHELF YOUR BUDDIES READ IS BOUNDED, since
     2026-12-14. It carried a read rule and a write rule and nothing else,
     so an account could put any field of any shape there and every buddy
     of theirs fetched it - the oldest node in the class the lineup's rows
     were closed in. The SHELF's own shape stays free, for the reason
     bz-apps/whisky/$uid has no shape rule either: it changes with every
     feature. What is bounded is the set of top-level fields and the NAME,
     which buddyName paints onto every chip, sheet and history row. */
  await check('a published shelf may carry everything the app sends', 'ok',
    () => set(r('alice', 'view/alice'), {
      name: 'Alice', at: at(),
      bottles: [{ id: 'B001', k: 'lagavulin_16', status: 'open' }],
      edits: { lagavulin_16: { proof: 86 } },
      custom: { mine: { name: 'A dram of my own' } },
      deleted: { something_old: true },
      wish: [{ name: 'Redbreast 12' }],
      proposals: [{ title: 'Three Islays' }] }));
  await check('the published shelf refuses a field nobody named', 'refused',
    () => set(r('alice', 'view/alice'),
      { name: 'Alice', at: at(), guests: { bill: { name: 'Smoky Bill' } } }));
  await check('a published name longer than the cap is refused', 'refused',
    () => set(r('alice', 'view/alice'),
      { name: 'x'.repeat(25), at: at() }));
  await check('and a stamp that is not a number', 'refused',
    () => set(r('alice', 'view/alice'), { name: 'Alice', at: 'just now' }));

  /* LEAVING A SHARE SOMEBODY GAVE YOU (2026-09-29). A pairing has two ends and
     the far one lives under the GIVER, so a person closing their own account
     could not clear it and the record outlived the account - which is how
     BZ's buddy list went on naming a man with no shelf.

     The clause is deletion only, by the person named only. These cases matter
     less for what they allow than for what they still refuse: the checks below
     are the ones that would catch it if the amendment were ever loosened into
     a general write. */
  await check('a share can be given again', 'ok', () => set(r('alice', 'shares/alice/bob'), { at: at() }));
  await check('the buddy named in it can leave it', 'ok', () => remove(r('bob', 'shares/alice/bob')));
  await check('and then cannot read the shelf', 'refused', () => get(r('bob', 'view/alice')));
  await check('somebody not named in it still cannot remove it', 'refused', () => {
    return set(r('alice', 'shares/alice/bob'), { at: at() })
      .then(() => remove(r('carol', 'shares/alice/bob')));
  });
  await check('leaving is not a licence to create one', 'refused', () => set(r('bob', 'shares/alice/carol'), { at: at() }));
  await check('nor to rewrite the one that names you', 'refused', () => update(r('bob', 'shares/alice/bob'), { at: at() }));
  await check('nor to read who else the owner shares with', 'refused', () => get(r('bob', 'shares/alice')));
  /* THE VIEWER'S OWN SUBTREE, which the viewer could not delete out of. */
  await check('the owner records the other end', 'ok', () => set(r('alice', 'sharedWith/bob/alice'), { at: at() }));
  await check('the viewer can clear their own end', 'ok', () => remove(r('bob', 'sharedWith/bob/alice')));
  await check('but not somebody else\u2019s', 'refused', () => {
    return set(r('alice', 'sharedWith/carol/alice'), { at: at() })
      .then(() => remove(r('bob', 'sharedWith/carol/alice')));
  });

  /* ASKING TO SHARE. */
  await check('you can ask somebody', 'ok', () => set(r('bob', 'requests/alice/bob'), { from: 'bob', name: 'Bob', at: at() }));
  await check('you cannot ask in somebody else’s name', 'refused', () => set(r('bob', 'requests/alice/carol'), { from: 'carol', name: 'Carol', at: at() }));
  await check('the person asked can read it', 'ok', () => get(r('alice', 'requests/alice')));
  await check('nobody else can', 'refused', () => get(r('carol', 'requests/alice')));
  /* AN INVITE ID ON THE ASK. It says WHICH guest the host invited, so
     letting somebody in names a person rather than guessing from a name.
     OPTIONAL by design: the two cases above send none and must keep
     working, because every installed copy of the app sends none until it
     updates. */
  await check('an ask may carry the invite id it was sent', 'ok',
    () => set(r('bob', 'requests/alice/bob'),
      { from: 'bob', name: 'Bob', at: at(), inv: 'abcdefghij0123456789' }));
  await check('an id longer than the app mints is refused', 'refused',
    () => set(r('bob', 'requests/alice/bob'),
      { from: 'bob', name: 'Bob', at: at(), inv: 'x'.repeat(25) }));
  await check('an id that is not text is refused', 'refused',
    () => set(r('bob', 'requests/alice/bob'),
      { from: 'bob', name: 'Bob', at: at(), inv: 12345 }));
  await check('and nothing else rides in beside it', 'refused',
    () => set(r('bob', 'requests/alice/bob'),
      { from: 'bob', name: 'Bob', at: at(), inv: 'abc', extra: 'x' }));

  /* THE DIRECTORY. */
  await check('you can list yourself', 'ok', () => set(r('alice', 'directory/alice'), { uid: 'alice', name: 'Alice', key: 'alice' }));
  await check('not as somebody else', 'refused', () => set(r('bob', 'directory/bob'), { uid: 'alice', name: 'Bob', key: 'bob' }));
  await check('with nothing extra', 'refused', () => set(r('bob', 'directory/bob'), { uid: 'bob', name: 'Bob', key: 'bob', email: 'x' }));

  /* TASTINGS. */
  const tasting = { flight: 'Islay night', at: '2026-09-16', who: { alice: true }, pours: [{ k: 'ardbeg_ten' }] };
  await check('you can record a tasting you hosted', 'ok', () => set(r('alice', 'tastings/alice/t1'), tasting));
  await check('somebody without a share cannot read it', 'refused', () => get(r('carol', 'tastings/alice')));
  await check('nobody else can write your tastings', 'refused', () => set(r('bob', 'tastings/alice/t2'), tasting));

  /* LINEUPS. Somebody else's tasting card, published once to the people
     named in it. Written like a tasting - the host owns the node and a
     buddy with a share may read it - and bounded like the directory,
     because a GUEST must never travel: `g` holds guest keys built from the
     name the host typed, so a field nobody named is refused rather than
     quietly carried into a record every buddy reads. */
  /* `who` IS A LIST OF UIDS, which is what L.lineupNew builds and what the
     one real published lineup carries - this fixture said `{alice: true}`
     and so proved the rules against a shape the app has never sent. */
  const lineup = { title: '12 Days 2026', days: 12, blind: true,
    start: '2026-12-01', host: 'alice', who: ['alice', 'bob'],
    pours: [{ name: 'Lagavulin 16' }, { name: 'Redbreast 12' }] };
  await check('you can publish a lineup you started', 'ok',
    () => set(r('alice', 'lineups/alice/l1'), lineup));
  await check('a buddy you share with can read it', 'ok',
    () => get(r('bob', 'lineups/alice')));
  await check('somebody without a share cannot', 'refused',
    () => get(r('carol', 'lineups/alice')));
  await check('nobody else can publish under your name', 'refused',
    () => set(r('bob', 'lineups/alice/l2'), lineup));
  await check('the host field must match the path', 'refused',
    () => set(r('alice', 'lineups/alice/l3'),
      Object.assign({}, lineup, { host: 'bob' })));
  /* A GUEST IS PUBLISHED TO NOBODY. */
  await check('a guest list cannot ride along', 'refused',
    () => set(r('alice', 'lineups/alice/l4'),
      Object.assign({}, lineup, { g: { 'ren-takeda': true } })));
  await check('and neither can anything else nobody named', 'refused',
    () => set(r('alice', 'lineups/alice/l5'),
      Object.assign({}, lineup, { email: 'x@y.z' })));
  /* A PUBLISHED POUR ROW IS BOUNDED FIELD BY FIELD. `pours` was
     `hasChildren()` and nothing else, so a row of any shape and any size
     rode onto a node every buddy of the host fetches - the class view/$uid
     is in. The six the app can send are name, k, dist, sub, proof and
     msrp; `dist` comes only from the photograph reader, so a bound written
     from the three guessable facts would have refused every photographed
     card. */
  const rows = p => Object.assign({}, lineup, { pours: p });
  await check('a row may carry everything the app sends', 'ok',
    () => set(r('alice', 'lineups/alice/l11'), rows([
      { name: 'Lagavulin 16', k: 'lagavulin_16', dist: 'Lagavulin',
        sub: 'scotch', proof: 86, msrp: 109.99 },
      { name: 'Redbreast 12' }])));
  await check('a published pour row refuses a field nobody named', 'refused',
    () => set(r('alice', 'lineups/alice/l12'), rows([
      { name: 'Lagavulin 16', note: 'anything at all' },
      { name: 'Redbreast 12' }])));
  await check('a row must name its bottling', 'refused',
    () => set(r('alice', 'lineups/alice/l13'), rows([
      { k: 'lagavulin_16' }, { name: 'Redbreast 12' }])));
  await check('a name longer than the cap is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l14'), rows([
      { name: 'x'.repeat(121) }, { name: 'Redbreast 12' }])));
  /* A PRICE IS A NUMBER OR IT IS NOTHING: the reader coerces it, so a
     string is a shape the app cannot send and the rules say so. */
  await check('a price that is not a number is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l15'), rows([
      { name: 'Lagavulin 16', msrp: '$109.99' }, { name: 'Redbreast 12' }])));
  await check('and a proof outside any strength there is', 'refused',
    () => set(r('alice', 'lineups/alice/l16'), rows([
      { name: 'Lagavulin 16', proof: 9000 }, { name: 'Redbreast 12' }])));
  /* AND WHO IS TASTING IT IS A LIST OF UIDS. */
  await check('a room of uids is fine', 'ok',
    () => set(r('alice', 'lineups/alice/l17'),
      Object.assign({}, lineup, { who: ['alice', 'bob'] })));
  await check('a room of anything else is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l18'),
      Object.assign({}, lineup, { who: [{ uid: 'alice' }] })));

  /* WHICH QUESTIONS A BLIND GLASS ASKS TRAVELS WITH THE CARD, because
     everybody tasting one lineup must be asked the same things. It is
     OPTIONAL, which is the whole point: a required field would refuse
     every record an installed copy sends without one, the shape of the
     slug cap that refused 45 writes in a day. */
  await check('a lineup may say what it asks you to guess', 'ok',
    () => set(r('alice', 'lineups/alice/l8'),
      Object.assign({}, lineup, { ask: ['type', 'proof'] })));
  await check('and a lineup that says nothing is still fine', 'ok',
    () => set(r('alice', 'lineups/alice/l9'), lineup));
  await check('but a question nobody could ask is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l10'),
      Object.assign({}, lineup, { ask: ['a-very-long-field-name'] })));

  /* AND A LINEUP IS AT LEAST A TITLE, A PACE AND SOME POURS. */
  await check('a lineup with no pours is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l6'),
      { title: 'x', days: 1, who: { alice: true } }));
  await check('a pace of nothing is refused', 'refused',
    () => set(r('alice', 'lineups/alice/l7'),
      Object.assign({}, lineup, { days: 0 })));

  /* TELLING A BUDDY TO TRY A BOTTLE. The sender writes into the reader's own
     inbox, nested under the sender so two buddies naming one bottle do not
     overwrite each other. */
  const nudge = { from: 'bob', bottle: 'Lagavulin 16', at: at() };
  await check('you can tell a buddy to try something', 'ok',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'), nudge));
  await check('you cannot write under somebody else\u2019s name', 'refused',
    () => set(r('bob', 'nudges/alice/carol/lagavulin_16'),
      { from: 'carol', bottle: 'Lagavulin 16', at: at() }));
  /* THE FIELD MUST AGREE WITH THE PATH, because the reader trusts the path:
     L.nudgeRows takes the sender off it and not off the record. */
  await check('the from field must match the path it sits at', 'refused',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'),
      { from: 'carol', bottle: 'Lagavulin 16', at: at() }));
  await check('the person told can read it', 'ok',
    () => get(r('alice', 'nudges/alice')));
  await check('nobody else can read what you were told', 'refused',
    () => get(r('carol', 'nudges/alice')));
  await check('a word may ride along', 'ok',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'),
      Object.assign({}, nudge, { note: 'worth it neat' })));
  await check('a note longer than the app sends is refused', 'refused',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'),
      Object.assign({}, nudge, { note: 'x'.repeat(141) })));
  await check('a bottling key longer than the cap is refused', 'refused',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'),
      Object.assign({}, nudge, { k: 'k'.repeat(121) })));
  await check('and nothing else rides in with it', 'refused',
    () => set(r('bob', 'nudges/alice/bob/lagavulin_16'),
      Object.assign({}, nudge, { extra: 'x' })));
  /* THE SLUG IS A SLUG, the same shape an offer is keyed by. */
  await check('a key that is not a slug is refused', 'refused',
    () => set(r('bob', 'nudges/alice/bob/Not A Slug'), nudge));
  /* AND ACTING ON ONE CLEARS IT - the reader's own node, so the reader may
     remove it. This is why a delete is safe here and a stamp is needed for a
     synced map like `guests`. */
  await check('the person told can clear one', 'ok',
    () => remove(r('alice', 'nudges/alice/bob/lagavulin_16')));
  await check('a stranger cannot clear it', 'refused',
    () => remove(r('carol', 'nudges/alice/bob/lagavulin_16')));

  /* THE REST. */
  await check('you can mark your own account wiped', 'ok', () => set(r('alice', 'wiped/alice'), at()));
  await check('nobody else can', 'refused', () => set(r('bob', 'wiped/alice'), at()));
  /* READABLE BY ANYBODY SIGNED IN, so an ask to a deleted account can say so
     rather than printing a uid. One timestamp, to somebody who already holds
     the uid because their own invite link carried it, and it authorises
     nothing. Writing it is still the account itself or an admin, above. */
  await check('anybody signed in can read a tombstone', 'ok', () => get(r('bob', 'wiped/alice')));
  await check('a stranger still cannot', 'refused', () => get(r(null, 'wiped/alice')));
  /* AND AN ASK TO A DELETED ACCOUNT IS REFUSED. Two live accounts each sent
     one to an account that was gone - the second two and a half months
     after - and both sat unanswerable for ever: the rules let somebody
     write their own ask and never read it back, so nobody is watching the
     one they sent, and the person asked no longer exists to answer it. The
     tombstone is the only thing that knows an account is gone, and alice
     carries one by now. */
  await check('an ask to a deleted account is refused', 'refused',
    () => set(r('carol', 'requests/alice/carol'),
      { from: 'carol', name: 'Carol', at: at() }));
  /* AND SO IS TELLING ONE ABOUT A BOTTLE, for the same reason: a write
     nobody will ever read is worse than a refusal. */
  await check('telling a deleted account is refused', 'refused',
    () => set(r('carol', 'nudges/alice/carol/lagavulin_16'),
      { from: 'carol', bottle: 'Lagavulin 16', at: at() }));
  /* AND CLEARING THE ONES ALREADY THERE IS STILL POSSIBLE, which is why the
     tombstone is asked in .validate and not in .write: .validate does not
     run on a delete. Two such rows exist on the live account and an admin
     removing them is the only road there is - bob's ask, written above
     while alice still had an account, is the one sitting here. */
  await check('an admin can still clear one', 'ok',
    () => remove(r('admin', 'requests/alice/bob')));
  await check('and nobody else can', 'refused',
    () => remove(r('carol', 'requests/alice/bob')));
  await check('you can write your own diagnostics', 'ok', () => set(r('alice', 'diagnostics/alice'), { at: at() }));
  await check('an admin can read them', 'ok', () => get(r('admin', 'diagnostics/alice')));
  await check('nobody else can', 'refused', () => get(r('bob', 'diagnostics/alice')));
  /* AND THE REPORT IS BOUNDED FIELD BY FIELD. The node carried a read rule
     and a write rule and nothing else until 2026-12-14 - the class
     view/$uid and the lineup's published rows were in, and the last one of
     them every account writes. Each field is OPTIONAL, because an older
     installed copy omitting one must not be refused; what is refused is a
     field nobody named and a report of any size. */
  await check('a diagnostic may carry everything the app sends', 'ok',
    () => set(r('alice', 'diagnostics/alice'),
      { at: at(), version: '2.10.73', why: 'threw', text: 'a short report',
        origin: 'https://bottlefolio.app' }));
  /* THE ORIGIN IS BOUND LIKE THE REST. It joined on 2026-12-18, so that a
     device still installed at the old address can be seen - the one question
     only the device can answer, since a copy there cannot update itself. */
  await check('an origin longer than the cap is refused', 'refused',
    () => set(r('alice', 'diagnostics/alice'),
      { at: at(), origin: 'x'.repeat(221) }));
  await check('a diagnostic refuses a field nobody named', 'refused',
    () => set(r('alice', 'diagnostics/alice'),
      { at: at(), text: 'a short report', shelf: 'anything at all' }));
  await check('a report longer than the cap is refused', 'refused',
    () => set(r('alice', 'diagnostics/alice'),
      { at: at(), text: 'x'.repeat(70001) }));
  await check('and a report that is not a string is refused', 'refused',
    () => set(r('alice', 'diagnostics/alice'), { at: at(), text: 17 }));
  await check('nobody else may write your diagnostic', 'refused',
    () => set(r('bob', 'diagnostics/alice'), { at: at(), text: 'not mine' }));
  await check('nobody can make themselves an admin', 'refused', () => set(r('alice', 'admins/alice'), true));
  await check('a person cannot write the shared barcodes', 'refused', () => set(r('alice', 'upc/012345678905'), { name: 'Ardbeg Ten', at: at() }));
  await check('an admin can', 'ok', () => set(r('admin', 'upc/012345678905'), { name: 'Ardbeg Ten', at: at() }));


  /* THE GIFT LINK - the one path readable without signing in.
     BZ, 2026-10-17: a link you send to somebody shopping for a present,
     so they can check a bottle against your shelf and your palate. They
     have no account and anonymous auth is off on this project, so the
     token IS the credential. That makes these the most important checks
     in this file: a mistake here is public. */
  await seed('gift/tok1', { owner: 'erin', at: at(), label: 'Christmas',
    own: { abc123: 1 }, taste: { weights: { oak: 0.1 } } });
  await check('a stranger with the token can read the gift link', 'ok',
    () => get(r(null, 'gift/tok1')));
  await check('a stranger cannot list the gift links', 'refused',
    () => get(r(null, 'gift')));
  await check('a stranger cannot write a gift link', 'refused',
    () => set(r(null, 'gift/tok2'), { owner: 'alice', at: at() }));
  await check('somebody else cannot write your gift link', 'refused',
    () => set(r('bob', 'gift/tok1'), { owner: 'bob', at: at() }));
  await check('you can write your own gift link', 'ok',
    () => set(r('alice', 'gift/tok3'), { owner: 'alice', at: at() }));
  await check('a gift link cannot be claimed by somebody else', 'refused',
    () => set(r('bob', 'gift/tok3'), { owner: 'alice', at: at() }));
  /* THE KILL SWITCH IS IN THE RULE, not on the screen: switching a link
     off has to stop it working for somebody already holding it. */
  await seed('gift/tok4', { owner: 'alice', at: at(), off: true });
  await check('a killed gift link refuses everyone', 'refused',
    () => get(r(null, 'gift/tok4')));

  /* AND A LINK CAN BE ENDED. This was the gap that let a broken rule
     ship: the suite seeded, read and wrote a gift link and never tried
     to DELETE one. A delete carries no newData, so a rule that asks
     newData for an owner is asking a node that is not there - the
     answer was always no and deleting was impossible, which BZ found by
     pressing the button (2026-10-17). */
  await seed('gift/tok5', { owner: 'alice', at: at() });
  await check('somebody else cannot delete your gift link', 'refused',
    () => set(r('bob', 'gift/tok5'), null));
  await check('a stranger cannot delete one either', 'refused',
    () => set(r(null, 'gift/tok5'), null));
  await check('you can delete your own gift link', 'ok',
    () => set(r('alice', 'gift/tok5'), null));

  /* AND A DELETED ACCOUNT'S LINKS STOP ANSWERING. A gift node lives at
     gift/<token>, outside the uid, so clearing the uid walked past it and
     left a public page holding somebody's name, wishlist and taste profile
     with nothing anywhere able to name it - the token list is under the uid
     the same wipe deleted, and the rules refuse a listing of gift/. The
     owner's own delete now removes each node, but an admin can do neither:
     <uid>/giftLinks is readable by its owner alone and a gift node is
     writable by its owner alone. The tombstone every wipe already writes is
     what covers that, and these are the checks that it does. */
  var carolWiped = at();
  await seed('gift/tok6', { owner: 'carol', at: carolWiped - 1000 });
  await check('carol\u2019s link reads while carol has an account', 'ok',
    () => get(r(null, 'gift/tok6')));
  await seed('wiped/carol', carolWiped);
  await check('a wiped owner\u2019s gift link refuses a stranger', 'refused',
    () => get(r(null, 'gift/tok6')));
  await check('and refuses a signed-in reader too', 'refused',
    () => get(r('bob', 'gift/tok6')));
  /* AND THE TOMBSTONE IS NEVER CLEARED, so it has to refuse by AGE rather
     than by existing. wiped/<uid> is written by every wipe and removed by
     nothing - its job is to stop another device pushing the old shelf
     back, and a first device clearing it would disarm it for the second.
     Ask only whether it EXISTS and somebody who deletes their account,
     signs back in with the same Google account and makes a new link finds
     it silently dead for ever. */
  await seed('gift/tok8', { owner: 'carol', at: carolWiped + 1000 });
  await check('a link carol published after coming back reads', 'ok',
    () => get(r(null, 'gift/tok8')));
  /* THE TOMBSTONE IS NOT A BLANKET. One wiped account must not switch off
     everybody else's links, which is the mistake this rule could make. */
  await check('another owner\u2019s link still reads', 'ok',
    () => get(r(null, 'gift/tok1')));
  /* AND AN OWNERLESS NODE IS NOT A WIPED ONE. A gift node must carry an
     owner to validate, so this cannot arise from the app - it is here
     because `child(null)` is the shape a rule gets wrong. */
  await seed('gift/tok7', { owner: 'dave', at: at() });
  await check('an owner with no tombstone reads', 'ok',
    () => get(r(null, 'gift/tok7')));
  /* AND NOTHING ELSE LEAKED WITH IT. */
  await check('a stranger still cannot read a shelf', 'refused',
    () => get(r(null, 'alice')));
  await check('a stranger still cannot read the library', 'refused',
    () => get(r(null, 'shared/catalog/products')));

  return results;
}

/* RULES BROKEN ON PURPOSE, and the check that must catch each. */
function mutants() {
  const base = () => JSON.parse(RULES);
  const w = d => d.rules['bz-apps'].whisky;
  const out = [];
  let d = base();
  w(d).shared.catalog.products.$key['.write'] = 'auth != null';
  out.push(['anybody may create a library entry', d, 'a signed-in person cannot create a library entry']);
  d = base();
  w(d).popular.in.$uid['.read'] = "auth != null && ($uid === auth.uid || root.child('bz-apps/whisky/admins').child(auth.uid).exists())";
  out.push(['an admin may read a popular list', d, 'an admin cannot read your list either']);
  d = base();
  delete w(d).stats.$uid.suspended;
  out.push(['a person may lift their own suspension', d, 'you cannot lift your own suspension']);
  d = base();
  delete w(d).contrib.$uid.$slug.vetted;
  out.push(['an offer may carry its own verdict', d, 'an offer cannot carry its own verdict']);
  /* THE CORRECTION FIELD LIST, UNBOUNDED. contrib/$uid/$slug has no
     $other:false, so deleting this rule does not refuse the field - it
     accepts anything in it, which is what an unvalidated field on a node
     everybody writes to actually means. */
  d = base();
  delete w(d).contrib.$uid.$slug.fix;
  out.push(['a correction may say anything in its field list', d,
    'a correction that is not a field list is refused']);

  /* A LINEUP WITH NO FIELD LIST, which is how a guest key comes to sit in
     a record every buddy reads. */
  d = base();
  delete w(d).lineups.$hostUid.$stamp.$other;
  out.push(['a lineup may carry a guest list', d,
    'a guest list cannot ride along']);

  /* AND ONE THAT LETS THE QUESTION LIST CARRY ANYTHING. Unbounded, a
     published record could hand every buddy's app a field of any size -
     the same risk `view/$uid` carries and the reason every other field
     here is capped. */
  d = base();
  w(d).lineups.$hostUid.$stamp.ask = { '$i': { '.validate': 'true' } };
  out.push(['a lineup question may be any size', d,
    'but a question nobody could ask is refused']);

  /* AND ONE THAT LETS A RECORD NAME ANY HOST, so the reader could not trust
     the path - the same shape the nudge's `from` field has.

     IT REPLACES THE RULE RATHER THAN DELETING IT, and the first version
     deleted it and was reported as an undetected break: with $other:false
     on this node a field whose own rule is gone is simply a field nobody
     named, so it is refused anyway and the hole never opens. DELETING A
     NAMED FIELD'S RULE IS NOT A VALID MUTANT ON A BOUNDED NODE - the
     mutant has to make the rule WRONG, not absent. */
  d = base();
  w(d).lineups.$hostUid.$stamp.host = { '.validate': 'newData.isString()' };
  out.push(['a lineup may claim any host', d,
    'the host field must match the path']);

  /* THE CAP THAT SHIPPED, kept as a mutant so the check above is proven
     able to fail. */
  d = base();
  w(d).contrib.$uid.$slug['.validate'] =
    w(d).contrib.$uid.$slug['.validate'].replace('{1,120}', '{1,60}');
  out.push(['an offer slug is capped at 60', d,
    'a slug as long as the app builds is taken']);
  /* AN INVITE ID WITH NO CAP, so the length check above is proven able to
     fail. A request is written by the ASKER, so an uncapped field is a
     stranger writing as much as they like into the host's own node. */
  d = base();
  delete w(d).requests.$toUid.$fromUid.inv['.validate'];
  out.push(['an invite id has no cap', d,
    'an id longer than the app mints is refused']);
  /* AND ONE THAT MAKES IT REQUIRED. Every installed copy of the app sends
     no id until it updates, so a required field refuses all of them - the
     exact shape of the slug cap that refused 45 writes in a day. */
  d = base();
  w(d).requests.$toUid.$fromUid['.validate'] =
    "newData.hasChildren(['from','name','at','inv'])";
  out.push(['an invite id is required on every ask', d,
    'you can ask somebody']);

  /* A NOTE WITH NO CAP, so the length check above is proven able to fail. A
     nudge is written by the SENDER into somebody else's node, so an uncapped
     field is a buddy writing as much as they like onto your account. */
  d = base();
  delete w(d).nudges.$toUid.$fromUid.$slug.note['.validate'];
  out.push(['a buddy\u2019s note has no cap', d,
    'a note longer than the app sends is refused']);
  /* AND ONE WHERE THE FIELD NEED NOT AGREE WITH THE PATH. The reader takes
     the sender off the path, so a record free to name anybody would let one
     buddy's suggestion read as another's. */
  d = base();
  delete w(d).nudges.$toUid.$fromUid.$slug.from['.validate'];
  out.push(['a nudge may name any sender', d,
    'the from field must match the path it sits at']);
  /* AND ONE ANYBODY MAY READ. What a buddy suggested to you is yours. */
  d = base();
  w(d).nudges.$toUid['.read'] = 'auth != null';
  out.push(['anybody signed in may read your suggestions', d,
    'nobody else can read what you were told']);

  /* A GIFT LINK THAT IGNORES ITS KILL SWITCH. */
  d = base();
  w(d).gift.$token['.read'] = 'true';
  out.push(['a killed gift link still reads', d,
    'a killed gift link refuses everyone']);
  /* AND ONE THAT LETS ANYBODY WRITE ONE. */
  d = base();
  w(d).gift.$token['.write'] = 'true';
  out.push(['anybody may write a gift link', d,
    'a stranger cannot write a gift link']);
  /* THE PUBLISHED POUR ROW AS IT SHIPPED, unbounded, kept as a mutant so
     the field-by-field bound is proven able to fail. `hasChildren()` and
     nothing else is what let a row of any shape ride onto a node every
     buddy of the host reads. Each of these replaces the WHOLE $i node
     rather than deleting one field, because a bounded node refuses an
     unnamed field through $other and deleting a field's rule therefore
     makes the row stricter, not looser - a mutant has to make the rule
     wrong, not absent. */
  d = base();
  w(d).lineups.$hostUid.$stamp.pours = { '.validate': 'newData.hasChildren()' };
  out.push(['a published pour row may be any shape at all', d,
    'a published pour row refuses a field nobody named']);
  /* AND THE SHELF VIEW AS IT STOOD FOR TWO YEARS: a read rule, a write rule
     and nothing to say what may be written. A guest must never travel, and
     an unbounded node is where one would ride. */
  d = base();
  const vw = w(d).view.$uid;
  w(d).view.$uid = { '.read': vw['.read'], '.write': vw['.write'] };
  out.push(['the published shelf may be any shape at all', d,
    'the published shelf refuses a field nobody named']);
  /* AND A PUBLISHED NAME OF ANY LENGTH, against an app that caps it at
     L.NAME_MAX - the asymmetry every one of these caps exists to close. */
  d = base();
  w(d).view.$uid.name = { '.validate': 'newData.isString()' };
  out.push(['a published name may be as long as it likes', d,
    'a published name longer than the cap is refused']);
  /* AND THE CAP A TYPED NAME USED TO BE WRITTEN WITH, against a photograph
     reader that had none: 120 in the app and nothing in the rules is the
     half that let a bad read publish whatever it liked. */
  d = base();
  w(d).lineups.$hostUid.$stamp.pours.$i.name = {
    '.validate': 'newData.isString()' };
  out.push(['a card name may be as long as it likes', d,
    'a name longer than the cap is refused']);
  /* AND A PRICE OF ANY SHAPE, which is what the reader published before it
     coerced one. */
  d = base();
  w(d).lineups.$hostUid.$stamp.pours.$i.msrp = { '.validate': 'true' };
  out.push(['a published price may be a string', d,
    'a price that is not a number is refused']);
  /* AND A ROOM OF ANYTHING, which `hasChildren()` allowed: `who` is a list
     of uids and the fixture itself had been proving the rules against a map
     of booleans the app has never sent. */
  d = base();
  w(d).lineups.$hostUid.$stamp.who = { '.validate': 'newData.hasChildren()' };
  out.push(['a room may hold anything at all', d,
    'a room of anything else is refused']);
  /* AND THE RULE THAT MADE DELETING IMPOSSIBLE, kept as a mutant so the
     check above is proven able to fail. This is the rule that shipped. */
  d = base();
  w(d).gift.$token['.write'] = "auth != null"
    + " && newData.child('owner').val() === auth.uid"
    + " && (!data.exists() || data.child('owner').val() === auth.uid)";
  out.push(['a delete is judged by the data it is removing', d,
    'you can delete your own gift link']);
  /* AND THE RULE THAT OUTLIVED ITS OWNER. This is the read rule exactly as
     it stood before 2026-11-02: it asks the kill switch and not the
     tombstone, so a deleted account's public page went on answering with
     the person's name, wishlist and taste profile, and nothing was left
     that could name the token. */
  d = base();
  w(d).gift.$token['.read'] = "data.child('off').val() != true";
  out.push(['a deleted account\u2019s gift link still reads', d,
    'a wiped owner\u2019s gift link refuses a stranger']);
  /* AND THE OTHER HALF OF THAT RULE: asking only whether the tombstone
     EXISTS. It is never cleared, so this reads as "once wiped, no link of
     yours ever works again" - which is the version that was written first
     and would have shipped silently, because nothing an existing check
     does publishes a link after a wipe. */
  d = base();
  w(d).gift.$token['.read'] = "data.child('off').val() != true"
    + " && !root.child('bz-apps/whisky/wiped')"
    + ".child(data.child('owner').val()).exists()";
  out.push(['a tombstone kills every later link too', d,
    'a link carol published after coming back reads']);
  /* AND THE ASK RULE WITHOUT THE TOMBSTONE, which is how it stood until
     2026-12-06: anybody could go on asking an account that was gone, and
     nothing anywhere said so. */
  d = base();
  w(d).requests.$toUid.$fromUid['.validate'] =
    "newData.hasChildren(['from','name','at'])";
  out.push(['an ask to a deleted account is accepted', d,
    'an ask to a deleted account is refused']);
  /* AND THE OTHER WAY ROUND: asking the tombstone in .write rather than in
     .validate. .write runs on a delete too, so the two rows already sitting
     on the live account could never be cleared by anybody - and nothing an
     existing check does deletes an ask addressed to a wiped account. */
  d = base();
  w(d).requests.$toUid.$fromUid['.write'] =
    "auth != null && (($fromUid === auth.uid || $toUid === auth.uid)"
    + " || (!newData.exists() && root.child('bz-apps/whisky/admins')"
    + ".child(auth.uid).exists()))"
    + " && !root.child('bz-apps/whisky/wiped').child($toUid).exists()";
  out.push(['the tombstone also refuses a delete', d,
    'an admin can still clear one']);
  /* AND THE PUBLISHED DIAGNOSTIC, UNBOUNDED BOTH WAYS. Deleting $other
     accepts a field nobody named; deleting the report's own rule accepts
     one of any size - which is what an unvalidated field on a node every
     account writes and an admin fetches actually means. */
  d = base();
  delete w(d).diagnostics.$uid.$other;
  out.push(['a diagnostic may carry a field nobody named', d,
    'a diagnostic refuses a field nobody named']);
  /* REPLACED, NOT DELETED. Deleting a field's rule on a node that refuses
     an unnamed field makes it STRICTER - $other then refuses the field
     outright - which this paper already records and this build repeated:
     the deleting version made the emulator refuse every report and the
     over-cap case passed for the wrong reason. The loose rule is the one
     that shipped before the cap. */
  d = base();
  w(d).diagnostics.$uid.text['.validate'] = 'newData.isString()';
  out.push(['a report may be any size at all', d,
    'a report longer than the cap is refused']);

  return out;
}

(async () => {
  let failed = 0;
  const env = await initializeTestEnvironment({
    projectId: PROJECT, database: { rules: RULES, host: '127.0.0.1', port: 9000 } });
  const res = await suite(env);
  await env.cleanup();
  res.forEach(x => {
    if (x.ok) return;
    failed++;
    console.log('  ✖ ' + x.name + '\n      ' + x.why);
  });
  if (!failed) console.log('  ✓ the rules do what they say: ' + res.length + ' checks as a stranger, a person, somebody else and an admin');

  /* PROVEN ABLE TO FAIL. */
  const ms = mutants();
  for (let i = 0; i < ms.length; i++) {
    const [what, rules, mustFail] = ms[i];
    const menv = await initializeTestEnvironment({
      projectId: PROJECT + '-mutant' + i,
      database: { rules: JSON.stringify(rules), host: '127.0.0.1', port: 9000 } });
    const mres = await suite(menv);
    await menv.cleanup();
    const hit = mres.filter(x => x.name === mustFail)[0];
    if (!hit) { failed++; console.log('  ✖ self-test: no check named "' + mustFail + '"'); }
    else if (hit.ok) { failed++; console.log('  ✖ self-test: rules where ' + what + ' passed "' + mustFail + '"'); }
  }
  if (!failed) console.log('  ✓ and it catches rules broken on purpose (' + ms.length + ' of ' + ms.length + ')');

  /* AND SYNC, against the same emulator with the real SDK (syncemu.js). */
  failed += await require('./syncemu.js')();
  console.log(failed ? '✖ ' + failed + ' rules check(s) failed' : '✓ all rules checks pass');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.log('  ✖ rules: ' + ((e && e.stack) || e)); process.exit(1); });
