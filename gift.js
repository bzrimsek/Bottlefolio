/* THE GIFT PAGE, WHICH IS A SECOND APP AND WAS MEASURED BY NOTHING.
 *
 * `giftMode()` takes over inside boot() before anything else draws: it adds
 * body.giftonly, hides every other child of body and appends #giftScreen.
 * So it is not a .screen, it is not in shots.js's SCREENS, and no harness in
 * this project had ever rendered it - which is how it shipped unable to
 * scroll (2026-12-25, the first real use of a link: "the page did not
 * scroll - they searched for Kentucky Rye").
 *
 * WHAT IT ASKS. That the link opens; that the page is its own scroller and
 * everything on it can be REACHED, including the answer, which is drawn at
 * the very bottom under the field somebody has just typed into; and that a
 * STYLE costs no lookup while a real bottling still buys one.
 *
 * IT MEASURES WITH THE KEYBOARD UP, because that is the state this page is
 * read in: typing is the one thing it exists for, and a phone keyboard takes
 * roughly half the screen. At full height the page fits and the scroll test
 * proves nothing, so a run where the content does NOT overflow is reported
 * as vacuous rather than passing.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = __dirname;
const eng = require('./engine.js');
const TOKEN = 'a'.repeat(32);
/* 390x400 is an iPhone with the keyboard up, measured. */
const W = 390, H = 400;

let fails = 0, checks = 0;
const ok = m => { checks++; console.log('    ok   ' + m); };
const bad = m => { checks++; fails++; console.log('    FAIL ' + m); };

const serve = async p => {
  await require('./fake-sdk.js').offline(p);
  await p.route('http://app.local/**', r => {
    const n = r.request().url().split('app.local/')[1].split('?')[0]
      .split('#')[0] || 'index.html';
    const f = path.join(dir, n);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const t = n.endsWith('.json') ? 'application/json'
      : n.endsWith('.js') ? 'text/javascript'
      : n.endsWith('.png') ? 'image/png' : 'text/html';
    r.fulfill({ status: 200, contentType: t, body: fs.readFileSync(f) });
  });
};

(async () => {
  const b = await chromium.launch();

  /* THE PAYLOAD IS THE APP'S OWN, not one shaped here: a fixture that does
     not match the publisher is a guard aimed beside the thing. */
  const o = await b.newPage({ viewport: { width: 390, height: 844 } });
  await serve(o);
  await o.goto('http://app.local/index.html');
  await o.waitForTimeout(1200);
  await eng.loadShelf(o, eng.shelf(dir));
  const made = await o.evaluate(() => {
    const gift = L.giftPayload(
      S.catalog, S.bottles, S.wish, shelfProfileNow(), 'bz', Date.now(),
      'https://script.google.com/macros/s/x/exec', S.displayName || 'BZ',
      L.giftList(S.wish, S.catalog, S.bottles, allFlights(), 5),
      L.shelfPortrait(S.catalog, S.bottles, S.favs, null, S.scores));
    const held = L.ownedCounts(S.bottles);
    const names = Object.keys(S.catalog)
      .map(k => ({ k: k, n: (S.catalog[k] || {}).name || k, has: !!held[k] }))
      .filter(x => x.n && !L.giftIsStyle(x.n));
    const owns = (names.filter(x => x.has)[0] || {}).n || '';
    const doesnt = (names.filter(x => !x.has)[0] || {}).n || '';
    return { gift: gift, owns: owns, doesnt: doesnt };
  });
  await o.close();
  const gift = made.gift;
  console.log('  a published link: '
    + Object.keys(gift.own || {}).length + ' ownership hashes, '
    + ((gift.hints && gift.hints.lines) || []).length + ' hint lines, '
    + (gift.picks || []).length + ' already asked for');

  const p = await b.newPage({ viewport: { width: W, height: H } });
  await serve(p);
  await p.route('**/bz-apps/whisky/gift/**', r => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify(gift) }));
  /* THE SERVICE, COUNTED. The lookup is what the daily cap on a public link
     protects, so what matters is not only the answer but whether anything
     was spent to get it. */
  let asked = 0;
  await p.route('**://script.google.com/**', r => {
    asked++;
    r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ name: 'Something', sub: 'rye', tn: {} }) });
  });
  await p.goto('http://app.local/index.html#gift=' + TOKEN);

  /* 1. THE LINK OPENS. A page that never drew passes every question asked
        of it, so nothing below is believed until this does. */
  let drew = true;
  try {
    await p.waitForSelector('#giftScreen .sheet', { timeout: 20000 });
  } catch (e) { drew = false; }
  if (!drew) {
    bad('the link did not open - nothing below was measured');
    console.log('\n  ' + checks + ' checked, ' + fails + ' failed');
    await b.close();
    process.exit(1);
  }
  await p.waitForTimeout(500);
  ok('the link opens and draws its cards');

  /* 2. IT IS ITS OWN SCROLLER. body is a viewport-height flex column with
        overflow:hidden, so a child with no scroller of its own is clipped. */
  const how = await p.evaluate(() => ({
    gift: getComputedStyle(document.getElementById('giftScreen')).overflowY,
    body: getComputedStyle(document.body).overflowY }));
  if (how.gift === 'auto' || how.gift === 'scroll') {
    ok('#giftScreen is a scroller (overflow-y:' + how.gift + ')');
  } else {
    bad('#giftScreen has overflow-y:' + how.gift + ' inside a body that is '
      + how.body + ' - nothing on this page can scroll');
  }

  const ask = async what => {
    await p.fill('#giftAsk', what);
    await p.evaluate(() => {
      const bs = [...document.querySelectorAll('#giftScreen button')];
      const go = bs.filter(x => x.textContent.trim() === 'Ask')[0];
      if (go) go.click();
    });
    await p.waitForTimeout(2200);
    return p.evaluate(() => document.getElementById('giftScreen').innerText);
  };

  /* 3. A STYLE IS NOT A BOTTLE, and costs nothing. */
  const before = asked;
  const said = await ask('Kentucky Rye');
  if (said.indexOf('style, not a bottle') >= 0) {
    ok('a style is answered as a style, not as "not on the shelf"');
  } else {
    bad('"Kentucky Rye" was not answered as a style - the page said: '
      + said.split('\n').filter(x => x.trim()).slice(-2).join(' | '));
  }
  if (asked === before) ok('and it spent no lookup');
  else bad('a style spent ' + (asked - before) + ' lookup(s) asking the '
    + 'service to describe a bottling nobody makes');

  /* 4. AND A REAL BOTTLING STILL BUYS ONE, or step 3 is satisfied by a page
        that asks the service about nothing at all. */
  if (!made.doesnt) {
    bad('VACUOUS: no unowned bottling to ask about, so nothing proved that '
      + 'the service is still reached');
  } else {
    const was = asked;
    await ask(made.doesnt);
    if (asked > was) ok('a real bottling still reaches the service ("'
      + made.doesnt.slice(0, 34) + '")');
    else bad('"' + made.doesnt.slice(0, 34) + '" reached the service '
      + '0 times - every ask is being swallowed, so step 3 proved nothing');
  }

  /* 5. ONE HE OWNS IS FREE, which is the behaviour that already existed. */
  if (made.owns) {
    const was = asked;
    const t = await ask(made.owns);
    if (t.indexOf('Already on') >= 0) ok('a bottle he owns says so');
    else bad('"' + made.owns.slice(0, 34) + '" is on the shelf and the page '
      + 'did not say so');
    if (asked === was) ok('and it spent no lookup either');
    else bad('a bottle he already owns spent a lookup');
  }

  /* 6. AND THE ANSWER CAN BE READ, which is the fault that started this. */
  const m = await p.evaluate(() => {
    const g = document.getElementById('giftScreen');
    return { tall: g.scrollHeight, vp: g.clientHeight };
  });
  if (m.tall <= m.vp) {
    bad('VACUOUS: the page is ' + m.tall + 'px in a ' + m.vp + 'px box, so '
      + 'it never needed to scroll and this run judged nothing');
  } else {
    ok('the page is ' + m.tall + 'px in a ' + m.vp + 'px box, so '
      + (m.tall - m.vp) + 'px sits below the fold');
    const reach = await p.evaluate(() => {
      const g = document.getElementById('giftScreen');
      g.scrollTop = g.scrollHeight;
      const r = g.lastElementChild.getBoundingClientRect();
      const gr = g.getBoundingClientRect();
      return { moved: Math.round(g.scrollTop),
        bottom: Math.round(r.bottom), edge: Math.round(gr.bottom) };
    });
    if (reach.bottom <= reach.edge + 2) {
      ok('scrolling reaches the foot of the page (moved '
        + reach.moved + 'px)');
    } else {
      bad('the foot of the page stays ' + (reach.bottom - reach.edge)
        + 'px past the bottom edge after scrolling as far as it goes - the '
        + 'answer somebody just asked for cannot be read');
    }
  }

  console.log('\n  ' + checks + ' checked, ' + fails + ' failed');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
