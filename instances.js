/* EVERY INSTANCE OF A CARD, not the one the fixture happened to pick.
 *
 *   node instances.js
 *
 * WHY. On 2026-12-09 BZ opened two people in History > People. Big Bill's
 * card offered Rename and Take off the list; Kevrin's offered nothing at all.
 * One card function, two rows of real data, two different screens - and every
 * harness in the project draws a card ONCE, with whichever row came first, so
 * the empty one had never been drawn by anything.
 *
 * WHAT IT ASKS. Draw a card for EVERY row it can be drawn for, and compare
 * the controls each instance offers. A row that offers strictly fewer than
 * the common set is reported with the row's own name, so the question "why
 * does this one have no buttons" is asked before a person has to ask it.
 *
 * A CARD WITH FEWER CONTROLS IS NOT AUTOMATICALLY WRONG - a buddy cannot be
 * renamed and a guest has no shelf to open. So it reports the SHAPE of the
 * variation and fails only on the degenerate end: an instance with no
 * controls at all where some other instance has some. That is the one case
 * nobody can defend, because a card you cannot act on is a dead end, and
 * "a finding with no way to act is not a finding" cuts both ways.
 *
 * ROWS COME FROM THE APP, never from a fixture written here - the point is
 * every row that really exists, including the one nobody thought of.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = __dirname;

let fails = 0, checks = 0;
const ok = w => { checks++; console.log('  ✓ ' + w); };
const bad = (w, d) => {
  checks++; fails++;
  console.log('  ✖ ' + w);
  if (d) String(d).split('\n').forEach(l => console.log('      ' + l));
};

/* THE CARDS, each one: a name, how to list its rows, and how to draw one.
   Declared rather than discovered - a function that takes an object is not
   thereby a card, and a card missing from this list is simply not graded,
   which is visible where a guess would not be. Both halves run INSIDE the
   page, so they see S, L and GUEST, which are top-level consts and not on
   window. */
const CARDS = [
  {
    name: 'a person',
    rows: `L.guestPeople(S.guests, (SHARED && SHARED.shelves) || {}, !!FB.user)
             .map(r => ({ id: r.key || r.uid, say: r.name }))`,
    draw: `(id) => {
      const r = L.guestPeople(S.guests, (SHARED && SHARED.shelves) || {},
        !!FB.user).filter(x => (x.key || x.uid) === id)[0];
      /* THROUGH THE APP'S OWN DOOR, which also SHOWS the screen. Calling
         renderPerson alone drew the card inside a screen that was never
         switched on, and every button in it measured as a box of zeros -
         so the first run of this file reported three cards with nothing on
         them and the fix for that reported it again. */
      showPerson(r);
      /* THE CARD'S OWN BOX, named. renderPerson draws into #personBody and
         returns nothing, so a harness that reads "whatever screen is on"
         measures the screen behind it - which is how the first run of this
         file reported three cards with no controls and passed. */
      return document.getElementById('personBody');
    }`
  }
];

(async () => {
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
  const eng = require('./engine.js');
  await eng.loadShelf(p, eng.shelf(dir));

  /* PEOPLE OF EVERY KIND, because his own account has whichever kinds it has
     and a card's empty instance is exactly the one a real shelf may lack. A
     guest nobody has poured for, a guest who IS a buddy, and a buddy who was
     never a guest - the three rows the People list can hold. */
  await p.evaluate(() => {
    const a = L.guestAdd(S.guests, 'Plain Guest', Date.now());
    const c = L.guestAdd(a.guests, 'Linked Guest', Date.now());
    S.guests = c.guests;
    S.guests[c.key].uid = 'uid-linked';
    if (!window.SHARED) window.SHARED = {};
    SHARED.shelves = { 'uid-linked': { name: 'Linked Guest' },
                       'uid-bare': { name: 'Bare Buddy' } };
    FB.user = { uid: 'me' };
  });

  for (const card of CARDS) {
    const got = await p.evaluate(spec => {
      const rows = eval(spec.rows);
      if (!rows.length) return { err: 'no rows to draw' };
      const draw = eval(spec.draw);
      const seen = [];
      for (const r of rows) {
        let host;
        try { host = draw(r.id); }
        catch (e) { return { err: 'drawing ' + r.say + ' threw ' + e.message }; }
        if (!host) return { err: 'drawing ' + r.say + ' found no screen' };
        const acts = [...host.querySelectorAll('button')]
          .filter(x => x.getClientRects().length)
          .map(x => (x.textContent || '').trim())
          /* The close/back chrome is on every instance and says nothing
             about what this row lets you do. */
          .filter(x => x && x !== '×' && x !== 'Back');
        seen.push({ say: r.say, acts: acts });
      }
      return { seen: seen };
    }, card);

    if (got.err) { bad(card.name + ' could not be drawn for every row', got.err); continue; }
    const counts = got.seen.map(x => x.acts.length);
    const most = Math.max.apply(null, counts);
    const dead = got.seen.filter(x => !x.acts.length);
    /* EVERY INSTANCE EMPTY IS THE WORSE CASE, not the passing one. The guard
       was `most > 0 && dead.length`, so a run where NOTHING drew controls -
       a harness pointed at the wrong box, or a card that stopped drawing -
       sailed through as green. A card nobody can act on is the finding
       whether it is one instance or all of them. */
    if (!most) {
      bad(card.name + ': not one of its ' + got.seen.length
        + ' instances offers anything to do',
        'either the card draws no controls at all, or this file is reading '
        + 'the wrong box');
    } else if (dead.length) {
      bad(card.name + ': ' + dead.length + ' of ' + got.seen.length
        + ' instance(s) offer nothing to do',
        dead.map(x => '"' + x.say + '" has no controls, where "'
          + got.seen.filter(y => y.acts.length === most)[0].say + '" has '
          + most).join('\n'));
    } else {
      ok(card.name + ': all ' + got.seen.length
        + ' instance(s) offer something to do');
    }
    /* AND WHAT THE VARIATION IS, printed either way: a check that only
       speaks on a finding cannot be seen to have stopped running. */
    const shapes = {};
    got.seen.forEach(x => {
      const k = x.acts.slice().sort().join(' | ') || '(nothing)';
      (shapes[k] = shapes[k] || []).push(x.say);
    });
    Object.keys(shapes).forEach(k =>
      console.log('      ' + shapes[k].length + 'x  ' + k
        + '   — ' + shapes[k].slice(0, 3).join(', ')));
  }

  if (threw.length) bad('the page threw while drawing', threw.join('\n'));
  console.log(fails ? '✖ ' + fails + ' of ' + checks + ' instance checks found something'
    : '✓ all ' + checks + ' instance checks pass');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
