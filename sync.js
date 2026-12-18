/* The sync CYCLE, driven end to end in a real browser.
 *
 *   node sync.js [index.html]
 *
 * killer-bs-test.js proves each sync function alone; this proves the
 * SEQUENCE, which is where every fault of 2026-09-03 actually lived. The
 * app is loaded unmodified and the Firebase SDK is swapped for an in-memory
 * fake at the network layer — the page asks gstatic for the SDK and gets
 * fake-firebase.js — so nothing in index.html knows the difference.
 *
 * Each scenario is written as the thing that went wrong, in BZ's words
 * where there are any.
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const file = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(file);
/* A SKIPPED SCENARIO CANNOT RECORD A FAILURE.

   Guarding check() was not enough: a few assertions are raw ifs that read
   the result directly and push, and a ghost result makes one of those
   conditions true by accident - "Diagnostics drew nothing (0 chars)" on a
   scenario that never ran. The guard belongs where the failure is
   recorded, which is the one place all of them pass through. */
const _realFailures = [];
const failures = {
  push: v => { if (!_skipping) _realFailures.push(v); },
  get length() { return _realFailures.length; },
  forEach: f => _realFailures.forEach(f)
};
const notes = [];

/* RUN A SLICE OF IT, so ninety seconds of silence becomes four reports.

   BZ, after a night of asking for progress: is there a way to chunk up the
   big ones? For this one yes - the scenarios are independent by
   construction, each with its own page and its own seeded database, which
   is the whole design. (The walk is the opposite and must not be cut: its
   forty-three steps are a SEQUENCE, and step thirty depends on what step
   twelve did to the page. That is rule 30e and it is why the walk catches
   what the unit suite cannot.)

   SYNC_FROM and SYNC_TO pick a range, one-based and inclusive. A scenario
   outside it never opens a page, and the assertions that follow it stand
   down rather than comparing against a result nobody produced. Absent,
   everything runs exactly as before. */
const SLICE_FROM = Number(process.env.SYNC_FROM || 0) || 0;
const SLICE_TO = Number(process.env.SYNC_TO || 0) || 0;
let _scenario = 0, _skipping = false;

/* Absorbs everything: a.b.c, a.map(...), [...a]. It exists so a slice can
   skip a scenario without every assertion after it having to know. */
const _ghost = new Proxy(function () {}, {
  get: (t, k) => {
    /* Iterable, so [...r] and r.map() are safe. */
    if (k === Symbol.iterator) return function* () { /* empty */ };
    /* NOT thenable, or awaiting it would hang for ever. */
    if (k === 'then') return undefined;
    /* And it has a primitive value, because not every assertion goes
       through check(): a few are raw ifs that compare or concatenate the
       result directly, and 0 makes those comparisons false rather than
       throwing "cannot convert object to primitive value". */
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'toString') return () => '';
    if (k === 'valueOf') return () => 0;
    if (k === 'length') return 0;
    return _ghost;
  },
  apply: () => _ghost,
  has: () => true
});

function inSlice() {
  if (!SLICE_FROM && !SLICE_TO) return true;
  const n = _scenario;
  return n >= (SLICE_FROM || 1) && n <= (SLICE_TO || 1e9);
}

function check(name, got, want) {
  /* A check after a scenario that did not run has nothing to say. */
  if (_skipping) return;
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) failures.push(name + '\n      got  ' + g + '\n      want ' + w);
}

(async () => {
  const _t0 = Date.now();
  const mark = w => console.log('    [' + ((Date.now()-_t0)/1000).toFixed(1) + 's] ' + w);
  const browser = await chromium.launch();

  // One scenario per page, so nothing leaks between them.
  const run = async (label, seed, body, opts) => {
    /* Counted whether or not it runs, so the numbering is the same in
       every slice and a range means the same thing every time. */
    _scenario++;
    if (!inSlice()) {
      _skipping = true;
      /* A SKIPPED RESULT HAS TO ABSORB ANYTHING. Returning {} was not
         enough: a check's ARGUMENTS are evaluated before check can stand
         down, and `after.account.bottles` threw before anybody could say
         it did not matter. So this soaks up property reads, calls and
         iteration alike, and every check that reads it is ignored. */
      return _ghost;
    }
    _skipping = false;
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
    page.on('pageerror', e => failures.push(label + ': threw ' + e.message));

    // The SDK the app asks for, answered with the fake plus a boot shim
    // that installs it as window.firebase.
    /* THE LIVE SERVICE IS NOT PART OF THIS TEST, and since the shelf fills
       itself in on every load it would now be asked on every run - real
       calls, really charged, from a harness. The walk has blocked it since
       it was written; this file had no reason to until 2026-12-17. */
    await page.route('**script.google.com**', r => r.abort());
    await page.route('https://www.gstatic.com/**', route => {
      const url = route.request().url();
      let body = '';
      if (url.indexOf('firebase-app-compat') >= 0) {
        body = fs.readFileSync(path.join(dir, 'fake-firebase.js'), 'utf8')
          + '\n;window.firebase = window.makeFakeFirebase('
          + JSON.stringify(seed || {}) + ','
          + JSON.stringify((opts && opts.fbOpts) || { user: { uid: 'testuid', email: 'bz@example.com' } })
          + ');';
      }
      return route.fulfill({ status: 200, contentType: 'text/javascript',
                             body: body });
    });

    await page.route('http://app.local/**', route => {
      const name = route.request().url().split('app.local/')[1].split('?')[0]
        || path.basename(file);
      const p = path.join(dir, name);
      if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: '' });
      const type = name.endsWith('.json') ? 'application/json'
        : name.endsWith('.js') ? 'text/javascript'
        : name.endsWith('.png') ? 'image/png' : 'text/html';
      return route.fulfill({ status: 200, contentType: type,
                             body: fs.readFileSync(p) });
    });

    /* localStorage carries over between "reloads" within a scenario, which
       is the whole point: a reload is where load() and fbFirstLoad meet.

       kb_signedin is always set, because the SDK is only fetched for a
       device that has signed in before — a device that has not never talks
       to Firebase at all, and there is no cycle to test. */
    await page.addInitScript(store => {
      localStorage.setItem('kb_signedin', '1');
      Object.keys(store || {}).forEach(k => localStorage.setItem(k, store[k]));
    }, (opts && opts.storage) || {});

    await page.goto('http://app.local/' + path.basename(file));
    /* 600ms, MEASURED RATHER THAN PICKED.

       This was 1500 and nobody had ever asked why. When there were
       seventeen scenarios that was seventeen of these, 25 seconds of a 91-second
       harness spent waiting for a number somebody guessed once.

       Measured: 1500 -> 600 took the harness to 75.7s and everything still
       passed; 600 -> 300 took it to 70.4s and still passed. The second cut
       bought a third of what the first did and leaves no margin at all, so
       600 is where it stays - about twice what the page appears to need,
       which is the room a slower machine deserves and not a minute of it.

       An earlier attempt waited on FB.firstRead instead and DOUBLED the
       runtime to 169s, because that flag is never reached in most of these
       scenarios and every one burned the full backstop. Worth recording:
       waiting for the right signal beats sleeping, and waiting for the
       wrong one is worse than either. */
    await page.waitForTimeout(600);           // sdk, auth, first load
    const out = await body(page);
    await page.close();
    return out;
  };

  /* 1. The fault that started it: a bottle bought while the push had not
        landed, then a reload. The account is OLDER. The device must keep
        its bottle and hand it over — not take the account's copy back. */
  {
    const seed = {
      'bz-apps': { whisky: { testuid: {
        updated: 1000,
        bottles: [{ id: 'B1', k: 'Ardbeg 10', status: 'open' }]
      } } }
    };
    const r = await run('newer device', seed, async page => {
      return page.evaluate(async () => {
        /* global S, save_, fbPush, FB, L */
        S.bottles = [{ id: 'B1', k: 'Ardbeg 10', status: 'open' },
                     { id: 'B2', k: 'Weller 12', status: 'open' }];
        save_();                                 // save_ stamps S.updated
        const stampedAt = S.updated;
        await new Promise(r2 => setTimeout(r2, 1400));   // debounced push
        const acct = firebase.__store.data['bz-apps'].whisky.testuid;
        return { onAccount: (acct.bottles || []).map(b => b.id),
                 onDevice: S.bottles.map(b => b.id),
                 // The stamp the DEVICE wrote, not the moment of the push.
                 // Stamping at push time made the account newer than the
                 // device every time, so a load never kept local work.
                 sameStamp: acct.updated === stampedAt };
      });
    });
    check('a newer device hands its bottle to the account',
      r.onAccount, ['B1', 'B2']);
    check('and keeps it', r.onDevice, ['B1', 'B2']);
    check('and the account carries the DEVICE stamp, not the push clock',
      r.sameStamp, true);
  }

  /* 2. The other direction, or a second device could never hand anything
        over: the account is NEWER, so the device takes its copy. */
  {
    const seed = {
      'bz-apps': { whisky: { testuid: {
        updated: 9000,
        bottles: [{ id: 'B1', k: 'Ardbeg 10', status: 'open' },
                  { id: 'B9', k: 'Longrow 18', status: 'sealed' }]
      } } }
    };
    const r = await run('newer account', seed, async page => {
      return page.evaluate(() => ({ onDevice: (S.bottles || []).map(b => b.id) }));
    }, { storage: { 'kb.bottles': JSON.stringify([{ id: 'B1', k: 'Ardbeg 10', status: 'open' }]),
                    'kb.updated': '1000' } });
    check('a newer account lands on the device', r.onDevice, ['B1', 'B9']);
  }

  /* 3. "fb push did not come back in 20s (251077 bytes, bottles, history,
        edits, custom, deleted, customFlights, wish, ...)" — the first push
        of a session carried everything. A device already in step with the
        account must push NOTHING at all. */
  {
    const bottles = [{ id: 'B1', k: 'Ardbeg 10', status: 'open' }];
    const seed = {
      'bz-apps': { whisky: { testuid: { updated: 5000, bottles: bottles } } }
    };
    const r = await run('in step', seed, async page => {
      return page.evaluate(async () => {
        await new Promise(r2 => setTimeout(r2, 1200));
        const w = firebase.__store.log.filter(x => x.op !== 'read'
          && x.path === 'bz-apps/whisky/testuid');
        const keys = [].concat.apply([], w.map(x => x.keys || []));
        return { keys: keys,
                 bytes: w.reduce((a, x) => a + (x.bytes || 0), 0) };
      });
    }, { storage: { 'kb.bottles': JSON.stringify(bottles), 'kb.updated': '5000' } });
    /* Not "writes nothing" — a device signing in for the first time
       genuinely owes the account its display name, and empty strings ARE
       storable so it settles after one write. What must never happen is a
       BULK key going up when nothing in it changed. That is the 220KB and
       the 61KB, and both of them repeated on every single load. */
    const bulk = ['bottles', 'history', 'edits', 'custom', 'customFlights',
                  'deleted', 'favs', 'upcs'];
    check('no bulk key is rewritten when nothing in it changed',
      r.keys.filter(k => bulk.indexOf(k.split('/')[0]) >= 0), []);
    /* 400, not 200. The precise half of this check — no BULK key rewritten
       when nothing in it changed — is what actually guards the 220KB fault
       it was written for, and that still passes. The byte ceiling is the
       crude half, and it was set when a load wrote a stamp and a name.
       Since then noteLedger, shelfCaps and asked have joined the synced
       keys: all small, all scalar or a short map, and a load carrying them
       measured 222. Raised to cover them and no further, so a shelf going
       up still trips it by an order of magnitude. */
    if (r.bytes > 400) {
      failures.push('an in-step load wrote ' + r.bytes
        + ' bytes; it should be a stamp and a name, not a shelf');
    }
    mark('reached: an in-step load writes');
    notes.push('an in-step load writes ' + r.bytes + ' bytes (was 220,096)');
  }

  /* 4. "set failed: value argument contains an invalid key (Elmer T. Lee
        Single Barrel Bourbon)". A full stop in a product name is a full
        stop in an edits key, and the whole push was refused. */
  {
    const r = await run('a name with a full stop', {}, async page => {
      return page.evaluate(async () => {
        S.edits['Elmer T. Lee Single Barrel Bourbon'] = { proof: 90 };
        S.updated = Date.now();
        save_();
        await new Promise(r2 => setTimeout(r2, 1400));
        const acct = firebase.__store.data['bz-apps'].whisky.testuid || {};
        return { keys: Object.keys(acct.edits || {}) };
      });
    });
    check('the account holds it, escaped', r.keys,
      ['Elmer T~d Lee Single Barrel Bourbon']);
  }

  /* 5. And it comes BACK as it went in. An escape that does not reverse
        renames eighteen whiskies on every device that reads them. */
  {
    const seed = {
      'bz-apps': { whisky: { testuid: {
        updated: 9000,
        edits: { 'Elmer T~d Lee Single Barrel Bourbon': { proof: 90 } }
      } } }
    };
    const r = await run('escaped on the way back', seed, async page => {
      return page.evaluate(() => ({ keys: Object.keys(S.edits || {}) }));
    });
    check('a stored key is restored, not left escaped', r.keys,
      ['Elmer T. Lee Single Barrel Bourbon']);
  }

  /* 6. "update failed: values argument contains undefined in property
        history.8.pours.5" — a wish pour has no key, and one undefined
        refused the whole write, so a run marked on the app never landed. */
  {
    const r = await run('a run with a wish pour', {}, async page => {
      return page.evaluate(async () => {
        S.history = [{ kind: 'flight', flight: 'PEAT IS A POSTCODE',
                       at: '2026-09-03',
                       pours: ['Ardbeg 10', undefined, 'Lagavulin 16'] }];
        S.updated = Date.now();
        save_();
        await new Promise(r2 => setTimeout(r2, 1400));
        const acct = firebase.__store.data['bz-apps'].whisky.testuid || {};
        return { pours: ((acct.history || [])[0] || {}).pours };
      });
    });
    check('the run lands, without the hole in it', r.pours,
      ['Ardbeg 10', 'Lagavulin 16']);
  }

  /* 7. "fb push ok: 61290 bytes, edits" after correcting ONE bottle. edits
        is one Firebase child, so naming it rewrites all of it. */
  {
    const many = {};
    for (let i = 0; i < 200; i++) many['Bottle ' + i] = { proof: 90 + i % 10 };
    const seed = {
      'bz-apps': { whisky: { testuid: { updated: 1000, edits: many } } }
    };
    const r = await run('one correction', seed, async page => {
      return page.evaluate(async () => {
        await new Promise(r2 => setTimeout(r2, 1200));
        firebase.__store.log.length = 0;         // ignore the load's own push
        S.edits['Bottle 7'] = { proof: 121 };
        S.updated = Date.now();
        save_();
        await new Promise(r2 => setTimeout(r2, 1400));
        /* THE SHELF'S OWN WRITES. The stats row is an update too since
           2026-09-16 (a set wiped an admin's suspension). */
        const w = firebase.__store.log.filter(x => x.op === 'update'
          && x.path === 'bz-apps/whisky/testuid');
        return { writes: w.length, bytes: w.reduce((a, x) => a + x.bytes, 0),
                 keys: w.length ? w[0].keys : [],
                 paths: w.length ? w[0].paths : [],
                 stored: (firebase.__store.data['bz-apps'].whisky.testuid
                   .edits || {})['Bottle 7'] };
      });
    }, { storage: { 'kb.edits': JSON.stringify(many), 'kb.updated': '1000' } });
    /* The FULL paths, not the top segments. `keys` is deliberately the top
       segment of each path, so it can only ever say `edits` and this
       asserted a value it could not produce. What matters is that the
       write names ONE correction rather than the whole node. */
    check('one corrected bottle names one entry', r.paths,
      ['updated', 'edits/Bottle 7']);
    check('and the correction is on the account', r.stored, { proof: 121 });
    if (r.bytes > 400) {
      failures.push('one correction wrote ' + r.bytes + ' bytes, want a few hundred');
    }
    mark('reached: one corrected bottle:');
    notes.push('one corrected bottle: ' + r.bytes + ' bytes (was 61,290)');
  }

  /* 8. The whole point, in one scenario: buy a bottle, reload, is it
        there. This is the question BZ actually asked, and no test in the
        file could answer it. */
  {
    const store = {};
    const seed = { 'bz-apps': { whisky: { testuid: { updated: 1000,
      bottles: [{ id: 'B1', k: 'Ardbeg 10', status: 'open' }] } } } };

    // First visit: add a bottle, let it push, keep the localStorage.
    const after = await run('buy', seed, async page => {
      const r = await page.evaluate(async () => {
        S.bottles = (S.bottles || []).concat(
          [{ id: 'B2', k: 'Weller 12', status: 'open', got: '2026-09-03' }]);
        S.updated = Date.now();
        save_();
        await new Promise(r2 => setTimeout(r2, 1400));
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          out[k] = localStorage.getItem(k);
        }
        return { store: out,
                 account: JSON.parse(JSON.stringify(
                   firebase.__store.data['bz-apps'].whisky.testuid)) };
      });
      return r;
    });
    check('the bought bottle reached the account',
      (after.account.bottles || []).map(b => b.id), ['B1', 'B2']);

    // Second visit: same device, same account, nothing else changed.
    const back = await run('reload',
      { 'bz-apps': { whisky: { testuid: after.account } } },
      async page => page.evaluate(() => ({
        onDevice: (S.bottles || []).map(b => b.id)
      })), { storage: after.store });
    check('and is still there after a reload', back.onDevice, ['B1', 'B2']);
  }

  /* 9. A write that is REFUSED must leave the work queued, or the failure
        is permanent and silent — which is the longer-fused version of the
        same bug. */
  {
    const r = await run('a refused write', {}, async page => {
      return page.evaluate(async () => {
        S.bottles = [{ id: 'B5', k: 'Longrow 18', status: 'open' }];
        S.updated = Date.now();
        save_();
        await new Promise(r2 => setTimeout(r2, 1400));
        // Still to be sent, because FB.pushed is only written after a
        // landed write.
        return { queuedAfterFailure: L.changedKeys(['bottles'], S, FB.pushed) };
      });
    }, { fbOpts: { user: { uid: 'testuid' }, refOpts: { failWrites: 'permission denied' } } });
    check('a refused write stays queued', r.queuedAfterFailure, ['bottles']);
  }

  /* 10. Publishing to the library, through the real buttons.

        "publish 1 to library, then mark it published, then it still says
        Publish 1." The updates are keyed by PATH, and running them through
        fbEncode escaped the slashes: one child called
        "catalog~fproducts~fweller_12" at the top of the shared node, a
        toast saying it worked, and a library that never received it. */
  {
    const seed = { 'bz-apps': { whisky: {
      admins: { testuid: true },
      shared: { stamp: 1, catalog: { products: {
        ardbeg_10: { name: 'Ardbeg 10', proof: 92, dist: 'Ardbeg',
                     sub: 'scotch', at: 1 } } } },
      testuid: { updated: 1 } } } };

    const r = await run('publish', seed, async page => {
      await page.evaluate(() => {
        // A name with a full stop in it, because the escaping of the
        // SEGMENT still has to happen even though the separators must not.
        S.custom['Elmer T. Lee Single Barrel'] = {
          k: 'Elmer T. Lee Single Barrel', name: 'Elmer T. Lee Single Barrel',
          proof: 90, dist: 'Buffalo Trace', sub: 'bourbon' };
        S.bottles = [{ id: 'B1', k: 'Elmer T. Lee Single Barrel',
                       status: 'open' }];
        save_(); rebuildCatalog(); renderHome();
      });
      /* NOBODY PRESSES ANYTHING, and that is the finding this scenario was
         rewritten around. It used to open Tidy your shelf and click "Offer N
         to the library", and it passed - but fbContribute runs four seconds
         after load and had ALREADY offered the bottle, so the press was a
         SECOND write of the same offer. It only looked like work because the
         two writers signed the row differently: one through L.offerRow (the
         library entry plus `src` and `fromLookup`), one through
         L.libraryEntry alone, which is a different signature for 400 of 400
         of the library's entries - so FB.offered never matched and the
         bottle was offered again on every turn.

         So the drive is: let the app do it, then ask BOTH writers again and
         prove nothing moves. Measured here before this was changed: by the
         time Tidy opened, FB.offered and the queue both already held
         `elmer_t_lee_single_barrel` and pendingForLibrary() answered 0. */
      await page.evaluate(() => openShelfTidy());
      await page.waitForTimeout(900);
      const first = await page.evaluate(() => {
        const w = firebase.__store.data['bz-apps'].whisky;
        const q = (w.contrib || {}).testuid || {};
        return {
          /* THE CARD DREW, so an empty offer list is an answer rather than
             an absent screen - which is the shape of a check that is green
             because nothing rendered. */
          drew: ((document.getElementById('scanBody') || {})
            .childElementCount || 0) > 0,
          offered: Object.keys(q).sort(),
          at: (q.elmer_t_lee_single_barrel || {}).at || 0,
          pending: pendingForLibrary().length,
          library: Object.keys(w.shared.catalog.products || {}).sort()
        };
      });
      /* NOTHING LEFT TO OFFER BY HAND: the automatic path has done it. */
      first.byHand = await page.locator('#scanBody button',
        { hasText: /^Offer \d+ to the library$/ }).count();
      /* ASK AGAIN, BOTH WAYS. */
      first.said = await page.evaluate(() => {
        fbContribute();
        return offerToLibrary(S.catalog['Elmer T. Lee Single Barrel'],
          'the same bottle, again');
      });
      await page.waitForTimeout(1400);
      const late = await page.evaluate(() => {
        const q = (firebase.__store.data['bz-apps'].whisky.contrib
          || {}).testuid || {};
        return { again: Object.keys(q).sort(),
          againAt: (q.elmer_t_lee_single_barrel || {}).at || 0 };
      });
      return Object.assign(first, late);
    });

    /* THE AUTOMATIC PATH OFFERED IT, with no press. */
    check('the tidy card drew', r.drew, true);
    /* ONE KEY, AND IT IS THE LIBRARY'S OWN (changed 2026-11-01). "Elmer T.
       Lee Single Barrel" is here because a name with a full stop in it is
       the hazard that cost an afternoon on Octomore 16.1, and that half is
       unchanged: the dot arrives as one separator and the name does not
       split.
       WHAT MOVED is which key. An offer was filed under L.shopNorm with the
       punctuation stripped - elmer_t_lee_barrel, since shopNorm drops the
       word "single" - while the same function asked LIB.products[L.libKey]
       whether the library already had it. Two key schemes for one bottle,
       four lines apart, so a bottle the library held could sit in the queue
       under a name nothing ever asked for and be dropped as "already in the
       library" for ever ("I've offered the same new bottle multiple
       times"). It is L.libKey on both sides now, which is also the key
       admin.js pins when the offer is accepted - the two halves finally
       name the same row. */
    check('the offer reaches the queue under the library\u2019s own key',
      r.offered, ['elmer_t_lee_single_barrel']);
    /* AND NOTHING WAS PUBLISHED. The app may not write the library at all
       since the admin split, and an offer that quietly wrote one would be
       the whole build undone. admin.js drives the ACCEPT, where the
       escaped library key is pinned. */
    check('and the library is untouched - an offer is not a write',
      r.library, ['ardbeg_10']);
    /* SO THERE IS NOTHING TO DO BY HAND, and the badge agrees. Both of
       these read 1 before 2026-12-10, on a bottle already in the queue. */
    check('nothing is left to offer by hand', r.byHand, 0);
    check('and the badge counts nothing waiting', r.pending, 0);
    /* AND NEITHER WRITER SENDS IT A SECOND TIME. The stamp is the witness:
       a rewrite moves `at`, and a bottle offered twice is exactly what
       moved it. */
    check('the one-bottle door says it is already offered', r.said,
      'already');
    check('the queue still holds one record for it', r.again,
      ['elmer_t_lee_single_barrel']);
    check('and its stamp did not move - nothing was written again',
      r.againAt, r.at);
  }

  /* ===================================================================
     THE MODEL BZ ASKED FOR, stated as three tests.

     "We have a real time database that must be the source when connected.
      If and only if a device does work in a disconnected state, it should
      contribute async — otherwise, direct writing."

     That is a different design from the one in the file. What is there
     treats the device and the account as two peers holding rival copies
     and arbitrates between them with stamps — which is why local kept
     winning against a newer account, why a push clobbered the other
     device, and why two logs stayed separate. Three bugs, one wrong model.

     These three say what right looks like. They are expected to FAIL
     against the current code; that is the point of writing them first.
     =================================================================== */
  {
    /* 1. A REMOTE CHANGE ARRIVES WITHOUT A RELOAD. The listener currently
          records a stamp and applies nothing, so a bottle added on one
          device is invisible on the other until it signs in again. */
    const r = await run('live', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        bottles: [{ id: 'B1', k: 'a', status: 'open' }] } } } },
      async page => {
        await page.waitForTimeout(1200);
        return page.evaluate(async () => {
          const before = (S.bottles || []).length;
          // Somebody else's device writes a second bottle.
          firebase.database().ref('bz-apps/whisky/testuid')
            .update({ bottles: [{ id: 'B1', k: 'a', status: 'open' },
                                { id: 'B2', k: 'b', status: 'open' }],
                      updated: Date.now() });
          await new Promise(r2 => setTimeout(r2, 900));
          return { before: before, after: (S.bottles || []).length };
        });
      });
    check('a bottle added elsewhere arrives without a reload',
      r.after, 2);
  }

  {
    /* 2. A CONNECTED WRITE GOES STRAIGHT TO THE DATABASE. Not queued
          behind a stamp comparison, not merged against a local copy: the
          database is the source, so the write lands and the account is
          immediately right. */
    const r = await run('direct', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        bottles: [{ id: 'B1', k: 'a', status: 'open' }] } } } },
      async page => {
        await page.waitForTimeout(1200);
        return page.evaluate(async () => {
          S.bottles.push({ id: 'B9', k: 'z', status: 'open' });
          save_();
          await new Promise(r2 => setTimeout(r2, 1300));
          const acct = firebase.__store.data['bz-apps'].whisky.testuid;
          return { onAccount: (acct.bottles || []).length };
        });
      });
    check('a write while connected reaches the account at once',
      r.onAccount, 2);
  }

  {
    /* 3. WORK DONE OFFLINE CONTRIBUTES, and does not clobber. This is the
          only case a merge is for: the device was disconnected, the
          account moved on, and both are right. */
    const r = await run('offline', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        bottles: [{ id: 'B1', k: 'a', status: 'open' }] } } } },
      async page => {
        await page.waitForTimeout(1200);
        return page.evaluate(async () => {
          // This device adds one while the account gains a different one.
          S.bottles.push({ id: 'B7', k: 'mine', status: 'open' });
          save_();
          await new Promise(r2 => setTimeout(r2, 400));
          firebase.database().ref('bz-apps/whisky/testuid')
            .update({ bottles: [{ id: 'B1', k: 'a', status: 'open' },
                                { id: 'B8', k: 'theirs', status: 'open' }],
                      updated: Date.now() });
          await new Promise(r2 => setTimeout(r2, 1200));
          const acct = firebase.__store.data['bz-apps'].whisky.testuid;
          const ids = (acct.bottles || []).map(b => b.id).sort();
          return { ids: ids };
        });
      });
    check('neither device\u2019s bottle is lost',
      r.ids, ['B1', 'B7', 'B8']);
  }

  {
    /* DIAGNOSTICS RENDERS WHEN SIGNED IN.

       It did not. The log merge added an early return, so the screen drew
       nothing until a network read came back — and the callback called
       renderDiag again, took the same branch, and read again for ever.
       Signed OUT it worked perfectly, which is why it passed every check
       run against it: the one screen whose job is showing what happened
       was blank for the one person who needed it.

       This is the check that was missing. It opens the screen the way a
       person does and asserts there is something on it. */
    const r = await run('diag', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        log: ['09-06 10:00:00 [iph] a line from the other device'] } } } },
      async page => {
        await page.waitForTimeout(1400);
        await page.evaluate(() => { appLog('a line from this device'); });
        /* THE WAY A PERSON GETS THERE, and a failure that shows. This
           clicked a nav Settings button that no longer exists, sat out
           Playwright's thirty seconds, threw the error away and then drew
           the screen by calling renderDiag() itself - so the route was
           never tested and every run paid half a minute for it. BZ chose
           the real route: the gear on Home, then Show me the log, the
           button Settings keeps for anybody whose app is misbehaving. It is
           found by its words because that is how a person finds it. If
           either is missing, or pressing them does not land on
           Diagnostics, the scenario fails and says which. */
        const reach = async (what, target) => {
          try {
            await target.click({ timeout: 5000 });
            return true;
          } catch (e) {
            failures.push('diag: ' + what + ' - '
              + String(e.message).split('\n')[0]);
            return false;
          }
        };
        /* THROUGH THE TAB, because Settings is one page in tabs now and the
           log sits on Help (BZ, 2026-10-01: one place for settings). Pressed
           by its name in the strip, so this still walks the route a person
           walks rather than calling the panel directly. */
        const there = await reach('no Settings gear on Home to press',
            page.locator('#settingsBtn'))
          /* NAMED 'Help' SINCE 2026-11-02. The five tabs were given short
             labels so the strip fits a 390px phone without parking the last
             one out of sight, and this still said 'Help and About' - so the
             whole diagnostics route went red the moment the label moved.
             Guards follow the code: a harness that presses a control by its
             words breaks when the words change, which is the price of
             walking the route a person walks. */
          && await reach('Settings has no Help tab',
            page.locator('#scr-settings').getByRole('tab',
              { name: 'Help', exact: true }))
          && await reach('Settings has no Show me the log button',
            page.locator('#scr-settings').getByRole('button',
              { name: 'Show me the log' }));
        await page.waitForTimeout(1200);
        /* Landing is the point of a route. The screen's text is read below
           whether or not it is showing, so a button that drew Diagnostics
           somewhere nobody could see it would have passed. */
        if (there && !(await page.locator('#scr-diag').isVisible())) {
          failures.push('diag: Show me the log did not bring Diagnostics up');
        }
        /* THE LOG FOLDS NOW, so innerText alone would report it missing -
           a closed <details> is not rendered text. It is opened first,
           which is also the honest check: the question is whether the
           lines are REACHABLE, not whether they happen to be unfolded.
           Left open would have passed while a broken disclosure hid them
           for ever. */
        const fold = await page.$('#scr-diag details.advanced');
        if (fold) await fold.evaluate(d => { d.open = true; });
        await page.waitForTimeout(200);
        const text = await page.locator('#scr-diag').innerText();
        return {
          length: text.length,
          folded: !!fold,
          hasBuild: /version/.test(text),
          hasMine: /a line from this device/.test(text),
          hasTheirs: /a line from the other device/.test(text)
        };
      });
    if (!r.hasBuild || r.length < 200) {
      failures.push('Diagnostics drew nothing while signed in ('
        + r.length + ' chars)');
    }
    check('the log is folded away rather than leading the screen',
      r.folded, true);
    check('this device\u2019s own lines are one tap away', r.hasMine, true);
    check('and the other device\u2019s arrive too', r.hasTheirs, true);
  }

  {
    /* A WRITE MUST NOT WIPE THE OTHER DEVICE.

       The log had this fault and it took four attempts to see it: a bare
       write replaces the account's copy, so whichever device wrote last
       erased the other's work. The shelf writes exactly the same way and
       has had none of that scrutiny — and it holds 346 bottles rather than
       diagnostic lines.

       The account gains a bottle while this device is signed in and has
       one of its own to send. Both must survive. */
    const r = await run('no clobber', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        bottles: [{ id: 'B1', k: 'a', status: 'open' }] } } } },
      async page => {
        await page.waitForTimeout(1400);
        return page.evaluate(async () => {
          // Somebody else's device adds one, straight to the account.
          firebase.database().ref('bz-apps/whisky/testuid/bottles')
            .set([{ id: 'B1', k: 'a', status: 'open' },
                  { id: 'B2', k: 'theirs', status: 'open' }]);
          // and this one adds a different one and pushes.
          S.bottles.push({ id: 'B3', k: 'mine', status: 'open' });
          save_();
          await new Promise(r2 => setTimeout(r2, 1600));
          const acct = firebase.__store.data['bz-apps'].whisky.testuid;
          return { ids: (acct.bottles || []).map(b => b.id).sort() };
        });
      });
    check('a push keeps the bottle the other device added',
      r.ids, ['B1', 'B2', 'B3']);
  }

  {
    /* A REMOVAL ELSEWHERE MUST ARRIVE.

       BZ removed a bottle from the wishlist on his phone and it stayed on
       the desktop. On a local win the load skips every key that is not in
       the merge list — and the desktop always wins locally, because it
       always has some unsent change — so the account's wishlist was never
       taken. The rule protects unsent work, which is right; it protected
       keys this device had never touched, which is not. */
    const r = await run('removal', { 'bz-apps': { whisky: { testuid: {
        updated: 1000,
        wish: [{ name: 'Still wanted', at: '2026-09-01' }] } } } },
      async page => {
        await page.waitForTimeout(1400);
        return page.evaluate(async () => {
          // This device has unsent work of its OWN, on a different key.
          S.displayName = 'Changed here';
          save_();
          await new Promise(r2 => setTimeout(r2, 300));
          // and the account's wishlist loses an entry from elsewhere.
          firebase.database().ref('bz-apps/whisky/testuid')
            .update({ wish: [], updated: Date.now() });
          await new Promise(r2 => setTimeout(r2, 1200));
          return { wishHere: (S.wish || []).length,
                   nameKept: S.displayName };
        });
      });
    check('a wishlist removal elsewhere arrives', r.wishHere, 0);
    check('and this device\u2019s own unsent change survives',
      r.nameKept, 'Changed here');
  }

  /* A DEFAULT OF NULL IS NOT A SHAPE.

     BZ's log, on every boot of both devices: "could not read showFill
     from this device; taking the account copy instead", and a toast
     saying some local data would not read. Nothing was damaged. showFill
     defaults to NULL so an untouched device cannot outvote one with an
     opinion - and typeof null is "object" while typeof true is "boolean",
     so a perfectly good stored `true` failed the shape check on the way
     in, every single time, threw the whole load onto the account copy and
     told him his data was unreadable.

     The check still does its real job; it just no longer has an opinion
     about the shape of a key the app has no opinion about. */
  {
    const r = await run('a stored setting under a null default', {},
      async page => page.evaluate(async () => {
        S.showFill = true;
        save_();
        const raw = localStorage.getItem('kb.showFill');
        /* Reload the way the app does, and see whether it survives. */
        S.showFill = null;
        load();
        return { stored: raw, after: S.showFill,
                 lost: (typeof DISCARDED !== 'undefined'
                   ? DISCARDED.slice() : ['no list']) };
      }));
    check('a true stored under a null default reads back', r.after, true);
    check('and nothing is reported as unreadable', r.lost, []);
  }

  /* A DEVICE WITH NO OPINION TAKES THE ACCOUNT'S.

     BZ turned the fill gauge on at the shelf on his phone and his PC went
     on showing nothing. The PC always has some unsent change, so it
     always wins locally, so it skipped the key entirely - and the thing
     it was protecting was a setting it had never been asked about, held
     at its default because the device predates the feature.

     A local win exists to protect work this device DID. A null is not
     work. */
  {
    const r = await run('untouched setting',
      { 'bz-apps': { whisky: { testuid: { showFill: true,
        stamp: Date.now() } } } }, async page => {
      return page.evaluate(async () => {
        /* Unsent work, so this device wins locally - exactly BZ's PC. */
        S.displayName = 'changed here';
        save_();
        await new Promise(r2 => setTimeout(r2, 300));
        return { fill: S.showFill, name: S.displayName };
      });
    });
    check('a device that never set it takes the account\u2019s answer',
      r.fill, true);
    check('and its own unsent work is still protected',
      r.name, 'changed here');
  }

  /* A CLEARED SHELF STAYS CLEARED. BZ, 2026-09-15: Clear my shelf, Reset
     my changes and Restore apply on every device. Before, the very next
     push read the account, merged every cleared bottle back in, and sent
     them up again, on the device that had just cleared them. The map half
     is here too: corrections were sent as a delta, which cannot empty what
     another device added. */
  {
    const seed = { 'bz-apps': { whisky: { testuid: { updated: 5000,
      bottles: [{ id: 'B1', k: 'Ardbeg 10', status: 'open' },
                { id: 'B2', k: 'Weller 12', status: 'open' }],
      edits: { 'Ardbeg 10': { userNote: 'peat' } } } } } };
    const r = await run('a cleared shelf stays cleared', seed, async page => {
      const first = await page.evaluate(async () => {
        const had = (S.bottles || []).length;
        replaceEverywhere({ bottles: [], custom: {}, edits: {}, deleted: {} },
          'sync.js clear');
        save_();
        /* WAITED FOR, NOT SLEPT THROUGH. A flat 1600ms was enough until the
           shelf started filling itself in on load, which put work in the same
           window: it held here and went red in the cloud, where the runner is
           slower - a boundary with no headroom rather than a regression, since
           the push does land. Polling fails just as hard when it never does. */
        const store = () => firebase.__store.data['bz-apps'].whisky.testuid;
        for (let w = 0; w < 60; w++) {
          const a2 = store();
          if ((a2.bottles || []).length === 0
              && !Object.keys(a2.edits || {}).length
              && a2.resets && a2.resets.bottles) break;
          await new Promise(r2 => setTimeout(r2, 200));
        }
        const acct = store();
        return { had: had, here: (S.bottles || []).length,
                 account: (acct.bottles || []).length,
                 edits: Object.keys(acct.edits || {}).length,
                 stamped: !!(acct.resets && acct.resets.bottles) };
      });
      /* The fake account starts from its seed again on a reload, so this is
         a device whose replacement the account never heard: it must keep
         its cleared shelf and send it, not take the old one back. */
      await page.reload();
      await page.waitForTimeout(900);
      const after = await page.evaluate(() => (S.bottles || []).length);
      return Object.assign(first, { afterReload: after });
    });
    check('the device had the account’s two bottles to clear', r.had, 2);
    check('cleared here, and the next push did not merge them back', r.here, 0);
    check('the account’s bottles are cleared too', r.account, 0);
    check('and its corrections', r.edits, 0);
    check('with the time the shelf was replaced', r.stamped, true);
    check('a device whose clear the account never heard keeps it', r.afterReload, 0);
  }

  /* THE CLEAR REACHES A DEVICE THAT WAS AWAY. It holds the old shelf; the
     account says the bottles were replaced after this device last looked. */
  {
    const r = await run('another device takes the clear',
      { 'bz-apps': { whisky: { testuid: { updated: 9000,
        resets: { bottles: 8000 }, displayName: 'BZ' } } } },
      async page => page.evaluate(() =>
        ({ here: (S.bottles || []).map(b => b.id) })),
      { storage: { 'kb.bottles': JSON.stringify([
          { id: 'B1', k: 'Ardbeg 10', status: 'open' }]),
        'kb.updated': '1000' } });
    check('a shelf cleared on another device arrives cleared', r.here, []);
  }

  /* AND ONE THAT IS OPEN AT THE TIME, through the live listener. */
  {
    const r = await run('a clear elsewhere arrives live',
      { 'bz-apps': { whisky: { testuid: { updated: 5000,
        bottles: [{ id: 'B1', k: 'Ardbeg 10', status: 'open' }] } } } },
      async page => {
        await page.waitForTimeout(800);
        return page.evaluate(async () => {
          const had = (S.bottles || []).length;
          firebase.database().ref('bz-apps/whisky/testuid')
            .update({ bottles: [], resets: { bottles: Date.now() },
                      updated: Date.now() });
          await new Promise(r2 => setTimeout(r2, 1200));
          return { had: had, here: (S.bottles || []).length };
        });
      });
    check('the open device had the bottle', r.had, 1);
    check('and loses it the moment another device clears the shelf', r.here, 0);
  }

  await browser.close();

  if (SLICE_FROM || SLICE_TO) {
    console.log('  \u00b7 scenarios ' + (SLICE_FROM || 1) + '-'
      + (SLICE_TO || _scenario) + ' of ' + _scenario);
  }
  notes.forEach(n => console.log('  \u00b7 ' + n));
  if (failures.length) {
    failures.forEach(f => console.log('  \u2717 ' + f));
    console.log('\n  \u2716 ' + failures.length + ' sync failure(s)\n');
    process.exit(1);
  }
  mark('done');
  console.log('  \u2713 the sync cycle holds: push, load, reload, refuse');
})();
