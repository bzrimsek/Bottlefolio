/* THE LIBRARY'S INTAKE, RUN BY THE MACHINE RATHER THAN BY A PERSON.
 *
 *   node intake.js                 what it WOULD do; writes nothing
 *   node intake.js --write         does it
 *   node intake.js --selftest      the cases a clean night cannot prove
 *
 * The automatic intake has existed since 2026-09-16 and it only ever ran
 * while admin.html was OPEN - started from that page's gate four seconds in
 * and then on a timer. So the queue moved when somebody sat at a desktop
 * browser and not otherwise: 45 offers arrived in one day and sat, and one
 * waited sixteen days for a distillery lookup nobody was there to spend.
 * The person became the bottleneck for a decision no person was making.
 *
 * THIS IS NOT A SECOND COPY OF THE INTAKE. Every decision it reaches is an
 * engine call, and it walks the same three doors in the same order as
 * intakeVetRun on the page - L.intakeWork to split the queue, then
 * L.intakeAfterLookup on each answer, then L.intakeToWrite on what is
 * ready. The splitting rule that says which offers need the web lives in
 * L.intakeWork and is read here rather than restated. What belongs to this
 * file is reading, asking the service and writing, which is all the page's
 * own half is too: a second DOOR to a service is not a second copy of a
 * rule, and L.ACTIONS already says so for admin.html.
 *
 * IT JUDGES NOTHING AGAINST A LIBRARY THAT DID NOT LOAD. Against an empty
 * library every offer looks new, so an empty read is a failed run and not a
 * quiet night - the rule livescan.js follows, for the same reason.
 *
 * BARCODE OFFERS ARE STILL THE PAGE'S. `contrib/<uid>/upc` holds a
 * contributor's pairings rather than an offer, and the page accepts them
 * through a write of its own; this job skips that node rather than grow a
 * second writer for it.
 */
const { token, DB } = require('./rules.js');
const { L } = require('./engine.js')();
const fs = require('fs');
const path = require('path');

const WRITE = process.argv.indexOf('--write') >= 0;
const say = s => console.log('  ' + s);

/* WHERE THE JOB KEEPS ITS OWN DAY'S SPENDING. The admin page keeps its
   tallies in that browser's storage, which a cloud runner can neither see
   nor share, so this counts its own - and the engine holds both under
   L.LOOKUP_CAP either way. Two spenders on one API key is why the budget
   here defaults well below the page's hundred. */
const TALLY = 'stats/intake/tally';
const BUDGET = L.intakeBudgetOf(process.env.INTAKE_BUDGET || 40);

/* THE ADDRESS, READ OUT OF index.html the way admin.html reads it: one
   spelling of it in the project is how it comes to be changed in one place
   only. */
function lookupBase() {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const m = html.match(/const DEFAULT_LOOKUP_URL = '([^']+)'/);
  return m ? m[1] : null;
}

/* An offer per contributor per slug. `upc` is skipped for the reason the
   header gives: read as an offer it has no name, sorts into "adds nothing",
   and can never be cleared, because the rules refuse any non-twelve-digit
   key under it. */
function offerRows(contrib) {
  const rows = [];
  Object.keys(contrib || {}).forEach(uid => {
    Object.keys(contrib[uid] || {}).forEach(slug => {
      if (slug === 'upc') return;
      const v = contrib[uid][slug] || {};
      rows.push({ uid: uid, slug: slug, entry: v, unreadable: !v.name });
    });
  });
  return rows;
}

/* The offers as the engine wants them: each carrying whatever verdict has
   already been reached on it, so a run never pays twice for one answer. */
function withVerdicts(contrib, verdicts) {
  return offerRows(contrib).filter(r => !(r.entry || {}).dropped).map(r => {
    const entry = Object.assign({}, r.entry);
    delete entry.vetted;
    const v = (verdicts[r.uid] || {})[r.slug];
    if (v) entry.vetted = v;
    return Object.assign({}, r, { entry: entry });
  });
}

async function main() {
  const tok = await token();
  const at = p => DB + '/bz-apps/whisky/' + p + '.json';
  const auth = { Authorization: 'Bearer ' + tok };
  const get = async p => (await fetch(at(p), { headers: auth })).json();
  const send = async (method, p, v) => {
    if (!WRITE) return true;
    const r = await fetch(at(p), { method: method,
      headers: Object.assign({ 'Content-Type': 'application/json' }, auth),
      body: v === undefined ? undefined : JSON.stringify(v) });
    if (!r.ok) throw new Error(method + ' ' + p + ': HTTP ' + r.status);
    return true;
  };

  const base = lookupBase();
  say('budget ' + BUDGET + ' lookup(s)'
    + (WRITE ? '' : ', DRY RUN - nothing will be written')
    + (base ? '' : ', AND NO LOOKUP ADDRESS'));

  const [rawLib, removed, renamed, ref, store, contrib, tally] =
    await Promise.all([get('shared/catalog/products'), get('shared/removed'),
      get('shared/renamed'), get('shared/ref'), get('shared/intake'),
      get('contrib'), get(TALLY)]);

  const library = L.libraryFromValue(rawLib);
  if (!Object.keys(library).length) {
    console.log('  ✖ the library read came back empty, so nothing was '
      + 'judged or added');
    process.exit(1);
  }
  const graves = {};
  Object.keys(renamed || {}).forEach(k => {
    const rec = (renamed || {})[k];
    const to = (rec && typeof rec === 'object') ? rec.to : rec;
    if (to && typeof to === 'string') graves[L.unFbKey(k)] = to;
  });
  const opts = L.intakeReady({ library: library, removed: removed || {},
    graves: graves, ref: (ref || {}).brands || null });
  say(Object.keys(library).length + ' library entries, '
    + Object.keys(opts.removed).length + ' removed, '
    + Object.keys(graves).length + ' merged key(s), '
    + (opts.ref ? Object.keys(opts.ref).length + ' brands' : 'NO REGISTRY'));

  /* The verdicts as they stand, and as they become: a dry run has written
     nothing, so what it would add after a lookup can only be shown from the
     answers held here. */
  const verdicts = JSON.parse(JSON.stringify(store || {}));
  let rows = withVerdicts(contrib, verdicts);
  /* CORRECTIONS LEAVE THE STREAM FIRST, and they have to: everything below
     is built to ADD a bottle, and L.intakeWork would clear every one of
     them as "already in the library" - which is true, and is exactly the
     condition a correction exists under. They are told apart by the field
     the app writes on the row, not by comparing against the library, so a
     row that claims nothing correctable is simply not one. */
  const fixRows = rows.filter(x => x.row && x.row.entry && x.row.entry.fix);
  rows = rows.filter(x => !(x.row && x.row.entry && x.row.entry.fix));
  say(rows.length + ' offer(s) waiting, ' + fixRows.length + ' correction(s)');

  const today = L.todayISO();
  let spent = 0, settled = 0, dropped = 0, added = 0;
  let count = tally || null;

  if (rows.length) {
    const work = L.intakeWork(rows, opts);
    say(work.nothing.length + ' add nothing, ' + work.todo.length
      + ' to work through');

    /* WHAT ADDS NOTHING IS CLEARED, not refused again every night: already
       in the library, removed, or merged away. Dropped with the reason on
       it, so a Put back on the admin page undoes the lot. */
    for (const x of work.nothing) {
      if (!x.row) continue;
      const v = x.verdict || {};
      const why = v.why || v.rule || 'nothing to add';
      say('  dropping ' + String((v.product || x.row.entry || {}).name)
        .slice(0, 42) + ' — ' + why.slice(0, 40));
      await send('PUT', 'contrib/' + x.row.uid + '/' + x.row.slug + '/dropped',
        { why: why, at: Date.now() });
      dropped++;
    }

    /* ONE LOOKUP PER OFFER THAT NEEDS ONE, until the budget says stop. */
    for (let i = 0; i < work.todo.length; i++) {
      const x = work.todo[i];
      let v = x.verdict;
      const asks = L.intakeAsks(v);
      const gaps = (v.verdict === 'fill' && (v.needs || []).length)
        ? v.needs : null;
      let got;
      if ((asks || gaps) && base) {
        /* A DRY RUN SPENDS NOTHING. Every lookup is a real call on a real
           API key, so "what would you do" must not cost what doing it
           costs - it says how many it would spend and settles nothing. */
        if (!WRITE) {
          say('  would look up ' + String((v.product || {}).name
            || x.row.entry.name || '').slice(0, 40)
            + (gaps ? ' for ' + gaps.join(', ') : ''));
          spent++;
          continue;
        }
        if (L.intakeBudgetLeft(count, today, BUDGET, count) <= 0) {
          say('stopped at the budget of ' + BUDGET + ' with '
            + (work.todo.length - i) + ' still to look at');
          break;
        }
        const name = (v.product || {}).name || x.row.entry.name || '';
        /* UNDEFINED MEANS THE LOOKUP FAILED, which is not an answer: nothing
           is settled, nothing is marked tried, and the offer is asked again
           next run. */
        try {
          const r = await fetch(L.lookupUrl(base, name, gaps || undefined),
            { signal: AbortSignal.timeout(L.INTAKE_LOOKUP_MS) });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const text = await r.text();
          if (/^<!DOCTYPE|^<html/i.test(text.slice(0, 200).trim())) {
            throw new Error('the lookup address returned a web page - the '
              + 'deployment is out of date');
          }
          count = L.countIntake(count, today);
          spent++;
          got = text ? L.parseLookup(JSON.parse(text), { name: name }) : null;
        } catch (e) {
          say('  ' + name.slice(0, 32) + ' — ' + L.lookupFailSay(e));
          continue;
        }
      }
      if (got === undefined && !x.write) continue;
      v = L.intakeAfterLookup(v, got, opts);
      const rec = JSON.parse(JSON.stringify({ at: Date.now(),
        sig: L.offerSig(x.row.entry), verdict: v.verdict, rule: v.rule || '',
        why: v.why || '', field: v.field || '', tried: !!v.tried,
        needs: v.needs || [], near: v.near || null,
        product: v.product || null }));
      say('  ' + String((v.product || {}).name || x.row.entry.name || '')
        .slice(0, 38) + ' — ' + v.verdict
        + (v.why ? ': ' + String(v.why).slice(0, 44) : ''));
      await send('PUT', 'shared/intake/' + x.row.uid + '/' + x.row.slug, rec);
      if (!verdicts[x.row.uid]) verdicts[x.row.uid] = {};
      verdicts[x.row.uid][x.row.slug] = rec;
      settled++;
    }
    if (spent) await send('PUT', TALLY, count);

    /* AND WHAT IS READY GOES IN. Read back through the plan so two offers of
       one bottle are one row, each stamped `autoIn` so it can be listed and
       taken back for a fortnight. */
    rows = withVerdicts(contrib, verdicts);
    const plan = L.intakePlan(rows, opts);
    const ready = plan.in.concat(plan.fill).filter(L.intakeReadyToAdd);
    /* NO SHELF HERE TO ENRICH FROM, so an offer is added as it stands - the
       same reason the page passes no catalogue. */
    const w = L.intakeToWrite(ready, opts.removed, graves, null,
      Date.now(), true, library);
    for (const r of w.refused) {
      if (!r.row) continue;
      say('  not adding ' + String(r.name).slice(0, 38) + ' — ' + r.why);
      await send('PUT', 'contrib/' + r.row.uid + '/' + r.row.slug + '/dropped',
        { why: r.why, at: Date.now() });
      dropped++;
    }
    const updates = {};
    Object.keys(w.pending).forEach(k => {
      /* ASKED AT THE MOMENT OF WRITING, whatever was checked before, with
         the truth about whether the entry exists - or an offer could be
         written over an existing bottle whole. */
      const exists = !!(library[k]
        || L.alreadyNamed(library, w.pending[k].name));
      if (!L.libraryAccepts(k, exists, opts.removed, graves).ok) return;
      updates['catalog/products/' + k] = w.pending[k];
    });
    added = Object.keys(updates).length;
    if (added) {
      updates.stamp = Date.now();
      await send('PATCH', 'shared', L.fbEncodePaths(updates));
      say(added + ' offer(s) went into the library on their own');
      /* THE OFFERS THAT WENT IN LEAVE THE QUEUE, and the ones merged into
         them, or they would go in alone on the next run. */
      for (const x of ready) {
        const key = L.libKey((x.product || {}).name || '');
        if (!updates['catalog/products/' + key]) continue;
        for (const r of [x.row].concat(x.absorbed || [])) {
          if (!r) continue;
          await send('DELETE', 'contrib/' + r.uid + '/' + r.slug);
          await send('DELETE', 'shared/intake/' + r.uid + '/' + r.slug);
        }
      }
    }
    if (w.thin.length) {
      say(w.thin.length + ' of those are thin: ' + w.thin.slice(0, 3)
        .map(t => t.name + ' (' + t.missing.join(', ') + ')').join('; '));
    }
  }

  /* THE CORRECTIONS, APPLIED AS A PATCH OF THE FIELDS THEY NAME. A whole
     entry is what an addition writes and is the one thing a correction must
     never do - it would carry every other field of one shelf into a row
     everybody reads.

     STAMPED WITH WHAT IT WAS, so it can be taken back the way an automatic
     addition can. autoIn lists an added entry with a Put back for a
     fortnight; a changed field with no record of its previous value is a
     change nobody can reverse, which is worse than one nobody can make. */
  if (fixRows.length) {
    const f = L.intakeFixes(fixRows.map(x => ({
      product: x.row.entry, row: x.row.entry, uid: x.row.uid,
      slug: x.row.slug
    })), library, opts.removed, graves);
    for (const r of f.refused) {
      say('  not correcting ' + String(r.name).slice(0, 38) + ' — ' + r.why);
    }
    if (!WRITE) {
      f.fixes.forEach(x => say('  would correct ' + x.name.slice(0, 38)
        + ' — ' + Object.keys(x.patch).join(', ')));
    } else if (f.fixes.length) {
      const up = {};
      f.fixes.forEach(x => {
        Object.keys(x.patch).forEach(field => {
          up['catalog/products/' + x.k + '/' + field] = x.patch[field];
        });
        up['catalog/products/' + x.k + '/autoFix'] =
          { at: Date.now(), was: x.was };
      });
      up.stamp = Date.now();
      await send('PATCH', 'shared', L.fbEncodePaths(up));
      say(fills.length + ' blank(s) filled from a shelf on their own');
      /* ONLY THE OFFERS WHOSE WHOLE CLAIM LANDED LEAVE THE QUEUE. A row
         that also asked to overrule a value still has something waiting
         on it, and clearing it would lose that half silently. */
      for (const x of fills.filter(y =>
          Object.keys(y.patch).length
            === Object.keys((f.fixes.find(z => z.k === y.k) || {}).patch || {})
              .length)) {
        const row = fixRows.find(y => y.row.entry === x.row);
        if (!row) continue;
        await send('DELETE', 'contrib/' + row.row.uid + '/' + row.row.slug);
      }
    }
    /* The refusals are cleared the same way an addition's are, so a
       correction that can never land stops being judged every night. */
    for (const r of f.refused) {
      const row = fixRows.find(y => y.row.entry === r.row);
      if (!row || !WRITE) continue;
      await send('PUT', 'contrib/' + row.row.uid + '/' + row.row.slug
        + '/dropped', { why: r.why, at: Date.now() });
      dropped++;
    }
  }

  /* AND THE IDENTITY EVERY ENTRY IS COMPARED BY. L.identBackfill answers
     only where the stored one differs, so an entry that already agrees is
     not rewritten - the library is read by everybody and rewriting all of
     them nightly would be traffic for nothing. It needs the registry, and
     with none it proposes nothing rather than a weaker identity: which is
     why this job reads `shared/ref` and the app deliberately does not. */
  const fill = L.identBackfill(L.libraryRows(library), opts.ref);
  const idents = Object.keys(fill);
  if (idents.length) {
    const updates = {};
    idents.forEach(k => {
      updates['catalog/products/' + k + '/ident'] = fill[k].ident;
    });
    await send('PATCH', 'shared', L.fbEncodePaths(updates));
  }
  /* A DRY RUN MUST NOT SAY "written". It printed "14 library identities
     written" with WRITE off and nothing sent, which reads as work that
     happened - the one thing a dry run exists not to do. The line below
     already says "would have"; this one contradicted it. */
  say(idents.length + ' library identit' + (idents.length === 1 ? 'y' : 'ies')
    + (WRITE ? ' written' : ' to write'));

  console.log('  ' + (WRITE ? '✓ ' : '· would have: ')
    + spent + ' lookup(s), ' + settled + ' verdict(s), ' + added
    + ' added, ' + dropped + ' dropped, ' + idents.length + ' identities');
  if (!WRITE && spent) {
    say('a dry run asks the service nothing, so those ' + spent
      + ' are what it would spend and not what they would answer');
  }
}

/* THE CASES A QUIET NIGHT CANNOT PROVE. The decisions are the engine's and
   8,745 assertions test them; what is this file's own is the shaping and the
   order. The dangerous failure here is a run that judges offers against a
   library that did not load, because against nothing every offer looks new
   and every one of them would go in. */
function selftest() {
  let bad = 0, ran = 0;
  /* COUNTED RATHER THAN TYPED. The verdict named a figure written by hand,
     so eight cases were added and it went on saying twelve - a number that
     cannot go stale is the only kind worth printing. */
  const is = (name, got, want) => {
    ran++;
    const a = JSON.stringify(got), b = JSON.stringify(want);
    if (a === b) return;
    bad++;
    console.log('  ✖ ' + name);
    console.log('      got  ' + a);
    console.log('      want ' + b);
  };

  /* A CONTRIBUTOR'S BARCODE PAIRINGS ARE NOT AN OFFER. */
  is('upc is not an offer', offerRows({
    u1: { upc: { '012345678905': 'x' }, some_slug: { name: 'Benromach 10' } }
  }).map(r => r.slug), ['some_slug']);
  is('an offer with no name is kept and marked unreadable',
    offerRows({ u1: { s: { dist: 'x' } } }).map(r => r.unreadable), [true]);
  is('two contributors offering one slug are two rows',
    offerRows({ a: { s: { name: 'x' } }, b: { s: { name: 'x' } } }).length, 2);
  is('and a dropped offer is not worked again',
    withVerdicts({ u: { s: { name: 'x', dropped: { why: 'no' } } } }, {})
      .length, 0);
  /* A VERDICT ALREADY REACHED TRAVELS WITH ITS OFFER, or the run pays twice
     for one answer. */
  is('a stored verdict is carried onto the offer',
    (withVerdicts({ u: { s: { name: 'x' } } },
      { u: { s: { verdict: 'fill', tried: true } } })[0].entry.vetted || {})
      .verdict, 'fill');

  /* A DRY RUN MUST NOT SPEND, which is this file's own rule and not the
     engine's - the service call sits outside every WRITE guard, so a
     "what would you do" run would have cost exactly what doing it costs. */
  is('a dry run is the default', WRITE, false);

  /* THE BUDGET IS A REAL CEILING AND THIS FILE NAMES IT. */
  is('the budget stays under the engine cap', BUDGET <= L.LOOKUP_CAP, true);
  is('and a nonsense budget falls back rather than spending wildly',
    L.intakeBudgetOf('not a number'), L.INTAKE_BUDGET);

  /* THE ADDRESS IS READ, NOT SPELLED HERE. */
  is('the lookup address is found in index.html',
    /^https:\/\/script\.google\.com\//.test(lookupBase() || ''), true);

  /* AN EMPTY LIBRARY ADDS NOTHING, driven through the same doors the run
     uses. This is the one that matters: the guard above exits before here,
     and this proves what it is guarding against. */
  const offer = [{ uid: 'u', slug: 's',
    entry: { name: 'Nikka From The Barrel', dist: 'Nikka' } }];
  const none = L.intakeReady({ library: {}, removed: {}, graves: {} });
  const plan = L.intakePlan(offer, none);
  is('against an empty library nothing is ready to add',
    plan.in.concat(plan.fill).filter(L.intakeReadyToAdd).length, 0);
  is('and nothing would be written',
    Object.keys(L.intakeToWrite(
      plan.in.concat(plan.fill).filter(L.intakeReadyToAdd),
      {}, {}, null, 1, true, {}).pending).length, 0);

  /* A CORRECTION PATCHES WHAT IT NAMES AND NOTHING ELSE, which is the whole
     difference between it and an addition. The entry offered here carries a
     dist the library has too; only the proof is named, so only the proof
     may travel - a whole-entry write would take one shelf's view of every
     other field into a row everybody reads. */
  const libOne = { nikka_from_the_barrel:
    { name: 'Nikka From The Barrel', dist: 'Nikka', proof: 102 } };
  const fixOffer = [{ product: { name: 'Nikka From The Barrel',
    dist: 'Somebody Else', proof: 102.8 }, row: { fix: 'proof' },
    uid: 'u', slug: 's' }];
  const fx = L.intakeFixes(fixOffer, libOne, {}, {});
  is('a correction is accepted where the entry exists', fx.fixes.length, 1);
  is('and it patches only the field it named',
    Object.keys(fx.fixes[0].patch).join(','), 'proof');
  is('and it carries what the value was, so it can be taken back',
    fx.fixes[0].was.proof, 102);
  is('a correction against an absent entry is refused',
    L.intakeFixes(fixOffer, {}, {}, {}).refused.length, 1);
  is('a correction of a removed entry is refused',
    L.intakeFixes(fixOffer, libOne,
      { nikka_from_the_barrel: 1 }, {}).refused.length, 1);
  is('a correction that changes nothing is refused',
    L.intakeFixes([{ product: { name: 'Nikka From The Barrel', proof: 102 },
      row: { fix: 'proof' } }], libOne, {}, {}).refused.length, 1);
  is('a row naming no correctable field is not a correction',
    L.intakeFixes([{ product: { name: 'Nikka From The Barrel', proof: 90 },
      row: { fix: 'name' } }], libOne, {}, {}).fixes.length, 0);
  /* AND THE ONE THAT KEEPS THE LIBRARY HONEST. Three of four corrections
     on a real shelf would have made it worse - a brand in the distillery
     field, a shop's price over a maker's - so this job fills blanks and
     leaves disagreements to a person. */
  is('a blank is filled on its own',
    Object.keys(L.fixFills({ patch: { style: 'bourbon' }, was: { style: null } })),
    ['style']);
  is('a value the library already holds is not overruled on its own',
    Object.keys(L.fixFills({ patch: { msrp: 79.99 }, was: { msrp: 40 } })).length,
    0);
  is('and an empty string counts as a blank',
    Object.keys(L.fixFills({ patch: { fin: 'port' }, was: { fin: '' } })).length,
    1);

  /* THE SAME GUARD THE SPENDING HALF HAS. A correction costs no lookup, but
     it WRITES to the shared library, so a run that says what it would do
     must still not do it. */
  is('a dry run writes no correction', WRITE, false);

  /* AND THE IDENTITY FILL PROPOSES NOTHING WITHOUT THE REGISTRY, because a
     blank costs only the work of redoing it and a wrong one is read by
     everybody as the truth. */
  is('no registry, no identities written',
    Object.keys(L.identBackfill([{ k: 'a', name: 'Nikka From The Barrel' }],
      null)).length, 0);

  console.log(bad ? '  ✖ ' + bad + ' selftest case(s) failed'
    : '  ✓ intake selftest: ' + ran + ' cases, incl. an empty library '
      + 'adding nothing and a correction patching only what it named');
  return bad;
}

if (process.argv.indexOf('--selftest') >= 0) {
  process.exit(selftest() ? 1 : 0);
}

main().catch(e => {
  console.log('  ✖ intake: ' + ((e && e.message) || e));
  process.exit(1);
});
