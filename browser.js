/* Load the real app in a real browser, with the real data, and walk it.
 *
 * Three builds went out today that would not start or were visibly broken,
 * and BZ found every one after deploying. Each was a RUNTIME fault nothing
 * here could reach: a const read before its declaration, a duplicate CSS
 * rule that dropped the nav off the bottom, an element detached from the
 * document so every lookup inside it returned null.
 *
 * node --check parses. The smoke test runs the script against a stub DOM
 * that resolves almost anything. Neither is the thing BZ is running. This
 * is: same file, same data, same browser engine, and it fails the build
 * rather than the phone.
 *
 *   node browser.js [index.html]
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const file = path.resolve(process.argv[2] || 'index.html');
const dir = path.dirname(file);

// Every screen in the tab bar, plus the ones reached from inside.
/* Map came off the nav in v1.8.79 — the mini-map on Home already opened
   it, so the tab was a second door to the same room. Buddies went on.
   The Map SCREEN is still there and still drawn; it is reached from Home,
   which is checked separately below. */
const TABS = ['home', 'shelf', 'shop', 'pour', 'buddies', 'flights', 'ref'];

/* Reporter state lives here, not inside the walk: the catch that reports a
   crash sits outside the async function and has to be able to name the
   step that died. */
let _step = null, _stepFails = 0, _found = null;

(async () => {
  const failures = [];
  _found = failures;   // so the crash handler can report what was found

/* Step reporting. This walk is long and BZ cannot see inside a running
   command, so silence reads as a hang. Each step says it started and says
   how it ended, and the count of failures is reported per step rather than
   only in one total at the end. A step that throws names itself. */
function endStep() {
  if (!_step) return;
  const n = failures.length - _stepFails;
  console.log((n ? '  \u2716 ' : '  \u2713 ') + _step
    + (n ? ' \u2014 ' + n + ' failure(s)' : ''));
  _step = null;
}
function step(n) {
  endStep();
  _step = n; _stepFails = failures.length;
  console.log('  \u00b7 ' + n + ' \u2026');
}
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } });

  // A page error is the class that reached BZ: it throws at runtime and
  // the app either fails to start or a screen never draws.
  page.on('pageerror', e => failures.push('threw: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') {
      const t = m.text();
      // The service worker and Firebase are not present offline; those are
      // expected and not what this is looking for.
      // A 403 on the service worker is this harness, not the app: a fake
      // origin cannot register one. Everything else is real.
      if (!/service worker|firebase|favicon|net::ERR|status of 403/i.test(t)) {
        failures.push('console error: ' + t.slice(0, 120));
      }
    }
  });

  // A fake origin, so fetch works. Everything under it is served from the
  // folder the file lives in.
  /* The SDK, answered here and signed out — see fake-sdk.js. */
  await require('./fake-sdk.js').offline(page);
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

  // data.json beside the file, served from disk.
  await page.route('**/data.json', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: fs.readFileSync(path.join(dir, 'data.json'), 'utf8')
  }));
  await page.route('**/map.json', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: fs.existsSync(path.join(dir, 'map.json'))
      ? fs.readFileSync(path.join(dir, 'map.json'), 'utf8') : '{}'
  }));

  // Served over http, not file://. A file:// page cannot fetch its own
  // data.json — the scheme is not supported — so the app loads with an
  // empty shelf and every check below tests the wrong thing.
  /* Registered AFTER the catch-all on purpose: Playwright matches the most
     recently added route first, so a lookup route added before it never
     runs and every lookup 404s. */
  await page.route('http://app.local/lookup**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ name: 'Glenfarclas 105', proof: 120,
                           dist: 'Glenfarclas', type: 'scotch' })
  }));

  /* THE WALK RUNS WITHOUT A SERVICE.

     v1.9.8 ships a DEFAULT lookup URL so a new account can photograph a
     label on its first bottle — and the walk immediately started reporting
     six console errors, because a headless browser calling Google from
     localhost is blocked as cross-origin. That is the browser doing its
     job, not the app failing.

     Blocked at the network layer instead, so the walk exercises the app
     rather than somebody's internet: any call to the lookup service is
     refused here, which is the same thing the app already handles as a
     network failure. */
  await page.route('**script.google.com**', r => r.abort());
  await page.goto('http://app.local/' + path.basename(file));
  await page.waitForTimeout(1200);

  // The shipped data.json holds 0 bottles on purpose — a new user starts
  // with an empty shelf — so every check below would be testing an empty
  // app. BZ's own bottles and flights sit beside it and are loaded here,
  // because the faults that reached him were on screens with 325 rows.
  /* THROUGH THE ONE SHELF LOADER (2026-11-02). This read the two files
     itself and set S.bottles and S.customFlights, which left out his custom
     products AND the shared library - so the walk went round an app whose
     catalogue held 322 entries where his holds 769. eng.loadShelf is the
     door and it refuses a catalogue that short. */
  if (fs.existsSync(path.join(dir, 'bz-bottles.json'))) {
    const eng = require('./engine.js');
    await eng.loadShelf(page, eng.shelf(dir));
    await page.evaluate(() => {
      /* global S, save_, rebuildCatalog, renderShelf, renderShelfFilters,
                renderHome, renderFlights */
      save_();
      rebuildCatalog();
      renderShelf(); renderShelfFilters(); renderHome();
    });
    await page.waitForTimeout(240);
  }

  /* SIGNED IN ONLY WHERE A LOOKUP IS SPENT. The service requires it from
     build 2.4.2 (BZ, 2026-09-15), but signing the whole walk in sends
     Buddies, Settings and the library down the Firebase path, and there
     is no Firebase here. So the walk stays signed out - which is also a
     real state - and each step that drives a lookup borrows a user. */
  const signedIn = on => page.evaluate(v => {
    FB.user = v ? { uid: 'walkuid', displayName: 'Walker',
      getIdToken: () => Promise.resolve('walk-token-0123456789abcdef') }
      : null;
  }, on);

  step('did it start');
  // 1. Did it start? The banner is what BZ saw twice today.
  const banner = await page.locator('text=/failed to start/i').count();
  if (banner) {
    const msg = await page.locator('text=/failed to start/i').first().textContent();
    failures.push('DID NOT START: ' + msg.trim().slice(0, 120));
  }

  step('every tab draws, nav survives');
  // 2. Every tab draws, and the nav survives it. The nav went missing on a
  //    phone and nothing here noticed, because nothing here was a phone.
  for (const tab of TABS) {
    const btn = page.locator('nav button[data-scr="' + tab + '"]');
    if (!(await btn.count())) { failures.push('no nav button for ' + tab); continue; }
    await btn.click();
    await page.waitForTimeout(88);

    const screen = page.locator('#scr-' + tab);
    if (!(await screen.isVisible())) failures.push(tab + ': screen not visible');

    // The bar has to be ON the glass, not below it.
    const nav = await page.locator('nav').boundingBox();
    const vh = page.viewportSize().height;
    if (!nav) failures.push(tab + ': nav has no box');
    else if (nav.y + nav.height > vh + 2) {
      failures.push(tab + ': nav is off the bottom by '
        + Math.round(nav.y + nav.height - vh) + 'px');
    }

    // A screen that draws nothing is a screen that threw quietly.
    const text = (await screen.innerText()).trim();
    if (text.length < 12) failures.push(tab + ': screen is empty');
  }

  // 2b. The screens with no tab of their own. They are reached from a gear,
  //     a badge or a card, and NOTHING walked them — which is five of the
  //     thirteen, and exactly the five that need an admin or a second
  //     person, so they are also the five with the least evidence behind
  //     them. renderLibrary alone is 185 lines that nothing ever drew.
  for (const name of ['settings', 'diag', 'library', 'buddies']) {
    const drew = await page.evaluate(n => {
      /* global show */
      /* RENDER IT, don't just show it. This called show() alone and
         counted the screen's text — which included the header, so "‹ Home"
         and a title were enough to clear the 12-character bar and the check
         never looked at the content at all. Hiding a redundant back button
         dropped three screens under the bar and exposed it. */
      try {
        const draw = { settings: () => renderSettings(),
                       library: () => renderLibraryScreen(),
                       diag: () => renderDiag(),
                       buddies: () => renderBuddiesTab() }[n];
        if (draw) draw();
        show(n);
      } catch (e) { return 'threw: ' + e.message; }
      const scr = document.getElementById('scr-' + n);
      if (!scr) return 'no screen';
      if (!scr.classList.contains('on')) return 'did not open';
      return (scr.innerText || '').trim().length;
    }, name);
    await page.waitForTimeout(80);
    if (typeof drew === 'string') {
      failures.push(name + ': ' + drew);
    } else if (drew < 12) {
      failures.push(name + ': screen is empty');
    }
    const nav2 = await page.locator('nav').boundingBox();
    if (nav2 && nav2.y + nav2.height > page.viewportSize().height + 2) {
      failures.push(name + ': nav is off the bottom');
    }
  }

  step('the library is reached the way a person reaches it');
  // 2c. The loop above DRAWS the library, which proves it renders and says
  //     nothing about whether anybody can get to it. For a day its only door
  //     was a card inside Settings › Admin mode — a switch anybody may flip
  //     and therefore no guard at all — so the one screen here whose whole
  //     job is browsing was the hardest in the app to find (2026-10-27).
  //     Drawing a screen nobody can open is the fault a walk exists to catch,
  //     so the walk presses the button instead of calling the function.
  {
    await page.locator('nav button[data-scr="ref"]').click();
    await page.waitForTimeout(140);
    const door = page.locator('#scr-ref button',
      { hasText: /^Open the library$/ });
    if (!(await door.count())) {
      const saw = (await page.locator('#scr-ref button').allInnerTexts())
        .map(t => t.trim()).filter(Boolean).slice(0, 8);
      failures.push('no way into the library from Learn — saw ['
        + saw.join(' | ') + ']');
    } else {
      await door.first().click();
      await page.waitForTimeout(320);
      if (!(await page.locator('#scr-library').isVisible())) {
        failures.push('Open the library did not open the library');
      }
    }
  }
  await page.locator('nav button[data-scr="home"]').click();
  await page.waitForTimeout(80);

  step('the title you starred is the one that comes up');
  /* THE WHOLE OF THIS IS SCREEN CODE (rule 30): the star, the write, and
     the once-per-load jump to it. A missing control is not a bad mark, so
     the layout passes would be green with no star drawn at all - this
     presses the real button out of the DOM and reads what the card says
     afterwards. */
  {
    const out = await page.evaluate(async () => {
      const say = [];
      show('home');
      renderHome();
      /* THE CONTROL IS ONLY DRAWN WHERE THERE IS SOMEWHERE TO STEP, so the
         round is asked FIRST - reporting a missing star on a shelf that
         earns one title would be this step blaming the app for its own
         fixture. */
      const round = (L.shelfPortrait(S.catalog, S.bottles, S.favs, S.portAt,
        S.scores) || {}).portTitles || [];
      if (round.length < 2) return { skip: 'this shelf earns one title' };
      if (!document.querySelector('.portfav')) {
        return { say: ['no star is drawn beside the title'] };
      }
      /* STEP OFF THE ONE IT OPENED ON, so the title starred is not the one
         it would have shown anyway - which would pass with the whole
         feature removed. */
      const first = S.portAt;
      document.querySelector('.portnext').click();
      const want = (L.shelfPortrait(S.catalog, S.bottles, S.favs, S.portAt,
        S.scores) || {}).title;
      if (S.portAt === first) say.push('stepping did not move the card');
      document.querySelector('.portfav').click();
      if (S.portFav !== want) {
        say.push('pressing the star did not record ' + want);
      }
      if (document.querySelector('.portfav').dataset.on !== 'true') {
        say.push('the star does not show that this title is the favorite');
      }
      if (localStorage.getItem('kb.portFav') === null) {
        say.push('the favorite was not written to the disk');
      }
      /* THE DEFAULT. A page load starts somewhere else and must arrive on
         the favorite without anybody pressing anything. */
      S.portAt = first;
      PORT_HOMED = false;
      renderHome();
      const now = (L.shelfPortrait(S.catalog, S.bottles, S.favs, S.portAt,
        S.scores) || {}).title;
      if (now !== want) {
        say.push('a fresh load opened on ' + now + ', not on ' + want);
      }
      /* AND IT CAN BE PUT DOWN, by the same control. */
      document.querySelector('.portfav').click();
      if (S.portFav) say.push('a second press did not let the favorite go');
      if (document.querySelector('.portfav').dataset.on === 'true') {
        say.push('the star still reads as set after it was cleared');
      }
      return { say: say };
    });
    if (out.skip) { console.log('    (vacuous: ' + out.skip + ')'); }
    else { (out.say || []).forEach(t => failures.push(t)); }
  }

  step('shelf lists bottles, header lines up');
  // 3. The shelf actually lists bottles, and its header lines up with them.
  await page.locator('nav button[data-scr="shelf"]').click();
  await page.waitForTimeout(100);
  /* ONE GAP BETWEEN THE SUMMARY CARDS, and it is measured, not read. They
     stack inside #shelfList, which is also the hairline bottle-row
     container, so for a long time the only space between two cards was
     whatever margin each happened to carry: 27, 1, 1, 1, 27, 13 down one
     screen (BZ, 2026-10-03: "the gaps are inconsistent and these cards are
     all on the Shelf page"). Reading the stylesheet cannot catch it - the
     margins were corrected one at a time twice and the page still read
     wrong - because no single margin was the fault. This fails on the
     numbers DISAGREEING, not on any particular number, so a later design
     that wants a different gap is free to have one everywhere. */
  const cardGaps = await page.evaluate(() => {
    const host = document.querySelector('#shelfList .cards');
    if (!host) return null;
    const out = [];
    let prev = null;
    [...host.children].forEach(k => {
      const r = k.getBoundingClientRect();
      if (r.height <= 0) return;
      if (prev !== null) out.push(Math.round(r.top - prev));
      prev = r.bottom;
    });
    return out;
  });
  if (!cardGaps) failures.push('shelf: no card stack to measure');
  else if (cardGaps.length < 2) {
    failures.push('shelf: only ' + cardGaps.length + ' card gap to compare');
  } else if ([...new Set(cardGaps)].length > 1) {
    failures.push('shelf: the card gaps disagree - ' + cardGaps.join(', ') + 'px');
  }

  /* EVERY BOTTLE YOU OWN DRAWS A ROW (BZ, 2026-10-04: "inventory must be
     bulletproof"). This is the check that would have caught it: the engine
     was never wrong, the screen simply drew 308 rows for 351 products owned
     and nothing anywhere compared the two numbers. Measured on the screen,
     in a real browser, because that is where a bottle goes missing. */
  const unseen = await page.evaluate(() => {
    /* THE LIST VIEW IS THE ONLY ONE WITH ROWS, so the count has to be taken
       there - and the screen is put back exactly as it was found, because
       the step after this one looks for the type tiles and an earlier
       version of this check left the shelf in list mode and broke it. */
    const was = S.shelfSub;
    S.shelfSub = 'all';
    renderShelf();
    const rows = document.querySelectorAll('#shelfList > .item').length;
    const owned = Object.keys(L.ownedCounts(S.bottles)).length;
    const missing = L.ownedUnseen(S.catalog, S.bottles);
    S.shelfSub = was;
    renderShelf();
    return { rows: rows, owned: owned, missing: missing };
  });
  if (unseen.missing.length) {
    failures.push('shelf: ' + unseen.missing.length + ' product(s) owned and in no '
      + 'catalogue - ' + unseen.missing.slice(0, 3).join(', '));
  }
  if (unseen.owned && unseen.rows < unseen.owned) {
    failures.push('shelf: ' + unseen.owned + ' products owned but only '
      + unseen.rows + ' rows drawn');
  }

  /* AND EVERY FLIGHT POINTS AT SOMETHING REAL. A flight holds its bottles as
     keys in f.core[].k - cards[].bottle is only the printed fallback - so it
     was exposed to the fault that hid 43 bottles: a flight naming one of them
     would have called that bottle missing and sent him to buy a whisky he
     owns. 40 flights and 240 keyed pours on his shelf the night this was
     written, none of them dangling.

     NO FLIGHTS IS A FAILURE, not a pass. The walk loads his real flights; if
     that ever stopped, a check that found zero pours would stay green for
     ever and prove nothing. */
  const fl = await page.evaluate(() => {
    const flights = Object.values(S.customFlights || {});
    const bad = [];
    let keyed = 0;
    flights.forEach(f => {
      ((f && f.core) || []).forEach(pr => {
        /* A blend is mixed rather than taken off the shelf, so it has
           nothing to point at and nothing to check. */
        if (!pr || !pr.k) return;
        keyed++;
        if (!S.catalog[pr.k]) bad.push(pr.k);
      });
    });
    return { flights: flights.length, keyed: keyed, nbad: bad.length,
      sample: bad.slice(0, 3) };
  });
  if (!fl.flights || !fl.keyed) {
    failures.push('flights: nothing to check - ' + fl.flights + ' flight(s) and '
      + fl.keyed + ' keyed pour(s), so this check proves nothing');
  } else if (fl.nbad) {
    failures.push('flights: ' + fl.nbad + ' pour(s) name a bottle no catalogue '
      + 'has - ' + fl.sample.join(', '));
  }

  /* A DESIGNED FLIGHT CHECKS AGAIN BEFORE IT POURS. runFlightNow logged every
     core pour whose key was in the CATALOGUE, which is not the question -
     L.pourAvailable is - so a flight the Flights screen had just called short
     logged all its pours into the history, the levels and the evening shared
     onto a buddy's account. The gate and its two roads are SCREEN code, which
     the suite cannot see (rule 30), so only the walk can say whether pressing
     the thing does anything.

     IT SEALS A BOTTLE ITSELF, because the real shelf cannot show this: none of
     his 41 flights is short of a bottle he OWNS - the three that are short
     name bottles that have left. A shelf imported from a photograph is nothing
     but this case, since a photo import adds every bottle sealed.

     AND IT PUTS EVERYTHING BACK - the statuses, the history, the modal and the
     toast - because a step that changes what it measures cannot be trusted,
     and neither can the steps after it. */
  step('a flight checks again before it pours');
  const gate = await page.evaluate(() => {
    const ready = Object.values(S.customFlights || {})
      .filter(f => !flightShort(f).length
        && (f.core || []).some(p => L.pourKind(p) === 'shelf'));
    if (!ready.length) return { why: 'no ready flight holds a shelf pour' };
    const f = ready[0];
    const pour = (f.core || []).filter(p => L.pourKind(p) === 'shelf')[0];
    const was = S.bottles.filter(b => b.k === pour.k).map(b => [b, b.status]);
    if (!was.length) return { why: 'that flight names no bottle on the shelf' };
    const hist = S.history.length;
    const out = { ran: true, title: f.title };
    try {
      was.forEach(pair => { pair[0].status = 'sealed'; });
      out.shortWhenSealed = flightShort(f).length;
      runFlight(f, null);
      /* THE GATE, NOT ANY MODAL. With the gate taken out, confirmRun opens
         its own sheet for this flight's eight extensions - so "a modal is
         open" is true either way and the assertion could not fail. It reads
         the sheet's own words instead. */
      const sheet = document.querySelector('.modal, #modal');
      const said = (sheet && sheet.textContent) || '';
      out.gated = said.indexOf('To pour this you need') >= 0
        && said.indexOf('Pick another flight') >= 0;
      out.loggedWhileGated = S.history.length - hist;
      const open = [...document.querySelectorAll('button')]
        .filter(b => b.textContent === 'Open');
      out.openOffered = open.length;
      open.forEach(b => b.click());
      out.shortAfterOpening = flightShort(f).length;
    } finally {
      try { closeModal(); } catch (e) {}
      S.history.length = hist;
      was.forEach(pair => { pair[0].status = pair[1]; });
      const t = document.getElementById('toast');
      if (t) { t.classList.remove('on'); t.innerHTML = ''; }
      try { redrawShelfScreens(); } catch (e) {}
    }
    return out;
  });
  if (!gate.ran) {
    failures.push('flight gate: nothing to drive - ' + gate.why
      + ', so this check proves nothing');
  } else {
    if (gate.shortWhenSealed !== 1) {
      failures.push('flight gate: sealing one bottling left '
        + gate.shortWhenSealed + ' pours short, not 1 - the setup is wrong');
    }
    if (!gate.gated) {
      failures.push('flight gate: ' + gate.title
        + ' poured with a sealed core bottle and asked nothing');
    }
    if (gate.loggedWhileGated) {
      failures.push('flight gate: ' + gate.loggedWhileGated
        + ' entries logged while the flight was short');
    }
    if (!gate.openOffered) {
      failures.push('flight gate: a bottle on the shelf sealed, and no way '
        + 'to open it from the sheet');
    }
    if (gate.shortAfterOpening !== 0) {
      failures.push('flight gate: opening it left the flight short '
        + gate.shortAfterOpening);
    }
  }

  /* AND A BOTTLE SOMEBODY ELSE BROUGHT GETS THE EVENING POURED. The gate
     blocks a flight short of a bottle that is not on this shelf, which is
     right and was the whole of it: an evening where a guest brought one
     could not be logged as that flight at all. Driven on a flight that is
     REALLY short of a bottle he does not own - his shelf has them, so
     nothing is manufactured here - and every glass, the room and the
     history are put back afterwards.

     THE BROUGHT GLASS MUST NOT CARRY HIS KEY. That is the fault the whole
     gate exists for, one layer along: logging it as an ordinary pour would
     count a glass against a bottle this shelf has never held. It is written
     through the away door, so the row carries the NAME and no key. */
  step('a bottle somebody else brought still pours the flight');
  const bro = await page.evaluate(() => {
    const out = {};
    const hist = S.history.slice();
    const marks = JSON.parse(JSON.stringify(
      typeof FLIGHT_BROUGHT === 'undefined' ? {} : FLIGHT_BROUGHT));
    try {
      const f = Object.values(S.customFlights || {}).filter(x =>
        flightShort(x).some(m => !m.have))[0];
      if (!f) return { why: 'no flight is short of a bottle he does not own' };
      out.ran = true;
      out.title = f.title;
      out.shortBefore = flightShort(f).length;
      runFlight(f, null);
      const sheet = () => document.querySelector('.modal, #modal');
      const words = () => ((sheet() || {}).textContent) || '';
      out.gated = words().indexOf('To pour this you need') >= 0;
      /* Pressing every brought control the sheet offers, redrawing between
         each: the list is rebuilt on every press, so a handle kept from
         before one is a handle on a node that has left the page. */
      for (let i = 0; i < 8; i++) {
        const b = [...(sheet() || document).querySelectorAll('button')]
          .filter(x => x.textContent === 'Someone brought it')[0];
        if (!b) break;
        b.click();
      }
      /* WHAT THE SHEET ACTUALLY OFFERED, so a failure here names it
         instead of leaving the next reader to guess. */
      out.saw = [...(sheet() || document).querySelectorAll('button')]
        .map(x => x.textContent).slice(0, 12);
      out.sheets = document.querySelectorAll('.modal, #modal').length;
      out.blocking = flightBlocking(f).length;
      out.stillShort = flightShort(f).length;
      /* IT DOES NOT POUR ITSELF: the sheet must still be standing, with a
         press to make. A mark that ran the evening on its own would read as
         a pass here if this only checked the log afterwards. */
      /* THE GATE ITSELF IS STILL STANDING, not merely some sheet. Made to
         auto-proceed on a mark, this flight opens its CONFIRM sheet instead
         and writes nothing until Log it - so "a modal is open" and "nothing
         logged yet" were both still true and the rule went unproven. Its own
         words are what distinguish the two. */
      out.gateStands = words().indexOf('To pour this you need') >= 0;
      out.loggedBeforePress = S.history.length - hist.length;
      const go = [...(sheet() || document).querySelectorAll('button')]
        .filter(x => x.textContent === 'Pour')[0];
      out.offered = !!go;
      if (go) {
        go.click();
        /* The confirm sheet may follow it for extensions and guests; its
           own Log it is what writes the evening. */
        const log = [...(sheet() || document).querySelectorAll('button')]
          .filter(x => x.textContent === 'Log it')[0];
        if (log) log.click();
      }
      const made = S.history.slice(hist.length);
      out.logged = made.length;
      out.flights = made.filter(x => x.kind === 'flight').length;
      const pours = made.filter(x => x.kind === 'pour');
      out.pours = pours.length;
      out.away = pours.filter(x => !x.k && x.away).length;
      out.named = pours.filter(x => !x.k && x.away && x.fl === f.title).length;
      /* The key he does not own must appear on NO pour row. */
      const owe = flightShort(f).filter(m => !m.have).map(m => m.k);
      out.wrong = pours.filter(x => x.k && owe.indexOf(x.k) >= 0).length;
    } catch (e) { out.err = String((e && e.message) || e); }
    try { closeModal(); } catch (e2) { /* nothing */ }
    S.history.length = 0;
    hist.forEach(x => S.history.push(x));
    if (typeof FLIGHT_BROUGHT !== 'undefined') {
      Object.keys(FLIGHT_BROUGHT).forEach(k => { delete FLIGHT_BROUGHT[k]; });
      Object.keys(marks).forEach(k => { FLIGHT_BROUGHT[k] = marks[k]; });
    }
    const t = document.getElementById('toast');
    if (t) { t.classList.remove('on'); t.innerHTML = ''; }
    try { renderFlights(); renderHome(); renderPayline(); } catch (e3) { /* nothing */ }
    return out;
  });
  if (bro.err) {
    failures.push('brought: the step threw - ' + bro.err);
  } else if (!bro.ran) {
    failures.push('brought: proved nothing - ' + bro.why);
  } else {
    if (!bro.gated) {
      failures.push('brought: ' + bro.title + ' poured without the gate, so '
        + 'there was nothing to answer');
    }
    if (bro.blocking) {
      failures.push('brought: ' + bro.blocking + ' bottle(s) still block the '
        + 'flight after every brought control was pressed - the sheet ('
        + bro.sheets + ' in the page) offered [' + (bro.saw || []).join(' | ')
        + ']');
    }
    if (bro.stillShort !== bro.shortBefore) {
      failures.push('brought: marking a bottle brought changed what the '
        + 'flight is SHORT of (' + bro.shortBefore + ' to ' + bro.stillShort
        + ') - it is a fact about tonight, not about the shelf');
    }
    if (!bro.gateStands || bro.loggedBeforePress) {
      failures.push('brought: the mark carried the evening on by itself - '
        + 'the gate ' + (bro.gateStands ? 'stood' : 'closed') + ' and '
        + bro.loggedBeforePress + ' entries were logged before any press');
    }
    if (!bro.offered) {
      failures.push('brought: every glass accounted for and no way to pour it');
    }
    if (!bro.flights) {
      failures.push('brought: pressing Pour logged no flight');
    }
    if (!bro.away) {
      failures.push('brought: the glass was logged with a key, against a '
        + 'bottle this shelf has never held');
    }
    if (bro.away && !bro.named) {
      failures.push('brought: the brought glass does not point at the '
        + 'evening, so its row stands with no room and no place');
    }
    if (bro.wrong) {
      failures.push('brought: ' + bro.wrong + ' pour(s) carry the key of a '
        + 'bottle he does not own');
    }
  }

  const tiles = await page.locator('#shelfList .tile').count();
  if (!tiles) failures.push('shelf: no type tiles');
  else {
    await page.locator('#shelfList .tile').first().click();
    await page.waitForTimeout(100);
    const rows = await page.locator('#shelfList .item').count();
    if (rows < 2) failures.push('shelf: a type shows no rows');
    const head = await page.locator('.listhead').boundingBox();
    const row = await page.locator('#shelfList .item').first().boundingBox();
    if (head && row && Math.abs(head.x - row.x) > 2) {
      failures.push('shelf: header and rows are '
        + Math.round(Math.abs(head.x - row.x)) + 'px out of line');
    }
  }

  /* A GAP THE LIBRARY CAN ANSWER DRAWS ITS BOTTLES, and nothing in this
     project had ever opened that modal. Three builds shipped against it:
     the library rows were found and merged all along, and then
     verifyCandidates asked the service whether each was a real bottle,
     all five failed, and the screen read "could not be found as real
     bottles" over a shelf the device could already see.

     THE ASK CACHE IS POISONED ON PURPOSE, with an EMPTY answer, because
     that is the state a device reaches after one failed search and it is
     what made the fault permanent on his phone. The web is never reached,
     so this needs no service: a gap the library fills is exactly the case
     that must not go out at all. */
  step('a gap the library answers draws its bottles');
  {
    const shown = await page.evaluate(async () => {
      const axes = shelfAxesNow() || [];
      let ax = null, gp = null;
      axes.forEach(a => (a.gaps || []).forEach(x => {
        const plan = L.gapPlan(x, a, gapCtx());
        if (!gp && plan && plan.have >= 3) { ax = a; gp = x; }
      }));
      if (!gp) return { skip: 'no gap the library answers' };
      const g = { kind: 'axis', axis: ax.id, gap: gp.name,
        name: L.axisAsk(ax.id, gp.name), why: L.axisGapLine(gp) };
      const had = L.gapPlan(gp, ax, gapCtx()).have;
      CAND_CACHE['ask:' + g.name] = [];
      showCandidates(g);
      await new Promise(r => setTimeout(r, 1200));
      const host = document.querySelector('#modal') || document.body;
      const note = host.querySelector('.looknote');
      return { had: had, gap: g.name,
        msg: note ? note.textContent.trim() : '',
        rows: host.querySelectorAll('.recent .item .nm').length,
        text: host.textContent.replace(/\s+/g, ' ') };
    });
    if (shown.skip) {
      failures.push('the gap step proved nothing: ' + shown.skip);
    } else {
      if (/could not be found as real bottles/i.test(shown.text)) {
        failures.push('the library\'s own rows were dropped as not real: '
          + shown.msg);
      }
      if (/Nothing came back/i.test(shown.text)) {
        failures.push(shown.gap + ': the library holds ' + shown.had
          + ' for this gap and the screen says nothing came back');
      }
      if (!shown.rows) {
        failures.push(shown.gap + ': the library holds ' + shown.had
          + ' for this gap and no row was drawn (' + shown.msg + ')');
      }
    }
    await page.evaluate(() => closeModal && closeModal());
    await page.waitForTimeout(80);
  }

  /* A FILTERED SHELF HAS A WAY BACK, AND IT WORKS. Three times the back
     button went missing from a filtered list and three times it was fixed
     as a line. This drives the thing itself: turn a filter on through the
     UI, and the button must appear, and pressing it must actually return
     an unfiltered shelf. The arithmetic is asserted in the suite; only
     this can see whether the button is on the screen and does anything. */
  step('a filtered shelf can get back');
  await page.locator('nav button[data-scr="shelf"]').click();
  await page.waitForTimeout(100);
  {
    /* Every pill that narrows the list, including the two-state ones that
       were the fault: whichever of them this shelf actually offers. */
    /* The pills hide when there is nothing to filter TO, so the walk's
       shelf offered neither and the step could not drive the fault it
       exists for. One wish and one star, put in and taken out again. */
    await page.evaluate(() => {
      /* global S, save_, renderShelf, renderShelfFilters, L */
      S.wish = [{ name: 'A bottle somebody wants', added: '2026-01-01' }];
      const first = (S.bottles || [])[0];
      if (first) S.favs = Object.assign({}, S.favs, { [first.k]: 1 });
      save_(); renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(100);
    const pills = ['#favFilter', '#wishFilter'];
    let drove = 0;
    for (const sel of pills) {
      const pill = page.locator(sel);
      if (!(await pill.count()) || !(await pill.isVisible())) continue;
      drove++;
      await pill.click();
      await page.waitForTimeout(100);
      const back = page.locator('#scr-shelf .backbtn');
      const shown = (await back.count()) && await back.isVisible();
      if (!shown) {
        failures.push('shelf: ' + sel + ' filters the list and offers no '
          + 'way back');
      } else {
        await back.click();
        await page.waitForTimeout(100);
        const still = await page.evaluate(
          () => L.activeFacets(S.filters));
        if (still) {
          failures.push('shelf: back from ' + sel + ' left ' + still
            + ' filter(s) on, so it is still filtered');
        }
      }
      /* Leave it as it was found, whatever happened. */
      await page.evaluate(() => {
        L.clearFacets(S.filters);
        renderShelfFilters(); renderShelf();
      });
      await page.waitForTimeout(60);
    }
    if (!drove) {
      failures.push('shelf: neither the starred nor the Wanted pill was '
        + 'available to drive');
    }

    /* THE TWO ROUTES BZ ACTUALLY USES, which the pills above did not
       cover: "See the whole shelf as a list", and a type tile. Both set
       the sub-state and redraw the list without going through show(), so
       both had no back button while the pills had one - and every fix so
       far was to whichever route had been driven. */
    for (const route of ['whole shelf', 'a type tile']) {
      await page.evaluate(() => {
        S.shelfSub = null; L.clearFacets(S.filters);
        renderShelfFilters(); renderShelf();
      });
      await page.waitForTimeout(80);
      if (route === 'whole shelf') {
        const btn = page.locator('#shelfList button', { hasText: 'See the whole shelf' });
        if (!(await btn.count())) { failures.push('shelf: no "see the whole shelf" button'); continue; }
        await btn.first().click();
      } else {
        const tile = page.locator('#shelfList .tile');
        if (!(await tile.count())) { failures.push('shelf: no type tiles'); continue; }
        await tile.first().click();
      }
      await page.waitForTimeout(100);
      const back = page.locator('#scr-shelf .backbtn');
      if (!(await back.count()) || !(await back.isVisible())) {
        failures.push('shelf: ' + route + ' offers no way back');
        continue;
      }
      await back.click();
      await page.waitForTimeout(100);
      const narrowed = await page.evaluate(
        () => (S.shelfSub === 'all' || L.activeFacets(S.filters)) ? 1 : 0);
      if (narrowed) {
        failures.push('shelf: back from ' + route + ' left it narrowed');
      }
    }
    /* A CHART BAR LANDS IN THE TABLE, not in a pop-up. BZ: why do the
       charts render pop-ups and the books render tables, tables are
       better. Driven as a route he named: press a bar, expect the shelf
       narrowed and a way back, and no modal over the top of it. */
    await page.evaluate(() => {
      S.shelfSub = null; L.clearFacets(S.filters);
      renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(80);
    {
      const bar = page.locator('#shelfList .bar.tappable');
      if (!(await bar.count())) {
        failures.push('shelf: no chart bar to press');
      } else {
        await bar.first().click();
        await page.waitForTimeout(120);
        const overlayOn = await page.evaluate(() => {
          const o = document.getElementById('overlay');
          return o && o.classList.contains('on') ? 1 : 0;
        });
        if (overlayOn) failures.push('shelf: a chart bar still opens a pop-up');
        const narrowed = await page.evaluate(() => L.activeFacets(S.filters));
        if (!narrowed) failures.push('shelf: a chart bar did not narrow the shelf');
        const rows = await page.locator('#shelfList .item').count();
        if (!rows) failures.push('shelf: a chart bar narrowed to an empty table');
        const back = page.locator('#scr-shelf .backbtn');
        if (!(await back.count()) || !(await back.isVisible())) {
          failures.push('shelf: no way back from a chart bar');
        }
      }
    }

    /* A SEARCH NARROWS THE SHELF TOO. BZ: "Aberlour", 8 of 328, no back on
       mobile. The search box was never a filter, so the test for "am I
       somewhere" never knew about it - the fifth face of this bug. */
    await page.evaluate(() => {
      S.shelfSub = null; L.clearFacets(S.filters);
      renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(80);
    {
      const q = page.locator('#q');
      await q.fill('Aberlour');
      /* WAIT FOR THE THING, not for a guess at how long it takes. The
         search box is debounced, so a fixed pause is a bet on a number
         nobody measured - it was 350ms, survived being cut to 140, and
         failed. Waiting for the back button to appear is faster when the
         app is quick and correct when it is not, which a sleep is
         never both. */
      const back = page.locator('#scr-shelf .backbtn');
      await back.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
      if (!(await back.count()) || !(await back.isVisible())) {
        failures.push('shelf: a search narrows the list and offers no way back');
      } else {
        await back.click();
        await page.waitForTimeout(100);
        const still = await page.evaluate(() =>
          (document.getElementById('q').value || '').trim());
        if (still) {
          failures.push('shelf: back from a search left "' + still + '" in the box');
        }
      }
      await q.fill('');
      await page.waitForTimeout(80);
    }

    /* ONE BOX ON THE SHELF. v2.4.2 put an ask card with its own input
       directly under the search box - two identical-looking inputs a
       centimetre apart, both taking words about the shelf (NEXT-THREE #3).
       One box now: it searches locally, and offers the ask as a BUTTON only
       when what was typed reads as a question naming something the shelf
       knows. So: exactly one text input above the list; a question naming a
       house shows "Ask about ..."; a plain search shows nothing extra. */
    await page.evaluate(() => {
      S.shelfSub = null; L.clearFacets(S.filters);
      renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(80);
    {
      const inputs = await page.evaluate(() => {
        const list = document.getElementById('shelfList');
        return Array.from(document.querySelectorAll('#scr-shelf input'))
          .filter(i => /^(text|search)$/.test(i.type) && list
            && (i.compareDocumentPosition(list)
              & Node.DOCUMENT_POSITION_FOLLOWING)).length;
      });
      if (inputs !== 1) {
        failures.push('shelf: ' + inputs + ' text inputs above the list, want exactly one');
      }
      /* THE SHELF BOX SEARCHES; ASKING LIVES ON SHOP (BZ, 2026-09-15:
         Shelf searches, asking moves to Shop). A question typed here
         is searched, and no ask of any kind is offered on this screen. */
      const q = page.locator('#q');
      await q.fill('what am I missing from Aberlour');
      await page.waitForTimeout(400);
      if (await page.locator('#scr-shelf button',
          { hasText: /^(Ask about|Look further)/ }).count()) {
        failures.push('shelf: the search box offers an ask \u2014 asking moved to Shop');
      }
      await q.fill('');
      await page.waitForTimeout(80);
    }

    /* THE WANTED VIEW IS A ROUTE TOO, and it returns early out of
       renderShelf - which is how the fix that covered the other routes
       missed this one. BZ opened his wishlist and had no way back. */
    await page.evaluate(() => {
      S.shelfSub = null; L.clearFacets(S.filters);
      S.filters.wishOnly = true;
      renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(100);
    {
      const back = page.locator('#scr-shelf .backbtn');
      if (!(await back.count()) || !(await back.isVisible())) {
        failures.push('shelf: the Wanted view offers no way back');
      } else {
        await back.click();
        await page.waitForTimeout(100);
        const still = await page.evaluate(() => L.activeFacets(S.filters));
        if (still) failures.push('shelf: back from Wanted left it filtered');
      }
    }

    /* AND THE WISHLIST IS ON THE SHELF ITSELF, not only behind a filter
       pill that hides when the list is empty. BZ asked for it at the
       bottom of the shelf page twice. */
    await page.evaluate(() => {
      S.shelfSub = null; L.clearFacets(S.filters);
      renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(100);
    const wantCard = await page.locator('#shelfList', { hasText: 'What you are after' }).count();
    if (!wantCard) {
      failures.push('shelf: a wishlist with bottles on it does not appear '
        + 'on the shelf page');
    }

    /* Put the shelf back as it was found. */
    await page.evaluate(() => {
      S.wish = []; S.favs = {};
      L.clearFacets(S.filters);
      save_(); renderShelfFilters(); renderShelf();
    });
    await page.waitForTimeout(60);
  }

  /* SPIN IS CENTERED AND THE PICKER DOES NOT WRAP. BZ: not liking how spin
     is not centered, and I'm worried those pills will spill over and wrap.
     Driven with three buddies, which is where the old row of chips broke. */
  /* THE KEYBOARD IS NOT A SMALLER SCREEN. Kevrin's iPhone, photographed:
     tapping the search box on Shop put the nav bar in the MIDDLE of the
     page above a blank half-screen. visualViewport.height halves when the
     keyboard opens, the column was sized to it, and the bar sat at the
     bottom of that. Driven here by forcing the same numbers. */
  /* TWO CRASHES REACHED USERS AND NEITHER PATH WAS EXERCISED. The Shelf
     tools sheet is a modal; the invite branch only runs when the address
     carries one. Both are driven now. */
  step('shelf tools opens, and an invite link does not stop the load');
  await page.locator('nav button[data-scr="shelf"]').click();
  await page.waitForTimeout(80);
  {
    /* ONE GEAR, ON HOME (BZ, 2026-10-02: "we don't need the gears on multiple
       pages"). Asserted, because a control removed by hand comes back by hand. */
    const strays = await page.evaluate(() => {
      const ids = ['shelfGear', 'buddyGear'];
      return ids.filter(i => document.getElementById(i));
    });
    if (strays.length) {
      failures.push('shelf: a second gear is back: ' + strays.join(', '));
    }

    /* AND THE ROUTE A PERSON TAKES to the tools now: the Settings gear, then
       the Shelf tab. Named rather than positional - this step used to click the
       first button in the Shelf header, which became the add-bottle button the
       day the gear went, so it opened the add form and left a modal open that
       killed the next step. */
    await page.locator('nav button[data-scr="home"]').click();
    await page.waitForTimeout(80);

    /* HOME WAITS FOR THE LIBRARY, AND SAYS SO WHILE IT DOES.

       It was the one screen that did not wait, and it is the one that judges
       the shelf: 47 of a 94-bottle shelf are reachable only through the
       library, so the card drew a verdict on half a shelf and a different
       verdict a moment later. Two titles were offered where the shelf earns
       twelve. NOTHING COULD SEE IT - the suite cannot read a card, and the
       one shelf that never showed it is the one whose owner has the library
       in memory already from editing it.

       Drawn into a DETACHED box, so measuring it changes nothing on the
       screen, and the library and its marks are put back afterwards: a step
       that leaves app state behind cannot be trusted about what it measured,
       and neither can the steps after it. */
    const lib = await page.evaluate(() => {
      const had = LIB.products, hadUser = FB.user, hadText = LIB_TEXT;
      const hadAsked = LIB_ASKED, hadDone = LIB_DONE;
      const out = {};
      const draw = () => {
        const box = document.createElement('div');
        homePortrait(box);
        return { title: !!box.querySelector('.porttitle'),
                 waiting: /Reading the library/.test(box.textContent || '') };
      };
      try {
        FB.user = FB.user || { uid: 'walkuid', displayName: 'Walker' };
        /* NOTHING READ YET: the card must say it is reading rather than
           judge the part of the shelf the shipped catalogue covers. */
        LIB.products = null; LIB_DONE = false; LIB_ASKED = true;
        out.cold = draw();
        /* READ: the card itself. */
        LIB.products = had || { x: { name: 'X' } };
        LIB_DONE = true;
        out.warm = draw();
        /* AND THE CACHE SURVIVES A BOOT. Written as text and read back
           through the same decoder the account's copy goes through. */
        const text = JSON.stringify(LIB.products);
        libraryCacheWrite(text);
        out.stored = (localStorage.getItem('kb.lib') || '').length;
        LIB.products = null; LIB_TEXT = '';
        libraryCacheRead();
        out.restored = LIB.products ? Object.keys(LIB.products).length : 0;
      } catch (e) {
        out.err = String((e && e.message) || e);
      }
      LIB.products = had; FB.user = hadUser; LIB_TEXT = hadText;
      LIB_ASKED = hadAsked; LIB_DONE = hadDone;
      try { localStorage.removeItem('kb.lib'); } catch (e2) { /* nothing */ }
      return out;
    });
    if (lib.err) {
      failures.push('home: the portrait card threw while the library was '
        + 'being driven: ' + lib.err);
    } else {
      if (lib.cold.title || !lib.cold.waiting) {
        failures.push('home: with the library unread the portrait card draws '
          + (lib.cold.title ? 'a title anyway' : 'nothing that says why')
          + ' — it is judging the part of the shelf the app ships with');
      }
      if (!lib.warm.title || lib.warm.waiting) {
        failures.push('home: with the library read the portrait card still '
          + 'does not draw a title');
      }
      if (!(lib.stored > 0)) {
        failures.push('home: the library is not kept on the device, so every '
          + 'boot judges the shelf twice');
      }
      if (!(lib.restored > 0)) {
        failures.push('home: the kept library does not survive being read '
          + 'back (' + lib.restored + ' entries), so the cache is no cache');
      }
    }

    /* A NAME ON THE CARD IS A CONTROL, AND ONLY A BROWSER CAN PRESS IT.
       The other titles were labels, so the only way to reach one was the
       step, one place at a time, through a round fifteen long. The suite can
       prove the round is in order (§331d) and cannot prove a press reaches
       it - this is screen code, which 9,178 assertions do not see (rule 30).

       IT DRIVES THE REAL SCREEN rather than a detached box, because where
       the pill is reachable IS the thing being tested. S.portAt is put back
       afterwards: a step that leaves app state behind cannot be trusted
       about what it measured, and neither can the steps after it. */
    step('the portrait arrows shuttle both ways through the titles');
    const pills = await page.evaluate(() => {
      const had = LIB.products, hadDone = LIB_DONE, hadAsked = LIB_ASKED;
      const hadAt = S.portAt, hadUser = FB.user;
      const out = {};
      try {
        FB.user = FB.user || { uid: 'walkuid', displayName: 'Walker' };
        LIB.products = had || { x: { name: 'X' } };
        LIB_DONE = true; LIB_ASKED = true;
        S.portAt = 0;
        renderHome();
        const title = () => (document.querySelector('.porttitle')
          || {}).textContent;
        const nextBtn = () => document.querySelector('.portnav .portnext');
        const prevBtn = () => document.querySelector('.portnav .portprev');
        out.first = title();
        out.hasNext = !!nextBtn();
        out.hasPrev = !!prevBtn();
        /* THE ROW OF RUNNER-UP NAMES IS GONE, and this says so rather than
           leaving a selector that quietly matches nothing for ever. */
        out.alsoRow = document.querySelectorAll('.portalso').length;
        if (out.hasNext && out.hasPrev) {
          /* FORWARD, THEN BACK TO WHERE IT STARTED. A recycle could only go
             one way, so overshooting meant going round all fifteen; back is
             the whole reason for two arrows and is what has to be proved. */
          nextBtn().click();
          out.after1 = title();
          nextBtn().click();
          out.after2 = title();
          prevBtn().click();
          out.backTo = title();

          /* AND THEY DO NOT MOVE WHEN PRESSED. The control a person presses
             over and over on this card sat somewhere new after every press
             while it rode the wrapping names ("the recycle button jumps all
             around"). THE TITLES HAVE TO REALLY ROTATE OR THIS PROVES
             NOTHING: an arrow that stopped working would hold its place
             perfectly, so distinct titles are counted beside distinct spots
             and reported first. */
          const spots = [], seen = [];
          for (let i = 0; i < 6; i++) {
            const t2 = nextBtn();
            if (!t2) break;
            const b2 = t2.getBoundingClientRect();
            if (!b2.height) break;
            spots.push(Math.round(b2.left) + ',' + Math.round(b2.top));
            seen.push(title());
            t2.click();
          }
          out.took = spots.length;
          out.spots = spots.filter((v, j) => spots.indexOf(v) === j).length;
          out.turns = seen.filter((v, j) => seen.indexOf(v) === j).length;
        }
      } catch (e) { out.err = String((e && e.message) || e); }
      LIB.products = had; LIB_DONE = hadDone; LIB_ASKED = hadAsked;
      S.portAt = hadAt; FB.user = hadUser;
      try { renderHome(); } catch (e2) { /* nothing */ }
      return out;
    });
    if (pills.err) {
      failures.push('home: the portrait arrows threw - ' + pills.err);
    } else if (!pills.hasNext || !pills.hasPrev) {
      failures.push('home: the card draws '
        + (pills.hasNext ? '' : 'no forward arrow')
        + (!pills.hasNext && !pills.hasPrev ? ' and ' : '')
        + (pills.hasPrev ? '' : 'no back arrow')
        + ', so the other titles cannot be reached');
    } else {
      if (pills.alsoRow) {
        failures.push('home: the runner-up name row is drawn again - the '
          + 'arrows replaced it and it costs 53px at both widths');
      }
      if (pills.after1 === pills.first) {
        failures.push('home: the forward arrow changed nothing - the card '
          + 'still reads "' + pills.first + '"');
      }
      if (pills.after2 === pills.after1) {
        failures.push('home: the forward arrow stopped moving at "'
          + pills.after1 + '"');
      }
      if (pills.backTo !== pills.after1) {
        failures.push('home: the back arrow did not go back - after two '
          + 'forward it read "' + pills.after2 + '", and back gave "'
          + pills.backTo + '" where "' + pills.after1 + '" was expected');
      }
      if (!(pills.took >= 3)) {
        failures.push('home: the arrow was pressable ' + pills.took
          + ' time(s), which is too few to say whether it holds its place');
      } else if (pills.turns < pills.took) {
        failures.push('home: ' + pills.took + ' presses gave only '
          + pills.turns + ' distinct titles, so it is not rotating and the '
          + 'place check below proves nothing');
      } else if (pills.spots > 1) {
        failures.push('home: the arrow sat in ' + pills.spots + ' different '
          + 'places over ' + pills.took + ' presses - it is the control '
          + 'pressed most often on this card and it must not move under '
          + 'the thumb that is pressing it');
      }
    }

    /* THE DOT ON THE GEAR COUNTS ONE POPULATION: what arrived on YOUR shelf
       since you last opened the tools. A second count stood beside it over
       the SHARED library, which only an admin may write and which nothing in
       this app has acted on since the admin split - so it lit on every
       installed copy, for work the person could not do, and it never went
       out because it had no "since you last looked" gate. Nothing could see
       it: the suite cannot read a class on a button, and shelfTodo answers 0
       on BZ's real shelf, which is exactly the state in which the fallback
       was the only thing talking. So the step says what the dot MUST agree
       with rather than what it happens to show. Put the fallback back and
       this goes red. */
    const dot = await page.evaluate(() => {
      S.toolsSeen = Date.now();
      shelfGearDot();
      const g = document.getElementById('settingsBtn');
      return { lit: !!(g && g.classList.contains('hasnews')),
               todo: L.shelfTodo(S.catalog, S.bottles, S.noteLedger,
                 S.toolsSeen, L.todayISO(), LIB.products || null),
               title: g ? g.title : '?' };
    });
    if (dot.todo === 0 && dot.lit) {
      failures.push('home: the Settings gear carries a dot with nothing on '
        + 'this shelf waiting for the tools (shelfTodo 0, title "'
        + dot.title + '") — it is counting something the person cannot act on');
    } else if (dot.todo > 0 && !dot.lit) {
      failures.push('home: ' + dot.todo + ' waiting in the shelf tools and '
        + 'the gear shows no dot');
    }

    const gear = page.locator('#settingsBtn');
    if (await gear.count()) {
      await gear.click();
      await page.waitForTimeout(120);
      const tab = page.locator('#settingsBody [role="tab"]',
        { hasText: 'Shelf' }).first();
      if (await tab.count()) {
        await tab.click();
      } else {
        await page.evaluate(() => goToSettingsTab('shelf'));
      }
      await page.waitForTimeout(160);
      /* THE TOOLS ARE A TAB OF SETTINGS NOW, not a sheet, so the gear
         navigates and this asks where it landed. The overlay test it used to
         make reported "the gear opened nothing", which was true and no longer
         a fault (BZ, 2026-10-01: one place for settings). */
      const where = await page.evaluate(() => {
        const scr = document.querySelector('.screen.on');
        const body = document.getElementById('settingsBody');
        const lbl = body ? [...body.querySelectorAll('.portlabel, h3')]
          .map(e => e.textContent.trim()) : [];
        return { on: (scr && scr.id) || '?', tab: S.settingsTab,
                 manage: lbl.indexOf('Your data and the library') };
      });
      if (where.on !== 'scr-settings') {
        failures.push('shelf: settings landed on ' + where.on
          + ', not the settings screen');
      }
      if (where.tab !== 'shelf') {
        failures.push('shelf: the gear opened the ' + where.tab
          + ' tab, not Shelf');
      }
      if (where.manage < 0) {
        failures.push('shelf: the Shelf tab drew no data card, so the '
          + 'gear reached the page and not the tools');
      }
      const threw = await page.evaluate(() =>
        (window.APPLOG || []).filter(l => /threw on/.test(l)).length);
      if (threw) failures.push('shelf: opening the tools threw');
    }
    /* The invite branch: it read a variable that does not exist in its
       scope, so a user who followed a link never loaded their shelf. */
    const bad = await page.evaluate(() => {
      try {
        const me = (window.FB && FB.user || {}).uid;
        const inviter = L.buddyFromUrl('https://x/#buddy=SOMEBODYELSE');
        return (inviter && me && inviter !== me) ? 0 : 0;
      } catch (e) { return e.message; }
    });
    if (bad) failures.push('shelf: the invite branch throws: ' + bad);
  }

  /* A RETIRED BOTTLE IS NOT ON THE LIST OF WHAT YOU HAVE. BZ's screenshot:
     "Bottle 3 of 3 · Gone" with a Retire button, above a section listing
     that same bottle as gifted. The list filtered by key alone. */
  step('a stated cask names its colour, a type says it is only typical');
  {
    const hue = await page.evaluate(() => {
      const out = {};
      const keys = Object.keys(S.catalog);
      const at = f => keys.filter(k => S.catalog[k] && f(S.catalog[k]))[0];
      const from = k => (L.liquidColour(S.catalog[k]) || {}).from;
      /* THREE BOTTLINGS, BECAUSE THERE ARE THREE ANSWERS NOW. A stated cask
         is read off the label; a bottling that records none takes the barrel
         its type is aged in and has to SAY so; and a spirit the table does
         not cover gets nothing at all. */
      const withCask = at(p => (L.liquidColour(p) || {}).from === 'cask');
      const byType = at(p => !p.fin && (L.liquidColour(p) || {}).from === 'type');
      const neither = at(p => !L.liquidColour(p));
      if (!withCask || !byType || !neither) return null;
      /* THE COLOUR MOVED OUT OF THE CASK ROW and into the fact boxes, where
         it sits beside the type and the proof - it is drawn for a bottling
         with no cask at all, so the cask row was never its home. .huebox is
         named for the thing rather than for the grid track it takes. */
      const read = () => {
        const row = document.querySelector('#detailBody .huebox');
        const chip = row ? row.querySelector('.huechip') : null;
        return { words: row ? row.textContent.toLowerCase() : '', chip: chip,
          drawn: !!chip };
      };
      showBottle(withCask);
      let r = read();
      out.caskDrawn = r.drawn;
      /* THE NAME IS THE POINT. A swatch on its own is the mark that could
         not be read on a shelf row; the word beside it is what makes the
         bottle page the place for it. */
      out.caskNamed = r.words
        .indexOf(L.liquidColour(S.catalog[withCask]).name) >= 0;
      out.caskFilled = r.drawn
        && getComputedStyle(r.chip).backgroundColor !== 'rgba(0, 0, 0, 0)';
      /* AND THE SHAPE IS WHAT A READER MAKES OUT, so the border is the one
         thing here held to a colour: the fill is the whisky's own and the
         palest stops can never clear a ratio against paper. */
      out.caskBounded = r.drawn
        && getComputedStyle(r.chip).borderTopWidth !== '0px'
        && getComputedStyle(r.chip).borderTopStyle !== 'none';
      /* A READ COLOUR MUST NOT HEDGE. The qualifier is what separates the
         two roads, so a cask colour carrying it is the claim collapsing. */
      out.caskPlain = r.words.indexOf('typical of') < 0;
      showBottle(byType);
      r = read();
      out.typeDrawn = r.drawn;
      out.typeSaid = r.words.indexOf('typical of') >= 0;
      /* AND IT MUST NOT CLAIM A LABEL IT NEVER READ. Those words belong to a
         stated cask and the block prints them for one. */
      /* ANYWHERE ON THE PAGE, not just in the cask block: a bottling with no
         cask draws no cask block at all, so reading one would be a check that
         cannot fail. */
      out.typeQuiet = (document.querySelector('#detailBody')
        || { textContent: '' }).textContent.indexOf('read from the label') < 0;
      showBottle(neither);
      out.neitherQuiet = !document.querySelector('#detailBody .huechip');
      return out;
    });
    if (hue) {
      if (!hue.caskDrawn) {
        failures.push('cask: a bottling whose cask is known draws no colour');
      }
      if (!hue.caskNamed) {
        failures.push('cask: the colour is drawn and NOT named, which is the '
          + 'one thing a shelf row could not do either');
      }
      if (!hue.caskFilled) {
        failures.push('cask: the swatch carries no colour of its own');
      }
      if (!hue.caskBounded) {
        failures.push('cask: the swatch has no border, so its shape rests on '
          + 'a fill that may be the colour of the card behind it');
      }
      if (!hue.caskPlain) {
        failures.push('cask: a colour read off a stated cask calls itself '
          + 'typical, so nothing on the page tells the two roads apart');
      }
      if (!hue.typeDrawn) {
        failures.push('cask: a bottling that records no cask draws nothing, '
          + 'though its type says what barrel it was aged in');
      }
      if (!hue.typeSaid) {
        failures.push('cask: a colour taken from the type does not say so, '
          + 'which prints a guess as a fact');
      }
      if (!hue.typeQuiet) {
        failures.push('cask: a bottling with no cask says its colour was '
          + 'read from the label');
      }
      if (!hue.neitherQuiet) {
        failures.push('cask: a spirit the type table does not cover is given '
          + 'a colour anyway');
      }
    } else {
      failures.push('cask: no catalogue pair to compare, so this checked '
        + 'nothing');
    }
  }

  step('a bottle that has left is not still on the shelf');
  {
    const seen = await page.evaluate(() => {
      const k = (S.bottles[0] || {}).k;
      if (!k) return null;
      /* Give this whisky a second bottle and retire it. */
      const gone = L.newBottle(S.bottles, k, 'open', null);
      gone.status = 'gone'; gone.exit = 'gifted'; gone.exitTo = 'Somebody';
      gone.exitDate = '2026-09-10';
      S.bottles.push(gone);
      showBottle(k);
      const txt = document.getElementById('detailBody').textContent;
      S.bottles = S.bottles.filter(b => b.id !== gone.id);
      return { listed: /\u00b7 Gone/.test(txt),
               said: /Gifted to Somebody/.test(txt) };
    });
    if (seen) {
      if (seen.listed) {
        failures.push('bottle: a retired bottle is still listed as one you have');
      }
      if (!seen.said) {
        failures.push('bottle: a retired bottle is not accounted for at all');
      }
    }
  }

  /* A BOTTLE'S ROW ASKS TWO THINGS AND THEY ARE NOT THE SAME THING. Sealed
     to Open to Finished is a LIFECYCLE and the slider says where this
     bottle is along it; do not open is a LOCK on a sealed bottle, not a
     fourth stop on that road. Drawn as four chips they read as four of a
     kind and filled the page.

     THIS STEP EXISTS BECAUSE 299 LAYOUT CHECKS PASSED WITH THE CONTROL
     DRAWN NOWHERE AT ALL, back when it was a chip row: every check here
     measures what IS on a screen, not what should be. Driving it is the
     assertion - the slider has to be there to move, has to sit at the
     stage the bottle is at, and has to write; and the lock has to appear
     on EVERY row - the rows have to read alike - and has to be dead on an
     open one, which is the whole of the distinction. */
  step('a bottle\u2019s row is a lifecycle slider and a lock, and both work');
  {
    const seen = await page.evaluate(() => {
      const k = (S.bottles[0] || {}).k;
      if (!k) return null;
      const b = L.myBottles(k, S.bottles)[0];
      if (!b) return null;
      const was = b.status;
      b.status = 'sealed';
      showBottle(k);
      const row = document.querySelector('#detailBody .instrow');
      if (!row) return { drawn: false };
      const rail = row.querySelector('.stagerail');
      const stops = [...row.querySelectorAll('.stagestop')]
        .map(x => x.textContent);
      if (!rail) { b.status = was; showBottle(k); return { drawn: false }; }
      const lockOnSealed = !!row.querySelector('.lock');
      const liveOnSealed = !!(row.querySelector('.lock')
        && !row.querySelector('.lock').disabled);
      const satAt = rail.value;
      /* MOVE IT ONE STOP, to Open. */
      rail.value = '1';
      rail.dispatchEvent(new Event('change', { bubbles: true }));
      const now = (L.myBottles(k, S.bottles)[0] || {}).status;
      /* AND THE LOCK MUST BE GONE, because an open bottle cannot be told
         not to be opened. */
      const open2 = document.querySelector('#detailBody .instrow');
      const lockOnOpen = !!(open2 && open2.querySelector('.lock'));
      const liveOnOpen = !!(open2 && open2.querySelector('.lock')
        && !open2.querySelector('.lock').disabled);
      b.status = was;
      showBottle(k);
      return { drawn: true, stops: stops, satAt: satAt, now: now,
               lockOnSealed: lockOnSealed, lockOnOpen: lockOnOpen,
               liveOnSealed: liveOnSealed, liveOnOpen: liveOnOpen };
    });
    if (seen) {
      if (!seen.drawn) {
        failures.push('bottle: the stage slider is not drawn at all');
      } else {
        if (seen.stops.join() !== 'Sealed,Open,Finished') {
          failures.push('bottle: the stage stops read ' + seen.stops.join('/')
            + ', not the one road a bottle travels');
        }
        if (seen.satAt !== '0') {
          failures.push('bottle: a sealed bottle sits at stop ' + seen.satAt
            + ', not at Sealed');
        }
        if (seen.now !== 'open') {
          failures.push('bottle: moving the slider to Open left the bottle '
            + seen.now);
        }
        if (!seen.lockOnSealed || !seen.liveOnSealed) {
          failures.push('bottle: a sealed bottle offers no working '
            + 'do-not-open lock');
        }
        /* DRAWN ON BOTH, so the rows read alike - and DEAD on the open one,
           because that is a thing which cannot be said about it. */
        if (!seen.lockOnOpen) {
          failures.push('bottle: an open bottle draws no lock at all, so two '
            + 'bottles of one bottling draw two different shapes of row');
        }
        if (seen.liveOnOpen) {
          failures.push('bottle: an OPEN bottle offers a LIVE do-not-open '
            + 'lock, which is a thing that cannot be said about it');
        }
      }
    }
  }

  /* TASTE HAS THREE STATES AND SHOWS ONE. BZ: mimic shop and flights and
     put the rest behind one of the three except recap. A chip that leaves
     two panels open is the fault this replaced - recent pours was visible
     whatever you picked, and pushed the machine off a phone. */
  step('taste shows one thing at a time');
  await page.locator('nav button[data-scr="pour"]').click();
  await page.waitForTimeout(120);
  {
    /* READ BY POSITION AND NAMED BY TITLE. One of the five carries a MARK
       rather than its word, so a step that found its chip by text content
       could not press it and reported it as showing no panel - which is a
       check failing on its own driving. */
    const chips = await page.evaluate(() => Array.prototype.slice.call(
      document.querySelectorAll('#pourWhere button'))
      .map(c => (c.title || c.textContent).trim()));
    if (chips.length !== 5) {
      failures.push('taste: ' + chips.length + ' chips, expected 5 ('
        + chips.join(',') + ')');
    }
    for (let ci = 0; ci < chips.length; ci++) {
      const label = chips[ci];
      await page.locator('#pourWhere button').nth(ci).click();
      await page.waitForTimeout(80);
      /* recapBody counts: it shows WITH history and must not be on screen
         beside the machine, which is the whole point of moving it. */
      const open = await page.evaluate(() => ['pourHome', 'awayBody',
        'histBody', 'recapBody', 'guestBody', 'lineupBody']
        .filter(id => {
          const e = document.getElementById(id);
          return e && !e.hidden;
        }));
      const want = label === 'History' ? 2 : 1;   // history shows the recap too
      // guestBody is a panel like the others and must obey the same rule.
      if (open.length !== want) {
        failures.push('taste: "' + label + '" shows ' + open.length
          + ' panel(s), expected ' + want + ' (' + open.join(',') + ')');
      }
      if (label !== 'History' && open.indexOf('recapBody') >= 0) {
        failures.push('taste: the recap is on screen under "' + label + '"');
      }
    }
    await page.locator('#pourWhere button', { hasText: 'At home' }).first().click();
    await page.waitForTimeout(80);
  }

  /* THE ADMIN SCREEN DRAWS EVERY CARD, and the Everybody card was left as
     a bare heading for a whole build because the directory arrives as an
     object and L.adminPeople takes rows. It threw inside a .then, so the
     screen looked fine and one card was silently empty. */
  step('running this fills every card it draws');
  {
    const bad = await page.evaluate(() => {
      S.log = Array.from({ length: 60 }, (_, i) => ({ at: Date.now(), t: 'l' + i }));
      S.admin = true; renderDiag(); show('diag');
      const kids = [...document.getElementById('diagBody').children];
      const rowAt = kids.findIndex(k => k.className === 'lookrow');
      const logAt = kids.findIndex(k => k.querySelector('summary'));
      const out = [];
      /* The log's own buttons belong above the log, not under 600 lines
         of it - the Copy button exists to save reading them. */
      if (rowAt < 0) out.push('no log button row');
      else if (logAt >= 0 && rowAt > logAt) out.push('log buttons are below the log');
      /* THREE, AND THEY ARE BUTTONS. It counted four chips, which was
         right when Measure the tab bar was one of them and they were all
         styled as chips. Measure went — every boot already logs the nav —
         and the rest became btn btn-sm like every other control that DOES
         something, since a chip in this app is for picking one of a set.
         The thing being guarded has not changed: the log's own buttons
         sit together, above the log rather than under six hundred lines
         of it, because Copy exists to save reading them. */
      const rowBtns = rowAt >= 0
        ? kids[rowAt].querySelectorAll('button').length : 0;
      if (rowAt >= 0 && rowBtns !== 3) {
        out.push('log buttons scattered: ' + rowBtns + ' in the row');
      }
      if (rowAt >= 0 && kids[rowAt].querySelectorAll('.chip').length) {
        out.push('a log button is styled as a chip, which is for picking');
      }
      /* A card with a heading and nothing else is the shape the crash
         left behind. */
      kids.filter(k => k.classList.contains('sheet')).forEach(k => {
        if (k.children.length === 1 && k.querySelector('h3')) {
          out.push('empty card: ' + k.querySelector('h3').textContent);
        }
      });
      return out;
    });
    await page.waitForTimeout(200);
    bad.forEach(x => failures.push('running this: ' + x));
  }

  /* THE GUEST LADDER, DRIVEN. BZ: when I have a visitor it is hard
     deciding what to pour them. Name a bottle, walk the four rungs, and
     every one must offer something pourable off HIS shelf. */
  /* A POUR FOR A GUEST IS SCREEN CODE, so no assertion can reach it: the
     suite loads the engine only. Mutating pourNow to drop the guest key
     left all 8,624 assertions green, which is rule 30 exactly - this step
     is the guard. It drives the real control: add a guest, pick them, pour
     something, and read what the log says it was for. */
  step('a pour for a guest says who it was for');
  {
    /* WHAT THIS STEP IS ABOUT TO CHANGE, so it can be put back. This step
       adds a guest and logs a pour, and both live in S - which every later
       step reads. Left behind, they broke the Cooper step 4,000 lines down
       and the tap check thirteen steps down, and each reported the fault as
       its own. A step that changes what a later step measures is a step
       that reports somebody else's fault. */
    const before = await page.evaluate(() => JSON.stringify(
      { guests: S.guests, history: S.history }));

    await page.locator('nav button[data-scr="pour"]').click();
    await page.waitForTimeout(100);
    await page.locator('#pourWhere button', { hasText: 'With a guest' }).click();
    await page.waitForTimeout(120);

    const sel = page.locator('#guestWho .guestsel');
    if (!await sel.count()) {
      failures.push('guest: there is no way to say who is here');
    } else {
      const first = (await sel.textContent() || '').trim();
      /* ASKED OF THE ENGINE, not spelt here. This word was renamed and the
         walk was the only thing that noticed, in a browser, 109 seconds in -
         twice now, the second time when the unanswered state stopped sharing
         a word with the spin picker's choice to pour alone. */
      const solo = await page.evaluate(() => L.NOBODY_SAY);
      if (first !== solo) {
        failures.push('guest: the who control opens at "' + first + '"');
      }
      /* THE SAME WIDTH WHATEVER THE NAME. The match row taught this: six
         names wrapped it and pushed the list off a phone. */
      const w0 = Math.round((await sel.boundingBox()).width);
      await sel.click();
      await page.waitForTimeout(120);
      await page.locator('.modal button', { hasText: 'Someone new' }).click();
      await page.waitForTimeout(150);
      await page.locator('.modal input').fill('Ren Takeda');
      await page.locator('.modal button', { hasText: 'Add them' }).click();
      await page.waitForTimeout(200);

      const now = (await sel.textContent() || '').trim();
      if (now !== 'Ren Takeda') {
        failures.push('guest: picking a guest left the control saying "'
          + now + '"');
      }
      const w1 = Math.round((await sel.boundingBox()).width);
      if (w1 !== w0) {
        failures.push('guest: the who control changed width with a name in '
          + 'it (' + w0 + ' to ' + w1 + ')');
      }
      /* NOTHING POURED FOR THEM YET, and the screen has to say so rather
         than printing an empty line or a count of nothing. */
      const said = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#guestBody .src')];
        return rows.map(r => r.textContent.trim())
          .filter(t => /poured for them|Has had/.test(t))[0] || '';
      });
      if (!said) failures.push('guest: the card says nothing about what '
        + 'they have had');

      /* THE TASTE ROAD IS NO LONGER THE ONE THE SCREEN OPENS ON. Since the
         pick road was added the first box on this screen searches your own
         shelf, so a step that typed into "the input" was asking the wrong
         question of the right element - which is how a guard dies when the
         code moves under it. */
      await page.getByRole('button', { name: 'Ask what they like' }).click();
      await page.waitForTimeout(160);
      // Now pour something to them, through the real list.
      await page.locator('#guestBody input').fill('Lagavulin');
      await page.waitForTimeout(180);
      if (await page.locator('#guestBody .recent .item').count()) {
        await page.locator('#guestBody .recent .item').first().click();
        await page.waitForTimeout(160);
        const rows = page.locator('#guestBody .scrollbox .item');
        if (!await rows.count()) {
          failures.push('guest: nothing to pour after naming a bottle');
        } else {
          await rows.first().click();
          await page.waitForTimeout(260);
          /* THE LOG IS THE PROOF. Not the toast, which says what the screen
             believes; the log row is what was written down. */
          const forWho = await page.evaluate(() => {
            /* `S` IS A TOP-LEVEL const AND NOT ON window, so a
               `window.S &&` guard reads undefined and the probe answers
               "nobody" however well the app behaved. The bare identifier is
               what every other step here uses. */
            const g = S.guests || {};
            const key = Object.keys(g).filter(k => g[k].name === 'Ren Takeda')[0];
            const h = (S.history || [])
              .filter(x => x.kind === 'pour' && (x.g || []).indexOf(key) >= 0);
            const rows = L.historyRows(S.history, S.catalog, [], 'pour', g);
            return { logged: h.length,
                     said: (rows.filter(r => r.guest)[0] || {}).guest || '' };
          });
          if (!forWho.logged) {
            failures.push('guest: a pour for a guest was logged against '
              + 'nobody');
          }
          if (forWho.said !== 'Ren Takeda') {
            failures.push('guest: the log says it was poured for "'
              + forWho.said + '"');
          }
          /* AND THE SCREEN SAYS IT NEXT TIME. The one line worth having. */
          const again = await page.evaluate(() => {
            const rows = [...document.querySelectorAll('#guestBody .src')];
            return rows.map(r => r.textContent.trim())
              .filter(t => /has had this one/.test(t)).length;
          });
          if (!again) {
            failures.push('guest: a bottle they have had says nothing on '
              + 'the list');
          }
        }
      }
      /* THE PICK ROAD: the door that did not exist until 2026-12-06. The
         screen only had the taste road, so the only way to a bottle already
         chosen was to search for it and hope - which L.seedOwned got wrong
         for 94 of 356 owned products. This drives the door itself.

         IT PUTS BACK WHAT IT CHANGES, because it seals a bottle and pours
         one, and a step that leaves app state behind reports a later step's
         measurement as its own fault. */
      const pick = await page.evaluate(() => {
        /* THE TOAST FROM THE POUR ABOVE COVERS THIS ROAD'S CHIP. A pour
           raises a toast carrying an Undo, a toast is only ever emptied by
           the next one, and the tidy-up at the end of this step had not run
           yet - so the first click here timed out against an element that
           was present, found and unclickable. The lesson the other way
           round: a step that leaves state behind breaks the step after it. */
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        const was = { hist: JSON.parse(JSON.stringify(S.history || [])),
          bottles: JSON.parse(JSON.stringify(S.bottles || [])),
          road: GUEST.road, find: GUEST.find, ownType: GUEST.ownType,
          seed: GUEST.seed };
        /* A SEALED BOTTLE OF ITS OWN, because this shelf has none that are
           sealed-only - all fifteen are second bottles of something open -
           while a shelf imported from a photograph is nothing but this case. */
        const open = (S.bottles || []).filter(b => L.isOpen(b))[0];
        const sealedKey = open && open.k;
        (S.bottles || []).forEach(b => {
          if (b.k === sealedKey) b.status = 'sealed';
        });
        return { was: was, sealedKey: sealedKey,
          owned: guestShelf(true).length };
      });
      if (!pick.sealedKey) {
        failures.push('guest: no open bottle to seal, so the pick road '
          + 'cannot be driven at all');
      } else {
        await page.getByRole('button', { name: 'Pick a bottle' }).click();
        await page.waitForTimeout(200);
        const chips = page.locator('#guestBody .chiprow').last()
          .locator('.chip');
        const nChips = await chips.count();
        if (nChips < 2) {
          failures.push('guest: the pick road offers ' + nChips + ' type(s) '
            + 'to open, over ' + pick.owned + ' owned bottles');
        }
        /* A GROUP OPENS ITS VALUES: nothing is listed until a type is
           opened, or 356 bottles land on the screen at once. */
        const before = await page.locator('#guestBody .recent .item').count();
        if (before) {
          failures.push('guest: the pick road listed ' + before + ' bottle(s) '
            + 'before a type was opened');
        }
        await chips.first().click();
        await page.waitForTimeout(220);
        const rows = page.locator('#guestBody .recent .item');
        if (!await rows.count()) {
          failures.push('guest: opening a type on the pick road listed '
            + 'nothing');
        }
        /* THE SEALED ONE IS OFFERED AND SAYS SO. The ladder refuses a sealed
           bottle; this list offers it with the sentence on the row.

           FOUND BY THE NAME, NOT BY OPENING A TYPE AND HOPING. The first
           draft of this read whatever the first type chip happened to list
           and judged the sentence only `if (shown)` - and the sealed bottle
           is almost never in that type, so a mutant that dropped the
           sentence altogether SURVIVED. A guard conditioned on a fixture
           coincidence is a guard that cannot fail. The box searches every
           type, so the row is always there to measure, and a row that is
           not there now fails out loud. */
        const sealedName = await page.evaluate(k =>
          (S.catalog[k] || {}).name || '', pick.sealedKey);
        await page.locator('#guestBody input').fill(sealedName);
        await page.waitForTimeout(240);
        const seal = await page.evaluate(nm => {
          const hit = [...document.querySelectorAll('#guestBody .recent .item')]
            .filter(it => it.textContent.indexOf(nm) >= 0)[0];
          return { shown: !!hit,
            says: hit ? /pouring it is your call/.test(hit.textContent) : false };
        }, sealedName);
        if (!seal.shown) {
          failures.push('guest: searching the pick road for "' + sealedName
            + '" - a bottle this step sealed and you own - found no row, so '
            + 'the sealed sentence was measured on nothing');
        } else if (!seal.says) {
          failures.push('guest: the pick road offers the sealed "' + sealedName
            + '" without saying pouring it is your call');
        }
        /* AND AN OPEN ONE DOES NOT SAY IT, or the sentence is just furniture
           on every row and says nothing about being sealed. */
        const openName = await page.evaluate(k => {
          const p = guestShelf(true).filter(x =>
            x.k !== k && L.pourable(x.k, S.bottles) !== false)[0];
          return (p && p.name) || '';
        }, pick.sealedKey);
        if (openName) {
          await page.locator('#guestBody input').fill(openName);
          await page.waitForTimeout(240);
          const shut = await page.evaluate(nm => {
            const hit = [...document.querySelectorAll('#guestBody .recent .item')]
              .filter(it => it.textContent.indexOf(nm) >= 0)[0];
            return hit ? /pouring it is your call/.test(hit.textContent) : null;
          }, openName);
          if (shut === true) {
            failures.push('guest: the pick road calls the open "' + openName
              + '" sealed');
          }
        }
        /* BACK TO THE TYPE LIST FOR THE POUR BELOW, by emptying the box and
           nothing else. Clicking the chip again TOGGLES the type shut - the
           open type is remembered across a redraw, so the second click
           closed it, left no rows, and timed out the pour on a clean run. */
        await page.locator('#guestBody input').fill('');
        await page.waitForTimeout(240);
        if (!await rows.count()) {
          failures.push('guest: clearing the pick road box lost the open '
            + 'type, so there was nothing left to pour');
        }
        /* AND A TAP POURS IT TO THE GUEST. Read off the entry the click made,
           which for pourNow is the LAST one - a filter over the whole log
           cannot prove what one click did. */
        await rows.first().click();
        await page.waitForTimeout(280);
        const pour = await page.evaluate(() => {
          const last = (S.history || [])[(S.history || []).length - 1] || {};
          const g = S.guests || {};
          const key = Object.keys(g).filter(k => g[k].name === 'Ren Takeda')[0];
          return { kind: last.kind, forThem: (last.g || []).indexOf(key) >= 0 };
        });
        if (pour.kind !== 'pour') {
          failures.push('guest: a tap on the pick road logged "' + pour.kind
            + '" rather than a pour');
        }
        if (!pour.forThem) {
          failures.push('guest: a pour from the pick road carries no guest');
        }
      }
      /* PUT BACK. */
      await page.evaluate(was => {
        S.history = was.hist;
        S.bottles = was.bottles;
        GUEST.road = was.road; GUEST.find = was.find;
        GUEST.ownType = was.ownType; GUEST.seed = was.seed;
        try { renderGuest(); } catch (e) {}
      }, pick.was);

      /* AND LEAVE NOTHING STANDING. Pouring raises a toast with an Undo in
         it, and a toast is never removed from the DOM - only emptied by the
         next toast that carries no action. That left this step's Undo
         measurable thirteen steps later, which is how the 29x17 target was
         finally found. The target is fixed; the step still tidies up,
         because a step that changes what a later step measures is a step
         that reports somebody else's fault. */
      await page.evaluate(() => {
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
      });
    }
    /* THREE IN THE ROOM, ONE ON THE LADDER. The ladder measures from ONE
       person's answer and the pour reaches EVERYBODY - two different lists,
       and until 2026-12-07 the app held only the first, so a bottle poured
       for three people was recorded as whichever of them answered the
       ladder's question. Screen code on both sides (the chip row and the
       pour's opts), so the suite cannot see it: a mutant that drops the
       second name from pourNow's list leaves all 9,009 assertions green.

       IT READS THE ENTRY THE CLICK MADE, not a filter over the log: the
       step above has already logged a pour carrying the first guest, so a
       count of pours naming them would pass with the bug put back. */
    {
      const was = await page.evaluate(() => JSON.stringify(
        { guests: S.guests, history: S.history,
          who: GUEST.who, others: GUEST.others }));
      const room = await page.evaluate(() => {
        /* Two named people, added through the engine's own door so the step
           measures the ROOM and not the add-a-guest sheet, which the step
           above already drives. */
        const a = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
        const b = L.guestAdd(a.guests, 'Mo Tanaka', Date.now());
        S.guests = b.guests;
        GUEST.who = a.key;
        GUEST.others = [];
        renderGuest();
        const chips = [...document.querySelectorAll('#guestElse .chip')]
          .map(c => c.textContent.trim());
        /* ONE PERSON'S FACTS STAY TOGETHER. Drawn above the picked
           guest's own line, the chips put "Nothing poured for them here
           yet" underneath somebody else's name, where it reads as being
           about them. Found by opening the app; measured by position, not
           by eye. */
        const body = document.getElementById('guestBody');
        const kids = [...body.querySelectorAll('*')];
        const lineAt = kids.findIndex(n =>
          /poured for them here yet|Has had/.test(n.textContent || '')
          && !n.querySelector('*'));
        const rowAt = kids.indexOf(document.getElementById('guestElse'));
        return { key: a.key, other: b.key, chips: chips,
                 lineAt: lineAt, rowAt: rowAt,
                 /* THE SEED IS NEVER OFFERED AS SOMEBODY ELSE: a chip that
                    cannot be turned off is not a choice. */
                 seedOffered: chips.indexOf('Ren Takeda') >= 0 };
      });
      if (!room.chips.length) {
        failures.push('guest: no way to say who else is in the room');
      }
      if (room.seedOffered) {
        failures.push('guest: the person the ladder follows is offered as '
          + 'somebody else in the room');
      }
      if (room.lineAt < 0 || room.rowAt < 0) {
        failures.push('guest: could not find the guest line and the room '
          + 'row to compare (' + room.lineAt + ', ' + room.rowAt + ')');
      } else if (room.rowAt < room.lineAt) {
        failures.push('guest: "anyone else here" is drawn above what the '
          + 'picked guest has had, so that line reads as somebody else’s');
      }
      if (room.chips.indexOf('Mo Tanaka') < 0) {
        failures.push('guest: a second guest is not offered as being here, '
          + 'only [' + room.chips.join(', ') + ']');
      } else {
        await page.locator('#guestElse .chip', { hasText: 'Mo Tanaka' })
          .click();
        await page.waitForTimeout(140);
        const on = await page.evaluate(() => {
          const c = [...document.querySelectorAll('#guestElse .chip')]
            .filter(x => x.textContent.trim() === 'Mo Tanaka')[0];
          return { ticked: c && c.dataset.on === 'true',
                   room: guestRoom().length };
        });
        if (!on.ticked) failures.push('guest: ticking somebody into the '
          + 'room did not mark their chip');
        if (on.room !== 2) failures.push('guest: the room holds '
          + on.room + ' with two people in it');

        /* NOW POUR, and read the entry the pour made. pourNow pushes, so
           the entry it wrote is the LAST one. */
        const got = await page.evaluate(() => {
          const k = Object.keys(S.catalog).filter(x =>
            L.pourable(x, S.bottles))[0];
          if (!k) return { none: true };
          const n = S.history.length;
          pourNow(k, { guests: guestRoom() });
          const e = S.history[S.history.length - 1];
          return { made: S.history.length > n, g: (e && e.g) || [],
                   kind: e && e.kind };
        });
        if (got.none) {
          failures.push('guest: nothing pourable to test the room with');
        } else if (!got.made || got.kind !== 'pour') {
          failures.push('guest: pouring for a room logged nothing');
        } else if (got.g.length !== 2) {
          failures.push('guest: a pour for two people was written for '
            + got.g.length + ' (' + got.g.join(', ') + ')');
        } else if (got.g.indexOf(room.key) < 0
                   || got.g.indexOf(room.other) < 0) {
          failures.push('guest: the pour names the wrong people: '
            + got.g.join(', '));
        }
      }
      /* PUT BACK, and leave no toast standing: the pour above raises one
         with an Undo in it, and a toast is only ever emptied by the next
         one - which is how a 29x17 target went unfound for so long. */
      await page.evaluate(w => {
        const v = JSON.parse(w);
        S.guests = v.guests; S.history = v.history;
        GUEST.who = v.who; GUEST.others = v.others;
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        try { renderGuest(); } catch (e) {}
      }, was);
    }

    /* THE VENN ALREADY KNOWS WHO IT IS ABOUT, so a pour reached from there
       should not have to be told. One person's panel is about that person;
       the room is about everybody whose shelf you can see.

       AND IT MUST NOT LEAK. BUD.panel keeps its value after you leave the
       screen, so the dangerous direction is reading it anywhere - a buddy
       quietly attached to a pour taken off the Shelf tab days later is
       exactly the silent attribution the ask exists to prevent. Both halves
       are asserted, because only the second one can fail quietly. */
    {
      const venn = await page.evaluate(() => {
        const was = { shelves: SHARED.shelves, panel: BUD.panel,
                      scr: [...document.querySelectorAll('.screen.on')]
                        .map(s => s.id) };
        SHARED.shelves = { 'walk-b1': { name: 'Nik' },
                           'walk-b2': { name: 'Tyson' } };
        document.querySelectorAll('.screen').forEach(s =>
          s.classList.remove('on'));
        document.getElementById('scr-buddies').classList.add('on');
        BUD.panel = 'all';
        BUD.person = null;
        const room = vennBuddies().slice().sort();
        /* THE PERSON, NOT THE TAB. BUD.panel is the SCOPE now - All or a
           circle - and a circle is deliberately not a room, so a saved list
           of people must never reach a pour nobody picked them for. */
        BUD.person = 'walk-b2';
        const one = vennBuddies().slice();
        /* A PANEL FOR SOMEBODY WHO IS NOT A BUDDY ANY MORE is nobody, not a
           uid nothing can name. */
        BUD.person = 'walk-gone';
        const gone = vennBuddies().length;
        /* A CIRCLE IS A SCOPE, so the door a pour goes through must narrow
           with the picture: the Venn is drawn for the circle's members and
           this is what the pour is offered to, and the two being about
           different sets is the fault the Join me button cost a build for.
           The circle here holds walk-b1 only. */
        BUD.person = null;
        S.circles = { 'walk-circle': { key: 'walk-circle', name: 'Golf',
          uids: ['walk-b1'] } };
        BUD.panel = 'walk-circle';
        const circleRoom = vennBuddies().slice().sort();
        S.circles = {};
        /* OFF THE SCREEN, NOBODY. */
        BUD.panel = 'all';
        document.getElementById('scr-buddies').classList.remove('on');
        document.getElementById('scr-shelf').classList.add('on');
        const away = vennBuddies().length;
        /* AND A BUDDY ALREADY IN THE ROOM AS A GUEST IS NOT OFFERED TWICE:
           being there twice would share the pour to them twice over. */
        document.getElementById('scr-shelf').classList.remove('on');
        document.getElementById('scr-buddies').classList.add('on');
        /* NAMED DIFFERENTLY FROM THE ACCOUNT ON PURPOSE - the two names come
           from two different people, and a fixture where they match cannot
           tell which of them a screen is reading. */
        const add = L.guestAdd(S.guests, 'Smoky Nik', Date.now());
        const wasG = S.guests, wasWho = GUEST.who, wasOth = GUEST.others;
        S.guests = L.guestLink(add.guests, add.key, 'walk-b1');
        GUEST.who = add.key; GUEST.others = [];
        const both = pourPeople().map(x => x.id);
        /* AND THE HOST KEEPS HIS OWN NAME FOR THEM. Being a buddy takes
           somebody out of the Guests row and must not take away what the
           host calls them: buddyName read the published name only, so a man
           called Smoky Nik for years became "Nik" on every chip, sheet and
           history line. Driven here because buddyName is SCREEN code and the
           assertion suite cannot see it (rule 30). */
        const hostCalls = buddyName('walk-b1');
        const otherCalls = buddyName('walk-b2');
        S.guests = wasG; GUEST.who = wasWho; GUEST.others = wasOth;
        /* WITH NO GUEST RECORD THE ACCOUNT'S NAME IS WHAT THERE IS, which is
           the half a mutant that always prefers the guest would break. */
        const plainCalls = buddyName('walk-b1');
        /* PUT THE SCREENS BACK EXACTLY AS THEY WERE. */
        document.querySelectorAll('.screen').forEach(s =>
          s.classList.remove('on'));
        was.scr.forEach(id => {
          const e = document.getElementById(id);
          if (e) e.classList.add('on');
        });
        SHARED.shelves = was.shelves; BUD.panel = was.panel;
        BUD.person = null;
        return { room: room.join(','), one: one.join(','), gone: gone,
                 circleRoom: circleRoom.join(','),
                 away: away, both: both.join(','), key: add.key,
                 hostCalls: hostCalls, otherCalls: otherCalls,
                 plainCalls: plainCalls };
      });
      if (venn.room !== 'walk-b1,walk-b2') {
        failures.push('venn: the room is about [' + venn.room + ']');
      }
      if (venn.one !== 'walk-b2') {
        failures.push('venn: one buddy\u2019s panel is about ['
          + venn.one + ']');
      }
      if (venn.circleRoom !== 'walk-b1') {
        failures.push('venn: a circle holding walk-b1 offers ['
          + venn.circleRoom + '] \u2014 the pour has to be about the people '
          + 'its Venn draws');
      }
      if (venn.hostCalls !== 'Smoky Nik') {
        failures.push('venn: a linked guest is called \u201c' + venn.hostCalls
          + '\u201d rather than the name the host gave them');
      }
      if (venn.otherCalls !== 'Tyson') {
        failures.push('venn: a buddy who was never a guest is called \u201c'
          + venn.otherCalls + '\u201d');
      }
      if (venn.plainCalls !== 'Nik') {
        failures.push('venn: with no guest record a buddy is called \u201c'
          + venn.plainCalls + '\u201d rather than their published name');
      }
      if (venn.gone) {
        failures.push('venn: a panel for somebody no longer sharing names '
          + venn.gone + ' buddy');
      }
      if (venn.away) {
        failures.push('venn: ' + venn.away + ' buddy(ies) still attached to '
          + 'a pour with the screen closed');
      }
      if (venn.both !== venn.key + ',walk-b2') {
        failures.push('venn: a buddy already in the room as a guest is '
          + 'offered twice: [' + venn.both + ']');
      }
    }

    /* THE POUR OFF THE VENN, THROUGH THE SHEET THAT OPENS FROM A BUDDY'S
       SHELF ROW. This is the door that wrote its own log entry - no guests,
       no buddies, no share - for as long as it existed, while every other
       Pour in the app carried the room. It is the one a real pour for
       three people went through, and the record named nobody.

       DRIVEN THROUGH THE REAL MODALS rather than by calling pourNow: the
       sheet, the date and the who-was-this-for ask are three screens deep,
       and it was the wiring between them that was missing.

       AND IT PUTS BACK EVERYTHING IT TOUCHES - the shelves, the log and the
       toast - because a step that leaves state behind reports a later
       step's measurement as its own fault. */
    {
      const open = await page.evaluate(() => {
        const was = { shelves: JSON.stringify(SHARED.shelves),
          hist: JSON.stringify(S.history || []),
          who: GUEST.who, others: (GUEST.others || []).slice(),
          scr: [...document.querySelectorAll('.screen.on')].map(s => s.id) };
        /* THE ROOM FROM THE LADDER IS EMPTIED FIRST, and put back after. An
           earlier step names a guest, and GUEST.who is read everywhere by
           design - so without this the step measures that guest instead of
           the Venn's own contribution, which is what it is here to measure.
           It is a correct carry-over, asserted where it belongs. */
        GUEST.who = ''; GUEST.others = [];
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        SHARED.shelves = { 'walk-b1': { name: 'Nik' } };
        document.querySelectorAll('.screen').forEach(s =>
          s.classList.remove('on'));
        document.getElementById('scr-buddies').classList.add('on');
        /* A BOTTLE THIS SHELF ACTUALLY HOLDS, because the sheet only offers
           Pour for one you own (`held`). */
        const k = Object.keys(S.catalog || {})
          .filter(x => L.pourable(x, S.bottles))[0];
        if (!k) return { was: was, k: '' };
        showPourChoice(S.catalog[k], ['walk-b1']);
        return { was: was, k: k, name: S.catalog[k].name };
      });
      if (!open.k) {
        failures.push('venn pour: nothing pourable on the shelf to drive it');
      } else {
        /* THE PROPOSAL NAMES THE BUDDY, which is the half that proves `who`
           arrives as a uid and is turned into a name by buddyName - a names
           array would have read "Propose this pour to walk-b1". */
        const prop = await page.locator('#modal button')
          .filter({ hasText: 'Propose this pour to' }).first().textContent()
          .catch(() => '');
        if (!/Propose this pour to Nik/.test(prop || '')) {
          failures.push('venn pour: the proposal reads "'
            + (prop || '(none)').trim() + '"');
        }
        await page.locator('#modal button')
          .filter({ hasText: /^Pour$/ }).first().click();
        await page.waitForTimeout(200);
        // The date sheet.
        await page.locator('#modal button')
          .filter({ hasText: /^Log it$/ }).first().click();
        await page.waitForTimeout(220);
        /* AND NOW THE ASK, with the buddy already ticked: the Venn knows who
           it is about, so nobody should have to be told. */
        const asked = await page.evaluate(() => {
          const open = document.getElementById('overlay')
            .classList.contains('on');
          const title = (document.querySelector('#modal h2') || {})
            .textContent || '';
          return { open: open, title: title.trim(),
            on: [...document.querySelectorAll('#modal .chip')]
              .filter(c => c.dataset.on === 'true')
              .map(c => c.textContent.trim()).join(',') };
        });
        /* THE ASK HAS TO BE THERE AT ALL, said before the chips are read.
           When this door wrote its own entry the pour was already in the log
           and no ask followed - and a guard that only read the chips then
           timed out on the next click, 30 seconds later, naming nothing. */
        if (!asked.open || !/Who was this for/.test(asked.title)) {
          failures.push('venn pour: no ask after Pour \u2014 the sheet '
            + 'logged it on its own (showing "' + asked.title + '")');
        } else {
          if (asked.on !== 'Nik') {
            failures.push('venn pour: the ask opens with [' + asked.on
              + '] ticked, not Nik');
          }
          await page.locator('#modal button')
            .filter({ hasText: /^Pour$/ }).first().click();
          await page.waitForTimeout(260);
        }
        /* THE LOG IS THE PROOF, and the LAST entry is the one this click
           made: a filter over the whole log cannot prove what one click did.
           pourNow pushes, so the pour is at the end. */
        const got = await page.evaluate(() => {
          const h = (S.history || [])[(S.history || []).length - 1] || {};
          const rows = L.historyRows(S.history, S.catalog, [], 'pour',
            S.guests, buddyNames());
          return { kind: h.kind, k: h.k || '', with: (h.with || []).join(','),
                   ctx: (rows[0] || {}).ctx || '' };
        });
        if (got.kind !== 'pour' || got.k !== open.k) {
          failures.push('venn pour: the last entry is a ' + got.kind
            + ' of "' + got.k + '"');
        }
        if (got.with !== 'walk-b1') {
          failures.push('venn pour: the pour was written for ['
            + got.with + '], not the buddy the Venn is about');
        }
        /* AND THE HISTORY ROW SAYS SO. The record carrying it is half the
           job; a row that prints the bottle alone is the other half
           ("more than just the bottle, the context of the tasting"). */
        if (got.ctx !== 'with Nik') {
          failures.push('venn pour: the newest log row reads "'
            + got.ctx + '"');
        }
        /* THE DRAWN ROW, not just the engine's answer: the two drawers are
           screen code and the suite cannot see them (rule 30). */
        const drawn = await page.evaluate(() => {
          renderHistory();
          const r = document.querySelector('#histBody .recent .item');
          return r ? [...r.querySelectorAll('.sub')]
            .map(x => x.textContent.trim()).join(' | ') : '(no row)';
        });
        if (!/with Nik/.test(drawn)) {
          failures.push('venn pour: the row on the screen says ['
            + drawn + ']');
        }
      }
      // Put it all back.
      await page.evaluate(w => {
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        SHARED.shelves = JSON.parse(w.shelves);
        S.history = JSON.parse(w.hist);
        GUEST.who = w.who; GUEST.others = w.others;
        document.querySelectorAll('.screen').forEach(s =>
          s.classList.remove('on'));
        w.scr.forEach(id => {
          const e = document.getElementById(id);
          if (e) e.classList.add('on');
        });
        try { renderHistory(); } catch (e) {}
      }, open.was);
    }

    /* POUR IT, RATE IT, SHARE IT - and editing what is already written down.
       Every one of these is SCREEN code, which 9,095 assertions cannot see
       (rule 30), and each puts back the guest, the score, the pour and the
       toast it made: a harness step that changes app state cannot be trusted
       about what it measures, and neither can the steps after it. */
    {
      const three = await page.evaluate(() => {
        const was = { scores: JSON.stringify(S.scores || {}),
          hist: JSON.stringify(S.history || []),
          guests: JSON.stringify(S.guests || {}),
          shelves: JSON.stringify(SHARED.shelves || {}),
          scr: [...document.querySelectorAll('.screen.on')].map(e => e.id) };
        const out = { was: was, err: '' };
        try {
          const k = Object.keys(S.catalog || {})
            .filter(x => L.pourable(x, S.bottles))[0];
          if (!k) { out.err = 'nothing pourable on the shelf'; return out; }
          out.k = k;

          /* RATING, FROM A ROW. scoreIcon says "Rate" until something is
             said and the number afterwards, which is what makes a rated
             bottle look different from an unrated one on a shelf row. */
          S.scores = {};
          out.iconBefore = scoreIcon(k, () => {}).textContent;
          keepScore(k, 4);
          out.iconAfter = scoreIcon(k, () => {}).textContent;
          /* WHAT A READER SEES, not what the DOM was told. This read
             dataset.on === '1' - the exact value scoreRow was writing and
             the exact value the stylesheet does NOT read, which is
             [data-on="true"] - so the assertion was satisfied by the fault
             it existed to catch and the chosen rung looked like the four
             you did not choose for as long as marking existed. Querying
             rather than walking children, because a scored bottle now gets
             a wrapper holding the scale and Clear on separate rows. */
          const rung = scoreRow(k, () => {});
          document.body.appendChild(rung);
          out.markedRung = [...rung.querySelectorAll('.chip[data-on="true"]')]
            .map(c => c.textContent);
          /* AND IT MUST LOOK DIFFERENT. A mark the stylesheet ignores is no
             mark, and only a computed colour can say so. */
          const chips = [...rung.querySelectorAll('.chip')];
          const lit = chips.filter(c => c.dataset.on === 'true');
          const dim = chips.filter(c => c.dataset.on !== 'true');
          out.markLooksDifferent = !!(lit.length && dim.length
            && getComputedStyle(lit[0]).backgroundColor
               !== getComputedStyle(dim[0]).backgroundColor);
          rung.remove();
          /* AND THE WAY BACK IS THE MARKED RUNG ITSELF, pressed. A Clear
             button beside the scale was a whole control, and a line of
             page, to undo a thing the rung can undo - and pressing the
             marked rung was a no-op before, so nothing was lost.

             IT IS DRIVEN, NOT CALLED: the fault this replaces is a control
             nobody can reach, and a call cannot tell you whether anybody
             can reach it. It is still a STAMP, so the key survives the
             merge. */
          const back = scoreRow(k, () => {});
          const litRung = [...back.querySelectorAll('.chip')]
            .filter(c => c.dataset.on === 'true')[0];
          out.clearedOk = !!litRung;
          if (litRung) litRung.click();
          out.readsAs = L.scoreOf(k, S.scores);
          out.keyKept = Object.prototype.hasOwnProperty.call(S.scores, k);
          /* AND NO SIXTH CONTROL ANYWHERE IN THE ROW, scored or not. */
          out.clearDrawn = ![...scoreRow(k, () => {})
            .querySelectorAll('button')]
            .some(c => c.textContent === 'Clear');
          out.clearGoneWhenNothingSaid = ![...scoreRow('__walk none__',
            () => {}).querySelectorAll('button')]
            .some(c => c.textContent === 'Clear');

          /* EDITING A POUR. The place and the room move without the record's
             identity moving; the night moves it, which is what has to be
             tombstoned. */
          S.guests = {};
          const g1 = L.guestAdd(S.guests, 'Mo Tanaka', Date.now());
          S.guests = g1.guests;
          S.history = [L.logEntry('pour', { k: k }, '2026-10-01')];
          const row = () => L.historyRows(S.history, S.catalog, allFlights(),
            'pour', S.guests, buddyNames())[0];
          const e0 = S.history[0];
          const moved = L.pourEdit(e0, { at2: { place: 'The Aviary' },
            g: [g1.key] });
          out.editFields = moved ? moved.fields : null;
          out.idHeld = moved ? (moved.was === moved.is) : null;
          S.history[0] = moved.entry;
          out.ctx = row().ctx;
          const night = L.pourEdit(S.history[0], { at: '2026-10-05' });
          out.idMovedOnNight = night ? (night.was !== night.is) : null;

          /* RENAMING A GUEST. The key never moves, so the pour above still
             names them - which is the whole reason this is not a re-add. */
          const ren = L.guestRename(S.guests, g1.key, 'Mo');
          out.renamedKeys = ren ? Object.keys(ren.guests) : null;
          out.sameKey = ren ? (Object.keys(ren.guests)[0] === g1.key) : null;
          S.guests = ren.guests;
          out.ctxAfterRename = row().ctx;

          /* SHARING. All three roads with a buddy, and only the pour without
             one - which is the whole of what the sheet decides. */
          SHARED.shelves = {};
          shareBottle(Object.assign({}, S.catalog[k], { k: k }));
          out.roadsAlone = [...document.querySelectorAll('#modal button')]
            .map(b => b.textContent);
          closeModal();
          SHARED.shelves = { 'walk-b1': { name: 'Nik' } };
          shareBottle(Object.assign({}, S.catalog[k], { k: k }));
          out.roadsWithBuddy = [...document.querySelectorAll('#modal button')]
            .map(b => b.textContent);
          closeModal();

          /* AND WHAT A BUDDY SUGGESTED, which lands as a WISH and not as a
             list of its own. */
          SHARED.nudges = { 'walk-b1': { lagavulin_16: {
            from: 'walk-b1', bottle: 'Lagavulin 16', at: Date.now(),
            note: 'neat' } } };
          const box = document.createElement('div');
          nudgesCard(box);
          out.cardSays = box.textContent;
          out.saidBy = L.nudgeSay(L.nudgeRows(SHARED.nudges)[0],
            buddyName('walk-b1'));
          const w0 = (S.wish || []).length;
          S.wish = L.wishAdd(S.wish, L.nudgeWish(
            L.nudgeRows(SHARED.nudges)[0], L.todayISO(),
            buddyName('walk-b1')));
          out.wishGrew = (S.wish || []).length - w0;
          out.wishReason = (S.wish || [])
            .filter(x => x.name === 'Lagavulin 16')[0].reason;
        } catch (e) { out.err = String((e && e.message) || e); }
        return out;
      });

      if (three.err) {
        failures.push('pour/rate/share: ' + three.err);
      } else {
        const want = (what, got, wanted) => {
          if (JSON.stringify(got) !== JSON.stringify(wanted)) {
            failures.push('pour/rate/share: ' + what + ' is '
              + JSON.stringify(got) + ', expected ' + JSON.stringify(wanted));
          }
        };
        /* THE RUNGS, ON EVERY ROW. This asked for 'Rate' and '4' - the log
           row's own wording, frozen in from the one screen that drew a bare
           digit while the shelf row and the bottle page drew five rungs. A
           test written from the code rather than from what the screen
           should say. */
        want('an unrated row\u2019s control', three.iconBefore,
          '\u2606\u2606\u2606\u2606\u2606');
        want('a rated row\u2019s control', three.iconAfter,
          '\u2605\u2605\u2605\u2605\u2606');
        want('the rung marked as yours', three.markedRung, ['4 \u00b7 Good']);
        want('and the mark is one a reader can see', three.markLooksDifferent,
          true);
        want('no Clear button beside a scored scale', three.clearDrawn, true);
        want('and not where there is none',
          three.clearGoneWhenNothingSaid, true);
        want('the rung you chose is there to press again',
          three.clearedOk, true);
        want('pressing it takes the score back', three.readsAs, null);
        want('but the key survives for the merge', three.keyKept, true);
        want('what an edit changed', three.editFields, ['place', 'guests']);
        want('the record keeps its identity', three.idHeld, true);
        want('the night moves it', three.idMovedOnNight, true);
        want('the row says who and where', three.ctx,
          'with Mo Tanaka \u00b7 The Aviary');
        want('renaming leaves one guest', three.renamedKeys
          && three.renamedKeys.length, 1);
        want('under the key the pour names', three.sameKey, true);
        want('so the row follows the new name', three.ctxAfterRename,
          'with Mo \u00b7 The Aviary');
        /* ONE ROAD ALONE, THREE WITH A BUDDY. A bottle you are looking at
           could not be shared at all before this. */
        if ((three.roadsAlone || []).filter(t => /Pour it with them/.test(t))
            .length !== 1) {
          failures.push('pour/rate/share: the share sheet does not offer '
            + 'pouring it with somebody: '
            + JSON.stringify(three.roadsAlone));
        }
        if ((three.roadsAlone || []).some(t => /buddy/.test(t))) {
          failures.push('pour/rate/share: it offers a buddy road with no '
            + 'buddies: ' + JSON.stringify(three.roadsAlone));
        }
        ['Pour it with them', 'Ask a buddy', 'Tell a buddy'].forEach(r => {
          if (!(three.roadsWithBuddy || []).some(t => t === r)) {
            failures.push('pour/rate/share: no "' + r + '" road: '
              + JSON.stringify(three.roadsWithBuddy));
          }
        });
        if (!/Nik says try Lagavulin 16/.test(three.cardSays || '')) {
          failures.push('pour/rate/share: the suggestion card reads "'
            + String(three.cardSays || '').slice(0, 90) + '"');
        }
        want('accepting one grows the wishlist', three.wishGrew, 1);
        want('with the buddy\u2019s own word as the reason',
          three.wishReason, 'Nik: neat');
      }

      // Put it all back.
      await page.evaluate(w => {
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.scores = JSON.parse(w.scores);
        S.history = JSON.parse(w.hist);
        S.guests = JSON.parse(w.guests);
        SHARED.shelves = JSON.parse(w.shelves);
        SHARED.nudges = {};
        S.wish = (S.wish || []).filter(x => x.name !== 'Lagavulin 16');
        document.querySelectorAll('.screen').forEach(s =>
          s.classList.remove('on'));
        w.scr.forEach(id => {
          const e = document.getElementById(id);
          if (e) e.classList.add('on');
        });
        try { renderHistory(); renderShelf(); } catch (e) {}
      }, three.was);
    }
    step('pouring, rating and sharing reach every bottle');

    /* A GUEST WHO IS A BUDDY NOW IS NAMED ONCE, NOT TWICE. L.guestsHere is
       asserted in the suite; this is the WIRING - that the Guests row and
       the flight record both hand it the live buddy list rather than asking
       their own question. Both are screen functions, so the suite cannot
       see them (rule 30), and a mutant that drops the argument passes 8,631
       assertions. Driven directly rather than through the run modal: the
       functions ARE the subject, and clicking eight screens to reach them
       would measure the clicks. */
    {
      const dedupe = await page.evaluate(() => {
        const wasShelves = JSON.stringify(SHARED.shelves);
        const wasGuests = JSON.stringify(S.guests);
        const wasWith = JSON.stringify(FLIGHT_WITH);
        const out = { ok: false, before: 0, after: 0, rec: -1, chips: 0,
                      papers: '', err: '' };
        try {
          const add = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
          S.guests = add.guests;
          const f = { title: '__walk guest dedupe__' };
          FLIGHT_GUESTS[f.title] = [add.key];

          /* NOT A BUDDY YET: the row offers them and the record keeps them. */
          const m1 = document.createElement('div');
          flightGuestRow(m1, f, () => {});
          out.before = m1.querySelectorAll('.chip').length;
          const kept = flightGuests(f).length;

          /* NOW THEY HAVE AN ACCOUNT, and it is a buddy's account. */
          S.guests = L.guestLink(S.guests, add.key, 'walk-uid-1');
          SHARED.shelves = Object.assign({}, SHARED.shelves,
            { 'walk-uid-1': { name: 'Ren Takeda' } });

          const m2 = document.createElement('div');
          flightGuestRow(m2, f, () => {});
          out.after = m2.querySelectorAll('.chip').length;
          out.rec = flightGuests(f).length;
          out.ok = kept === 1;

          /* AND A BUDDY AT THE TABLE GETS A SHEET ("print for everybody
             there"). Buddies were pickable only when the evening was
             LOGGED, which is after the papers print, so the papers could
             not name one. flightWithRow draws on both screens now and
             flightGuestNames reads both halves. */
          const m3 = document.createElement('div');
          flightWithRow(m3, f, () => {});
          out.chips = m3.querySelectorAll('.chip').length;
          FLIGHT_WITH[f.title] = ['walk-uid-1'];
          out.papers = flightGuestNames(f).join('|');
          delete FLIGHT_WITH[f.title];
          delete FLIGHT_GUESTS[f.title];
        } catch (e) { out.err = String(e && e.message || e); }
        SHARED.shelves = JSON.parse(wasShelves);
        S.guests = JSON.parse(wasGuests);
        /* AND THE FLIGHT LISTS, which are session state every later step
           reads: a step that changes what a later step measures is a step
           that reports somebody else's fault. */
        Object.keys(FLIGHT_WITH).forEach(k => { delete FLIGHT_WITH[k]; });
        Object.assign(FLIGHT_WITH, JSON.parse(wasWith));
        return out;
      });
      if (dedupe.err) {
        failures.push('guest: the flight guest row threw - ' + dedupe.err);
      } else if (!dedupe.ok || !dedupe.before) {
        failures.push('guest: an unlinked guest was not offered at a flight '
          + 'at all, so this check proves nothing');
      } else {
        if (dedupe.after >= dedupe.before) {
          failures.push('guest: a guest with a buddy account is still '
            + 'offered in the Guests row (' + dedupe.before + ' chips, then '
            + dedupe.after + ')');
        }
        if (dedupe.rec !== 0) {
          failures.push('guest: the flight record still carries a guest who '
            + 'is a buddy, so they are named twice');
        }
        if (!dedupe.chips) {
          failures.push('guest: a buddy cannot be ticked for a flight at '
            + 'all, so the papers can never name one');
        }
        if (dedupe.papers !== 'Ren Takeda') {
          failures.push('guest: the papers name "' + dedupe.papers
            + '" with one buddy at the table');
        }
      }
    }

    /* AN INVITE MADE FOR ONE GUEST CARRIES AN ID, AND THE ID COMES BACK.
       Driven through the SCREEN, not the engine: every door here is already
       asserted in the suite, so a guard that called them again would prove
       nothing the suite does not. What the suite cannot reach is
       guestInviteNow - it mints from window.crypto, which the engine
       harness has no access to, stamps the guest, and hands the token to
       showInvite - and the link that then sits in front of the host. A
       mutant that stamps nothing, or builds the link without the id, passes
       8,720 assertions. */
    {
      const inv = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        /* SIGNED IN, WITH A NAME. showInvite refuses without one - the
           invite has to say who it is from - and refusing is a different
           screen with no link in it, which this check would report as
           proving nothing. Both are put back below. */
        const wasUser = FB.user, wasName = S.displayName;
        if (!FB.user) FB.user = { uid: 'walkuid', displayName: 'Walker' };
        if (!S.displayName) S.displayName = 'Walker';
        const out = { key: '', onRec: '', inText: '', found: '',
                      said: '', byName: '', err: '' };
        try {
          const add = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
          S.guests = add.guests;
          out.key = add.key;
          GUEST.who = add.key;

          /* THE REAL CONTROL. It closes the picker and opens the invite, so
             what the host is about to send is in the DOM afterwards. */
          guestInviteNow(add.key);
          out.onRec = (S.guests[add.key] || {}).inv || '';

          const ta = document.querySelector('.modal textarea');
          out.inText = ta ? ta.value : '';
          const m = /[#&]inv=([a-z0-9]+)/.exec(out.inText);
          out.found = m ? m[1] : '';

          /* AND WHAT THE HOST IS ASKED when it comes back off that link. */
          const back = L.inviterFromUrl(out.inText.match(/https?:\/\/\S+/)
            ? out.inText.match(/https?:\/\/\S+/)[0] : '');
          out.said = L.guestLinkSay(
            L.guestByInvite(S.guests, (back || {}).inv), 'Ren T Takeda');
          out.byName = L.guestLinkSay(
            L.guestMatch(S.guests, 'Ren Takeda'), 'Ren Takeda');
        } catch (e) { out.err = String(e && e.message || e); }
        try { closeModal(); } catch (e) {}
        S.guests = JSON.parse(wasGuests);
        GUEST.who = '';
        FB.user = wasUser;
        S.displayName = wasName;
        return out;
      });
      if (inv.err) {
        failures.push('guest: inviting a named guest threw - ' + inv.err);
      } else if (!inv.inText) {
        failures.push('guest: inviting a named guest opened nothing with a '
          + 'link in it, so this check proves nothing');
      } else {
        if (!inv.onRec || inv.onRec.length < 16) {
          failures.push('guest: the invite stamped no id on the guest '
            + '(record says "' + inv.onRec + '")');
        }
        if (!inv.found) {
          failures.push('guest: the invite the host is about to send '
            + 'carries no id at all');
        } else if (inv.found !== inv.onRec) {
          failures.push('guest: the link carries id "' + inv.found
            + '" and the guest record holds "' + inv.onRec + '"');
        }
        if (!/used the invite you made for Ren Takeda/.test(inv.said)) {
          failures.push('guest: that id coming back is not recognised — '
            + 'the host is asked "' + inv.said + '"');
        }
        /* AND THE ID DID NOT REPLACE THE NAME RUNG, which is the only thing
           somebody who found the app on their own has. */
        if (!/pouring for/.test(inv.byName)) {
          failures.push('guest: somebody with no invite id is no longer '
            + 'matched on their name at all');
        }
      }
    }

    /* THE BOTTLE THEY NAMED, AND THE PHRASE PATH. Two holes found by
       opening the app: naming a bottle makes it the SEED, and the rung list
       answers with what sits at a DISTANCE from it, so the one bottle you
       went looking for is the one the list cannot hold. And the phrase path
       ("something malty") was the one list on this screen that poured
       against NOBODY, silently, with a guest showing at the top. Both are
       screen code, so the suite cannot see either. */
    {
      const spec = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasHist = JSON.stringify(S.history || []);
        const wasSeed = GUEST.seed, wasTaste = GUEST.taste,
              wasPhrase = GUEST.phrase, wasWho = GUEST.who;
        const out = { own: 0, ownIsSeed: false, pouredTo: '', trap: false,
                      phraseRows: 0, phraseTo: '', err: '' };
        try {
          const add = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
          S.guests = add.guests;
          GUEST.who = add.key;

          /* SEED IT WITH A BOTTLE HE ACTUALLY OWNS, off the app's own
             pourable shelf - a made-up bottle would prove nothing.

             AND NOT mine[0], WHICH IS THE ONE SEED THAT HID THE BUG. The
             first version of seedOwned took the first product sameBottle
             did not reject, and sameBottle answers "could these be the
             same bottling" rather than "which of these is it" - wrong for
             94 of 356 products on this shelf, and naming Penelope Wheated
             drew a card offering a tequila. mine[0] is precisely the seed
             for which "take the first" is correct, so this step was green
             throughout. The trap is computed here rather than named, so it
             follows the shelf. */
          const mine = guestShelf();
          if (!mine.length) { out.err = 'no pourable shelf'; throw 0; }
          const loose = sd => mine.filter(pr =>
            L.sameBottle(pr, sd, S.catalog, refBrands()))[0];
          const trap = mine.filter(pr => (loose(pr) || {}).k !== pr.k)[0];
          out.trap = !!trap;
          GUEST.seed = trap || mine[mine.length - 1];
          GUEST.taste = null; GUEST.phrase = '';
          renderGuest();

          const heads = [...document.querySelectorAll('#guestBody h3')]
            .map(h => h.textContent.trim());
          out.own = heads.filter(t => t === 'You have this one').length;

          /* AND IT IS THE BOTTLE NAMED, not something near it. */
          const ownCard = [...document.querySelectorAll('#guestBody .sheet')]
            .filter(c => /You have this one/.test(c.textContent))[0];
          const row = ownCard && ownCard.querySelector('.item');
          out.ownIsSeed = !!(row
            && row.textContent.indexOf(GUEST.seed.name.slice(0, 20)) >= 0);

          if (row) {
            row.click();
            const g = S.guests || {};
            const h = (S.history || []).filter(x => x.kind === 'pour'
              && (x.g || []).indexOf(add.key) >= 0);
            out.pouredTo = h.length
              ? (L.guestName(g, (h[h.length - 1].g || [])[0]) || '') : '';
          }

          /* THE PHRASE PATH, reached the way the screen reaches it. */
          GUEST.seed = null;
          GUEST.taste = L.tasteWants('something malty');
          GUEST.phrase = 'something malty';
          if (!GUEST.taste) { out.err = 'no taste read from the phrase'; throw 0; }
          renderGuest();
          const prows = [...document.querySelectorAll('#guestBody .item')];
          out.phraseRows = prows.length;
          if (prows.length) {
            const before = (S.history || []).length;
            prows[0].click();
            /* THE POUR THIS CLICK MADE, not any pour that carries the guest.
               The named-bottle click above already logged one, so a filter
               over the whole log is satisfied by THAT entry and says nothing
               about this list - which is how the first draft of this check
               passed with the bug put back. pourNow pushes, so the pour this
               click made is the last entry. */
            const hist = S.history || [];
            const made = hist.length > before ? hist[hist.length - 1] : null;
            out.phraseTo = !made ? 'nothing at all'
              : ((made.g || []).indexOf(add.key) >= 0 ? 'the guest' : 'nobody');
          }
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.guests = JSON.parse(wasGuests);
        S.history = JSON.parse(wasHist);
        GUEST.seed = wasSeed; GUEST.taste = wasTaste;
        GUEST.phrase = wasPhrase; GUEST.who = wasWho;
        return out;
      });
      if (spec.err) {
        failures.push('guest: the named-bottle path could not be driven - '
          + spec.err);
      } else {
        if (spec.own !== 1) {
          failures.push('guest: a bottle you own and named yourself is not '
            + 'offered to pour (' + spec.own + ' such cards)');
        }
        if (!spec.ownIsSeed) {
          failures.push('guest: the "you have this one" row is not the '
            + 'bottle that was named');
        }
        if (!spec.trap) {
          process.stdout.write('  · note: no bottle on this shelf '
            + 'fools the loose match, so the named-bottle card was driven '
            + 'with the last product instead\n');
        }
        if (spec.pouredTo !== 'Ren Takeda') {
          failures.push('guest: pouring the bottle you named logged it to "'
            + spec.pouredTo + '"');
        }
        if (!spec.phraseRows) {
          failures.push('guest: the phrase path offered nothing, so its '
            + 'pour is not under test here');
        } else if (spec.phraseTo !== 'the guest') {
          failures.push('guest: the phrase path poured to ' + spec.phraseTo);
        }
      }
    }

    /* A BOTTLE YOU OWN AND HAVE NOTHING OF OPEN. guestShelf() drops it,
       so the card above was only ever proved with an open bottle. It is
       0 of 356 owned products on this shelf and the fixture below has to
       make one - but it is the shape every photo import produces, since
       an added bottle arrives sealed, so a shelf built from a photograph
       is nothing else. guestSeedTop asks for the whole owned shelf and
       says whose call the pour is. */
    {
      const seal = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasSeed = GUEST.seed, wasWho = GUEST.who,
              wasTaste = GUEST.taste, wasPhrase = GUEST.phrase;
        const out = { shut: 0, own: 0, said: '', rows: 0, err: '' };
        const wasBottles = JSON.stringify(S.bottles || []);
        try {
          /* THE CASE IS MADE, because this shelf does not hold it: 0 of
             356 owned products have no open bottle, since every sealed
             bottle on it is a second bottle of something already open.
             One product is sealed for the length of this check - which is
             the shape EVERY photo import produces, because an added
             bottle arrives sealed. */
          const first = guestShelf()[0];
          if (!first) { out.err = 'nothing owned at all'; throw 0; }
          S.bottles = (S.bottles || []).map(b => b && b.k === first.k
            ? Object.assign({}, b, { status: 'sealed' }) : b);
          const open = {};
          guestShelf().forEach(p => { open[p.k] = 1; });
          const shut = guestShelf(true).filter(p => !open[p.k]);
          out.shut = shut.length;
          if (!shut.length) {
            out.err = 'sealing a product left it pourable anyway';
            throw 0;
          }
          const add = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
          S.guests = add.guests;
          GUEST.who = add.key;
          GUEST.seed = shut[0];
          GUEST.taste = null; GUEST.phrase = '';
          renderGuest();
          const card = [...document.querySelectorAll('#guestBody .sheet')]
            .filter(c => /You have this one/.test(c.textContent))[0];
          out.own = card ? 1 : 0;
          out.said = card ? card.textContent : '';
          out.rows = card ? card.querySelectorAll('.item').length : 0;
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        S.guests = JSON.parse(wasGuests);
        S.bottles = JSON.parse(wasBottles);
        GUEST.seed = wasSeed; GUEST.who = wasWho;
        GUEST.taste = wasTaste; GUEST.phrase = wasPhrase;
        return out;
      });
      if (seal.err) {
        failures.push('guest: the sealed-bottle card could not be driven - '
          + seal.err);
      } else if (!seal.own) {
        failures.push('guest: a bottle you own but have nothing of open is '
          + 'not offered to pour (' + seal.shut + ' such products once the '
          + 'fixture sealed one)');
      } else {
        if (!seal.rows) {
          failures.push('guest: the sealed bottle you named has a card but '
            + 'no row to pour');
        }
        if (!/sealed/.test(seal.said)) {
          failures.push('guest: the card for a sealed bottle does not say '
            + 'that it is sealed, so the pour reads as the app offering it');
        }
      }
    }

    /* A GUEST WHO TURNS OUT TO BE A BUDDY IS MAPPED BY HAND. L.guestLink
       was reachable only from an incoming buddy request, so a guest already
       in the list could never be joined to a buddy already in the
       directory - and being a buddy is strictly more, so the link is what
       takes them out of the Guests row. The button is screen code inside
       the picker, which no assertion can reach. */
    {
      const link = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasWho = GUEST.who;
        const wasShelves = JSON.stringify(SHARED.shelves || {});
        const wasUser = FB.user;
        const out = { free: 0, btn: 0, chips: 0, uid: '', here: -1, err: '' };
        try {
          /* SIGNED IN, or the whole invite half of the picker - the button
             among it - is never built, and this check passes by never
             reaching what it came for. */
          if (!FB.user) FB.user = { uid: 'walk-link', displayName: 'Walker' };
          const add = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
          S.guests = add.guests;
          GUEST.who = add.key;
          SHARED.shelves = Object.assign({}, SHARED.shelves || {},
            { 'uid-walk-link': { name: 'Walk Buddy' } });
          out.free = L.buddyUnlinked(S.guests, SHARED.shelves).length;
          /* IT LIVES ON THE PERSON PAGE NOW - Taste > History > Guests, tap
             the person. It was offered only for the guest ALREADY picked and
             only from inside the Who is with you sheet, which picking one closes,
             so finding it took choosing them, reopening the sheet, and
             knowing to look inside it. The row has to be TAPPED to get
             there, which is also what proves the list reaches the page. */
          renderGuestsPage();
          const row = [...document.querySelectorAll('#guestsBody .item')]
            .filter(r => /Ren Takeda/.test(r.textContent))[0];
          if (!row) { out.err = 'the guest is not on the Guests page'; throw 0; }
          row.click();
          const onScreen = () =>
            [...document.querySelectorAll('#personBody button')]
              .filter(b => /This is one of my buddies/.test(b.textContent));
          out.btn = onScreen().length;
          if (!out.btn) { out.err = ''; throw 0; }
          onScreen()[0].click();
          const chips = [...document.querySelectorAll('#modal .chip')];
          out.chips = chips.length;
          const mine = chips.filter(c => c.textContent.trim() === 'Walk Buddy');
          if (mine.length) {
            mine[0].click();
            out.uid = ((S.guests || {})[add.key] || {}).uid || '';
            /* AND THEY ARE NAMED ONCE: a linked guest leaves the guest
               list, because the buddy list already holds them. */
            out.here = L.guestsHere(S.guests, SHARED.shelves)
              .filter(g => g.key === add.key).length;
          }
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        try { closeModal(); } catch (e) {}
        try { goTo('pour'); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.guests = JSON.parse(wasGuests);
        GUEST.who = wasWho;
        SHARED.shelves = JSON.parse(wasShelves);
        FB.user = wasUser;
        return out;
      });
      if (link.err) {
        failures.push('guest: the by-hand buddy link could not be driven - '
          + link.err);
      } else if (!link.free) {
        failures.push('guest: a buddy nobody is linked to is not offered '
          + 'at all, so the by-hand link is not under test');
      } else if (!link.btn) {
        failures.push('guest: the person page offers no way to say a guest '
          + 'is one of my buddies');
      } else if (!link.chips) {
        failures.push('guest: saying a guest is a buddy offers no buddy '
          + 'to pick');
      } else if (link.uid !== 'uid-walk-link') {
        failures.push('guest: picking the buddy by hand stamped the guest '
          + 'with "' + link.uid + '"');
      } else if (link.here !== 0) {
        failures.push('guest: a guest linked by hand is still in the guest '
          + 'list beside the buddy they are');
      }
    }

    /* AND THE OTHER HALF: A BUDDY PICKED AS THE PERSON IN THE ROOM. The
       Who-is-with-you list was L.guestList only, so somebody holding an account
       could not be chosen at all - they had to be typed in as a stranger
       first and linked afterwards, if the link was ever found. Screen code
       inside a modal, which no assertion can reach. */
    {
      const pick = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasWho = GUEST.who;
        const wasShelves = JSON.stringify(SHARED.shelves || {});
        const wasUser = FB.user;
        const out = { chips: 0, who: '', uid: '', name: '', err: '' };
        try {
          if (!FB.user) FB.user = { uid: 'walk-pick', displayName: 'Walker' };
          GUEST.who = '';
          SHARED.shelves = Object.assign({}, SHARED.shelves || {},
            { 'uid-walk-pick': { name: 'Walk Newbuddy' } });
          openGuestPicker();
          /* THROUGH THE ENGINE'S OWN DOOR. Spelt here, the match broke the
             day a mark was added beside the name - which is the one place
             the walk must not hold its own copy of the wording. */
          const want = L.personChip({ uid: 'uid-walk-pick',
                                      name: 'Walk Newbuddy' });
          const chips = [...document.querySelectorAll('#modal .chip')]
            .filter(c => c.textContent.trim() === want);
          out.chips = chips.length;
          if (!out.chips) { out.err = ''; throw 0; }
          chips[0].click();
          out.who = GUEST.who || '';
          const g = (S.guests || {})[out.who] || {};
          out.uid = g.uid || '';
          out.name = g.name || '';
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.guests = JSON.parse(wasGuests);
        GUEST.who = wasWho;
        SHARED.shelves = JSON.parse(wasShelves);
        FB.user = wasUser;
        return out;
      });
      if (pick.err) {
        failures.push('guest: picking a buddy as who is here could not be '
          + 'driven - ' + pick.err);
      } else if (!pick.chips) {
        failures.push('guest: a buddy cannot be picked as the person in the '
          + 'room at all - the Who is with you sheet offers no buddy');
      } else if (!pick.who) {
        failures.push('guest: picking a buddy leaves nobody picked');
      } else if (pick.uid !== 'uid-walk-pick') {
        failures.push('guest: a buddy picked as who is here was stamped '
          + 'with "' + pick.uid + '" rather than their account');
      } else if (pick.name !== 'Walk Newbuddy') {
        failures.push('guest: a buddy picked as who is here is on the list '
          + 'as "' + pick.name + '" rather than the name their shelf '
          + 'publishes');
      }
    }

    /* AND A POUR FOR A LINKED GUEST REACHES THEM. It was the host's own note
       and nothing more, which was true only while there was no way to link a
       guest to a buddy from that screen. The send is screen code and the walk
       has no Firebase, so shareTasting is swapped for a recorder: what is
       under test is that pourNow reaches the door at all, with the right
       person and the right bottle, and that Undo takes it back. */
    {
      const share = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasHist = JSON.stringify(S.history);
        const wasShelves = JSON.stringify(SHARED.shelves || {});
        const wasUser = FB.user;
        const realShare = window.shareTasting;
        const realUn = window.unshareTasting;
        const out = { sent: 0, who: '', bottle: '', title: '', took: 0,
                      plain: 0, err: '' };
        try {
          if (!FB.user) FB.user = { uid: 'walk-send', displayName: 'Walker' };
          window.shareTasting = tr => {
            if (!tr) return null;
            out.sent++;
            out.who = (tr.who || []).join(',');
            out.bottle = ((tr.pours || [])[0] || {}).k || '';
            out.title = tr.flight || '';
            return 1234;
          };
          window.unshareTasting = () => { out.took++; };
          const k = (S.bottles.filter(b => L.isOpen(b))[0] || {}).k;
          if (!k) { out.err = 'no open bottle to pour'; throw 0; }

          /* A GUEST WITH NO ACCOUNT SENDS NOTHING, which is the half a
             check that only counts sends cannot tell from a broken one. */
          const plain = L.guestAdd(S.guests, 'Walk Stranger', Date.now());
          S.guests = plain.guests;
          pourNow(k, { guest: plain.key });
          out.plain = out.sent;

          const add = L.guestAdd(S.guests, 'Walk Bill', Date.now());
          S.guests = L.guestLink(add.guests, add.key, 'uid-walk-send');
          SHARED.shelves = Object.assign({}, SHARED.shelves || {},
            { 'uid-walk-send': { name: 'Walk Bill' } });
          pourNow(k, { guest: add.key });

          /* AND UNDO TAKES IT BACK OFF THEIR RECORD. */
          const undo = [...document.querySelectorAll('#toast button')]
            .filter(b => /Undo/.test(b.textContent))[0];
          if (undo) undo.click();
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        window.shareTasting = realShare;
        window.unshareTasting = realUn;
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.guests = JSON.parse(wasGuests);
        S.history = JSON.parse(wasHist);
        SHARED.shelves = JSON.parse(wasShelves);
        FB.user = wasUser;
        return out;
      });
      if (share.err) {
        failures.push('guest: the pour to a linked buddy could not be '
          + 'driven - ' + share.err);
      } else if (share.plain !== 0) {
        failures.push('guest: a pour for a guest with no account was sent '
          + 'to somebody anyway');
      } else if (share.sent !== 1) {
        failures.push('guest: a pour for a guest linked to a buddy reached '
          + 'nobody - it was sent ' + share.sent + ' time(s)');
      } else if (share.who !== 'uid-walk-send') {
        failures.push('guest: the pour was sent to "' + share.who
          + '" rather than the account the guest is linked to');
      } else if (!share.bottle) {
        failures.push('guest: the pour sent to a buddy names no bottle');
      } else if (share.title !== 'a pour') {
        failures.push('guest: one pour reaches them called "' + share.title
          + '", which promises an evening that did not happen');
      } else if (share.took !== 1) {
        failures.push('guest: undoing a shared pour left it standing on '
          + 'their record');
      }
    }

    /* AND SO DOES A POUR AT A BAR. pourAway named buddies and reached
       nobody: the bottle has no product key, so the row carries its name
       alone. The same recorder, because what is under test is the same
       thing - that the door is reached, with the right person and the right
       bottle, and that Undo takes it back. */
    {
      const away = await page.evaluate(() => {
        const wasGuests = JSON.stringify(S.guests);
        const wasHist = JSON.stringify(S.history);
        const wasShelves = JSON.stringify(SHARED.shelves || {});
        const wasUser = FB.user;
        const realShare = window.shareTasting;
        const realUn = window.unshareTasting;
        const out = { sent: 0, who: '', name: '', hasK: null, took: 0,
                      alone: 0, err: '' };
        try {
          if (!FB.user) FB.user = { uid: 'walk-away', displayName: 'Walker' };
          window.shareTasting = tr => {
            if (!tr) return null;
            out.sent++;
            out.who = (tr.who || []).join(',');
            const row = (tr.pours || [])[0] || {};
            out.name = row.name || '';
            out.hasK = 'k' in row;
            return 4321;
          };
          window.unshareTasting = () => { out.took++; };

          /* NOBODY IN THE ROOM SENDS NOTHING, which is the half a check
             that only counts sends cannot tell from a broken one. */
          pourAway(null, { name: 'Walk Bar Dram' });
          out.alone = out.sent;

          const add = L.guestAdd(S.guests, 'Walk Mo', Date.now());
          S.guests = L.guestLink(add.guests, add.key, 'uid-walk-away');
          SHARED.shelves = Object.assign({}, SHARED.shelves || {},
            { 'uid-walk-away': { name: 'Walk Mo' } });
          pourAway(null, { name: 'Walk Bar Dram', guests: [add.key] });

          const undo = [...document.querySelectorAll('#toast button')]
            .filter(b => /Undo/.test(b.textContent))[0];
          if (undo) undo.click();
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        window.shareTasting = realShare;
        window.unshareTasting = realUn;
        try { closeModal(); } catch (e) {}
        const t = document.getElementById('toast');
        if (t) { t.classList.remove('on'); t.innerHTML = ''; }
        S.guests = JSON.parse(wasGuests);
        S.history = JSON.parse(wasHist);
        SHARED.shelves = JSON.parse(wasShelves);
        FB.user = wasUser;
        return out;
      });
      if (away.err) {
        failures.push('guest: the pour at a bar could not be driven - '
          + away.err);
      } else if (away.alone !== 0) {
        failures.push('guest: a pour at a bar with nobody there was sent '
          + 'to somebody anyway');
      } else if (away.sent !== 1) {
        failures.push('guest: a pour at a bar for a linked buddy reached '
          + 'nobody - it was sent ' + away.sent + ' time(s)');
      } else if (away.who !== 'uid-walk-away') {
        failures.push('guest: the bar pour was sent to "' + away.who
          + '" rather than the account the guest is linked to');
      } else if (away.name !== 'Walk Bar Dram') {
        failures.push('guest: the bar pour reaches them as "' + away.name
          + '" rather than the bottle that was poured');
      } else if (away.hasK !== false) {
        failures.push('guest: the bar pour carries a product key, which no '
          + 'pour out has - the reader resolves it by name');
      } else if (away.took !== 1) {
        failures.push('guest: undoing a shared bar pour left it standing on '
          + 'their record');
      }
    }

    /* THE TWO TABS AT THE TOP OF A LOOK BACKWARD. Two panels showing at
       once, or neither, is the failure a tabbed pair has; show(name) only
       moves a class, so this drives the chips themselves. */
    {
      const tabs = await page.evaluate(() => {
        const wasWhere = POUR.where;
        const wasHist = POUR.hist;
        const out = { chips: 0, onGuests: '', onPours: '', err: '' };
        const seen = () => {
          /* WHAT RENDERS, not what the attribute says. A hidden panel
             measures as a box of zeros and `display:none` is not inherited,
             so the attribute is the weaker question - and it was the one
             that read a row as hidden while it was on the screen. */
          const up = id => {
            const e = document.getElementById(id);
            return e && e.getClientRects().length ? id : '';
          };
          return [up('histBody'), up('recapBody'), up('guestsBody')]
            .filter(Boolean).join('+');
        };
        try {
          POUR.where = 'history';
          POUR.hist = 'pours';
          renderPourWhere();
          const chip = label => [...document.querySelectorAll('#histTabs .chip')]
            .filter(c => c.textContent.trim() === label)[0];
          out.chips = document.querySelectorAll('#histTabs .chip').length;
          /* THE LABELS OFF L.HIST_TABS. Spelling them here is how renaming
             Guests to People broke this step rather than a check. */
          const say = {};
          L.HIST_TABS.forEach(r => { say[r[0]] = r[1]; });
          out.said = L.HIST_TABS.map(r => r[1]).join('/');
          if (!chip(say.guests) || !chip(say.pours)) {
            out.err = 'no tabs saying ' + out.said; throw 0;
          }
          chip(say.guests).click();
          out.onGuests = seen();
          chip(say.pours).click();
          out.onPours = seen();
        } catch (e) { if (e) out.err = String(e && e.message || e); }
        POUR.where = wasWhere;
        POUR.hist = wasHist;
        try { renderPourWhere(); } catch (e) {}
        return out;
      });
      if (tabs.err) {
        failures.push('history: the two tabs could not be driven - '
          + tabs.err);
      } else if (tabs.chips !== 2) {
        failures.push('history: it draws ' + tabs.chips + ' tabs, not two');
      } else if (tabs.onGuests !== 'guestsBody') {
        failures.push('history: pressing Guests shows "' + tabs.onGuests
          + '" rather than the guests page alone');
      } else if (tabs.onPours !== 'histBody+recapBody') {
        failures.push('history: pressing Pours shows "' + tabs.onPours
          + '" rather than the pours and the write-up');
      }
    }

    /* AND PUT IT ALL BACK. The guest, the pour and the toast: this step
       proved what it came to prove and owes the rest of the walk the shelf
       it started with. */
    await page.evaluate(was => {
      const w = JSON.parse(was);
      S.guests = w.guests;
      S.history = w.history;
      GUEST.who = '';
      GUEST.seed = null;
      try { save_(); } catch (e) {}
    }, before);
  }

  /* A WRITE-UP THAT CANNOT BE USED MUST BE ASKED FOR ONCE, NOT FOREVER.
     latelyBlock redraws after a failure and the redraw IS the ask, so an
     unusable reply asked again immediately and again - 409 posts in 1.2
     seconds, each one a real call and a real charge in production, stopping
     only when the day's lookup allowance ran out. It was invisible because
     no harness had ever poured with a reply the recap parser rejects.
     Screen code, so no assertion can reach it; this is the guard. */
  step('a write-up that comes back unusable is asked for once');
  {
    const r = await page.evaluate(async () => {
      const real = window.postWithRetry;
      let calls = 0;
      /* A REPLY THE RECAP PARSER CANNOT USE, which is the failing case: a
         200 with nothing recapText can read. */
      window.postWithRetry = () => {
        calls++;
        return Promise.resolve(new Response(JSON.stringify({ said: '' }),
          { status: 200, headers: { 'content-type': 'application/json' } }));
      };
      LATELY.busy = false;
      LATELY.tried = null;
      S.lately = {};
      S.lookupUrl = S.lookupUrl || 'http://app.local/service';
      /* ITS OWN SESSION TO WRITE UP. latelyBlock returns before asking
         anything when there are no recent sessions, which made this check
         vacuous the moment the step before it put the log back - and the
         "it never asked at all" branch below is what said so. A pour dated
         today, put back at the end. */
      const wasLog = S.history.slice();
      const firstKey = Object.keys(S.catalog)[0];
      S.history.push(L.logEntry('pour', { k: firstKey }, L.todayISO()));
      renderHistory(document.getElementById('histBody'));
      const host = document.getElementById('histBody');
      let threw = null;
      try { latelyBlock(host); } catch (e) { threw = String(e.message); }
      await new Promise(f => setTimeout(f, 1400));
      const after = calls;
      /* AND PRESSING ASK AGAIN STILL WORKS, which is the half a plain
         "stop asking" guard would have broken: a failure leaves no text, so
         the button has to draw on the failed mark instead. */
      const btn = document.querySelector('#histBody .againbtn');
      if (btn) btn.click();
      await new Promise(f => setTimeout(f, 900));
      window.postWithRetry = real;
      LATELY.tried = null;
      S.history = wasLog;
      S.lately = {};
      return { calls: after, threw: threw, hasAgain: !!btn,
               afterPress: calls };
    });
    if (r.threw) failures.push('lately: it threw — ' + r.threw);
    if (r.calls > 1) {
      failures.push('lately: an unusable write-up was asked for ' + r.calls
        + ' times, not once — every one is a real call and a real charge');
    }
    if (!r.calls) {
      failures.push('lately: it never asked at all, so this check proves '
        + 'nothing');
    }
    if (!r.hasAgain) {
      failures.push('lately: a failed write-up offers no way to ask again, '
        + 'which is the one moment the button is wanted');
    }
    if (r.hasAgain && r.afterPress <= r.calls) {
      failures.push('lately: Ask again did not ask (' + r.calls + ' then '
        + r.afterPress + ')');
    }
  }

  step('with a guest walks all four rungs');
  {
    /* Arrive at the tab first: the step before this one navigates away,
       and a chip on a hidden screen is a click that waits thirty seconds
       and then fails for the wrong reason. */
    await page.locator('nav button[data-scr="pour"]').click();
    await page.waitForTimeout(100);
    await page.locator('#pourWhere button', { hasText: 'With a guest' }).click();
    await page.waitForTimeout(100);
    await page.locator('#guestBody input').fill('Lagavulin');
    await page.waitForTimeout(160);
    const hits = await page.locator('#guestBody .recent .item').count();
    if (!hits) {
      failures.push('guest: naming a bottle offers no matches');
    } else {
      await page.locator('#guestBody .recent .item').first().click();
      await page.waitForTimeout(120);
      for (const rung of ['Keep it in the house', 'Next door',
                          'Down the road', 'Across the pond']) {
        await page.locator('#guestBody .chip', { hasText: rung }).click();
        await page.waitForTimeout(80);
        const n = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('#guestBody .sheet')];
          const last = cards[cards.length - 1];
          return last ? last.querySelectorAll('.item').length : 0;
        });
        if (!n) failures.push('guest: "' + rung + '" suggests nothing');
      }
      /* THE SIXTH VIEW, which is not a rung. It must offer something, and it
         must offer something DIFFERENT from the rung before it - a view that
         reorders the same list is not a view. Driven in sequence, after the
         four rungs, because the chip carries state the others set. */
      const tasteChip = page.locator('#guestBody .chip',
        { hasText: 'Tastes like it' });
      if (await tasteChip.count()) {
        const before = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('#guestBody .sheet')];
          const last = cards[cards.length - 1];
          return last ? [...last.querySelectorAll('.item .nm')]
            .map(n => n.textContent) : [];
        });
        await tasteChip.click();
        await page.waitForTimeout(90);
        const after = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('#guestBody .sheet')];
          const last = cards[cards.length - 1];
          return last ? [...last.querySelectorAll('.item .nm')]
            .map(n => n.textContent) : [];
        });
        if (!after.length) {
          failures.push('guest: the taste view suggests nothing');
        } else if (after.join('|') === before.join('|')) {
          failures.push('guest: the taste view is the same list as the rung');
        }
        const head = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('#guestBody .sheet')];
          const last = cards[cards.length - 1];
          const h = last && last.querySelector('h3');
          return h ? h.textContent : '';
        });
        if (!/tastes like it/i.test(head)) {
          failures.push('guest: the taste view is headed "' + head + '"');
        }
      }
    }
    /* IT FAILS OUTWARD AND SAYS SO. BZ: if I have just one bottle that is
       also their favorite, we can't stay home, we have to go next door.
       That sentence is the feature - silently substituting is how an app
       loses somebody's trust - and nothing was driving it. A shelf holding
       exactly one bottle from the named maker has no house rung at all. */
    const moved = await page.evaluate(() => {
      const seed = Object.values(S.catalog).filter(p =>
        p && p.dist && L.isWhisky(p))[0];
      const only = Object.values(S.catalog).filter(p =>
        p.dist === seed.dist).length;
      const others = Object.values(S.catalog)
        .filter(p => p.sub === seed.sub && p.dist !== seed.dist).slice(0, 3);
      const thin = [seed].concat(others);
      const r = L.pourFor(seed, 'house', thin,
        (window.MAPDATA && MAPDATA.subCountry) || L.SUB_COUNTRY, {});
      return { housed: only, rung: r.rung, moved: r.moved,
               got: r.list.length };
    });
    if (moved.rung === 'house') {
      failures.push('guest: an empty house rung did not step out');
    }
    if (!moved.moved) {
      failures.push('guest: it stepped out without admitting it');
    }
    if (!moved.got) {
      failures.push('guest: it stepped out and still found nothing');
    }

    /* AND AN ANSWER THAT IS NOT A BOTTLE. BZ's son, asked what he drinks:
       "dark beer". A good answer, and the ladder has no rung for it - so
       the box takes it as a phrase and brings the gentle end of the shelf
       instead of pretending it is a whisky. */
    await page.locator('#guestBody input').fill('dark beer');
    await page.waitForTimeout(180);
    const offered = await page.locator('#guestBody .recent .btn')
      .allTextContents();
    if (!offered.some(t => /find something/i.test(t))) {
      failures.push('guest: a phrase offered no way forward — '
        + offered.join(','));
    } else {
      await page.locator('#guestBody .btn', { hasText: 'Find something' })
        .click();
      await page.waitForTimeout(160);
      const soft = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#guestBody .sheet')];
        const last = cards[cards.length - 1];
        return { head: (last.querySelector('h3') || {}).textContent || '',
                 n: last.querySelectorAll('.item').length };
      });
      if (!soft.n) failures.push('guest: a phrase suggested nothing');
      if (!/dark beer/.test(soft.head)) {
        failures.push('guest: the answer did not say what it was for — '
          + soft.head);
      }
    }

    /* A bottle nobody owns and the library has not got must still offer a
       way in - BZ: I need to be able to enter a bottle that I don't have
       and that the library does not have. */
    await page.locator('#guestBody input').fill('Yamazaki 55');
    await page.waitForTimeout(180);
    const look = await page.locator('#guestBody .recent .btn')
      .allTextContents();
    if (!look.some(t => /look up/i.test(t))) {
      failures.push('guest: an unknown bottle offered no lookup — '
        + look.join(','));
    }

    await page.locator('#pourWhere button', { hasText: 'At home' }).click();
    await page.waitForTimeout(80);
  }

  /* THE SERVICE DOORS, DRIVEN. Ten call sites were rerouted through
     postWithRetry and askService on 2026-09-10 on the strength of the
     linter and this walk - neither door had a single assertion behind it.
     readService is what turns a stale Apps Script deployment into a
     sentence instead of a parser complaining about a bracket, which is the
     exact failure that cost BZ a rules paste he did not need. */
  /* THE CAMERA SHEET MUST SAY WHAT IT IS READING. BZ: taking a photo to
     import a shelf serves up the bottle photo page, not the shelf photo
     page - big miss. Lifting eleven duplicated lines into pickShelfPhotos
     carried the FILES and dropped the WORDS, so both shelf reads opened a
     sheet headed "Photograph the label". Nothing could see it: the unit
     suite cannot call a render function and the walk was not opening this
     sheet at all. */
  /* THE SHEET ITSELF, not the words on it.

     BZ reported this three times and I answered a different question
     twice: "the shelf photo needs to be the same as the bar wall photo
     feature, not a bottle specific photo". His screenshot showed the sheet
     correctly headed PHOTOGRAPH YOUR SHELF with four BOTTLE panels
     underneath - Front, Back, Another side, One more, captioned about the
     barcode and the grain bill. Right title, wrong body, and the check
     here only ever read the title.

     So it opens the real sheet and looks at what is in it. A shelf picker
     has one way to add a photograph and no named faces; the bottle picker
     has four. */
  /* EVERY CIRCLE ON THE MAP DOES THE SAME THING. BZ asked whether
     clicking one could open the shelf; I wired the COUNTRY circles to
     jump and left the distillery and Scotch-region circles drawing an
     inline card, so two of three kinds behaved differently and the card
     could land below the fold - which reads as nothing happening. BZ,
     plainly: no it does not.

     A map with three kinds of circle and two behaviours is a map you have
     to learn. This drives every pin the map draws and requires all of
     them to land on the shelf with a set. */
  /* THE FILTER PANEL HAS A WAY OUT AT ITS FOOT. BZ: filter got stuck,
     mobile, clear all not working. One trap with two halves - the only
     control that closes the panel is the More filters chip at the TOP,
     and on a phone the panel is taller than the screen, so by the time
     somebody reaches the foot there is nothing in view that closes it.
     Then Clear all, the one button in reach, correctly does nothing when
     no filters are on, which reads as broken. */
  step('the filter panel can be closed from its foot');
  {
    const r = await page.evaluate(() => {
      S.filters.showMore = true;
      renderShelfFilters();
      const done = document.getElementById('filtersDone');
      if (!done) return { found: false };
      const before = !!S.filters.showMore;
      done.click();
      return { found: true, before: before, after: !!S.filters.showMore,
               says: done.textContent.trim() };
    });
    if (!r.found) {
      failures.push('filters: nothing at the foot of the panel closes it');
    } else if (r.after) {
      failures.push('filters: the foot control did not close the panel');
    }
  }

  step('every circle on the map opens the shelf');
  {
    const r = await page.evaluate(() => {
      /* The shelf this test borrows, put back at the end. Emptying it
         instead left Home with no summary tiles, which is the same fault
         one step further on: a test that breaks its neighbours reports
         its own mess as somebody else's bug. */
      const hadBottles = S.bottles;
      S.bottles = Object.keys(S.catalog).slice(0, 60).map((k, i) =>
        ({ id: 'MB' + i, k: k, status: 'open', got: '2026-01-01' }));
      rebuildCatalog();
      renderMap();
      const svg = document.getElementById('map');
      const pins = svg ? svg.querySelectorAll('g[data-n]') : [];
      const out = [];
      for (let i = 0; i < pins.length && i < 8; i++) {
        S.filters.keys = []; S.filters.keysFrom = '';
        goTo('map');
        pins[i].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        out.push({
          landed: !!document.querySelector('#scr-shelf.on'),
          keys: (S.filters.keys || []).length,
          from: S.filters.keysFrom || ''
        });
      }
      /* PUT IT BACK. This tap-tests the map by leaving the shelf
         filtered to a key set, and the steps below it look at the shelf
         and found no type tiles - a test that breaks its neighbours is
         reporting its own mess as somebody else's bug. */
      S.filters.keys = []; S.filters.keysFrom = '';
      S.bottles = hadBottles;
      rebuildCatalog();
      renderShelfFilters(); renderShelf(); renderHome();
      return { drawn: pins.length, taps: out };
    });
    if (!r.drawn) {
      failures.push('map: no circles drawn, so nothing could be tapped');
    }
    r.taps.forEach((t, i) => {
      if (!t.landed) {
        failures.push('map: circle ' + (i + 1) + ' did not open the shelf');
      }
      if (!t.keys) {
        failures.push('map: circle ' + (i + 1) + ' opened the shelf with '
          + 'no bottles behind it');
      }
      if (!t.from) {
        failures.push('map: circle ' + (i + 1) + ' did not say where the '
          + 'list came from');
      }
    });
  }

  /* MANAGE FIRST, IMPORT FOLDED. BZ: import is once or infrequent while
     manage is more frequent - please reorder shelf setting accordingly
     and use folds. A fold that will not open is worse than no fold, so
     this drives it rather than reading the source. */
  /* A SCAN ROW FITS A PHONE. BZ, with a screenshot: borderlines
     unusable. The buttons were flex:none, so they held their width while
     a forty-character whisky name was crushed into what was left and ran
     off the right edge.

     Driven with the longest name on his shelf rather than a short one,
     because a row only breaks when the name is long - which is exactly
     when somebody needs to read it. */
  /* THE TOP OF THE GAUGE IS FULL.

     BZ: my shopping page thinks this is nearly empty - somewhere your
     math is backwards. It was, and it was the SCALE: writing-mode
     vertical-lr with direction ltr puts the MINIMUM at the top, so the
     top of the track stored 10 and the bottom stored 100. He set a bottle
     near the top meaning full, it stored 10, and Shop correctly called it
     nearly out. The gauge was the liar.

     `direction:rtl` was there originally and I removed it while chasing
     an off-centre dot, without checking what else it was holding up.
     Nothing in the app can see this - it is between the browser and a
     pointer - so it is DRIVEN: click each end of the track and read the
     value back, which is the test that would have caught it the first
     time. */
  /* NOTHING RUNS OFF THE EDGE, ON ANY SCREEN.

     BZ: fix the text and scan every page, every modal, everything and
     fix any text wrap issues. How many times are we going to cover the
     same ground? Fair - I had been fixing this one screen at a time as
     he found them, which is how the same fault kept appearing somewhere
     new.

     This walks every screen with a real shelf on it and fails on two
     things: a leaf whose text is CLIPPED by white-space:nowrap, and
     anything sitting past the right edge that is not inside a deliberate
     horizontal scroller. */
  /* COUNTING THE SHELF, AND PUTTING IT DOWN. BZ: we should build a shelf
     setting tool to do a physical inventory, check bottles off a list.

     The property that matters is not the ticking - it is that stopping
     halfway retires nothing, because an inventory that quietly retires
     fourteen bottles when somebody got bored is worse than none. */
  step('a shelf count survives being put down');
  {
    const r = await page.evaluate(async () => {
      S.catalog = { a: { k: 'a', name: 'Ardbeg 10', dist: 'Ardbeg',
                         sub: 'scotch' },
                    b: { k: 'b', name: 'Blanton', dist: 'BT',
                         sub: 'bourbon' } };
      S.bottles = [{ id: 'i1', k: 'a', status: 'open' },
                   { id: 'i2', k: 'b', status: 'open' }];
      S.invWalk = {};
      rebuildCatalog();
      inventoryScreen();
      await new Promise(r2 => setTimeout(r2, 120));
      const m = document.getElementById('modalBody')
        || document.querySelector('.modal');
      const ticks = [...m.querySelectorAll('.iconchip')];
      if (!ticks.length) return { no: 'no tick buttons' };
      ticks[0].click();                       // found the first
      const saved = JSON.parse(JSON.stringify(S.invWalk));
      closeModal();
      /* Put it down and pick it up. */
      inventoryScreen();
      await new Promise(r2 => setTimeout(r2, 120));
      const m2 = document.getElementById('modalBody')
        || document.querySelector('.modal');
      const kept = Object.keys(S.invWalk).length;
      const finish = [...m2.querySelectorAll('button')]
        .filter(b2 => /Finish/.test(b2.textContent))[0];
      const label = finish ? finish.textContent.trim() : '';
      closeModal();
      return { saved: Object.keys(saved).length, kept: kept,
               label: label };
    });
    if (r.no) {
      failures.push('inventory: ' + r.no);
    } else {
      if (r.saved !== 1) {
        failures.push('inventory: a tick did not record');
      }
      if (r.kept !== 1) {
        failures.push('inventory: the count did not survive being closed');
      }
      /* AND IT SAYS WHAT FINISHING WOULD DO, rather than doing it
         quietly. */
      if (!/unchecked count as missing/.test(r.label)) {
        failures.push('inventory: finishing early does not warn — "'
          + r.label + '"');
      }
    }
  }

  /* NOTHING TOO SMALL TO PRESS. A sweep of every screen found exactly
     one control under the size at which people start missing - the map's
     zoom pair at 33px - which is the kind of thing nobody reports and
     everybody suffers. */
  step('no control is too small to press');
  {
    const small = await page.evaluate(async () => {
      const out = [];
      const seen = {};
      const look = where => {
        document.querySelectorAll('button, a, input, select').forEach(e => {
          if (!e.offsetParent) return;
          const r = e.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          /* AN INLINE LINK IN A SENTENCE IS NOT A BUTTON. It is as tall as
             its line, which is what a link in prose is; the guideline is
             about controls you aim at. shots.js is where that rule is
             stated and where the real 44px floor lives - this one is an
             older, weaker 36px copy that never learned it, so the Privacy
             link in the Home footer failed here and passed there. Two
             checks answering one question is the thing rule 30d is for and
             one of them should go; until that is decided they must at
             least agree, because a guard that contradicts another teaches
             you to ignore whichever went red. */
          if (e.tagName === 'A' && getComputedStyle(e).display === 'inline') {
            return;
          }
          if (r.height < 36 || r.width < 24) {
            const k = where + ' .'
              + (String(e.className || '').split(' ')[0] || e.tagName);
            if (seen[k]) return;
            seen[k] = 1;
            out.push(k + ' is ' + Math.round(r.width) + 'x'
              + Math.round(r.height));
          }
        });
      };
      const screens = [...document.querySelectorAll('section.screen')]
        .map(e => e.id.replace(/^scr-/, ''));
      for (const s of screens) {
        goTo(s);
        await new Promise(r2 => setTimeout(r2, 60));
        look(s);
      }
      return out;
    });
    small.slice(0, 6).forEach(x => failures.push('tap: ' + x));
  }

  step('no text runs off the edge on any screen');
  {
    const bad = await page.evaluate(async () => {
      const W = window.innerWidth;
      const out = [];
      const look = where => {
        document.querySelectorAll('*').forEach(e => {
          if (!e.offsetParent || e.children.length) return;
          const r = e.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          const cs = getComputedStyle(e);
          const nowrap = cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre';
          const clipped = e.scrollWidth > e.clientWidth + 2;
          let anc = e.parentElement, scroller = false;
          while (anc) {
            const ac = getComputedStyle(anc);
            if (ac.overflowX === 'auto' || ac.overflowX === 'scroll') {
              scroller = true; break;
            }
            anc = anc.parentElement;
          }
          const past = scroller ? 0 : Math.round(r.right - W);
          if ((clipped && nowrap) || past > 2) {
            out.push(where + ': .'
              + (String(e.className || '').split(' ')[0] || e.tagName)
              + ' ' + (clipped ? 'clipped' : past + 'px past the edge')
              + ' — "' + (e.textContent || '').trim().slice(0, 24) + '"');
          }
        });
      };
      const screens = [...document.querySelectorAll('section.screen')]
        .map(e => e.id.replace(/^scr-/, ''));
      for (const s of screens) {
        goTo(s);
        await new Promise(r2 => setTimeout(r2, 60));
        look(s);
      }
      return out;
    });
    /* One line per distinct offender, or a broken screen reports fifty. */
    const seen = {};
    bad.forEach(x => { seen[x.split(' — ')[0]] = x; });
    Object.values(seen).slice(0, 6).forEach(x => failures.push('wrap: ' + x));
  }


  step('the top of the fill gauge is full, the foot is empty');
  {
    const box = await page.evaluate(() => {
      S.showFill = true;
      const k = Object.keys(S.catalog)[0];
      S.bottles = [{ id: 'FB1', k: k, status: 'open', fill: 50 }];
      rebuildCatalog();
      showBottle(k);
      const sl = document.querySelector('.fillrail input[type=range]');
      if (!sl) return null;
      const b2 = sl.getBoundingClientRect();
      return { x: b2.left + b2.width / 2, top: b2.top + 4,
               bottom: b2.bottom - 4 };
    });
    if (!box) {
      failures.push('fill gauge: no slider to measure');
    } else {
      await page.mouse.click(box.x, box.top);
      const atTop = await page.evaluate(() =>
        document.querySelector('.fillrail input[type=range]').value);
      await page.mouse.click(box.x, box.bottom);
      const atFoot = await page.evaluate(() =>
        document.querySelector('.fillrail input[type=range]').value);
      if (String(atTop) !== '100') {
        failures.push('fill gauge: the TOP of the track gives ' + atTop
          + ', not 100 — the scale is upside down');
      }
      /* BZ: bottom needs to be zero. The foot of a gauge is where empty
         belongs, and a rail whose lowest mark is 10 leaves the last tenth
         of the bottle unsayable. */
      if (String(atFoot) !== '0') {
        failures.push('fill gauge: the FOOT of the track gives ' + atFoot
          + ', not 0');
      }
    }
  }

  step('a library scan row fits a phone, name and all');
  {
    const r = await page.evaluate(async () => {
      const W = window.innerWidth;
      const row = el('div', 'item scanrow');
      const left = el('div');
      left.appendChild(el('div', 'nm', 'J. Mattingly Small Batch Rye '
        + 'Whiskey Private Barrel Select Cask Strength 2024'));
      left.appendChild(el('div', 'src',
        'Set it to Exclusive, or leave it if you meant Batched.'));
      row.appendChild(left);
      const acts = el('div', 'rowacts');
      ['\u2713', '\u2715'].forEach(t => {
        const c = el('button', 'chip iconchip');
        c.textContent = t;
        acts.appendChild(c);
      });
      row.appendChild(acts);
      document.body.appendChild(row);
      await new Promise(r2 => setTimeout(r2, 60));
      const over = [];
      row.querySelectorAll('*').forEach(e => {
        const bb = e.getBoundingClientRect();
        if (bb.right - W > 2) over.push(Math.round(bb.right - W));
      });
      const taps = [...row.querySelectorAll('.iconchip')].map(c => {
        const bb = c.getBoundingClientRect();
        return Math.min(bb.width, bb.height);
      });
      row.remove();
      return { over: over, taps: taps, width: W };
    });
    if (r.over.length) {
      failures.push('scan row at ' + r.width + 'px: '
        + Math.max.apply(null, r.over) + 'px past the right edge');
    }
    /* AND THE ICONS ARE TAPPABLE. A tick only as big as a tick is a tick
       somebody misses. */
    if (r.taps.some(t => t < 36)) {
      failures.push('scan row: an icon button is only '
        + Math.round(Math.min.apply(null, r.taps)) + 'px');
    }
  }

  /* THE SHELF TAB IS A NAMED SEQUENCE NOW (BZ, 2026-10-02): the shelf itself,
     importing, the files, starting over. The step that stood here held the older
     rule - Import led the page when the shelf was empty and trailed it when it
     did not (BZ, 2026-09-18, when it was a fold nobody could find) - and that
     rule is retired along with placeImport, so the check goes with it rather
     than being weakened into something that cannot fail.

     WHAT IS STILL WORTH HOLDING is that the tab draws its cards at all, in
     order, with a shelf and without one.

     FOUR SINCE 2026-12-17 ("We also can better organize shelf setting"). Six
     cards became three plus the gift links, because the first of the six was
     a catch-all holding a preference, two scans and two bulk edits. What a
     control IS settles where it goes: a setting you leave set, a job you run,
     or a file. This check is what makes that a rule rather than an intention,
     and it caught the regrouping on the build that did it. */
  step('the shelf tab draws its four cards in order, with a shelf and without');
  {
    const r = await page.evaluate(() => {
      const read = () => {
        const m = document.createElement('div');
        document.body.appendChild(m);
        shelfToolsInto(m);
        const heads = [...m.querySelectorAll('h3')].map(e => e.textContent.trim());
        document.body.removeChild(m);
        return heads.join(' | ');
      };
      S.showFill = true;
      const withShelf = read();
      const kept = S.bottles;
      S.bottles = [];
      rebuildCatalog();
      const empty = read();
      S.bottles = kept;
      rebuildCatalog();
      return { withShelf: withShelf, empty: empty };
    });
    /* GIFT LINKS LAST, and on this tab at all, since 2026-12-17 ("gift
       links may be better as a shelf setting than Account"): a link
       publishes your wish list, which is about the bottles. Its own card
       because it is a LIST rather than a control, and folding a list into
       one of the three above is what made the old first card a catch-all. */
    const want = 'Gift links | Settings | Your bottles | Your data and the library | Files and starting over';
    [['with a shelf', r.withShelf], ['with no shelf', r.empty]].forEach(
      ([when, got]) => {
        if (got !== want) {
          failures.push('shelf tab ' + when + ': cards read "' + got
            + '", wanted "' + want + '"');
        }
      });
  }
  step('a shelf photo asks for a shelf, not four bottle faces');
  {
    const sheet = await page.evaluate(() => {
      try { photographMyShelf(); } catch (e) { return { threw: e.message }; }
      const m = document.querySelector('#modal, .modal, #confirmModal');
      const txt = (m && m.innerText) || '';
      return {
        title: (m && (m.querySelector('h3, h2') || {}).textContent) || '',
        faces: ['Front', 'Back', 'Another side', 'One more']
          .filter(w => new RegExp('\\b' + w + '\\b').test(txt)).length,
        text: txt.slice(0, 200)
      };
    });
    if (sheet.threw) {
      failures.push('shelf photo: threw — ' + sheet.threw);
    } else {
      if (/label/i.test(sheet.title)) {
        failures.push('shelf photo: headed "' + sheet.title
          + '" — that is the bottle page');
      }
      if (!/shelf|menu/i.test(sheet.title)) {
        failures.push('shelf photo: the sheet never says shelf — "'
          + sheet.title + '"');
      }
      /* THE FAULT HE REPORTED: bottle faces under a shelf heading. */
      if (sheet.faces >= 2) {
        failures.push('shelf photo: ' + sheet.faces + ' bottle faces on a '
          + 'shelf sheet — ' + sheet.text.replace(/\s+/g, ' ').slice(0, 90));
      }
      /* And a shelf read must accept more than one photograph. */
      if (!/several photographs|one row each/i.test(sheet.text)) {
        failures.push('shelf photo: nothing says several photos are fine');
      }
    }
    await page.evaluate(() => { try { closeModal(); } catch (e) {} });
    await page.waitForTimeout(120);
  }

  /* LEAVING THE APP MUST NOT THROW THE READ AWAY. BZ: if I leave the app
     while the photo is processing, not close, just leave, the toast says
     the network was lost and nothing happens. A phone suspends a
     background tab's fetch; this was read as a dropped connection, the
     retry went straight into the same suspended state, and a shelf read he
     had waited fifty seconds for was lost because he glanced at something
     else. */
  step('a read survives the app being left');
  // Signed in: from service build 2.4.2 a paid call says who is asking.
  await signedIn(true);
  {
    const out = await page.evaluate(async () => {
      /* First attempt fails the way a suspended tab fails; the second
         succeeds, which is what coming back should allow. */
      /* A SUSPENDED TAB FAILS WHILE IT IS HIDDEN, which is the whole
         point: the first version of this test succeeded on the second
         call whatever the tab was doing, so it passed with the fix
         switched off - a guard that cannot fail. */
      let calls = 0, hidden = true;
      const realFetch = window.fetch;
      window.fetch = () => {
        calls++;
        if (hidden) return Promise.reject(new TypeError('Failed to fetch'));
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      };
      Object.defineProperty(document, 'hidden',
        { configurable: true, get: () => hidden });
      /* Away for longer than the old blind retry waited, so code that
         simply tries again after a moment fails and code that waits for
         the tab does not. */
      setTimeout(() => {
        hidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
      }, 2000);
      let said = '';
      try {
        const r = await postWithRetry('https://example.test/exec', '{}');
        said = 'ok:' + r.status;
      } catch (e) { said = 'threw:' + ((e && e.message) || e); }
      window.fetch = realFetch;
      delete document.hidden;
      return { said: said, calls: calls };
    });
    if (!/^ok:200/.test(out.said)) {
      failures.push('backgrounded read: ' + out.said
        + ' — it should wait and retry, not give up');
    }
    if (out.calls < 2) {
      failures.push('backgrounded read: only tried ' + out.calls
        + ' time(s) — it never came back for it');
    }
  }

  /* A DOOR THAT IS NOT THERE IS ASKED ONCE. BZ, on designing a flight:
     it was also kinda slow. The local designer takes six milliseconds; the
     wait was five seconds of round trip to an Apps Script that answers 404
     because the mode was never deployed - and the same five seconds again
     on the next press. */
  await signedIn(false);
  step('a missing service mode is only asked for once');
  // Signed in: from service build 2.4.2 a paid call says who is asking.
  await signedIn(true);
  {
    const r = await page.evaluate(async () => {
      let calls = 0;
      const realFetch = window.fetch;
      window.fetch = () => {
        calls++;
        return Promise.resolve(new Response('not found', { status: 404 }));
      };
      const ask = async () => {
        try {
          const res = await postWithRetry('https://example.test/exec',
            JSON.stringify({ mode: 'flight' }));
          await readService(res, 'flight');
          return 'ok';
        } catch (e) { return (e && e.message) || String(e); }
      };
      const first = await ask();
      const second = await ask();
      const third = await ask();
      window.fetch = realFetch;
      return { calls: calls, first: first, second: second, third: third };
    });
    /* TWICE BEFORE IT GIVES UP. BZ's log: shelf build failed HTTP 404 at
       16:54, again at 17:15, then answered in 18.8s at 17:18 - the same
       mode and the same deployment, sometimes a 404. Remembering the FIRST
       one would turn a transient failure into a dead feature for the rest
       of the session without ever reaching his service again. */
    /* FOUR, not two: a 404 is now RETRIED, because BZ's log showed reads
       that 404'd at 22 and 38 seconds sitting between reads that worked
       at 10 and 12 - transient, not a missing mode. So one press costs
       two round trips, and it takes two presses to conclude the door is
       gone. The third press costs nothing, which is what this measures. */
    if (r.calls !== 4) {
      failures.push('missing mode: asked the service ' + r.calls
        + ' times, want 4 — a 404 is retried once, and two presses is '
        + 'what proves the door is missing');
    }
    if (!/404/.test(r.third)) {
      failures.push('missing mode: the third press said "' + r.third
        + '" rather than naming the 404');
    }
  }

  /* AND ANY SUCCESS FORGETS THE MISSES. A mode that has just worked is
     not missing, whatever it did a minute ago. */
  await signedIn(false);
  step('a mode that works again is not remembered as dead');
  // Signed in: from service build 2.4.2 a paid call says who is asking.
  await signedIn(true);
  {
    const r2 = await page.evaluate(async () => {
      let calls = 0, fail = true;
      const realFetch = window.fetch;
      window.fetch = () => {
        calls++;
        return Promise.resolve(fail
          ? new Response('not found', { status: 404 })
          : new Response('{"ok":true}', { status: 200 }));
      };
      const ask = async () => {
        try {
          const res = await postWithRetry('https://example.test/exec',
            JSON.stringify({ mode: 'shelf' }));
          await readService(res, 'shelf');
          return 'ok';
        } catch (e) { return (e && e.message) || String(e); }
      };
      await ask();                 // one miss
      fail = false;
      const good = await ask();    // it works
      const after = calls;
      const again = await ask();   // and must be asked again
      window.fetch = realFetch;
      return { good: good, asked: calls - after, again: again };
    });
    if (r2.good !== 'ok') {
      failures.push('recovering mode: the second press said "' + r2.good
        + '" rather than working');
    }
    if (r2.asked !== 1) {
      failures.push('recovering mode: after a success the next press '
        + 'reached the service ' + r2.asked + ' times, want 1');
    }
  }

  /* A POST THAT ARRIVED AS A GET. BZ's log: a 35-second, 364KB shelf read
     that came back "name required" - doGet's answer to a missing ?name,
     not anything doPost can say. The request went out as a POST with
     mode:'shelf' and reached the single-bottle handler. */
  await signedIn(false);
  step('a lookup answer to a shelf question names the deployment');
  // Signed in: from service build 2.4.2 a paid call says who is asking.
  await signedIn(true);
  {
    const said = await page.evaluate(async () => {
      const real = window.fetch;
      window.fetch = () => Promise.resolve(
        new Response('{"error":"name required"}', { status: 200 }));
      let msg = '';
      try {
        const r = await postWithRetry('https://example.test/exec',
          JSON.stringify({ mode: 'shelf' }));
        await readService(r, 'shelf');
        msg = 'no complaint';
      } catch (e) { msg = (e && e.message) || String(e); }
      window.fetch = real;
      return msg;
    });
    if (!/deployment/i.test(said)) {
      failures.push('a GET answer to a shelf POST said "' + said
        + '" rather than naming the deployment');
    }
    if (/name required/.test(said)) {
      failures.push('it repeated the single-bottle handler\u2019s '
        + 'complaint, which sends somebody looking for a missing name');
    }
  }

  await signedIn(false);
  step('the service reader says what actually came back');
  {
    const said = await page.evaluate(async () => {
      const out = {};
      const run = async (label, body) => {
        try {
          const r = new Response(body, { status: 200 });
          const v = await readService(r, 'test');
          out[label] = 'parsed:' + JSON.stringify(v).slice(0, 30);
        } catch (e) { out[label] = (e && e.message) || String(e); }
      };
      await run('json', '{"items":[{"name":"A"}]}');
      await run('html', '<!DOCTYPE html><html><body>Sorry, unable to '
        + 'open the file</body></html>');
      await run('text', 'Exception: mode not handled');
      await run('broken', '{"items": [');
      return out;
    });
    if (!/^parsed:/.test(said.json || '')) {
      failures.push('service reader: good JSON did not parse — ' + said.json);
    }
    /* A DOCTYPE must name the deployment, because that is the fix. */
    if (!/deployment|web page/i.test(said.html || '')) {
      failures.push('service reader: a web page was not reported as one — '
        + said.html);
    }
    /* And a plain-text error must be QUOTED: "Exception: mode not handled"
       is worth more than any sentence written in advance. */
    if (!/mode not handled/.test(said.text || '')) {
      failures.push('service reader: the service\u2019s own words were '
        + 'dropped — ' + said.text);
    }
    if (/^parsed:/.test(said.broken || '')) {
      failures.push('service reader: truncated JSON was accepted');
    }
  }

  step('the keyboard does not move the nav bar');
  {
    const r = await page.evaluate(() => {
      const read = () => getComputedStyle(document.documentElement)
        .getPropertyValue('--app-h').trim();
      const before = read();
      const real = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(window.visualViewport), 'height');
      Object.defineProperty(window.visualViewport, 'height',
        { configurable: true, get: () => Math.round(window.innerHeight * 0.57) });
      setAppHeight();
      const withKb = read();
      navSelfHeal();
      const healed = read();
      Object.defineProperty(window.visualViewport, 'height', real);
      setAppHeight();
      return { before: before, withKb: withKb, healed: healed,
               inner: window.innerHeight + 'px' };
    });
    if (r.withKb !== r.inner) {
      failures.push('keyboard: the page shrank to ' + r.withKb
        + ' instead of staying ' + r.inner);
    }
    if (r.healed !== r.inner) {
      failures.push('keyboard: the self-heal put it back to ' + r.healed);
    }

    /* AND THE ONE SCREEN THAT IS THE EXCEPTION (BZ, 2026-09-28: "it still
       seem cut off"). A conversation must FIT above the keyboard, or the
       phone scrolls the whole app up to reach the box and takes the header
       and the top of the talk with it. An exception nobody checks is not a
       rule, so both sides are driven here. */
    const chat = await page.evaluate(() => {
      const read = () => getComputedStyle(document.documentElement)
        .getPropertyValue('--app-h').trim();
      S.guideOn = true;
      try { showGuideTab(); } catch (e) {}
      show('guide');
      const real = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(window.visualViewport), 'height');
      const want = Math.round(window.innerHeight * 0.57);
      Object.defineProperty(window.visualViewport, 'height',
        { configurable: true, get: () => want });
      setAppHeight();
      const onGuide = read();
      /* And off it again: every other screen keeps the old rule. */
      show('home');
      setAppHeight();
      const offGuide = read();
      Object.defineProperty(window.visualViewport, 'height', real);
      setAppHeight();
      S.guideOn = false;
      try { showGuideTab(); } catch (e) {}
      return { onGuide: onGuide, offGuide: offGuide,
        want: want + 'px', full: window.innerHeight + 'px' };
    });
    if (chat.onGuide !== chat.want) {
      failures.push('keyboard: the guide stayed ' + chat.onGuide
        + ' instead of fitting into the ' + chat.want + ' a keyboard leaves, '
        + 'so the talk is scrolled behind it');
    }
    if (chat.offGuide !== chat.full) {
      failures.push('keyboard: a screen that is not the guide shrank to '
        + chat.offGuide + ' instead of staying ' + chat.full);
    }
  }

  step('spin is centered and its picker holds one line');
  await page.locator('nav button[data-scr="pour"]').click();
  await page.waitForTimeout(100);
  {
    await page.evaluate(() => {
      SHARED.shelves = { u1: { name: 'Not Smoky Bill', bottles: [] },
                         u2: { name: 'Tyson', bottles: [] },
                         u3: { name: 'SmokyBill', bottles: [] } };
      SHARED.names = { u1: 'Not Smoky Bill', u2: 'Tyson', u3: 'SmokyBill' };
      renderReels(); renderMatchRow();
    });
    await page.waitForTimeout(100);
    const spin = await page.locator('#spinBtn').boundingBox();
    const scr = await page.locator('#scr-pour').boundingBox();
    if (spin && scr) {
      const off = Math.abs((spin.x + spin.width / 2) - (scr.x + scr.width / 2));
      if (off > 2) {
        failures.push('pour: Spin is ' + Math.round(off) + 'px off center');
      }
    }
    const row = await page.locator('#matchRow').boundingBox();
    if (row && row.height > 56) {
      failures.push('pour: the shelf picker wrapped to '
        + Math.round(row.height) + 'px with three buddies');
    }
    await page.evaluate(() => {
      SHARED.shelves = {}; SHARED.names = {}; renderMatchRow();
    });
  }

  /* A BLANK SLOT TAKES THE SAME ROOM AS A POUR, or the reels above the
     payout move every time the machine pays out fewer than three. The mark's
     box claimed the glass's cap in its own comment and took 96px where the
     glass takes 56, and the blank carried the name spacer without the
     proof's - 213px against 184. Measured as the difference between the two
     rows rather than against a number, which would only ever be true of
     today's type. */
  step('a payout row is the same height whether or not a slot is blank');
  {
    const h = await page.evaluate(() => {
      const row = () => Math.round(
        document.getElementById('payline').getBoundingClientRect().height);
      const was = L.pourGlasses;
      /* BOTH ENDS ARE BUILT HERE, not taken from what the reels happen to
         pay out. The walk's own shelf pays out fewer than three, so the
         full render already held blanks and the two measurements agreed
         whatever the markup did - the mutant that put the fault back
         passed. And the three are plain CATALOGUE rows rather than pourable
         ones: pourGlasses is stubbed, so nothing here asks whether a bottle
         is open, and asking it anyway made the check depend on the one
         thing it is not about. */
      const all = Object.values(S.catalog).slice(0, 3).map(p => ({ k: p.k }));
      if (all.length < 3) return { full: 0, one: 0, marks: 0, thin: true };
      L.pourGlasses = () => all;
      renderPayline();
      const full = row();
      L.pourGlasses = () => all.slice(0, 1);
      renderPayline();
      const one = row();
      const marks = document.querySelectorAll('#payline .glass.mark').length;
      L.pourGlasses = was;
      renderPayline();
      return { full: full, one: one, marks: marks };
    });
    if (h.thin) {
      failures.push('pour: fewer than three pourable bottles, '
        + 'so the payout height check proved nothing');
    } else if (!h.marks) {
      failures.push('pour: the one-pour payout drew no blank slot, '
        + 'so the height check proved nothing');
    } else if (h.full !== h.one) {
      failures.push('pour: a payout with ' + h.marks + ' blank slot(s) is '
        + h.one + 'px where three pours are ' + h.full + 'px');
    }
  }

  /* THE ANSWER IS NOT SET IN THE SMALLEST TYPE ON THE CARD.
     BZ, reading a Boss Hog verdict: text is too small, this is the
     important stuff. The whole block inherited .looknote at 12px muted —
     the size meant for a passing note — so the answer and the reasoning
     were the least legible things on a screen somebody is reading at a
     bar. Measured rather than eyeballed, because "looks bigger" is how it
     drifts back. */
  step('the verdict is not the smallest type on its own card');
  {
    const sz = await page.evaluate(() => {
      const box = document.createElement('div');
      box.className = 'looknote ok';
      document.body.appendChild(box);
      const add = (c, t) => {
        const d = document.createElement('div');
        d.className = c; d.textContent = t; box.appendChild(d); return d;
      };
      const facts = add('src', 'WhistlePig \u00b7 104 proof \u00b7 rye');
      const verdict = add('nm', 'Order it');
      const why = add('sub', 'You have 1 from WhistlePig on your shelf.');
      const px = e => parseFloat(getComputedStyle(e).fontSize);
      const out = { facts: px(facts), verdict: px(verdict), why: px(why) };
      document.body.removeChild(box);
      return out;
    });
    if (!(sz.verdict > sz.facts)) {
      failures.push('verdict: the answer is ' + sz.verdict + 'px against '
        + sz.facts + 'px context \u2014 it is not the largest thing on '
        + 'its own card');
    }
    if (sz.why < 14) {
      failures.push('verdict: the reasoning is ' + sz.why
        + 'px, under reading size on a phone');
    }
  }

  /* A CONTROL DOES NOT LIVE INSIDE THE THING IT CONTROLS.
     BZ: noticed the scroll with the pills, such a bad design, put the
     text where I cant read it. The dimension pills were drawn into
     #shopScroll, so they inherited its overflow — and on the answering
     screen, where that box is deliberately short, the caption scrolled
     out of sight and the row grew a scrollbar of its own. The search row
     above them had been kept outside for exactly this reason since it was
     written; the pills were not.
     Checked on the answering screen, because that is the only place the
     scroller is short enough for it to show. */
  /* A SHELF READ GETS THE ROOM. BZ, 2026-09-15: I photoed a shelf and the
     content was buried on a small scroll. The wishlist held the fixed foot
     of the store screen and the read was left the scroller's 54px
     minimum. Measured at phone size, with a read on screen and a wishlist
     to push against it. canScan() needs a camera API a headless browser
     does not have, so one is stood in, or the read never draws at all. */
  step('a shelf read on the store screen gets the room');
  {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        Object.defineProperty(navigator, 'mediaDevices', { configurable: true,
          value: { getUserMedia: () => Promise.reject(new Error('walk')) } });
      }
      const was = { url: S.lookupUrl, mode: S.shopMode, wish: S.wish };
      S.lookupUrl = S.lookupUrl || 'https://example.invalid/x';
      S.shopMode = 'store';
      if (!(S.wish && S.wish.length)) {
        S.wish = [{ name: 'A Wanted Bottle', why: 'walk' },
                  { name: 'Another Wanted Bottle', why: 'walk' }];
      }
      const q = document.getElementById('shopQ');
      if (q) q.value = '';
      AWAY.result = { items: Array.from({ length: 14 }, (_, i) =>
        ({ name: 'Read Bottle ' + i, own: false, want: false, proof: 100,
           sure: 'high' })), take: 'A take.', read: '', owned: 0, wanted: 0 };
      renderShop();
      const sc = document.getElementById('shopScroll');
      const out = { h: sc ? sc.clientHeight : 0, vh: window.innerHeight };
      AWAY.result = null;
      S.lookupUrl = was.url; S.shopMode = was.mode; S.wish = was.wish;
      renderShop();
      return out;
    });
    if (r.h < r.vh * 0.4) {
      failures.push('shop: a shelf read gets ' + r.h + 'px of a ' + r.vh
        + 'px screen — the results are buried in a small scroll');
    }
  }

  /* WHAT AM I MISSING, ON SHOP (BZ, 2026-09-15: the Shelf box searches and
     asking moves to Shop, the planning screen). The box sits in the markup
     like the store search, so typing survives a redraw; the free half
     answers as you type, and Look further is the paid half. */
  step('the planning screen answers what am I missing');
  {
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      window.__walkWas = { mode: S.shopMode, url: S.lookupUrl, dim: S.shopDim };
      S.lookupUrl = S.lookupUrl || 'https://example.invalid/x';
      S.shopMode = 'plan'; S.shopDim = null;
      renderShop();
    });
    const box = page.locator('#shopAskQ');
    if (!(await box.count()) || !(await box.isVisible())) {
      failures.push('shop plan: no question box on the planning screen');
    } else {
      await box.fill('what bourbon am I missing');
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const out = document.getElementById('shopAskOut');
        const act = document.activeElement;
        return {
          card: !!out,
          text: out ? out.textContent : '',
          further: out ? Array.from(out.querySelectorAll('button'))
            .some(b => /Look further/.test(b.textContent)) : false,
          focused: act ? act.id : ''
        };
      });
      if (!r.card) {
        failures.push('shop plan: a question drew no answer');
      } else {
        if (!/Bourbon/.test(r.text)) {
          failures.push('shop plan: "what bourbon am I missing" did not hear bourbon');
        }
        if (!/NOT ON YOUR SHELF YET/.test(r.text)) {
          failures.push('shop plan: no Not on your shelf yet list');
        }
        if (!r.further) failures.push('shop plan: no Look further button');
      }
      if (r.focused !== 'shopAskQ') {
        failures.push('shop plan: typing lost the box (' + (r.focused || 'nothing') + ' has focus)');
      }
      await box.fill('');
    }
    await page.evaluate(() => {
      const w = window.__walkWas || {};
      S.shopMode = w.mode; S.lookupUrl = w.url; S.shopDim = w.dim;
      renderShop();
    });
    await page.waitForTimeout(80);
  }

  /* A FINISHED LOOKUP TAKES ITS "LOOKING IT UP" NOTE WITH IT. The review of
     2026-09-15 found "Nothing you own matches that. Looking it up…" still on
     the screen seven seconds after the answer had been written into the
     form, which reads as stuck. The stand-in service at app.local answers
     whatever is asked, so a name nothing knows gets an answer. */
  step('a finished lookup clears its looking-it-up note');
  {
    await signedIn(true);
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      window.__walkLook = { url: S.lookupUrl, mode: S.shopMode,
                            shop: S.shop, found: S.shopFound };
      S.lookupUrl = 'http://app.local/lookup';
      S.shopMode = 'store';
      renderShop();
    });
    await page.locator('#shopQ').fill('Zzzqx Nonesuch Whisky');
    await page.waitForTimeout(400);
    const before = await page.evaluate(() =>
      !!document.getElementById('shopPending'));
    const look = page.locator('#scr-shop button', { hasText: /Look it up/ }).first();
    if (!(await look.count())) {
      failures.push('shop: no Look it up button for a name nothing knows');
    } else {
      await look.click();
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => ({
        pending: !!document.getElementById('shopPending'),
        note: ((document.querySelector('#shopDims .looknote') || {})
          .textContent || '').trim()
      }));
      if (!before) {
        failures.push('shop: a name nothing knows showed no looking-it-up note');
      }
      if (after.pending) {
        failures.push('shop: "Looking it up" stayed on the screen after the '
          + 'answer came back (' + after.note.slice(0, 60) + ')');
      }
    }
    await page.locator('#shopQ').fill('');
    await page.evaluate(() => {
      const w = window.__walkLook || {};
      S.lookupUrl = w.url; S.shopMode = w.mode;
      S.shop = w.shop || {}; S.shopFound = w.found || null;
      renderShop();
    });
    await signedIn(false);
    await page.waitForTimeout(80);
  }

  step('the store search is a name and a button, nothing else');
  {
    /* ON SCREEN FIRST. A height measured on a hidden screen is zero, which
       is how the first version of this reported a caption that was in
       fact there — the same trap the masthead check fell into. */
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const scr = document.getElementById('scr-shop');
      if (!scr) return { err: 'no shop screen' };
      S.shopMode = 'store';
      const q = document.getElementById('shopQ');
      if (q) q.value = 'stagg';
      renderShop();
      const field = document.getElementById('shopQ');
      const look = document.getElementById('shopLookBtn');
      const dims = document.getElementById('shopDims');
      if (!field || !look) return { err: 'no search field or lookup button' };
      const f = field.getBoundingClientRect();
      const l = look.getBoundingClientRect();
      return {
        /* BZ: we have a screen for suggestions so let's remove the pills
           here — we are conflating two things. An axis is the shape of a
           SUGGESTION; this is somebody in a shop with a name. */
        pills: scr.querySelectorAll('.dimrow').length,
        /* BZ: the filling bottle remains too far from the data entry
           point, copy the taste version. */
        gap: Math.round(l.top - f.bottom),
        tall: Math.round(l.height),
        slotScrolls: dims ? dims.scrollHeight > dims.clientHeight + 1 : false
      };
    });
    if (r.err) { failures.push('store search: ' + r.err); }
    else {
      if (r.pills) {
        failures.push('store search: ' + r.pills + ' dimension row(s) back '
          + 'on the search screen \u2014 that is the suggestion screen\u2019s job');
      }
      if (!r.tall) {
        failures.push('store search: the lookup button has no height');
      }
      if (r.gap > 40) {
        failures.push('store search: the lookup button is ' + r.gap
          + 'px below the field \u2014 the progress shows where nobody is '
          + 'looking');
      }
      if (r.slotScrolls) {
        failures.push('store search: the slot under the field scrolls');
      }
    }
    /* PUT THE WALK BACK WHERE IT WAS. This left Shop showing, so the next
       step measured a hidden screen and reported a pick list 0px tall.
       Second time one of my own checks has broken a later one by leaving
       the page somewhere it did not find it — the settings step wiped the
       Learn screen the same way. A check that damages the walk is worse
       than no check. */
    await page.locator('nav button[data-scr="home"]').click();
    await page.waitForTimeout(200);
  }

  /* TWO WORKING BOTTLES ON ONE PAGE DO NOT SHARE A CLIP.
     BZ asked for a filling bottle on the control, which means one built
     per press rather than the single static one the working overlay owns.
     A constructed SVG needs a unique id every time or url(#id) resolves to
     whichever was painted first and the second bottle is empty (rule 19b)
     — and an empty progress indicator is worse than none, because it reads
     as a thing that has stalled. Two at once, and both measured. */
  step('two working bottles at once both fill');
  {
    const r = await page.evaluate(() => {
      const mk = t => {
        const b = document.createElement('button');
        b.className = 'btn'; b.textContent = t;
        document.body.appendChild(b);
        return b;
      };
      const b1 = mk('Look it up'), b2 = mk('Find');
      const u1 = buttonWorking(b1), u2 = buttonWorking(b2);
      const ids = [...document.querySelectorAll('.btnbottle clipPath')]
        .map(c => c.id);
      /* Only the CLONES. The overlay owns one of these permanently and it
         is hidden, so counting it makes the tally wrong by one and the
         check green for the wrong reason. */
      const painted = [...document.querySelectorAll('.btnbottle .bfliquid')]
        .map(l => Math.round(l.getBoundingClientRect().height));
      const out = { ids: ids, unique: new Set(ids).size === ids.length,
                    painted: painted.filter(x => x > 0).length,
                    bottles: painted.length,
                    label: b1.textContent.trim(), off: b1.disabled };
      u1(); u2();
      out.back = b1.textContent;
      out.enabled = !b1.disabled;
      out.left = document.querySelectorAll('.btnbottle').length;
      b1.remove(); b2.remove();
      return out;
    });
    if (!r.unique) {
      failures.push('working bottle: two share a clip id ('
        + r.ids.join(', ') + ') \u2014 the second draws empty');
    }
    if (r.painted !== r.bottles) {
      failures.push('working bottle: ' + (r.bottles - r.painted)
        + ' of ' + r.bottles + ' painted nothing');
    }
    if (!/Looking it up/.test(r.label) || !r.off) {
      failures.push('working bottle: the button does not say it is working');
    }
    if (r.back !== 'Look it up' || !r.enabled || r.left) {
      failures.push('working bottle: the button was not put back '
        + '(label "' + r.back + '", ' + r.left + ' bottle(s) left behind)');
    }
  }

  /* A SCREEN DRAWN TWICE SHOWS ONE OF EVERYTHING.
     BZ's screenshot of Settings had TWO "Advanced" rows: renderLookupSetup
     built a fresh section and appended it, and a handler called it again to
     update one sentence, so the page grew a second copy of its own last
     section. This is rule 30e in miniature - the walk takes ONE path through
     each screen, so a screen that is correct on first paint and wrong on
     second is invisible to it.

     IT DRIVES THE REAL SCREEN SINCE 2026-11-02, every tab of it. The Advanced
     tab went that day and renderLookupSetup with it, so the old subject no
     longer exists; what has not gone is the fault, and the thing that holds
     it off is renderSettings clearing #settingsBody before it draws. Calling
     a panel builder twice into one box WOULD double, correctly - the clearing
     is renderSettings's job, so renderSettings is what must be driven. Two
     children after any number of draws: the tab strip and the panel. */
  step('a settings redraw does not stack a second copy of itself');
  {
    const r = await page.evaluate(() => {
      const was = S.settingsTab;
      const out = { tabs: [], bad: [] };
      L.SETTINGS_TABS.forEach(t => {
        S.settingsTab = t.id;
        renderSettings();
        const once = document.querySelectorAll('#settingsBody > *').length;
        renderSettings();
        renderSettings();
        const thrice = document.querySelectorAll('#settingsBody > *').length;
        const strips = document.querySelectorAll('#settingsBody > .tabrow').length;
        out.tabs.push(t.id);
        if (once !== 2 || thrice !== 2 || strips !== 1) {
          out.bad.push(t.id + ': ' + once + ' then ' + thrice
            + ' children, ' + strips + ' tab strip(s)');
        }
      });
      /* PUT THE SCREEN BACK. The walk carries on through this page. */
      S.settingsTab = was;
      renderSettings();
      return out;
    });
    if (r.tabs.length < 5) {
      failures.push('settings: only ' + r.tabs.length
        + ' tab(s) were drawn, so the redraw was barely tested');
    }
    r.bad.forEach(b => {
      failures.push('settings: ' + b + ' — a redraw stacks instead of '
        + 'replacing, which is the two Advanced rows BZ photographed');
    });
  }

  /* WHOSE SHELF COUNTS IS ONE PICK LIST, THE SAME WIDTH EITHER WAY.
     BZ: this is not going to scale - just make it a pure pick list, with
     just me as the default. It was a chip that opened a row of chips, so
     the open state showed the answer twice and the row grew with the names
     in it. The promise is that the control does not change size with how
     many buddies you have, so that is what is measured — at one buddy and
     at six, including one deliberately long name. */
  step('whose shelf counts is one pick list that does not grow');
  {
    /* ON ITS OWN SCREEN. This measured on whatever tab happened to be
       showing, which was the pour tab by luck of ordering — a later step
       left Shop up and it reported a pick list 0px tall. A check that
       depends on where the previous step finished is not measuring what
       it claims to. */
    await page.locator('nav button[data-scr="pour"]').click();
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const out = {};
      const sets = { one: { u1: 'Bill' },
        six: { u1: 'Not Smoky Bill', u2: 'Tyson', u3: 'Dave', u4: 'Eli',
               u5: 'Bartholomew Fitzwilliam-Smythe', u6: 'Jo' } };
      Object.keys(sets).forEach(k => {
        SHARED.names = sets[k];
        SHARED.shelves = {};
        Object.keys(sets[k]).forEach(u => {
          SHARED.shelves[u] = { name: sets[k][u], catalog: {}, bottles: [] };
        });
        renderMatchRow();
        const row = document.getElementById('matchRow');
        /* A FIXED-WIDTH SUMMARY THAT OPENS THE NAMES, where this was a
           select. The question grew a second half - WHICH buddies, not only
           whether one hit or all of them - and a select cannot hold a
           multiple pick. Every intent below is unchanged: one line, the same
           width with one name or six, Just me by default, tappable, and the
           answer shown once. */
        const sel = row && row.querySelector('.matchsel');
        out[k] = sel
          ? { w: Math.round(sel.getBoundingClientRect().width),
              h: Math.round(sel.getBoundingClientRect().height),
              value: sel.dataset.who || '',
              first: sel.textContent,
              chips: row.querySelectorAll('.chip').length }
          : null;
      });
      SHARED.names = {}; SHARED.shelves = {}; renderMatchRow();
      return out;
    });
    if (!r.one || !r.six) {
      failures.push('matchpick: no pick list drawn');
    } else {
      if (r.one.w !== r.six.w) {
        failures.push('matchpick: ' + r.one.w + 'px with one buddy and '
          + r.six.w + 'px with six \u2014 it grows with the names');
      }
      if (r.six.chips) {
        failures.push('matchpick: ' + r.six.chips + ' chip(s) still drawn '
          + 'beside the pick list \u2014 the answer is shown twice');
      }
      if (r.six.first !== 'Just me' || r.six.value !== '') {
        failures.push('matchpick: the default is "' + r.six.first
          + '" at value "' + r.six.value + '", not Just me');
      }
      /* AND THE NAMES ARE BEHIND IT, not in the row. The whole reason this
         is a summary is that six names wrapped the row and pushed Spin
         down, so a build that puts them back must fail here. */
      if (r.six.w > 280) {
        failures.push('matchpick: the summary is ' + r.six.w
          + 'px wide — it is listing the names, not counting them');
      }
      if (r.six.h < 36) {
        failures.push('tap: the pick list is ' + r.six.h + 'px tall');
      }
    }
  }

  /* THE PAPERS STILL FIT ONE PAGE, AND CARRY THE LINE.
     BZ: can we at least add the Taste Responsibly stuff on the tasting
     sheets and guides. Both sheets are sized to a single page and the host
     card has already spilled once, by about a tenth of a page, which put
     the end of the reasoning on a second sheet — the part read while
     pouring. So the line is measured rather than assumed.

     The participant sheet is the one that matters twice: it is handed out
     at a BLIND tasting, so it must carry the line and the pour size and
     nothing that describes what is in the glasses. A drinks total is
     computed from the proofs in the flight and would be exactly that. */
  step('the tasting papers fit a page and say how to drink it');
  {
    /* THE PAPERS ARE A PDF NOW, so the three claims are asked of the
       document that actually ships. The page FIT is graded across every
       flight in papers.js; what the walk holds is that both papers build at
       all from a real screen, that the drinking line survives, and that the
       participant sheet still names nothing that is in the glasses - it is
       handed out blind. */
    const got = await page.evaluate(async () => {
      const cat = {};
      const core = [];
      for (let i = 0; i < 8; i++) {
        cat['q' + i] = { k: 'q' + i, name: 'Test Whisky ' + i, proof: 100 };
        core.push({ k: 'q' + i });
      }
      Object.assign(S.catalog, cat);
      const f = { title: 'A measured flight', tag: 'test', premise: 'x',
                  core: core, ext: Object.keys(cat), cards: [], why: [] };
      const out = {};
      for (const w of ['host', 'sheet']) {
        const d = await papersDoc(f, w);
        out[w] = d ? d.output('datauristring') : '';
      }
      return out;
    });
    for (const w of ['host', 'sheet']) {
      if (!got[w]) { failures.push('papers: ' + w + ' would not build'); continue; }
      /* THE STREAMS ARE UNCOMPRESSED, so the words are in the bytes - which
         is how papers.js reads them too. */
      const raw = Buffer.from(got[w].replace(/^data:[^,]*,/, ''), 'base64')
        .toString('latin1');
      const text = (raw.match(/\(((?:\\.|[^\\()])*)\)/g) || [])
        .join(' ').replace(/[\\()]/g, '');
      if (!/get home/.test(text)) {
        failures.push('papers: the ' + w + ' sheet lost its drinking line');
      }
      if (w === 'sheet' && /standard drinks|Test Whisky/i.test(text)) {
        failures.push('papers: the participant sheet names what is in the '
          + 'glasses, and it is handed out blind');
      }
      if (w === 'host' && !/Test Whisky/.test(text)) {
        failures.push('papers: the host card names none of the pours');
      }
    }
  }

  /* EVERY CONTENTS LINK LANDS SOMEWHERE, AND NO TWO ENTRIES SHARE AN ID.
     BZ: the app use is so long it is unusable - needs a TOC with
     hyperlinks. 122 entries and 13,700 words, so the links are the only
     way in and a link that goes nowhere is worse than no link. Duplicate
     ids are the specific failure to watch (rule 19b): terms repeat across
     reference groups, and two entries sharing an id makes every link to
     either resolve to whichever came first. */
  step('every contents link in Learn lands on something');
  {
    const r = await page.evaluate(() => {
      const out = {};
      ['features', 'terms'].forEach(g => {
        S.refGroup = g;
        try { renderReference(); } catch (e) { out[g] = 'threw: ' + e.message; return; }
        const scr = document.getElementById('scr-ref');
        const ids = [...scr.querySelectorAll('[id^="ref-"]')].map(e => e.id);
        const dupes = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
        const links = [...scr.querySelectorAll('a.reflink')];
        const broken = links
          .map(a => (a.getAttribute('href') || '').slice(1))
          .filter(id => !document.getElementById(id));
        out[g] = { links: links.length, dupes: dupes.slice(0, 3),
                   broken: broken.slice(0, 3) };
      });
      S.refGroup = 'features';
      renderReference();
      return out;
    });
    Object.keys(r).forEach(g => {
      const x = r[g];
      if (typeof x === 'string') { failures.push('learn ' + g + ': ' + x); return; }
      if (x.dupes.length) {
        failures.push('learn ' + g + ': ids used twice \u2014 '
          + x.dupes.join(', ') + ' \u2014 every link to them lands on the first');
      }
      if (x.broken.length) {
        failures.push('learn ' + g + ': ' + x.broken.length
          + ' contents link(s) point at nothing \u2014 ' + x.broken.join(', '));
      }
    });
    if ((r.features || {}).links < 8) {
      failures.push('learn: App use drew only ' + ((r.features || {}).links || 0)
        + ' contents links for 122 entries');
    }
  }

  /* A PROGRESS TICKER RUNS OUT, IT DOES NOT LOOP.
     BZ, watching a flight being designed: the toasts still rotate and not
     run start to end. `(i + 1) % lines.length` wrapped, so twenty seconds
     in it announced it was reading what is open again — which reads as
     the work having restarted. Driven here with a short interval and
     watched past the end of the list, because the fault only appears
     AFTER the last line, which is exactly where nobody looks. */
  step('the working ticker runs to the end and stops');
  {
    const seen = await page.evaluate(async () => {
      const say = [];
      const el = document.getElementById('workingText');
      if (!el) return 'no workingText element';
      working('start');
      const stop = workingPhrases(['one', 'two', 'three'], 0.05);
      for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 50));
        if (say[say.length - 1] !== el.textContent) say.push(el.textContent);
      }
      stop();
      /* working() WITH NO ARGUMENT is the close — there is no
         workingDone(). Calling a name that does not exist inside a
         try/catch left the depth at 1 and the overlay up, and the walk's
         own "showing when nothing is running" check caught it two steps
         later. Which is the check doing its job on the check. */
      working();
      return say;
    });
    if (typeof seen === 'string') {
      failures.push('ticker: ' + seen);
    } else {
      /* THE LINE, WITHOUT THE CLOCK BESIDE IT. L.waitSay appends the
         elapsed seconds past five - "three 5s", "three 22s, still going" -
         and an exact compare read that as the wrong line, so this went red
         on a slow run and green on a fast one. A check that fails on the
         machine's mood is a standing red, and a standing red teaches you to
         ignore red. The question here is whether the ticker runs to the end
         and stops; the clock is somebody else's. */
      const bare = t => String(t).replace(/ \d+s(,[^,]*)?$/, '');
      const line = seen.map(bare);
      if (line[line.length - 1] !== 'three') {
        failures.push('ticker: ended on "' + seen[seen.length - 1]
          + '" rather than the last line');
      }
      if (line.filter(x => x === 'one').length > 1) {
        failures.push('ticker: went back to the first line — it is looping, '
          + 'not reporting progress (saw ' + line.join(' \u2192 ') + ')');
      }
    }
  }

  /* A REAL NAME IS LONGER THAN A TEST NAME.
     BZ's own screenshot of the Not Smoky Bill panel: the Venn captions
     read "BOTHNOT SMOKY BILL ONLY", because the caption under a circle
     repeated the buddy's name, centred at a fixed x, and a real name is
     wider than the column it sits in. Every buddy in this walk was called
     Tyson, Dave or Eli, so nothing ever overran and the suite was green
     while the screen was wrong.

     So the walk now drives the longest plausible name and MEASURES the
     caption boxes rather than reading their text. Proved by putting the
     name back into the caption and watching this go red. */
  step('a new gift link appears on the screen that made it');
  {
    /* BZ, 2026-10-18: "new links done show up when created." The list is
       drawn in THREE places - the Wanted view, the Shelf card under the
       wish list, and Settings - and the three functions that change it each
       refreshed their own way: giftForget redrew Shelf and Settings, while
       giftMake and giftSetOff redrew only Settings. So a link made from
       Shelf did not appear until you left and came back.

       NO CHECK COULD SEE IT. Every one of them renders a screen ONCE and
       reads what is there; this is about what a screen does AFTER an action,
       which is rule 30e - the gate tests one pass, not sequences. */
    const got = await page.evaluate(() => {
      if (!FB.user) FB.user = { uid: 'giftuid', displayName: 'Giver' };
      if (!window.firebase) {
        const noop = Promise.resolve({ val: () => null, exists: () => false });
        const ref = { child: () => ref, once: () => noop, on: () => {},
                      update: () => noop, remove: () => noop, set: () => noop,
                      orderByChild: () => ref, equalTo: () => ref };
        window.firebase = { database: () => ({ ref: () => ref }) };
      }
      let n = 0;
      const add = lbl => {
        n++;
        S.giftLinks = Object.assign({}, S.giftLinks);
        S.giftLinks['abcdef0123456789abcdef012345678' + n] =
          { at: Date.now() + n, day: '2026-10-18', off: false,
            label: lbl || null };
      };
      const draw = scr => {
        document.querySelectorAll('.screen')
          .forEach(s => s.classList.remove('on'));
        document.getElementById('scr-' + scr).classList.add('on');
        const fn = TAB_RENDER[scr];
        if (fn) fn();
        if (scr === 'settings') renderSettings();
      };
      /* FOUND BY ITS OWN HEADING: the page is full of .nm.oneline rows and
         every bottle has one. */
      const rows = () => {
        const card = Array.from(
          document.querySelector('.screen.on').querySelectorAll('.sheet'))
          .filter(c => {
            const h = c.querySelector('h3');
            return h && h.textContent.trim() === 'Gift links';
          })[0];
        return card
          ? Array.from(card.querySelectorAll('.nm.oneline')).length : -1;
      };
      const out = {};
      ['shelf', 'settings'].forEach(scr => {
        S.giftLinks = {};
        add(null);
        draw(scr);
        const before = rows();
        add('Christmas');
        giftRedraw();
        out[scr] = { before: before, after: rows() };
      });
      /* AND THE NAME IS THE CONTROL THAT EDITS IT (BZ: "You took away the
         ability to name the link"). */
      S.giftLinks = {};
      add(null);
      /* FROM SHELF, which is where he reported it and where the card is
         always drawn. SETTINGS DRAWS ONE PANEL AT A TIME, so whether its
         copy of the card is on screen depends on which panel the walk left
         selected - asserting it unconditionally failed here for that
         reason, which is a wrong assertion and not a fault. */
      draw('shelf');
      const card = Array.from(document.querySelectorAll('.screen.on .sheet'))
        .filter(c => {
          const h = c.querySelector('h3');
          return h && h.textContent.trim() === 'Gift links';
        })[0];
      const nm = card ? card.querySelector('.nm.oneline') : null;
      out.nameable = !!(nm && nm.tagName === 'BUTTON' && nm.onclick);
      out.unnamed = nm ? nm.textContent.trim() : '(none)';
      return out;
    });
    ['shelf', 'settings'].forEach(scr => {
      const r = got[scr];
      /* SHELF MUST HAVE THE CARD; Settings draws one panel at a time, so its
         copy is only checked when it is the panel on screen. */
      if (!r || r.before < 0) {
        if (scr === 'shelf') failures.push('gift list: no card found on shelf');
      } else if (r.after <= r.before) {
        failures.push('gift list: a new link did not appear on ' + scr
          + ' (' + r.before + ' -> ' + r.after + ')');
      }
    });
    if (!got.nameable) {
      failures.push('gift list: the name is not the control that edits it');
    }
    if (got.unnamed.indexOf('Link of') !== 0) {
      failures.push('gift list: an unnamed link reads "' + got.unnamed
        + '" rather than the day it was made');
    }
  }


  step('a long buddy name does not overrun the Venn');
  {
    await page.locator('nav button[data-scr="buddies"]').click();
    await page.waitForTimeout(150);
    const overlap = await page.evaluate(() => {
      /* SIGNED IN, or renderBuddiesTab returns at its first line and
         draws the signed-out card instead — which is exactly what this
         check reported as "no venn drawn" the first time it ran. */
      if (!FB.user) FB.user = { uid: 'walkuid', displayName: 'Walker' };
      if (!window.firebase) {
        const noop = Promise.resolve({ val: () => null, exists: () => false });
        const ref = { child: () => ref, once: () => noop, on: () => {},
                      update: () => noop, remove: () => noop, set: () => noop,
                      orderByChild: () => ref, equalTo: () => ref };
        window.firebase = { database: () => ({ ref: () => ref }) };
      }
      SHARED.shelves = {
        u1: { name: 'Bartholomew Fitzwilliam-Smythe',
              catalog: { a: { k: 'a', name: 'A', proof: 90 },
                         b: { k: 'b', name: 'B', proof: 90 } },
              bottles: [{ id: '1', k: 'a', status: 'open' },
                        { id: '2', k: 'b', status: 'open' }] } };
      SHARED.names = { u1: 'Bartholomew Fitzwilliam-Smythe' };
      SHARED.granted = { u1: true };
      /* A PERSON IS OPENED FROM A TILE NOW, not by a tab: the strip holds
         All and the circles, which are a scope rather than a person. */
      BUD.person = 'u1';
      try { renderBuddiesTab(); } catch (e) { return 'threw: ' + e.message; }
      const svg = document.querySelector('#scr-buddies svg.venn');
      if (!svg) return 'no venn drawn';
      /* The captions are the small words under each count. Compare their
         painted boxes: two that touch are two that a reader sees as one
         run of letters. */
      const caps = [...svg.querySelectorAll('text')]
        .filter(t => /only|both/i.test(t.textContent || ''));
      if (caps.length < 2) return 'only ' + caps.length + ' captions';
      const boxes = caps.map(t => {
        const b = t.getBBox();
        return { x1: b.x, x2: b.x + b.width, s: t.textContent };
      }).sort((a, b) => a.x1 - b.x1);
      for (let i = 1; i < boxes.length; i++) {
        if (boxes[i].x1 < boxes[i - 1].x2) {
          return 'captions overlap: "' + boxes[i - 1].s + '" ends at '
            + boxes[i - 1].x2.toFixed(1) + ' and "' + boxes[i].s
            + '" starts at ' + boxes[i].x1.toFixed(1);
        }
      }
      return null;
    });
    if (overlap) failures.push('layout: ' + overlap);
    await page.evaluate(() => {
      SHARED.shelves = {}; SHARED.names = {}; SHARED.granted = {};
      BUD.panel = 'all';
      try { renderBuddiesTab(); } catch (e) { /* torn down either way */ }
    });
  }

  /* EVERY TAB'S MASTHEAD STARTS AT THE SAME Y.
     BZ: "some pages have a nice bar at the top, others don't. I also
     noticed that those top bars are not in that exact same place as you
     move from page to page. This is measurable by you."

     It was: home 20, pour 76, buddies 76, shop 86, shelf 149.8, flights
     149.8, and Reference had none at all. Three causes — a scroller's own
     margin, the filter bar rendered above the masthead, and a missing
     block — so three separate margin fixes would have drifted apart
     again. This measures the thing he actually sees: the top edge of the
     block, on the real screen, after clicking the real tab.

     Home is exempt BY NAME rather than by a range: it has no back header
     above it and its block is the app's identity, so it legitimately sits
     at 20. Naming it means adding a seventh tab that misses the slot
     fails, instead of quietly widening a tolerance. */
  step('every tab opens with its bar in the same place');
  {
    const EXEMPT = { home: 1 };
    const tops = {};
    for (const scr of ['home', 'shelf', 'shop', 'pour', 'flights',
                       'buddies', 'ref']) {
      await page.locator('nav button[data-scr="' + scr + '"]').click();
      await page.waitForTimeout(220);
      tops[scr] = await page.evaluate(tab => {
        const s = document.getElementById('scr-' + tab);
        if (!s) return null;
        /* AS OPENED, not as left. This check runs late in the walk and
           earlier steps have scrolled these screens; a screen sitting at
           scrollTop 0.3 reports a bar 0.3 higher, which is a leftover
           from another test rather than the thing BZ is looking at. */
        s.scrollTop = 0;
        const m = [...s.querySelectorAll('.brand')]
          .filter(e => e.getBoundingClientRect().height > 0)[0];
        if (!m) return null;
        const hd = s.querySelector('.hdr');
        return { top: +m.getBoundingClientRect().top.toFixed(2),
                 hdrBottom: hd ? +hd.getBoundingClientRect().bottom.toFixed(2) : null,
                 hdrH: hd ? +hd.getBoundingClientRect().height.toFixed(2) : null };
      }, scr);
    }
    Object.keys(tops).forEach(scr => {
      if (tops[scr] === null) {
        failures.push('layout: ' + scr + ' has no masthead at all');
      }
    });
    console.log('      ' + Object.keys(tops).map(s => s + ' '
      + (tops[s] ? tops[s].top + '/h' + tops[s].hdrH : 'none')).join('  '));
    const measured = Object.keys(tops).filter(s => !EXEMPT[s] && tops[s]);
    const first = measured.length ? tops[measured[0]].top : null;
    measured.forEach(scr => {
      if (tops[scr].top !== first) {
        failures.push('layout: ' + scr + ' opens its bar at '
          + tops[scr].top + ' (header ends ' + tops[scr].hdrBottom + ') but '
          + measured[0] + ' opens at ' + first + ' (header ends '
          + tops[measured[0]].hdrBottom + ') — the bar moves as you change tabs');
      }
    });
  }

  /* THE BAR DOES NOT SIT OVER THE END OF A SCREEN. BZ: multiple reports of
     the bottom tab bar blocking content on iPhone. The audit had a check
     CALLED "nav cannot overlay content" that matched CSS text - a claim
     about a result it could not see - so it passed throughout. This
     measures: scroll each screen to its end on a phone viewport and
     require the last thing on it to clear the top of the bar. */
  step('the tab bar never covers the end of a screen');
  for (const scr of ['home', 'shelf', 'pour', 'flights']) {
    await page.locator('nav button[data-scr="' + scr + '"]').click();
    await page.waitForTimeout(120);
    const gap = await page.evaluate(() => {
      const s = document.querySelector('.screen.on');
      const n = document.querySelector('nav');
      if (!s || !n) return null;
      s.scrollTop = s.scrollHeight;
      const kids = [...s.children].filter(k => k.getBoundingClientRect().height);
      if (!kids.length) return null;
      const last = kids[kids.length - 1].getBoundingClientRect();
      return Math.round(n.getBoundingClientRect().top - last.bottom);
    });
    if (gap !== null && gap < 0) {
      failures.push('layout: on ' + scr + ' the tab bar covers the last '
        + Math.abs(gap) + 'px of the screen');
    }
  }

  step('shop asks its question');
  // 4. Shopping asks its question, and answering it draws something.
  await page.locator('nav button[data-scr="shop"]').click();
  await page.waitForTimeout(100);
  // Back to the question first: an earlier pass through the tabs may have
  // answered it, and the answer is remembered on purpose.
  //
  // Guarded on VISIBILITY, not count. #shopBack is built once and then
  // hidden until a situation is answered, so it is in the DOM on a screen
  // where it cannot be clicked; a count guard sent Playwright to wait
  // thirty seconds for an element the app was deliberately hiding.
  const chg = page.locator('#shopBack').first();
  if (await chg.isVisible()) { await chg.click(); await page.waitForTimeout(120); }

  /* However many situations there are, every one of them has to draw.
     This asserted exactly three and broke when a fourth was added, which
     is a walk testing its own memory rather than the app: the thing worth
     checking is that each tile leads somewhere, not that there are three
     of them. */
  const choices = await page.locator('#scr-shop .modetile').count();
  if (choices < 3) {
    failures.push('shop: only ' + choices + ' situations offered');
  } else {
    // Each situation in turn. Reaching the question again means pressing
    // Back, because the answer is remembered — which is the point of it.
    for (let i = 0; i < choices; i++) {
      if (!(await page.locator('#scr-shop .modetile').count())) {
        const back = page.locator('#shopBack');
        if (await back.count()) {
          await back.first().click();
          await page.waitForTimeout(100);
        }
      }
      if (!(await page.locator('#scr-shop .modetile').count())) {
        failures.push('shop: cannot get back to the question');
        break;
      }
      await page.locator('#scr-shop .modetile').nth(i).click();
      await page.waitForTimeout(160);
      const body = (await page.locator('#scr-shop').innerText()).trim();
      if (body.length < 40) {
        failures.push('shop: situation ' + (i + 1) + ' draws nothing');
      }
    }
  }

  // 4b. Pasting a page and getting a bottle out of it.
  //
  //     What BZ saw: a bottle named "Old Fitzgerald100 Proof Bottled in
  //     Bond 7 Year Old Bourbon starstarstarstarstar16 reviews...", a
  //     header claiming he was standing in a shop, and a verdict built on
  //     none of it. The name parser was being fed 160 characters of page
  //     BODY by a function written for a <title>. Nothing above could
  //     reach it, because it only happens after a real paste into a real
  //     textarea.
  {
    const chg2 = page.locator('#shopBack').first();
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(100);
    if (await chg2.isVisible()) { await chg2.click(); await page.waitForTimeout(120); }
    /* By LABEL, not by position. Both of these picked a tile by index and
       broke the moment a fourth mode was added between them — the walk
       reported "no pills on the planning screen" when the screen was fine
       and the click had gone somewhere else. */
    const modes = page.locator('#scr-shop .modetile');
    if (await modes.count() >= 3) {
      /* BY WHAT IT DOES, NOT WHAT IT SAYS. This matched on the word
         "website" and broke the moment the tile was reworded to "Looking at
         a bottle online" — a walk step failing on a rewording is testing
         the copy, which is exactly what rule 30c says not to do. The mode
         id is the durable thing: it is what the code branches on. */
      await page.locator('.modetile[data-mode="online"]').first().click();
      await page.waitForTimeout(120);
      const ta = page.locator('#scr-shop textarea').first();
      if (!(await ta.count())) {
        failures.push('paste: no textarea on the website situation');
      } else {
        await ta.fill(['Old Fitzgerald',
          '100 Proof Bottled in Bond 7 Year Old Bourbon',
          'starstarstarstarstar', '16 reviews', 'Choose a bottle size',
          '750ml bottle', '$79.99', 'Add to cart'].join('\n'));
        await page.locator('#scr-shop button', { hasText: 'Read it' })
          .first().click();
        await page.waitForTimeout(240);

        const q = await page.locator('#shopQ').inputValue();
        if (/star|reviews|Choose a bottle/i.test(q)) {
          failures.push('paste: page furniture ended up in the name: '
            + q.slice(0, 60));
        }
        if (!/^Old Fitzgerald 100 Proof/.test(q)) {
          failures.push('paste: name came out as ' + JSON.stringify(q.slice(0, 60)));
        }
        const modeLine = (await page.locator('#scr-shop .hdr .sub').first()
          .textContent()) || '';
        if (/in a store/i.test(modeLine)) {
          failures.push('paste: header still claims you are in a store');
        }
        const shopText = await page.locator('#scr-shop').innerText();
        if (!/100 proof/i.test(shopText)) {
          failures.push('paste: the proof the page printed never reached '
            + 'the bottle view');
        }
      }
    }
  }

  step('a bottle opens from the shelf');
  // 5. A bottle opens from the shelf, which is the commonest thing anybody
  //    does and the one that leaves the tab bar behind.
  await page.locator('nav button[data-scr="shelf"]').click();
  await page.waitForTimeout(100);
  if (await page.locator('#shelfList .tile').count()) {
    await page.locator('#shelfList .tile').first().click();
    await page.waitForTimeout(80);
  }
  if (await page.locator('#shelfList .item').count()) {
    await page.locator('#shelfList .item').first().click();
    await page.waitForTimeout(120);
    if (!(await page.locator('#scr-detail').isVisible())) {
      failures.push('a bottle does not open from the shelf');
    }
    const backs = await page.locator('#scr-detail .backbtn:visible').count();
    if (!backs) failures.push('the bottle screen has no way back');

    /* A CONTROL THAT CANNOT ACT SAYS SO BEFORE IT IS PRESSED. Delete was
       drawn live on every one of 359 bottlings the shelf held and answered
       a press with a toast telling you to do something else - a dead end
       that named the next step and declined to take it, which is what made
       deleting a bottle hard enough to be reported. The whole of it is
       screen code (rule 30), so the press is the assertion.

       THE SHELF ROW IS THE FIXTURE: this step opened a row of the shelf
       LIST, so the bottling is one the shelf holds by construction - and
       the instance rows are read rather than assumed, because a step that
       assumes its own fixture is the vacuous pass this file keeps
       finding. */
    const del = await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#scr-detail button'))
        .filter(x => x.textContent.trim() === 'Delete')[0];
      if (!b) return null;
      return {
        held: document.querySelectorAll('#scr-detail .instrow').length,
        disabled: !!b.disabled, say: b.title || '',
        label: b.getAttribute('aria-label') || ''
      };
    });
    if (!del) {
      failures.push('the bottle screen draws no Delete control');
    } else if (!del.held) {
      failures.push('delete: the opened bottle shows no instance rows, so '
        + 'the refusal proved nothing');
    } else {
      if (!del.disabled) {
        failures.push('Delete is live on a bottling the shelf still holds '
          + '\u2014 pressing it can only refuse, which is the dead end');
      }
      if (!/still holds/.test(del.say) || !/Finished/.test(del.say)) {
        failures.push('the greyed Delete does not say why, or does not '
          + 'name the step that does ask: ' + JSON.stringify(del.say));
      }
      if (del.label !== del.say) {
        failures.push('the greyed Delete says one thing on screen and '
          + 'another to a reader');
      }
    }
  }

  /* THE HOME TILES ARE GONE, so this measures that rather than their
     layout. BZ: looking at these numbers, these are vanity stats really -
     open and pourable are the same and ready to pour should equal open.
     He was right and it was worse than duplication: on his shelf he keeps
     one bottle open per whisky, so two tiles printed the SAME NUMBER for
     two different questions, and "ready to pour tonight" counted flights
     rather than bottles, so it could never equal open.

     Four of the five already live on the shelf header. The fifth he
     declined to move: it is a number for a number's sake. */
  step('home does not carry the tile row any more');
  {
    const left = await page.evaluate(() => {
      goTo('home');
      renderHome();
      const t = document.querySelector('#scr-home .tiles');
      return t ? [...t.querySelectorAll('.tile')]
        .map(e => e.textContent.trim().slice(0, 30)) : null;
    });
    if (left && left.length) {
      failures.push('home still draws ' + left.length + ' tiles: '
        + left.join(' | '));
    }
  }


  step('the log splits, every row has an X');
  // 7. The log: pours on Taste, flights on Flights, and an X on every row.
  //
  //    Three things that can only be checked with a real click. The X calls
  //    stopPropagation — without it every removal also opened the bottle —
  //    and Undo lives in a toast that has to still be on the glass when it
  //    is pressed. The split matters because one array feeds both screens:
  //    a removal on one used to leave the other showing the entry still
  //    there.
  {
    const seeded = await page.evaluate(() => {
      /* global S, save_, allFlights, renderHome, renderFlights,
                renderHistory, renderPayline */
      const k = Object.keys(S.catalog).slice(0, 2);
      const f = allFlights()[0];
      if (k.length < 2 || !f) return null;
      S.history = [
        { kind: 'pour', k: k[0], at: '2026-09-01' },
        { kind: 'pour', k: k[1], at: '2026-09-02' },
        { kind: 'flight', flight: f.title, at: '2026-09-02',
          pours: [{ k: k[0] }, { k: k[1] }] }
      ];
      save_(); renderHome(); renderFlights(); renderHistory(); renderPayline();
      return { title: f.title };
    });

    if (!seeded) {
      failures.push('log: could not seed a pour and a run');
    } else {
      await page.locator('nav button[data-scr="pour"]').click();
      await page.waitForTimeout(140);

      if (await page.locator('#histBody .bars').count()) {
        failures.push('log: the month bars are still on the pour log');
      }
      const pourRows = await page.locator('#histBody .recent .item').count();
      if (pourRows !== 2) {
        failures.push('log: ' + pourRows + ' rows on the pour log, want 2 '
          + '(the run belongs on Flights)');
      }
      if (await page.locator('#histBody .dismiss').count() !== pourRows) {
        failures.push('log: not every pour row has an X');
      }

      await page.locator('nav button[data-scr="flights"]').click();
      await page.waitForTimeout(180);
      /* The flights screen now leads with three things to do — run one you
         designed, build one from scratch, see what you have poured — and
         the list of flights is behind the first of them. BZ asked for that
         shape; the walk follows it rather than the old one, and still
         proves the list, the run log and the flight cards are all reachable
         and correct one tap in. */
      /* Four TILES now, in the same shape the shop uses — BZ asked for
         that, plus Suggestions as a fourth. They were rows for one build
         and this walk was written against those. */
      const doors = await page.locator('#scr-flights .modetile').count();
      if (doors !== 4) {
        failures.push('flights: ' + doors + ' actions offered, want 4');
      }
      await page.locator('#scr-flights .modetile',
        { hasText: 'Run one' }).click().catch(() => {});
      await page.waitForTimeout(180);
      // And a way back to them, which every screen you go into needs.
      /* By what it SAYS, not what class it wears. This asserted .chip and
         the back was rebuilt as btn btn-sm ghost — the shape every other
         back in the app uses — so a correct change failed a check that was
         testing the styling rather than the behavior. Rule 30c. */
      /* In the HEADER now, not the body — BZ: put it where the other pages
         put theirs. Looked up by what it says, across the whole screen, so
         moving it again does not fail a check that is meant to be about
         whether it exists. */
      if (!(await page.locator('#scr-flights button',
            { hasText: '\u2039 Flights' }).count())) {
        failures.push('flights: the list has no way back to the tiles');
      }
      /* THE RUN LOG WENT in v1.9.4. BZ reported the duplication twice —
         why show the same list 2x, and then: don't need both — and every
         card already carries the date it was run. What this step was
         guarding is that a run is VISIBLE somewhere on the page, so it
         looks where it now shows. */
      const ranShown = await page.locator('#flightList .fcard.done').count();
      if (!ranShown) {
        failures.push('flights: nothing shows that a flight has been run');
      }

      // The X, and the navigation it must NOT do.
      if (await page.locator('#flightList .dismiss').count()) {
        await page.locator('#flightList .dismiss').first().click();
        await page.waitForTimeout(160);
        if (await page.locator('#scr-detail').isVisible()) {
          failures.push('flights: the X opened the flight as well as '
            + 'removing it');
        }
        if (await page.locator('#flightList .recent .item').count()) {
          failures.push('flights: the X did not remove the run');
        }

        // Undo, from the toast, and back to where it came from.
        const undo = page.locator('#toast .toastact');
        if (!(await undo.count())) {
          failures.push('flights: removing a run offers no Undo');
        } else {
          await undo.first().click();
          await page.waitForTimeout(160);
          if (await page.locator('#flightList .recent .item').count() !== 1) {
            failures.push('flights: Undo did not put the run back');
          }
        }
      }

      // The pours are untouched by any of that.
      await page.locator('nav button[data-scr="pour"]').click();
      await page.waitForTimeout(140);
      if (await page.locator('#histBody .recent .item').count() !== 2) {
        failures.push('log: removing a run changed the pour log');
      }
    }
  }

  step('flight editor host line survives a save');
  // 7. A host line typed into the flight editor is still there after a save.
  //
  //    The line per pour is the only place a flight says anything about a
  //    particular bottle, and nothing could write one: Save flight rebuilt
  //    the cards from the catalog every time. The logic is tested in
  //    §198; this is the wiring — that the field exists, that what is typed
  //    reaches the pour, and that pressing Save does not throw it away.
  {
    await page.locator('nav button[data-scr="flights"]').click();
    await page.waitForTimeout(160);
    const card = page.locator('#scr-flights .fcard').first();
    if (!(await card.count())) {
      failures.push('flights: no flight cards to open');
    } else {
      await card.click();
      await page.waitForTimeout(140);
      /* THE FLIGHT'S HEADER FITS A PHONE AND NAMES A FLIGHT. The review of
         2026-09-15 measured it 576px wide at 390, Back past the edge, the
         title reading "The bottle" squeezed to nothing. Measured at phone
         width, then the viewport goes back to what the walk had. */
      {
        const vp = page.viewportSize();
        await page.setViewportSize({ width: 390, height: 780 });
        await page.waitForTimeout(120);
        const hd = await page.evaluate(() => {
          const h = document.querySelector('#scr-detail .hdr');
          const t = document.getElementById('detailTitle');
          return h ? { need: h.scrollWidth, room: h.clientWidth,
                       title: t ? t.textContent.trim() : '',
                       tw: t ? Math.round(t.getBoundingClientRect().width) : 0 }
            : null;
        });
        if (!hd) {
          failures.push('flight: no header on the flight screen');
        } else {
          if (hd.need > hd.room + 1) {
            failures.push('flight: the header needs ' + hd.need + 'px of a '
              + hd.room + 'px phone — something is past the edge');
          }
          if (hd.title !== 'The flight') {
            failures.push('flight: the header says ' + JSON.stringify(hd.title));
          }
          /* NOTHING PAST THE EDGE IS NOT ENOUGH. With three buttons in the
             header nothing overflowed and the title was squeezed until its
             letters stacked down the side - the release-2 pictures showed
             it, and this check did not (2026-09-15). */
          if (hd.tw < 60) {
            failures.push('flight: the title is ' + hd.tw + 'px wide, too '
              + 'narrow to read');
          }
        }
        if (vp) await page.setViewportSize(vp);
        await page.waitForTimeout(80);
      }
      /* EDIT IS ON THE FLIGHT since 2026-10-26 (BZ: "all with a confirm on
         remix and delete"). It lived under More from the review of
         2026-09-15, because six buttons in the HEADER ran it 576px wide on
         a 390px phone with Back past the edge - and the row is on the page
         now, which wraps, so the header keeps only Back.

         THE WHOLE ROW IS CHECKED, not just Edit: a control that moved out
         of a menu and never arrived is the same fault as one that is
         missing, and this walk is what would have caught it. */
      for (const want of ['Log the flight', 'Print papers', 'Edit',
                          'Text it', 'Remix']) {
        const b = page.locator('#scr-detail button',
          { hasText: new RegExp('^' + want + '$') }).first();
        if (!(await b.count())) {
          failures.push('flight: no ' + want + ' button on the page');
        }
      }
      if (await page.locator('#scr-detail button',
          { hasText: /^More$/ }).count()) {
        failures.push('flight: More is back, with the row already on the page');
      }
      const edit = page.locator('#scr-detail button',
        { hasText: /^Edit$/ }).first();
      if (!(await edit.count())) {
        failures.push('flight editor: no Edit button on the flight');
      } else {
        await edit.click();
        await page.waitForTimeout(140);
        const notes = page.locator('.pourrow .pnote');
        const n = await notes.count();
        if (!n) {
          failures.push('flight editor: no host line field on any pour');
        } else {
          const typed = 'HOST LINE UNDER TEST';
          await notes.first().fill(typed);
          await page.locator('.modal button', { hasText: 'Save flight' })
            .first().click();
          await page.waitForTimeout(200);

          /* Reopened the same way a person would: Edit, on the flight.
             Saving a flight he already had ends on that flight (an edit
             finishes where it started), so Edit is one press away. */
          await page.locator('#scr-detail button', { hasText: /^Edit$/ })
            .first().click();
          await page.waitForTimeout(160);
          const back = await page.locator('.pourrow .pnote').first().inputValue();
          if (back !== typed) {
            failures.push('flight editor: the host line did not survive a save, '
              + 'came back as ' + JSON.stringify(back.slice(0, 40)));
          }
          const cancel = page.locator('.modal button', { hasText: 'Cancel' }).first();
          if (await cancel.count()) { await cancel.click(); await page.waitForTimeout(80); }
        }
      }
    }
  }

  step('shop: typing survives, buy buys');
  // 8. Shopping: typing survives, the actions are on the glass, buy buys.
  //
  //    Three faults in one screen. renderShop lifted the search row out of
  //    a container it then emptied and appended it back — moving a focused
  //    input blurs it, so every keystroke ended the typing and a name came
  //    out as one letter. It also ran a full render per character, and the
  //    render walks the shelf. And Want / I bought it lived inside a
  //    collapsed fold labeled "Correct these details", which is not where
  //    anybody looks for the buy button.
  {
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(120);
    const chg3 = page.locator('#shopBack').first();
    if (await chg3.isVisible()) { await chg3.click(); await page.waitForTimeout(120); }
    const modes3 = page.locator('#scr-shop .modetile');
    if ((await modes3.count()) < 3) {
      failures.push('shop: cannot reach the situation question');
    } else {
      // By label, so adding a situation cannot silently retarget this.
      await page.locator('.modetile[data-mode="store"]').first()
        .click();
      await page.waitForTimeout(140);

      // Typed one key at a time, the way a phone types. Anything that
      // blurs the box loses the rest of the word.
      const typed = 'Glenfarclas 105';
      await page.locator('#shopQ').fill('');
      await page.locator('#shopQ').click();
      await page.type('#shopQ', typed, { delay: 40 });
      // Long enough for the debounced redraw AND the auto-lookup that fires
      // 900ms after the last keystroke — otherwise the lookup's own message
      // lands on top of whatever is being asserted below.
      await page.waitForTimeout(1500);

      const held = await page.locator('#shopQ').inputValue();
      if (held !== typed) {
        failures.push('shop: typing ' + JSON.stringify(typed)
          + ' left ' + JSON.stringify(held));
      }
      const stillFocused = await page.evaluate(() =>
        document.activeElement && document.activeElement.id === 'shopQ');
      if (!stillFocused) failures.push('shop: the box lost focus while typing');

      /* THE PILLS SAY WHAT THEY ARE FOR — on the screen that still has
         them. They were on the store search too, where an axis is the
         shape of a SUGGESTION and the person is holding a name; they now
         live only on the planning screen, so that is where the caption is
         checked. The store search asserts the opposite, that no pills are
         there at all. */
      /* AND IT PUTS THE SCREEN BACK. The first version rendered the
         planning screen to look at it and left the walk sitting there, so
         every assertion after it in this same step — Want, I bought
         it, the details block — failed on a screen that no longer had
         them. Third time one of my checks has broken what came after it
         by not restoring what it found. */
      const capOnPlanner = await page.evaluate(() => {
        const q = document.getElementById('shopQ');
        const wasVal = q ? q.value : '';
        const wasMode = S.shopMode;
        if (q) q.value = '';
        /* 'plan' is the planning screen. Measured rather than assumed:
           the null mode draws no pills at all. */
        S.shopMode = 'plan';
        renderShop();
        const n = document.querySelectorAll('#scr-shop .dimcap').length;
        if (q) q.value = wasVal;
        S.shopMode = wasMode;
        renderShop();
        return n;
      });
      if (!capOnPlanner) {
        failures.push('shop: the axis pills have no caption on the '
          + 'planning screen, where they live');
      }

      // Both actions on the glass, no fold to open first.
      // "Add to wishlist" is the one name for wanting it (BZ, 2026-09-15).
      for (const label of ['Add to wishlist', 'I bought it']) {
        const b = page.locator('#scr-shop button', { hasText: label }).first();
        if (!(await b.count()) || !(await b.isVisible())) {
          failures.push('shop: "' + label + '" is not visible');
        }
      }
      if (await page.locator('#shopFixed details').count()) {
        failures.push('shop: the details are still behind a fold');
      }

      // And the details sit above the verdict, under the name.
      const order = await page.evaluate(() => {
        const fixed = document.getElementById('shopFixed');
        const form = fixed.querySelector('.shopform');
        const verdict = fixed.querySelector('.verdict');
        if (!form || !verdict) return null;
        return form.compareDocumentPosition(verdict)
          & Node.DOCUMENT_POSITION_FOLLOWING ? 'form first' : 'verdict first';
      });
      if (order !== 'form first') {
        failures.push('shop: the details are not under the name block ('
          + order + ')');
      }

      /* A BUY WITH NO PROOF GOES THROUGH. BZ, 2026-09-15: if a lookup
         returns no proof, prompt for it but let it in, because we can
         enrich it later. This asserted a refusal; the bottle is added
         now, proof blank, for the library fill to find. */
      const before = await page.evaluate(() => S.bottles.length);
      await page.locator('#scr-shop button', { hasText: 'I bought it' })
        .first().click();
      await page.waitForTimeout(700);
      const after = await page.evaluate(() => S.bottles.length);
      // And it goes on the shelf cased the way the shelf is cased, not the
      // way it happened to be typed.
      const stored = await page.evaluate(() => {
        const b = S.bottles[S.bottles.length - 1];
        const p = b && S.catalog[b.k];
        return p ? p.name : '';
      });
      if (after === before + 1 && stored !== 'Glenfarclas 105') {
        failures.push('shop: bought bottle stored as ' + JSON.stringify(stored));
      }
      if (after !== before + 1) {
        const why = await page.evaluate(() => {
          const n = document.querySelector('#shopFixed .looknote');
          const t = document.querySelector('.toast');
          return (n && n.textContent.trim()) || (t ? t.textContent.trim() : 'no message');
        });
        failures.push('shop: I bought it with no proof did not add a bottle ('
          + before + ' -> ' + after + ', ' + why.slice(0, 60) + ')');
      }
    }
  }

  step('card rows hold one line');
  // 9. A row placed straight into a card lays its controls out on ONE line.
  //
  //    .item is the shelf's seven-column grid, and six screens reuse the
  //    class for its background and its colored edge with only two
  //    children — so the buttons landed in the 96px "type" column and
  //    wrapped inside it. Checked by geometry rather than by CSS: build the
  //    same shape the library offers build, and compare the tops of the two
  //    buttons.
  {
    // On a VISIBLE screen. A hidden container has no layout, so every rect
    // is zero and getComputedStyle hands back the specified value instead
    // of the used one — the check passes without measuring anything.
    await page.locator('nav button[data-scr="home"]').click();
    await page.waitForTimeout(100);
    for (const w of [360, 390, 820]) {
    await page.setViewportSize({ width: w, height: 780 });
    await page.waitForTimeout(60);
    const wrapped = await page.evaluate(() => {
      const card = document.createElement('div');
      card.className = 'sheet';
      const item = document.createElement('div');
      item.className = 'item';
      const left = document.createElement('div');
      // The worst case: a name with no break in it, which is what took the
      // page width with it last time.
      const nm = document.createElement('div');
      nm.className = 'nm';
      nm.textContent = 'Heaven Hill Bottled In Bond Bourbon 7 Year Kentucky '
        + 'Straight Bourbon Whiskey';
      left.appendChild(nm);
      const acts = document.createElement('div');
      acts.style.cssText = 'display:flex;gap:6px;align-items:center';
      ['\u00d7 Drop', '+ Add'].forEach(t => {
        const b = document.createElement('button');
        b.className = 'chip';
        b.textContent = t;
        acts.appendChild(b);
      });
      item.appendChild(left); item.appendChild(acts);
      card.appendChild(item);
      document.getElementById('scr-home').appendChild(card);
      const [a, b] = [...acts.children].map(x => x.getBoundingClientRect());
      const nameBox = left.getBoundingClientRect();
      const itemBox = item.getBoundingClientRect();
      card.remove();
      return {
        sameLine: Math.abs(a.top - b.top) < 2,
        // Beside the name, not under it. Under it is what the old code did
        // on purpose to escape the 48px track.
        besideName: a.top < nameBox.bottom,
        /* The BUTTONS, not their wrapper. A flex container inside a 48px
           track measures 48px wide while its children spill straight out
           of it, so the wrapper's own box shows nothing wrong — which is
           how the first version of this check passed against a build with
           the fix removed. */
        spill: Math.round(Math.max(a.right, b.right) - itemBox.right),
        pageOver: document.documentElement.scrollWidth - window.innerWidth,
        navBottom: Math.round(document.querySelector('nav')
          .getBoundingClientRect().bottom),
        vh: window.innerHeight
      };
    });
    if (!wrapped.sameLine) {
      failures.push('card row at ' + w + 'px: the two pills wrapped');
    }
    if (!wrapped.besideName) {
      failures.push('card row at ' + w + 'px: the pills fell under the name');
    }
    // The reason they were banished in the first place: two chips in a
    // fixed 48px track pushed the page wider than the phone and clipped
    // the nav. A long unbreakable name is the worst case, so that is what
    // the row is built with.
    if (wrapped.spill > 1) {
      failures.push('card row at ' + w + 'px: the pills spill ' + wrapped.spill
        + 'px past the row');
    }
    if (wrapped.pageOver > 0) {
      failures.push('card row at ' + w + 'px: page is ' + wrapped.pageOver
        + 'px wider than the window');
    }
    if (wrapped.navBottom > wrapped.vh + 2) {
      failures.push('card row at ' + w + 'px: nav pushed off the bottom');
    }
    }
    await page.setViewportSize({ width: 390, height: 780 });
  }

  step('shelf sort control and column labels');
  // 10. The shelf: sort control and column labels only once there is a list,
  //     and the headers actually sort it.
  {
    await page.setViewportSize({ width: 900, height: 800 });
    await page.locator('nav button[data-scr="shelf"]').click();
    await page.waitForTimeout(160);

    // The way in is the type tiles. Nothing to sort yet.
    if (await page.locator('#shelfList .tile').count()) {
      if (await page.locator('#scr-shelf .sortpick').isVisible()) {
        failures.push('shelf: the sort control shows over the type tiles');
      }
      if (await page.locator('#scr-shelf .listhead').isVisible()) {
        failures.push('shelf: the column labels show over the type tiles');
      }
      await page.locator('#shelfList .tile').first().click();
      await page.waitForTimeout(120);
    }

    if (!(await page.locator('#scr-shelf .sortpick').isVisible())) {
      failures.push('shelf: no sort control once the list is shown');
    }
    if (!(await page.locator('#scr-shelf .listhead').isVisible())) {
      failures.push('shelf: no column labels once the list is shown');
    }

    // Proof, twice: ascending, then descending, read off the rows.
    // The FIRST .pf on each row. A row has three of them — proof, price and
    // have — so selecting them all compares proofs against dollars and
    // fails whatever the sort did.
    const proofs = async () => page.evaluate(() =>
      [...document.querySelectorAll('#shelfList .item')]
        .map(r => parseFloat((r.querySelector('.pf') || {}).textContent))
        .filter(n => !isNaN(n)));
    const head = page.locator('#scr-shelf .sorthead[data-col="proof"]');
    await head.click();
    await page.waitForTimeout(120);
    const up = await proofs();
    if (up.length > 2 && !up.every((v, i) => i === 0 || up[i - 1] <= v)) {
      failures.push('shelf: Proof did not sort ascending');
    }
    await head.click();
    await page.waitForTimeout(120);
    const down = await proofs();
    if (down.length > 2 && !down.every((v, i) => i === 0 || down[i - 1] >= v)) {
      failures.push('shelf: a second click did not reverse Proof');
    }
    // And the menu agrees with the header, because they are one value.
    const sel = await page.locator('#sortSel').inputValue();
    if (sel !== 'proofd') {
      failures.push('shelf: the Sort menu says ' + sel + ' after two clicks '
        + 'on Proof, want proofd');
    }
    await page.setViewportSize({ width: 390, height: 780 });
  }

  step('find it searches');
  // 11. The Find button, and the tag that is also one.
  {
    await page.locator('nav button[data-scr="shelf"]').click();
    await page.waitForTimeout(140);
    if (await page.locator('#shelfList .tile').count()) {
      await page.locator('#shelfList .tile').first().click();
      await page.waitForTimeout(100);
    }
    if (await page.locator('#shelfList .item').count()) {
      await page.locator('#shelfList .item').first().click();
      await page.waitForTimeout(120);
      const find = page.locator('#scr-detail button', { hasText: 'Find' });
      if (!(await find.count())) {
        failures.push('bottle: no Find button');
      } else {
        // It must be a real search for THIS bottle, not a bare google.com.
        const name = (await page.locator('#scr-detail h2').first()
          .textContent()).trim();
        const url = await find.first().evaluate(b => {
          let got = null;
          const real = window.open;
          window.open = u => { got = u; return null; };
          b.click();
          window.open = real;
          return got;
        });
        if (!url || url.indexOf('google.com/search') < 0) {
          failures.push('bottle: Find opened ' + JSON.stringify(url));
        } else if (url.indexOf(encodeURIComponent(name.split(' ')[0])) < 0) {
          failures.push('bottle: Find does not carry the bottle name: '
            + url.slice(0, 80));
        }
      }
    }
  }

  step('backup round-trips');
  // 12. The backup round-trips through the real buttons.
  //
  //     A backup that does not restore is not a backup, and the logic in
  //     §214 only proves the pair in isolation. This drives Settings: back
  //     up, wreck the shelf, restore, and check the bottles came back.
  {
    await page.evaluate(() => { show('settings'); });
    await page.waitForTimeout(120);
    const made = await page.evaluate(() => {
      /* global S, KEYS, L */
      const b = L.makeBackup(S, KEYS, Date.now());
      window.__backup = JSON.stringify(b);
      return { bottles: (S.bottles || []).length, keys: Object.keys(b.keys).length };
    });
    if (made.keys < 15) {
      failures.push('backup carries only ' + made.keys + ' keys');
    }
    const restored = await page.evaluate(() => {
      const before = (S.bottles || []).length;
      S.bottles = [];                       // as if the key had been lost
      const read = L.readBackup(window.__backup, KEYS);
      if (!read.ok) return 'refused its own backup: ' + read.why;
      Object.keys(read.keys).forEach(k => { S[k] = read.keys[k]; });
      return { before: before, after: (S.bottles || []).length };
    });
    if (typeof restored === 'string') {
      failures.push('backup: ' + restored);
    } else if (restored.after !== restored.before) {
      failures.push('backup: restored ' + restored.after + ' bottles of '
        + restored.before);
    }
    await page.locator('nav button[data-scr="home"]').click();
    await page.waitForTimeout(80);
  }

  step('every type tile lists bottles');
  // 13. Every type tile on the shelf lists bottles.
  //
  //     BZ, 2026-09-03: "on the shelf page, the tiles exist, when you click
  //     on them, nothing happens." Not reproducible here, at either width,
  //     on any of the twelve — so this walks all of them rather than one,
  //     and will say which tile if it ever comes back.
  {
    for (const w of [390, 900]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.locator('nav button[data-scr="shelf"]').click();
      await page.waitForTimeout(120);
      /* Cleared FIRST. The tiles are the untouched state, and an earlier
         step in this walk clicks one and never puts it back — so counting
         before resetting counted the list that tile produced, found no
         tiles, and blamed the shelf. */
      await page.evaluate(() => {
        ['types', 'obsc', 'regions', 'bands', 'proofs', 'scars']
          .forEach(k => { S.filters[k] = []; });
        S.filters.cask = ''; S.filters.age = '';
        S.filters.favsOnly = false; S.filters.wishOnly = false;
        S.shelfSub = null;
        document.getElementById('q').value = '';
        renderShelf(); renderShelfFilters();
      });
      await page.waitForTimeout(60);
      const n = await page.locator('#shelfList .tile').count();
      if (!n) { failures.push('shelf at ' + w + 'px: no type tiles'); continue; }
      for (let i = 0; i < n; i++) {
        await page.evaluate(() => {
          S.filters.types = []; S.shelfSub = null;
          document.getElementById('q').value = '';
          renderShelf(); renderShelfFilters();
        });
        await page.waitForTimeout(60);
        const tiles = page.locator('#shelfList .tile');
        if ((await tiles.count()) <= i) break;
        const label = (await tiles.nth(i).innerText()).split('\n')[0];
        await tiles.nth(i).click();
        await page.waitForTimeout(72);
        if (!(await page.locator('#shelfList .item').count())) {
          failures.push('shelf at ' + w + 'px: the ' + label
            + ' tile listed nothing');
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 780 });
  }

  /* This required each tile to be a button leading to the screen its
     number came from - a good rule while the tiles existed. They are gone
     at BZ's request, so the rule goes with them rather than being kept as
     a step that can only ever pass by finding nothing. */


  step('one to five, asked on Shelf and on the bottle');
  /* THE SCALE, WHICH IS ALL SCREEN CODE and so invisible to the assertion
     suite (rule 30). L.scoreRun, L.scoreOf and L.scoreWeight are asserted
     there; what is only provable here is that a chip press reaches
     keepScore, that the card moves on, that a skip is not an answer, and
     that the bottle page says what you last said.

     ON SHELF, under Rate your shelf, and the tab is reached BY ITS CHIP:
     a step that sets SHELF.tab itself cannot say the control works.

     ON A SHELF OF ITS OWN, deliberately. The first draft walked his real
     shelf and went red for a reason that had nothing to do with the scale:
     by this point in the walk an earlier step has left a shelf of a couple
     of bottles, so scoring one and skipping another emptied the run and the
     card went away - which read as "a skip does not move the bottle on
     offer". A step whose fixture is whatever the step before it left behind
     cannot say what it measured.

     FOUR BOTTLES, one of them SEALED. His real shelf cannot show the sealed
     case at all - all fifteen of his sealed bottles are second bottles of
     something already open - and a shelf read off a photograph is nothing
     but that case.

     AND IT PUTS BACK EVERYTHING IT TOUCHES - the scores, the shelf, the
     catalogue, the modal and the toast. A step that leaves a toast standing
     is read as a tap-target fault seventy steps later, which is what the
     pour step cost once already. */
  {
    await page.locator('nav button[data-scr="shelf"]').click();
    await page.waitForTimeout(150);
    const out = await page.evaluate(() => {
      const wasScores = JSON.stringify(S.scores || {});
      const wasBottles = JSON.stringify(S.bottles);
      const wasHist = JSON.stringify(S.history || []);
      const made = [];
      const o = { drew: 0, rungs: 0, wrote: null, moved: '', toast: '',
                  leftBefore: 0, leftAfter: 0, skipMoved: '', was: '',
                  now: '', sealedSays: '', page: 0, pageSaid: '', err: '' };
      const key = () => {
        const e = document.querySelector('#scoreRunBody .sheet .wm');
        return (e && e.dataset.k) || '';
      };
      const drawRate = () => {
        const chip = [...document.querySelectorAll('#shelfTabs .chip')]
          .filter(c => /^Rate your shelf$/.test(c.textContent.trim()))[0];
        if (!chip) throw new Error('no Rate your shelf chip on Shelf');
        chip.click();
      };
      try {
        const mk = (n, name, status) => {
          const k = 'walk-score-' + n;
          S.catalog[k] = { k: k, name: name, sub: 'Single Malt',
            dist: 'Walkmore', tn: { nose: 'honey', palate: 'oak' } };
          made.push(k);
          return { id: 'walk-score-b' + n, k: k, status: status };
        };
        S.bottles = [mk(1, 'Walk Open Malt One', 'open'),
                     mk(2, 'Walk Open Malt Two', 'open'),
                     mk(3, 'Walk Open Malt Three', 'open'),
                     mk(4, 'Walk Sealed Malt', 'sealed')];
        S.history = [];
        S.scores = {};

        drawRate();
        const card = document.querySelector('#scoreRunBody .sheet');
        if (!card) { o.err = 'the run drew nothing on a shelf of four'; throw 0; }
        o.drew = 1;
        const first = key();
        o.leftBefore = L.scoreRun(S.catalog, S.bottles, S.scores,
          S.history).left;
        const chips = [...card.querySelectorAll('.chiprow button')];
        o.rungs = chips.length;
        /* THE TOP RUNG, by its own label rather than by position. */
        const top = chips.filter(c =>
          c.textContent.indexOf(String(L.SCORE_MAX)) === 0)[0];
        if (!top) { o.err = 'no top rung on the row'; throw 0; }
        top.click();
        o.wrote = L.scoreOf(first, S.scores);
        const t = document.getElementById('toast');
        o.toast = t ? t.textContent : '';
        o.moved = (key() && key() !== first) ? 'yes' : '';

        /* A SKIP MOVES THE BOTTLE AND NOT THE COUNT. Judged by KEY, which
           the card carries: two bottlings can share a display name. */
        o.was = key();
        const before2 = L.scoreRun(S.catalog, S.bottles, S.scores,
          S.history).left;
        const live = document.querySelector('#scoreRunBody .sheet');
        const skip = [...live.querySelectorAll('button')]
          .filter(b => /^Skip this one$/.test(b.textContent.trim()))[0];
        if (!skip) { o.err = 'no skip on the card'; throw 0; }
        skip.click();
        o.leftAfter = L.scoreRun(S.catalog, S.bottles, S.scores,
          S.history).left;
        o.now = key();
        o.skipMoved = (o.now && o.now !== o.was) ? 'yes' : '';
        if (before2 !== o.leftAfter) o.err = 'a skip counted as an answer';

        /* AND THE SEALED ONE IS OFFERED, AND SAYS SO. Everything else is
           scored, so the sealed bottle is all the run has left. */
        made.forEach(k => {
          if (k !== 'walk-score-4') keepScore(k, L.SCORE_MID);
        });
        drawRate();
        const sc = document.querySelector('#scoreRunBody .sheet');
        o.sealedSays = sc
          ? [...sc.querySelectorAll('.src')].map(x => x.textContent).join(' ')
          : '(no card at all)';

        /* AND THE BOTTLE PAGE, which is the other half BZ asked for. */
        showBottle('walk-score-1');
        const rows = [...document.querySelectorAll('#scr-detail .sheet')];
        const mine = rows.filter(r =>
          /^Your notes/.test((r.querySelector('h3') || {}).textContent || ''))[0];
        if (!mine) {
          o.err = 'no Your notes card on the bottle page, only: '
            + rows.map(r => (r.querySelector('h3') || {}).textContent)
                .join(' / ');
          throw 0;
        }
        const bchips = [...mine.querySelectorAll('.chiprow button')]
          .filter(b => /^[1-5] /.test(b.textContent.trim()));
        o.page = bchips.length;
        if (bchips.length) {
          bchips[bchips.length - 1].click();
          showBottle('walk-score-1');
          const again = [...document.querySelectorAll('#scr-detail .sheet')]
            .filter(r => /You said/.test(r.textContent))[0];
          o.pageSaid = again
            ? (again.textContent.match(/You said [1-5][^.]*/) || [''])[0] : '';
        }
      } catch (e) { if (e) o.err = String((e && e.message) || e); }
      try { closeModal(); } catch (e) {}
      const t2 = document.getElementById('toast');
      if (t2) { t2.classList.remove('on'); t2.innerHTML = ''; }
      S.scores = JSON.parse(wasScores);
      S.bottles = JSON.parse(wasBottles);
      S.history = JSON.parse(wasHist);
      made.forEach(k => { delete S.catalog[k]; });
      try { SHELF.tab = 'shelf'; show('shelf'); renderShelfTab(); }
      catch (e) {}
      return o;
    });
    if (out.err) failures.push('the scale: ' + out.err);
    if (!out.drew) failures.push('the scale: no run card on Taste');
    if (out.rungs !== 5) {
      failures.push('the scale: ' + out.rungs + ' rungs on the row, want 5');
    }
    if (out.leftBefore !== 4) {
      failures.push('the scale: the run offered ' + out.leftBefore
        + ' of a four-bottle shelf');
    }
    if (out.wrote !== 5) {
      failures.push('the scale: pressing the top rung wrote '
        + JSON.stringify(out.wrote) + ' into the map, want 5');
    }
    if (out.moved !== 'yes') {
      failures.push('the scale: the card did not move on after an answer');
    }
    if (!/top of the shelf/.test(out.toast)) {
      failures.push('the scale: the toast said ' + JSON.stringify(out.toast));
    }
    if (out.skipMoved !== 'yes') {
      failures.push('the scale: a skip did not move the bottle on offer'
        + ' (was ' + JSON.stringify(out.was) + ', now '
        + JSON.stringify(out.now) + ')');
    }
    if (out.leftAfter !== 3) {
      failures.push('the scale: one answer and one skip left '
        + out.leftAfter + ' unjudged, want 3 - a skip is not an answer');
    }
    if (!/still sealed/.test(out.sealedSays)) {
      failures.push('the scale: a sealed bottle is offered without saying so: '
        + JSON.stringify(out.sealedSays));
    }
    if (out.page !== 5) {
      failures.push('the scale: ' + out.page
        + ' rungs on the bottle page, want 5');
    }
    if (!/^You said 5/.test(out.pageSaid)) {
      failures.push('the scale: the bottle page does not say what you said: '
        + JSON.stringify(out.pageSaid));
    }
  }


  step('time for a taste holds its height');
  // 15. Time for a taste holds its height. It swung 466 -> 482 -> 417 as a
  //     pour name wrapped to two lines instead of three, and a machine that
  //     resizes under your thumb reads as the app stumbling.
  {
    await page.locator('nav button[data-scr="pour"]').click();
    await page.waitForTimeout(120);
    const heights = [];
    for (let i = 0; i < 6; i++) {
      heights.push(await page.evaluate(() => Math.round(
        document.querySelector('.machine').getBoundingClientRect().height)));
      await page.locator('#spinBtn').click();
      await page.waitForTimeout(700);
    }
    const spread = Math.max.apply(null, heights) - Math.min.apply(null, heights);
    if (spread > 2) {
      failures.push('the taste box moved ' + spread + 'px across spins: '
        + heights.join(', '));
    }
  }

  /* The tiles they led from are gone, so the step that measured their
     destinations goes with them rather than being kept green by a
     condition that can never be true. Home's own cards still open the
     screens they describe and the walk covers those above. */


  step('bottle controls sit in their sections');
  // 15. The bottle screen: one control per section, and Shop's two ways
  //     out on one line.
  {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.evaluate(() => { S.lookupUrl = 'http://app.local/lookup'; });
    await page.locator('nav button[data-scr="shelf"]').click();
    await page.waitForTimeout(120);
    if (await page.locator('#shelfList .tile').count()) {
      await page.locator('#shelfList .tile').first().click();
      await page.waitForTimeout(80);
    }
    await page.locator('#shelfList .item').first().click();
    await page.waitForTimeout(140);

    /* The bottle screen got a real .hdr in v1.9.0, so its one control moved
       out of .detail-acts and into the header with the mark and the title —
       the same shape every other screen has. What this step is guarding is
       unchanged: the top of a bottle holds the way back and nothing else,
       because it once held nine controls and wrapped to three lines on a
       phone. Looked for where it now lives. */
    const top = await page.evaluate(() =>
      [...document.querySelectorAll('#scr-detail .hdr .backbtn')]
        .filter(b => !b.hidden).map(b => b.textContent.trim()));
    // The row that held nine controls and wrapped to three lines on a phone.
    if (top.length !== 1) {
      failures.push('bottle: the top row holds ' + top.length
        + ' controls (' + top.join(', ') + '), want the way back only');
    }

    const placed = await page.evaluate(() => {
      const out = {};
      document.querySelectorAll('#detailBody .sheet').forEach(c => {
        const head = (c.querySelector('h3') || c.querySelector('h2') || {})
          .textContent || '';
        [...c.querySelectorAll('.sectionacts button, .chip, .favstar')]
          .forEach(b => { out[b.textContent.trim()] = head; });
      });
      return out;
    });
    const wantIn = (label, head) => {
      const got = Object.keys(placed).filter(l => l.indexOf(label) === 0)[0];
      if (!got) { failures.push('bottle: no "' + label + '" anywhere'); return; }
      if (placed[got].indexOf(head) < 0) {
        failures.push('bottle: "' + got + '" sits under ' + placed[got]
          + ', want ' + head);
      }
    };
    wantIn('Pour', 'Your bottle');
    // The filing key must never be on the screen.
    const ids = await page.evaluate(() => {
      const c = [...document.querySelectorAll('#detailBody .sheet')]
        .filter(x => /Your bottle|bottles$/.test(
          ((x.querySelector('h3') || {}).textContent || '')))[0];
      return c ? /\bB\d{3,}\b/.test(c.innerText) : false;
    });
    if (ids) failures.push('bottle: the internal id is on the screen');
    wantIn('Find', 'Your bottle');
    wantIn('+ Another', 'Your bottle');
    wantIn('Edit', '');            // under the bottle's own details card
    wantIn('Delete', '');
    // A bottle with notes has no notes lookup; one without must have it.
    const noteCase = await page.evaluate(() => {
      const p = Object.values(S.catalog).filter(x => L.noteGaps(x).length)[0];
      if (!p) return 'none missing notes';
      showBottle(p.k);
      const labels = [...document.querySelectorAll('#detailBody .sheet')]
        .filter(c => /Tasting notes/.test((c.querySelector('h3') || {}).textContent || ''))
        .flatMap(c => [...c.querySelectorAll('button')].map(b => b.textContent.trim()));
      return labels.join(', ');
    });
    if (typeof noteCase === 'string' && noteCase.indexOf('Look up notes') < 0) {
      failures.push('bottle with no notes: the notes card offers ' + noteCase);
    }

    // Shop: Home and Back on one line, not stacked.
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(100);
    if (await page.locator('#scr-shop .modetile').count()) {
      await page.locator('#scr-shop .modetile').first().click();
      await page.waitForTimeout(140);
    }
    /* Away and back, four times. The button was BUILT on every render into
       a header this screen never clears, so they piled up — three, four,
       five chevrons across the top — and labelBacks renamed the survivors
       to "Home" because it carried the class that means "follow the
       trail". One of it, saying Back, however often you leave and return. */
    for (let i = 0; i < 4; i++) {
      await page.locator('nav button[data-scr="home"]').click();
      await page.waitForTimeout(60);
      await page.locator('nav button[data-scr="shop"]').click();
      await page.waitForTimeout(80);
    }
    const stacked = await page.evaluate(() => ({
      backs: document.querySelectorAll('#shopBack').length,
      visible: [...document.querySelectorAll('#scr-shop .hdr button')]
        .filter(b => !b.hidden).map(b => b.textContent.trim())
    }));
    if (stacked.backs !== 1) {
      failures.push('shop: ' + stacked.backs + ' back buttons after navigating');
    }
    if (stacked.visible.filter(l => /Back/.test(l)).length !== 1) {
      failures.push('shop: the header reads ' + stacked.visible.join(', '));
    }
    // And it is gone once there is no situation to go back from.
    await page.locator('#shopBack').click();
    await page.waitForTimeout(120);
    const onQuestion = await page.evaluate(() =>
      [...document.querySelectorAll('#scr-shop .hdr button')]
        .filter(b => !b.hidden).map(b => b.textContent.trim()));
    if (onQuestion.some(l => /Back/.test(l))) {
      failures.push('shop: Back still shows on the question screen');
    }
    await page.locator('#scr-shop .modetile').first().click();
    await page.waitForTimeout(120);

    const hdr = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#scr-shop .hdr button')]
        .filter(b => !b.hidden);
      if (bs.length < 2) return { n: bs.length };
      const a = bs[0].getBoundingClientRect(), b = bs[1].getBoundingClientRect();
      /* CENTERS, NOT TOP EDGES. Two controls of different heights on one
         line have different tops by definition, and the header now holds a
         34px mark beside 36px buttons — so this failed on a header that was
         perfectly fine. Same line means the middles agree. */
      const mid = r => r.top + r.height / 2;
      return { n: bs.length, sameLine: Math.abs(mid(a) - mid(b)) < 4,
               labels: bs.map(x => x.textContent.trim() || '(mark)') };
    });
    if (hdr.n >= 2 && !hdr.sameLine) {
      failures.push('shop: ' + hdr.labels.join(' and ') + ' are on two lines');
    }
  }

  /* 17. Every dimension pill draws its screen.
   *
   *    Nothing pressed one, which is how "renderAxis is not defined"
   *    reached BZ's phone on a build where audit, 2051 assertions, the
   *    sync cycle, the render check and this walk were all green. The
   *    function had been deleted with the one above it and no check
   *    opened the screen that calls it. */
  step('every dimension pill draws');
  {
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(120);
    /* Back to the question FIRST. Shop remembers the last answer, so this
       step arrived in store mode, where the same pills exist and pressing
       one legitimately leaves the scroll pane empty — nothing is typed yet.
       Eight false failures came from checking planning-mode output on the
       store screen. */
    const back = page.locator('#shopBack').first();
    if (await back.isVisible()) { await back.click(); await page.waitForTimeout(120); }
    const tiles = page.locator('#scr-shop .modetile');
    if (await tiles.count() >= 3) {
      await page.locator('.modetile[data-mode="plan"]')
        .first().click();
      await page.waitForTimeout(180);
    } else {
      failures.push('dimensions: could not reach the planning screen');
    }
    /* The DIMENSIONS, not every chip on the screen. With a lookup service
       configured the store card adds its own subject chips — A bottle, A
       shelf — into the same row shape, and this step tried to press them
       as if they were axes. Scoped to the dimension row itself. */
    const pills = page.locator('#scr-shop .dimrow .chip');
    const n = await pills.count();
    if (!n) {
      failures.push('dimensions: no pills on the planning screen');
    }
    for (let i = 0; i < n; i++) {
      const label = (await pills.nth(i).textContent() || '').trim();
      // A page error lands in `failures` via the pageerror handler at the
      // top; there is no separate errors array, and referring to one threw
      // inside the check itself.
      const before = failures.length;
      /* SAY WHICH ONE, and do not hang the whole walk on it. This timed
         out after v1.9.8 with no clue which pill or why: a 30-second hang
         and a line number. A named failure is a diagnosis; a timeout is a
         second job. */
      try {
        await pills.nth(i).click({ timeout: 4000 });
      } catch (e) {
        const seen = await pills.nth(i).isVisible().catch(() => false);
        failures.push('dimensions: could not press "' + label + '" ('
          + (seen ? 'visible but not clickable' : 'not visible') + ')');
        continue;
      }
      await page.waitForTimeout(140);
      const drew = await page.evaluate(() =>
        document.querySelectorAll('#shopScroll .sheet').length);
      if (failures.length > before) {
        failures.push('dimension "' + label + '" is the one that threw');
      } else if (!drew) {
        failures.push('dimension "' + label + '" drew nothing');
      }
    }
  }

  step('suggestions open bottles, wishlist reachable');
  // 16. A category suggestion opens bottles, and the wishlist is reachable.
  {
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.evaluate(() => {
      S.wish = [{ name: 'Longrow 18', added: '2026-09-01', reason: 'Peated' }];
      save_();
    });
    await page.locator('nav button[data-scr="shop"]').click();
    await page.waitForTimeout(100);
    const back0 = page.locator('#shopBack');
    if (await back0.count() && !(await back0.first().isHidden())) {
      await back0.first().click(); await page.waitForTimeout(100);
    }
    const modes = page.locator('#scr-shop .modetile');
    if ((await modes.count()) > 1) {
      await modes.nth(1).click();            // deciding what to buy next
      await page.waitForTimeout(240);
    }
    /* An ask is a CATEGORY — "A World worth owning" — and it used to be
       typed into the search box and looked up as though it were a bottle
       name. The lookup failed, and the screen then offered a verdict, an
       Edit form and a Want button for a whisky that does not exist. */
    // Emptied first: an earlier step types a bottle name in here, and the
    // point of this check is that clicking a CATEGORY does not put one in.
    await page.evaluate(() => { document.getElementById('shopQ').value = ''; });
    const asks = page.locator('#scr-shop .item .nm');
    if (await asks.count()) {
      const label = (await asks.first().innerText()).trim();
      await asks.first().click();
      await page.waitForTimeout(200);
      const after = await page.evaluate(() => ({
        modal: document.getElementById('overlay').classList.contains('on'),
        box: document.getElementById('shopQ').value
      }));
      if (!after.modal) {
        failures.push('shop: the suggestion "' + label + '" opened no bottles');
      }
      if (after.box) {
        failures.push('shop: the suggestion put ' + JSON.stringify(after.box)
          + ' in the search box as if it were a bottle');
      }
      await page.evaluate(() => closeModal());
      await page.waitForTimeout(80);
    }

    /* The wishlist is ON the search screen, not only behind a chip: this
       is what you open standing in a shop with nothing typed, which is
       exactly when the question is what you meant to buy. */
    await page.evaluate(() => {
      S.shopMode = 'store';
      document.getElementById('shopQ').value = '';
      renderShop();
    });
    await page.waitForTimeout(120);
    const onSearch = await page.evaluate(() =>
      [...document.querySelectorAll('#scr-shop .sheet h3')]
        .map(h => h.textContent));
    if (!onSearch.some(h => /wishlist/i.test(h))) {
      failures.push('shop: the search screen shows ' + onSearch.join(', ')
        + ' and no wishlist');
    }
    // One tap from there to the bottle, not two.
    const row = page.locator('#scr-shop .item').first();
    if (await row.count()) {
      await row.click();
      await page.waitForTimeout(160);
      const landed = await page.evaluate(() => ({
        box: document.getElementById('shopQ').value,
        mode: S.shopMode
      }));
      if (!landed.box) failures.push('shop: tapping a wanted bottle typed nothing');
      if (landed.mode !== 'store') {
        failures.push('shop: tapping a wanted bottle left the mode as '
          + landed.mode);
      }
      await page.evaluate(() => {
        document.getElementById('shopQ').value = ''; renderShop();
      });
      await page.waitForTimeout(80);
    }

    // The wishlist, from a shop rather than only from the planning screen.
    const chip = page.locator('#shopWish');
    if (!(await chip.count())) {
      failures.push('shop: no way to see the wishlist');
    } else {
      const label = (await chip.first().innerText()).trim();
      if (!/\d/.test(label)) {
        failures.push('shop: the wishlist chip reads ' + JSON.stringify(label));
      }
      await chip.first().click();
      await page.waitForTimeout(120);
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('.modal .item .nm')].map(x => x.textContent));
      if (!rows.length) failures.push('shop: the wishlist opened empty');
      await page.evaluate(() => closeModal());
      await page.waitForTimeout(80);
    }
  }

  step('the add form fills itself');
  /* 17. The thing the suite cannot see.

     productForm is a render function, so the harness cannot call it, and
     until this step nothing in the gate had ever OPENED the add-a-bottle
     form. L.fillPlan is tested to death and none of that proves the form
     is wired to it — which is the whole reason rule 30b exists. */
  {
    await page.evaluate(() => { closeModal(); productForm(null); });
    await page.waitForTimeout(160);

    // The control BZ objected to is gone, and nothing put another in.
    const buttons = await page.evaluate(() =>
      [...document.querySelectorAll('.modal .form button')]
        .map(b => (b.textContent || '').trim()).filter(Boolean));
    if (buttons.some(b => /fill in the rest/i.test(b))) {
      failures.push('add form: "Fill in the rest" is still a button');
    }

    // And the note takes no room before it has anything to say.
    const openState = await page.evaluate(() => {
      const n = document.querySelector('.modal .looknote');
      return { there: !!n, hidden: n ? n.hidden : null,
               h: n ? n.getBoundingClientRect().height : -1 };
    });
    if (!openState.there) failures.push('add form: no note element at all');
    else if (!openState.hidden) {
      failures.push('add form: the note is in the layout before anything '
        + 'has been typed (' + openState.h + 'px, and .form has a 9px gap '
        + 'around it either way)');
    }
    else if (openState.h > 0) {
      failures.push('add form: the note is hidden and still '
        + openState.h + 'px tall');
    }

    /* A NAME THE SHELF KNOWS FILLS ITSELF ON BLUR. Driven through the real
       DOM against the real catalog, because "the fields got values" is
       the claim and L.fillPlan returning 'shelf' is not it. */
    const known = await page.evaluate(() => {
      const p2 = Object.values(S.catalog).find(x => x.dist && x.proof);
      return p2 ? p2.name : null;
    });
    if (!known) failures.push('add form: no catalog entry to try');
    else {
      const filled = await page.evaluate(name => {
        const f = document.querySelector('.modal .form');
        const n = f.querySelector('[name="name"]');
        n.value = name;
        n.dispatchEvent(new Event('blur'));
        return new Promise(res => setTimeout(() => {
          const note = f.querySelector('.looknote');
          res({
            dist: (f.querySelector('[name="dist"]') || {}).value,
            proof: (f.querySelector('[name="proof"]') || {}).value,
            note: note ? (note.textContent || '').trim() : '',
            hidden: note ? note.hidden : null
          });
        }, 250));
      }, known);
      if (!filled.dist && !filled.proof) {
        failures.push('add form: blurring "' + known
          + '" filled nothing — dist ' + JSON.stringify(filled.dist)
          + ', proof ' + JSON.stringify(filled.proof));
      }
      /* The behavior, not the wording (rule 30c): it has to SAY something
         and be visible, and a rewrite of the sentence must not fail this. */
      if (filled.hidden || !filled.note) {
        failures.push('add form: it filled the fields and said nothing');
      }
    }

    /* ADDING A BOTTLE STARTS AS A SEARCH (BZ, 2026-09-30: "manual entry
       should really be last resort"). The candidates, taking one, and the
       rest of the form staying shut until then - none of which the engine
       can show. */
    {
      await page.evaluate(() => { closeModal(); productForm(null); });
      await page.waitForTimeout(140);

      const shut = await page.evaluate(() => {
        const f = document.querySelector('.modal .form');
        const dist = f.querySelector('[name="distPick"]');
        return { seeking: f.classList.contains('seeking'),
          distShown: dist ? dist.offsetParent !== null : null,
          nameShown: !!f.querySelector('[name="name"]').offsetParent };
      });
      if (!shut.seeking) {
        failures.push('add form: it does not wait for a search at all');
      } else if (shut.distShown) {
        failures.push('add form: the whole form is open before anything has '
          + 'been searched for, so typing is still the first thing offered');
      } else if (!shut.nameShown) {
        failures.push('add form: waiting for a search and the name box is '
          + 'hidden too');
      }

      /* A NAME THE SHELF KNOWS OFFERS ITSELF. */
      const want = await page.evaluate(() =>
        (Object.values(S.catalog).find(x => x.name && x.name.length > 8) || {}).name);
      const found = await page.evaluate(async nm => {
        const f = document.querySelector('.modal .form');
        const n = f.querySelector('[name="name"]');
        n.value = nm.slice(0, 8);
        n.dispatchEvent(new Event('input'));
        await new Promise(r => setTimeout(r, 400));
        const box = f.querySelector('.candidates');
        return { shown: !!box && !box.hidden,
          n: box ? box.querySelectorAll('.candidate').length : 0,
          first: box && box.querySelector('.candidate .nm')
            ? box.querySelector('.candidate .nm').textContent : '' };
      }, want);
      if (!found.shown || found.n < 2) {
        failures.push('add form: typing "' + String(want).slice(0, 8)
          + '" offered ' + found.n + ' candidate(s) and shown=' + found.shown);
      }

      /* TAKING ONE FILLS THE BOTTLE AND OPENS THE REST. */
      const took = await page.evaluate(async () => {
        const f = document.querySelector('.modal .form');
        f.querySelector('.candidates .candidate').click();
        await new Promise(r => setTimeout(r, 300));
        const dist = f.querySelector('[name="distPick"]');
        return { seeking: f.classList.contains('seeking'),
          name: f.querySelector('[name="name"]').value,
          dist: (f.querySelector('[name="dist"]') || {}).value,
          distShown: dist ? dist.offsetParent !== null : null };
      });
      if (took.seeking) {
        failures.push('add form: took a candidate and it is still searching');
      } else if (!took.distShown) {
        failures.push('add form: took a candidate and the form stayed shut');
      } else if (!took.name) {
        failures.push('add form: took a candidate and the name is empty');
      }

      /* AND DECLINING THEM OPENS IT TOO, or there is no way to add a bottle
         nothing knows about. */
      const declined = await page.evaluate(async () => {
        closeModal(); productForm(null);
        await new Promise(r => setTimeout(r, 140));
        const f = document.querySelector('.modal .form');
        const n = f.querySelector('[name="name"]');
        n.value = 'Zzzqx Nonesuch Whisky';
        n.dispatchEvent(new Event('input'));
        await new Promise(r => setTimeout(r, 400));
        const box = f.querySelector('.candidates');
        const none = box && box.querySelector('.candidate.quiet');
        if (none) none.click();
        await new Promise(r => setTimeout(r, 120));
        const dist = f.querySelector('[name="distPick"]');
        return { had: !!none, seeking: f.classList.contains('seeking'),
          distShown: dist ? dist.offsetParent !== null : null };
      });
      if (!declined.had) {
        failures.push('add form: a name nothing knows offers no way to type it');
      } else if (declined.seeking || !declined.distShown) {
        failures.push('add form: declined the candidates and the form stayed shut');
      }
      await page.evaluate(() => { closeModal(); productForm(null); });
      await page.waitForTimeout(140);
      await page.evaluate(() => {
        const f = document.querySelector('.modal .form');
        const q = f.querySelector('.candidates .candidate.quiet');
        if (q) q.click();
      });
    }

    /* THE DISTILLERY IS A PICKER, AND IT FOLLOWS WHAT FILLS IT.
       Free text here is how "Laphroig" and "Red breast" became houses in the
       shared library (BZ, 2026-09-30). The value lives in a hidden input so
       everything that writes the form still writes one field under one name -
       which means the select can be left behind showing "Pick the
       distillery" over a filled value, and only the DOM can say. */
    {
      const pick = await page.evaluate(() => {
        const f = document.querySelector('.modal .form');
        const sel = f.querySelector('[name="distPick"]');
        const hid = f.querySelector('[name="dist"]');
        return {
          isSelect: !!sel && sel.tagName === 'SELECT',
          hiddenField: !!hid && hid.type === 'hidden',
          options: sel ? sel.options.length : 0,
          selected: sel ? sel.value : null,
          value: hid ? hid.value : null
        };
      });
      if (!pick.isSelect) {
        failures.push('add form: the distillery is not a picker');
      } else if (!pick.hiddenField) {
        failures.push('add form: the distillery value is not a single hidden '
          + 'field, so two controls can answer one question');
      } else if (pick.options < 3) {
        failures.push('add form: the distillery picker offers only '
          + pick.options + ' option(s) - it is not reading the houses');
      } else if (pick.value && pick.selected !== pick.value) {
        failures.push('add form: filled the distillery with '
          + JSON.stringify(pick.value) + ' and the picker still shows '
          + JSON.stringify(pick.selected));
      }

      /* AND A HOUSE NOBODY MAKES YET IS STILL ADDABLE, deliberately. */
      const escape = await page.evaluate(() => {
        const f = document.querySelector('.modal .form');
        const sel = f.querySelector('[name="distPick"]');
        const other = [...sel.options].map(o => o.value)
          .filter(v => /not on this list/.test(v))[0];
        if (!other) return { other: false };
        sel.value = other;
        sel.dispatchEvent(new Event('change'));
        const box = f.querySelector('[name="distTyped"]');
        if (box) {
          box.value = 'Somewhere Brand New';
          box.dispatchEvent(new Event('input'));
        }
        return { other: true,
          shown: box ? box.closest('label').style.display !== 'none' : false,
          value: (f.querySelector('[name="dist"]') || {}).value };
      });
      if (!escape.other) {
        failures.push('add form: no way to name a house that is not listed');
      } else if (!escape.shown) {
        failures.push('add form: chose "not on this list" and no box appeared');
      } else if (escape.value !== 'Somewhere Brand New') {
        failures.push('add form: typed a new house and the field holds '
          + JSON.stringify(escape.value));
      }
    }

    /* A NAME NOTHING KNOWS OFFERS THE CALL RATHER THAN MAKING IT. */
    await page.evaluate(() => { S.lookupUrl = 'https://example.invalid/x'; });
    const offered = await page.evaluate(() => {
      const f = document.querySelector('.modal .form');
      const n = f.querySelector('[name="name"]');
      n.value = 'Zzzqx Nonesuch Whisky';
      n.dispatchEvent(new Event('blur'));
      return new Promise(res => setTimeout(() => {
        const note = f.querySelector('.looknote');
        res({ hidden: note ? note.hidden : null,
              act: !!(note && note.querySelector('.noteact')) });
      }, 250));
    });
    if (offered.hidden) {
      failures.push('add form: an unknown name said nothing at all');
    }
    if (!offered.act) {
      failures.push('add form: no way to spend a lookup on an unknown name');
    }
    await page.evaluate(() => closeModal());
    await page.waitForTimeout(80);
  }

  step('an edit of a fact the library also holds reaches the screen');
  /* 17b. THE CALL SITE, WHICH NO ASSERTION CAN SEE.

     L.takeLibraryCanon overlays the library onto the catalogue and must not
     paint over a value this device typed. The engine rule is asserted and a
     mutant reds it - but rebuildCatalog is the half that hands it S.edits,
     and dropping that one argument restores the whole bug with 9,708
     assertions, lint and consistency all green. Measured, before this step
     existed.

     So this presses the real control: open a bottle the library prices,
     Edit details, type a price, Save, and read what the PAGE says. The
     fault BZ hit was exactly that - the edit reached S.edits and survived
     there while the bottle's own page went on printing the library's
     number, with nothing saying why. */
  {
    const k = await page.evaluate(() => {
      const lib = (libNow().products || {});
      return Object.keys(S.catalog).find(x => {
        const p2 = S.catalog[x] || {};
        const nm = p2.name || x;
        const at = L.resolveLibKey(lib, L.libKey(nm), nm);
        return at && lib[at] && L.toNum(lib[at].msrp) !== null;
      }) || null;
    });
    if (!k) {
      failures.push('edit: no catalogue product the library also prices, so '
        + 'this step could not tell an overlay from a no-op');
    } else {
      await page.evaluate(key => { closeModal(); showBottle(key); }, k);
      await page.waitForTimeout(120);
      const opened = await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')]
          .filter(x => /^Edit details$/.test((x.textContent || '').trim()))[0];
        if (!b) return false;
        b.click();
        return true;
      });
      if (!opened) failures.push('edit: no Edit details button on the bottle');
      else {
        await page.waitForTimeout(160);
        /* A DISTINCTIVE FIGURE, so finding it on the page cannot be an
           accident of some other number already printed there. */
        const saved = await page.evaluate(() => {
          const f = document.querySelector('.modal .form');
          const m = f && f.querySelector('[name="msrp"]');
          if (!m) return { typed: false };
          m.value = '12.34';
          m.dispatchEvent(new Event('change'));
          const go = [...document.querySelectorAll('.modal button')]
            .filter(x => /^Save$/.test((x.textContent || '').trim()))[0];
          if (!go) return { typed: true, pressed: false };
          go.click();
          return { typed: true, pressed: true };
        });
        if (!saved.typed) failures.push('edit: the form has no price field');
        else if (!saved.pressed) failures.push('edit: the form has no Save');
        else {
          await page.waitForTimeout(220);
          const after = await page.evaluate(key => ({
            catalog: String((S.catalog[key] || {}).msrp),
            edits: String(((S.edits || {})[key] || {}).msrp),
            onPage: ((document.getElementById('scr-detail') || {}).textContent
              || '').indexOf('12.34') >= 0
          }), k);
          if (after.edits !== '12.34') {
            failures.push('edit: Save did not write the price at all ('
              + after.edits + ')');
          } else if (after.catalog !== '12.34') {
            failures.push('edit: the price was saved and the library painted '
              + 'over it — the catalogue reads ' + after.catalog
              + ', so rebuildCatalog is not telling takeLibraryCanon what '
              + 'this device typed');
          } else if (!after.onPage) {
            failures.push('edit: the price was saved and the bottle page '
              + 'does not show it');
          }
        }
      }
      await page.evaluate(() => closeModal());
      await page.waitForTimeout(80);
    }
  }

  step('the mash bill reaches the screen, the label sheet says what it would change, the name field reserves only the slots it has, sharing reads as on or off, a long read says it is still going, changing tabs closes an open sheet');
  /* 18. A field nobody can see is a field nobody fills.

     The suite proves L.parseMash and L.mashTags to death and none of it
     proves the bottle screen draws them — showBottle is a render function
     the harness cannot call. It was also worth writing because my own
     one-off check looked for the tags inside `.modal` and found none, and
     the screen is not a modal: the check was wrong, not the app, and a
     check that lies in that direction wastes a whole round. */
  {
    const seen = await page.evaluate(() => {
      const k = Object.keys(S.catalog)[0];
      if (!k) return null;
      S.edits[k] = Object.assign({}, S.edits[k],
        { mash: '75% corn, 21% rye, 4% malted barley' });
      rebuildCatalog();
      showBottle(k);
      return {
        tags: [...document.querySelectorAll('.tag.grain')].map(t => t.textContent),
        src: [...document.querySelectorAll('.src')].map(x => x.textContent)
          .filter(t => /corn/i.test(t))
      };
    });
    if (!seen) {
      failures.push('mash: no catalog to try it on');
    } else {
      /* The BEHAVIOR, not the wording (rule 30c): three grains in, three
         GRAIN tags out, each naming its grain. A rewrite of the labels must
         not fail this and a parse that silently drew nothing must.

         THE SHAPE IS A TAG TOO since 2026-10-12 - High-Rye here - so the row
         holds four and only three of them are grains. It used to be printed
         under the tags as a sentence that repeated the whole bill, which is
         what made the card say the grains twice. */
      const grains = seen.tags.filter(t => /%/.test(t));
      if (grains.length !== 3) {
        failures.push('mash: a three-grain bill drew ' + grains.length
          + ' tags: ' + JSON.stringify(seen.tags));
      }
      if (!seen.tags.some(t => /corn/i.test(t))
          || !seen.tags.some(t => /malted barley/i.test(t))) {
        failures.push('mash: the tags do not name the grains: '
          + JSON.stringify(seen.tags));
      }
      /* The printed sentence survives beside our reading of it, so a parse
         that got it wrong is visible rather than silently replacing it. */
      if (!seen.src.length) {
        failures.push('mash: the tags are drawn and the printed bill is not');
      }
    }

    /* AND THE FORM CAN TAKE ONE. A gap the fill can close and nobody can
       type is half a feature. */
    await page.evaluate(() => { closeModal(); productForm(null); });
    await page.waitForTimeout(120);
    const typed = await page.evaluate(() => {
      const f = document.querySelector('.modal .form');
      const i = f.querySelector('[name="mash"]');
      if (!i) return null;
      i.value = '51% corn, rest undisclosed';
      const vals = {};
      f.querySelectorAll('input,select').forEach(x => { vals[x.name] = x.value; });
      return L.normalizeProduct(vals).mash;
    });
    if (typed === null) failures.push('add form: no mash bill field');
    else if (typed !== '51% corn, rest undisclosed') {
      failures.push('add form: a typed mash bill did not survive the save: '
        + JSON.stringify(typed));
    }
    await page.evaluate(() => closeModal());
    await page.waitForTimeout(80);
  }

  step('the label sheet says what it would change');
  /* 19. labelSheet is a render function the harness cannot call, and every
     decision behind it is tested in L — which proves nothing about whether
     the sheet is wired to those decisions. Driven with the answer the real
     vision service returned for BZ's three Bardstown panels. */
  {
    await page.evaluate(() => { closeModal(); S.lookupUrl = 'https://example.invalid/x'; });
    const k = await page.evaluate(() =>
      Object.keys(S.catalog).find(x => /Bardstown Silver Oak/i.test(x)) || null);
    if (!k) {
      failures.push('label: the Bardstown entry this drives is not in the catalog');
    } else {
      const onScreen = await page.evaluate(kk => {
        showBottle(kk);
        return [...document.querySelectorAll('.sectionacts button')]
          .map(x => x.textContent.trim());
      }, k);
      /* The behavior, not the wording: there has to be a way in from the
         bottle screen, and it must be there on an entry with nothing
         missing — a lookup hides when there are no gaps and a label read
         must not, because correction is not a gap. */
      if (!onScreen.some(t => /label/i.test(t))) {
        failures.push('label: no way to read the label from the bottle screen: '
          + JSON.stringify(onScreen));
      }

      const sheet = await page.evaluate(kk => {
        const raw = { name: 'Bardstown Bourbon Company Collaborative Series Silver Oak',
          dist: 'Bardstown Bourbon Co.', proof: 108, abv: 54, sub: 'bourbon',
          style: 'blend', fin: 'Silver Oak Cabernet Barrels', size: 750,
          upc: '857552008936', mash: null, tn: null, read: 'legible' };
        const f = L.labelFields(raw);
        labelSheet(S.catalog[kk], f, raw, () => {});
        const rows = [...document.querySelectorAll('.modal .item')];
        return {
          fields: rows.map(r => (r.querySelector('.chip') || {}).textContent),
          replaces: rows.map(r => (r.querySelector('.src') || {}).textContent || ''),
          allOn: rows.every(r => (r.querySelector('.chip') || {}).dataset.on === 'true')
        };
      }, k);

      /* The cask and the style are what this bottle's entry actually gets
         wrong, and the barcode is what it has never had. */
      ['Cask', 'Style', 'Barcode'].forEach(want => {
        if (sheet.fields.indexOf(want) < 0) {
          failures.push('label: the sheet did not offer ' + want + ': '
            + JSON.stringify(sheet.fields));
        }
      });
      /* AND THE DISTILLERY MUST NOT BE THERE. "Bardstown Bourbon Company"
         against "Bardstown Bourbon Co." is one house, and accepting it
         would split the house in two everywhere that groups by it. */
      const dist = sheet.fields.indexOf('Distillery');
      if (dist >= 0 && /replaces/.test(sheet.replaces[dist] || '')) {
        failures.push('label: a company suffix is being offered as a correction');
      }
      /* The label is the primary document, so everything arrives ticked. */
      if (!sheet.allOn) {
        failures.push('label: the sheet opened with something already off');
      }
    }
    await page.evaluate(() => closeModal());
    await page.waitForTimeout(80);
  }

  step('the name field reserves only the slots it has');
  /* 20. The two in-field controls, and the padding that follows them.

     ASSERTS THE RELATIONSHIP, NOT A COUNT. The first version of this
     expected a scanner and a camera and failed — the walk runs over
     file://, which is not a secure context, so navigator.mediaDevices is
     undefined and canScan() is false. A standalone check over
     http://localhost showed two controls and passed, which is how a test
     that depends on its environment looks right up until it does not.

     What has to be true either way: the field reserves 44px per control
     that is actually SHOWN, and nothing for one that is not. It used to add
     the class unconditionally while a button was hidden, so a browser with
     no camera reserved space for a control that was not there. */
  {
    const look = async (url) => {
      await page.evaluate(() => { closeModal(); });
      await page.waitForTimeout(100);
      return page.evaluate(u => {
        S.lookupUrl = u;
        productForm(null);
        const f = document.querySelector('.modal .form');
        const lab = f.querySelector('label');
        return {
          shown: [...f.querySelectorAll('.instbtn')].filter(x => !x.hidden)
            .map(x => x.getAttribute('aria-label')),
          pad: getComputedStyle(f.querySelector('[name="name"]')).paddingRight,
          withslots: lab.classList.contains('withslots'),
          slots2: lab.classList.contains('slots2')
        };
      }, url);
    };

    const on = await look('https://example.invalid/x');
    const want = { 0: null, 1: '44px', 2: '88px' }[on.shown.length];
    if (want && on.pad !== want) {
      failures.push('add form: ' + on.shown.length + ' control(s) '
        + JSON.stringify(on.shown) + ' but the field reserves ' + on.pad
        + ', expected ' + want);
    }
    if (on.shown.length === 2 && !on.slots2) {
      failures.push('add form: two controls and no slots2 class');
    }
    if (on.shown.length && !on.withslots) {
      failures.push('add form: a control in the field and no withslots class');
    }
    /* The camera has nothing to call without a lookup, so it goes — and the
       field must give its 44px back. */
    const off = await look('');
    if (off.shown.length >= on.shown.length) {
      failures.push('add form: turning lookup off did not remove the camera ('
        + JSON.stringify(off.shown) + ')');
    }
    if (!off.shown.length && off.withslots) {
      failures.push('add form: no controls and the field still reserves '
        + off.pad);
    }
    await page.evaluate(() => {
      closeModal(); S.lookupUrl = 'https://example.invalid/x';
    });
    await page.waitForTimeout(60);
  }

  step('sharing reads as on or off');
  /* 21. The first second-user session, 2026-09-07, found this in minutes:
     a chip reading "Not findable" is a LABEL, not a control. Nothing said
     it could be tapped, that it was off, or what tapping would do — so an
     invite went out and sharing was assumed to be on.

     Asserts the BEHAVIOR (30c): that it announces itself as a switch and
     that its state tracks the setting. A rewording must not fail this. */
  {
    const both = await page.evaluate(() => {
      const out = {};
      const was = S.findable, wasName = S.displayName;
      S.displayName = 'Tester';
      [false, true].forEach(on => {
        S.findable = on;
        const c = nameCard();
        const sw = c.querySelector('[role="switch"]');
        out[on ? 'on' : 'off'] = sw ? {
          checked: sw.getAttribute('aria-checked'),
          /* BESIDE THE SWITCH, NOT INSIDE IT. Every settings control now puts
             its explanation in the second column (BZ, 2026-10-02: one format
             across all the tabs), so a check that looks within the control
             finds nothing and calls a correct page wrong. What it defends is
             unchanged: an off privacy setting that says nothing reads as "you
             are unreachable", which is false. */
          hasSub: !!(sw.nextElementSibling
            && sw.nextElementSibling.textContent.trim()),
          tall: sw.getBoundingClientRect
        } : null;
      });
      S.findable = was; S.displayName = wasName;
      return out;
    });
    if (!both.off || !both.on) {
      failures.push('sharing: no switch on the settings card at all');
    } else {
      if (both.off.checked !== 'false' || both.on.checked !== 'true') {
        failures.push('sharing: the switch does not track the setting ('
          + both.off.checked + ' / ' + both.on.checked + ')');
      }
      /* The state of a privacy setting is half the information. The other
         half is what it means when it is off, and an off state with no
         explanation reads as "you are unreachable", which is false. */
      if (!both.off.hasSub) {
        failures.push('sharing: switched off and says nothing about what '
          + 'still works');
      }
    }
  }

  step('a long read says it is still going, nothing doubles on a second render, no page opens with an empty block, every screen you travel to has a way back, headers do not collide on a phone');
  /* 22. BZ: we need a cue for the user that the photo is being processed —
     tried it on Taste and thought it was broken. The only feedback was a
     toast, which times out in seconds, and a shelf read takes ten to
     sixty. Silence reads as broken.

     Asserts the BEHAVIOR: it appears, it survives a nested call, and it
     goes when the last one closes. A rewording must not fail this. */
  {
    const r = await page.evaluate(() => {
      const w = document.getElementById('working');
      if (!w) return null;
      const out = { atRest: w.hidden };
      working('one');
      out.shown = !w.hidden;
      /* THE NESTING IS THE POINT. A label read shrinks the photographs and
         THEN asks the service; without counting, the shrink finishing
         would clear the banner while the call was still running — the same
         bug this exists to fix, one layer down. */
      working('two');
      working();
      out.survivesInner = !w.hidden;
      working();
      out.goneAtEnd = w.hidden;
      return out;
    });
    if (!r) failures.push('working: no banner in the document at all');
    else {
      if (!r.atRest) failures.push('working: showing when nothing is running');
      if (!r.shown) failures.push('working: did not appear when asked');
      if (!r.survivesInner) {
        failures.push('working: an inner call finishing cleared it while an '
          + 'outer one was still running');
      }
      if (!r.goneAtEnd) failures.push('working: stayed up after the last close');
    }
  }

  step('changing tabs closes an open sheet');
  /* 23. BZ: that modal stays up if you change tabs. Rule 19 puts nav ABOVE
     the overlay so it is always tappable, and nothing was closing the
     sheet — so a photo modal sat on top of whichever tab you moved to,
     over a screen it had nothing to do with. */
  {
    const r = await page.evaluate(() => {
      try { closeModal(); } catch (e) { /* nothing open */ }
      labelPick(() => {}, { face: true, title: 'Test sheet' });
      const before = document.getElementById('overlay')
        .classList.contains('on');
      document.querySelector('nav button[data-scr="shelf"]').click();
      const after = document.getElementById('overlay')
        .classList.contains('on');
      return { before: before, after: after,
        screen: (document.querySelector('.screen.on') || {}).id };
    });
    if (!r.before) failures.push('tabs: could not open a sheet to test with');
    if (r.after) failures.push('tabs: the sheet survived a tab change');
    if (r.screen !== 'scr-shelf') {
      failures.push('tabs: the tab did not change (' + r.screen + ')');
    }
  }

  step('nothing doubles on a second render');
  /* BZ found six identical camera blocks stacked down the shop screen, and
     had already found the same shape on the buddies card. Both were mine
     and both were invisible to everything: the suite tests functions, the
     consistency checks read the file, and this walk renders each screen
     ONCE — so anything appending to a container it does not own looks
     perfect the first time and wrong for ever after.

     Render everything twice and require the same element count. Cheapest
     test in the file, and it catches a class I have now shipped twice. */
  {
    const doubled = await page.evaluate(() => {
      const out = [];
      /* A HEADLESS BROWSER HAS NO CAMERA, so canScan() is false and every
         camera control is skipped — which is why the first version of this
         step passed with the stacking bug deliberately put back. Stubbed
         true, and a lookup url set, so the branches that actually stack are
         the ones being rendered. */
      const realScan = window.canScan;
      window.canScan = () => true;
      const realUrl = S.lookupUrl;
      S.lookupUrl = 'https://example.invalid/x';
      const renders = [
        ['home', () => renderHome()],
        ['shelf', () => { renderShelfFilters(); renderShelf(); }],
        /* IN A MODE, not on the question screen. The first version of this
           called renderShop() with no mode set, which returns before the
           camera block is ever built — so it passed with the stacking bug
           deliberately reintroduced, which makes it not a check at all.
           Every screen with branches needs the branch that has the
           content in it. */
        ['shop question', () => { S.shopMode = null; renderShop(); }],
        ['shop store', () => { S.shopMode = 'store'; renderShop(); }],
        ['shop plan', () => { S.shopMode = 'plan'; renderShop(); }],
        ['pour', () => { renderPourWhere(); renderReels(); renderAway(); }],
        ['flights', () => renderFlights()],
        ['ref', () => renderReference()]
      ];
      renders.forEach(pair => {
        const name = pair[0], fn = pair[1];
        try {
          fn();
          const before = document.querySelectorAll('button, .sheet, .item').length;
          fn();
          const after = document.querySelectorAll('button, .sheet, .item').length;
          if (after !== before) {
            out.push(name + ': ' + before + ' elements became ' + after);
          }
        } catch (e) { out.push(name + ' threw: ' + e.message); }
      });
      window.canScan = realScan;
      S.lookupUrl = realUrl;
      return out;
    });
    doubled.forEach(d => failures.push('second render ' + d));
  }

  step('no page opens with an empty block');
  /* UNPROVEN, AND SAID SO (rule 28a). Two attempts to run this against the
     bug with the fix removed both hit the wrong server and tested nothing,
     so this has never been seen to go red. The FIX is measured — both the
     grouped and the list view fill the summary — but this check is not
     known to catch it. Do not trust it until somebody has watched it
     fail. */
  /* BZ, of a framed masthead with nothing in it: so fix it - I don't know
     why you would even ask. Right on both counts. A bounded block that says
     nothing is worse than the loose line it replaced, and this one shipped
     because the shelf writes its summary in two places and the grouped view
     returns before the one I fixed.

     Every page now opens with a block saying where you stand, so every one
     of them can fail this way. Checked on all of them rather than the one
     that broke. */
  {
    const empties = await page.evaluate(() => {
      const out = [];
      ['home', 'shelf', 'shop', 'pour', 'buddies', 'flights', 'ref']
        .forEach(t => {
          const nb = document.querySelector('nav button[data-scr="' + t + '"]');
          if (nb) nb.click();
          /* THE VIEW THE FAULT LIVES IN. Earlier steps leave the shelf in
             its LIST view, where a second writer fills the summary — so the
             first version of this passed with the grouped-view bug
             deliberately put back. The grouped view is the one that
             returns early, so that is the one to look at. */
          if (t === 'shelf') { S.shelfSub = null; renderShelf(); }
          /* THE VIEW THE FAULT LIVES IN. Earlier steps leave the shelf
             listing, and the empty masthead only happens on the GROUPED
             view — so the first version of this check passed with the bug
             deliberately put back. A check not run against its own fault
             is a check nobody has tested. */
          if (t === 'shelf') { S.shelfSub = null; renderShelf(); }
          const scr = document.getElementById('scr-' + t);
          if (!scr) return;
          scr.querySelectorAll('.brand, .flightmast').forEach(m => {
            const txt = (m.textContent || '').replace(/\s+/g, ' ').trim();
            /* A heading with nothing after it: the name of the block and no
               statement, which is the shape of the fault. */
            if (txt.length < 14) out.push(t + ': "' + txt + '"');
          });
        });
      return out;
    });
    empties.forEach(e => failures.push('empty opening block on ' + e));
  }

  step('every screen you travel to has a way back, the header holds together on a phone');
  /* BZ, more than once and finally without patience: there is still no way
     back from a shelf detail to the shelf page. He was right every time and
     I kept testing the ONE path that worked — shelf, tap a bottle, back —
     while the broken one was a bottle opened from anywhere else.

     labelBacks hid any back button whose destination was home, because the
     mark does that job on a tab. On a BOTTLE it left nothing: the mark goes
     home, not to the shelf, so the screen was a dead end. Checked with the
     trail deliberately emptied, which is the state it fails in. */
  {
    const stranded = await page.evaluate(() => {
      const out = [];
      // 'shared' went with Our shelves — it is the Buddies TAB now, and a
      // tab is reached by the nav rather than traveled to.
      const traveled = ['detail', 'library', 'diag', 'map', 'settings'];
      traveled.forEach(name => {
        try {
          _from.length = 0;
          if (name === 'detail') showBottle(Object.keys(S.catalog)[0]);
          else goTo(name);
          _from.length = 0;          // the state it used to vanish in
          labelBacks();
          const bk = document.querySelector('.screen.on .backbtn');
          if (!bk || bk.hidden) { out.push(name + ': no way back'); return; }
          const said = bk.textContent.trim();
          bk.click();
          const now = (document.querySelector('.screen.on') || {}).id || '';
          if (now === 'scr-' + name) {
            out.push(name + ': back said ' + said + ' and went nowhere');
          }
        } catch (e) { out.push(name + ' threw: ' + e.message); }
      });
      return out;
    });
    stranded.forEach(x => failures.push(x));
  }

  step('headers do not collide on a phone');
  /* BZ, sending a photograph of the gear sitting on top of THE SHELF: how
     are these checks not part of the norm?

     Fair. Every design measurement I took today was at 1000px, and this
     walk checked that things EXIST and never that they do not overlap. So
     a title pinned to the center of the page ran under the controls on a
     390px screen and nothing caught it — measured afterward at 60px of
     overlap on the shelf.

     Geometry, at the width he actually uses. */
  {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    const clash = await page.evaluate(() => {
      const out = [];
      ['home', 'shelf', 'shop', 'pour', 'buddies', 'flights', 'ref']
        .forEach(t => {
          const nb = document.querySelector('nav button[data-scr="' + t + '"]');
          if (nb) nb.click();
          try { fitHeaderSides(); } catch (e) { /* older build */ }
          const h = document.querySelector('#scr-' + t + ' .hdr');
          if (!h) return;
          const ti = h.querySelector('.hdrtitle');
          const rt = h.querySelector('.hdr-right');
          const mk = h.querySelector('.homemark');
          if (!ti || !rt) return;
          const a = ti.getBoundingClientRect();
          const c = rt.getBoundingClientRect();
          const m = mk ? mk.getBoundingClientRect() : null;
          if (a.right > c.left + 1) {
            out.push(t + ': title runs under the controls by '
              + Math.round(a.right - c.left) + 'px');
          }
          if (m && a.left < m.right - 1) {
            out.push(t + ': title runs under the mark');
          }
          /* AND IT MUST STILL BE THERE. The first fix for the overlap
             reserved both sides and squeezed the shelf title to 0px, which
             is worse than the fault it cured. */
          /* SQUEEZED MEANS CUT OFF, NOT SHORT. A flat 40px floor measures
             how long the word is and which face draws it: "Shop" is four
             letters and renders 44px in one sans and 39.6px in another, so
             this failed on a title that was complete, legible and never
             squeezed at all - while a genuinely clamped long title on a wide
             enough screen would have passed it. The question is whether the
             box is smaller than the text it holds, which is the same test the
             sideways-scroll scan uses, plus a floor low enough to catch only
             the 0px collapse above. */
          const h1s = ti.querySelector('h1') || ti;
          if (a.width < 12) {
            out.push(t + ': title collapsed to ' + Math.round(a.width) + 'px');
          } else if (h1s.scrollWidth > h1s.clientWidth + 1
                  || h1s.scrollHeight > h1s.clientHeight + 1) {
            out.push(t + ': title is cut off - the box is '
              + Math.round(h1s.clientWidth) + 'x' + Math.round(h1s.clientHeight)
              + ' and the text wants ' + h1s.scrollWidth + 'x' + h1s.scrollHeight);
          }
          /* One row, always. */
          if (m && Math.abs((a.top + a.height / 2) - (m.top + m.height / 2)) > 12) {
            out.push(t + ': header wrapped to two rows');
          }
        });
      return out;
    });
    clash.forEach(x => failures.push('phone header ' + x));

    /* AND THE TAB BAR ITSELF, in both of its states. It was wrapped on every
       phone from the day Cooper shipped and nothing caught it: this file
       checks whether a HEADER wrapped and shots.js checks whether a screen
       fits the width, and neither counts the rows the bar sits on.

       Off matters as much as on: a hidden button still held a grid cell,
       because `nav button{display:flex}` beats [hidden]{display:none}. */
    /* AT THE WIDTHS PHONES ARE, not only the one this file runs at. 320 and
       360 are both still in use, and eight tabs have the least room there. */
    for (const w of [320, 360, 390]) {
      await page.setViewportSize({ width: w, height: 860 });
      await page.waitForTimeout(80);
      for (const on of [false, true]) {
        const rows = await page.evaluate(guideOn => {
          S.guideOn = guideOn;
          try { showGuideTab(); } catch (e) {}
          const btns = [...document.querySelectorAll('nav button')]
            .filter(b => getComputedStyle(b).display !== 'none');
          const tops = [...new Set(btns.map(b =>
            Math.round(b.getBoundingClientRect().top)))];
          /* AND THE LABEL INSIDE ITS OWN TAB. A label wider than the tab runs
             over its neighbour without changing the row count, so counting
             rows cannot see it. Measured with a Range over the rendered text:
             a stand-in span reports the font it inherits, not the button's. */
          const over = [];
          btns.forEach(b => {
            const tn = [...b.childNodes].find(n => n.nodeType === 3
              && n.textContent.trim());
            if (!tn) return;
            const r = document.createRange();
            r.selectNodeContents(tn);
            const need = r.getBoundingClientRect().width;
            const tab = b.getBoundingClientRect().width;
            if (need > tab) {
              over.push(tn.textContent.trim() + ' ' + need.toFixed(1)
                + 'px in ' + tab.toFixed(1) + 'px');
            }
          });
          return { rows: tops.length, tabs: btns.length, over: over };
        }, on);
        const where = ' at ' + w + 'px, guide ' + (on ? 'on' : 'off');
        if (rows.rows > 1) {
          failures.push('the tab bar wraps to ' + rows.rows + ' rows with '
            + rows.tabs + ' tabs' + where);
        }
        rows.over.forEach(x => failures.push('a tab label overruns it: '
          + x + where));
      }
    }
    await page.evaluate(() => {
      S.guideOn = false;
      try { showGuideTab(); } catch (e) {}
    });

    await page.setViewportSize({ width: 1000, height: 900 });
    await page.waitForTimeout(80);
  }

  /* A TURN MAY NOT TAKE THE BOX AWAY FROM UNDER YOU (BZ, 2026-09-28: "the
     android keyboard makes the experience jump about"). Everything else here
     drives the conversation and reads what came back, which stays true however
     many times the input is destroyed and remade - so nothing could see the
     one thing a phone cares about. */
  step('clearing a list clears the page that counts it');
  /* THE STATE CLEARED AND PERSISTED ALL ALONG; THE PAGE BEHIND THE MODAL DID
     NOT. Its button still read "Searches that found nothing (2)" after the
     clear, and pressing it reopened the modal from the list captured in that
     button's own CLOSURE - so the words came back and the control looked
     dead. Driven as real CLICKS, because a check that calls the handler
     cannot tell a cleared list from a redrawn page, which is the whole
     fault. */
  {
    const out = await page.evaluate(() => {
      const find = t => Array.prototype.slice.call(
        document.querySelectorAll('button'))
        .filter(x => x.textContent.indexOf(t) >= 0)[0] || null;
      S.searchMiss = { 'sea grass': 1, seag: 1 };
      save_();
      showShelfTools();
      const b1 = find('Searches that found nothing');
      if (!b1) return { why: 'the tools page drew no misses button' };
      const said = b1.textContent;
      b1.click();
      const clr = find('Clear the list');
      if (!clr) return { why: 'the misses modal drew no Clear the list' };
      clr.click();
      const b2 = find('Searches that found nothing');
      /* AND THE WORDS MUST BE OFF THE SCREEN, not merely the count changed:
         a stale modal reopened from its closure shows them again. */
      const still = b2 ? (b2.click(),
        document.body.innerText.indexOf('sea grass') >= 0) : false;
      closeModal();
      S.searchMiss = {};
      save_();
      return { said: said, left: !!b2, words: still,
               mem: Object.keys(S.searchMiss).length };
    });
    if (out.why) failures.push('tools: ' + out.why);
    else if (out.said.indexOf('(2)') < 0) {
      failures.push('tools: the misses button read "' + out.said
        + '" with two misses set, so the clear check proved nothing');
    } else if (out.left || out.words) {
      failures.push('tools: after Clear the list the page still '
        + (out.left ? 'offers the button' : 'holds')
        + (out.words ? ' and still shows the words' : ''));
    }
  }

  step('a conversation put down can be got back to');
  /* Starting another used to DESTROY the one you were in, with nothing on
     the screen saying a past conversation existed ("I said start a new and
     there is no evidence on how to get back to the prior"). The whole of
     this is screen code - the tab row, the write, the redraw - so the
     assertion suite cannot see any of it. Driven as CLICKS on the real
     chips, because a named control is a thing somebody presses. */
  {
    const out = await page.evaluate(async () => {
      const chips = id => [...document.querySelectorAll('#' + id + ' .chip')]
        .map(c => c.textContent);
      const press = (id, want) =>
        [...document.querySelectorAll('#' + id + ' .chip')]
          .filter(c => c.textContent === want)[0];
      const disk = () => {
        const one = localStorage.getItem('kb.guide');
        const many = localStorage.getItem('kb.guidePast');
        return { now: one ? JSON.parse(one) : null,
          past: many ? JSON.parse(many) : null };
      };
      const mine = c => ((c && c.thread) || [])
        .filter(t => t && t.who === 'you').map(t => t.text);
      S.guide = L.guideFresh();
      S.guidePast = [];
      renderGuide();
      const quiet = chips('guideChips').indexOf('Start a new conversation') >= 0;
      const bareRow = document.getElementById('guideTabRow');
      const rowOnOne = !!bareRow && !bareRow.hidden;
      youSaid('what is a sherry bomb');
      cooperSay('A sherry-cask whisky.');
      renderGuide();
      const offered = press('guideChips', 'Start a new conversation');
      if (!offered) return { quiet: quiet, offered: false };
      /* ANY MODAL ON SCREEN IS SOMEBODY ELSE'S. A step that measures
         "did this ask me something" cannot tell its own modal from one an
         earlier step left standing - which is what it read the first time
         this ran. Closed through closeModal, the app's one door: #modal is
         a single PERSISTENT host in the markup, so removing the node left
         every later confirmAsk writing into null. */
      closeModal();
      const asking = () =>
        document.getElementById('overlay').classList.contains('on');
      offered.click();
      await new Promise(r => setTimeout(r, 30));
      /* NOTHING IS LOST YET, so nothing is asked. */
      const askedEarly = asking();
      const after = disk();
      const tabs = chips('guideTabRow');
      const label = L.guideLabel((after.past || [])[0]);
      const back = press('guideTabRow', label);
      if (!back) {
        return { quiet: quiet, offered: true, askedEarly: askedEarly,
          tabs: tabs, label: label, parked: mine((after.past || [])[0]),
          nowHas: mine(after.now), back: false };
      }
      back.click();
      await new Promise(r => setTimeout(r, 30));
      const re = disk();
      /* AND FULL, IT ASKS - which is the one case a word is lost. */
      S.guidePast = [1, 2, 3].map(n => ({ stage: 'chat', answers: {},
        thread: [{ who: 'cooper', text: 'Aye?' },
          { who: 'you', text: 'kept ' + n }] }));
      S.guide = L.guideFresh();
      youSaid('and this one');
      renderGuide();
      const again = press('guideChips', 'Start a new conversation');
      if (again) again.click();
      await new Promise(r => setTimeout(r, 30));
      const said = asking()
        ? document.getElementById('modal').textContent : '';
      const askedFull = /drops the oldest/.test(said);
      const names = said.indexOf('kept 3') > 0;
      closeModal();
      /* PUT BACK WHAT THIS STEP MADE. It parked three conversations, so
         every step after it would meet a tab row under the thread that it
         knows nothing about - which is exactly what happened: the box check
         measured the gap from the last bubble to the replies and read this
         row as 57px of stranded screen. A step that changes app state
         cannot be trusted about what it measures, and neither can the steps
         after it. */
      S.guide = L.guideFresh();
      S.guidePast = [];
      save_(true);
      renderGuide();
      return { quiet: quiet, offered: true, askedEarly: askedEarly,
        rowOnOne: rowOnOne, tabs: tabs, label: label,
        parked: mine((after.past || [])[0]), nowHas: mine(after.now),
        back: true, gotBack: mine(re.now),
        askedFull: askedFull, names: names };
    });
    if (out.quiet) {
      failures.push('it offered to start again on a conversation nobody had');
    }
    if (out.rowOnOne) {
      failures.push('it drew a tab row with only the conversation you are in');
    }
    if (!out.offered) { failures.push('no way to put the conversation down'); }
    else {
      if (out.askedEarly) {
        failures.push('it asked before anything could be lost');
      }
      /* THE WORDS SURVIVED, which is the fault: they used to be destroyed. */
      if ((out.parked || []).indexOf('what is a sherry bomb') < 0) {
        failures.push('starting again did not keep the conversation: parked '
          + JSON.stringify(out.parked));
      }
      if ((out.nowHas || []).length) {
        failures.push('it started again and the new conversation already '
          + 'holds ' + out.nowHas.length + ' of your turn(s)');
      }
      if (!out.label) {
        failures.push('the parked conversation has no words to name it by');
      }
      if ((out.tabs || []).length < 2) {
        failures.push('nothing on the screen says a past conversation '
          + 'exists: tabs ' + JSON.stringify(out.tabs));
      }
      if (!out.back) {
        failures.push('no tab for the conversation just put down ('
          + out.label + '), tabs ' + JSON.stringify(out.tabs));
      } else if ((out.gotBack || []).indexOf('what is a sherry bomb') < 0) {
        failures.push('pressing the tab did not bring the conversation back: '
          + JSON.stringify(out.gotBack));
      }
      if (!out.askedFull) {
        failures.push('full, it dropped the oldest without asking');
      } else if (!out.names) {
        failures.push('it asked, without saying which conversation would go');
      }
    }
  }

  step('a blind lineup reveals a glass by pouring it');
  /* THE WHOLE OF THE LINEUP PANEL IS SCREEN CODE and the suite can see none
     of it (rule 30) - the tab, the slot rows, the sheet, the write. Driven
     as real CLICKS on the real chips, because what has to be true is that a
     glass somebody can REACH reveals itself and writes: calling lineupLog
     directly would pass with no control drawn at all, which is the fault
     the bottle's state picker already taught this project.

     THE REVEAL IS THE POUR. A blind row says Hidden until YOU pour it, and
     never because its day has arrived, so the assertion is that the SAME
     slot changes from Hidden to its name across one press. */
  {
    const out = await page.evaluate(async () => {
      const keep = { lineups: S.lineups, mine: S.lineupMine,
                     hist: (S.history || []).slice(), where: POUR.where };
      /* SCOPED, NOT DOCUMENT-WIDE. Every pour panel stays in the DOM when
         it is hidden, and 'Pour it' and 'Log it' both exist on other ones -
         so a document-wide search pressed somebody else's button and the
         step failed on its own driving rather than on the app. */
      const inside = (root, t) => !root ? null
        : Array.prototype.slice.call(root.querySelectorAll('button'))
          .filter(x => x.textContent.trim() === t)[0] || null;
      try {
        const all = Array.isArray(S.catalog) ? S.catalog
          : Object.values(S.catalog || {});
        const pours = all.slice(0, 4)
          .map(p => ({ name: p.name, sub: p.sub, proof: p.proof }));
        if (pours.length < 4) return { why: 'no catalogue to build a card' };
        /* Through the engine door, so the fixture cannot hold a shape the
           app does not write. */
        const rec = L.lineupNew({ title: 'Walk Calendar', days: 4,
          blind: true, ask: ['type', 'proof'], pours: pours });
        if (!rec) return { why: 'the engine would not build the lineup' };
        S.lineups = { 'walk:1': rec };
        S.lineupMine = {};
        LINEUP.open = 'walk:1';
        /* THE REAL TAB CHIP, not POUR.where: a fifth tab that does not fit
           the row is a tab nobody can press, and that is measured nowhere
           else. */
        show('scr-pour');
        renderPourWhere();
        const tab = Array.prototype.slice.call(
          document.querySelectorAll('#pourWhere .chip'))
          .filter(c => (c.title || c.textContent).trim() === 'Lineup')[0];
        if (!tab) return { why: 'no Lineup tab on the pour screen' };
        tab.click();
        const panel = document.getElementById('lineupBody');
        if (!panel || panel.hidden) return { why: 'the tab did not open the panel' };
        const rows = () => Array.prototype.slice.call(
          panel.querySelectorAll('.item.lncols'));
        if (rows().length !== 4) {
          return { why: 'the panel drew ' + rows().length + ' slots of 4' };
        }
        const before = rows().map(r => r.querySelector('.nm').textContent);
        const pour = inside(panel, 'Pour it');
        if (!pour) return { why: 'the next-glass card offered no Pour it' };
        pour.click();

        /* THE GUESS COMES FIRST AND THE NAME IS NOT ON THE SHEET YET. That
           ordering is the whole feature: a guess made after the reveal is
           not a guess, so the assertion is that the bottling's name appears
           NOWHERE in the sheet until the pour commits. */
        let sheet = document.getElementById('modal');
        const askedBlind = sheet
          && sheet.textContent.indexOf(pours[0].name) < 0;
        /* AND THE DIAGNOSIS COMES BEFORE THE DRIVING. A sheet that has
           already revealed the name carries score rungs, which are `.chip`
           too and have no Pour it beneath them - so without this the step
           failed on its own driving and reported a missing button rather
           than the ordering that was broken. */
        if (!askedBlind) {
          return { why: 'the sheet named ' + pours[0].name + ' before it '
            + 'asked anything \u2014 a guess made after the reveal is not '
            + 'a guess' };
        }
        /* THE GUESS CHIPS ONLY. The rating moved onto this sheet and its
           rungs are `.chip` in a `.chiprow.scale`, so a bare `.chip` sweep
           now picks up five chips that are not guesses at all - and the
           wrong-on-purpose filter would happily press one of them and then
           assert the tally. The step's own comment four lines up had
           already learned this about the REVEAL's rungs; the blind sheet
           has them now too. */
        const chips = sheet
          ? Array.prototype.slice.call(
            sheet.querySelectorAll('.chiprow:not(.scale) .chip')) : [];
        if (!chips.length) return { why: 'the blind sheet asked nothing' };
        /* AND THE RATING IS ASKED WHILE THE NAME IS STILL OFF THE SCREEN,
           which is what `askedBlind` above proves about the whole sheet:
           scoreRow draws rungs, keepScore writes silently and
           L.scoreToast names no bottling, so a score given here cannot
           give the answer away. */
        const blindRungs = sheet
          ? sheet.querySelectorAll('.chiprow.scale .chip').length : 0;
        const blindRung = sheet
          ? sheet.querySelector('.chiprow.scale .chip') : null;
        if (blindRung) blindRung.click();
        const blindKey = L.lineupScoreKey(
          Object.assign({ id: 'walk:1' }, rec), 0, S.catalog, S.bottles);
        const blindScored = L.scoreOf(blindKey, S.scores);
        /* AND A CHIP IN A MODAL IS MEASURED BY NOTHING ELSE: shots.js walks
           screens and never opens one. */
        const small = chips.map(c => c.getBoundingClientRect())
          .filter(b => b.width < 44 || b.height < 44).length;
        /* A WRONG TYPE ON PURPOSE, so the verdict has something to mark
           wrong - a guess that happens to be right proves only half. */
        const wrong = chips.filter(c => L.typeKey(c.textContent)
          !== L.typeKey(pours[0].sub))[0];
        if (!wrong) return { why: 'every type chip matched the answer' };
        /* AND IT HAS TO LIGHT UP. Pressing a chip and reading the tally
           proves the ANSWER landed and says nothing about the screen: the
           two guess rows marked their pick with classList.add('on') and
           this app has no .chip.on rule, so every chip somebody pressed
           looked exactly like the ones they had not. THE PAINT IS THE
           ASSERTION rather than the attribute - a mark nothing paints is
           not a mark, and reading the attribute would have passed on the
           bug the moment somebody set one. */
        const wrongWord = wrong.textContent;
        const wasBg = getComputedStyle(wrong).backgroundColor;
        wrong.click();
        /* AND THE CHIP HAS TO BE FOUND AGAIN. The row REDRAWS, so the node
           that was pressed is detached - and a detached element's computed
           background is the empty string, which differs from every colour
           there is. Held on to, this reads "it lit up" whatever the app
           does: a check that cannot fail. */
        const nowChip = Array.prototype.slice.call(
          sheet.querySelectorAll('.chiprow:not(.scale) .chip'))
          .filter(c => c.textContent === wrongWord)[0];
        const lit = !!nowChip
          && getComputedStyle(nowChip).backgroundColor !== wasBg;
        const said = !!nowChip
          && nowChip.getAttribute('aria-pressed') === 'true';
        const guessBtn = inside(sheet, 'Pour it');
        if (!guessBtn) return { why: 'the blind sheet offered no Pour it' };
        guessBtn.click();

        /* AND NOW THE REVEAL, with the verdict on it. */
        sheet = document.getElementById('modal');
        const revealed = sheet
          && sheet.textContent.indexOf(pours[0].name) >= 0;
        const marked = sheet && /\u2717|\u2713/.test(sheet.textContent);
        const log = inside(sheet, 'Log it');
        if (log) log.click();
        const after = rows().map(r => r.querySelector('.nm').textContent);
        const last = (S.history || [])[0] || {};

        /* AND THE NOTE THE SHEET PROMISES. Its closing sentence has always
           said nobody else sees your score OR YOUR NOTE, and for one build
           there was nowhere to write one - a missing control is not a bad
           mark, so all 347 layout checks passed over it. Driven as the real
           box and the real button: calling L.lineupSetNote would pass with
           no control drawn at all. */
        /* THE POURED GLASS, because on a lineup that ASKS, an unpoured
           blind slot opens the guess sheet instead - which is the whole
           ordering this step proves one assertion up. The note box lives
           on the reveal, where the whisky has a name to write about. */
        const row1 = rows()[0];
        if (!row1) return { why: 'no poured slot to write about' };
        row1.click();
        const nsheet = document.getElementById('modal');
        /* AND THE SCORE RUNGS HAVE TO LIGHT. This sheet was the one caller
           of scoreRow passing no redraw, so the rung somebody pressed kept
           data-on="false" and the answer never showed - the guess-chip
           fault one screen along, reported from a real pour. THE PAINT IS
           THE ASSERTION, and the chip is looked up again because the row
           may redraw: a held node is detached and its computed background
           is the empty string, which differs from every colour there is. */
        const rungs = () => Array.prototype.slice.call(
          (document.getElementById('modal') || document)
            .querySelectorAll('.chiprow.scale .chip'));
        const rung = rungs()[3];
        if (!rung) return { why: 'the glass sheet drew no score rungs' };
        const rungWord = rung.textContent;
        const rungWas = getComputedStyle(rung).backgroundColor;
        rung.click();
        const rung2 = rungs().filter(c => c.textContent === rungWord)[0];
        const rungLit = !!rung2
          && getComputedStyle(rung2).backgroundColor !== rungWas;
        const rungSaid = !!rung2
          && rung2.getAttribute('aria-pressed') === 'true';
        const box = nsheet && nsheet.querySelector('.notebox textarea');
        if (!box) return { why: 'the glass sheet offered no note box' };
        box.value = 'Sweet, short finish';
        const saveIt = inside(nsheet, 'Save note');
        if (!saveIt) return { why: 'the note box offered no Save note' };
        saveIt.click();

        /* AND THE DISK, not the screen: a redraw that never saved looks
           identical until the next load. */
        const disk = JSON.parse(localStorage.getItem('kb.lineupMine') || 'null');
        const slot2 = (disk && disk['walk:1'] && disk['walk:1']['0']) || {};
        return { before: before, after: after, name: pours[0].name,
                 rungLit: rungLit, rungSaid: rungSaid,
                 ln: last.ln || null, slot: last.slot,
                 marked: L.lineupTasted(S.lineupMine, 'walk:1', 0),
                 onDisk: !!(disk && disk['walk:1'] && disk['walk:1']['0']),
                 askedBlind: askedBlind, revealed: revealed,
                 /* NOT `marked`: this object already had one, and the
                    second spelling quietly replaced it - so "nothing
                    marked the slot drunk" was reading the reveal's tick
                    and L.lineupTasted was asserted by nothing. */
                 verdictMarked: marked, smallChips: small,
                 chipLit: lit, chipSaid: said,
                 blindRungs: blindRungs, blindScored: blindScored,
                 guessOnDisk: !!((disk && disk['walk:1']
                   && disk['walk:1']['0'] || {}).guess || null),
                 tally: L.lineupTally(Object.assign({ id: 'walk:1' }, rec),
                   S.lineupMine, S.catalog),
                 noteOnDisk: slot2.note || '',
                 /* AND THE ROW HAS TO SAY SO, or the note is a thing only
                    the person who wrote it can ever find again. */
                 rowSays: /noted/.test(
                   (rows()[0].querySelector('.st') || {}).textContent || ''),
                 /* THE GLASS POURED EARLIER KEEPS ITS OWN NIGHT. */
                 firstStillPoured: L.lineupTasted(S.lineupMine, 'walk:1', 0),
                 next: L.lineupNext(Object.assign({ id: 'walk:1' }, rec),
                   S.lineupMine) };
      } finally {
        closeModal();
        S.lineups = keep.lineups;
        S.lineupMine = keep.mine;
        S.history = keep.hist;
        POUR.where = keep.where;
        LINEUP.open = null;
        save_();
        renderPourWhere();
      }
    });
    if (out.why) failures.push('lineup: ' + out.why);
    else {
      const hid = out.before.filter(x => x === 'Hidden').length;
      if (hid !== 4) {
        failures.push('lineup: a blind lineup showed ' + (4 - hid)
          + ' of 4 names before anything was poured, so this proved nothing');
      }
      if (!out.rungLit) {
        failures.push('lineup: the score rung pressed on a poured glass is '
          + 'painted exactly like the ones not pressed, so what you said '
          + 'about the whisky does not show');
      }
      if (!out.rungSaid) {
        failures.push('lineup: the score rung pressed does not announce '
          + 'itself as pressed');
      }
      if (out.after[0] !== out.name) {
        failures.push('lineup: the glass poured still reads "'
          + out.after[0] + '" rather than its name');
      }
      if (out.after.filter(x => x === 'Hidden').length !== 3) {
        failures.push('lineup: pouring one glass revealed '
          + (4 - out.after.filter(x => x === 'Hidden').length)
          + ' of them \u2014 a day you have not drunk must stay hidden');
      }
      if (out.ln !== 'Walk Calendar' || out.slot !== 0) {
        failures.push('lineup: the pour logged does not name the lineup ('
          + out.ln + ', slot ' + out.slot + ')');
      }
      if (!out.marked) failures.push('lineup: nothing marked the slot drunk');
      if (!out.onDisk) {
        failures.push('lineup: the slot was marked in memory and not on the disk');
      }
      if (out.next !== 1) {
        failures.push('lineup: the next glass is ' + out.next
          + ' rather than the second');
      }
      if (!out.askedBlind) {
        failures.push('lineup: the blind sheet named the whisky before the '
          + 'guess \u2014 a guess made after the reveal is not a guess');
      }
      /* THE RATING IS ASKED ON THE BLIND SIDE. It was drawn on the reveal
         alone, so the first time anybody was asked what they made of a
         whisky its name was already on the screen. `askedBlind` above
         proves the sheet names nothing; these two prove the rungs are on
         it and that pressing one lands on the real bottling. */
      if (out.blindRungs !== 5) {
        failures.push('lineup: the blind sheet drew ' + out.blindRungs
          + ' score rung(s) rather than five \u2014 the rating is asked '
          + 'after the reveal, when the name is already on the screen');
      }
      if (!out.blindScored) {
        failures.push('lineup: a rung pressed before the reveal recorded '
          + 'nothing against the bottling');
      }
      if (out.smallChips) {
        failures.push('lineup: ' + out.smallChips + ' guess chip(s) under '
          + '44px, and nothing else measures a control inside a modal');
      }
      if (!out.revealed) {
        failures.push('lineup: pouring did not reveal the bottling');
      }
      if (!out.verdictMarked) {
        failures.push('lineup: the reveal did not say how close the guess was');
      }
      if (!out.chipLit) {
        failures.push('lineup: the guess chip you pressed is painted '
          + 'exactly like the ones you did not');
      }
      if (!out.chipSaid) {
        failures.push('lineup: the guess chip you pressed does not announce '
          + 'itself as pressed');
      }
      if (!out.guessOnDisk) {
        failures.push('lineup: the guess never reached the disk');
      }
      if (out.tally.of !== 1 || out.tally.right !== 0) {
        failures.push('lineup: a deliberately wrong type tallied '
          + out.tally.right + ' of ' + out.tally.of + ' rather than 0 of 1');
      }
      if (out.noteOnDisk !== 'Sweet, short finish') {
        failures.push('lineup: the note the sheet promises reached the disk as "'
          + out.noteOnDisk + '"');
      }
      if (!out.rowSays) {
        failures.push('lineup: nothing on the row says the glass has a note');
      }
      if (!out.firstStillPoured) {
        failures.push('lineup: writing a note unpoured the glass');
      }
    }
  }

  step('a lineup due shows on Home and its glasses open');
  /* SCREEN CODE, SO THE SUITE SEES NONE OF IT (rule 30). A card running
     said nothing on the first screen while its glasses piled up in Recent
     pours as rows that did NOTHING when tapped - a lineup glass is logged
     as an away pour, so it carries no catalogue key and the row's only
     action was to open a bottle that is not there. All 408 layout checks
     passed over both, correctly: a control nobody drew is not a bad mark. */
  {
    const out = await page.evaluate(() => {
      const keep = { lineups: S.lineups, mine: S.lineupMine,
        open: LINEUP.open, history: S.history.slice() };
      try {
        const rec = L.lineupNew({ title: 'Walk Due', days: 2, blind: true,
          ask: [], pours: [{ name: 'Due A' }, { name: 'Due B' }] });
        if (!rec) return { why: 'the engine would not build the lineup' };
        S.lineups = { 'walk:3': rec };
        S.lineupMine = {};
        renderHome();
        const home = document.getElementById('homeBody') || document;
        const cards = Array.prototype.slice.call(
          home.querySelectorAll('.sheet'));
        const card = cards.filter(c =>
          c.textContent.indexOf('Walk Due') >= 0)[0];
        if (!card) return { why: 'no card on Home for a lineup with a '
          + 'glass left', keep: keep };
        /* AND IT MUST NOT NAME THE WHISKY on a blind card: the thing that
           tells you a glass is waiting cannot be the thing that spoils it. */
        const spoiled = card.textContent.indexOf('Due A') >= 0;
        const go = Array.prototype.slice.call(card.querySelectorAll('button'))
          .filter(b => /Pour/.test(b.textContent))[0];
        if (!go) return { why: 'the Home card offered nothing to press',
          keep: keep };
        go.click();
        const opened = !!document.querySelector('.overlay.on');
        closeModal();

        /* AND A LOGGED GLASS OPENS THE GLASS IT WAS. */
        const e = L.lineupPour(Object.assign({ id: 'walk:3' }, rec), 0,
          S.catalog, S.bottles, null);
        if (!e) return { why: 'the engine would not log the glass',
          keep: keep };
        S.history.unshift(e);
        const hist = document.getElementById('homeHist')
          || document.getElementById('homeBody') || document;
        renderHome();
        const rows = Array.prototype.slice.call(
          document.querySelectorAll('#homeBody .recent .item'));
        const mine2 = rows.filter(r =>
          r.textContent.indexOf('Walk Due') >= 0)[0];
        if (!mine2) return { why: 'the glass is not in Recent pours',
          keep: keep };
        const dead = mine2.disabled;
        mine2.click();
        const glass = !!document.querySelector('.overlay.on');
        closeModal();

        /* A POUR OUT NAMING A BOTTLE ON THE SHELF OFFERS TO POUR IT, which
           is the whole of "a bottle is a bottle - the pour history is about
           what I poured, my bottle or otherwise". The key is null on such a
           row, so nothing drew the button for three builds running. A
           missing control is not a bad mark: only a press can see it. */
        const own = L.ownedProducts(S.catalog, S.bottles)
          .filter(p => L.pourable(p.k, S.bottles))[0];
        if (!own) return { why: 'no pourable bottle to name', keep: keep };
        S.history.unshift(L.logEntry('pour',
          { k: null, away: own.name }, L.todayISO()));
        renderHome();
        const owned = Array.prototype.slice.call(
          document.querySelectorAll('#homeBody .recent .item'))
          .filter(r => r.textContent.indexOf(own.name) >= 0)[0];
        const offers = owned ? !!owned.querySelector('.pourglass') : null;
        /* AND ONE MARK FOR AN OPINION, EVERYWHERE. The log row drew a bare
           digit where the shelf row and the bottle page drew five rungs,
           off a flag three of four callers set the same way. */
        const bare = Array.prototype.slice.call(
          document.querySelectorAll('#homeBody .favstar'))
          .filter(b => !b.classList.contains('stars')).length;

        /* AND A GLASS OF SOMETHING ON THE SHELF OPENS THE BOTTLE, like
           every other row in the list. It opened the CARD while the pour
           above it opened the bottle - one list answering a tap two ways.
           The glass above, which names nothing owned, still opens the card:
           that is the fallback, not the rule. */
        const g2 = L.logEntry('pour', { k: null, away: own.name },
          L.todayISO());
        g2.ln = rec.title;
        g2.slot = 0;
        S.history.unshift(g2);
        renderHome();
        const glassRow = Array.prototype.slice.call(
          document.querySelectorAll('#homeBody .recent .item'))
          .filter(r2 => r2.textContent.indexOf(own.name) >= 0)[0];
        let toBottle = null;
        if (glassRow) {
          glassRow.click();
          const det = document.getElementById('scr-detail');
          toBottle = !!(det && det.classList.contains('on'))
            && !document.querySelector('.overlay.on');
          closeModal();
          show('pour');
        }
        /* AND WITH NOTHING RUNNING THE TAB OPENS ON STARTING ANOTHER.
           The old fallback opened the newest card of ANY state, so
           finishing your only lineup left the tab opening for ever on a
           finished one with History lit - the tab announcing old news.
           Every slot is marked drunk here, which is the state no fixture
           in this project had. */
        let mine3 = {};
        L.lineupSlots(Object.assign({ id: 'walk:3' }, rec), null)
          .forEach((sl, n) => { mine3 = L.lineupMark(mine3, 'walk:3', n,
            { at: Date.now() }); });
        S.lineupMine = mine3;
        LINEUP.open = null;
        renderLineup();
        const lb = document.getElementById('lineupBody');
        const said = lb ? lb.textContent : '';
        const landed = said.indexOf('Photograph a card') >= 0;
        const onOld = said.indexOf('tasted') >= 0;
        const onRow = /History \(\d+\)/.test(said);
        const lit = Array.prototype.slice.call(
          (lb || document).querySelectorAll('.chip'))
          .filter(c => c.dataset.on === 'true').length;
        /* AND THE NEW-CARD MARK IS NOT ON THE ROW BESIDE THE CREATE
           STATE. It opens a sheet offering the same two buttons that
           state already draws, so there it is one control twice. */
        /* AND A FINISHED CARD OPENS WITHOUT TAKING THE PAGE AWAY. It was
           a chip and a modal, and selecting one put it in the body IN
           PLACE OF what you are drinking - so reading a record had no way
           back. The row above it must still be there afterwards, which is
           the whole of the fix and is not something any layout check can
           ask. */
        const pastRows = Array.prototype.slice.call(
          (lb || document).querySelectorAll('button.item'))
          .filter(b => /Open|Close/.test(b.textContent));
        let past = { rows: pastRows.length, opened: false, kept: false,
          closed: false };
        if (pastRows.length) {
          pastRows[0].click();
          const after = document.getElementById('lineupBody');
          past.opened = !!(after
            && after.querySelectorAll('.item.lncols').length);
          past.kept = (after ? after.textContent : '')
            .indexOf('Create a lineup') >= 0;
          const again = Array.prototype.slice.call(
            (after || document).querySelectorAll('button.item'))
            .filter(b => /Close/.test(b.textContent))[0];
          if (again) {
            again.click();
            const back = document.getElementById('lineupBody');
            past.closed = !(back
              && back.querySelectorAll('.item.lncols').length);
          }
        }
        const plus = Array.prototype.slice.call(
          (lb || document).querySelectorAll('.chip'))
          .filter(c => (c.getAttribute('aria-label') || c.title || '')
            .indexOf('Another lineup') >= 0).length;
        return { card: true, spoiled: spoiled, opened: opened,
          offers: offers, bare: bare, toBottle: toBottle,
          dead: dead, glass: glass, keep: keep, plus: plus, past: past,
          landed: landed, onOld: onOld, hist: onRow, lit: lit };
      } catch (e) { return { why: 'threw: ' + e.message, keep: keep }; }
    });
    await page.evaluate(k => {
      if (!k) return;
      S.lineups = k.lineups; S.lineupMine = k.mine; LINEUP.open = k.open;
      S.history = k.history;
      renderHome();
    }, out.keep || null);
    if (out.why) failures.push('lineup on Home: ' + out.why);
    else {
      if (out.spoiled) {
        failures.push('lineup on Home: the card names the whisky of a '
          + 'BLIND glass before it is poured');
      }
      if (!out.opened) {
        failures.push('lineup on Home: pressing the card opened nothing');
      }
      if (out.dead) {
        failures.push('lineup on Home: the glass in Recent pours is a dead '
          + 'button \u2014 a lineup pour has no bottle of yours to open');
      }
      if (!out.glass) {
        failures.push('lineup on Home: tapping the logged glass opened '
          + 'nothing');
      }
      if (out.offers === null) {
        failures.push('history row: a pour out naming a bottle on the '
          + 'shelf is not in Recent pours at all');
      } else if (!out.offers) {
        failures.push('history row: a pour out naming a bottle on the '
          + 'shelf offers no way to pour it');
      }
      if (out.bare) {
        failures.push('history row: ' + out.bare + ' score mark(s) drawn '
          + 'as a bare number where every other row draws the rungs');
      }
      if (out.toBottle === null) {
        failures.push('history row: the lineup glass naming a bottle on '
          + 'the shelf is not in the list');
      } else if (!out.toBottle) {
        failures.push('history row: a glass naming a bottle on the shelf '
          + 'does not open that bottle \u2014 the row beside it does');
      }
      if (!out.landed) {
        failures.push('lineup tab: with nothing running it does not open '
          + 'on starting another');
      }
      if (out.onOld) {
        failures.push('lineup tab: with nothing running it opened on a '
          + 'FINISHED card \u2014 History is a place you go, not one you '
          + 'land on');
      }
      if (!out.hist) {
        failures.push('lineup tab: the finished cards are not on the row');
      }
      if (out.lit) {
        failures.push('lineup tab: ' + out.lit + ' chip(s) marked while '
          + 'nothing is running');
      }
      if (!out.past.rows) {
        failures.push('lineup history: no finished card is listed down the '
          + 'page');
      } else {
        if (!out.past.opened) {
          failures.push('lineup history: opening a finished card drew none '
            + 'of its glasses');
        }
        if (!out.past.kept) {
          failures.push('lineup history: opening a finished card took the '
            + 'page above it away \u2014 there is no way back');
        }
        if (!out.past.closed) {
          failures.push('lineup history: an opened card does not close '
            + 'again');
        }
      }
      if (out.plus) {
        failures.push('lineup tab: the new-card mark is on the row beside '
          + 'the create state, which already draws both ways in');
      }
    }
  }

  step('a lineup can be edited and put down');
  /* THE WHOLE OF IT IS SCREEN CODE AND THE SUITE CAN SEE NONE OF IT (rule
     30): the two controls, the sheet opening on a record that exists, the
     write back to the SAME id. A lineup had ONE write site and no door to
     change or remove it, so a card a machine had misread was permanent -
     and a missing control is not a bad mark, so all 348 layout checks
     passed over it. */
  {
    const out = await page.evaluate(() => {
      const keep = { lineups: S.lineups, mine: S.lineupMine,
        open: LINEUP.open, where: POUR.where };
      try {
        const rec = L.lineupNew({ title: 'Walk Edit', days: 3, blind: false,
          ask: [], pours: [{ name: 'Walk A' }, { name: 'Walk B' },
            { name: 'Walk C' }] });
        if (!rec) return { why: 'the engine would not build the lineup' };
        S.lineups = { 'walk:2': rec };
        /* A GLASS ALREADY DRUNK, at the slot the edit MOVES - which is the
           half that cannot be proved on an untouched lineup. */
        S.lineupMine = L.lineupMark({}, 'walk:2', 2, 1700000000000);
        LINEUP.open = 'walk:2';
        show('scr-pour');
        renderPourWhere();
        const tab = Array.prototype.slice.call(
          document.querySelectorAll('#pourWhere .chip'))
          .filter(c => (c.title || c.textContent).trim() === 'Lineup')[0];
        if (!tab) return { why: 'no Lineup tab on the pour screen' };
        tab.click();
        const panel = document.getElementById('lineupBody');
        if (!panel || panel.hidden) {
          return { why: 'the tab did not open the panel' };
        }
        /* SCOPED TO THE PANEL: every pour panel stays in the DOM when
           hidden, so a document-wide search presses somebody else's
           button. */
        const inPanel = w => Array.prototype.slice.call(
          panel.querySelectorAll('button'))
          .filter(b => b.textContent.trim() === w)[0];
        const ed = inPanel('Edit the card');
        if (!ed) return { why: 'no Edit the card on a lineup I built' };
        ed.click();
        const m = document.getElementById('modal');
        /* BY TYPE, not by class: the card's own rows carry number
           fields of the same class above this one, so `input.field`
           finds one of those and the step fails on its own driving. */
        const ti = m && m.querySelector('input[type=text].field');
        const ta = m && m.querySelector('textarea.field');
        if (!ti || !ta) return { why: 'Edit the card opened no sheet' };
        const titleShown = ti.value;
        const cardShown = ta.value;
        /* THE CARD REORDERED, which is what moves a slot - and THREE rows
           go in because the \u00d7 below takes one off and a lineup of one
           bottling is refused, correctly, so a two-row card here would make
           the save fail and read as the edit not taking. */
        ta.value = 'Walk C\nWalk A\nWalk B';
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        /* AND THE VALUES, not only the names. A card read from a
           photograph gets a figure wrong, and a blind guess is graded
           against these - so a value nobody can correct marks somebody
           wrong on a glass they called right. */
        const vrow = m.querySelectorAll('.instrow')[0];
        const vsel = vrow && vrow.querySelector('select');
        const vnum = vrow && vrow.querySelectorAll('input[type=number]')[0];
        if (!vsel || !vnum) {
          return { why: 'the sheet draws no type or proof field for a '
            + 'bottling on the card' };
        }
        const typeOpts = vsel.options.length;
        vsel.value = 'irish';
        vsel.dispatchEvent(new Event('change', { bubbles: true }));
        vnum.value = '92';
        vnum.dispatchEvent(new Event('input', { bubbles: true }));
        /* THE X ON THE LINE ITSELF ("I needed to delete a row and it was
           not obvious - editing the upper list was odd, I expected to be
           able to X a line in the lineup itself"). PRESSED, not called: a
           control nobody can reach is a control that does not exist (rule
           30), and the textarea above has to follow or the row comes
           straight back on the next keystroke.

           THE LAST ROW GOES, not the one just typed into, so the same
           press proves the drop AND that it leaves the other rows' facts
           alone. */
        const rowsBefore = m.querySelectorAll('.instrow').length;
        const xs = Array.prototype.slice.call(
          m.querySelectorAll('.instrow button[aria-label]'))
          .filter(b => /^Take .* off the card$/.test(b.getAttribute('aria-label')));
        if (xs.length !== rowsBefore) {
          return { why: 'the sheet draws ' + xs.length + ' ways to take a '
            + 'line off ' + rowsBefore + ' rows' };
        }
        xs[xs.length - 1].click();
        const rowsAfter = m.querySelectorAll('.instrow').length;
        const cardAfterX = ta.value;
        const keptRow = m.querySelectorAll('.instrow')[0];
        const keptProof = keptRow
          && keptRow.querySelectorAll('input[type=number]')[0].value;
        /* WHAT THE PHOTOGRAPH GOT, field by field: a blank Price box reads
           as the app having failed and is as often the card. */
        /* TOLD FROM THE COUNT LINE ABOVE IT, which also says "read from
           the card" and matched a looser test first - the harness's own
           driving, read as the app's fault. */
        const tally = Array.prototype.slice.call(m.querySelectorAll('.src'))
          .map(e => e.textContent.trim())
          .filter(t => /^on the card:/.test(t))[0] || '';
        const save = Array.prototype.slice.call(m.querySelectorAll('button'))
          .filter(b => b.textContent.trim() === 'Save it')[0];
        if (!save) return { why: 'the sheet offers no Save it' };
        save.click();
        const ids = Object.keys(S.lineups);
        const now = S.lineups['walk:2'] || {};
        const moved = L.lineupTasted(S.lineupMine, 'walk:2', 0);
        const oldSlot = L.lineupTasted(S.lineupMine, 'walk:2', 2);
        /* AND PUTTING IT DOWN. */
        renderLineup();
        const rm = inPanel('Start over');
        if (!rm) return { why: 'no Start over on a lineup I built' };
        rm.click();
        const asked = !!document.querySelector('.overlay.on');
        const yes = Array.prototype.slice.call(
          (document.getElementById('modal') || document)
            .querySelectorAll('button'))
          .filter(b => b.textContent.trim() === 'Yes, put it down')[0];
        if (!yes) return { why: 'Start over did not ask before destroying it' };
        yes.click();
        const left = lineupsAll().filter(r => r.id === 'walk:2').length;
        const stamped = !!(S.lineups['walk:2'] || {}).off;
        const stillThere = 'walk:2' in (S.lineups || {});
        const first = ((now.pours || [])[0] || {});
        return { titleShown: titleShown, cardShown: cardShown,
                 ids: ids.length, names: (now.pours || []).map(p => p.name),
                 moved: moved, oldSlot: oldSlot, asked: asked,
                 left: left, stamped: stamped, stillThere: stillThere,
                 typeOpts: typeOpts,
                 rowsBefore: rowsBefore, rowsAfter: rowsAfter,
                 cardAfterX: cardAfterX, keptProof: keptProof, tally: tally,
                 setType: first.sub, setProof: first.proof };
      } finally {
        closeModal();
        S.lineups = keep.lineups;
        S.lineupMine = keep.mine;
        LINEUP.open = keep.open;
        POUR.where = keep.where;
        save_();
        renderPourWhere();
      }
    });
    if (out.why) failures.push('lineup edit: ' + out.why);
    else {
      if (out.titleShown !== 'Walk Edit') {
        failures.push('lineup edit: the sheet opened showing the title as "'
          + out.titleShown + '" rather than the one the lineup has');
      }
      if (out.cardShown.indexOf('Walk A') < 0) {
        failures.push('lineup edit: the sheet opened without the card in it');
      }
      if (out.ids !== 1) {
        failures.push('lineup edit: saving made a second lineup rather than '
          + 'rewriting the one being edited (' + out.ids + ' now)');
      }
      if (out.typeOpts < 5) {
        failures.push('lineup edit: the type field offers only '
          + out.typeOpts + ' choices, so it is not the app\u2019s own '
          + 'vocabulary');
      }
      if (out.setType !== 'irish') {
        failures.push('lineup edit: the type picked on a card row did not '
          + 'reach the lineup (it reads ' + JSON.stringify(out.setType)
          + '), so a guess is still graded against what the card said');
      }
      if (out.setProof !== 92) {
        failures.push('lineup edit: the proof typed on a card row did not '
          + 'reach the lineup (it reads ' + JSON.stringify(out.setProof)
          + ')');
      }
      /* THE X TOOK WALK B OFF, so the two reordered rows are what saves. */
      if (String(out.names) !== 'Walk C,Walk A') {
        failures.push('lineup edit: the card saved as ' + out.names);
      }
      if (out.rowsAfter !== out.rowsBefore - 1) {
        failures.push('lineup edit: the \u00d7 on a line left '
          + out.rowsAfter + ' rows of ' + out.rowsBefore
          + ' \u2014 nothing came off the card');
      }
      /* THE TEXTAREA IS THE CARD and is read back on every keystroke, so a
         row dropped without rewriting it comes straight back. */
      if (/Walk B/.test(out.cardAfterX)) {
        failures.push('lineup edit: the \u00d7 left the line in the box '
          + 'above ('+ JSON.stringify(out.cardAfterX) + '), so it comes '
          + 'back on the next keystroke');
      }
      if (out.keptProof !== '92') {
        failures.push('lineup edit: taking one line off the card lost '
          + 'another line\u2019s proof (it reads '
          + JSON.stringify(out.keptProof) + ')');
      }
      /* A BLANK PRICE BOX READS AS THE APP HAVING FAILED and is as often
         the card, which prints no price on most calendars ("the price
         still did not read from the image"). Only the count tells the two
         apart. */
      if (!/price on 0/.test(out.tally)) {
        failures.push('lineup edit: the sheet does not say what the card '
          + 'was read for \u2014 it says ' + JSON.stringify(out.tally)
          + ', so a blank Price box says nothing about why');
      }
      if (!out.moved) {
        failures.push('lineup edit: the glass already drunk did not move '
          + 'with its bottling, so it now points at a different whisky');
      }
      if (out.oldSlot) {
        failures.push('lineup edit: the glass is recorded at its old slot '
          + 'as well, so it is drunk twice');
      }
      if (!out.asked) {
        failures.push('lineup edit: Start over destroyed it without asking');
      }
      if (out.left) {
        failures.push('lineup edit: after Start over the lineup is still '
          + 'on the list');
      }
      if (!out.stamped || !out.stillThere) {
        failures.push('lineup edit: Start over removed the key rather than '
          + 'stamping it, so the other device merges it straight back');
      }
    }
  }

  step('arriving at a screen puts you at the top of it');
  /* "Clocking a distillery on the map needs the page to scroll up to the
     list." The active screen is the only thing that scrolls, so show()'s
     window.scrollTo(0, 0) moved nothing and every arrival landed where
     that screen had been left. Screen code, which the suite cannot see
     (rule 30) - and both halves matter, because resetting on the way BACK
     would throw away your place in the shelf. */
  {
    const out = await page.evaluate(() => {
      const sh = document.getElementById('scr-shelf');
      if (!sh) return { no: 'no shelf screen' };
      show('shelf');
      sh.scrollTop = 400;
      const parked = sh.scrollTop;
      /* A SCREEN THAT CANNOT SCROLL PROVES NOTHING. If the shelf is short
         enough that 400 clamps to 0, the reset below is satisfied by the
         starting state and the check is vacuous. */
      if (!parked) return { vacuous: true };
      goTo('home');
      goTo('shelf');
      const after = sh.scrollTop;
      sh.scrollTop = 400;
      show('shelf', true);
      return { parked: parked, after: after, onReturn: sh.scrollTop };
    });
    if (out.no) {
      failures.push('scroll: ' + out.no);
    } else if (out.vacuous) {
      failures.push('scroll: the shelf does not scroll here, so this '
        + 'proves nothing');
    } else {
      if (out.after !== 0) {
        failures.push('scroll: arriving at the shelf left it '
          + out.after + 'px down, where it had been parked at '
          + out.parked);
      }
      if (out.onReturn === 0) {
        failures.push('scroll: coming BACK to the shelf threw away your '
          + 'place in the list');
      }
      if (out.after === 0 && out.onReturn !== 0) {
        process.stdout.write('  \u2713 forward lands at the top, back keeps '
          + 'your place\n');
      }
    }
  }

  step('a bar with no box is never measured');
  /* 22 log lines, on iPhone and Android, last two days ago: the nav is
     display:none under body.typing, getBoundingClientRect answers zeros for
     an element with no box, and navSelfHeal read that as "no box after three
     frames" - a fault logged for the app doing what it was built to do.
     Screen code the suite cannot see (rule 30).

     TWO HALVES, BECAUSE THE PRODUCTION TRIGGER AND THE BEHAVIOUR ARE
     DIFFERENT CLAIMS. That typing takes the bar out of the layout is a CSS
     rule, read here from the stylesheet; that a boxless bar is never
     measured is behaviour, driven by giving the bar no box. Holding the real
     class instead cost four runs and graded nothing: it is toggled from
     whether a field holds focus and the app clears it again within a frame,
     and show() does not redraw, so no screen this step could reach had a
     field to focus.

     THE COUNTER IS THE ASSERTION, not the log line. With the guard the
     function returns before it waits at all, so NAV_WAITS stays 0; without
     it the chain climbs to 4 and logs on the way. Watching the log passed on
     the mutant twice - the line fires at NAV_WAITS === 3 and nowhere else,
     so any state that had already waited three frames silenced it. Both
     early returns above the wait leave the counter at 0 too, which is a
     vacuous pass wearing the right number, so the step names them. */
  {
    const out = await page.evaluate(async () => {
      const waits = n => new Promise(r => {
        let i = 0;
        const t = () => (++i >= n ? r() : requestAnimationFrame(t));
        requestAnimationFrame(t);
      });
      const nav = document.querySelector('nav');
      if (!nav) return { no: 'there is no nav element' };
      let rule = '';
      for (const sh of document.styleSheets) {
        let rs = [];
        try { rs = sh.cssRules || []; } catch (e) { continue; }
        for (const cr of rs) {
          if (cr.selectorText && /body\.typing\s+nav/.test(cr.selectorText)) {
            rule = cr.style.display;
          }
        }
      }
      const m = appHeightNow();
      const r = { rule: rule, vh: m.h, keyboard: !!m.keyboard,
        drawn: nav.getClientRects().length };
      NAV_WAITS = 0;
      r.reset = NAV_WAITS;
      nav.style.display = 'none';
      r.hidden = nav.getClientRects().length === 0;
      navSelfHeal();
      await waits(8);
      r.waited = NAV_WAITS;
      nav.style.display = '';
      await waits(2);
      r.height = nav.getBoundingClientRect().height;
      return r;
    });
    const why = out.no ? out.no
      : out.rule !== 'none' ? 'no stylesheet rule hides nav under '
        + 'body.typing, so the state this guards cannot arise'
        : out.reset !== 0 ? 'NAV_WAITS will not reset, so nothing can be driven'
          : !out.drawn ? 'the bar had no box to begin with'
            : !out.hidden ? 'the bar kept its box when hidden'
              : out.vh < 200 ? 'the viewport is ' + out.vh + 'px, under the '
                + '200 navSelfHeal refuses to act on'
                : out.keyboard ? 'the keyboard guard is already returning'
                  : out.height < 10 ? 'the bar never got its box back'
                    : null;
    if (why) {
      failures.push('nav: vacuous \u2014 ' + why);
    } else if (out.waited) {
      failures.push('nav: a bar with no box was measured anyway \u2014 '
        + 'navSelfHeal waited ' + out.waited + ' frame(s) on it');
    } else {
      process.stdout.write('  \u2713 typing hides the bar, and a bar with no '
        + 'box is never measured (' + Math.round(out.height) + 'px back)\n');
    }
  }

  step('a fresh library read beats the cached copy');
  /* Two readers hold one library: fbSyncCatalog fills S.base from the live
     read, and withLibrary fills LIB.products from a localStorage cache it
     re-fetches lazily, once a session. rebuildCatalog overlays LIB.products
     ON TOP of S.base, so the cache won - a price corrected in the library
     went on reading the old figure on the bottle page, and clearing the
     field made it permanent, since a blank reads as nothing said and hands
     the row back to the overlay. Screen code, which the suite cannot see
     (rule 30). */
  {
    const out = await page.evaluate(() => {
      const name = Object.keys(S.catalog || {})
        .filter(k => (S.catalog[k] || {}).name)[0];
      if (!name) return { no: 'no catalogue row to work with' };
      const key = L.libKey(name);
      const stale = { name: name, msrp: 7999 };
      const fresh = { name: name, msrp: 79.99 };
      /* The device starts holding the stale copy, which is the state a
         cache written before a correction leaves it in. */
      LIB.products = { [key]: stale };
      S.base = Object.assign({}, S.base);
      S.base[name] = Object.assign({}, S.base[name], fresh, { k: name });
      delete (S.edits[name] || {}).msrp;
      rebuildCatalog();
      const before = (S.catalog[name] || {}).msrp;
      holdLibrary({ [key]: fresh }, 0);
      rebuildCatalog();
      return { before: before, after: (S.catalog[name] || {}).msrp,
        held: (LIB.products[key] || {}).msrp, name: name };
    });
    if (out.no) {
      failures.push('library: ' + out.no);
    } else if (out.before !== 7999) {
      failures.push('library: the stale copy did not reach the catalogue, '
        + 'so this proves nothing (read ' + out.before + ')');
    } else {
      if (out.held !== 79.99) {
        failures.push('library: the fresh read did not replace what the '
          + 'device holds (' + out.held + ')');
      }
      if (out.after !== 79.99) {
        failures.push('library: after a fresh read ' + out.name
          + ' still prices at ' + out.after + ', where the library says 79.99');
      }
      if (out.held === 79.99 && out.after === 79.99) {
        process.stdout.write('  \u2713 a corrected price reaches the bottle '
          + 'page\n');
      }
    }
  }

  step('a stored null does not become the state');
  /* typeof null is 'object', so a stored null passed every test in load()
     and replaced an object default with nothing - leaving the next reader
     to throw on a field of it. The suite cannot see load(), which is screen
     code, so this is the only check that can. */
  {
    const out = await page.evaluate(() => {
      const before = localStorage.getItem('kb.guide');
      localStorage.setItem('kb.guide', 'null');
      load();
      const kind = S.guide === null ? 'null'
        : (S.guide && Array.isArray(S.guide.thread)) ? 'a conversation'
        : 'something else';
      const dropped = (typeof DISCARDED !== 'undefined'
        && DISCARDED.indexOf('guide') >= 0);
      if (before === null) localStorage.removeItem('kb.guide');
      else localStorage.setItem('kb.guide', before);
      load();
      return { kind: kind, dropped: dropped };
    });
    if (out.kind !== 'a conversation') {
      failures.push('a stored null became ' + out.kind);
    }
    if (!out.dropped) {
      failures.push('a stored null was taken rather than discarded');
    }
  }

  step('who shared with you survives a reload');
  /* THE ONLY EVIDENCE THAT AN EMPTY WHO-SHARES-WITH-ME ANSWER IS A FAILED
     READ. L.shareUnknown reads S.buddySeen and nothing else, so if that
     memory does not survive the page the first empty answer after a reload
     is taken as fact and every buddy is drawn RED - a claim about a person
     made with no evidence. It was in no key list at all, so rememberBuddies
     computed it, called save_, and save_ wrote every key but that one. A
     warm app never showed it; a new build is the one thing that reloads an
     installed app, which is exactly when it was reported.

     save_ and load_ are screen code the suite cannot see (rule 30), so this
     is the only check that can ask the DISK rather than the engine. */
  {
    const out = await page.evaluate(() => {
      const before = localStorage.getItem('kb.buddySeen');
      const was = S.buddySeen;
      S.buddySeen = { u1: 'Nik', u2: 'Tyson' };
      save_();
      const onDisk = localStorage.getItem('kb.buddySeen');
      /* A FRESH PAGE HAS NOTHING IN MEMORY, so emptying it is what makes
         this a test of the disk and not of the object still sitting here. */
      S.buddySeen = {};
      load();
      const back = Object.keys(S.buddySeen || {});
      /* AND THE RULE THE MEMORY EXISTS FOR, asked with it restored: an empty
         answer where somebody is remembered must read as a read that did
         not land. */
      const unknown = L.shareUnknown([], S.buddySeen);
      S.buddySeen = was;
      if (before === null) localStorage.removeItem('kb.buddySeen');
      else localStorage.setItem('kb.buddySeen', before);
      load();
      return { onDisk: onDisk, back: back, unknown: unknown };
    });
    if (out.onDisk === null) {
      failures.push('save_ wrote nothing to kb.buddySeen - who shared with '
        + 'you is computed and then lost, so the first empty read after a '
        + 'reload is drawn as nobody sharing');
    }
    if (out.back.length !== 2) {
      failures.push('who shared with you came back as '
        + out.back.length + ' of 2 after a reload');
    }
    if (out.unknown !== true) {
      failures.push('an empty answer with two buddies remembered did not '
        + 'read as a read that has not landed');
    }
  }

  step('a turn of conversation leaves the box alone');
  {
    /* FULL HEIGHT, which is the condition the fault needs. The app holds its
       own height against a keyboard on purpose, so the thread box stays as
       tall as the phone while what you can SEE is the bottom half of it - and
       a short thread sitting at the top of that box is a screen of nothing.
       Shrinking the viewport to emulate the keyboard was tried first and
       hid the fault, because it shrinks the box along with the screen. */
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(80);
    const r = await page.evaluate(() => {
      S.guideOn = true;
      try { showGuideTab(); } catch (e) {}
      show('guide');
      S.guide = L.guideFresh();
      try { setAppHeight(); } catch (e) {}
      renderGuide();
      const before = document.getElementById('guideSay');
      if (!before) return { missing: true };
      before.focus();
      const took = document.activeElement === before;
      /* BEFORE ANYTHING IS ASKED: two bubbles in half a phone is the case
         that strands. */
      const bare = (() => {
        const bs = [...document.querySelectorAll('.bubble')];
        const chips = document.getElementById('guideChips');
        if (!bs.length || !chips) return 9999;
        return Math.round(chips.getBoundingClientRect().top
          - bs[bs.length - 1].getBoundingClientRect().bottom);
      })();
      /* One turn, exactly as pressing Say does it. */
      cooperHears('what is peat?');
      const after = document.getElementById('guideSay');
      const ask = document.getElementById('guideAsk');
      const scr = document.getElementById('scr-guide');
      /* AND WHERE THE BOX ENDS UP, with a short thread and a long one. Both
         of BZ's screenshots were of a box in the wrong place and each looked
         reasonable on its own terms: adrift in the middle of an empty screen
         with two bubbles, and lying across the words with twenty. */
      const th = document.getElementById('guideThread');
      const nav = document.querySelector('nav');
      const place = () => {
        const a = ask.getBoundingClientRect();
        const n = nav.getBoundingClientRect();
        return {
          gap: Math.round(n.top - a.bottom),
          over: [...document.querySelectorAll('.bubble')].filter(x => {
            const r2 = x.getBoundingClientRect();
            return r2.bottom > a.top + 1 && r2.top < a.bottom - 1;
          }).length
        };
      };
      const short = place();
      /* AND WHERE THE WORDS ARE, not only the box. The newest line belongs
         against what comes under it, whether two things have been said or two
         hundred - a chat hugs the bottom. */
      const hug = () => {
        const bs = [...document.querySelectorAll('.bubble')];
        const chips = document.getElementById('guideChips');
        if (!bs.length || !chips) return 9999;
        return Math.round(chips.getBoundingClientRect().top
          - bs[bs.length - 1].getBoundingClientRect().bottom);
      };

      for (let i = 0; i < 16; i++) {
        cooperSay('A long line about casks and what the wood gives back to a '
          + 'spirit over a dozen years, number ' + i + '.');
      }
      renderGuide();
      const long = place();
      const longHug = hug();
      const out = {
        shortHug: bare,
        longHug: longHug,
        took: took,
        same: before === after,
        kept: document.activeElement === after,
        boxes: document.querySelectorAll('#guideBody input').length,
        short: short,
        long: long,
        atFoot: th
          ? th.scrollTop + th.clientHeight >= th.scrollHeight - 2 : false,
        threadScrolls: th ? th.scrollHeight > th.clientHeight + 1 : false
      };
      S.guideOn = false;
      try { showGuideTab(); } catch (e) {}
      return out;
    });
    if (r.missing) {
      failures.push('guide: there is no box to type into');
    } else {
      if (!r.took) failures.push('guide: the box would not take focus');
      if (!r.same) {
        failures.push('guide: a turn replaced the box, which drops the '
          + 'keyboard and raises it again');
      }
      if (!r.kept) failures.push('guide: focus was lost when he answered');
      if (r.boxes !== 1) {
        failures.push('guide: ' + r.boxes + ' boxes on the screen, not 1');
      }
      [['a short thread', r.short], ['a long thread', r.long]]
        .forEach(([what, p]) => {
          if (!p) return;
          /* Above the bar with nothing between them. A few pixels of rounding
             either way is a layout, not a fault; sixteen is a gap. */
          if (p.gap > 16) {
            failures.push('guide: with ' + what + ' the box floats ' + p.gap
              + 'px above the bar, leaving dead screen under it');
          }
          if (p.gap < -2) {
            failures.push('guide: with ' + what + ' the box is ' + (-p.gap)
              + 'px under the bar');
          }
          if (p.over) {
            failures.push('guide: with ' + what + ' the box lies across '
              + p.over + ' of the words');
          }
        });
      /* Eight or ten pixels is a gap between bubbles; a hundred is a screen
         of nothing, which is what BZ was sent a picture of. */
      [['a bare thread', r.shortHug], ['a long thread', r.longHug]]
        .forEach(([what, h]) => {
          if (h > 40) {
            failures.push('guide: with ' + what + ' the newest line is ' + h
              + 'px above what comes under it, so the talk is stranded at the '
              + 'top of the screen');
          }
        });
      if (!r.threadScrolls) {
        failures.push('guide: a thread of eighteen lines does not scroll, so '
          + 'the screen must be scrolling instead');
      }
      if (!r.atFoot) failures.push('guide: the newest line is not in view');
    }
  }

  /* ASKING HIM SOMETHING, three ways, with the service stubbed. It is never
     called for real: there is no key in the gate, a check that spends money
     every run gets switched off, and prose cannot be asserted. The wiring
     round it can, and that is where the faults live. */
  step('Cooper can read the log, lineups and all');
  /* "Cooper should understand this part of the history too." Every tool he
     had read the SHELF - what somebody owns - so the log had no door at all.
     guideOpen is screen code the suite cannot see (rule 30), and a tool
     declared but not dispatched comes back refused rather than throwing, so
     only a press can tell a wired door from a named one. */
  {
    const out = await page.evaluate(() => {
      S.lineups = Object.assign({}, S.lineups, {
        wk1: { id: 'wk1', title: 'Walk Calendar', days: 6, start: '2026-12-01',
               pours: [{ name: 'One' }, { name: 'Two' }, { name: 'Three' }] } });
      S.lineupMine = Object.assign({}, S.lineupMine,
        { wk1: { 0: { at: '2026-12-02' } } });
      const rec = guideOpen('read_their_history', { quality: 'recent' });
      const lin = guideOpen('read_their_history', { quality: 'lineups' });
      const bad = guideOpen('read_their_history', { quality: 'nonsense' });
      const names = L.GUIDE_TOOLS.map(t => t.name);
      return { rec: rec, lin: lin, bad: bad, names: names };
    });
    if (out.names.indexOf('read_their_history') < 0) {
      failures.push('guide: the history door is not among his tools');
    }
    if (out.rec && out.rec.refused) {
      failures.push('guide: the history door is named but not wired ('
        + out.rec.refused + ')');
    } else if (!out.rec || out.rec.of !== 'recent') {
      failures.push('guide: asking for the log answered '
        + JSON.stringify(out.rec));
    }
    const run = (out.lin && out.lin.running) || [];
    const mine = run.filter(x => x.title === 'Walk Calendar')[0];
    if (!mine) {
      failures.push('guide: a card being tasted is not among the ones he '
        + 'can see (' + run.map(x => x.title).join(',') + ')');
    } else {
      if (mine.tasted !== 1 || mine.left !== 2) {
        failures.push('guide: he reads the card as ' + mine.tasted
          + ' drunk and ' + mine.left + ' left, where it is 1 and 2');
      }
      /* THE SHAPE IN WORDS, so he needs none of this app's vocabulary -
         and a calendar must not be read as a change of taste. */
      if (!/calendar/.test(mine.is || '')) {
        failures.push('guide: the card does not say what kind it is');
      }
    }
    if (!out.bad || !out.bad.refused) {
      failures.push('guide: a quality he invented was answered rather than '
        + 'refused');
    }
    process.stdout.write('  \u2713 he can read the log and the cards in it\n');
  }

  step('Cooper answers, opens a door, or falls back');
  {
    await page.setViewportSize({ width: 390, height: 844 });
    const r = await page.evaluate(async () => {
      S.guideOn = true;
      try { showGuideTab(); } catch (e) {}
      show('guide');
      const out = {};
      const real = window.postWithRetry;
      const reply = o => new Response(JSON.stringify(o),
        { status: 200, headers: { 'content-type': 'application/json' } });
      const wait = () => new Promise(f => setTimeout(f, 350));

      /* 1. He answers. */
      /* AND WHAT HE HAS ALREADY BEEN PAID TO ANSWER, or the next case is
         answered from the last one: with the cache warm the mark never
         appears (nothing is thought about) and the fallback case passes on a
         REMEMBERED answer rather than a fresh reading (2026-09-28). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      window.postWithRetry = () => Promise.resolve(reply({ said: 'Aye, peat.' }));
      cooperHears('what is peat?');
      await wait();
      out.answered = (S.guide.thread || []).slice(-1)[0].text;

      /* 2. He asks for a door, and the APP opens it. */
      /* AND WHAT HE HAS ALREADY BEEN PAID TO ANSWER, or the next case is
         answered from the last one: with the cache warm the mark never
         appears (nothing is thought about) and the fallback case passes on a
         REMEMBERED answer rather than a fresh reading (2026-09-28). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      let calls = 0, sentBack = null;
      window.postWithRetry = (url, body) => {
        calls++;
        if (calls === 1) {
          return Promise.resolve(reply({
            said: '', blocks: [{ type: 'tool_use', id: 't1',
              name: 'read_their_shelf', input: { quality: 'count' } }],
            tool: { id: 't1', name: 'read_their_shelf',
              input: { quality: 'count' } } }));
        }
        sentBack = body;
        return Promise.resolve(reply({ said: 'You have a fair few.' }));
      };
      cooperHears('how many do I have?');
      await wait();
      out.rounds = calls;
      out.afterDoor = (S.guide.thread || []).slice(-1)[0].text;
      /* The door's answer went back, and it is the APP's own count. */
      out.doorAnswered = /tool_result/.test(String(sentBack || ''))
        && /whiskies/.test(String(sentBack || ''));

      /* 2bb. THE BOOK GOES UP ONCE. It is a hundred kilobytes and it never
         changes, so the second call of a turn carries its name instead -
         and a service that has lost it must be able to ask for it back, or
         the conversation simply stops working one day. */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      const sent = [];
      let asked = 0;
      window.postWithRetry = (url, body) => {
        sent.push(String(body || '').length);
        asked++;
        /* The first time, pretend the service has lost it. */
        if (asked === 1) return Promise.resolve(reply({ needBook: true }));
        return Promise.resolve(reply({ said: 'Aye.' }));
      };
      cooperHears('what is peat and why does it matter?');
      await wait();
      out.bookCalls = sent.length;
      out.bookBig = sent.filter(n => n > 50000).length;
      out.bookSmall = sent.filter(n => n < 50000).length;

      /* And now it is known to be there: the next question sends the name. */
      asked = 0;
      const after = [];
      window.postWithRetry = (url, body) => {
        after.push(String(body || '').length);
        return Promise.resolve(reply({ said: 'Aye, again.' }));
      };
      cooperHears('and what about sherry casks in particular?');
      await wait();
      out.nextSend = after[0] || 0;

      /* 2c. A DOOR THAT ANSWERS LATER. Two of the five ask the service and
         hand back a promise rather than a value, which is a different path
         through guideRound - and one that would otherwise reach the model as
         "[object Promise]" and be answered from without complaint. */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      let slowCalls = 0, slowBack = null;
      window.postWithRetry = (url, body) => {
        slowCalls++;
        if (slowCalls === 1) {
          return Promise.resolve(reply({
            said: '', blocks: [{ type: 'tool_use', id: 't2',
              name: 'suggest_a_bottle', input: { gap: 'a peated Speyside' } }],
            tool: { id: 't2', name: 'suggest_a_bottle',
              input: { gap: 'a peated Speyside' } } }));
        }
        /* The door's own call to the service, then his answer. */
        if (slowCalls === 2) {
          return new Promise(f => setTimeout(() =>
            /* THE SHAPE THE SERVICE REALLY ANSWERS, which is what the
               Shop tab's reader expects: a name alone is not a suggestion,
               it needs somewhere it came from. Stubbing the old shape is
               how a door came back empty for BZ on 2026-09-29. */
            f(reply({ bottles: [{ name: 'Benriach Smoky Ten',
              distillery: 'Benriach', proof: 92, price_usd: 55,
              source: 'benriach.com', confident: true, find: 'shelf',
              why: 'a peated Speyside' }] })), 60));
        }
        slowBack = body;
        return Promise.resolve(reply({ said: 'Try the Benriach.' }));
      };
      cooperHears('what should I buy next?');
      await new Promise(f => setTimeout(f, 700));
      out.slowRounds = slowCalls;
      out.slowAnswer = ((S.guide.thread || []).slice(-1)[0] || {}).text || '';
      out.slowCarried = /Benriach Smoky Ten/.test(String(slowBack || ''))
        && !/\[object Promise\]/.test(String(slowBack || ''));

      /* 2b. AND THE MARK MOVES WHILE HE IS AWAY (BZ, 2026-09-28: "those
         dots need motion"). An answer takes seconds and this is the only
         thing on screen for all of them; a still ellipsis reads as a hang,
         and "it rendered" would not have told anybody. */
      /* AND WHAT HE HAS ALREADY BEEN PAID TO ANSWER, or the next case is
         answered from the last one: with the cache warm the mark never
         appears (nothing is thought about) and the fallback case passes on a
         REMEMBERED answer rather than a fresh reading (2026-09-28). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      let holdOff = null;
      window.postWithRetry = () => new Promise(f => { holdOff = f; });
      cooperHears('what is peat?');
      await wait();
      const dots = [...document.querySelectorAll('#guideBody .thinking i')];
      out.dots = dots.length;
      out.moving = dots.length
        ? dots.every(d => getComputedStyle(d).animationName !== 'none')
        : false;
      out.staggered = dots.length === 3
        && new Set(dots.map(d => getComputedStyle(d).animationDelay)).size === 3;
      if (holdOff) holdOff(reply({ said: 'Aye.' }));
      await wait();
      out.markGone = !document.querySelector('#guideBody .thinking');

      /* 2cc. HE IS OFFERED NO DOOR ON HIS LAST TURN, so he cannot spend it
         asking instead of answering. He cannot know how many turns are left,
         so a limit alone only moves the cliff: BZ asked what to buy, he
         opened two doors and asked for a third with none left, and the
         answer was lost (2026-09-29). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      const toolsOn = [];
      window.postWithRetry = (url, body) => {
        const b = JSON.parse(body);
        toolsOn.push((b.tools || []).length);
        /* He asks for a door every single time he is offered one. */
        if ((b.tools || []).length) {
          return Promise.resolve(reply({ said: '',
            blocks: [{ type: 'tool_use', id: 'z', name: 'read_their_shelf',
              input: { quality: 'count' } }],
            tool: { id: 'z', name: 'read_their_shelf',
              input: { quality: 'count' } } }));
        }
        return Promise.resolve(reply({ said: 'Ye have a fair few.' }));
      };
      cooperHears('how many whiskies do I have on the shelf?');
      await new Promise(f => setTimeout(f, 900));
      out.roundsOffered = toolsOn.join(',');
      out.lastHadNone = toolsOn.length > 1
        && toolsOn[toolsOn.length - 1] === 0;
      out.greedyAnswered = /fair few/i.test(
        ((S.guide.thread || []).slice(-1)[0] || {}).text || '');

      /* 2f. A TURN CAN BE STOPPED (BZ, 2026-09-29: "we need a way to make
         him stop if you get off track"). Ninety seconds across three calls
         was a thing you could only watch finish. What arrives afterwards is
         dropped, or it lands on top of the next question. */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      let release = null;
      window.postWithRetry = () => new Promise(f => { release = f; });
      cooperHears('what is peat and how does it get there?');
      await wait();
      out.stopShows = (document.getElementById('guideGo') || {}).textContent;
      const saidBefore = (S.guide.thread || []).length;
      cooperStop();
      out.stoppedThinking = !cooperThinking;
      out.sayBack = (document.getElementById('guideGo') || {}).textContent;
      /* The answer turns up anyway, as it always would. */
      if (release) release(reply({ said: 'Aye, the kiln.' }));
      await wait();
      out.lateDropped = (S.guide.thread || []).length === saidBefore;

      /* 2d. A SILENCE WITH A REASON IN IT. The service knew why it could
         not answer and kept it to itself, so every failure reached the log
         as 'the service answered nothing' (BZ's log, 2026-09-29). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      window.postWithRetry = () => Promise.resolve(
        reply({ said: '', why: 'API 503 overloaded_error' }));
      cooperHears('why is some scotch smoky?');
      await wait();
      out.whyLogged = (S.log || []).slice(0, 4)
        .some(l => /API 503/.test(String(l)));

      /* 3. It fails, and he reads the entries out without complaining. */
      /* AND WHAT HE HAS ALREADY BEEN PAID TO ANSWER, or the next case is
         answered from the last one: with the cache warm the mark never
         appears (nothing is thought about) and the fallback case passes on a
         REMEMBERED answer rather than a fresh reading (2026-09-28). */
      S.guideSaid = {};
      S.guide = L.guideFresh(); renderGuide();
      window.postWithRetry = () => Promise.reject(new Error('no signal'));
      cooperHears('what is peat?');
      await wait();
      /* HIS last line, not the last line. The person's own question
         contains the word being looked for, so testing the end of the thread
         passed with the fallback deleted (2026-09-28). */
      const mine = (S.guide.thread || []).filter(m => m.who === 'cooper');
      const last = (mine.slice(-1)[0] || {}).text || '';
      out.fellBack = /peat/i.test(last);
      out.complained = /error|failed|sorry|could not reach/i.test(last);

      window.postWithRetry = real;
      S.guideOn = false;
      try { showGuideTab(); } catch (e) {}
      return out;
    });
    if (!/peat/i.test(r.answered || '')) {
      failures.push('guide: what he said did not reach the thread \u2014 got "'
        + (r.answered || '') + '"');
    }
    if (r.rounds !== 2) {
      failures.push('guide: a door he asked for took ' + r.rounds
        + ' calls, not 2 \u2014 the app did not open it and answer him');
    }
    if (!r.doorAnswered) {
      failures.push('guide: the door was opened but its answer never went '
        + 'back to him');
    }
    if (!/fair few/i.test(r.afterDoor || '')) {
      failures.push('guide: after a door was opened his answer did not land');
    }
    /* A service that lost the book asks for it, and gets it. */
    if (r.bookCalls !== 2 || r.bookBig !== 1) {
      failures.push('guide: a service asking for the book got ' + r.bookBig
        + ' copies of it over ' + r.bookCalls + ' calls, wanted 1 over 2');
    }
    if (r.nextSend > 50000) {
      failures.push('guide: the next question sent the whole book again ('
        + Math.round(r.nextSend / 1024) + 'KB) instead of its name');
    }
    if (r.slowRounds !== 3) {
      failures.push('guide: a door that asks the service took ' + r.slowRounds
        + ' calls, not 3 \u2014 his ask, the door\u2019s own, and his answer');
    }
    if (!r.slowCarried) {
      failures.push('guide: what a slow door answered never reached him, or '
        + 'reached him as a promise rather than its answer');
    }
    if (!/Benriach/.test(r.slowAnswer || '')) {
      failures.push('guide: after a slow door his answer did not land');
    }
    if (r.dots !== 3) {
      failures.push('guide: the thinking mark is ' + r.dots + ' dots, not 3');
    }
    if (!r.moving) {
      failures.push('guide: the thinking dots do not move, so a wait reads '
        + 'as a hang');
    }
    if (!r.staggered) {
      failures.push('guide: the three dots move as one, which is a blink '
        + 'rather than a ripple');
    }
    if (!r.markGone) {
      failures.push('guide: the thinking mark outlived the answer');
    }
    if (!r.lastHadNone) {
      failures.push('guide: the last round still offered doors ('
        + r.roundsOffered + '), so a turn can be spent asking rather than '
        + 'answering');
    }
    if (!r.greedyAnswered) {
      failures.push('guide: he asked for a door every turn and never got to '
        + 'an answer');
    }
    if (r.stopShows !== 'Stop') {
      failures.push('guide: while he is away the button says "'
        + r.stopShows + '", so there is no way to call him off');
    }
    /* THE IDLE BUTTON IS THE RETURN MARK, not the word "Say" - the same
       key the field already answers to. Stop keeps its word, which the
       check above still holds. */
    if (!r.stoppedThinking || r.sayBack !== '↵') {
      failures.push('guide: Stop did not end the turn (button reads "'
        + r.sayBack + '")');
    }
    if (!r.lateDropped) {
      failures.push('guide: an answer arrived after Stop and was spoken '
        + 'anyway, which lands on top of the next question');
    }
    if (!r.whyLogged) {
      failures.push('guide: the service said why it could not answer and the '
        + 'log did not keep it');
    }
    if (!r.fellBack) {
      failures.push('guide: with the service down he said nothing useful');
    }
    if (r.complained) {
      failures.push('guide: with the service down he complained about the '
        + 'plumbing instead of just answering');
    }
  }

  step('the header holds together on a phone');
  await page.setViewportSize({ width: 390, height: 844 });
  /* BZ, with two screenshots of his phone: mobile header issues, check
     everything. And then: how are these checks not part of the norm?

     Fair. This walk runs at desktop width, and every fault in those
     screenshots was a 390px fault — the gear sitting ON the word SHELF
     because "+ Add bottle" and a centered title do not both fit, and every
     page's opening statement invisible because a max-width:560px rule
     hides the element it reuses. Nothing measured a phone, so nothing
     caught either.

     Checked at 390 rather than trusted: does the title clear the controls,
     and is the statement actually displayed. */
  {
    await page.setViewportSize({ width: 390, height: 844 });
    const bad = await page.evaluate(() => {
      const out = [];
      ['home', 'shelf', 'shop', 'pour', 'buddies', 'flights', 'ref']
        .forEach(t => {
          const nb = document.querySelector('nav button[data-scr="' + t + '"]');
          if (nb) nb.click();
          if (t === 'shelf') { S.shelfSub = null; renderShelf(); }
          if (t === 'shop') { S.shopMode = null; renderShop(); }
          const scr = document.getElementById('scr-' + t);
          if (!scr) return;
          const h = scr.querySelector('.hdr');
          if (h) {
            const ti = h.querySelector('.hdrtitle');
            const rg = h.querySelector('.hdr-right');
            const mk = h.querySelector('.homemark');
            if (ti && rg) {
              const a = ti.getBoundingClientRect(), b = rg.getBoundingClientRect();
              if (a.right > b.left) out.push(t + ': title runs under the controls');
            }
            if (ti && mk) {
              const a = ti.getBoundingClientRect(), m = mk.getBoundingClientRect();
              if (a.left < m.right) out.push(t + ': title runs under the mark');
            }
            /* AND IT IS CENTRED IN THE ROOM THE CONTROLS LEAVE. That is
               what the stylesheet promises at this width: under 620px the
               title stops being pinned to the page centre and becomes an
               ordinary flex item between the two sides, because reserving
               both sides at 390px left it 0px wide - measured, and it
               vanished, which is worse than the overlap it was fixing.

               THIS ASKED FOR THE PAGE CENTRE AND SIZED THE RESERVATION
               AGAINST THE PAGE, where the title's containing block is the
               HEADER, 32px narrower inside the screen's own padding. So it
               only ever passed because the numbers happened to be too big,
               and eight pixels off a button - the padding .btn-sm got back
               when it was moved below .btn - flipped it into demanding a
               centring the stylesheet never draws here. Between the sides
               is the SAME question wherever the two sides are equal, and
               the right one where they are not, so it is one test rather
               than two with a threshold between them. (BZ, 2026-10-02: "all
               page titles seem slightly off center to the right aside from
               home".) */
            const h1 = ti && ti.querySelector('h1');
            if (h1 && h1.getBoundingClientRect().width) {
              const w = e => e ? e.getBoundingClientRect().width : 0;
              const r1 = h1.getBoundingClientRect();
              const hb = h.getBoundingClientRect();
              const kids = [...h.children].filter(c => c.getClientRects().length);
              const lft = mk ? mk.getBoundingClientRect().right : hb.left;
              const rgt = rg ? rg.getBoundingClientRect().left : hb.right;
              const off = (r1.left + r1.right) / 2 - (lft + rgt) / 2;
              /* AND IT SAYS WHAT IS IN THE BAR. Three widths name the sides
                 and not the controls that made them that wide, so a header
                 that only goes wrong once something extra is in it cannot be
                 reproduced from the line it fails on. */
              if (Math.abs(off) > 2) {
                out.push(t + ': title is ' + Math.round(off) + 'px off the '
                  + 'centre of the room it has (mark ' + Math.round(w(mk))
                  + ', right ' + Math.round(w(rg)) + ', title '
                  + Math.round(r1.width) + ') holding '
                  + kids.map(c => (c.className || c.tagName) + ' '
                      + Math.round(w(c))).join(' | '));
              }
            }
          }
          /* The opening block must be VISIBLE, not merely present — the
             fault was CSS hiding text that was in the DOM all along. */
          const st = scr.querySelector('.flightmast .wm span, .brand .wm span');
          if (st && !st.classList.contains('tagline')
              && getComputedStyle(st).display === 'none') {
            out.push(t + ': opening statement is hidden on a phone');
          }
        });
      return out;
    });
    bad.forEach(x => failures.push(x));
    await page.setViewportSize({ width: 1000, height: 900 });
  }

  /* THE BUDDIES PANELS, DRIVEN. Our shelves folded into this tab and the
     room is counted rather than intersected, so there is a chip strip, a
     room panel and one panel per buddy — none of which the unit suite can
     see, because all of it is wiring (rule 30b). Three buddies on purpose:
     the old screen did uids.slice(0, 2) and silently dropped the third. */
  {
    process.stdout.write('  \u00b7 the buddies tab panels one buddy each \u2026\n');
    const bad = await page.evaluate(() => {
      const out = [];
      const mk = keys => {
        const catalog = {}; const bottles = [];
        keys.forEach((k, i) => {
          catalog[k] = { k: k, name: k, proof: 92, sub: 'scotch' };
          bottles.push({ id: 'x' + i, k: k, status: 'open' });
        });
        return { catalog: catalog, bottles: bottles };
      };
      /* Signed in, because the tab's whole point is what other people are
         sharing and the signed-out branch returns before any of it. Set
         here rather than globally so nothing earlier in the walk is
         affected — this is the last step before the browser closes. */
      if (!FB.user) FB.user = { uid: 'walk-test', displayName: 'Walker' };
      /* Signed in, or the tab returns at its signed-out branch and this
         step passes by never reaching the thing it is checking. */
      if (!FB.user) FB.user = { uid: 'walkuid' };
      /* A no-op Firebase, so the tab runs its REAL path. Calling the panel
         functions directly instead would skip renderBuddiesTab, which is
         where the strip and the panel choice live — the exact wiring this
         step exists to check. */
      if (typeof firebase === 'undefined') {
        const noop = { then: f => { try { f({ val: () => null }); } catch (e) {} return noop; },
                       catch: () => noop };
        const ref = { child: () => ref, once: () => noop, on: () => {},
                      update: () => noop, remove: () => noop, set: () => noop,
                      orderByChild: () => ref, equalTo: () => ref };
        window.firebase = { database: () => ({ ref: () => ref }) };
      }
      /* TWO OF THEM HOLD A BOTTLE I ACTUALLY OWN, and the third does not.
         Without it every shelf here is made of keys my shelf has never seen,
         so the room's intersection with mine is empty whichever room is
         counted - and the check that the Join me button agrees with the
         Venn's centre could not fail. A mutant that put the old behaviour
         back passed on exactly that. With it, the picked pair share one
         bottle with me and all three share none, so the two rooms give
         different answers and only one of them matches the diagram. */
      const minePick = (S.bottles || []).map(b => S.catalog[b.k])
        .filter(Boolean)[0];
      /* THE REAL PRODUCT OBJECT, not a key or a name. Every set here is
         built by shelfSetOf, which keys a full entry as `id:<identity>` and
         a thin one as `lib:<slug>` - so a buddy holding a bottle spelled
         the same way still never meets mine. Measured: a made-up entry of
         that name meets 0 of my 335, the real object meets 1. */
      const withMine = keys => {
        const sh = mk(keys);
        if (minePick) {
          sh.catalog[minePick.k] = minePick;
          sh.bottles.push({ id: 'xm', k: minePick.k, status: 'open' });
        }
        return sh;
      };
      /* THE TWO THE STEP SWITCHES ON, which are the first two SWITCHES and
         those are alphabetical - Dave and Eli, not Tyson. Giving the bottle
         to Tyson instead left the picked room sharing nothing with me, so
         the centre read 0, no button was drawn and the check below could
         not fail: the mutant that puts the old behaviour back passed. */
      SHARED.shelves = { u1: mk(['A', 'B']),
                         u2: withMine(['A', 'C']), u3: withMine(['A', 'D']) };
      SHARED.names = { u1: 'Tyson', u2: 'Dave', u3: 'Eli' };
      /* BOTH DIRECTIONS. u2 is mutual, u1 and u3 share with me only, and
         u4 can see mine and has never shared back — the person who used to
         appear on a card above the folder as a different subject, which is
         the inconsistency this step now guards. outSig is set to match so
         the fetch landing does not redraw underneath the assertions. */
      /* u5 has granted a shelf whose snapshot has not been written yet:
         a row, no tab, and it must not read as "not sharing". */
      SHARED.granted = { u1: true, u2: true, u3: true, u5: true };
      SHARED.outList = [{ uid: 'u2', name: 'Dave' }, { uid: 'u4', name: 'Nina' }];
      SHARED.out = 2;
      SHARED.outSig = SHARED.outList.map(x => x.uid + ':' + x.name).sort().join('|');
      /* AND ONE OF THEM HAS BEEN ASKED, which is what makes the tiles
         DIFFERENT HEIGHTS - an "Asked - waiting" chip wraps inside that
         tile's switch row and the grid stretches every other cell to
         match. Without it every card is the same height, and the stretched
         band the check below measures cannot appear at all. */
      S.asked = { u4: { at: Date.now() - 2 * 86400000 } };
      try { renderBuddiesTab(); } catch (e) { out.push('buddies: threw ' + e.message); return out; }

      const strip = document.getElementById('buddyStrip');
      if (!strip) { out.push('buddies: no panel strip'); return out; }
      const chips = [...strip.querySelectorAll('button')].map(b => b.textContent.trim());
      /* ALL AND THE PLUS, AND NOT ONE PERSON. The strip held a tab per
         buddy and `.ftab` is flex:1 1 0, so each one added shrank all of
         them - six drew as "Bi...", "K...", "S...", "T..." on a real
         phone. It holds the SCOPE now: All, the circles, and the + that
         makes one. A person is opened from their tile, which the tiles
         check below already drives.

         A NAME APPEARING HERE IS THE WHOLE FAULT COMING BACK, so it is
         asserted rather than counted: five people are in this fixture and
         none of them may be a tab. */
      if (chips.length !== 2) {
        out.push('buddies: ' + chips.length + ' tabs, expected All and the '
          + 'plus (' + chips.join(',') + ')');
      }
      if (chips.indexOf('Buddies') < 0) out.push('buddies: no Buddies tab');
      /* BY ITS LABEL, NOT ITS TEXT. The new-circle tab is a DRAWING, so it
         has no textContent at all - a step that looked for "+" broke the
         day the mark replaced the glyph and reported it as the app's
         fault. aria-label is what it says to anybody who cannot see it. */
      if (!document.querySelector('.foldertabs .ftab[aria-label="New circle"]')) {
        out.push('buddies: no tab to make a circle');
      }
      ['Tyson', 'Dave', 'Eli', 'Nina'].forEach(n => {
        if (chips.indexOf(n) >= 0) {
          out.push('buddies: ' + n + ' is a TAB \u2014 one per person is '
            + 'what makes the strip shrink to nothing');
        }
      });
      /* THE TILES CARRY EVERYBODY, BOTH WAYS. Five people: three whose
         shelves I can see, one who granted a shelf that has not landed, and
         one who can only see mine. Each is a tile, and each must be there
         or she is invisible again. */
      const grid = document.querySelector('.roomgrid');
      if (!grid) { out.push('buddies: no tiles of people'); return out; }
      const lines = [...grid.querySelectorAll('.roomcell')];
      if (lines.length !== 5) {
        out.push('buddies: ' + lines.length + ' tiles, expected 5');
      }
      /* A GRANT WHOSE SNAPSHOT HAS NOT BEEN WRITTEN. It had no place at all
         before it was given one; it must not read as "not sharing", and it
         must open - BZ's rule: if visible = yes, then share. */
      const noShelf = lines.filter(l => /u5/.test(l.textContent));
      if (noShelf.length !== 1) {
        out.push('buddies: a grant with no shelf yet draws '
          + noShelf.length + ' tiles, expected 1');
      }
      const lamp = (tile, which) => tile
        && tile.querySelector('.rc-d i[title="' + which + '"]');
      if (noShelf[0] && !(lamp(noShelf[0], 'You see theirs') || {}).className) {
        out.push('buddies: a grant has no direction drawn');
      }
      if (noShelf[0] && lamp(noShelf[0], 'You see theirs').className !== 'on') {
        out.push('buddies: a grant does not read as sharing');
      }
      /* AND WHAT IS BEHIND IT SAYS SO. The tile is the only way in now, so
         the wait is explained on the panel it opens. */
      if (noShelf[0]) {
        noShelf[0].querySelector('.rc-open').click();
        const b3 = document.getElementById('buddiesBody');
        if (!/has not reached you yet/.test(b3.textContent)) {
          out.push('buddies: a shelf that has not arrived is not explained '
            + 'on its own panel');
        }
        /* BACK TO THE LIST. The tile sets BUD.person, and this put
           BUD.panel back - the field it used to set - so every check below
           ran against one person's panel: no tiles, no group section, no
           Dave to open. A reset that names the wrong field is invisible
           until something downstream reads the right one. */
        BUD.person = null;
        BUD.panel = 'all';
        renderBuddiesTab();
      }
      /* It DOES offer a panel now, and must: a grant is a grant. */
      ['Tyson', 'Dave', 'Eli', 'Nina'].forEach(n => {
        if (!new RegExp(n).test(grid.textContent)) {
          out.push('buddies: ' + n + ' is on no tile');
        }
      });
      /* Nobody is listed twice, which is the fault itself. */
      ['Tyson', 'Dave', 'Eli', 'Nina'].forEach(n => {
        const hits = lines.filter(l => new RegExp(n).test(l.textContent));
        if (hits.length !== 1) {
          out.push('buddies: ' + n + ' appears on ' + hits.length + ' tiles');
        }
      });
      /* The dots say which direction is missing. u2 is mutual, so both are
         lit; u1 shares with me and cannot see mine; u4 sees mine and has
         never shared back. */
      const tiles2 = [...document.querySelectorAll('.roomgrid .roomcell')];
      const rowOf = n => tiles2.filter(l => new RegExp(n).test(l.textContent))[0];
      const rDave = rowOf('Dave'), rTyson = rowOf('Tyson'), rNina = rowOf('Nina');
      const lit = (tile, which) => {
        const d = lamp(tile, which);
        return d && d.className === 'on';
      };
      /* HIS OWN SIDE IS A SWITCH, not a light: one of each per buddy, and
         both of them on the tile (BZ, 2026-09-25). */
      const shares = tile => tile && tile.querySelector('.swtog')
        && tile.querySelector('.swtog').getAttribute('aria-checked') === 'true';
      if (rDave && !shares(rDave)) {
        out.push('buddies: the mutual buddy is not shown as sharing');
      }
      if (rDave && !lit(rDave, 'You see theirs')) {
        out.push('buddies: the mutual buddy has no green light');
      }
      if (rTyson && shares(rTyson)) {
        out.push('buddies: somebody who cannot see my shelf shows as sharing');
      }
      /* AND ONLY ONE OF EACH. Two lights and a switch said the same two
         things twice, in two shapes. */
      if (rDave && rDave.querySelectorAll('.swtog').length !== 1) {
        out.push('buddies: a tile carries '
          + rDave.querySelectorAll('.swtog').length + ' switches, expected 1');
      }
      if (rDave && rDave.querySelectorAll('.rc-d i').length !== 1) {
        out.push('buddies: a tile carries '
          + rDave.querySelectorAll('.rc-d i').length + ' lights, expected 1');
      }
      if (rNina && lit(rNina, 'You see theirs')) {
        out.push('buddies: somebody who has not shared back has no red light');
      }
      /* AND THE NUMBER THE TILE EXISTS FOR. A tile with a name and no count
         is the row it replaced (BZ, 2026-09-25). */
      if (rDave && !/^[0-9]+$/.test(
          (rDave.querySelector('.rc-n') || {}).textContent.trim())) {
        out.push('buddies: a shared shelf draws no overlap number');
      }
      /* And the open/all toggle is gone: it read a field the other person
         does not keep, so a whole shelf came back as nothing open. */
      if (/Open bottles|Every whisky/.test(document.getElementById('buddiesBody').textContent)) {
        out.push('buddies: the open/all toggle is still drawn');
      }

      const body = document.getElementById('buddiesBody');
      /* THE THIRD BUDDY IS THE POINT. Our shelves did uids.slice(0, 2) and
         dropped Eli without saying so. Bottle A sits on all three buddy
         shelves and not on the real one this page loaded, so the room panel
         must name a group of exactly those three — which it can only do if
         all three reached it. */
      /* Two named and one counted — the point is that all THREE reached
         the panel, not the order they are listed in. The order is now the
         grid's (mutual first), and an assertion on the exact wording was
         testing copy rather than behavior (rule 30c). */
      /* THE THIRD BUDDY IS STILL THE POINT - it is now asserted on the
         TILES above, one per person and each exactly once, because the
         region cells that used to name a group of three are gone (BZ,
         2026-09-25) and an assertion on their wording would be testing
         copy that no longer exists. What must not come back is the panel
         listing a room the app assembled rather than one he picked. */
      if (/Where the shelves meet/.test(body.textContent)) {
        out.push('buddies: the assembled room panel is back');
      }
      /* A VENN IS NEVER DRAWN FOR A ROOM THE APP ASSEMBLED. It is drawn for
         a buddy's own panel, and for a group he switched on himself - and
         with nobody switched on there is no ANSWER to draw. The ghost does
         not count: it carries no regions and no counts and is aria-hidden,
         which is the whole difference between a preview and a result. */
      if ([...body.querySelectorAll('svg.venn')]
          .some(v => !v.closest('.ghostvenn'))) {
        out.push('buddies: a Venn is drawn for a room of four');
      }
      /* AND THE GROUP HE PICKS DRAWS ONE (BZ, 2026-09-25). Switch two on:
         three circles, which is the most a Venn draws honestly. */
      {
        const chips = [...body.querySelectorAll('.sheet .swrow')];
        if (chips.length < 3) {
          out.push('buddies: the group section offers ' + chips.length
            + ' people, expected one per shared shelf');
        } else {
          chips[0].click();
          chips[1].click();
          const b4 = document.getElementById('buddiesBody');
          const venn = b4.querySelector('svg.venn');
          if (!venn) {
            out.push('buddies: switching two buddies on draws no Venn');
          } else if (venn.querySelectorAll('circle').length < 3) {
            out.push('buddies: a group of three draws '
              + venn.querySelectorAll('circle').length + ' circles');
          } else {
            /* AND THE BUTTON BENEATH IT OFFERS THE SAME ROOM. The Venn is
               drawn for the buddies switched ON and Join me counted everyone
               whose shelf had landed, so one screen said 33 in the middle of
               a diagram and "1 that all 6 of you own" directly under it. Two
               true numbers that read as a contradiction. Measured as the
               AGREEMENT - the centre cell against the button - rather than as
               either number, because either on its own is satisfied by any
               figure the fixture happens to produce. */
            const mid = venn.querySelector('.vall');
            const join = [...b4.querySelectorAll('button')]
              .filter(x => /Join me for a pour/.test(x.textContent))[0];
            if (!mid) {
              out.push('buddies: the Venn names no cell everybody holds');
            } else if (!Number(mid.textContent)) {
              /* NOTHING SHARED IS NOTHING TO JOIN, and offering a pour of
                 nothing would be the same fault pointing the other way. */
              if (join) {
                out.push('buddies: Join me is offered where the Venn centre '
                  + 'draws ' + mid.textContent);
              }
            } else if (!join) {
              out.push('buddies: the Venn centre draws ' + mid.textContent
                + ' and no Join me button is offered');
            } else {
              const n = (join.textContent.match(/\u2014\s*(\d+)/) || [])[1];
              const who = (join.textContent.match(/all (\d+) of you/) || [])[1];
              if (n !== mid.textContent) {
                out.push('buddies: Join me offers ' + n
                  + ' where the Venn centre draws ' + mid.textContent);
              }
              if (who && Number(who) !== 3) {
                out.push('buddies: Join me names a room of ' + who
                  + ' where the Venn drew 3');
              }
            }
            /* NO NAME DRAWN ON AN ARC, and the rule is deliberately
               STRICTER than "does this one overlap". Whether a name
               touches its circle depends on how LONG it is: a name is
               centred on its own side, so its inner end reaches back over
               the circle, and BIG BILL and SMOKY BILL sat on the stroke
               where Nik and Tyson had cleared it. A check that measured
               only the names in this fixture passed with the broken
               positions put back - it was proving the shortness of the
               test data.

               So the invariant is width-independent: every name sits
               entirely ABOVE the highest point of every circle or entirely
               BELOW the lowest, and then no name of any length can touch
               one. The distance test after it still catches a name that
               overlaps some other way. */
            /* MEASURED ON A SCREEN THAT IS ON. getBBox answers a box of
               zeros for anything inside a display:none screen, and this
               step drives the tab without ever arriving at it - so the
               first draft measured three names of no height and proved
               nothing at all. show() only moves the `on` class, it does
               not redraw the tab, so the Venn under test stays the one the
               chips above drew. */
            const wasOn = [...document.querySelectorAll('.screen.on')]
              .map(sc => sc.id);
            show('buddies');
            /* THE SET CIRCLES, NOT THE PRESS TARGETS. The seven targets
               are `circle` elements too, so a bare 'circle' selector
               measured ten shapes and could take its band from a 21px
               target sitting inside the artwork. */
            const circles = [...venn.querySelectorAll('circle:not(.vhit)')]
              .map(c => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy'),
                           r: +c.getAttribute('r') }))
              .filter(c => c.r > 0);
            const names = [...venn.querySelectorAll('text.vname')];
            if (names.length !== 3 || circles.length !== 3) {
              out.push('buddies: a group of three draws ' + names.length
                + ' names over ' + circles.length + ' circles, so the '
                + 'overlap check proves nothing');
            }
            const top = Math.min(...circles.map(c => c.y - c.r));
            const bot = Math.max(...circles.map(c => c.y + c.r));
            names.forEach(t => {
              const bb = t.getBBox();
              if (!bb.height) {
                out.push('buddies: the name "' + t.textContent
                  + '" measures nothing, so its position is not under test');
                return;
              }
              if (bb.y + bb.height > top && bb.y < bot) {
                out.push('buddies: the name "' + t.textContent + '" is drawn '
                  + 'level with the circles (' + bb.y.toFixed(1) + ' to '
                  + (bb.y + bb.height).toFixed(1) + ', which run ' + top
                  + ' to ' + bot + ') \u2014 a longer name lands on an arc');
              }
              circles.forEach(c => {
                const nx = Math.max(bb.x, Math.min(c.x, bb.x + bb.width));
                const ny = Math.max(bb.y, Math.min(c.y, bb.y + bb.height));
                const d = Math.sqrt((nx - c.x) * (nx - c.x)
                                  + (ny - c.y) * (ny - c.y));
                if (d < c.r) {
                  out.push('buddies: the name "' + t.textContent
                    + '" is drawn on a circle \u2014 ' + d.toFixed(1)
                    + ' from its centre, inside a radius of ' + c.r);
                }
              });
            });
            document.querySelectorAll('.screen').forEach(sc => {
              sc.classList.toggle('on', wasOn.indexOf(sc.id) >= 0);
            });
            /* AND IT ANSWERS A PRESS, like the pair Venn does (BZ,
               2026-09-25). Its targets stand on the numbers: three circles
               make seven regions and the crescents either side of a lens
               are not shapes a thumb can find. */
            const hits = venn.querySelectorAll('.vhit');
            if (!hits.length) {
              out.push('buddies: the group Venn cannot be pressed');
            } else {
              hits[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
              const sh = document.getElementById('scr-theirs');
              if (!sh || !sh.classList.contains('on')) {
                out.push('buddies: pressing the group Venn opens nothing');
              } else {
                show('buddies');
              }
            }
          }
          /* And switching them off leaves nothing behind. */
          [...b4.querySelectorAll('.sheet .swrow')]
            .filter(c => c.getAttribute('aria-checked') === 'true')
            .forEach(c => c.click());
          const bb = document.getElementById('buddiesBody');
          if ([...bb.querySelectorAll('svg.venn')]
              .some(v => !v.closest('.ghostvenn'))) {
            out.push('buddies: the group Venn stays after everyone is off');
          }
          /* AND THE PREVIEW TAKES ITS PLACE, so the right column says what
             gets completed rather than standing empty. */
          if (!bb.querySelector('.ghostvenn svg.venn')) {
            out.push('buddies: nothing shows what switching somebody on '
              + 'would draw');
          }
        }
      }

      /* OPENED FROM HIS TILE, not from a tab. The strip holds scopes now,
         so this looked for a Dave tab, found none and died on the click -
         which is the whole point of pressing the real control: a step that
         called the render with BUD.person set would have passed with no
         door to a person anywhere on the screen. */
      const dave = [...document.querySelectorAll('#buddiesBody .rc-open')]
        .filter(b => /Dave/.test(b.textContent || ''))[0];
      if (!dave) {
        out.push('buddies: no tile opens Dave');
        return out;
      }
      dave.click();
      const b2 = document.getElementById('buddiesBody');
      if (!b2.querySelector('svg.venn')) {
        out.push('buddies: no Venn on a single buddy panel');
      }
      /* THE SEGMENTS ARE THE CONTROL. The three gray rows under the
         diagram are gone, so the regions themselves must be pressable and
         each must carry its word. */
      if (!/Dave/.test(b2.textContent)) {
        out.push('buddies: the buddy panel does not name the buddy');
      }
      const hits = b2.querySelectorAll('svg.venn .vhit');
      if (hits.length < 2) {
        out.push('buddies: the Venn segments are not pressable ('
          + hits.length + ' hit shapes)');
      }
      if (!/Yours only/.test(b2.textContent) || !/Both/.test(b2.textContent)) {
        out.push('buddies: the Venn regions are not labeled');
      }
      if (/Theirs alone|Yours alone|You could pour any of these/
          .test(b2.textContent)) {
        out.push('buddies: the old region rows are still drawn');
      }
      /* Pressing one opens the list, which is the whole point of them. */
      /* IT LANDS ON THEIR SHELF, NOT IN A POP-UP. BZ: why do the charts
         render pop-ups and the books render tables, tables are better -
         and the buddy drill-throughs were the same shape. A place, with a
         header, a search box and a way back. */
      hits[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const theirs = document.getElementById('scr-theirs');
      if (!theirs || !theirs.classList.contains('on')) {
        out.push('buddies: pressing a Venn segment does not open their shelf');
      } else {
        if (!theirs.querySelectorAll('#theirsBody .item').length) {
          out.push('buddies: their shelf opened with no bottles on it');
        }
        if (!theirs.querySelector('.backbtn')) {
          out.push('buddies: their shelf has no way back');
        }
      }
      show('buddies');
      /* WHERE YOU STAND IS ON THE TILE NOW - one switch and one dot, and
         only one of each (BZ, 2026-09-25) - so the panel carries no copy of
         it. What it must do is say whose panel it is. */
      if (b2.querySelector('.swtog')) {
        out.push('buddies: the panel carries a second copy of the switch');
      }
      if (!/Dave/.test(b2.textContent)) {
        out.push('buddies: the buddy panel does not say who it is about');
      }
      // And the strip survives its own click, or there is no way back.
      if (!document.getElementById('buddyStrip')) {
        out.push('buddies: the strip disappears once a panel is chosen');
      }
      /* ONE-WAY, THE OTHER WAY. BZ, with two accounts open: my view and
         NSB's view, not matching. On the account where somebody could see
         HIS shelf and nobody shared back, the tab drew the old empty state
         while the masthead above it said one person can see your shelf.
         Nothing shares with you here, so there are no tabs — and the grid
         must still list the person who can see yours, or they are
         invisible exactly as they were before this was built. */
      SHARED.shelves = {};
      SHARED.granted = {};
      SHARED.outList = [{ uid: 'u9', name: 'Nina' }];
      SHARED.out = 1;
      try { renderBuddiesTab(); } catch (e) {
        out.push('buddies: threw with no shelves shared with me ' + e.message);
      }
      {
        const b3 = document.getElementById('buddiesBody');
        if (!b3.querySelector('.roomgrid')) {
          out.push('buddies: somebody who can see your shelf draws no tile');
        }
        if (!/Nina/.test(b3.textContent)) {
          out.push('buddies: the one-way person is not named anywhere');
        }
        if (/Once someone shares back/.test(b3.textContent)) {
          out.push('buddies: the nobody-here state shows while somebody is here');
        }
      }

      // A buddy who stops sharing must not strand you on a dead panel.
      SHARED.outList = [];
      SHARED.out = 0;
      SHARED.granted = { u1: true };
      SHARED.shelves = { u1: mk(['A', 'B']) };
      try { renderBuddiesTab(); } catch (e) { out.push('buddies: threw on redraw ' + e.message); }
      if (!/All 2 of you|Tyson/.test(document.getElementById('buddiesBody').textContent)) {
        out.push('buddies: a dropped buddy leaves a dead panel');
      }
      return out;
    });
    bad.forEach(x => failures.push(x));
    if (!bad.length) process.stdout.write('  \u2713 the buddies tab panels one buddy each\n');
  }

  /* MAKING A CIRCLE, PRESSED. The sheet is a modal, which shots.js reaches
     and no engine assertion can: the whole of it - the + tab, the name
     field, the chips, Make it, Edit and Put it down - is screen code (rule
     30). A step that called L.circleAdd would pass with no door to it
     drawn anywhere, which is the fault the bottle's state picker was. */
  {
    process.stdout.write('  \u00b7 a circle is made, used and put down \u2026\n');
    const bad = await page.evaluate(() => {
      const out = [];
      /* ITS OWN SHELVES. A step that changes app state cannot be trusted
         about what it measures and neither can the steps after it, so this
         does not inherit whatever the panels step left switched on - which
         is how the first run read an empty room and called it a fault. */
      const mk = n => ({ name: n,
        catalog: { a: { k: 'a', name: 'A', proof: 90 },
                   b: { k: 'b', name: 'B', proof: 90 } },
        bottles: [{ id: n + '1', k: 'a', status: 'open' },
                  { id: n + '2', k: 'b', status: 'open' }] });
      SHARED.shelves = { cd: mk('Dave'), ce: mk('Eli'), cn: mk('Nina') };
      SHARED.names = { cd: 'Dave', ce: 'Eli', cn: 'Nina' };
      SHARED.granted = { cd: true, ce: true, cn: true };
      SHARED.outList = [];
      /* AND A GUEST, because a circle holds both kinds and the sheet draws
         a second chip row for them. */
      S.guests = { cg1: { name: 'Ren Takeda' } };
      S.circles = {};
      BUD.group = {};
      BUD.panel = 'all';
      BUD.person = null;
      renderBuddiesTab();
      const tabs = () => [...document.querySelectorAll('#buddyStrip .ftab')];
      const plus = tabs()
        .filter(b => b.getAttribute('aria-label') === 'New circle')[0];
      if (!plus) { out.push('circles: no + tab'); return out; }
      plus.click();
      const m = document.getElementById('modal');
      const field = m && m.querySelector('input.field');
      if (!field) { out.push('circles: the + tab opened no sheet'); return out; }
      field.value = 'Golf league';
      const chips = [...m.querySelectorAll('.chiprow .chip')];
      if (!chips.length) { out.push('circles: the sheet offers nobody'); return out; }
      chips[0].click();
      /* THE ROW REDRAWS, so the node pressed is detached - a mark read off
         it would be the empty string, which differs from every colour there
         is and reads as "it lit up" whatever the app did. */
      const on = [...m.querySelectorAll('.chiprow .chip')]
        .filter(c => c.getAttribute('aria-pressed') === 'true');
      if (on.length !== 1) {
        out.push('circles: pressing a chip marked ' + on.length + ' of them');
      }
      /* TWO IN IT, because the group section is what the Venn is drawn
         from and one person is not a diagram - a circle of one correctly
         draws no switches, so asserting on it would be asserting the
         empty case. */
      [...m.querySelectorAll('.chiprow .chip')][1].click();
      /* THE GUEST CHIP, PRESSED. A guest and a buddy are picked from two
         different rows into two different fields, so a step that pressed
         only a buddy would pass with the guest half drawn and dead. */
      const gChip = [...m.querySelectorAll('.chiprow .chip')]
        .filter(c => c.textContent.trim() === 'Ren Takeda')[0];
      if (!gChip) { out.push('circles: the sheet offers no guests'); return out; }
      gChip.click();
      const make = [...m.querySelectorAll('button')]
        .filter(b => b.textContent.trim() === 'Make it')[0];
      if (!make) { out.push('circles: no Make it'); return out; }
      make.click();
      const named = tabs().map(b => b.textContent.trim());
      if (named.indexOf('Golf league') < 0) {
        out.push('circles: made one and it is not a tab (' + named.join(',') + ')');
      }
      /* AND THE WHOLE TAB IS ABOUT THAT CIRCLE ("A circle tab should show
         the venn and provide the same features as the dynamic buddy
         tab"). The tiles, the room and the pour door all narrow together:
         a tab whose picture and whose button are about different sets is
         the fault the Join me button cost a build for. */
      const body = document.getElementById('buddiesBody');
      const tiles = body.querySelectorAll('.rc-open').length;
      if (tiles !== 2) {
        out.push('circles: standing on a circle of two shows ' + tiles
          + ' tile(s) of the three who share');
      }
      const sw = body.querySelectorAll('.roomgrid .roomcell').length;
      if (sw < 1) {
        out.push('circles: a circle of two draws no room panel');
      }
      /* THE SCREEN HAS TO BE ON. vennBuddies answers nobody off it, by
         design, so asking it from a step that has navigated away reports
         an empty pour door and blames the circle. */
      document.getElementById('scr-buddies').classList.add('on');
      const vb = vennBuddies();
      if (vb.length !== 2) {
        out.push('circles: the pour door offers ' + vb.length
          + ' where the circle draws 2');
      }
      /* THE GUEST IS NAMED ON THE TAB AND REACHES A POUR. Two halves that
         fail separately: a card nobody draws, and a guest a pour from the
         circle never names. */
      if (!/Ren Takeda/.test(body.textContent || '')) {
        out.push('circles: the circle\u2019s guest is on no card');
      }
      const who = pourPeople().map(x => x.name);
      if (who.indexOf('Ren Takeda') < 0) {
        out.push('circles: a pour from the circle offers [' + who.join(',')
          + '] and not its guest');
      }
      /* THE SCOPE'S CONTROL IS IN THE HEADER ROW, not on a line of its
         own. Both halves fail separately: an Edit that is gone, and one
         that is back to standing above the card eating a whole line. */
      const ed = [...body.querySelectorAll('button')]
        .filter(b => (b.textContent || '').trim() === 'Edit');
      if (ed.length !== 1) {
        out.push('circles: ' + ed.length + ' control(s) say Edit');
      } else if (!ed[0].closest('.hdr')) {
        out.push('circles: Edit is not in the header row');
      } else if (!ed[0].parentElement.textContent.includes('+ Invite')) {
        out.push('circles: Edit does not sit beside + Invite');
      }
      /* AND NO SWITCHES, because being in the circle is the switch. */
      if (body.querySelectorAll('.swrow').length) {
        out.push('circles: a circle tab draws '
          + body.querySelectorAll('.swrow').length + ' switch row(s)');
      }
      /* THE LABEL IS THE WHOLE LABEL. It read /^Edit / while the control
         said "Edit Bees"; the name came off it and the step reported the
         app had no way back into the circle. */
      const edit = ed[0];
      if (!edit) { out.push('circles: no way back into the circle'); return out; }
      edit.click();
      const m2 = document.getElementById('modal');
      const drop = [...m2.querySelectorAll('button')]
        .filter(b => b.textContent.trim() === 'Put it down')[0];
      if (!drop) { out.push('circles: no way to put a circle down'); return out; }
      drop.click();
      const left = tabs().map(b => b.textContent.trim());
      if (left.indexOf('Golf league') >= 0) {
        out.push('circles: put down and still a tab');
      }
      if (document.getElementById('buddiesBody')
          .querySelectorAll('.rc-open').length !== 3) {
        out.push('circles: putting the circle down left the list narrowed');
      }
      if (vennBuddies().length !== 3) {
        out.push('circles: putting the circle down left the pour door '
          + 'narrowed to ' + vennBuddies().length);
      }

      /* AND A BUDDY CAN BE REMOVED ("We need a way to delete a buddy, I
         don't see one"). The whole of it is screen code the suite cannot
         see, so the control is PRESSED: a missing control is not a bad
         mark, and the tab passed every layout check with no way off it.
         Last in this step because it takes somebody off the list.

         COUNTED BEFORE THE TILE IS OPENED. Opening it sets BUD.person and
         the panel draws no tiles at all, so a count taken after the click
         is 0 and the step reported 0 of 0 - its own driving, read as the
         app's fault. */
      const body2 = document.getElementById('buddiesBody');
      const was = body2.querySelectorAll('.rc-open').length;
      const hadGrants = Object.keys(SHARED.granted || {}).length;
      const tile = body2.querySelectorAll('.rc-open')[0];
      if (!tile) { out.push('remove: no tile to open'); return out; }
      /* THE NETWORK ACT IS STOOD IN FOR, and only it. The page loads the
         real Firebase SDK, so a remove() against no network never settles
         and the whole callback - the local cleanup, the redraw, the way
         back to the list - was never reached: the step read it as the app
         doing nothing. What is being checked here is the SCREEN, which is
         the half the suite cannot see (rule 30); what fbDropBuddy deletes
         is bounded by firebase-rules.json and proved in rulestest.js. */
      const realDrop = window.fbDropBuddy;
      let dropped = null;
      /* SYNCHRONOUS, like the ref stub above: a real promise settles on a
         microtask, which has not run when this block ends, so the step
         would measure the screen before the callback had touched it. */
      window.fbDropBuddy = u => {
        dropped = u;
        return { then: fn => { fn(); return { catch: () => {} }; } };
      };
      tile.click();
      const rm = [...document.getElementById('buddiesBody')
        .querySelectorAll('button')]
        .filter(x => (x.textContent || '').trim() === 'Remove')[0];
      if (!rm) { out.push('remove: a person\u2019s panel offers no Remove');
                 return out; }
      rm.click();
      const m3 = document.getElementById('modal');
      if (!/stop seeing/.test(m3.textContent || '')) {
        out.push('remove: the question does not say what it cuts');
      }
      const yes = [...m3.querySelectorAll('button')]
        .filter(x => x.textContent.trim() === 'Delete it')[0];
      if (!yes) { out.push('remove: the question offers no way through');
                  return out; }
      yes.click();
      window.fbDropBuddy = realDrop;
      if (!dropped) {
        out.push('remove: pressing it asked nobody to remove anything');
      }
      const now = document.getElementById('buddiesBody')
        .querySelectorAll('.rc-open').length;
      if (now !== was - 1) {
        out.push('remove: pressed Remove and the list shows ' + now
          + ' where it showed ' + was);
      }
      /* BOTH DIRECTIONS, which is the half the switch never did: their
         grant to ME is what keeps a tile on the tab. */
      const nowGrants = Object.keys(SHARED.granted || {}).length;
      if (nowGrants !== hadGrants - 1) {
        out.push('remove: their grant to me survived \u2014 ' + nowGrants
          + ' where there were ' + hadGrants);
      }
      return out;
    });
    bad.forEach(x => failures.push(x));
    if (!bad.length) {
      process.stdout.write('  \u2713 a circle is made, used and put down\n');
    }
  }

  await browser.close();

  endStep();
  if (failures.length) {
    failures.forEach(f => console.log('  \u2717 ' + f));
    console.log('  \u2716 ' + failures.length + ' failure(s) in a real browser');
    process.exit(1);
  }
  console.log('  \u2713 loads, every screen draws, nav holds, shelf lists, shop asks, tiles hold one row, log splits, shop types and buys, card rows hold one line, headers sort, find it searches, backup restores, tiles go somewhere, tiles lead somewhere, bottle controls sit in their sections, suggestions open bottles, the add form fills itself, the mash bill reaches the screen');
})().catch(e => {
  /* Name the step and keep the stack. This used to print one line and throw
     the rest away, which turned every failure into a thirty-second timeout
     with nothing to read. */
  /* Everything found BEFORE the crash is still worth reading; it used to
     die holding all of it. */
  if (_found && _found.length) {
    console.log('\n  found before the crash:');
    _found.forEach(f => console.log('    \u2716 ' + f));
  }
  console.log('  \u2716 the walk died in: ' + (_step || 'setup'));
  console.log('    ' + e.message.split('\n')[0]);
  const where = (e.stack || '').split('\n').filter(l => /browser|\.js:/.test(l))
    .slice(0, 3).map(l => '    ' + l.trim()).join('\n');
  if (where) console.log(where);
  process.exit(1);
});
