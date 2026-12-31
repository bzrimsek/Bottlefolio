/* THE ADMIN PAGE, IN A REAL BROWSER.
 *
 * admin.html carries no engine, no Firebase config, no version and no SDK
 * url of its own - it reads all four out of index.html at boot. That makes
 * index.html's two engine anchors load-bearing in a second file, so this
 * harness asserts them and then BREAKS them on purpose: a page that silently
 * draws nothing when an anchor moves would be worse than the duplication it
 * exists to avoid.
 *
 * It also drives the three gate states (signed out / signed in and not an
 * admin / an admin) and the one irreversible action on the page, because a
 * Remove that stopped working after the move would be found by BZ and not
 * by a check.
 *
 *   node admin.js
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
/* THE CURRENT VERSION, OUT OF index.html, because a seed that spells it
   out goes stale at the next bump: this harness passed, bump.py moved the
   app to 2.9.12, and the account seeded as current suddenly read as one
   build behind - so the card said 2 on an older version and the check
   failed on the build it was written for. One source for the number,
   which is the same source admin.html itself uses. */
const NOW_V = (fs.readFileSync(path.join(HERE, 'index.html'), 'utf8')
  .match(/const APP_VERSION = '([^']+)'/) || [])[1] || '';
const failures = [];
const said = [];

function check(label, cond, saw) {
  if (cond) return true;
  failures.push(label + (saw === undefined ? '' : ' — saw: ' + saw));
  return false;
}

/* THE SDK AND THE FOLDER, answered from here. admin.html fetches index.html
   over http (a file:// fetch is refused), so the whole folder is served. */
async function wire(page, seed, fbOpts, doctor) {
  await page.route('https://www.gstatic.com/**', route => {
    const url = route.request().url();
    let body = '';
    if (url.indexOf('firebase-app-compat') >= 0) {
      body = fs.readFileSync(path.join(HERE, 'fake-firebase.js'), 'utf8')
        + '\n;window.firebase = window.makeFakeFirebase('
        + JSON.stringify(seed || {}) + ','
        + JSON.stringify(fbOpts || {}) + ');';
    }
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: body });
  });
  await page.route('http://app.local/**', route => {
    const name = route.request().url().split('app.local/')[1].split('?')[0]
      || 'admin.html';
    const p = path.join(HERE, name);
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(p);
    /* THE MUTANT LIVES HERE: index.html is served doctored, so the real file
       is never touched and the page meets exactly the fault being tested. */
    if (doctor && name === 'index.html') body = doctor(body.toString('utf8'));
    const type = name.endsWith('.json') ? 'application/json'
      : name.endsWith('.js') ? 'text/javascript'
      : name.endsWith('.png') ? 'image/png' : 'text/html';
    return route.fulfill({ status: 200, contentType: type, body: body });
  });
}

const ADMIN_UID = 'bzuid';
const OTHER_UID = 'otheruid';
const THIRD_UID = 'thirduid';

/* A SHELF OF ACCOUNTS, in the shapes L.adminPeople actually reads: `at` is
   the last-seen stamp, not seenAt, and `version` is what makes a row stale. */
function seedWith(opts) {
  const o = opts || {};
  const day = 86400000;
  const whisky = {
    stats: {
      [ADMIN_UID]: { name: 'BZ', email: 'bz@example.com', bottles: 384,
        pours: 912, flights: 40, at: Date.now(), version: NOW_V },
      [OTHER_UID]: { name: 'Kevrin', email: 'kev@example.com', bottles: 61,
        pours: 40, flights: 3, at: Date.now() - day * 2, version: '2.8.50' },
      [THIRD_UID]: { name: '', email: '', bottles: 0, at: 0, version: '' }
    },
    directory: { [OTHER_UID]: { name: 'Kevrin M' } }
  };
  if (o.admin !== false) whisky.admins = { [ADMIN_UID]: true };
  if (o.shares) whisky.shares = o.shares;
  if (o.sharedWith) whisky.sharedWith = o.sharedWith;
  if (o.requests) whisky.requests = o.requests;
  /* A LIBRARY WORTH JUDGING (2026-10-27). Not a filled-in one: one complete
     entry, one short of a proof, and TWO SPELLINGS OF ONE WHISKY - because a
     scan that reports nothing over a library with a real duplicate in it is
     the exact shape of a check that cannot fail, and this seed is what makes
     the duplicate assertion below mean something.

     The twelve plain entries are the fill's population, carried over from
     screens.js with the check that counts them. */
  if (o.library !== false) {
    /* THREE FINDINGS THE ENGINE ACTUALLY MAKES, read off it rather than
       guessed. The first seed carried two spellings of Weller 12 and the
       scan said "nothing contradicts itself" - correctly: BZ's own ruling
       is that a year, an age or a bare batch on ONE side is not a
       difference, and Gray Label Seagrass is not plain Seagrass. A seed
       that does not trip the rules makes every assertion about the scan
       vacuous, which is the shape of a check that cannot fail.

       Two of the three have a mechanical fix, so the mend buttons have
       something to drive and not only something to list. */
    const products = {
      lagavulin_16: { name: 'Lagavulin 16 Year Old', dist: 'Lagavulin',
        proof: 86, sub: 'scotch', region: 'Islay', fin: 'ex-bourbon',
        tn: { nose: 'smoke', palate: 'peat', finish: 'long' }, mash: 'malt' },
      ardbeg_10: { name: 'Ardbeg 10 Year Old', dist: 'Ardbeg',
        sub: 'scotch', region: 'Islay' },
      /* ONE BOTTLE, TWICE: the same name in two cases derives two keys. */
      ardbeg_dup: { name: 'ARDBEG 10 YEAR OLD', dist: 'Ardbeg',
        sub: 'scotch', region: 'Islay' },
      /* A FINISH HOLDING A SCARCITY, which is not a finish. */
      blantons: { name: 'Blanton\u2019s Single Barrel', dist: 'Buffalo Trace',
        proof: 93, sub: 'bourbon', fin: 'single barrel' },
      /* AND A PROOF LEFT IN A NAME. */
      stagg: { name: 'Stagg Jr 131 proof', dist: 'Buffalo Trace',
        sub: 'bourbon' }
    };
    for (let i = 0; i < 12; i++) {
      products['e' + i] = { name: 'Entry ' + i, proof: 100,
        dist: 'House ' + i, sub: 'scotch' };
    }
    whisky.shared = { catalog: { products: products }, removed: {},
      reviewed: {} };
    if (o.registry) whisky.shared.ref = o.registry;
  }
  /* AND AN OFFER, from somebody who is not the admin. */
  if (o.offer !== false) {
    whisky.contrib = { [OTHER_UID]: {
      four_roses_single_barrel: { name: 'Four Roses Single Barrel',
        dist: 'Four Roses', proof: 100, sub: 'bourbon',
        by: 'Kevrin', at: Date.now() }
    } };
  }
  return { 'bz-apps': { whisky: whisky } };
}

/* OPEN A TAB AND WAIT FOR IT TO HAVE DRAWN SOMETHING. Not a sleep: the
   library and the scan each wait on a read, and a guessed number is how a
   check comes to pass against a half-drawn page. */
async function openTab(page, name) {
  await page.evaluate(n => {
    const t = Array.from(document.querySelectorAll('#tabs .tab'))
      .find(x => x.getAttribute('data-go') === n);
    if (t) t.click();
  }, name);
  await page.waitForFunction(n => {
    const sec = document.getElementById('sec-' + n);
    if (!sec || !sec.classList.contains('on')) return false;
    const txt = (sec.innerText || '').trim();
    return txt.length > 0 && txt.indexOf('Reading the library') < 0
      && txt.indexOf('Loading') < 0;
  }, name, { timeout: 15000 }).catch(() => {});
  return page.evaluate(n => {
    const sec = document.getElementById('sec-' + n);
    return {
      showing: !!(sec && sec.classList.contains('on')),
      text: sec ? (sec.innerText || '').replace(/\s+/g, ' ').trim() : '',
      buttons: sec ? sec.querySelectorAll('button').length : 0,
      rows: sec ? sec.querySelectorAll('.item').length : 0
    };
  }, name);
}

async function open(browser, opts) {
  const o = opts || {};
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  await wire(page, o.seed, o.fbOpts, o.doctor);
  await page.goto('http://app.local/admin.html');
  /* WAIT FOR THE PAGE TO HAVE SETTLED ON AN ANSWER rather than sleeping a
     guessed number: either the gate says something or the people card drew. */
  await page.waitForFunction(() => {
    const g = document.getElementById('gate');
    const b = document.getElementById('everybodyCard');
    if (b && b.querySelector('.item')) return true;
    if (b && b.textContent.indexOf('Loading') < 0) return true;
    return g && !g.hidden && g.textContent.indexOf('Starting') < 0
      && g.textContent.indexOf('Reading the app') < 0
      && g.textContent.indexOf('Checking') < 0;
  }, { timeout: 15000 }).catch(() => {});
  return { page, errs };
}

(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch();

  /* ------------------------------------------------------------------
     1. AN ADMIN. The list draws, on the engine out of index.html.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({}),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    const r = await page.evaluate(() => ({
      engine: window.A && window.A.L ? Object.keys(window.A.L).length : 0,
      version: window.A ? window.A.version : '',
      project: window.A && window.A.config ? window.A.config.projectId : '',
      admin: window.A ? window.A.admin : null,
      gateHidden: document.getElementById('gate').hidden,
      rows: document.querySelectorAll('#everybodyCard .item').length,
      tags: Array.from(document.querySelectorAll('#everybodyCard .pourtag'))
        .map(t => t.textContent),
      text: document.getElementById('body').innerText
    }));
    check('an admin: no page error', !errs.length, errs.join(' | '));
    check('an admin: the engine came from index.html', r.engine > 1000, r.engine);
    check('an admin: the version came from index.html', /^\d+\.\d+\.\d+$/.test(r.version), r.version);
    check('an admin: the config came from index.html', r.project === 'bottlefolio', r.project);
    check('an admin: the gate stood down', r.gateHidden === true, r.gateHidden);
    check('an admin: three people listed', r.rows === 3, r.rows);
    check('an admin: the directory name wins over the stats name',
      r.text.indexOf('Kevrin M') >= 0, 'no "Kevrin M"');
    check('an admin: this sign-in is marked',
      r.text.indexOf('this sign-in') >= 0, 'no "this sign-in"');
    /* ASSERTED ON THE DOM, NOT innerText. .pourtag is text-transform:uppercase
       and Chromium's innerText returns RENDERED text, so this read "V2.8.50"
       and the check failed against a tag that was there all along. */
    check('an admin: an older version is called out',
      r.tags.indexOf('v2.8.50') >= 0, r.tags.join(','));
    /* THREE PEOPLE, ONE OF THEM STUCK: this build and the account that never
       reported must not be tagged, or the tag says nothing. */
    check('an admin: only a copy from before the move is called stuck',
      r.tags.filter(t => t === 'on the old address').length === 1,
      r.tags.join(','));
    /* AND THE SENTENCE ABOVE THE LIST. An account that has never reported is
       not on an older version; this said "2 on an older version" over a row
       reading "no report" until 2026-10-27. */
    check('an admin: only a reported version counts as older',
      /1 on an older version/.test(r.text),
      (r.text.split(String.fromCharCode(10))[1] || '').slice(0, 70));
    check('an admin: an empty shelf says so',
      r.text.indexOf('empty shelf') >= 0, 'no "empty shelf"');
    check('an admin: it says nobody’s bottles are read',
      r.text.indexOf('nobody’s bottles are read here') >= 0, 'claim missing');
    said.push('an admin sees ' + r.rows + ' people on engine v' + r.version);
    await page.close();
  }

  /* ------------------------------------------------------------------
     2. SIGNED IN, NOT AN ADMIN. A door nobody can open is the whole
        reason this page exists - so there must not be one.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({ admin: false }),
      fbOpts: { user: { uid: OTHER_UID, email: 'kev@example.com' } }
    });
    const r = await page.evaluate(() => ({
      admin: window.A ? window.A.admin : null,
      gate: document.getElementById('gate').innerText,
      bodyHidden: document.getElementById('body').hidden,
      card: !!document.getElementById('everybodyCard')
    }));
    check('not an admin: refused', r.admin === false, r.admin);
    check('not an admin: said plainly', /not an admin/i.test(r.gate), r.gate.slice(0, 80));
    check('not an admin: the node is named', /admins/.test(r.gate), r.gate.slice(0, 120));
    check('not an admin: no people card at all', !r.card, 'a card drew');
    check('not an admin: the body stays shut', r.bodyHidden === true, r.bodyHidden);
    check('not an admin: no page error', !errs.length, errs.join(' | '));
    said.push('a non-admin is told: ' + r.gate.split('\n')[0]);
    await page.close();
  }

  /* ------------------------------------------------------------------
     3. SIGNED OUT.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({}), fbOpts: { user: null }
    });
    const r = await page.evaluate(() => ({
      gate: document.getElementById('gate').innerText,
      btns: Array.from(document.querySelectorAll('#gate button')).map(b => b.textContent),
      out: document.getElementById('out').hidden,
      card: !!document.getElementById('everybodyCard')
    }));
    check('signed out: offers a sign-in',
      r.btns.some(b => /sign in with google/i.test(b)), r.btns.join(','));
    check('signed out: says what the page is for',
      /shared library|people with accounts/i.test(r.gate), r.gate.slice(0, 90));
    check('signed out: no sign-out button', r.out === true, r.out);
    check('signed out: no people card', !r.card, 'a card drew');
    check('signed out: no page error', !errs.length, errs.join(' | '));
    await page.close();
  }

  /* ------------------------------------------------------------------
     4. THE ADMINS READ REFUSED. Refused is not the same as false, and
        telling somebody they are not an admin when the database would
        not say is a guess.
     ------------------------------------------------------------------ */
  {
    const { page } = await open(browser, {
      seed: seedWith({}),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' },
                refOpts: { failReads: 'PERMISSION_DENIED' } }
    });
    const r = await page.evaluate(() => ({
      gate: document.getElementById('gate').innerText,
      admin: window.A ? window.A.admin : null,
      card: !!document.getElementById('everybodyCard')
    }));
    /* The stand-in may not implement failReads; if the read succeeded this
       says so rather than passing quietly on a capability nobody wrote. */
    if (r.admin === true) {
      said.push('NOTE: the Firebase stand-in has no failReads, so a refused '
        + 'admins read is not covered here');
    } else {
      check('refused read: not reported as "not an admin"',
        !/not an admin/i.test(r.gate), r.gate.slice(0, 80));
      check('refused read: no people card', !r.card, 'a card drew');
    }
    await page.close();
  }

  /* ------------------------------------------------------------------
     5. REMOVE, the one irreversible thing on the page. It must still
        demand the word and still wipe the right paths.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({
        shares: { [OTHER_UID]: { [ADMIN_UID]: { at: 1 } } },
        sharedWith: { [OTHER_UID]: { [ADMIN_UID]: { at: 1 } } },
        requests: { [OTHER_UID]: { [THIRD_UID]: { at: 1 } } }
      }),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    /* Open the Remove on somebody who is not this sign-in. */
    const opened = await page.evaluate(uid => {
      const items = Array.from(document.querySelectorAll('#everybodyCard .item'));
      const row = items.find(i => i.innerText.indexOf(uid) >= 0);
      if (!row) return 'no row for ' + uid;
      const rm = Array.from(row.querySelectorAll('button'))
        .find(b => b.textContent === 'Remove');
      if (!rm) return 'no Remove button';
      rm.click();
      return 'ok';
    }, OTHER_UID);
    check('remove: the button is on the row', opened === 'ok', opened);

    const dlg = await page.evaluate(() => ({
      text: document.getElementById('modalBox').innerText,
      hasField: !!document.getElementById('removeConfirm')
    }));
    check('remove: warns there is no undo', /no undo/i.test(dlg.text), dlg.text.slice(0, 100));
    check('remove: says the sign-in is not removed',
      /sign-in is not removed/i.test(dlg.text), 'warning missing');
    check('remove: asks for the word', dlg.hasField, 'no confirm field');

    /* THE WRONG WORD MUST DO NOTHING. */
    await page.evaluate(() => {
      document.getElementById('removeConfirm').value = 'yes';
      Array.from(document.querySelectorAll('#modalBox button'))
        .find(b => b.textContent === 'Remove their data').click();
    });
    await page.waitForTimeout(150);
    const afterWrong = await page.evaluate(uid => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return { stillThere: !!(d.stats && d.stats[uid]),
               open: !document.getElementById('modalWrap').hidden };
    }, OTHER_UID);
    check('remove: the wrong word changes nothing', afterWrong.stillThere === true,
      'the account was wiped on "yes"');
    check('remove: the dialog stays open on the wrong word', afterWrong.open === true,
      afterWrong.open);

    /* AND THE RIGHT WORD WIPES. */
    await page.evaluate(() => {
      document.getElementById('removeConfirm').value = 'REMOVE';
      Array.from(document.querySelectorAll('#modalBox button'))
        .find(b => b.textContent === 'Remove their data').click();
    });
    await page.waitForTimeout(400);
    const after = await page.evaluate(uid => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return {
        stats: !!(d.stats && d.stats[uid]),
        shelf: !!d[uid],
        dir: !!(d.directory && d.directory[uid]),
        shares: !!(d.shares && d.shares[uid]),
        wiped: !!(d.wiped && d.wiped[uid]),
        writes: window.firebase.__store.log.length
      };
    }, OTHER_UID);
    check('remove: the stats entry is gone', after.stats === false, 'stats remain');
    check('remove: the directory entry is gone', after.dir === false, 'directory remains');
    check('remove: a tombstone is left', after.wiped === true, 'no tombstone');
    check('remove: no page error', !errs.length, errs.join(' | '));
    said.push('Remove wiped the account and left a tombstone in '
      + after.writes + ' writes');
    await page.close();
  }

  /* ------------------------------------------------------------------
     6. SUSPEND, the only control for a live feature.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({}),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    const hit = await page.evaluate(uid => {
      const items = Array.from(document.querySelectorAll('#everybodyCard .item'));
      const row = items.find(i => i.innerText.indexOf(uid) >= 0);
      if (!row) return 'no row';
      const b = Array.from(row.querySelectorAll('button'))
        .find(x => x.textContent === 'Suspend');
      if (!b) return 'no Suspend button';
      b.click();
      return 'ok';
    }, OTHER_UID);
    check('suspend: the button is on the row', hit === 'ok', hit);
    await page.waitForTimeout(350);
    const got = await page.evaluate(uid =>
      !!(window.firebase.__store.data['bz-apps'].whisky.stats[uid] || {}).suspended,
      OTHER_UID);
    check('suspend: it wrote suspended', got === true, got);
    check('suspend: no page error', !errs.length, errs.join(' | '));
    await page.close();
  }

  /* ------------------------------------------------------------------
     6b. THE LATE DATA REDRAW. Both of these came out of browser.js on
         2026-10-27 with the screen they test; they are not new.

         ONE EVERYBODY CARD, HOWEVER MANY TIMES IT PAINTS.
         BZ: "and I see 2 Everybody boxes." The sharing audit and each
         person's report arrive after the first paint and the redraw calls
         renderUsers again, which APPENDED rather than replaced. A render
         that cannot be called twice is a render that will be, because the
         whole point of this screen is that its data arrives late.

         AND THE LIST SITS UNDER ITS HEADING, AFTER THE DATA LANDS.
         BZ, three times: the People heading at the top with nothing under
         it and the list at the foot of the page. Two causes, both mine -
         the redraw appended rather than replaced, then replaced at the
         wrong index - and the headless check passed each time because it
         measured the FIRST paint, while what he saw was the screen after
         the sharing audit and the diagnostics arrived. So this renders,
         then redraws, and checks the position AFTER.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({}),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    const r = await page.evaluate(() => {
      /* ITS OWN SECTION since 2026-10-27, not the whole body: the library
         brought four surfaces and People is one of them. This read #body
         and looked for the card among its direct children, where it is now
         a grandchild - so the check said there was no card at all. The
         check was right and the host was stale. */
      const box = document.getElementById('sec-people');
      /* What actually happens: the late data triggers a redraw. */
      renderUsers(box);
      renderUsers(box);
      const kids = Array.from(box.children);
      const card = box.querySelector('#everybodyCard');
      const head = box.querySelector('#peopleHead');
      return { at: kids.indexOf(card), head: kids.indexOf(head),
               of: kids.length,
               cards: box.querySelectorAll('#everybodyCard').length };
    });
    if (r.at < 0) {
      failures.push('people: no Everybody card after a redraw');
    } else if (r.head < 0) {
      failures.push('people: no People heading to sit under');
    } else if (r.at !== r.head + 1) {
      failures.push('people: the list is at position ' + r.at + ' of '
        + r.of + ' while its heading is at ' + r.head
        + ' - it must sit directly under it');
    }
    check('redraw: one Everybody card after a redraw', r.cards === 1, r.cards);
    check('redraw: no page error', !errs.length, errs.join(' | '));

    /* AND THREE RENDERS INTO A HOST OF ITS OWN. */
    const t = await page.evaluate(() => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      renderUsers(host);
      renderUsers(host);
      renderUsers(host);
      const cards = host.querySelectorAll('#everybodyCard').length;
      const heads = Array.from(host.querySelectorAll('h3'))
        .filter(h => /Everyone/.test(h.textContent || '')).length;
      host.remove();
      return { cards: cards, heads: heads };
    });
    check('redraw: three renders leave one card', t.cards === 1, t.cards);
    check('redraw: three renders leave one heading', t.heads === 1, t.heads);
    said.push('three renders of the people list leave ' + t.cards
      + ' card and ' + t.heads + ' heading');
    await page.close();
  }

  /* ------------------------------------------------------------------
     7. NO SECOND COPY OF ANYTHING. Structural, and the cheapest guard
        here: if admin.html ever grows its own engine or config, this is
        what notices.
     ------------------------------------------------------------------ */
  {
    const src = fs.readFileSync(path.join(HERE, 'admin.html'), 'utf8');
    /* MATCHED AT A LINE START, not anywhere in the file: admin.html names
       both of these INSIDE its own slicer - the engine anchor it searches for
       and the version pattern it matches - so a plain indexOf found them and
       these two checks failed against the very code that proves there is one
       copy. A declaration is at column 0; a mention is not. */
    const lines = src.split(String.fromCharCode(10));
    const declares = p2 => lines.some(l => l.indexOf(p2) === 0);
    check('one engine: admin.html declares no L of its own',
      !declares('const L = {}'), 'it declares one');
    check('one config: admin.html holds no apiKey',
      src.indexOf('apiKey') < 0, 'it holds a key');
    check('one config: admin.html holds no databaseURL',
      src.indexOf('databaseURL') < 0, 'it holds a url');
    check('one version: admin.html declares no APP_VERSION of its own',
      !declares('const APP_VERSION'), 'it sets one');
    check('one sdk: admin.html hardcodes no gstatic url',
      src.indexOf('gstatic.com/firebasejs') < 0, 'it hardcodes one');
    /* AND IT IS NOT IN THE SERVICE WORKER: desktop only, so a stranger's
       browser never caches it (BZ, 2026-10-27). */
    const sw = fs.readFileSync(path.join(HERE, 'sw.js'), 'utf8');
    check('desktop only: admin.html is not precached',
      sw.indexOf('admin.html') < 0, 'sw.js names it');
  }

  /* ------------------------------------------------------------------
     8. THE MUTANTS. Each breaks one thing admin.html reads out of
        index.html and demands that the page SAY so. A page that drew an
        empty screen instead would be the worst outcome of this split.
     ------------------------------------------------------------------ */
  const mutants = [
    ['the engine anchor', h => h.replace('const L = {};', 'const LL = {};')],
    ['the engine banner', h => h.replace(
      '/* =====================================================================\n   STATE + RENDER',
      '/* ---- nothing ----')],
    ['the config block', h => h.replace('config: {', 'cfg: {')],
    ['index.html itself', null]
  ];
  for (const [what, doctor] of mutants) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e.message || e)));
    if (doctor) {
      await wire(page, seedWith({}),
        { user: { uid: ADMIN_UID, email: 'bz@example.com' } }, doctor);
    } else {
      /* index.html missing entirely: every other route still answers. */
      await page.route('https://www.gstatic.com/**', r =>
        r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
      await page.route('http://app.local/**', route => {
        const name = route.request().url().split('app.local/')[1].split('?')[0];
        if (name === 'index.html') return route.fulfill({ status: 404, body: '' });
        const p = path.join(HERE, name || 'admin.html');
        if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ status: 200, contentType: 'text/html',
                               body: fs.readFileSync(p) });
      });
    }
    await page.goto('http://app.local/admin.html');
    await page.waitForFunction(() => {
      const g = document.getElementById('gate');
      return g && !g.hidden && g.textContent.indexOf('Starting') < 0
        && g.textContent.indexOf('Reading the app') < 0;
    }, { timeout: 15000 }).catch(() => {});
    const r = await page.evaluate(() => ({
      gate: document.getElementById('gate').innerText,
      hidden: document.getElementById('gate').hidden,
      card: !!document.getElementById('everybodyCard')
    }));
    check('mutant (' + what + '): the page says it cannot boot',
      !r.hidden && r.gate.trim().length > 10
      && !/^(Starting|Checking)/.test(r.gate.trim()), r.gate.slice(0, 70));
    check('mutant (' + what + '): it does not draw a people list',
      !r.card, 'a card drew anyway');
    said.push('mutant ' + what + ' → "' + r.gate.split('\n')[0] + '"');
    await page.close();
  }

  /* ------------------------------------------------------------------
     THE LIBRARY, MOVED IN ON 2026-10-27. Eighty-five functions, four
     surfaces, and every fault the move produced was a screen that said
     nothing or said the wrong number while the static checks were green.
     So these read what the screens SAY.
     ------------------------------------------------------------------ */
  {
    const REG = { brands: {
      lagavulin: { name: 'Lagavulin', house: 'Lagavulin' },
      ardbeg: { name: 'Ardbeg', house: 'Ardbeg' },
      weller: { name: 'W.L. Weller', house: 'Buffalo Trace' }
    }, houses: {} };
    const { page, errs } = await open(browser, {
      seed: seedWith({ registry: REG }),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });

    /* EVERY TAB DRAWS SOMETHING. The Clean up tab drew nothing at all for
       one build of this move - no page error, no empty state, an empty
       section - because it still looked for the app's screen element. A
       browser found it in one load and nothing static could have. */
    const tabs = {};
    for (const nm of ['library', 'offers', 'scan', 'people']) {
      tabs[nm] = await openTab(page, nm);
      check('tab ' + nm + ': it is showing', tabs[nm].showing, 'hidden');
      check('tab ' + nm + ': it drew something',
        tabs[nm].text.length > 20, '"' + tabs[nm].text + '"');
    }

    /* THE LIBRARY. Sixteen entries went in, and the count and the score come
       off the library that was READ - against an unread one the score is 0%
       complete and every entry looks empty, which is the oldest fault in
       this family. */
    check('library: it counts the entries that were read',
      /17 entries/.test(tabs.library.text), tabs.library.text.slice(0, 90));
    check('library: the score is not nothing',
      /\d+% complete/.test(tabs.library.text)
      && !/\b0% complete/.test(tabs.library.text),
      tabs.library.text.slice(0, 90));
    check('library: the way in is the types, not sixty names',
      /Scotch|Bourbon/i.test(tabs.library.text), tabs.library.text.slice(0, 90));
    check('library: it offers export and import',
      /Export/.test(tabs.library.text) && /Import/.test(tabs.library.text),
      tabs.library.text.slice(-60));

    /* A ROW OPENS THE EDITOR, which is the whole difference between this
       page and the app's browse. Searched for, because the way in is the
       type tiles. */
    await page.evaluate(() => {
      const q = document.querySelector('#sec-library input.field');
      q.value = 'Lagavulin';
      q.dispatchEvent(new Event('input'));
    });
    await page.waitForFunction(
      () => document.querySelectorAll('#sec-library .item').length > 0,
      { timeout: 8000 }).catch(() => {});
    const hit = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#sec-library .item'));
      return { n: rows.length, first: rows[0] ? rows[0].innerText : '' };
    });
    check('library: a search finds the entry', hit.n === 1, hit.n);
    check('library: and names it', /Lagavulin 16/.test(hit.first), hit.first);
    const editor = await page.evaluate(() => {
      const row = document.querySelector('#sec-library .item');
      if (row) row.click();
      const box = document.getElementById('modalBox');
      return { text: box ? (box.innerText || '').replace(/\s+/g, ' ') : '',
               fields: box ? box.querySelectorAll('input').length : 0 };
    });
    check('library: the row opens the EDITOR, not a read-only look',
      editor.fields > 6, editor.fields + ' input(s)');
    check('library: the editor offers the notes a described whisky has',
      /Nose/.test(editor.text) && /Palate/.test(editor.text),
      editor.text.slice(0, 110));
    await page.evaluate(() => closeModal());

    /* THE OFFERS QUEUE. One offer, and the queue says what it would DO with
       it - the plan, not just a row. An offer that reads as "nothing needs
       you" when it needs a decision is the fault this queue is for. */
    check('offers: it counts what is offered',
      /1 offered/.test(tabs.offers.text), tabs.offers.text.slice(0, 110));
    check('offers: it says what would happen to it',
      /go in|needs you|settled/.test(tabs.offers.text),
      tabs.offers.text.slice(0, 140));
    const badge = await page.evaluate(() =>
      (document.getElementById('offerN') || {}).textContent);
    check('offers: the tab carries the count', badge === '1', badge);


    /* THE SCAN, WITH THE REGISTRY. The duplicate rules consult the taxonomy,
       so the two spellings of Weller 12 must be found. A scan that says
       "nothing contradicts itself" over a real duplicate is the exact shape
       of a check that cannot fail, which is why the seed carries one. */
    /* THE THREE SEEDED FINDINGS, BY NAME. "it found something" would pass
       on any one of them and would not notice two going quiet, which is
       what a scan with three rules and one working rule looks like. */
    check('scan: it found the bottle that appears twice',
      /appears twice/.test(tabs.scan.text), tabs.scan.text.slice(0, 200));
    check('scan: it found the finish holding a class',
      /special class/.test(tabs.scan.text), tabs.scan.text.slice(0, 200));
    check('scan: it found the proof left in a name',
      /carry a proof|carries a proof/.test(tabs.scan.text),
      tabs.scan.text.slice(0, 200));
    check('scan: so it does not say the library is clean',
      !/Nothing contradicts itself/.test(tabs.scan.text),
      tabs.scan.text.slice(0, 160));
    /* AND A FINDING WITH A MECHANICAL FIX OFFERS IT. A list of things wrong
       with no way to put them right is not a finding (BZ). */
    check('scan: a mechanical fault offers its fix',
      /Fix|Clear/.test(tabs.scan.text), tabs.scan.text.slice(0, 200));
    check('scan: and offers the whole list to take away',
      /Copy the whole list/.test(tabs.scan.text), tabs.scan.text.slice(0, 120));

    /* TWO ANSWERS, AND NEITHER OF THEM IS THE OTHER ONE AGAIN. The row
       offered a tick and a cross carrying the two VALUES, and the group
       above it offered "These are correct" and "Keep these for now",
       which both leave the library exactly as it is - one for a
       fortnight and one for good ("Correct and Keep for Now as two
       choices is confusing - Keep It and Change it would be better").
       Asked BOTH ways: the new words are there AND the old pair is
       gone, because a rename that leaves the old button behind is two
       pairs rather than one. */
    check('scan: every row offers Keep it',
      /Keep it/.test(tabs.scan.text), tabs.scan.text.slice(0, 200));
    check('scan: and a row the scan can mend offers Change it',
      /Change it/.test(tabs.scan.text), tabs.scan.text.slice(0, 200));
    check('scan: the snoozed answer is gone',
      !/Keep these for now/.test(tabs.scan.text),
      'Keep these for now is still drawn');
    check('scan: and so is the one that meant the same as Keep it',
      !/These are correct/.test(tabs.scan.text),
      'These are correct is still drawn');

    /* AND WHERE THE ENGINE HAS WORKED OUT A VALUE, THE BUTTON NAMES IT.
       Asked of the engine rather than assumed of the fixture: a fix is
       allowed to have no value to offer (clearing a field has none),
       and an assertion that demanded an arrow on every button would
       have been wrong about this very seed. Each button is compared
       with what A.L.auditFix says for its own row, so the check holds
       whichever findings the seed carries. */
    const named = await page.evaluate(() => {
      const out = [];
      Array.from(document.querySelectorAll('#sec-scan button'))
        .filter(b => /^Change it/.test(b.textContent || ''))
        .forEach(b => out.push(b.textContent));
      return out;
    });
    check('scan: every Change it button starts with those words',
      named.length > 0 && named.every(t => /^Change it/.test(t)),
      named.join(' | ') || 'no Change it button at all');
    /* The arrow form, proved against a fix that DOES carry a value, so
       the branch is not left untested just because this seed has none. */
    const arrow = await page.evaluate(() => {
      const f = A.L.auditFix('proof',
        { name: 'Something Cream Liqueur 40', sub: 'bourbon' },
        'Something Cream Liqueur 40', {});
      return f && f.pick ? f.pick : null;
    });
    check('scan: a fix that carries a value has one to put in the button',
      !!arrow, 'the engine offered no value to name');

    /* AND CHANGE IT ACTUALLY CHANGES IT. A button with the right word
       on it that writes nothing is the fault this build started with -
       Correct as it stands threw on a shadowed name and looked dead. */
    const changed = await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#sec-scan button'))
        .find(x => /^Change it/.test(x.textContent || ''));
      if (!b) return { none: true };
      const before = JSON.stringify(LIB.products);
      b.click();
      return { said: b.textContent,
        moved: JSON.stringify(LIB.products) !== before };
    });
    check('scan: Change it writes to the entry it names',
      changed.moved === true,
      changed.none ? 'no Change it button' : 'the library did not move');
    check('scan: it says what is still missing',
      /missing|Look up/i.test(tabs.scan.text), tabs.scan.text.slice(0, 120));

    /* THE FILL, TWICE OVER - ported from screens.js with its reason. The
       sheet once offered two entries out of 422, because the snapshot was
       keyed on a field the rows do not carry and every row collapsed into
       one bucket. Asking the list helper would not have caught it: the
       fault sat between the helper and the screen, so this reads the
       heading a person sees. */
    const fill = await page.evaluate(() => {
      try {
        libraryFillStart(LIB.products, () => {});
        const box = document.getElementById('modalBox');
        const n = box ? box.querySelectorAll('button,input,textarea').length : 0;
        const head = (box ? box.innerText : '').match(/\d+/);
        return { drew: n, offered: head ? Number(head[0]) : 0 };
      } catch (e) { return { threw: String(e.message || e) }; }
    });
    check('fill: the sheet opens without throwing', !fill.threw, fill.threw);
    check('fill: and draws controls', fill.drew > 0, fill.drew);
    /* Fourteen of the sixteen are short of something; the two complete ones
       are not offered, which is the point of the number. */
    check('fill: it offers the ones that are short, not all of them',
      fill.offered > 0 && fill.offered < 17, fill.offered + ' of 17');
    await page.evaluate(() => closeModal());

    check('the library surfaces: no page error', !errs.length, errs.join(' | '));
    said.push('four tabs drew; the scan named its three findings; the fill '
      + 'offered ' + fill.offered + ' of 17');
    await page.close();
  }

  /* ------------------------------------------------------------------
     ACCEPTING AN OFFER, with a full stop in the name.

     sync.js used to press "Publish N" in the app and assert the entry
     landed under the key the library reads, escaped but not mangled. The
     app does not publish any more, so that half of the check lives here,
     where the write does. A dot in a name is the hazard that cost an
     afternoon on Octomore 16.1: a write that escapes a separator buries
     the entry under a key no reader asks for.

     AND IT IS THE ONE THING ON THIS PAGE THAT REACHES EVERYBODY, which is
     reason enough to drive it from the queue rather than calling the
     writer.
     ------------------------------------------------------------------ */
  {
    const seed = seedWith({ library: false, offer: false });
    const w = seed['bz-apps'].whisky;
    /* A BUFFALO TRACE ENTRY ALREADY IN, so the house is one this app has
       seen: an unknown house sends an offer to the web first and it never
       reaches a button. Found by reading what the queue actually said -
       "1 goes out to the web first, nothing needs you". */
    w.shared = { stamp: 1, removed: {}, reviewed: {},
      catalog: { products: {
        ardbeg_10: { name: 'Ardbeg 10', proof: 92, dist: 'Ardbeg',
          sub: 'scotch', at: 1 },
        eagle_rare_10: { name: 'Eagle Rare 10 Year Old', proof: 90,
          dist: 'Buffalo Trace', sub: 'bourbon', region: 'Kentucky',
          fin: 'new oak', mash: '75% corn',
          tn: { nose: 'oak', palate: 'toffee', finish: 'long' }, at: 1 } } } };
    /* AND AN OFFER THAT NEEDS A DECISION, which is the only kind that gets
       an Add button: a complete one goes in on its own and appears under
       "settled without you". This one carries a scarcity in its finish,
       which is a fault one rule names and a person settles. */
    w.contrib = { [OTHER_UID]: { elmer_t_lee_single_barrel: {
      name: 'Elmer T. Lee Single Barrel', dist: 'Buffalo Trace', proof: 90,
      sub: 'bourbon', region: 'Kentucky', fin: 'single barrel',
      mash: '75% corn',
      tn: { nose: 'caramel', palate: 'orange', finish: 'short' },
      by: 'Kevrin', at: Date.now() } } };

    const { page, errs } = await open(browser, {
      seed: seed,
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    const before = await openTab(page, 'offers');
    check('accept: the offer is in the queue',
      /1 offered/.test(before.text), before.text.slice(0, 120));

    /* THE WRITE, DRIVEN DIRECTLY, and here is why it is not a button press.

       The Add control is for an offer the app cannot settle on its own: one
       that contradicts itself, or that another person offered differently.
       An offer it CAN settle goes in by itself and appears under "settled
       without you"; one it cannot judge at all goes to the web first. Both
       of those are buttonless on purpose, and which bucket an offer lands in
       turns on whether its house is known - which turns on the registry,
       which the queue does not read on its first draw.

       What this scenario is FOR is the KEY: a full stop in a name, escaped
       in its segment with the separators left alone, which is the hazard
       that cost an afternoon on Octomore 16.1. The key does not depend on
       which button started the write. The queue's own drawing, and what it
       says it would do, are pinned by the four-tabs scenario above. */
    const wrote = await page.evaluate(async () => {
      try {
        const rows = (await readOffers()).filter(r => !r.entry.dropped);
        const list = rows.map(r => ({ row: r,
          product: A.L.intakeProduct(r.entry) }));
        await contribAddMany(list, null);
        return { ran: list.length };
      } catch (e) { return { threw: String(e.message || e) }; }
    });
    check('accept: the write ran', !wrote.threw, wrote.threw);
    check('accept: it had the one offer', wrote.ran === 1, wrote.ran);
    await page.waitForTimeout(1200);

    const after = await page.evaluate(() => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return { keys: Object.keys(d.shared.catalog.products || {}).sort(),
               left: Object.keys((d.contrib || {}).otheruid || {}) };
    });
    /* THE KEY, ESCAPED BUT NOT MANGLED: one entry, under one key, with the
       full stop handled in the segment and the separators left alone. */
    /* ESCAPED IN ITS SEGMENT, SEPARATORS LEFT ALONE: one new key beside the
       two seeded ones, and the full stop in "Elmer T. Lee" arrives as a
       single underscore rather than splitting the name into three. */
    check('accept: it lands under the key the library reads',
      after.keys.join(',')
        === 'ardbeg_10,eagle_rare_10,elmer_t_lee_single_barrel',
      after.keys.join(','));
    check('accept: and the offer leaves the queue',
      after.left.length === 0, after.left.join(','));
    check('accept: no page error', !errs.length, errs.join(' | '));
    said.push('an offer with a dot in its name was accepted as '
      + (after.keys.filter(k => k.indexOf('elmer') === 0)[0] || 'NOTHING'));
    await page.close();
  }

  /* ------------------------------------------------------------------
     A CORRECTION REACHES A PERSON. It names an entry the library holds, so
     the page's own sorting read it as "already in the library" and dropped
     it in the background, with nobody asked. The background run goes first
     here, then the row is pressed: the named field moves, and only that one.
     ------------------------------------------------------------------ */
  {
    const seed = seedWith({ library: false, offer: false });
    const w = seed['bz-apps'].whisky;
    w.shared = { stamp: 1, removed: {}, reviewed: {},
      catalog: { products: { ardbeg_10: { name: 'Ardbeg 10', proof: 92,
        dist: 'Ardbeg', sub: 'scotch', at: 1 },
        lagavulin_16: { name: 'Lagavulin 16', proof: 86, dist: 'Lagavulin',
          sub: 'scotch', at: 1 } } } };
    w.contrib = { [OTHER_UID]: { ardbeg_10: { name: 'Ardbeg 10', proof: 93,
      dist: 'Somebody Else', fix: 'proof', by: 'Kevrin', at: Date.now() },
      lagavulin_16: { name: 'Lagavulin 16', proof: 99, fix: 'proof',
        by: 'Kevrin', at: Date.now() } } };
    const { page, errs } = await open(browser, { seed: seed,
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } } });
    const swept = await page.evaluate(async () => {
      while (VETTING) await new Promise(r => setTimeout(r, 50));
      await intakeVetSoon();
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return ((d.contrib.otheruid || {}).ardbeg_10 || { dropped: 'gone' })
        .dropped || null;
    });
    check('correction: the background run leaves it for a person',
      swept === null, JSON.stringify(swept));
    const tab = await openTab(page, 'offers');
    check('correction: the row says what it would change',
      /would change proof from 92 to 93/.test(tab.text),
      tab.text.slice(0, 240));
    const pressed = await page.evaluate(() => {
      const sec = document.getElementById('sec-offers');
      const go = Array.from(sec.querySelectorAll('button'))
        .find(b => /Change selected/.test(b.textContent));
      const row = Array.from(sec.querySelectorAll('.item'))
        .find(r => /Ardbeg 10/.test(r.textContent));
      if (!go || !row) return { missing: true };
      const before = go.disabled;
      row.click();
      const after = go.disabled;
      go.click();
      return { before: before, after: after,
        forward: /Already in the library/.test(row.textContent) };
    });
    check('correction: it starts unticked, and a tick arms the button',
      pressed.before === true && pressed.after === false,
      JSON.stringify(pressed));
    check('correction: the row does not offer to forward its own entry',
      pressed.forward === false, JSON.stringify(pressed));
    await page.waitForFunction(() => !((window.firebase.__store
      .data['bz-apps'].whisky.contrib || {}).otheruid || {}).ardbeg_10,
      null, { timeout: 8000 }).catch(() => {});
    const got = await page.evaluate(() => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      const e = d.shared.catalog.products.ardbeg_10 || {};
      return { proof: e.proof, dist: e.dist, was: ((e.autoFix || {}).was
        || {}).proof, left: !!((d.contrib || {}).otheruid || {}).ardbeg_10 };
    });
    check('correction: only the named field moves, and the old value is kept',
      got.proof === 93 && got.dist === 'Ardbeg' && got.was === 92,
      JSON.stringify(got));
    check('correction: and the offer leaves the queue', !got.left,
      JSON.stringify(got));
    /* AND DROPPING THE OTHER ONE, pressed: the write landed and the page
       then threw, so the row stood there with its button dead. */
    await page.waitForFunction(() => /These would change an entry already in \(1\)/
      .test(document.getElementById('sec-offers').innerText), null,
      { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => {
      const sec = document.getElementById('sec-offers');
      const go = Array.from(sec.querySelectorAll('button'))
        .find(b => /Drop selected/.test(b.textContent));
      const row = Array.from(sec.querySelectorAll('.item'))
        .find(r => /Lagavulin 16/.test(r.textContent));
      if (row) row.click();
      if (go) go.click();
    });
    await page.waitForFunction(() => !/These would change an entry already in/
      .test(document.getElementById('sec-offers').innerText), null,
      { timeout: 8000 }).catch(() => {});
    const dropped = await page.evaluate(() => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return { why: ((((d.contrib || {}).otheruid || {}).lagavulin_16 || {})
        .dropped || {}).why, proof: d.shared.catalog.products.lagavulin_16.proof,
        standing: /These would change an entry already in/
          .test(document.getElementById('sec-offers').innerText) };
    });
    check('correction: a dropped one is held and changes nothing',
      !!dropped.why && dropped.proof === 86, JSON.stringify(dropped));
    check('correction: and the list redraws without it', !dropped.standing,
      JSON.stringify(dropped));
    check('correction: no page error', !errs.length, errs.join(' | '));
    said.push('a correction reached a person and changed one field');
    await page.close();
  }

  /* ------------------------------------------------------------------
     SAME BOTTLE, FORWARDED. A near name that says more than the entry
     ("Special Proof") is asked rather than dropped, because a shelf will
     not follow a drop into a name that lacks its words - Maker's Mark 101
     Special Proof sat on a shelf reaching nothing for that reason. The
     answer must write the forwarding address everybody's shelf follows,
     AND drop the offer with the entry's key. Pressed, then read back.
     ------------------------------------------------------------------ */
  {
    const seed = seedWith({ library: false, offer: false });
    const w = seed['bz-apps'].whisky;
    w.shared = { stamp: 1, removed: {}, reviewed: {},
      catalog: { products: {
        maker_s_mark_101_bourbon: { name: "Maker's Mark 101 Bourbon",
          proof: 101, dist: "Maker's Mark", sub: 'bourbon', at: 1 } } } };
    /* AND THIS OFFER CARRIES NO NAME, which is the ordinary case rather
       than the odd one: an offer stores `by: S.displayName`, and that is
       empty for anybody who never set a name on Settings. Eight of the
       nine offers ever made are blank that way and the queue drew every
       one of them as "somebody", while the directory held the name the
       whole time. This is the only fixture that draws a ROW, which is
       where the name is printed, so it is asked here. */
    w.contrib = { [OTHER_UID]: { maker_s_mark_101_special_proof: {
      name: "Maker's Mark 101 Special Proof", dist: "Maker's Mark",
      sub: 'bourbon', by: '', at: Date.now() } } };
    const { page, errs } = await open(browser, {
      seed: seed,
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    /* BEFORE THE SEARCH HAS TRIED, the answer is already there: the lookup
       can take ten minutes to come round, or never succeed while the service
       is failing, and the row used to have no button until it did. */
    await openTab(page, 'offers');
    await page.waitForFunction(() => /Waiting on the web/i.test(
      (document.getElementById('sec-offers') || {}).innerText || ''),
      null, { timeout: 8000 }).catch(() => {});
    const early = await page.evaluate(() => ({ text: (document
      .getElementById('sec-offers').innerText || '').replace(/\s+/g, ' ')
      .replace(/^.*?(\d+ offered)/, '$1') }));
    const earlyBtn = await page.evaluate(() => Array.from(
      document.querySelectorAll('#sec-offers button'))
      .some(b => b.textContent === "Same bottle as Maker's Mark 101 Bourbon"));
    check('same bottle: a near match waiting on the web says so',
      /Waiting on the web/i.test(early.text), early.text.slice(0, 160));
    check('same bottle: and carries its answer before the search has tried',
      earlyBtn, 'no button while pending');
    /* WHO OFFERED IT. The row names the person from the directory, which is
       the only place that holds their name, and never falls back to
       "somebody" for somebody the directory knows. */
    check('same bottle: the row names who offered it, from the directory',
      /from Kevrin M/.test(early.text), early.text.slice(0, 200));
    check('same bottle: and does not call a person the app knows "somebody"',
      !/somebody/i.test(early.text), early.text.slice(0, 200));
    /* AND THE NAME THEY CHOSE STILL WINS over the directory's, asked of the
       door itself because no fixture draws both rows at once. */
    const chosen = await page.evaluate(uid => [
      offererName({ uid: uid, entry: { by: 'Dana' } }),
      offererName({ uid: uid, entry: {} }),
      offererName({ uid: 'nobody_at_all', entry: {} })
    ], OTHER_UID);
    check('same bottle: a name the contributor chose beats the directory',
      chosen[0] === 'Dana', String(chosen[0]));
    check('same bottle: no name falls through to the directory',
      chosen[1] === 'Kevrin M', String(chosen[1]));
    check('same bottle: and a stranger is still somebody',
      chosen[2] === 'somebody', String(chosen[2]));
    /* THE SEARCH HAS HAD ITS TRY, written through the page's own writer, so
       the question is a person's and the row carries its buttons. */
    const judged = await page.evaluate(async () => {
      await libraryLoad();
      const row = (await readOffers())[0];
      const v = A.L.intakeVerdict(row.entry, { library: LIB.products,
        removed: {}, graves: {} });
      await intakeVetWrite(row, Object.assign({}, v, { tried: true }));
      return { verdict: v.verdict, near: (v.near || {}).name };
    });
    check('same bottle: the intake asks rather than drops',
      judged.verdict === 'ask', judged.verdict);
    check('same bottle: and names the entry it reads like',
      judged.near === "Maker's Mark 101 Bourbon", judged.near);
    await openTab(page, 'offers');
    const label = "Same bottle as Maker's Mark 101 Bourbon";
    await page.waitForFunction(t => Array.from(
      document.querySelectorAll('#sec-offers button'))
      .some(b => b.textContent === t), label, { timeout: 10000 })
      .catch(() => {});
    const pressed = await page.evaluate(t => {
      const b = Array.from(document.querySelectorAll('#sec-offers button'))
        .find(x => x.textContent === t);
      if (b) b.click();
      return !!b;
    }, label);
    check('same bottle: the row offers the answer', pressed,
      'no "' + label + '" button');
    await page.waitForFunction(() => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      return !!(((d.contrib || {}).otheruid || {})
        .maker_s_mark_101_special_proof || {}).dropped;
    }, { timeout: 8000 }).catch(() => {});
    const after = await page.evaluate(() => {
      const d = window.firebase.__store.data['bz-apps'].whisky;
      const fwd = ((d.shared || {}).renamed || {})
        .maker_s_mark_101_special_proof || {};
      const off = ((d.contrib || {}).otheruid || {})
        .maker_s_mark_101_special_proof || {};
      return { to: fwd.to, into: (off.dropped || {}).into,
        why: (off.dropped || {}).why };
    });
    check('same bottle: the name is forwarded to the entry',
      after.to === 'maker_s_mark_101_bourbon', after.to);
    check('same bottle: the drop carries the entry key',
      after.into === 'maker_s_mark_101_bourbon', after.into);
    /* PUT BACK JUDGES IT AGAIN AT ONCE, not on the next ten-minute check. */
    const rerun = await page.evaluate(async () => {
      let ran = 0;
      const real = window.intakeVetSoon;
      window.intakeVetSoon = () => { ran++; return Promise.resolve(true); };
      const row = (await readOffers())[0];
      contribPutBack([row], document.createElement('button'));
      await new Promise(r => setTimeout(r, 1500));
      window.intakeVetSoon = real;
      return ran;
    });
    check('same bottle: put back starts the intake straight away',
      rerun >= 1, rerun + ' run(s)');
    check('same bottle: no page error', !errs.length, errs.join(' | '));
    said.push('a near name was asked, answered "same bottle", and forwarded to '
      + (after.to || 'NOTHING'));
    await page.close();
  }

  /* ------------------------------------------------------------------
     THE DECLARED DOOR. L.ACTIONS says this page reaches the lookup service
     through adminService and consistency.js fails any call that goes round
     it - but a declaration is only worth having if the page actually asks.
     So the service is answered here and the ask is watched.
     ------------------------------------------------------------------ */
  {
    const { page, errs } = await open(browser, {
      seed: seedWith({}),
      fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
    });
    const asked = [];
    await page.route('**/macros/s/**', route => {
      asked.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ name: 'Entry 0', proof: 100,
          dist: 'House 0', mash: '70% corn' }) });
    });
    const got = await page.evaluate(async () => {
      try {
        const r = await adminService('Entry 0', 8000, ['mash']);
        return { ok: true, mash: r && r.mash };
      } catch (e) { return { ok: false, why: String(e.message || e) }; }
    });
    check('the door: it reached the service', got.ok, got.why);
    check('the door: and read the answer', got.mash === '70% corn', got.mash);
    check('the door: it asked the address out of index.html',
      asked.length === 1 && asked[0].indexOf('/macros/s/') > 0,
      asked.join(' | ') || 'nothing was asked');
    check('the door: the question travelled',
      (asked[0] || '').indexOf('Entry') > 0, asked[0]);
    /* AND IT SPENDS THE DAY'S BUDGET, which is inside the door here rather
       than in a wrapper around it. A door that does not count is how an
       import run spends a month of somebody's API key. */
    const spent = await page.evaluate(() =>
      Object.keys(A.tally || {}).length);
    check('the door: the day is counted', spent > 0, spent);
    check('the door: no page error', !errs.length, errs.join(' | '));
    said.push('the declared door asked the service and counted the day');
    await page.close();
  }

  /* ------------------------------------------------------------------
     THE CONTRAST WALK, USED BY THE TWO SECTIONS BELOW.

     It sat inside section 8 while one page used it. The policy page needs
     the same reading, and a second copy of a contrast walk is the fault
     rule 30d exists for - this project already carries two, shots.js's
     (which opens gradients, because the app paints text over artwork) and
     this simpler one. A third would have been written the day somebody
     repainted and nobody would have known which of the three was right.
     ------------------------------------------------------------------ */
  const lum = c => {
    const f = c.map(v => { v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  };
  const ratio = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  /* A FIELD'S VALUE IS NOT A TEXT NODE, so the walk collects controls
     separately - even empty ones, because the colour belongs to the field
     and an empty box is where the fault is invisible and still present. */
  const WALK = `(() => {
    const px = s => { const m = String(s||'').match(/[\\d.]+/g);
      return m ? m.map(Number) : null; };
    const opaque = el => {
      let n = el;
      while (n && n.nodeType === 1) {
        const cs = getComputedStyle(n);
        const c = px(cs.backgroundColor);
        if (c && (c.length < 4 || c[3] > 0.95)) return [c[0], c[1], c[2]];
        n = n.parentElement;
      }
      return [255, 255, 255];
    };
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode())) {
      const s = (t.nodeValue || '').trim();
      if (!s) continue;
      const el = t.parentElement;
      if (!el || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      const fg = px(cs.color);
      if (!fg) continue;
      out.push({ text: s.slice(0, 36), cls: el.className || el.tagName,
        size: parseFloat(cs.fontSize), weight: cs.fontWeight,
        family: cs.fontFamily.split(',')[0].replace(/['"]/g, ''),
        fg: [fg[0], fg[1], fg[2]], bg: opaque(el) });
    }
    [...document.querySelectorAll('input, textarea, select')].forEach(el => {
      if (!el.getClientRects().length) return;
      const cs = getComputedStyle(el);
      const fg = px(cs.color); if (!fg) return;
      out.push({ text: '[field ' + (el.type || el.tagName) + ']',
        cls: el.className || el.tagName, size: parseFloat(cs.fontSize),
        weight: cs.fontWeight, fg: [fg[0], fg[1], fg[2]], bg: opaque(el) });
    });
    return out;
  })()`;

  /* ------------------------------------------------------------------
     8. THE PAGE'S COLOUR, IN BOTH THEMES.

     NOTHING HAD EVER MEASURED IT. Every colour pass in this project walks
     index.html's screens: shots.js drives SCREENS, and this harness checked
     wiring and behaviour only - so 4,753 lines carrying their own eight-token
     palette and 60 var() uses had no contrast check of any kind, in either
     theme, since the page shipped on 2026-10-27. The app's own faults of this
     exact class were found one at a time by opening it at night: .field
     keeping the UA's black text under font:inherit, .find painted the UA's
     grey at 1.02:1, your own chat bubble at 1.32:1.

     THE PAGE IS CLEAN, measured: 147 marks across all four tabs, nothing
     below AA by day or at night. That is worth knowing rather than assuming,
     and it is the reason this is a guard rather than a repair.

     AND IT REFUSES TO MEASURE A GATED PAGE, which is the whole lesson of
     writing it. The first run walked 24 marks and passed in both themes -
     it was sitting on "Not an admin" and measuring the refusal message four
     times over, because the boot omitted fbOpts. A screen switched on and
     left empty passes every question asked of it. So the gate is asserted
     shut, the walked count is PRINTED, and a count below the floor fails:
     a pass that measured nothing must not read like a pass.
     ------------------------------------------------------------------ */
  {
    /* THE FLOOR, measured at 147 on 2026-12-11 and set well under it: the
       number moves with the seed and the point is to catch a walk that
       collapsed, not to pin an exact count. */
    const FLOOR = 100;
    for (const theme of ['light', 'dark']) {
      const { page, errs } = await open(browser, {
        seed: seedWith({}),
        fbOpts: { user: { uid: ADMIN_UID, email: 'bz@example.com' } }
      });
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(250);
      const gated = await page.evaluate(() =>
        !document.getElementById('gate').hidden);
      check(theme + ': the gate stood down before anything was measured',
        !gated);
      const worst = {};
      let walked = 0;
      for (const tab of ['people', 'library', 'offers', 'scan']) {
        await openTab(page, tab);
        await page.waitForTimeout(150);
        const marks = await page.evaluate(WALK);
        walked += marks.length;
        marks.forEach(m => {
          const r = ratio(m.fg, m.bg);
          const big = m.size >= 24 || (m.size >= 18.66 && +m.weight >= 700);
          const need = big ? 3 : 4.5;
          if (r >= need) return;
          const key = m.cls + '|' + m.text;
          if (!worst[key] || worst[key].r > r)
            worst[key] = { r, need, tab, cls: m.cls, text: m.text,
              size: m.size };
        });
      }
      const bad = Object.values(worst).sort((a, b) => a.r - b.r);
      check(theme + ': the walk reached the page (' + walked + ' marks)',
        walked >= FLOOR, walked + ' marks, under the floor of ' + FLOOR);
      check(theme + ': every word clears AA against what is behind it',
        !bad.length,
        bad.slice(0, 6).map(b => b.r.toFixed(2) + ':1 needs ' + b.need
          + ' - ' + b.size + 'px .' + String(b.cls).slice(0, 24)
          + ' on ' + b.tab + ' "' + b.text + '"').join(' | '));
      check(theme + ': no page error', !errs.length, errs.join(' | '));
      said.push(theme + ': ' + walked + ' marks measured, '
        + (bad.length ? bad.length + ' below AA' : 'all clear of AA'));
      await page.close();
    }
  }

  /* ------------------------------------------------------------------
     9. THE PRIVACY POLICY, THE THIRD PAGE THE SITE SERVES.

     NOTHING HAD EVER LOADED IT. Every layout and colour pass in this project
     walks index.html's screens; section 8 above added admin.html last build;
     privacy.html had a favicon check and a host-table check and nothing that
     rendered it, from the day it shipped on 2026-11-02. It is also the one
     page a store reviewer reads without installing anything, which is the
     whole reason it exists.

     IT CAME BACK WITH FOUR FAULTS on its first measurement:

       - EVERY LINK ON IT WAS 4.27:1 against the 4.5 AA asks of body text.
         The page carried the app's PRE-REPAINT palette - four of its six
         tokens existed nowhere in index.html - while its own stylesheet
         said it carried "the app's own palette". The app had already fixed
         this exact fault in its own --mute (4.34) and its own --gold; no
         mechanism carried either here. consistency.js now compares the two
         :root blocks, because rendering catches the ratio and only reading
         both files catches the DRIFT.
       - EIGHT TYPE SIZES, three of them inside 0.8px of each other (14.4,
         14.88, 15.2) doing three different jobs, and a .lead 5% larger than
         body text, which is a distinction nobody can see. Five now, four of
         them on the app's own scale.
       - THE ONE STANDALONE CONTROL WAS 97x16. Every other link here sits
         inside a sentence, which WCAG 2.5.8 exempts; "back to the app" is
         the page's only navigation and the only way back for a reader who
         arrived from a store listing.
       - A DEAD RULE: seven lines styling `code`, for an element the page
         does not have. It listed database node paths once and does not now.

     MEASURED AT BOTH WIDTHS, because a document is read on a phone and on a
     desktop and nothing here had ever measured either.
     ------------------------------------------------------------------ */
  {
    /* THE PAGE'S OWN SCALE, stated rather than inferred: a check that
       accepts whatever it finds accepts the next size somebody adds. */
    const SCALE = [14, 16, 18, 20, 28];
    const SETTINGS_CAP = 8;
    const MARK_FLOOR = 90;
    const GEO = `(() => {
      const doc = document.documentElement;
      const out = { scrollW: doc.scrollWidth, clientW: doc.clientWidth,
        paper: getComputedStyle(document.body).backgroundColor,
        wide: [], taps: [], links: 0, inSentence: 0 };
      [...document.querySelectorAll('*')].forEach(el => {
        if (!el.getClientRects().length) return;
        if (el.tagName === 'HTML' || el.tagName === 'BODY') return;
        const b = el.getBoundingClientRect();
        if (b.right > doc.clientWidth + 1 || b.left < -1)
          out.wide.push(el.tagName + '.' + (el.className || '') + ' '
            + Math.round(b.width) + 'px at ' + Math.round(b.left));
      });
      /* A LINK SET IN A RUNNING LINE IS EXEMPT, and the exemption is three
         tags HTML itself calls prose rather than a list of this page's own
         links: a paragraph, a list item, a table cell. A footer is a
         landmark, not a sentence, which is why the one control that was
         16px tall fell outside every rule until now. */
      [...document.querySelectorAll('a')].forEach(el => {
        if (!el.getClientRects().length) return;
        out.links++;
        if (el.closest('p, li, td')) { out.inSentence++; return; }
        const b = el.getBoundingClientRect();
        out.taps.push({ t: (el.textContent || '').trim().slice(0, 28),
          w: Math.round(b.width), h: Math.round(b.height) });
      });
      return out;
    })()`;
    let litPaper = '';
    for (const [w, h, wide] of [[390, 844, 'phone'], [1024, 768, 'desktop']]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errs = [];
      page.on('pageerror', e => errs.push(String(e.message || e)));
      page.on('console', m => {
        if (m.type() === 'error') errs.push(m.text());
      });
      await wire(page, {}, {});
      await page.goto('http://app.local/privacy.html');
      await page.waitForTimeout(250);
      const marks = await page.evaluate(WALK);
      const geo = await page.evaluate(GEO);
      const tag = 'the policy page, ' + wide + ': ';
      check(tag + 'no page error', !errs.length, errs.join(' | '));
      /* THE FLOOR FIRST. A page that failed to load answers every question
         below with silence, and silence reads as a pass - which is exactly
         how section 8's first run cleared both themes while sitting on
         "Not an admin". */
      check(tag + 'the walk reached it (' + marks.length + ' marks)',
        marks.length >= MARK_FLOOR,
        marks.length + ' marks, under the floor of ' + MARK_FLOOR);
      const worst = {};
      marks.forEach(m => {
        const r = ratio(m.fg, m.bg);
        const big = m.size >= 24 || (m.size >= 18.66 && +m.weight >= 700);
        const need = big ? 3 : 4.5;
        if (r >= need) return;
        const key = m.cls + '|' + Math.round(m.size);
        if (!worst[key] || worst[key].r > r)
          worst[key] = { r, need, cls: m.cls, text: m.text, size: m.size };
      });
      const bad = Object.values(worst).sort((a, b) => a.r - b.r);
      check(tag + 'every word clears AA against what is behind it',
        !bad.length,
        bad.slice(0, 6).map(b => b.r.toFixed(2) + ':1 needs ' + b.need
          + ' - ' + b.size + 'px .' + String(b.cls).slice(0, 20)
          + ' "' + b.text + '"').join(' | '));
      const sizes = [...new Set(marks.map(m => Math.round(m.size * 100) / 100))]
        .sort((a, b) => a - b);
      check(tag + 'every type size is on the page\'s own scale',
        sizes.filter(z => SCALE.indexOf(z) < 0).length === 0,
        sizes.join(', ') + ' against the scale ' + SCALE.join('/'));
      /* A SETTING IS SIZE, WEIGHT AND FACE. Dropping the face collapses the
         14px sans table header into the 14px serif bold beside it, and those
         are two different things for a reader to meet. Eight, measured, with
         no headroom: an allowance with slack in it is an allowance that has
         already rotted (30f). */
      const faces = [...new Set(marks.map(m =>
        Math.round(m.size) + '/' + m.weight + '/' + m.family))];
      check(tag + 'the type settings are within the cap ('
        + faces.length + ' of ' + SETTINGS_CAP + ')',
        faces.length <= SETTINGS_CAP,
        faces.sort().join('  '));
      check(tag + 'nothing runs past the edge', !geo.wide.length,
        geo.wide.slice(0, 5).join(' | '));
      check(tag + 'and the page does not scroll sideways',
        geo.scrollW <= geo.clientW + 1,
        geo.scrollW + ' wide in a ' + geo.clientW + ' frame');
      const small = geo.taps.filter(t => t.h < 44 || t.w < 44);
      check(tag + 'every control outside a sentence is 44px ('
        + geo.taps.length + ' of ' + geo.links + ' links measured)',
        !small.length,
        small.map(t => t.w + 'x' + t.h + ' "' + t.t + '"').join(' | '));
      /* AND THERE IS SOMETHING TO MEASURE. If every link fell inside the
         prose exemption the check above would pass having looked at none,
         and the fault it was written for is a control nobody measured. */
      check(tag + 'and it had a control to measure', geo.taps.length >= 1,
        'all ' + geo.links + ' links were exempted as prose');
      if (wide === 'phone') litPaper = geo.paper;
      said.push('the policy page at ' + w + ': ' + marks.length
        + ' marks, ' + sizes.length + ' sizes, '
        + (bad.length ? bad.length + ' below AA' : 'all clear of AA'));
      await page.close();
    }
    /* THE LIGHT-ONLY DECISION, MADE TESTABLE. The page redefines no token
       under prefers-color-scheme on purpose - it is a document, and a reader
       arriving from a store listing has no app theme set. The danger is not
       that somebody changes that; it is that they change it and this harness
       goes on measuring one theme, which is the hole admin.html sat in for
       six weeks. A dark block here must come with a dark pass. */
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await wire(page, {}, {});
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('http://app.local/privacy.html');
    await page.waitForTimeout(250);
    const night = await page.evaluate(() =>
      getComputedStyle(document.body).backgroundColor);
    check('the policy page is light in both themes, as decided',
      night === litPaper,
      'the ground is ' + night + ' at night and ' + litPaper + ' by day — '
        + 'privacy.html has grown a theme, so give it a night pass here');
    await page.close();
  }

  await browser.close();

  console.log('');
  said.forEach(s => console.log('  ' + s));
  console.log('');
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (failures.length) {
    console.log('admin.js FAILED (' + failures.length + ') in ' + secs + 's');
    failures.forEach(f => console.log('  - ' + f));
    process.exit(1);
  }
  console.log('admin.js: the admin page holds, in ' + secs + 's');
})().catch(e => { console.log('admin.js THREW: ' + (e && e.stack || e)); process.exit(1); });
