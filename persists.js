/* A CONTROL THAT CHANGES SOMETHING MUST WRITE IT DOWN.
 *
 *   node persists.js [index.html]
 *   node persists.js --selftest
 *
 * Every other check in this project grades the CODE, the ENGINE, or what a
 * screen SAYS. Not one of them presses a control and then asks whether the
 * change reached the disk - which is how Open it came to set b.status and
 * never call save_. Fourteen of fifteen sealed bottles lost the opening on
 * reload; the one that kept it did so only because showBottle had queued a
 * lookup and spendLookups happened to flush the shelf a moment later. So it
 * worked for a bottle whose facts were incomplete and failed silently for one
 * already filled in, and neither a green suite nor opening the app would
 * reliably show it. v2.9.81 fixed that one. This is the check that would have
 * caught it.
 *
 * THREE OUTCOMES, NOT TWO, and that is the whole design:
 *   - memory moved AND disk moved          -> pass
 *   - memory moved and disk did NOT        -> the fault this file exists for
 *   - NEITHER moved                        -> VACUOUS, reported as its own
 *     kind of failure. An action that silently did nothing must never read as
 *     a pass, and it must not read as a persistence fault either: a case whose
 *     fixture no longer finds a sealed bottle would otherwise go quietly green
 *     for ever. This is the shape that has gone wrong here before.
 *
 * EVERY CASE PUTS BACK WHAT IT CHANGED. A harness step that changes app state
 * cannot be trusted about what it measures, and neither can the steps after
 * it - which is how a retry loop seventy steps away came to be reported as a
 * fault in the tap-target scan.
 *
 * The actions are driven through the app's OWN functions, never by setting
 * state directly. Setting S.bottles here would prove this file can write to an
 * object, which is not in question.
 */
const path = require('path');
const fs = require('fs');

const SELFTEST = process.argv.indexOf('--selftest') >= 0;
const file = path.resolve(process.argv.filter(a => a.indexOf('--') !== 0)[2]
  || 'index.html');
const dir = path.dirname(file);

/* Each case names the control a person presses, the state keys that MUST move
   because of it, and the action - run through the app's own door. `setup` runs
   BEFORE the snapshot is taken, so a case that needs something on the shelf to
   act on does not measure its own preparation. */
const CASES = [
  /* ONE CASE WHERE THERE WERE TWO. Open it and Seal it were separate
     buttons - openBottle and stateChip, the same write with a different
     toast - and sealed, open and finished are one lifecycle slider now.
     It drives the REAL control out of the DOM rather than calling a
     function, because the fault this replaced was a picker that was never
     drawn at all: a call cannot tell you whether anybody can reach it.

     THE PAGE IS DRAWN IN setup, NOT IN act. showBottle queues a lookup and
     spendLookups flushes the shelf behind it - the very accident this
     harness exists to catch - so drawing the page inside the measured act
     would move the disk for a reason that is not the press. */
  {
    what: 'the stage slider, on the bottle page',
    keys: ['bottles'],
    by: 'the slider somebody drags',
    setup: "(function () {"
      + " var b = (S.bottles || []).filter(function (x) {"
      + "   return x.status === 'open' && !x.drained; })[0];"
      + " if (!b) return 'no open bottle on the shelf';"
      + " showBottle(b.k); return null; })()",
    act: "(function () {"
      + " var rails = document.querySelectorAll("
      + "   '#detailBody .instrow .stagerail');"
      + " if (!rails.length) return 'the stage slider is not drawn at all';"
      + " for (var i = 0; i < rails.length; i++) {"
      + "   if (rails[i].value !== '1') continue;"
      + "   rails[i].value = '0';"
      + "   rails[i].dispatchEvent(new Event('change', { bubbles: true }));"
      + "   return null;"
      + " }"
      + " return 'no bottle on this page is open'; })()"
  },
  {
    what: 'a score kept, on a bottle nobody has rated',
    keys: ['scores'],
    by: 'keepScore',
    act: "(function () {"
      + " var p = Object.values(S.catalog).filter(function (x) {"
      + "   return x.k && !L.scoreOf(x.k, S.scores); })[0];"
      + " if (!p) return 'every bottling is already scored';"
      + " keepScore(p.k, L.SCORE_MID); return null; })()"
  },
  {
    what: 'a score cleared',
    keys: ['scores'],
    by: 'the marked rung, pressed again',
    setup: "(function () {"
      + " var p = Object.values(S.catalog)[0];"
      + " keepScore(p.k, L.SCORE_MID); return null; })()",
    act: "(function () {"
      + " var k = Object.keys(S.scores || {})[0];"
      + " if (!k) return 'nothing is scored to clear';"
      + " var row = scoreRow(k, function () {});"
      + " var lit = [].filter.call(row.querySelectorAll('.chip'),"
      + "   function (c) { return c.dataset.on === 'true'; })[0];"
      + " if (!lit) return 'no rung is marked, so none can be pressed';"
      + " lit.click(); return null; })()"
  },
  {
    what: 'a pour logged',
    keys: ['history'],
    by: 'pourNow',
    act: "(function () {"
      + " var p = Object.values(S.catalog).filter(function (x) {"
      + "   return x.k && L.pourable(x.k, S.bottles); })[0];"
      + " if (!p) return 'nothing on the shelf is pourable';"
      + " pourNow(p.k); return null; })()"
  }
];

/* WHAT THE PAGE DOES PER CASE. Snapshot, act, measure, put it back - and the
   put-back is a restore of BOTH halves, because a case that moved memory and
   not disk has left the two disagreeing and the next case would measure the
   difference rather than its own action. */
const DRIVE = function (c) {
  var keys = c.keys;
  var disk = function () {
    return keys.map(function (k) { return localStorage.getItem('kb.' + k); });
  };
  var mem = function () {
    return keys.map(function (k) { return JSON.stringify(S[k]); });
  };
  var same = function (a, b) {
    return a.length === b.length && a.every(function (v, i) { return v === b[i]; });
  };

  var why = null;
  if (c.setup) {
    try { why = eval(c.setup); } catch (e) { why = 'setup threw: ' + e.message; }
    if (why) return { skipped: why };
  }

  var memWas = mem();
  var diskWas = disk();

  /* WHO SAVED, not whether anything did. The first draft of this file asked
     only whether the disk moved, and it passed on the mutant that put the
     real bug back: showBottle queues a lookup, spendLookups calls save_, and
     the shelf is flushed as a side effect of something else entirely. That is
     the very accident that hid the fault for as long as it existed, so a
     check that accepts it is the same blind spot wearing a tick. Each call is
     stamped with its stack and the case names the function that must appear
     in one of them. */
  var callers = [];
  var realSave = save_;
  eval('save_ = function () { callers.push(new Error().stack || "");'
    + ' return realSave.apply(this, arguments); }');
  try { why = eval(c.act); } catch (e) { why = 'threw: ' + e.message; }
  eval('save_ = realSave');

  var memNow = mem();
  var diskNow = disk();

  /* Put both halves back exactly as they were. */
  keys.forEach(function (k, i) {
    S[k] = JSON.parse(memWas[i]);
    if (diskWas[i] === null) localStorage.removeItem('kb.' + k);
    else localStorage.setItem('kb.' + k, diskWas[i]);
  });

  return {
    skipped: why || null,
    memMoved: !same(memWas, memNow),
    diskMoved: !same(diskWas, diskNow),
    saves: callers.length,
    /* NOT BY FRAME NAME. An arrow assigned to a property takes the
       PROPERTY's name, so stateChip's own save reads "c.onclick" and matching
       the control's name called a working control broken. The distinction
       that actually matters is the one that hid the bug: a save reached
       through spendLookups is the lookup budget flushing the shelf behind the
       control's back, and a control whose ONLY save arrives that way has not
       persisted anything - it got lucky with a bottle whose facts were
       incomplete, and would lose the change on one already filled in. */
    savedByControl: callers.some(function (st) {
      return st.indexOf('spendLookups') < 0;
    })
  };
};

/* THE JUDGING, out here where it can be tested without a browser. */
function verdict(c, r) {
  if (r.skipped) {
    return { ok: false, vacuous: true,
      say: c.what + ': the case could not run - ' + r.skipped };
  }
  if (!r.memMoved && !r.diskMoved) {
    return { ok: false, vacuous: true,
      say: c.what + ': changed NOTHING, in memory or on disk - this case '
        + 'proves nothing and must not read as a pass' };
  }
  if (r.memMoved && !r.diskMoved) {
    return { ok: false, vacuous: false,
      say: c.what + ': changed ' + c.keys.join(', ') + ' in memory and wrote '
        + 'NOTHING to disk - the change is lost on reload' };
  }
  if (!r.memMoved && r.diskMoved) {
    return { ok: false, vacuous: true,
      say: c.what + ': wrote to disk without changing memory, which means the '
        + 'case is measuring something other than its own action' };
  }
  if (!r.savedByControl) {
    return { ok: false, vacuous: false,
      say: c.what + ': ' + c.keys.join(', ') + ' reached disk, but ' + c.by
        + ' never saved it itself - ' + (r.saves
          ? 'something else flushed the shelf while it ran, which is luck and '
            + 'not persistence'
          : 'nothing saved at all') };
  }
  return { ok: true,
    say: c.what + ': ' + c.by + ' writes ' + c.keys.join(', ') + ' to disk' };
}

/* THE CASES A HEALTHY APP CANNOT PROVE. Every run against a working build
   returns memMoved and diskMoved together, so the failing verdicts are never
   exercised and would rot unnoticed.

   AND IT RUNS ON EVERY RUN, not only under --selftest. Nothing in
   checks.json or gate.py asks for --selftest, so the first of these cases
   sat RED through every build since savedByControl was added to the judge:
   a selftest nobody runs is a check nobody asks, which is the fault the
   checks.json guard exists to catch one floor up. The judge is proved
   before the app is driven, because a broken judge makes everything below
   it meaningless - the order logwatch's nightly job uses for the same
   reason. `loud` is the difference: under --selftest it reports every case,
   and on an ordinary run it says nothing unless something is wrong. */
function selftest(loud) {
  const c = { what: 'a control', keys: ['bottles'] };
  const want = [
    /* BOTH MOVED **AND THE CONTROL ITSELF SAVED**. This fixture said only
       `{memMoved, diskMoved}` and so fell into the savedByControl branch
       below it: the selftest's own first case has been RED, and nothing in
       checks.json or gate.py runs --selftest, so no build ever asked. The
       field was added to the judge after the fixture was written. */
    ['both moved and the control saved is a pass',
      { memMoved: true, diskMoved: true, savedByControl: true }, true, false],
    /* AND THE BRANCH THAT FIXTURE WAS ACCIDENTALLY EXERCISING, on purpose:
       the shelf reached disk because something else flushed it while the
       control ran, which is luck and not persistence. */
    ['both moved but something else saved is the fault',
      { memMoved: true, diskMoved: true, savedByControl: false, saves: 1 },
      false, false],
    ['memory only is the fault', { memMoved: true, diskMoved: false }, false, false],
    ['neither is vacuous', { memMoved: false, diskMoved: false }, false, true],
    ['disk only is vacuous', { memMoved: false, diskMoved: true }, false, true],
    ['a skipped case is vacuous', { skipped: 'no sealed bottle' }, false, true]
  ];
  let bad = 0;
  want.forEach(([name, r, ok, vac]) => {
    const v = verdict(c, r);
    const got = v.ok === ok && !!v.vacuous === vac;
    if (!got) bad++;
    if (loud || !got) {
      console.log('  ' + (got ? '\u2713' : '\u2716') + ' ' + name);
    }
  });
  /* A failing verdict must SAY which control, or a red line names nothing. */
  const names = want.filter(([, , ok]) => !ok)
    .every(([, r]) => verdict(c, r).say.indexOf(c.what) === 0);
  if (!names) { bad++; console.log('  \u2716 a failure names the control it is about'); }
  else if (loud) { console.log('  \u2713 a failure names the control it is about'); }
  if (loud) {
    console.log(bad ? '\u2716 ' + bad + ' selftest case(s) failed'
      : '\u2713 all ' + (want.length + 1) + ' selftest cases pass');
  }
  return bad;
}

if (SELFTEST) process.exit(selftest(true) ? 1 : 0);

(async () => {
  /* THE JUDGE FIRST. A broken verdict makes every line below it worthless,
     and this costs nothing: no browser, no app, no shelf. */
  if (selftest(false)) {
    console.log('\u2716 the judging is broken, so nothing below can be '
      + 'trusted - run node persists.js --selftest');
    process.exit(1);
  }
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const threw = [];
  p.on('pageerror', e => threw.push(e.message));
  await require('./fake-sdk.js').offline(p);
  await p.route('http://app.local/**', r => {
    const n = r.request().url().split('app.local/')[1].split('?')[0]
      || 'index.html';
    const f = path.join(dir, n);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const t = n.endsWith('.json') ? 'application/json'
      : n.endsWith('.js') ? 'text/javascript'
      : n.endsWith('.png') ? 'image/png' : 'text/html';
    r.fulfill({ status: 200, contentType: t, body: fs.readFileSync(f) });
  });
  await p.goto('http://app.local/index.html');
  await p.waitForTimeout(1200);
  /* THE ONE SHELF LOADER, the same door every harness uses - it refuses a page
     holding fewer entries than the catalogue his app actually runs. */
  const eng = require('./engine.js');
  await eng.loadShelf(p, eng.shelf(dir));

  const bad = [];
  for (const c of CASES) {
    const r = await p.evaluate(DRIVE, c);
    const v = verdict(c, r);
    console.log('  ' + (v.ok ? '✓' : '✖') + ' ' + v.say);
    if (!v.ok) bad.push(v.say);
  }

  if (threw.length) {
    console.log('  ✖ the page threw: ' + threw.slice(0, 3).join(' | '));
    bad.push('page errors');
  }
  console.log(bad.length
    ? '✖ ' + bad.length + ' of ' + CASES.length
      + ' controls do not write what they change'
    : '✓ all ' + CASES.length + ' controls write what they change');
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
