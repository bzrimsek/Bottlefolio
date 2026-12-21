/* Every screen, at phone size, photographed and measured.
 *
 *   node shots.js [--keep]
 *
 * WHY. On 2026-09-15 a flight title was squashed to 22px of usable width
 * on a phone. Every check passed: the screen drew, the engine agreed with
 * it, the walk clicked through it, and nothing anywhere asked how WIDE
 * anything was. It was found by taking a screenshot and looking.
 *
 * So the screenshots are taken every build now, and the two faults that
 * can be measured are measured: a page that scrolls sideways, and an
 * element wider than the box it sits in. Both are invisible to a desktop
 * viewport and both are what a phone shows first.
 *
 * The images land in shots/ for somebody to flip through before a visual
 * release; the gate keeps them as an artifact. They are not compared to
 * stored images - a pixel comparison of a page whose content changes every
 * build fails for the wrong reason every time, and a check that cries wolf
 * is a check that gets turned off.
 */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const dir = __dirname;
const OUT = path.join(dir, 'shots');
const PHONE = { width: 390, height: 844 };      // iPhone 14/15, portrait
/* AND A DESKTOP, because nothing in this project had ever measured one. Every
   check in this file drove 390px, so a shelf column sized when it held ONE
   star and now holding five painted 19px under the Pour it button on 356 rows
   with every check green. 1024 is the narrowest ordinary laptop and is past
   the 560px breakpoint where the shelf becomes a seven-column table, which is
   the layout that went unmeasured. */
const DESK = { width: 1024, height: 900 };

let fails = 0, checks = 0;
function ok(w) { checks++; console.log('  ✓ ' + w); }
/* EIGHT LINES OF DETAIL, AND IT SAYS SO WHEN IT CUTS. A failure carrying
   twenty findings printed eight and gave no sign of the twelve it dropped,
   so three mutants read as if they had never fired when every one of them
   had. A check that hides what it found is as bad as one that cannot fail. */
function bad(w, d) {
  checks++; fails++;
  console.log('  ✖ ' + w);
  if (!d) return;
  const lines = String(d).split('\n');
  lines.slice(0, 8).forEach(l => console.log('      ' + l));
  if (lines.length > 8) {
    console.log('      … and ' + (lines.length - 8) + ' more');
  }
}

/* EACH SCREEN, THE FUNCTION THAT DRAWS IT, AND THE ELEMENT IT DRAWS INTO.
   THE ID IS NAMED HERE RATHER THAN IN A MAP FURTHER DOWN (2026-11-02). It
   WAS in a map, and two of its nine names were wrong: scr-log and scr-info
   do not exist and never did. getElementById answered null, no screen was
   switched on, and the photograph was of a blank page with the nav floated
   to the top - log.png had been that blank page for as long as anyone can
   tell. The measurement said "fits a 390px phone" each time, because it
   fell back to document.body and an empty body overflows nothing. Two of
   nine screens were neither photographed nor measured, and the check was
   green for both. An unknown id is a FAILURE now, not a fallback.

   `prep` is what the screen needs to be the thing it is named after: the
   pour history is the Pour screen with POUR.where set to it, which is why
   its id is scr-pour and not a screen of its own, and Rate your shelf is
   the Shelf screen with SHELF.tab set to it. A PANEL BEHIND A TAB IS
   MEASURED BY NOTHING UNLESS IT IS NAMED HERE: the 1-5 rungs were drawn on
   Taste and photographed with it, and moving them behind a tab would have
   taken them out of every phone measurement in this file. */
/* EVERY TAB THE NAV CAN REACH, and then the screens behind them.

   This list held nine screens and the nav holds eight tabs, which sounds
   like plenty until you line them up: shop, buddies and guide were in
   neither this file nor any other phone-size measurement. Buddies is where
   a tab sat cut in half at the edge of the glass, reported over and over,
   while this harness printed green for the quarter of the app it could
   see. A measurement that covers some screens is not a smaller version of
   one that covers all of them - it is a guarantee about a place nobody was
   looking for faults anyway.

   The check below reads TAB_RENDER out of the running app and fails if a
   tab is not in here, so the next screen added cannot go unphotographed
   the way these three did. */
const SCREENS = [
  ['home', 'renderHome', 'scr-home'],
  /* AND HOME ONCE SOMETHING HAS BEEN POURED. The recent block is drawn only
     where the log holds something, and the shelf files carry none - so the
     block, its rows and the Pour on them had never been drawn here. */
  ['homepoured', 'renderHome', 'scr-home', null, null, 'poured'],
  ['shelf', 'renderShelfTab', 'scr-shelf', null, 'shelf'],
  /* AND THE SHELF AS A LIST, which is where every row-level mark lives.
     The tab opens on its tiles, so the rows were measured by nothing. */
  ['shelflist', 'renderShelfTab', 'scr-shelf', null, 'shelf', 'list'],
  ['rate', 'renderShelfTab', 'scr-shelf', null, 'rate'],
  ['shop', 'renderShop', 'scr-shop'],
  /* THE REELS DRAW THE REELS AND NOTHING ELSE. The machine's payout is
     renderPayline, which TAB_RENDER.pour calls and this table did not - so
     the three glasses, their window, the whisky in them and the mark in an
     empty slot were measured by NOTHING, and 301 checks passed over a
     liquid sitting at 2.89:1 on the felt. The same hole as the shelf
     opening on its tiles. */
  ['pour', 'renderReels', 'scr-pour', null, null, 'payout'],
  ['buddies', 'renderBuddiesTab', 'scr-buddies'],
  /* AND THE STRIP WITH CIRCLES IN IT. The tabs held one per PERSON and
     `.ftab` is flex:1 1 0, so six buddies drew as "Bi...", "K...", "S..."
     on a real phone and nothing here measured it - this file drew the
     buddies tab with the fixture's own share list and never two circles
     beside All and the + . A truncated tab is the fault, so the tab row is
     a screen of its own. */
  ['circles', 'renderBuddiesTab', 'scr-buddies', null, null, 'circles'],
  /* AND STANDING ON ONE, which is a different screen: a circle tab draws
     the Venn, the room and the pour button for its own members, so the All
     tab measures none of it. */
  ['circleopen', 'renderBuddiesTab', 'scr-buddies', null, null, 'circleopen'],
  /* AND THE ALL TAB WITH A GROUP SWITCHED ON, which is the one shape of
     that card nothing here drew. `circles` leaves BUD.group empty, so
     groupOn answers nobody and the card draws its "switch somebody on"
     line instead of a diagram; `circleopen` draws the diagram and, being a
     circle, no switches beside it. So the two-column card - the switches
     and the answer side by side - was measured by neither, and its press
     targets are what sent the first attempt at that layout back at
     41.7px. The shelves OVERLAP, because a region holding nothing gets no
     hit shape and a diagram of nothing passes every question asked of it. */
  ['common', 'renderBuddiesTab', 'scr-buddies', null, null, 'common'],
  ['flights', 'renderFlights', 'scr-flights'],
  /* COOPER OPENS EVERY THREAD HIMSELF, so a fresh guide screen holds only
     HIS bubbles - and .said.mine is the one mark in this app drawn on a
     chrome ground. It was measured by nothing on every pass, which is how
     your own words came to be 1.32:1 at night. The setup says something. */
  ['guide', 'renderGuide', 'scr-guide', null, null, 'said'],
  ['log', 'drawHistTab', 'scr-pour', 'history'],
  ['map', 'renderMap', 'scr-map'],
  /* AND THE ZOOMED MAP IS A SECOND SCREEN. The world view draws COUNTRY
     pins and no distillery NAMES at all - measured, 0 of them - so the one
     text this app paints on its own artwork was measured by nothing, and
     every name on a zoomed map was 1.03:1 at night. A screen is measured
     at the zoom it is read at. */
  ['mapzoom', 'renderMap', 'scr-map', null, null, 'zoomed'],
  ['info', 'renderReference', 'scr-ref'],
  ['settings', 'renderSettings', 'scr-settings'],
  ['library', 'renderLibraryScreen', 'scr-library'],
  /* THE POUR TAB HAS FOUR STATES (L.POUR_WHERE) AND ONLY TWO WERE EVER
     PHOTOGRAPHED. `pour` is the At home reel and `log` is History; With a
     guest and Out were measured by nothing at phone size - the same shape
     as the three tabs this file drove past until 2026-11-02, and as a panel
     behind a closed tab. Last in the table on purpose: the room row leaves
     guests in S, and a screen measured after it would be measuring this
     row's fixture. */
  ['guest', 'renderGuest', 'scr-pour', 'guest'],
  ['away', 'renderAway', 'scr-pour', 'away'],
  /* AND THE LINEUP, WHOSE SLOT ROW IS THREE DIFFERENT GRIDS. A day COLUMN
     on a one-a-day calendar, a day BAND where a day holds several glasses,
     and no day at all for one sitting at a bar - so one of the three
     measured would leave the other two unmeasured, which is the shape of
     every hole this file has found. A blind lineup's hidden rows also paint
     no type edge, and that edge is the only colour mark a row carries. */
  /* THE LOG, WITH POURS IN IT. The fixture shelf logs nothing, so every
     pass here drew "Nothing logged yet" and the most-used list in the app
     was measured by NOTHING - which is how a date button came to read
     "Proof Dec 12, 2026" on every row of a phone, and how the X sat in a
     track of its own painted in the hairline token. The same hole as the
     shelf opening on its tiles. Three kinds of row, because they differ:
     one off the shelf with a score, one lineup glass, one pour out naming
     a bottle the shelf holds. */
  ['histlist', 'renderHistory', 'scr-pour', 'history', null, 'histlist'],
  ['lineup', 'renderLineup', 'scr-pour', 'lineup', null, 'lineup'],
  ['lineupgrp', 'renderLineup', 'scr-pour', 'lineup', null, 'lineupgrp'],
  ['lineupsit', 'renderLineup', 'scr-pour', 'lineup', null, 'lineupsit'],
  /* AND THE FINISHED ONES, which draw only once a card has no glass
     left. They were behind a chip and a modal until 2026-12-13 and are a
     list down the page now - a row per card with the one it opened
     underneath it - so a panel nothing names here is a panel measured by
     nothing. */
  ['lineuppast', 'renderLineup', 'scr-pour', 'lineup', null, 'lineuppast'],
  /* AND THE ROOM, which draws only once somebody is named: with nobody
     picked the ladder has no "anyone else here" row at all, so the control
     added on 2026-12-07 would have been measured by nothing on the one
     screen it lives on. */
  ['room', 'renderGuest', 'scr-pour', 'guest', null, 'room'],
  /* AND THE BOTTLE PAGE, WHICH IS NOT A TAB AND SO WAS MEASURED BY NOTHING.
     Every row above is reached from the nav; this one is reached by opening
     a bottle, so no pass in this file had ever drawn it - and the question
     that catches its fault was already here. Its instance rows were an
     inline flex with no gap and no wrap, and .chip shrinks by default, so
     three controls and a long label squeezed every button narrower than the
     text inside it and the words painted across the button beside them.
     Drawn with the fill rail up, because the rail takes the left of the page
     and the narrow row is where it goes wrong. */
  ['bottle', 'showBottle', 'scr-detail', null, null, 'bottle'],
  /* AND THE SAME PAGE WITH NOTHING OPEN. Pour is drawn only for a
     pourable bottling, so the row above measures the five-button block
     and never the four-button one. */
  ['bottlesealed', 'showBottle', 'scr-detail', null, null, 'sealed'],
  /* AND THE LAST FIVE SCREENS THE NAV DOES NOT REACH. The app holds
     seventeen and this file drove twelve: a flight being designed, the
     diagnostics page, a person, a buddy's shelf and Tidy your shelf were
     measured by nothing at all - which is how the bottle page came to carry
     five faults nobody had ever looked for. All seventeen now. */
  ['design', 'flightBuilder', 'scr-design'],
  ['diag', 'renderDiag', 'scr-diag'],
  ['tidy', 'openShelfTidy', 'scr-scan'],
  ['person', 'renderPerson', 'scr-person', null, null, 'person'],
  ['theirs', 'renderTheirShelf', 'scr-theirs', null, null, 'theirs']
];

/* AND THE SHEETS, WHICH NOTHING IN THIS PROJECT HAD EVER MEASURED. Every
   row above is a SCREEN, and a modal is not inside `.screen` at all - so
   the whole of this file walked the page BEHIND a sheet and nothing in it.
   Three faults shipped through that hole in two days: an edit sheet
   596px wide in a 366px frame, a field at the FOOT of a sheet taking focus
   and scrolling past the question above it, and a row of chips marking the
   pick with a class no rule paints. All of them are what this file already
   asks of a screen; none of them was ever asked of a sheet.

   A SHEET IS OPENED, NOT RENDERED. It is built by a function that writes
   into one persistent `#modal` node, so the fixture is a press rather than
   a draw - and `open` is run through new Function in the page, where the
   app's own top-level consts are in scope. */
const MODALS = [
  /* THE ONE EVERY NEW USER MEETS. It stands in front of the sign-in, so it
     is the first sheet a stranger sees and the only one they must read -
     three headed paragraphs, a link out to the policy and two buttons,
     which is the longest run of prose in any sheet in the app. A sheet
     this file does not name is measured by nothing. */
  ['terms', 'home', `S.terms = {}; showTerms(() => {})`],
  /* THE ONE THAT SHIPPED BROKEN. A long bottling name and three controls
     a row, which is the shape that overflowed. */
  ['lineupbuild', 'lineup', `lineupBuildSheet(LNP.rec.pours, LNP.rec, 'k')`],
  /* THE GUESS, which is chips above a field - the sheet that opened a
     keyboard on a question nobody had answered yet. */
  ['lineupguess', 'lineup', `lineupGuessSheet(LNP.rec, 0,
     L.lineupSlots(LNP.rec, S.lineupMine)[0], L.lineupAsks(LNP.rec))`],
  /* THE REVEAL, the longest sheet in the app: a verdict, five rungs, Want,
     a note box and a way back. */
  ['lineupreveal', 'lineup', `S.lineupMine = L.lineupMark(S.lineupMine,
     LNP.id, 0, { at: Date.now() });
     lineupOpen(LNP.rec, 0)`],
  /* THE CIRCLE SHEET. A field, a chip per buddy and two acts - the chips
     are what grows, so it is measured against a real list rather than the
     two the circles screen seeds. The buddies screen signs in and fills
     SHARED, which is what this sheet reads. */
  ['circlesheet', 'circles', `circleSheet(null)`],
  /* THE LONGEST LIST THE APP PUTS IN A SHEET. Thirty-three open bottles,
     capped at 46vh - which showed six of them, with no way to reach the
     rest, because the height sat on the element that clips rather than on
     a wrapper that scrolls. Built from the real shelf so the list is long
     enough to be cut off. */
  ['joinme', 'buddies', `showJoinMe(
     L.ownedProducts(S.catalog, S.bottles).slice(0, 33),
     { me: 'You', nik: 'Nik' }, [])`],
  /* THE QUESTION A FINISHED BOTTLE ASKS. Three wide answers, and the one
     that was unreachable until 2026-12-12 is the first of them. Seeded on
     a bottling the shelf does NOT hold, or the wishlist half is correctly
     absent and the sheet proves nothing about it. */
  ['whatnow', 'shelf', `(() => {
     const p = Object.values(S.catalog).filter(x =>
       x && x.k && !L.ownsIt(x.name, S.catalog, S.bottles))[0];
     if (!p) throw new Error('no unowned bottling to finish');
     askWhatNow(p.k, 'finished');
   })()`],
  /* AND A CONFIRM, which is the shape every destructive answer in the app
     is read in - two wide buttons read as one sentence. */
  ['confirm', 'shelf', `confirmAsk('Delete this bottling and everything '
     + 'recorded against it?', () => {}, 'Delete it')`]
];

/* THE LINEUP A SHEET IS OPENED ON, built through the app's own doors so the
   fixture cannot hold a shape the app does not write. Blind and asking all
   three questions, because that is the sheet with the most on it. */
const LINEUP_FIXTURE = `(() => {
  /* BUILT FROM BOTTLINGS THE SHELF OWNS, so the reveal's "who has this"
     line is drawn rather than correctly absent - a line that says nothing
     is the state this fixture must NOT be in, or the guard below passes on
     a sheet that never had the sentence to lose. */
  const all = L.ownedProducts(S.catalog, S.bottles);
  const pours = all.slice(0, 12).map(p => ({ name: p.name, k: p.k,
    sub: p.sub, proof: p.proof, msrp: p.msrp }));
  if (pours.length < 6) return 'SETUP had no owned bottlings to build a card from';
  /* AND THE FIRST SLOT IS SPELLED THE WAY A CARD SPELLS IT - shorter than
     the shelf's own row and carrying no key - because a fixture built from
     exact shelf names cannot tell a working guard from a broken one. Want
     is refused for an exact name by L.ownsIt whatever this screen does, so
     the mutant that offers it passed. This is BZ's real case: a card row
     that IS a bottle on the shelf and does not read like one. */
  const short = all.map(p => {
    const w = L.bottlingWords(p.name);
    for (let n = 2; n < w.length; n++) {
      const part = w.slice(0, n);
      const hits = all.filter(q => {
        const qw = L.bottlingWords(q.name);
        return part.every(x => qw.indexOf(x) >= 0);
      });
      if (hits.length === 1) return { say: part.join(' '), of: p.name };
    }
    return null;
  }).filter(Boolean)[0];
  if (!short) return 'SETUP found no bottling a card could abbreviate';
  if (L.ownsIt(short.say, S.catalog, S.bottles)) {
    return 'SETUP abbreviation still reads as owned, so Want is refused '
      + 'by the wishlist rule and this sheet proves nothing';
  }
  pours[0] = { name: short.say };
  const rec = L.lineupNew({ title: 'Saints and Sinners', days: 12,
    pours: pours, blind: true, ask: ['type', 'proof', 'price'] });
  if (!rec) return 'SETUP could not build the lineup';
  const id = 'fixture:1';
  S.lineups = Object.assign({}, S.lineups, { [id]: rec });
  LINEUP.open = id;
  /* TAKEN BACK OUT THE WAY THE SCREENS TAKE IT. lineupsAll attaches the id
     and whose it is; L.lineupSlots reads rec.id, so the bare record
     L.lineupNew answers is NOT what any screen is handed - every slot of it
     reads untasted, and a reveal opened on one silently shows the GUESS
     sheet instead. Both rows then measured the same sheet and reported the
     same 23 runs of text, which is what gave it away. */
  const got = lineupsAll().filter(r => r.id === id)[0];
  if (!got) return 'SETUP could not read back the lineup it just wrote';
  window.LNP = { id: id, rec: got };
  return 'ok';
})()`;

/* OPEN THE SHEET AND PROVE IT OPENED. A press that draws nothing leaves
   the page behind it standing, and every question below would then be
   asked of that page and pass - which is this file's oldest lesson about a
   check that cannot fail. */
async function drawModal(p, open) {
  return p.evaluate(([src, fix]) => {
    try { closeModal(); } catch (e) { /* none standing */ }
    const made = new Function('return ' + fix)();
    if (made !== 'ok') return made;
    try { new Function(src)(); }
    catch (e) { return 'OPEN THREW ' + e.message; }
    const m = document.getElementById('modal');
    if (!m || !m.getClientRects().length) return 'NO SHEET OPENED';
    if (!document.getElementById('overlay').classList.contains('on')) {
      return 'THE OVERLAY IS NOT ON';
    }
    /* A HEADER AND NOTHING ELSE is a sheet that built nothing: openModal
       writes the title and the close button before it calls the builder. */
    if (m.children.length < 2) return 'THE SHEET IS ONLY ITS HEADER';
    return 'ok';
  }, [open, LINEUP_FIXTURE]);
}

/* THE APP, OPENED ON THE REAL SHELF - the one door, so a second harness
   walking these same screens cannot quietly grade a different app. It was
   written inside the run below while one file used it; sameness.js walks
   SCREENS too, and a second copy of a boot is how two passes come to
   disagree about what they measured (30d). */
async function boot() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: PHONE, deviceScaleFactor: 2 });
  const threw = [];
  p.on('pageerror', e => threw.push(e.message));
  /* The SDK, answered here and signed out — see fake-sdk.js. */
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
  const shelf = eng.shelf(dir);
    /* THROUGH THE ONE SHELF LOADER (2026-11-02). Nine harnesses set
       S.bottles and S.custom by hand and none of them joined the shared
       library, so each graded his real shelf against a catalogue of 322
       entries in which 53 of his 356 owned bottlings did not exist.
       eng.loadShelf is the door, and it refuses a short catalogue. */
  await eng.loadShelf(p, shelf);
  await p.evaluate(() => {
    /* AND A LOG, because the cards that need one are otherwise never drawn and
       so are never measured: renderBuyVsDrink returns early without pours, and
       both faults BZ found by eye on 2026-10-03 - a card inside a card, and a
       label clipped to "BOUGH AGAI" - were in that card. His own log is in his
       account rather than this repo, and the card's LAYOUT does not depend on
       which whiskies were poured, only on there being pours. One to four pours
       of each of thirty owned keys fills all four quadrants. */
    const keys = Object.keys(L.ownedCounts(S.bottles)).slice(0, 30);
    S.history = keys.map((k, i) => ({ at: Date.now() - i * 86400000,
      pours: new Array((i % 4) + 1).fill(k) }));
    save_();
  });
  return { b, p, threw };
}

/* DRAWING A SCREEN IS ONE ACT, so the phone pass and the desktop pass
   cannot disagree about how a screen is reached. It was inline in the
   phone loop; a second copy for desktop would be sixty lines holding every
   panel switch and named fixture twice (rule 30d), and the copy would be
   the one that went stale. */
async function drawScreen(p, entry) {
  const [, fn, id, where, tab, setup] = entry;
    return p.evaluate(([f, scrId, wh, tb, set]) => {
      /* A SCREEN DRAWN *FOR* SOMETHING TAKES IT AS AN ARGUMENT. Every tab
         render takes none, and passing undefined to one is the same as
         calling it bare; a detail page has to be told what it is showing. */
      let arg;
      if (typeof window[f] !== 'function') return 'MISSING ' + f;
      document.querySelectorAll('.screen').forEach(s =>
        s.classList.remove('on'));
      /* NO FALLBACK. A name that matches no element is the fault, not a
         reason to photograph whatever was left on screen. */
      const scr = document.getElementById(scrId);
      if (!scr) return 'NO SCREEN ' + scrId;
      scr.classList.add('on');
      /* SETTING POUR.where DRAWS NOTHING. renderPourWhere is what hides
         and shows the four panels, and without it the At home reel stays up
         - so three rows added on 2026-12-07 photographed that reel under
         three other names and passed, and `log` had been doing it since it
         was added. The road's own render is the fn; this is the switch. */
      if (wh && typeof POUR === 'object') {
        POUR.where = wh;
        try { renderPourWhere(); }
        catch (e) { return 'SWITCH THREW ' + e.message; }
      }
      if (tb && typeof SHELF === 'object') SHELF.tab = tb;
      /* A STATE THE SCREEN CANNOT REACH ON ITS OWN, named rather than
         passed as code: S, L and GUEST are top-level consts and not on
         window, so a string run through new Function would be resolving
         them in the wrong place - the same trap the walk's probes hit. An
         unknown name is the fault, not a reason to photograph the screen
         without its fixture. */
      /* THE SHELF'S LIST, WHICH AN UNTOUCHED SHELF DOES NOT SHOW. The tiles
         are what the tab opens on, so every row-level mark - the proof
         spine above all - was drawn by nobody when this file ran, and a
         band painted the colour of its own card passed every check. The
         wide pass had already learned this and turned the list on for
         itself; the colour, type and tap passes had not. */
      if (set === 'list') {
        S.shelfSub = 'all';
      } else if (set === 'poured') {
        /* HOME WITH SOMETHING IN THE LOG, which no pass here had ever
           drawn. The sealed shelf files carry bottles and no history, so
           Home's recent block was absent on every run and the Pour control
           on it - the one somebody uses to pour the same thing again - was
           measured by nothing. The same hole as the shelf opening on its
           tiles. Through L.logEntry, the one door that makes a pour row, so
           the fixture cannot hold a shape the app does not write. */
        const b = (S.bottles || []).filter(x => L.pourable(x.k, S.bottles))[0]
          || (S.bottles || [])[0];
        if (!b) return 'SETUP found no bottle to pour';
        S.history = (S.history || []).concat(
          [L.logEntry('pour', { k: b.k }, L.todayISO())]);
      } else if (set === 'room') {
        const a = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
        const b = L.guestAdd(a.guests, 'Mo Tanaka', Date.now());
        if (!a || !b) return 'SETUP could not add the guests';
        S.guests = b.guests;
        GUEST.who = a.key;
        GUEST.others = [b.key];
      } else if (set === 'said') {
        /* A LINE OF YOUR OWN IN THE THREAD. Through L.guideThread, which is
           the one door that adds a turn, so the fixture cannot hold a shape
           the app does not write. */
        S.guide = L.guideFresh();
        S.guide.thread = L.guideThread(S.guide.thread, 'you',
          'what should I pour tonight?');
      } else if (set === 'person') {
        /* A PERSON IS A ROW OUT OF L.guestPeople, and the screen returns
           without drawing when PERSON is unset - so the fixture is the
           screen. A guest who has had something poured to them, because a
           person with no pours is the empty state and not this page. */
        const a = L.guestAdd(S.guests, 'Ren Takeda', Date.now());
        if (!a) return 'SETUP could not add the guest';
        S.guests = a.guests;
        PERSON = L.guestPeople(S.guests, {}, false)
          .filter(r => r.key === a.key)[0];
        if (!PERSON) return 'SETUP could not find the person it just added';
      } else if (set === 'theirs') {
        /* A BUDDY'S SHELF IS A LIST HANDED IN, so the fixture is a real
           list off the real catalogue rather than a made-up one: the row
           that goes wrong is the one with a long name and a price. */
        const all = Array.isArray(S.catalog) ? S.catalog
          : Object.values(S.catalog || {});
        const list = all.slice(0, 40);
        if (list.length < 10) return 'SETUP had no catalogue to show';
        THEIRS = { title: 'Nik\u2019s shelf', list: list, opts: {} };
      } else if (set === 'bottle') {
        /* THE WORST ROW THERE IS: two bottles, one open and one sealed, so
           the sealed one draws the stages slider and the lock beside a
           label naming the date. Chosen off the real shelf by a
           sorted key rather than whichever came first, so the screen
           measured does not move when the snapshot is refreshed. */
        const keys = [...new Set((S.bottles || []).map(b => b.k))].sort();
        const k = keys.filter(key => {
          const mine = L.myBottles(key, S.bottles);
          return mine.length > 1 && mine.some(b => L.isSealed(b))
            && mine.some(b => L.isOpen(b));
        })[0];
        if (!k) return 'SETUP found no bottle with an open and a sealed one';
        S.showFill = true;
        arg = k;
      } else if (set === 'sealed') {
        /* A SEALED BOTTLE HAS NO POUR, and the row above cannot show it:
           every sealed bottle on the real shelf is a second bottle of
           something already open, so that page always draws Pour - and the
           action block reflowed into two lines each ending in a hole with
           all 493 checks green. A bottling is ADDED rather than an open one
           flipped, because a fixture that reseals the shelf lies to every
           screen drawn after it, and it is keyed so the desktop pass finds
           the one the phone pass made rather than adding a second. */
        const own = L.ownedCounts(S.bottles) || {};
        const spare = Object.values(S.catalog || {})
          .filter(x => x && x.k && !own[x.k])
          .sort((a, b) => (a.k < b.k ? -1 : 1))[0];
        if (!spare) return 'SETUP found no unowned bottling to seal';
        S.bottles = (S.bottles || []).filter(b => b.id !== 'shots-sealed');
        S.bottles.push({ id: 'shots-sealed', k: spare.k,
          status: 'sealed', got: L.todayISO() });
        if (L.pourable(spare.k, S.bottles)) return 'SETUP could not seal it';
        arg = spare.k;
      } else if (set === 'circles') {
        /* THE FIXTURE IS SIGNED OUT, so this screen draws a Sign in card
           and no strip at all - and all 460 checks passed over it, which is
           a screen switched on and left empty answering every question
           asked of it. The buddies are built here. */
        /* AND SIGNED IN, because renderBuddiesTab returns a Sign in card
           without FB.user and draws no strip at all - which is how this
           row passed 460 checks measuring an empty screen on its first
           run. A pass that measured nothing must not read like a pass. */
        FB.user = { uid: 'c-me', displayName: 'You' };
        SHARED.shelves = { 'c-b1': { name: 'Nik', bottles: [] },
                           'c-b2': { name: 'Tyson', bottles: [] } };
        SHARED.names = { 'c-b1': 'Nik', 'c-b2': 'Tyson' };
        SHARED.granted = { 'c-b1': true, 'c-b2': true };
        SHARED.outList = ['c-b1', 'c-b2'];
        /* AND GUESTS, because the sheet draws a SECOND chip row for them
           and a fixture with none would measure half of it. */
        S.guests = { 'c-g1': { name: 'Ren Takeda' },
                     'c-g2': { name: 'Mo Tanaka' } };
        /* FROM NOTHING EACH TIME. This runs once at phone width and again
           at 1024, so adding to whatever is there left the desktop pass
           with four circles and six tabs. */
        S.circles = {};
        const made = L.circleAdd(S.circles, 'Neighbours', ['c-b1'],
          Date.now());
        const two = L.circleAdd(made.circles, 'Golf league', ['c-b2'],
          Date.now() + 1);
        if (!made || !two) return 'SETUP could not make the circles';
        S.circles = two.circles;
        /* AND A THIRD WHO HAS NOT SHARED BACK AND HAS BEEN ASKED. Their
           "Asked - waiting" chip wraps inside the switch row and makes
           that tile TALLER, which is the only state in which `.roomgrid`
           stretches its neighbours - and the stretch is the whole subject
           of the tile check below. A row of equal tiles proves nothing. */
        /* A REAL NAME IS LONGER THAN A TEST NAME, which is this file's own
           lesson about the Venn captions met again: a name that wraps to
           two lines makes its tile taller at EVERY width, where the Asked
           chip only wraps on a phone. Both are real, and together they
           stretch the row at 390 and at 1024. */
        SHARED.names['c-b3'] = 'Bryse Alexander-Whitfield';
        SHARED.outList = SHARED.outList.concat([
          { uid: 'c-b3', name: 'Bryse Alexander-Whitfield' }]);
        SHARED.out = 1;
        S.asked = { 'c-b3': { at: Date.now() - 2 * 86400000 } };
        /* AND A FOURTH, so the TALL one shares a grid row with a short
           one. The grid is two columns here, and a tall tile sitting alone
           on the last row stretches nobody - which is the state the first
           version of this measured and passed on the fault itself. */
        SHARED.shelves['c-b4'] = { name: 'Mo', bottles: [] };
        SHARED.names['c-b4'] = 'Mo';
        SHARED.granted['c-b4'] = true;
        SHARED.outList = SHARED.outList.concat([
          { uid: 'c-b4', name: 'Mo' }]);
        BUD.panel = 'all';
        BUD.person = null;
      } else if (set === 'common') {
        FB.user = { uid: 'c-me', displayName: 'You' };
        /* OFF THE REAL SHELF, so the overlap is real bottlings this app can
           name rather than invented keys - shelfSetOf keys a full entry and
           a thin one differently, and a made-up key meets none of the 391. */
        const ks = S.bottles.slice(0, 3).map(b => b.k);
        const cat = {};
        ks.forEach(k => { cat[k] = S.catalog[k]; });
        const sh = (n, take) => ({ name: n, catalog: cat,
          bottles: ks.slice(0, take).map((k, i) => ({ id: n + i, k: k,
            status: 'open' })) });
        /* TWO AND THREE, so neither circle contains the other and all three
           regions of the diagram carry a count - the overlap included, which
           is the smallest target on it. */
        SHARED.shelves = { 'c-b1': sh('Nik', 2), 'c-b2': sh('Tyson', 3) };
        SHARED.names = { 'c-b1': 'Nik', 'c-b2': 'Tyson' };
        SHARED.granted = { 'c-b1': true, 'c-b2': true };
        SHARED.outList = ['c-b1', 'c-b2'];
        S.circles = {};
        /* ONE SWITCHED ON. Two people would draw three circles, whose hit
           shapes are the numbers; one draws the two circles and the lens,
           which is the pair of shapes this card's own layout can squeeze. */
        BUD.group = { 'c-b1': true };
        BUD.panel = 'all';
        BUD.person = null;
      } else if (set === 'circleopen') {
        /* SHELVES THAT OVERLAP AND BOTH SWITCHED ON, because the Venn is
           drawn for who is switched on and the circles fixture's buddies
           hold no bottles at all - a diagram of nothing passes every
           question asked of it. */
        FB.user = { uid: 'c-me', displayName: 'You' };
        const sh = n => ({ name: n,
          catalog: { ca: { k: 'ca', name: 'A Shared Bottling', proof: 92 },
                     cb: { k: 'cb', name: 'Another One', proof: 100 } },
          bottles: [{ id: n + '1', k: 'ca', status: 'open' },
                    { id: n + '2', k: 'cb', status: 'open' }] });
        SHARED.shelves = { 'c-b1': sh('Nik'), 'c-b2': sh('Tyson'),
                           'c-b3': sh('Mo') };
        SHARED.names = { 'c-b1': 'Nik', 'c-b2': 'Tyson', 'c-b3': 'Mo' };
        SHARED.granted = { 'c-b1': true, 'c-b2': true, 'c-b3': true };
        SHARED.outList = ['c-b1', 'c-b2', 'c-b3'];
        /* TWO GUESTS IN THE CIRCLE, so the card that names them is drawn
           and measured - it is the one part of a circle tab that no other
           screen in this table can reach. */
        S.guests = { 'c-g1': { name: 'Ren Takeda' },
                     'c-g2': { name: 'Mo Tanaka' } };
        S.circles = {};
        const made = L.circleAdd(S.circles, 'Golf league',
          ['c-b1', 'c-b2'], Date.now(), ['c-g1', 'c-g2']);
        if (!made) return 'SETUP could not make the circle';
        S.circles = made.circles;
        BUD.group = { 'c-b1': true, 'c-b2': true, 'c-b3': true };
        BUD.panel = made.key;
        BUD.person = null;
      } else if (set === 'histlist') {
        const all = Array.isArray(S.catalog) ? S.catalog
          : Object.values(S.catalog || {});
        const own = all.filter(p => L.pourable(p.k, S.bottles));
        if (own.length < 2) return 'SETUP found no pourable bottle';
        const day = L.todayISO();
        S.history = [
          L.logEntry('pour', { k: own[0].k }, day),
          Object.assign(L.logEntry('pour',
            { k: null, away: own[1].name }, day), {}),
          Object.assign(L.logEntry('pour',
            { k: null, away: 'A Card Bottling Nobody Here Owns' }, day),
            { ln: 'Saints and Sinners 12 days', slot: 0 })
        ];
        S.scores = Object.assign({}, S.scores,
          { [own[0].k]: L.scoreRecord(4) });
      } else if (set && set.indexOf('lineup') === 0) {
        /* A LINEUP IS SOMEBODY ELSE'S CARD and the panel draws nothing at
           all without one. The pours come off the real catalogue so each
           row carries a real type and a real name length; the sitting is
           5 glasses at a bar and the calendars are 12. */
        const sit = set === 'lineupsit';
        const past = set === 'lineuppast';
        const n = sit ? 5 : 12;
        const all = Array.isArray(S.catalog) ? S.catalog
          : Object.values(S.catalog || {});
        const pours = all.slice(0, n)
          .map(p => ({ name: p.name, sub: p.sub, proof: p.proof }));
        if (pours.length < n) return 'SETUP had no catalogue to read';
        const rec = L.lineupNew({
          title: sit ? 'Buffalo Trace tour' : '12 Days of Christmas',
          days: sit ? 1 : (set === 'lineupgrp' ? 6 : 12),
          blind: !sit, ask: ['type', 'proof', 'price'],
          pours: pours, at: sit ? 'Buffalo Trace' : '' });
        if (!rec) return 'SETUP could not build a lineup';
        S.lineups = { 'me:1000': rec };
        /* AND ONE GLASS DRUNK, so a shown row AND a hidden row are both on
           the screen - a pass that only ever sees hidden rows measures half
           of what a blind lineup draws. */
        S.lineupMine = L.lineupMark({}, 'me:1000', 0, L.todayISO());
        /* AND ONE GLASS IS WRITTEN ABOUT, so the status cell that
           says a note exists is drawn at both widths. A mark no
           fixture produces is measured by nothing. */
        S.lineupMine = L.lineupSetNote(S.lineupMine, 'me:1000', 0,
          'Sweet, short finish');
        /* AND ONE GLASS GUESSED AT, so the head card's tally is drawn.
           A line no fixture produces is a line measured by nothing. */
        S.lineupMine = L.lineupSetGuess(S.lineupMine, 'me:1000', 0,
          { type: 'bourbon', proof: 105, price: 60 });
        LINEUP.open = 'me:1000';
        /* AND THE WHOLE CARD DRUNK for the history row, which is the one
           state that puts a card in that list: finished IS "no slot left
           untasted", derived rather than stamped, so there is no flag to
           set. It is opened too, because a row that never opens leaves the
           card it reveals measured by nothing. */
        if (past) {
          L.lineupSlots(rec, null).forEach((sl, i) => {
            S.lineupMine = L.lineupMark(S.lineupMine, 'me:1000', i,
              L.todayISO());
          });
          LINEUP.past = 'me:1000';
        }
      } else if (set === 'zoomed') {
        /* THE MAP, OPENED ON A COUNTRY, the way pressing its chip opens it:
           L.viewFor for the box and a cleared detail set so the geometry
           catches up. Written any other way the pins stay the world's and
           no name is drawn - which is how this screen came to be measured
           at a zoom that has no labels on it. */
        const places = L.mapPlaces(S.catalog, MAPDATA, S.bottles, null);
        const open = places.filter(x => x.opens)[0];
        if (!open) return 'SETUP found no country that opens';
        M.at = open.opens;
        M.view = L.viewFor(open, M.full);
        M.detail = null;
      } else if (set && set !== 'payout') {
        return 'SETUP unknown: ' + set;
      }
      try { window[f](arg); } catch (e) { return 'THREW ' + e.message; }
      /* AND THE PAYOUT IS DRAWN AFTER THE REELS, not before: it is a second
         render rather than a fixture, which is why it cannot sit with the
         setups above. */
      /* AND THE CIRCLE TAB MUST HAVE DRAWN ITS VENN AND ITS TWO TILES. A
         circle tab is the whole tab about those people, so a screen that
         narrowed nothing - or drew a diagram of nobody - would answer every
         question on this page while measuring the All tab again. */
      /* THE TWO COLUMNS, OR THE FIXTURE PROVED NOTHING. A card drawing the
         switches and no diagram, or a diagram and no switches, passes every
         question the walk below asks of it - and either is a collapse back
         to the single column this row exists to measure. */
      if (set === 'common') {
        const row = document.querySelector('#buddiesBody .commonrow');
        if (!row) return 'SETUP drew no .commonrow';
        if (!row.querySelector('.commonpick .swrow')) {
          return 'SETUP drew no switches in the left column';
        }
        const vn = row.querySelector('.commonvenn svg.venn');
        if (!vn) return 'SETUP drew no diagram in the right column';
        if (!row.querySelectorAll('.vhit').length) {
          return 'SETUP drew a diagram with no pressable region';
        }
        const a = row.querySelector('.commonpick').getBoundingClientRect();
        const b = row.querySelector('.commonvenn').getBoundingClientRect();
        /* SIDE BY SIDE AT THE WIDE WIDTH AND STACKED ON A PHONE, which is
           the whole point of the row - asserted per width rather than
           hoped for, since a rule that never applies looks identical to
           one that does on the pass that cannot see it. */
        const beside = Math.abs(a.top - b.top) < 8;
        if (window.innerWidth >= 700 && !beside) {
          return 'SETUP stacked the card at ' + window.innerWidth + 'px';
        }
        if (window.innerWidth < 700 && beside) {
          return 'SETUP put the card side by side at '
            + window.innerWidth + 'px';
        }
      }
      if (set === 'circleopen') {
        const cb = document.getElementById('buddiesBody');
        if (!cb || !cb.querySelector('svg.venn')) {
          return 'SETUP drew no Venn on the circle tab';
        }
        const ct = cb.querySelectorAll('.rc-open').length;
        if (ct !== 2) {
          return 'SETUP drew ' + ct + ' tiles, wanted the circle\u2019s 2';
        }
        if (!/Mo Tanaka/.test(cb.textContent || '')) {
          return 'SETUP drew no card for the circle\u2019s guests';
        }
        if (cb.querySelectorAll('.swrow').length) {
          return 'SETUP drew switches on a circle, where being in it is '
            + 'the switch';
        }
      }
      /* AND YOUR OWN BUBBLE MUST BE ON THE SCREEN. A setup that writes
         state the render then ignores is a fixture proving nothing, which
         is the whole reason this mark went unmeasured in the first place. */
      if (set === 'said'
          && !document.querySelectorAll('#guideThread .said.mine .bubble').length) {
        return 'SETUP drew no bubble of your own';
      }
      /* AND THE SLOTS MUST BE ON THE SCREEN. A setup that writes a lineup
         the render then ignores is a fixture proving nothing. */
      if (set && set.indexOf('lineup') === 0
          && !document.querySelectorAll('#lineupBody .item.lncols').length) {
        return 'SETUP drew no lineup slots';
      }
      /* AND THE NOTED MARK MUST BE ONE OF THEM, or the cell this setup
         widened a column for is a cell nothing measures. */
      if (set && set.indexOf('lineup') === 0
          && ![...document.querySelectorAll('#lineupBody .item.lncols .st')]
            .some(e => /noted/.test(e.textContent))) {
        return 'SETUP drew no noted glass';
      }
      /* AND THE TALLY MUST BE ON THE HEAD CARD, or the one line that says
         how the guessing is going is drawn in no measured screen. */
      /* AND THE HISTORY ROW MUST BE ON THE SCREEN for that setup, or the
         list this row exists to measure is a list nothing drew. */
      if (set === 'lineuppast'
          && !/History \(\d+\)/.test(
            (document.getElementById('lineupBody') || {}).textContent || '')) {
        return 'SETUP drew no history list';
      }
      if (set && set.indexOf('lineup') === 0 && set !== 'lineupsit'
          && !/Guessed \d+ of \d+/.test(
            (document.getElementById('lineupBody') || {}).textContent || '')) {
        return 'SETUP drew no guess tally';
      }
      /* THE TABS MUST BE THERE. This row passed 460 checks on its first
         run measuring a Sign in card, because renderBuddiesTab returns
         one without FB.user and draws no strip at all. */
      if (set === 'circles') {
        const t = document.querySelectorAll('#buddyStrip .ftab');
        if (t.length !== 4) {
          return 'SETUP drew ' + t.length + ' tab(s), wanted All, two '
            + 'circles and the plus';
        }
        /* A CARD THAT LOOKS LIKE ONE TARGET IS ONE. `.roomgrid` stretches
           every cell to the tallest in its row - the one carrying an
           Asked chip - and the button holding the name and the numbers
           took only its own content, so two thirds of a buddy's card was
           dead under the hand cursor `.roomcell` gives every tile, because
           the ROOM's tiles are buttons themselves ("clicking these boxes
           no longer does anything"). Nothing here measured a tile's
           INSIDE: the tap scan asks whether a control is big enough, never
           whether the card around it does anything at all. */
        /* THE SLACK FALLS BELOW THE CONTROLS, not above them. The switch
           row follows the button in normal flow, so a button that does not
           grow leaves the whole stretch as empty card UNDER the switches -
           which is why measuring the gap between the two read 8px either
           way and would have passed on the fault itself. */
        const sz = [...document.querySelectorAll('.roomgrid .roomcell')]
          .map(l => {
            const b = l.querySelector('.rc-open');
            const d = l.querySelector('.rc-d');
            if (!b || !d) return null;
            const cr = l.getBoundingClientRect();
            return { cell: Math.round(cr.height),
              ctls: d.children.length,
              under: Math.round(cr.bottom
                - d.getBoundingClientRect().bottom) };
          }).filter(Boolean);
        if (sz.length < 4) {
          return 'SETUP measured ' + sz.length + ' tile(s), wanted 4';
        }
        /* AND A ROW OF EQUAL TILES PROVES NOTHING, which is why one
           person above carries a long name and an Asked chip. The test is
           STRUCTURAL, not a height: at 1024 all four cells are stretched
           to 191 and comparing them to the shortest finds no difference
           at all - a ragged row reading as a tidy one, which would have
           excused the check from running at the one width it had most to
           say about. A switch row carrying more controls than its
           neighbour is what makes the row ragged in the first place. */
        const kids = sz.map(x => x.ctls);
        if (Math.max(...kids) - Math.min(...kids) < 1) {
          return 'SETUP drew tiles whose switch rows all hold '
            + kids[0] + ' control(s), so no tile is taller than its '
            + 'neighbours and the dead card this measures cannot appear';
        }
        /* 12px of card padding is the inset, not somewhere to press. */
        const bad = sz.filter(x => x.under > 20);
        if (bad.length) {
          return bad[0].under + 'px of a ' + bad[0].cell + 'px tile sits '
            + 'below its switches doing nothing, on a card whose cursor '
            + 'calls it clickable';
        }
      }
      /* AND THE ZOOM MUST HAVE DRAWN NAMES. A map that stayed on the world
         answers every question below while measuring the screen above it,
         which is the fixture-proves-nothing fault this row exists to fix. */
      if (set === 'zoomed') {
        const named = [...document.querySelectorAll('#scr-map svg .pin text')]
          .filter(t => t.getClientRects().length
            && !/^[0-9]+$/.test((t.textContent || '').trim()));
        if (named.length < 3) {
          return 'SETUP drew ' + named.length + ' distillery name(s), '
            + 'wanted at least 3';
        }
      }
      if (set === 'payout') {
        try { renderPayline(); }
        catch (e) { return 'PAYLINE THREW ' + e.message; }
        if (!document.querySelectorAll('#payline .glass').length) {
          return 'PAYLINE drew no glasses';
        }
      }
      /* AND IT MUST HAVE DRAWN SOMETHING. A screen switched on and left
         empty is what the two wrong ids produced, and an empty box passes
         every measurement below. */
      if (!scr.innerText.trim()) return 'DREW NOTHING into ' + scrId;
      /* AND THE ROAD'S OWN PANEL MUST BE THE ONE SHOWING. The test above
         reads the WHOLE screen, which carries a masthead and a tab row
         whatever road is up - so it passes on a screen whose panel never
         opened, which is exactly how the wrong reel was measured four
         times over. Named per road, and an unknown road is the fault. */
      const PANEL = { home: 'pourHome', away: 'awayBody',
                      guest: 'guestBody', history: 'histBody',
                      lineup: 'lineupBody' };
      if (wh) {
        const pid = PANEL[wh];
        if (!pid) return 'NO PANEL NAMED for road ' + wh;
        const panel = document.getElementById(pid);
        if (!panel) return 'NO PANEL ' + pid;
        if (panel.hidden) return 'PANEL ' + pid + ' is still hidden';
        if (!panel.innerText.trim()) return 'PANEL ' + pid + ' drew nothing';
      }
      return 'ok';
    }, [fn, id, where, tab, setup || null]);
}

/* THE TABLES ARE SHARED, NOT COPIED. sameness.js asks what every screen
   has in common, which means walking exactly the screens this file walks:
   a list of its own would drift, and the screen that fell out of it would
   be the one nobody was comparing. */
module.exports = { SCREENS, MODALS, drawScreen, boot, PHONE, DESK };

/* RUN ONLY WHEN THIS FILE IS THE ONE INVOKED, so sameness.js can require
   the tables and the draw without starting a second photograph run. */
if (require.main === module) (async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
  const { b, p, threw } = await boot();

  /* EVERY SHAPE THE MARKUP ACTUALLY BUILDS, gathered across the screens and
     judged ONCE below. A dead rule is not a screen's fault and cannot be
     judged per screen: a declaration is dead when every place its class is
     used overrules it, so one screen can only ever see part of the answer.

     AND THE SCREENS THIS FILE DRAWS ARE NOT ALL THE SCREENS. The DOM is the
     exact answer for a shape that is on one of them and says nothing about
     the rest - `recent gaplist` and `item scanrow` are both built on screens
     no row here reaches, and both carried a dead rule. So the source is read
     too, at the three places a class list is a class list BY CONTRACT: the
     second argument of el(), the right-hand side of .className, and a
     class attribute. A concatenated fragment is deliberately NOT matched:
     half a shape can only ever make a rule look MORE alive, which is the
     safe direction, where guessing at fragments reads 'btn-gold' out of
     `'btn wide ' + (pool ? '' : 'btn-gold')` as a solo use and clears the
     very rule that is dead. */
  const shapes = [];
  {
    const app = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    [/\bel\('[a-z0-9]+',\s*'([A-Za-z0-9_ -]+)'/g,
     /\.className\s*=\s*'([A-Za-z0-9_ -]+)'/g,
     /\bclass="([A-Za-z0-9_ -]+)"/g].forEach(re => {
      let mm;
      while ((mm = re.exec(app))) {
        const t = mm[1].trim().split(/\s+/).filter(Boolean).sort();
        if (t.length) shapes.push(t.join(' '));
      }
    });
  }

  /* WHAT A PHONE ACTUALLY SHOWS. Measured per screen, because a page that
     scrolls sideways does it on one screen and not the others. */
  const measure = (rootSel) => p.evaluate((rs) => {
    const doc = document.scrollingElement || document.documentElement;
    const wide = [];
    /* ONE WALK, TWO ROOTS. A sheet is not a screen - it is not inside
       `.screen` at all - so every question this file asks was asked of the
       page behind it and of nothing in it. Handed a root the whole pass
       runs INSIDE that element: the document-wide walks follow it, the nav
       is left out because a sheet does not draw one, and the page width
       becomes the sheet's own. Rooted at `.screen.on` by default, so the
       screen pass is unchanged. */
    const on = document.querySelector(rs || '.screen.on');
    if (!on) return { noScreen: true };
    const scope = rs ? on : document;
    on.querySelectorAll('*').forEach(n => {
      if (!(n.scrollWidth > n.clientWidth + 2 && n.clientWidth > 0)) return;
      /* A DRAWING IS NOT A PARAGRAPH. An SVG's own width bears no relation
         to the text inside it, and asking reports every chart label on the
         Home screen as overflowing something. */
      if (n.ownerSVGElement || n.tagName === 'svg') return;
      const s = getComputedStyle(n);
      /* A box that says it scrolls is MEANT to be wider than its frame -
         a table, a chart, a code block. That is the fix, not the fault. */
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') return;
      /* AND SO IS A LINE THAT SAYS IT TRUNCATES. A long bottle name cut
         off with an ellipsis is the design: the shelf has three hundred of
         them and they are meant to sit on one line. What is NOT the design
         is text that simply stops, with nothing to say it was cut - which
         is what a squashed column looks like. */
      if (s.textOverflow === 'ellipsis') return;
      const txt = (n.textContent || '').trim().slice(0, 50);
      if (!txt) return;
      wide.push(String(n.className || n.tagName) + ' (' + n.clientWidth
        + 'px holds ' + n.scrollWidth + 'px): ' + txt);
    });
    /* A CARD INSIDE A CARD, and cards that do not share a gutter. Neither
       overflows anything, so the measurement above cannot see either: a nested
       card is a correctly laid out card in the wrong place (2026-10-03). */
    /* AND A CONTROL CUT OFF IN A BOX NOBODY CAN SCROLL. The sideways
       question below asks about WIDTH; this asks about height - how a list
       comes to show six of thirty-three bottles with no way to reach the
       rest. Three times in this app now: the gaps list clipped by
       `.recent`'s own overflow:hidden, the same rule on the shelf tools,
       and Join me for a pour, which set a max-height straight onto the
       clipping element instead of wrapping it. Each was an INLINE STYLE,
       which no other check here can read, so it is asked of the rendered
       box rather than of the stylesheet.

       A CONTROL, NOT A WORD. The first draft reported any box taller than
       its frame and found 242 on the shelf alone - every two-line name
       clamp and every row with a fixed height, all of them deliberate
       truncation with an ellipsis to say so. A clipped SENTENCE is a
       design decision; a clipped BUTTON is a destination nobody can reach,
       which is the same line the tap-target scan draws. */
    const cut = [];
    on.querySelectorAll('*').forEach(n => {
      if (!(n.scrollHeight > n.clientHeight + 2 && n.clientHeight > 0)) return;
      const cs = getComputedStyle(n);
      if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') return;
      /* A BOX THAT IS NOT CAPPED CLIPS NOTHING - it is as tall as what is
         in it and the page scrolls. Only one told to stop can cut off. */
      if (cs.maxHeight === 'none' && cs.height === 'auto') return;
      const floor = n.getBoundingClientRect().bottom;
      const lost = [...n.querySelectorAll('button, a, [role="button"], '
        + 'input, select, textarea')]
        .filter(c => c.getClientRects().length
          && c.getBoundingClientRect().top >= floor - 2);
      if (!lost.length) return;
      cut.push(String(n.className || n.tagName).slice(0, 24)
        + ' shows ' + Math.round(n.clientHeight) + ' of '
        + Math.round(n.scrollHeight) + 'px, putting ' + lost.length
        + ' control(s) out of reach');
    });

    const nested = [...on.querySelectorAll('.sheet .sheet')]
      .map(n => (n.className || '') + ': '
        + (n.textContent || '').trim().slice(0, 40));
    const edges = {};
    on.querySelectorAll('.sheet').forEach(c => {
      /* A card inside another is reported above; counting its gutter too
         would say the same fault twice. */
      if (c.parentElement && c.parentElement.closest('.sheet')) return;
      /* A CARD NOT ON THE SCREEN HAS NO GUTTER. A panel behind a tab is
         display:none and getBoundingClientRect answers a box of zeros, so
         every hidden card fell into one bucket at 0px and this read as two
         gutters on a screen drawing one. Refuse the box rather than
         measure it. */
      if (!c.getClientRects().length) return;
      /* A SECTION IS NOT A CARD. `.folderbody > .sheet` is drawn with no
         ground and no border on purpose - it is a band inside one card -
         so counting its left edge reported the folder's own 16px padding
         as a second gutter. A card is a thing with an edge or a ground;
         ask the paint rather than the class. */
      const cs = getComputedStyle(c);
      const flat = /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(
        cs.backgroundColor) && parseFloat(cs.borderTopWidth) === 0
        && parseFloat(cs.borderLeftWidth) === 0;
      if (flat) return;
      const x = Math.round(c.getBoundingClientRect().left);
      (edges[x] = edges[x] || []).push((c.textContent || '').trim().slice(0, 30));
    });
    /* A TAB PARKED OUTSIDE ITS OWN STRIP.
       The measurement above EXCUSES any box that says it scrolls - "that
       is the fix, not the fault" - and for a table, a chart or a code
       block that is right. It was wrong for the Settings tab strip, which
       hides its scrollbar: Help and About sat 11px inside a 358px strip,
       holding the only way to the log, and nothing said so because the
       strip declared overflow-x:auto and was excused (2026-11-02).

       IT ASKS ABOUT A TABLIST AND NOTHING ELSE, which is the difference
       between the two things that look alike. A tablist is a FIXED, SMALL
       set of destinations and every one of them should be visible without
       discovering a swipe nothing hints at. The map's region chips are a
       carousel - The world, US, Kentucky, Bardstown, and as many more as
       the shelf has - where scrolling is the only possible design and the
       next chip peeking at the edge is the invitation. Written as geometry
       instead of role, this flagged that carousel too, which would have
       taught somebody to ignore it.

       Half a tab showing is the line: a tab peeking is an invitation, a
       tab entirely gone is a destination nobody can see. */
    /* A TAB NOBODY CAN SEE, and the two holes that let one through.

       This descended from [role="tablist"] - a role index.html has never
       used once - so the selector matched nothing on all 38 screens and
       printed 38 ticks for a measurement it never took. A tab cut in half
       at the edge of the phone was reported, fixed, and back again,
       because nothing was ever holding it.

       The second hole is what it clipped against. A tab was compared to
       its own strip's box, and a strip that is itself wider than the phone
       contains every one of its tabs perfectly while every one of them
       sits off the glass. It clips against the SCREEN now, and against any
       box between the tab and the screen that actually hides overflow.

       And any clipping at all is the finding. Half a tab showing is the
       exact thing that was reported. */
    const parked = [];
    let tabsSeen = 0;
    on.querySelectorAll('[role="tab"], .ftab, .tabrow .tab').forEach(c => {
      const r = c.getBoundingClientRect();
      const cs = getComputedStyle(c);
      if (r.width < 2 || cs.visibility === 'hidden') return;
      tabsSeen++;
      let left = 0, right = window.innerWidth;
      for (let a = c.parentElement; a; a = a.parentElement) {
        const as = getComputedStyle(a);
        if (as.overflowX === 'visible' && as.overflowY === 'visible') continue;
        const ar = a.getBoundingClientRect();
        if (ar.width < 2) continue;
        left = Math.max(left, ar.left);
        right = Math.min(right, ar.right);
      }
      const shown = Math.max(0,
        Math.min(r.right, right) - Math.max(r.left, left));
      if (shown >= r.width - 0.5) return;
      parked.push(String(c.className || c.tagName).slice(0, 24)
        + ' shows ' + Math.round(shown) + ' of ' + Math.round(r.width)
        + 'px of "' + (c.textContent || '').trim().slice(0, 24) + '"');
    });
    /* A TARGET A THUMB MISSES. Apple's HIG asks 44x44pt and Android's
       Material asks 48x48dp, and both stores' reviewers measure it - so a
       control under 44px is not a style complaint, it is a rejection.
       Fifty-nine of them were under it on 2026-11-02, the shelf's category
       bars at 28px tall and a map pin at 14px across, and nothing in
       nineteen checks asked. It lives HERE rather than in a harness of its
       own because this file already boots every screen at 390px with the
       real shelf, which is the whole cost of asking.

       THE NAV IS MEASURED WITH WHATEVER SCREEN IS ON. It is fixed and sits
       outside .screen, so on.querySelectorAll cannot see it, and it holds
       the eight controls every other screen is reached through. */
    /* MARKED HIDDEN AND STILL ON SCREEN. `hidden` is an attribute the app
       sets to put a panel away, and [hidden]{display:none} is the browser's
       own rule at (0,1,0) - so ANY author rule of equal specificity later in
       the sheet beats it and the element never goes away. .chiprow{display:
       flex} did exactly that to #histTabs: the Pours/Guests pair stood on
       every sub-screen of the Taste tab and its Guests button did nothing,
       while every guard read `.hidden`, the attribute, and passed. The app
       had already hit this twice (nav button[hidden], .working[hidden]), so
       the question is asked of every element on every screen rather than of
       a named list. */
    const ghost = [];
    scope.querySelectorAll('[hidden]').forEach(n => {
      if (!n.getClientRects().length) return;
      ghost.push((n.id || n.className || n.tagName)
        + ' is marked hidden and renders ' + getComputedStyle(n).display);
    });

    const MINTAP = 44;
    const small = [];
    /* Controls whose geometry carries the datum, gathered here and measured
       against their own rule below rather than against the flat 44. */
    const geom = [], bars = [], spines = [], sliders = [];
    const tappable = n => {
      const t = n.tagName;
      if (t === 'BUTTON' || t === 'SELECT' || t === 'TEXTAREA') return true;
      if (t === 'A' && n.getAttribute('href')) return true;
      if (t === 'INPUT' && n.type !== 'hidden') return true;
      const role = n.getAttribute('role');
      if (role === 'button' || role === 'tab') return true;
      if (n.onclick) return true;
      return getComputedStyle(n).cursor === 'pointer';
    };
    const outer = [];
    [...on.querySelectorAll('*'),
      ...(rs ? [] : document.querySelectorAll('nav *, .nav *'))].forEach(n => {
      if (!tappable(n)) return;
      const r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const s = getComputedStyle(n);
      if (s.visibility === 'hidden' || s.display === 'none') return;
      /* A CONTROL INSIDE A CONTROL IS ONE TARGET. The outer box is what a
         thumb hits, so a 12px icon inside a 48px button is not a finding. */
      if (outer.some(q => q.contains(n)) && !n.onclick) return;
      outer.push(n);
      /* A MAP PIN CANNOT PROMISE A FLAT 44px AND IT IS CHECKED BELOW.
         Giving every pin the full 44 made the map worse, not better:
         Scotland holds 82 bottles and sits 8px from Ireland at world zoom,
         so two 44px circles hand that whole corner to whichever was drawn
         last. L.tapRadius is the rule and \u00a7503 tests the arithmetic;
         `pins` below tests that each pin actually got it. */
      if (n.classList && n.classList.contains('pin')) return;
      /* TWO MORE CONTROLS CARRY THEIR DATUM IN THEIR GEOMETRY, and for both
         a flat 44 cost the drawing and bought nothing a thumb can feel.
         Each is measured against its own rule below instead of being waved
         through - an exemption with no measurement behind it is a hole.

         A BOOK SPINE'S WIDTH IS ITS COUNT, the way a pin's radius is.
         Padding its slot to 44 turned a shelf of books into a row of books
         with gaps and wrapped a third row; the spine stands 170px tall, so
         its target is a thumb's width by four times it.

         A BAR'S ROWS TOUCH, so every pixel from one label to the next is
         already part of a target - which is the 24x24 WCAG 2.5.8 asks for.
         Raising them to 44 cost one screen eighteen rows at 16px each.

         AND A VERTICAL SLIDER IS GRABBED ALONG ITS LENGTH. The fill rail
         runs the height of the page and is dragged up and down; its width
         is whatever the scale's numbers leave of the rail, so widening it
         to 44 would either cover those numbers or push the rail into the
         words beside it. Its own rule is below: long in the axis it is
         dragged in, and never thinner than the thumb somebody grabs. */
      if (n.classList && n.classList.contains('bar')) { bars.push(n); return; }
      if (n.tagName === 'INPUT' && n.type === 'range'
          && getComputedStyle(n).writingMode.indexOf('vertical') === 0) {
        sliders.push(n); return;
      }
      /* A SPINE IS ANY TILE INSIDE THE SHELF OF BOOKS, not a direct child
         of it. The bar is drawn into a group of its own so it wraps whole,
         and reading the parent alone stopped seeing those seven as spines -
         which put them under the flat 44px floor a spine is exempt from. */
      if (n.closest && n.closest('.tiles.books')) { spines.push(n); return; }
      /* AND A MAP PIN IS MEASURED AGAINST L.tapRadius, which runs below and
         knows what room a pin has. The flat floor had never met a crowded
         one: the world draws eight pins with space around them, so this
         only shows at the zoom where a house sits beside its neighbour. */
      if (n.closest && n.closest('#map .pin')) return;
      /* AND A COUNTRY'S SHAPE IS ITS GEOGRAPHY. A state is drawn from the
         map's own polygon, so it cannot be grown to meet a floor the way a
         button can - and a tap on the land is answered by L.nearestPin
         within L.LAND_TAP rather than by the polygon itself, so the target
         somebody aims at is that radius and is measured as a pin. Rhode
         Island is 4.8x16px and always will be. */
      if (n.closest && n.closest('#map') && n.tagName === 'path') return;
      /* A HAIR'S TOLERANCE, NOT A ROUNDING. A browser lays out in
         fractions and a box of 43.99px is a 44px control. Rounding to the
         nearest integer excuses anything from 43.5 up, which is not a
         rounding error - it is half a pixel of real shortfall, and it hid
         the map's 43.6px "US" chip here while the cloud, rounding the same
         boundary the other way, failed the build (2026-11-02). */
      if (r.width > MINTAP - 0.1 && r.height > MINTAP - 0.1) return;
      /* AN INLINE LINK IN A SENTENCE IS NOT A BUTTON. It is as tall as its
         line, which is what a link in prose is; the guideline is about
         controls you aim at. */
      if (n.tagName === 'A' && s.display === 'inline') return;
      /* ONE DECIMAL, BECAUSE THE COMPARISON HAS ONE. Rounded to whole
         pixels this printed `chip is 44x44px` under a heading that said
         "under 44px", which reads as a broken check rather than a 43.6px
         control. A measurement reports what it measured. */
      const px = v => (Math.round(v * 10) / 10);
      small.push(String(n.className || n.tagName).slice(0, 30) + ' is '
        + px(r.width) + 'x' + px(r.height) + 'px: "'
        + (n.textContent || n.getAttribute('aria-label') || '')
          .trim().slice(0, 28) + '"');
    });
    /* EVERY PIN HAS A TARGET, AND IT IS AS BIG AS THE MAP ALLOWS. Three
       things can go wrong and each is worth catching: a pin with no hit
       circle at all (the dot's 10px is then the target), a target smaller
       than the dot you can see (a dead ring round the edge), and a target
       that did not take the room it had. */
    /* AND NOW THE RULE EACH OF THEM OWES. Waving a control through without
       measuring it is how an exemption becomes a hole.

       A BAR owes 24px and rows that touch. The touching is the half that
       makes 24 enough, so it is checked and not assumed: a gap between
       rows turns a 28px row into a 28px target with dead pixels round it.

       A BOOK SLOT owes 44px in its long direction - it is the full shelf
       row, so this is a floor it clears by four times - and it owes being
       exactly as wide as the book standing in it. That second one is the
       guard that was missing: padding the slot wider than its book is what
       spread the shelf apart and wrapped a row, and nothing could see it. */
    bars.forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.height < 24 - 0.1) {
        geom.push('a bar row is ' + Math.round(r.height * 10) / 10
          + 'px where 24 is the floor');
      }
      const rows = b.parentElement;
      if (rows && rows.classList.contains('bars')) {
        const g = parseFloat(getComputedStyle(rows).rowGap) || 0;
        if (g > 0.1) {
          geom.push('bar rows sit ' + g + 'px apart, so they do not touch');
        }
      }
    });
    /* ITS OWN RULE, MEASURED. 44 in the axis it is dragged in, and at
       least the 20px its own thumb is declared at in the other - which is
       exactly what the rail failed at 44px wide and at the desktop
       width's 40. An exemption with no measurement behind it is a hole. */
    sliders.forEach(sl => {
      const r = sl.getBoundingClientRect();
      if (r.height < MINTAP - 0.1) {
        geom.push('a vertical slider is ' + Math.round(r.height * 10) / 10
          + 'px long where 44 is the floor');
      }
      if (r.width < 20 - 0.1) {
        geom.push('a vertical slider is ' + Math.round(r.width * 10) / 10
          + 'px thick where its own thumb is 20px');
      }
    });
    spines.forEach(slot => {
      const r = slot.getBoundingClientRect();
      if (r.height < MINTAP - 0.1) {
        geom.push('a book slot is ' + Math.round(r.height * 10) / 10
          + 'px tall where 44 is the floor');
      }
      const bk = slot.querySelector('.bk');
      if (!bk) return;
      const br = bk.getBoundingClientRect();
      if (r.width - br.width > 0.6) {
        geom.push('a book slot is ' + Math.round(r.width * 10) / 10
          + 'px round a ' + Math.round(br.width * 10) / 10
          + 'px book, so the shelf draws a gap');
      }
    });
    /* WHAT THE SCREEN ACTUALLY SETS IN TYPE. Two faces are loaded and the
       stylesheet holds five sizes, which sounds disciplined until you
       photograph one screen and count what a reader meets on it: a card
       sub-line at 16px beside a masthead sub-line at 12px doing the same
       job, headings at three sizes, a number in the display face inside a
       card whose every other word is the body face. "Too many fonts" was
       never about how many are loaded.

       Every element holding its own words, grouped by face+size+weight and
       by how many of them there are. Reported rather than failed until the
       budget below is set from real numbers. */
    const typeSeen = {}, typeWho = {};
    on.querySelectorAll('*').forEach(n => {
      let own = '';
      for (const k of n.childNodes) {
        if (k.nodeType === 3) own += k.nodeValue;
      }
      if (!own.trim()) return;
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden') return;
      /* NOT RENDERED, NOT MET. The display test answered for this node only:
         a child of a display:none panel computes its own display, so every
         word behind a closed tab was counted as type a reader meets. A node
         inside a hidden panel has no client rects at all, which is the test
         the tap-target scan above has always used. */
      if (!n.getClientRects().length) return;
      const fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '');
      const key = fam + ' ' + Math.round(parseFloat(cs.fontSize) * 10) / 10
        + 'px/' + cs.fontWeight;
      typeSeen[key] = (typeSeen[key] || 0) + 1;
      /* WHO SET IT. A setting used once on a screen is almost always drift
         rather than a decision, and naming the element is the difference
         between "nine is too many" and something anybody can go and fix. */
      if (!typeWho[key]) {
        typeWho[key] = (String(n.className || n.tagName).slice(0, 22)
          + ' "' + own.trim().slice(0, 18) + '"');
      }
    });
    const type = Object.keys(typeSeen).sort(
      (a, b) => typeSeen[b] - typeSeen[a]).map(k => k + ' x' + typeSeen[k]
        + (typeSeen[k] === 1 ? '  <- once only: ' + typeWho[k] : ''));

    /* A BUTTON WHOSE WHOLE LABEL IS ONE MARK, and the size that mark is
       actually drawn at. The type count above cannot see this: 14px is the
       body size, so a return glyph shrunk to 14 adds no new setting and
       every screen it is on still passes. Twice now a one-glyph control has
       shipped as a speck in a 44px square - the Guide's return mark in
       v2.9.34 and again in v2.9.36, the second time because `.glyphbtn`
       set 24px at the same specificity as `.btn`'s 14px and sat ABOVE it in
       the file, so the later rule won. Both times the only thing that
       caught it was BZ opening the app.

       A word is not a mark: this measures only labels of one or two
       characters that are not letters or digits, which is what cannot be
       read small. The floor is 20px, one step down the scale from the 24
       these are set at, so a near miss still fails while the scale keeps
       room to move. */
    const glyph = [], glyphAt = {};
    let glyphN = 0;
    on.querySelectorAll('button, a.btn, [role="button"]').forEach(n => {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      const txt = (n.textContent || '').trim();
      /* A DRAWN MARK IS A MARK TOO, and the floor has to follow it there.
         The new-circle tab was a one-character "+" held to this floor and
         became an SVG ring, which took it out of the check entirely - the
         contrast walk measures a mark's COLOUR and the tap scan measures
         the BUTTON, so nothing was left asserting the mark's SIZE. A
         button whose whole content is one drawing is measured by the
         drawing's smaller side. */
      let px;
      if (!txt) {
        const svg = n.querySelector('svg');
        if (!svg || n.children.length !== 1) return;
        const r = svg.getBoundingClientRect();
        if (!r.width || !r.height) return;
        px = Math.round(Math.min(r.width, r.height) * 10) / 10;
      } else {
        if (txt.length > 2) return;
        if (/[0-9a-z]/i.test(txt)) return;
        px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
      }
      glyphN++;
      glyphAt[px + 'px'] = (glyphAt[px + 'px'] || 0) + 1;
      if (px < 20) {
        glyph.push('"' + (txt || 'a drawn mark') + '" on '
          + String(n.className || n.tagName)
          .slice(0, 30) + ' draws at ' + px + 'px, floor 20');
      }
    });

    const pins = [];
    if (on.id === 'scr-map') {
      const svg = on.querySelector('#map');
      const perPx = svg
        ? svg.viewBox.baseVal.width / (svg.clientWidth || 360) : 0;
      on.querySelectorAll('#map .pin').forEach(g => {
        const name = (g.querySelector('text') || {}).textContent || '?';
        const dot = g.querySelector('circle');
        const hit = g.querySelector('.hit');
        if (!hit) return pins.push(name + ' has no target circle at all');
        const hr = hit.r.baseVal.value, dr = dot ? dot.r.baseVal.value : 0;
        if (hr < dr - 1e-6) {
          return pins.push(name + ' has a target inside its own dot ('
            + Math.round(hr / perPx) + 'px round a '
            + Math.round(dr / perPx) + 'px dot)');
        }
        const allowed = Math.max(dr,
          Math.min(22 * perPx, (+g.dataset.gap || Infinity) / 2));
        if (hr < allowed - 1e-6) {
          pins.push(name + ' takes ' + Math.round(hr / perPx)
            + 'px where ' + Math.round(allowed / perPx) + 'px was free');
        }
      });
    }
    /* THE SHAPE A ROW COMES OUT IN, which is the one class of fault this
       file walked past for as long as it existed. Every measurement above
       asks whether a thing FITS; none asks what the row LOOKS LIKE once it
       has wrapped. Both faults BZ found by eye on 2026-12-09 were correct
       CSS meeting a particular count: ten type chips put Wheat alone on a
       second line at full width, and sixteen books put Brandy on a shelf of
       its own. A screenshot shows it instantly and a fitting test never
       will, because nothing overflowed anything.

       TWO RULES, because the two faults are different shapes. A STRETCHED
       child is one item far wider than its siblings and alone on its line -
       flex-grow filling a line nobody else is on. An ORPHANED line is a
       full first line and a single item on the last, which is the books: no
       item is stretched, the row just breaks in a place that reads as a
       mistake.

       FOUR CHILDREN IS THE FLOOR. A row of three that wraps 2+1 is an
       ordinary narrow row, and every threshold below was measured against
       the real shelf rather than picked: 2.2x the median separates a
       stretched chip from the widest ordinary one, and 4:1 separates an
       orphan from a row that simply ran out of space. */
    /* RENDERED, not merely present: a child of a display:none panel computes
       its own display and measures as a box of zeros, which is how every word
       behind a closed tab was counted as type a reader meets. */
    const seen = n => n.getClientRects().length > 0;
    const shape = [];
    let inkWalked = 0;
    [...scope.querySelectorAll('*')].forEach(row => {
      if (!seen(row)) return;
      const cs = getComputedStyle(row);
      if (cs.display.indexOf('flex') < 0 || cs.flexWrap !== 'wrap') return;
      /* A CHILD COUNTS ONLY IF IT SHOWS SOMETHING. The first draft reported
         Home, where an empty .actionrow is 332px wide and alone on its line -
         true of the box and invisible to a reader, which is a check crying
         wolf. The rule is about a row that READS as a mistake, so an empty
         box is not one of its items. */
      const shows = k => (k.textContent || '').trim()
        || k.querySelector('img, svg, canvas');
      /* A GROUP IS OPENED, NOT COUNTED AS ONE CHILD. The shelf of books
         draws the bar into a group so it wraps whole, and reading the
         row's children alone made that group ONE item 193px wide beside
         28px books - which this check then reported as a book landing
         alone, about the one break the shelf makes on purpose. The
         question is whether the BOOKS wrap evenly, so the group's own
         children are the children. */
      const kids = [...row.children]
        .reduce((out, k) => out.concat(
          k.classList && k.classList.contains('bookgroup')
            ? [...k.children] : [k]), [])
        .filter(k => seen(k) && shows(k));
      if (kids.length < 4) return;
      /* AND ONLY A ROW OF PEERS. Both faults this was written for are rows
         of ONE kind of thing - ten type chips, sixteen books - where one
         landing alone is plainly wrong. A shelf row's children are a name,
         a distillery, a proof, a price and a button: different things,
         deliberately stacked, and the name IS alone on its line by design.
         Measured against the shelf's list it fired on 356 rows of 356,
         which is what a rule crying wolf looks like - and a standing red
         teaches you to ignore red.

         PEERS MEANS ONE SHAPE DOMINATES: three quarters of the children
         wearing the same class. Chips and books are 100%; a shelf row's
         commonest class covers one child in seven. */
      const byClass = {};
      kids.forEach(k => {
        const c = k.className || k.tagName;
        byClass[c] = (byClass[c] || 0) + 1;
      });
      const most = Math.max(...Object.values(byClass));
      if (most < kids.length * 0.75) return;
      const box = k => k.getBoundingClientRect();
      const ws = kids.map(k => box(k).width).sort((x, y) => x - y);
      const med = ws[Math.floor(ws.length / 2)];
      const lines = {};
      kids.forEach(k => {
        const y = Math.round(box(k).top);
        (lines[y] = lines[y] || []).push(k);
      });
      const ys = Object.keys(lines).map(Number).sort((x, y) => x - y);
      if (ys.length < 2) return;
      const where = row.id || row.className || row.tagName;
      const say = k => (k.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      kids.forEach(k => {
        const w = box(k).width;
        if (med > 0 && w > med * 2.2 && lines[Math.round(box(k).top)].length === 1)
          shape.push(where + ': "' + say(k) + '" is ' + Math.round(w)
            + 'px alone on its line, against a median ' + Math.round(med));
      });
      const first = lines[ys[0]].length, last = lines[ys[ys.length - 1]].length;
      if (first >= 4 && last === 1 && first >= last * 4)
        shape.push(where + ': ' + first + ' on the first line and "'
          + say(lines[ys[ys.length - 1]][0]) + '" alone on the last');
    });

    /* A SCREEN SAYING ITS OWN NAME TWICE. The Shelf read "Your shelf / Your
       shelf / Rate your shelf" on the live site, the masthead's bare label
       stuttering against the chip, and it was found by opening the app. The
       same shape was on Buddies signed out, where a card headed Buddies sat
       under the page's own Buddies heading - one screen out of sixteen, so
       the rule is cheap and quiet.

       HEADINGS ONLY, compared with case and punctuation dropped, because
       that is what a reader meets as a title. Body text repeating a word is
       ordinary writing; two titles carrying one word is the screen not
       knowing what it is called. */
    const titles = [...scope.querySelectorAll('h1, h2, h3, .wm')]
      .filter(seen)
      .map(h => (h.textContent || '').trim().toLowerCase()
        .replace(/[^a-z0-9 ]+/g, '').replace(/[ ]+/g, ' ').trim())
      .filter(t => t.length > 2);
    const twice = {};
    titles.forEach(t => { twice[t] = (twice[t] || 0) + 1; });
    const said = Object.keys(twice).filter(t => twice[t] > 1)
      .map(t => '"' + t + '" is a heading ' + twice[t] + ' times over');

    /* CAN IT BE READ. Nothing in this project measured contrast until now -
       the one figure anywhere in the app was a sentence in a comment saying
       --mute measured 4.34 against the parchment, worked out by hand once. So
       a repaint could have made every word on a screen unreadable with all
       146 wiring checks and 130 phone checks green, which is exactly the
       class of fault that cannot be found by asking whether the code runs.

       THE GROUND IS WHAT IS BEHIND THE TEXT, and on this app that is often
       artwork: a book spine is a linear-gradient, so its backgroundColor is
       transparent and a naive walk runs straight past it to the cream page
       and compares cream text against cream. The first draft did exactly
       that and reported 21 invisible labels that are in fact perfectly
       legible. Every colour stop of a gradient is a ground the text sits
       over, so all of them are measured and the WORST one is the answer.

       ARTWORK WITH NO STOPS IS COUNTED, NEVER SKIPPED. A url() background
       cannot be read from computed style, and a silent skip is how a check
       goes green for nothing - so those are returned as a number that has to
       be looked at.

       AA: 4.5, or 3 for large text, which is 24px or 18.66px at 700. */
    const nums = str => {
      const out = [];
      let cur = '';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if ((ch >= '0' && ch <= '9') || ch === '.') cur += ch;
        else { if (cur) out.push(parseFloat(cur)); cur = ''; }
      }
      if (cur) out.push(parseFloat(cur));
      return out;
    };
    const lumOf = rgb => {
      const f = [0, 1, 2].map(i => {
        const v = rgb[i] / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
    };
    const solid = col => {
      const n = nums(col);
      if (n.length < 3) return null;
      const a = col.indexOf('rgba') >= 0 && n.length >= 4 ? n[3] : 1;
      return a > 0.5 ? [n[0], n[1], n[2]] : null;
    };
    /* Every colour stop in a gradient, so text over artwork is measured
       against the whole of what it sits on. color(srgb ...) carries 0-1
       floats and rgb()/rgba() carry 0-255, hence the scale per marker. */
    const stopsOf = img => {
      /* THE SCALES WERE THE WRONG WAY ROUND, which the comment above had
         right all along: `color(srgb ...)` carries 0-1 floats and needs
         x255, `rgb()` carries 0-255 and needs x1. Reversed, a wood shelf of
         rgb(107, 75, 42) resolved to [27285, 19125, 10710] - a ground 255x
         too bright, whose luminance pins at 1, so EVERY dark mark and every
         dark word over a gradient cleared any ratio asked of it. That is
         three mutants on the book spine passing in a row, and it reached the
         text walk too, because `groundFor` opens a gradient with this. */
      const marks = [['color(srgb', 255], ['rgba(', 1], ['rgb(', 1]];
      const out = [];
      let i = 0;
      while (i < img.length) {
        let best = -1, scale = 1, len = 0;
        marks.forEach(([mk, sc]) => {
          const at = img.indexOf(mk, i);
          if (at >= 0 && (best < 0 || at < best)) { best = at; scale = sc; len = mk.length; }
        });
        if (best < 0) break;
        const end = img.indexOf(')', best);
        if (end < 0) break;
        const n = nums(img.slice(best + len, end));
        if (n.length >= 3 && (n.length < 4 || n[3] > 0.5)) {
          out.push([n[0] * scale, n[1] * scale, n[2] * scale]);
        }
        i = end + 1;
      }
      return out;
    };
    const groundFor = el => {
      /* WHAT A LABEL ON THE MAP STANDS ON IS THE LAND, and the land is a
         painted SIBLING rather than an ancestor - so climbing from a
         distillery's name walked straight past the cream it is drawn on
         and reported the CARD behind the whole screen. Every name on the
         map was therefore measured against a ground it never touches, in
         both themes, which is why --ink flipping to near-white on cream
         (1.03:1, photographed) passed every check here. The land's own
         computed fill is read rather than typed, so a repaint of the map
         moves this with it. */
      if (el && el.closest && el.closest('#map')) {
        /* A COUNT STANDS ON ITS OWN PIN and a name stands on the land -
           two different grounds inside one drawing, so the pin is asked
           first. Reading the land for both reported the white count as
           1.03:1 on cream, which is a mark nobody can see reported about
           a mark anybody can. */
        const pin = el.closest('.pin');
        const dot = pin && pin.querySelector('circle');
        const pf = dot && solid(getComputedStyle(dot).fill);
        if (pf && el.getAttribute && el.getAttribute('class') === 'cnt') {
          return [pf];
        }
        const land = document.querySelector('#map .land');
        const lf = land && solid(getComputedStyle(land).fill);
        if (lf) return [lf];
      }
      let n = el;
      while (n && n !== document.documentElement) {
        const cs = getComputedStyle(n);
        const img = cs.backgroundImage;
        if (img && img !== 'none') {
          const st = stopsOf(img);
          /* A GRADIENT WITH A TRANSPARENT REGION IS NOT THE WHOLE GROUND.
             The shelf of books paints a board 5px tall at the foot of a
             170px row and is transparent for the other 165, so taking its
             one opaque stop made the WHOLE row read as wood - and every
             book spine was then measured against the plank it stands on
             rather than the card behind it, failing six of them at 1.18:1.
             What a mark must be told apart from is what sits behind it.
             A fully opaque gradient is still the ground, artwork included. */
          if (st.length && !/transparent|rgba\([^)]*,\s*0\s*\)/.test(img)) {
            return st;
          }
          if (!st.length) return null;
        }
        const one = solid(cs.backgroundColor);
        if (one) return [one];
        n = n.parentElement;
      }
      return [[232, 225, 211]];
    };
    const dim = [];
    const dimSeen = {};
    let unread = 0;
    /* WHAT THE WALK ACTUALLY JUDGED. A pass that measured nothing reads
       exactly like a clean one, which is how a contrast walk sitting on
       "Not an admin" cleared four tabs. */
    let textWalked = 0;
    const walk = document.createTreeWalker(rs ? on : document.body, NodeFilter.SHOW_TEXT);
    let tn;
    while ((tn = walk.nextNode())) {
      const txt = (tn.textContent || '').trim();
      /* ONE CHARACTER IS STILL A WORD somebody has to read. This skipped
         anything under two, which is every single-glyph control in the app
         - the map's + and - and reset, the gear, the ask box's return key,
         a star. The map's zoom buttons were white on white at night for as
         long as the dark theme existed and this walk looked straight past
         them, because "+" is one character. */
      if (!txt) continue;
      const el = tn.parentElement;
      if (!el || !seen(el)) continue;
      const cs = getComputedStyle(el);
      /* SVG TEXT IS PAINTED BY `fill`, NOT `color`. A <text> inherits the
         page's `color` and ignores it, so every label on the map was
         measured as the INK OF THE PAGE - which flips - while the paint
         the reader sees comes from the stylesheet's fill. The mirror of
         the rule this file already keeps for HTML, where a `fill` of
         rgb(0,0,0) is the property's initial value and means nothing. */
      const fg = solid(el.ownerSVGElement ? cs.fill : cs.color);
      if (!fg) continue;
      const grounds = groundFor(el);
      if (!grounds) { unread++; continue; }
      const size = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const need = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5;
      textWalked++;
      const lf = lumOf(fg);
      let worst = 99, onto = null;
      grounds.forEach(g => {
        const lg = lumOf(g);
        const r = (Math.max(lf, lg) + 0.05) / (Math.min(lf, lg) + 0.05);
        if (r < worst) { worst = r; onto = g; }
      });
      if (worst >= need) continue;
      const key = cs.color + '|' + onto.join(',') + '|' + Math.round(size) + '|' + weight;
      if (dimSeen[key]) continue;
      dimSeen[key] = 1;
      dim.push(Math.round(worst * 100) / 100 + ':1 (needs ' + need + ') '
        + cs.color + ' on rgb(' + onto.map(v => Math.round(v)).join(', ') + ') at '
        + Math.round(size) + 'px/' + weight + '  .'
        + (el.className || el.tagName) + '  "' + txt.slice(0, 32) + '"');
    }

    /* AND A CONTROL'S OWN WORDS, which BOTH other walks miss.

       A field's VALUE is not a text node, so SHOW_TEXT never reaches it,
       and a control is not a declared mark. That blind spot hid a real
       fault: `font:inherit` carries the FACE and not the COLOUR, and the
       browser's own stylesheet paints a field's text black - so the dark
       theme moved the ground and left the words behind, and anything
       typed into the ask box was black on a dark card. Found by opening
       the app at night and typing into it, which is the one state no
       check here held.

       IT MEASURES THE CONTROL EVEN WHEN EMPTY, because the colour is a
       property of the field rather than of what somebody has typed - an
       empty box is exactly where the fault is invisible and still
       present. */
    [].forEach.call(
      scope.querySelectorAll('input, textarea, select'), el => {
        const type = (el.getAttribute('type') || '').toLowerCase();
        /* A CHECKBOX, A RADIO AND A COLOUR WELL DRAW NO WORDS, and a
           hidden field draws nothing at all. */
        if (['checkbox', 'radio', 'color', 'range', 'hidden', 'file']
          .indexOf(type) >= 0) return;
        if (!seen(el)) return;
        const cs = getComputedStyle(el);
        const fg = solid(cs.color);
        if (!fg) return;
        const grounds = groundFor(el);
        if (!grounds) { unread++; return; }
        const size = parseFloat(cs.fontSize);
        const weight = parseInt(cs.fontWeight, 10) || 400;
        const need = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5;
        const lf = lumOf(fg);
        let worst = 99, onto = null;
        grounds.forEach(g => {
          const lg = lumOf(g);
          const r = (Math.max(lf, lg) + 0.05) / (Math.min(lf, lg) + 0.05);
          if (r < worst) { worst = r; onto = g; }
        });
        if (worst >= need) return;
        const key = 'ctl|' + cs.color + '|' + onto.join(',');
        if (dimSeen[key]) return;
        dimSeen[key] = 1;
        dim.push(Math.round(worst * 100) / 100 + ':1 (needs ' + need + ') '
          + cs.color + ' on rgb(' + onto.map(v => Math.round(v)).join(', ')
          + ') in a ' + el.tagName.toLowerCase()
          + (type ? '[' + type + ']' : '') + '  .'
          + (el.className || el.id || '?'));
      });

    /* AND A MARK THAT IS NOT TYPE. The walk above is SHOW_TEXT, so it
       measures every word and no drawing - and the repaint's whole premise
       is colour CARRYING information rather than decorating it. A proof
       spine that cannot be told from the card beside it states nothing, and
       for as long as this only read text nothing would have looked at it.
       WCAG 1.4.11 is the bar for a graphical object: 3:1 against what it
       sits on.

       IT MEASURES WHAT DECLARES ITSELF, `data-ink`, rather than a list of
       selectors kept here. A list goes stale the moment somebody paints a
       new mark, and the staleness is invisible - the check stays green
       because it never looked. Declaring the attribute is how a mark gets
       its colour, so a mark cannot be added without being judged.

       THE MARK'S OWN COLOUR is its background, then its border, then its
       fill - a spine is a background, a ring is a border, an SVG mark is a
       fill. None of the three readable is counted out loud, never skipped,
       for the same reason url() artwork is above. */
    const ink = [];
    const inkSeen = {};
    let inkUnread = 0;
    /* A HEX THE MARK NAMED. The declared colour comes from the app's own
       table and is written #RRGGBB, which no computed-style reader parses. */
    const hexRgb = v => {
      const m = /^#([0-9a-f]{6})$/i.exec(String(v).trim());
      if (!m) return null;
      const h = parseInt(m[1], 16);
      return [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    };
    [].forEach.call(scope.querySelectorAll('[data-ink]'), el => {
      if (!seen(el)) return;
      inkWalked++;
      const cs = getComputedStyle(el);
      const grounds = groundFor(el.parentElement || el);
      if (!grounds) { inkUnread++; return; }
      /* THE MARK MAY NAME THE COLOUR THAT CARRIES ITS MEANING, and where it
         does, that is the only colour read. Decoration cannot be told from
         meaning by reading paint: a book spine is a gradient holding a
         near-white gloss band and a near-black fore-edge, so "any stop
         clears 3:1" can never fail it - the fore-edge clears everything,
         which is how a mutant painting every spine the colour of the card
         passed twice. So the mark declares it, from the same expression that
         paints it.

         WITHOUT A DECLARATION it falls back to the paint: every stop of a
         gradient, then the flat background, then the border, and `fill` ONLY
         on SVG - on an HTML element `fill` is not absent but `rgb(0, 0, 0)`,
         the property's initial value, so the first draft measured seventeen
         transparent spines as black against pale paper, 21:1, and reported
         them as passing on every screen. */
      let mines = null;
      /* AN IMAGE CARRIES ITS COLOUR IN ITS PIXELS, where no computed style
         can reach it. mark.png is one colour with its whole shape in the
         alpha channel, 12.31:1 on the daylight paper and 1.18:1 on the night
         one - a logo nobody could see, and invisible to every check here
         because an `<img>` has no background, no border and no fill. So the
         pixels are read, through a canvas whose 2d context takes the
         element's own computed CSS filter: that is what reproduces the night
         inversion rather than measuring the file and calling it the screen.
         Only the OPAQUE pixels count - a silhouette is mostly transparent,
         and averaging the holes in would measure the ground twice. */
      if (el.tagName === 'IMG' && el.complete && el.naturalWidth) {
        try {
          const cv = document.createElement('canvas');
          cv.width = el.naturalWidth; cv.height = el.naturalHeight;
          const cx = cv.getContext('2d');
          const fil = cs.filter;
          if (fil && fil !== 'none') { cx.filter = fil; }
          cx.drawImage(el, 0, 0);
          const px = cx.getImageData(0, 0, cv.width, cv.height).data;
          let on = 0, r = 0, g = 0, b2 = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3] < 128) continue;
            on++; r += px[i]; g += px[i + 1]; b2 += px[i + 2];
          }
          if (on) mines = [[r / on, g / on, b2 / on]];
        } catch (e) { /* tainted or undecodable: fall through to the paint */ }
      }
      const said = !mines && (el.getAttribute('data-ink-color') || '').trim();
      if (said) {
        const one = hexRgb(said) || solid(said);
        if (one) mines = [one];
      }
      if (!mines) {
        mines = (stopsOf(cs.backgroundImage || '') || []).slice();
        const flat = solid(cs.backgroundColor) || solid(cs.borderTopColor)
          || (el.ownerSVGElement ? solid(cs.fill) : null);
        if (flat) mines.push(flat);
      }
      if (!mines.length) { inkUnread++; return; }
      /* A MARK IS TOLD APART IF ANY COLOUR IT CARRIES IS, against each
         ground it crosses - so the ground it disappears into is the one
         reported. With a declared colour there is only one to try. */
      let worst = 99, onto = null, used = null;
      grounds.forEach(g => {
        const lg = lumOf(g);
        let best = 0, pick = null;
        mines.forEach(m => {
          const lf = lumOf(m);
          const r = (Math.max(lf, lg) + 0.05) / (Math.min(lf, lg) + 0.05);
          if (r > best) { best = r; pick = m; }
        });
        if (best < worst) { worst = best; onto = g; used = pick; }
      });
      if (worst >= 3) return;
      const key = el.getAttribute('data-ink') + '|' + (used || []).join(',')
        + '|' + onto.join(',');
      if (inkSeen[key]) return;
      inkSeen[key] = 1;
      ink.push(Math.round(worst * 100) / 100 + ':1 (needs 3) '
        + el.getAttribute('data-ink') + ' rgb('
        + (used || []).map(v => Math.round(v)).join(', ') + ') on rgb('
        + onto.map(v => Math.round(v)).join(', ') + ')');
    });

    /* AND THE MARKS A PSEUDO-ELEMENT DRAWS, which no attribute can reach.
       `data-ink` goes on a node, and ::before is not a node - so the shelf
       row's type edge, 3px of the type's colour down the left of every row,
       was measured by nothing. It is the row's ONLY colour mark since the
       dot went, and on a phone the type WORD is display:none, so it is the
       only thing saying what the row is.

       DECLARED HERE RATHER THAN ON THE ELEMENT, which is the one place this
       file departs from "it measures what declares itself": the edge is
       painted by a CSS rule on eight different row builders, so declaring
       it on the node would be one decision written eight times and 356
       attributes on a shelf. The staleness that buys is paid for by the
       check below it, which fails a pseudo-element that paints a ground
       and is neither measured here nor named as decoration. */
    const PSEUDO = [
      { sel: '.item', at: '::before',
        say: 'the row edge, which carries the type' },
      { sel: '.chip.pick', at: '::after', say: 'the caret on a pick chip' },
      { sel: '.instbtn.hasnews', at: '::after', say: 'the news dot' },
      { sel: 'nav button.hasnews', at: '::after', say: 'the nav news dot' },
      { sel: '.sw::after', at: '::after', say: 'the switch knob', host: '.sw' }
    ];
    const edge = [];
    let edgeWalked = 0;
    PSEUDO.forEach(d => {
      [].forEach.call(scope.querySelectorAll(d.host || d.sel), el => {
        if (!seen(el)) return;
        const ps = getComputedStyle(el, d.at);
        /* A PSEUDO-ELEMENT THAT IS NOT PAINTED IS NOT A MARK. It still
           computes a backgroundColor, so a rule that turns one off left a
           colour sitting there to be measured and failed a mark nobody can
           see - the same shape as a child of a hidden panel computing its
           own display. The count below says how many were walked, so a
           skip cannot quietly empty this check. */
        if (ps.display === 'none' || ps.content === 'none') return;
        /* A RING IS PART OF THE MARK. The switch knob is `--card` on a
           `--line` track, 1.59:1 - and it carries a 1.5px `--edge` ring in
           its box-shadow, which is the "the fill is the datum and the
           border carries the contrast" shape the cask swatch states out
           loud. Reading the fill alone reported a control that is plainly
           visible, which is a check crying wolf. */
        const mines = [];
        const fill = solid(ps.backgroundColor);
        if (fill) mines.push(fill);
        (ps.boxShadow.match(/rgba?\([^)]*\)/g) || []).forEach(c => {
          const got = solid(c);
          if (got) mines.push(got);
        });
        if (!mines.length) return;
        const grounds = groundFor(el);
        if (!grounds) return;
        edgeWalked++;
        let worst = 99, onto = null, mine = mines[0];
        grounds.forEach(g => {
          const lg = lumOf(g);
          let best = 0, pick = null;
          mines.forEach(c => {
            const lf = lumOf(c);
            const r = (Math.max(lf, lg) + 0.05) / (Math.min(lf, lg) + 0.05);
            if (r > best) { best = r; pick = c; }
          });
          if (best < worst) { worst = best; onto = g; mine = pick; }
        });
        if (worst >= 3) return;
        const key = d.sel + '|' + mine.join(',') + '|' + onto.join(',');
        if (inkSeen[key]) return;
        inkSeen[key] = 1;
        edge.push(Math.round(worst * 100) / 100 + ':1 (needs 3) ' + d.say
          + ' rgb(' + mine.map(v => Math.round(v)).join(', ') + ') on rgb('
          + onto.map(v => Math.round(v)).join(', ') + ')');
      });
    });

    /* A CONTROL THE BROWSER PAINTS ITSELF, which no other check here can
       see. A range track, a checkbox tick, a progress bar and a meter are
       not text, so the contrast walk never reaches them, and they are not
       declared marks either - so a slider shipped in the browser's DEFAULT
       BLUE straight across this app's paper and all 299 layout checks
       passed. The same shape as a <button>'s grey ground: what a bare
       element already paints is not nothing, it is the UA stylesheet's
       value.

       accent-color IS the question. Its initial value is `auto`, which
       means "whatever this browser thinks", and every control below takes
       its colour from it - so `auto` on a drawn control is exactly the
       state nobody chose. A control that paints its track and thumb by
       hand still has to say which accent it meant, because the parts it
       does not style fall back to it. */
    const chrome = [];
    let chromeN = 0;
    [].forEach.call(scope.querySelectorAll(
      'input[type=range],input[type=checkbox],input[type=radio],'
      + 'progress,meter'), el => {
      if (!el.getClientRects().length) return;
      chromeN++;
      const acc = (getComputedStyle(el).accentColor || '').trim();
      if (acc && acc !== 'auto') return;
      const who = el.tagName.toLowerCase()
        + (el.type ? '[' + el.type + ']' : '')
        + (el.className ? '.' + String(el.className).split(/\s+/)[0] : '');
      if (chrome.indexOf(who) < 0) chrome.push(who);
    });

    /* A BUTTON LEFT HANGING ON A LINE OF ITS OWN. A row of actions wraps
       into lines, and a line holding ONE button that does not fill it reads
       as something left over rather than something chosen - which is what
       five buttons in a two-column grid did to Delete, with every check
       here green. Found by eye, so it is a check now.

       FILLING THE LINE IS THE TEST, not being alone on it. An odd one out
       is fine and often right; it just has to look deliberate. 90%, because
       a grid cell carries its own padding and the button inside it is a
       pixel or two short of the track. */
    const lone = [];
    let loneN = 0;
    [].forEach.call(scope.querySelectorAll('.sectionacts'), row => {
      if (!row.getClientRects().length) return;
      /* BUTTONS ONLY. A row may also carry an explaining sentence beside
         its controls - "This entry has no size. The label has it." - and a
         line holding prose is not a button left hanging. */
      const kids = [].filter.call(row.children,
        el => el.getClientRects().length && el.classList.contains('btn'));
      if (kids.length < 2) return;
      loneN++;
      const wide = row.getBoundingClientRect().width;
      const lines = {};
      kids.forEach(el => {
        const r = el.getBoundingClientRect();
        const key = Math.round(r.top);
        (lines[key] = lines[key] || []).push(el);
      });
      Object.keys(lines).forEach(key => {
        if (lines[key].length !== 1) return;
        const el = lines[key][0];
        const w = el.getBoundingClientRect().width;
        if (w >= wide * 0.9) return;
        lone.push(Math.round(w) + ' of ' + Math.round(wide) + 'px: "'
          + (el.textContent || '').trim().slice(0, 24) + '"');
      });
    });

    /* A DECLARED COLUMN PLAN WHOSE LINES END IN A HOLE. .sectionacts.pairs
       is six columns holding two halves above three thirds - nine columns
       of button over six - so dropping ONE of the five reflows it into
       3+2 and 2+2, each line stopping short of the edge with a ragged gap
       beside it. The lone check above cannot see this: no button is alone
       on its line. Measured off the LAST button of each line rather than a
       column count, because the hole is what a reader sees. */
    const ragged = [];
    let raggedN = 0;
    [].forEach.call(scope.querySelectorAll('.sectionacts.pairs'), row => {
      if (!row.getClientRects().length) return;
      const kids = [].filter.call(row.children,
        el => el.getClientRects().length && el.classList.contains('btn'));
      if (kids.length < 2) return;
      raggedN++;
      const box = row.getBoundingClientRect();
      const lines = {};
      kids.forEach(el => {
        const r = el.getBoundingClientRect();
        (lines[Math.round(r.top)] = lines[Math.round(r.top)] || []).push(el);
      });
      Object.keys(lines).forEach(key => {
        const row2 = lines[key];
        const last = row2[row2.length - 1].getBoundingClientRect();
        const gap = box.right - last.right;
        if (gap <= box.width * 0.1) return;
        ragged.push(Math.round(gap) + 'px short of ' + Math.round(box.width)
          + ' after "' + (row2[row2.length - 1].textContent || '').trim()
            .slice(0, 16) + '"');
      });
    });

    return { said: said, saidN: said.length,
      lone: lone, loneN: loneN,
      ragged: ragged, raggedN: raggedN,
      chrome: chrome, chromeN: chromeN,
      ink: ink, inkN: ink.length, inkUnread: inkUnread,
      /* THE NUMBER MEASURED, NOT THE NUMBER DECLARED. This printed
         `document.querySelectorAll('[data-ink]').length` - every mark in the
         document, on every screen, whether this one draws it or not - so
         three marks added to ONE screen moved the reported count of all
         eighteen by three while the walk itself had measured four. The
         number is here to show coverage, which is the one job a count that
         is not the count of what was walked cannot do. */
      inkAll: inkWalked,
      edge: edge.slice(0, 6), edgeN: edge.length, edgeAll: edgeWalked,
      shape: shape.slice(0, 6), shapeN: shape.length,
      /* A SHEET'S OWN FRAME, not the window's. The sideways scroll that
         shipped in v2.10.34 was 596px of controls in a 366px sheet while
         the page behind it fitted 390 perfectly. */
      cut: cut.slice(0, 6), cutN: cut.length,
      page: rs ? on.scrollWidth : doc.scrollWidth,
      view: rs ? on.clientWidth : window.innerWidth,
      pins: pins.slice(0, 6),
      small: small.slice(0, 6), smallN: small.length,
      ghost: ghost.slice(0, 6), ghostN: ghost.length,
      nested: nested.slice(0, 4), edges: edges,
      parked: parked.slice(0, 6), tabs: tabsSeen, type: type,
      glyph: glyph, glyphN: glyphN,
      glyphAt: Object.keys(glyphAt).sort().join(', '),
      geom: geom.slice(0, 6), geomN: geom.length,
      wide: wide.slice(0, 6),
      dim: dim, dimN: dim.length, unread: unread,
      textAll: textWalked };
  }, rootSel);

  /* THE APP'S OWN LIST IS THE SOURCE. TAB_RENDER is what the nav drives,
     so a tab in it and not in SCREENS is a screen no phone-size
     measurement has ever seen - which is how shop, buddies and guide went
     unphotographed while this file reported all green. */
  const uncovered = await p.evaluate(covered => {
    if (typeof TAB_RENDER !== 'object') return 'NO TAB_RENDER';
    return Object.keys(TAB_RENDER).filter(k => covered.indexOf('scr-' + k) < 0);
  }, SCREENS.map(s => s[2]));
  if (uncovered === 'NO TAB_RENDER') {
    bad('the tab list', 'TAB_RENDER is not in the page - this check is blind');
  } else if (uncovered.length) {
    bad(uncovered.length + ' tab(s) are photographed by nothing',
      uncovered.join(', '));
  } else {
    ok('every tab the nav reaches is photographed');
  }


  for (const [name, fn, id, where, tab, setup] of SCREENS) {
    const drew = await drawScreen(p, [name, fn, id, where, tab, setup]);
    if (drew !== 'ok') { bad(name + ' did not draw', drew); continue; }
    await p.waitForTimeout(120);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    const m = await measure();
    shapes.push(...await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('*').forEach(e => {
        if (e.classList.length) out.push([...e.classList].sort().join(' '));
      });
      return [...new Set(out)];
    }));
    /* AND THE SAME SCREEN AT NIGHT. The app follows the phone's own setting,
       so a dark theme that nothing drives is a theme that ships unmeasured -
       and the whole of it is token values, which is exactly the kind of
       change every other check here is blind to.

       ONLY THE COLOUR CHECKS RE-RUN. Geometry, type and tap targets do not
       move with a palette, so re-measuring them would double the run to say
       the same thing twice. emulateMedia re-evaluates the media query on the
       page that is already standing, which is why this costs a redraw rather
       than a second boot. */
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForTimeout(90);
    const night = await measure();
    await p.emulateMedia({ colorScheme: 'light' });
    await p.waitForTimeout(90);
    if (night.dimN) {
      bad(name + ' sets ' + night.dimN + ' colour pair(s) below the contrast floor at night',
        night.dim.join(String.fromCharCode(10)));
    } else {
      ok(name + ' reads at AA in the dark too'
        + (night.unread ? ' (' + night.unread + ' over artwork this cannot read)' : ''));
    }
    /* SYMMETRIC WITH THE WORDS, because a failure that ADDS a check rather
       than replacing one makes the total move with the result - 194 passing
       and 210 failing, off one mutant, which is a table nobody can read a
       trend off. */
    if (night.inkN) {
      bad(name + ' draws ' + night.inkN + ' mark(s) too close to their ground at night',
        night.ink.join(String.fromCharCode(10)));
    } else if (night.inkAll) {
      ok(name + ' tells ' + night.inkAll + ' mark(s) from their ground in the dark too');
    }

    if (m.page > m.view + 1) {
      bad(name + ' scrolls sideways on a phone',
        m.page + 'px of page in a ' + m.view + 'px screen\n'
        + m.wide.join('\n'));
    } else if (m.wide.length) {
      bad(name + ' has text wider than the box it sits in',
        m.wide.join('\n'));
    } else {
      ok(name + ' fits a ' + m.view + 'px phone');
    }
    /* AND NOTHING CUT OFF THAT CANNOT BE REACHED. Asked of a screen as well
       as a sheet: the gaps list that started this was on a screen. */
    if (m.cutN) {
      bad(name + ' cuts off ' + m.cutN + ' box(es) nobody can scroll',
        m.cut.join(String.fromCharCode(10)));
    } else {
      ok(name + ' leaves nothing cut off that cannot be reached');
    }

    /* A CARD INSIDE A CARD. Neither card overflows anything, so the measurement
       above cannot see it - it is a correctly laid out card in the wrong place,
       drawing a second border and a second gutter around the one inside it
       (BZ, 2026-10-03, from a screenshot of the Shelf). */
    /* A CONTROL NOBODY CAN SEE IS A DESTINATION NOBODY CAN REACH. */
    /* A COUNT, NOT A TICK. The old line said "leaves no control parked out
       of sight" on every screen including the ones with no tabs at all,
       which is how a selector that matched nothing looked like 38 passes.
       It now says how many it measured, and says nothing where there was
       nothing to measure. */
    /* Reported either way, so the check is visible when it passes: one that
       only prints on a finding cannot be seen to have stopped running. */
    if (m.ghostN) {
      bad(name + ' shows ' + m.ghostN + ' element(s) it marked hidden',
        m.ghost.join(String.fromCharCode(10)));
    } else {
      ok(name + ' hides everything it marked hidden');
    }
    if (m.parked.length) {
      bad(name + ' hides ' + m.parked.length + ' of its ' + m.tabs
        + ' tabs off the screen', m.parked.join(String.fromCharCode(10)));
    } else if (m.tabs) {
      ok(name + ' shows all ' + m.tabs + ' of its tabs');
    }

    /* 44px IS THE LINE, not 48. Every standard control in this app is 44
       or 46 (measured 2026-11-02), so Material's 48 would be a uniform 4px
       on every button in the file - a layout decision, not a fix, and BZ's
       to make. Apple's 44 is the one a reviewer enforces. */
    if (m.smallN) {
      bad(name + ' has ' + m.smallN + ' control(s) under 44px',
        m.small.join(String.fromCharCode(10)));
    } else {
      ok(name + ' puts every control within a thumb');
    }

    /* HOW THE ROWS BROKE. Reported either way, so a selector that stops
       matching cannot look like a pass. */
    if (m.saidN) {
      bad(name + ' says its own name twice', m.said.join(String.fromCharCode(10)));
    } else {
      ok(name + ' says each of its headings once');
    }

    /* WHAT CANNOT BE READ. Reported either way, so a ground resolver that
       stops resolving cannot look like a pass - and artwork whose colour
       cannot be read from computed style is a number, not a silence. */
    if (m.dimN) {
      bad(name + ' sets ' + m.dimN + ' colour pair(s) below the contrast floor',
        m.dim.join(String.fromCharCode(10)));
    } else {
      ok(name + ' reads at AA everywhere'
        + (m.unread ? ' (' + m.unread + ' over artwork this cannot read)' : ''));
    }

    /* THE MARKS, SAID EVERY TIME like the type count - a screen whose marks
       drift toward its card reads exactly like one that was always clear,
       unless the number is printed while it passes. */
    if (m.inkN) {
      bad(name + ' draws ' + m.inkN + ' mark(s) too close to what they sit on',
        m.ink.join(String.fromCharCode(10)));
    }
    /* THE MARKS A PSEUDO-ELEMENT DRAWS, reported apart from the declared
       ones so a screen that draws rows and no declared mark still says what
       it measured. */
    if (m.edgeN) {
      bad(name + ' draws ' + m.edgeN + ' drawn edge(s) too close to the row',
        m.edge.join(String.fromCharCode(10)));
    } else if (m.edgeAll) {
      ok(name + ' tells ' + m.edgeAll + ' drawn edge(s) from their ground');
    }
    if (m.inkN) {
      /* reported above */
    } else if (m.inkAll) {
      ok(name + ' tells ' + m.inkAll + ' meaning-bearing mark(s) from their ground'
        + (m.inkUnread ? ' (' + m.inkUnread + ' whose colour cannot be read)' : ''));
    }

    if (m.shapeN) {
      bad(name + ' breaks ' + m.shapeN + ' row(s) into a shape that reads as a mistake',
        m.shape.join(String.fromCharCode(10)));
    } else {
      ok(name + ' wraps every row into an even shape');
    }

    if (process.env.TYPE) {
      console.log('  [type] ' + name + ': ' + m.type.length + ' settings');
      m.type.forEach(t => console.log('        ' + t));
    }
    /* A CEILING THAT ONLY EVER COMES DOWN. "Lots of fonts" and "too many
       sizes" were reported screen by screen for as long as nothing counted
       them; two faces are loaded and the stylesheet holds five sizes, so
       the number a reader actually meets was nobody's number. Measured at
       390px on the real shelf, the worst screen was ten, then eight, and is
       seven; ten of the twelve are at five or under. Best practice is
       nearer six, and the ceiling comes down to meet each number as it is
       reached: raise it and the reports come back.

       A setting is one face at one size at one weight. The bookshelf's
       spine labels count, and should - a drawing made of type is still
       type a reader meets.

       AND THE NUMBER IS SAID EVERY TIME, not only when it is over. A check
       that is silent while it passes hides the whole middle of the range: a
       screen drifting from four settings to seven reads exactly like one
       that has always been at four, and the only thing that ever caught
       that was somebody opening the app and saying "too many fonts". The
       count is the measurement; the cap is only where it stops being
       allowed. */
    const TYPE_CAP = 7;
    if (m.type.length > TYPE_CAP) {
      bad(name + ' sets type ' + m.type.length + ' different ways, over '
        + TYPE_CAP, m.type.join(String.fromCharCode(10)));
    } else if (m.type.length) {
      ok(name + ' sets type ' + m.type.length + ' way'
        + (m.type.length === 1 ? '' : 's') + ' (cap ' + TYPE_CAP + ')');
    }

    /* AND A BUTTON LEFT HANGING ON A LINE OF ITS OWN. */
    if (m.lone && m.lone.length) {
      bad(name + ' leaves ' + m.lone.length
        + ' button(s) alone on a line without filling it',
        m.lone.join(String.fromCharCode(10)));
    } else if (m.loneN) {
      ok(name + ' wraps its ' + m.loneN + ' action row(s) with nothing '
        + 'left hanging');
    }

    /* AND A SIX-COLUMN PLAN LEFT RAGGED BY A BUTTON THAT IS NOT DRAWN. */
    if (m.ragged && m.ragged.length) {
      bad(name + ' ends ' + m.ragged.length
        + ' line(s) of its action grid in a hole',
        m.ragged.join(String.fromCharCode(10)));
    } else if (m.raggedN) {
      ok(name + ' fills every line of its ' + m.raggedN
        + ' six-column action row(s)');
    }

    /* AND THE CONTROLS THE BROWSER WOULD PAINT FOR ITSELF. */
    if (m.chrome && m.chrome.length) {
      bad(name + ' leaves ' + m.chrome.length
        + ' control(s) in the browser\u2019s own colour',
        m.chrome.join(String.fromCharCode(10)));
    } else if (m.chromeN) {
      ok(name + ' paints all ' + m.chromeN + ' of its browser-drawn '
        + 'control(s) itself');
    }

    /* AND THE SIZE SAID OUT LOUD WHERE THERE IS ONE TO SAY, for the same
       reason the type count is: a number nobody prints is a number nobody
       notices drifting. */
    if (m.glyph && m.glyph.length) {
      bad(name + ' draws ' + m.glyph.length + ' one-mark button(s) too small',
        m.glyph.join(String.fromCharCode(10)));
    } else if (m.glyphN) {
      ok(name + ' draws its ' + m.glyphN + ' one-mark button(s) at '
        + m.glyphAt + ' (floor 20px)');
    }

    if (m.geomN) {
      bad(name + ' has ' + m.geomN + ' control(s) breaking their own rule',
        m.geom.join(String.fromCharCode(10)));
    }

    if (m.pins && m.pins.length) {
      bad(name + ' gives every pin the biggest target it can',
        m.pins.join(String.fromCharCode(10)));
    } else if (name === 'map' || name === 'mapzoom') {
      ok(name + ' gives every pin the biggest target it can');
    }

    if (m.nested.length) {
      bad(name + ' draws no card inside another card',
        m.nested.join('\n'));
    } else {
      ok(name + ' draws no card inside another card');
    }

    /* AND THE CARDS SHARE A GUTTER. Two distances from the edge means one of
       them is wrong, and the count says which. */
    const lefts = Object.keys(m.edges);
    if (lefts.length > 1) {
      bad(name + ' sets every card on one gutter',
        lefts.map(x => x + 'px: ' + m.edges[x].length + ' card(s) — '
          + m.edges[x][0]).join('\n'));
    } else if (lefts.length) {
      ok(name + ' sets every card on one gutter (' + lefts[0] + 'px)');
    }
  }

  /* NO RULE IS CANCELLED BY A LATER ONE OF THE SAME WEIGHT. Two single-class
     rules weigh the same, so the later one wins whatever either of them
     means - and .btn-gold was declared 1,100 lines ABOVE .btn, which sets
     the same four properties. Every one of the app's 76 gold buttons was
     drawn as an ordinary dark one, and no colour check could see it: the
     computed pair was white on chrome, which passes.

     IT IS JUDGED ON THE DOM, not on the markup read as text. A class string
     is built by concatenation as often as it is written whole, so a scan of
     the source cannot tell a fragment from a complete list - and it reads
     one fragment as the only place a class is used, which makes a dead rule
     look alive. The browser already knows.

     ALIVE MEANS ALIVE SOMEWHERE. A base class losing a property to a
     modifier is the cascade working; the fault is a declaration overruled on
     EVERY shape its class is ever drawn on.

     AND IT WALKS INTO THE MEDIA BLOCKS THAT CURRENTLY MATCH. The first
     version read top-level rules only and missed .scanrow, whose grid was
     cancelled by an .item inside the 560px block - so it found the two
     faults whose winner was top-level and said nothing about the one that
     actually mattered on a phone. Only the blocks matchMedia agrees with, so
     @media print is out and the answer belongs to the width being
     measured.

     SO IT IS ASKED AT BOTH WIDTHS AND ONLY BELIEVED WHERE THEY AGREE. A
     responsive override is not dead code: the shelf's list header is
     display:none under 560px on purpose, so .shelfgrid's grid is genuinely
     overruled on a phone and genuinely used at 1024. Dead means dead at
     every width this file measures, which is what separates a rule nobody
     can reach from a rule somebody meant to switch off. */
  const deadAt = () => p.evaluate(shapes => {
    const rules = [];
    let n = 0;
    const read = (rs, depth) => {
      for (const r of rs) {
        if (r.cssRules && r.conditionText !== undefined) {
          if (window.matchMedia(r.conditionText).matches) {
            read(r.cssRules, depth + 1);
          }
          continue;
        }
        if (!r.selectorText) continue;
        n++;
        /* WHETHER THIS RULE CAME OUT OF A MEDIA BLOCK. A breakpoint copy of
           the same selector is a responsive VALUE, not a duplicate: the base
           applies BETWEEN the breakpoints, which two measured widths cannot
           see. `.tiles.books { --scale: 1 }` is overridden at 390px and at
           1024px and is exactly what draws at 600px. */
        const cond = depth > 0;
        /* THE CSSOM HANDS BACK LONGHANDS, so `padding` arrives as its four
           sides and `border` as its twelve - which is why these compare
           exactly rather than having to know which shorthand covers what. */
        const props = [];
        for (let i = 0; i < r.style.length; i++) props.push(r.style[i]);
        r.selectorText.split(',').map(x => x.trim()).forEach(sel => {
          /* ANY SELECTOR MADE ONLY OF CLASSES, not just a single one. A
             compound like `.chiprow .chip` cannot be judged from a flat
             class list - it asks where the node SITS - so only selectors
             whose whole text is classes on one element are read, and the
             count of them is the specificity. */
          if (/^(\.[A-Za-z0-9_-]+)+$/.test(sel)) {
            const need = sel.split('.').filter(Boolean);
            rules.push({ need: need, props: props, order: n,
              spec: need.length, sel: sel, cond: cond });
          }
        });
      }
    };
    for (const sheet of document.styleSheets) {
      let rs;
      try { rs = sheet.cssRules; } catch (e) { continue; }
      read(rs, 0);
    }
    const sets = shapes.map(sh => sh.split(' ').filter(Boolean));
    const on = r => sets.filter(t => r.need.every(c => t.indexOf(c) >= 0));
    /* WHICH OF TWO RULES WINS: more classes first, and only then the later
       one. Order alone was the whole test until 2026-12-14, so a
       declaration beaten by a HIGHER-specificity selector read as alive
       however completely it was overruled - the cascade family that put the
       shelf's list header at 17.4px on a phone, where `.listhead.bcols`
       (0,2,0) beat the 560px rule hiding `.listhead` (0,1,0). */
    const beats = (d, r) => d.spec > r.spec
      || (d.spec === r.spec && d.order > r.order);
    /* AND A MODIFIER ON THE SAME BASE IS SPECIALISATION, NOT A COLLISION.
       `.portveto.portturn` beating `.portveto` is the pattern working: a
       base rule holds the complete definition and a variant specialises it,
       and on a base whose only drawn shape carries the variant EVERY
       overridden declaration reads as dead - which is a tail with no end and
       nothing in it anybody wrote by mistake. What surprises is a rule from
       somewhere ELSE winning: `.sticky-act { margin-top: 10px }` has never
       once applied, because its only shape is `btn wide btn-gold sticky-act`
       and `.btn.wide` (0,2,0) beats it (0,1,0) - the same cascade family as
       the 76 gold buttons drawn as ordinary dark ones. So a winner whose
       classes are a superset of the loser's is skipped, and an unrelated
       class is reported. */
    const kin = (d, r) => r.need.every(c => d.need.indexOf(c) >= 0);
    const dead = [];
    rules.forEach(r => {
      const seen = on(r);
      if (!seen.length) return;
      r.props.forEach(pr => {
        let winner = '';
        const alive = seen.some(t => !rules.some(d => {
          if (d === r || !beats(d, r) || d.props.indexOf(pr) < 0) return false;
          if (d.spec > r.spec && kin(d, r)) return false;
          if (d.cond && !r.cond && d.spec === r.spec && kin(d, r)) return false;
          if (!d.need.every(c => t.indexOf(c) >= 0)) return false;
          winner = d.sel;
          return true;
        }));
        if (!alive) {
          dead.push(r.sel + ' { ' + pr + ' } never applies \u2014 ' + winner
            + ' overrules it on all ' + seen.length + ' shape(s) '
            + r.sel + ' is drawn on');
        }
      });
    });
    return { dead: dead, rules: rules.length, shapes: shapes.length };
  }, [...new Set(shapes)]);

  /* AND THE SHEETS, AT PHONE WIDTH, through the SAME measure as a screen -
     rooted at `#modal` rather than at `.screen.on`. A second copy of the
     contrast walk is the fault 30d exists for, and this file already holds
     the only two there should be, so the root moved rather than the walk.

     DRIVEN BEFORE THE DESKTOP PASS and after the screens, because a sheet
     is opened on a screen and leaves state behind it: the lineup fixture
     writes S.lineups, which any screen measured afterwards would be
     measuring. */
  for (const [name, on, open] of MODALS) {
    const base = SCREENS.filter(e => e[0] === on)[0];
    if (!base) { bad(name + ' names a screen this file does not draw', on); continue; }
    const drew = await drawScreen(p, base);
    if (drew !== 'ok') { bad(name + ' could not reach ' + on, drew); continue; }
    const got = await drawModal(p, open);
    if (got !== 'ok') { bad(name + ' did not open', got); continue; }
    await p.waitForTimeout(120);
    await p.screenshot({ path: path.join(OUT, 'sheet-' + name + '.png') });
    const m = await measure('#modal');
    if (m.noScreen) { bad(name + ' has no sheet to measure', '#modal is gone'); continue; }

    /* THE SHEET'S OWN FRAME. v2.10.34 shipped an edit sheet holding 596px
       of controls in a 366px frame while the page behind it fitted a phone
       perfectly - which is exactly why the page is the wrong thing to ask. */
    if (m.page > m.view + 1) {
      bad(name + ' scrolls sideways in its sheet',
        m.page + 'px of sheet in a ' + m.view + 'px frame\n'
        + m.wide.join('\n'));
    } else if (m.wide.length) {
      bad(name + ' has text wider than the box it sits in',
        m.wide.join('\n'));
    } else {
      ok(name + ' fits its ' + m.view + 'px sheet');
    }
    if (m.cutN) {
      bad(name + ' cuts off ' + m.cutN + ' box(es) nobody can scroll',
        m.cut.join(String.fromCharCode(10)));
    } else {
      ok(name + ' leaves nothing cut off that cannot be reached');
    }

    /* A CHIP INSIDE A SHEET IS A CONTROL LIKE ANY OTHER, and the fifteen on
       the guess sheet were held to the 44px floor by the walk alone, which
       is the only other pass that can reach inside a modal. */
    if (m.smallN) {
      bad(name + ' has ' + m.smallN + ' control(s) under 44px in its sheet',
        m.small.join(String.fromCharCode(10)));
    } else {
      ok(name + ' puts every control in its sheet within a thumb');
    }

    /* AND A COUNT, so a root that stops matching cannot look like a pass.
       A sheet with nothing to measure is a sheet that did not build. */
    /* A FLOOR, BECAUSE A SHEET THAT BUILT NOTHING PASSES EVERY QUESTION
       ASKED OF IT. The first draft of this guard read `!m.dim` - an empty
       array, which is truthy, so it could never fire: a check that cannot
       fail is not a check, and that is the trap this whole pass exists to
       close one floor down. */
    if (m.textAll < 4) {
      bad(name + ' measured almost nothing', 'the walk judged '
        + m.textAll + ' run(s) of text in this sheet');
    }
    if (m.dimN) {
      bad(name + ' sets ' + m.dimN + ' colour pair(s) below the contrast floor',
        m.dim.join(String.fromCharCode(10)));
    } else {
      ok(name + ' reads at AA across ' + m.textAll + ' run(s) of text in its sheet'
        + (m.unread ? ' (' + m.unread + ' over artwork this cannot read)' : ''));
    }
    if (m.inkN) {
      bad(name + ' draws ' + m.inkN + ' mark(s) too close to their ground',
        m.ink.join(String.fromCharCode(10)));
    }

    /* AND THE SAME SHEET AT NIGHT. Both faults this file has found inside a
       control - the UA's grey on a bare <button>, a field keeping black text
       under font:inherit - were invisible by day and unreadable in the dark. */
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForTimeout(90);
    const night = await measure('#modal');
    await p.emulateMedia({ colorScheme: 'light' });
    await p.waitForTimeout(90);
    if (night.dimN) {
      bad(name + ' sets ' + night.dimN + ' colour pair(s) below the floor at night',
        night.dim.join(String.fromCharCode(10)));
    } else {
      ok(name + ' reads at AA in its sheet in the dark too');
    }
    if (night.inkN) {
      bad(name + ' draws ' + night.inkN + ' mark(s) too close to their ground at night',
        night.ink.join(String.fromCharCode(10)));
    }
    /* AND THE ONE THING A SHEET SAYS THAT NO ASSERTION CAN REACH. The two
       doors behind this line are tested in the suite; the CALL is a single
       line of screen code, and dropping it leaves every check green - which
       is the hole that put an edit bug back one build ago. The fixture is
       built from bottlings the shelf owns, so the sentence has to be there. */
    if (name === 'lineupreveal') {
      const said = await p.evaluate(() =>
        (document.getElementById('modal').textContent || ''));
      if (said.indexOf('On your shelf') < 0) {
        bad(name + ' does not say the bottling is on your own shelf',
          'the card is built from bottles this shelf holds and the sheet '
          + 'names none of them');
      } else {
        ok(name + ' says a revealed bottling is one you own');
      }
      /* AND IT DOES NOT OFFER TO BUY WHAT YOU ALREADY HAVE. The sheet said
         "On your shelf" and drew Want two lines below it - the screen
         contradicting itself, which no contrast, type or tap check can
         see. The fixture owns every bottling on the card, so Want must be
         absent from this sheet entirely. */
      const wants = await p.evaluate(() => Array.prototype.slice.call(
        document.querySelectorAll('#modal button'))
        .filter(b => b.textContent.trim() === 'Want').length);
      if (wants) {
        bad(name + ' offers Want for a bottle already on the shelf',
          'the sheet says it is on your shelf and offers to put it on the '
          + 'shopping list ' + wants + ' line(s) below');
      } else {
        ok(name + ' does not offer Want for a bottle you already own');
      }
    }
    await p.evaluate(() => { try { closeModal(); } catch (e) {} });
  }

  /* THE SAME SCREENS AT A DESKTOP WIDTH, through the same drawScreen - so a
     screen added to SCREENS is measured at both widths or at neither. The
     phone pass asks what a phone SHOWS; this asks the one thing a wide layout
     gets wrong, which is content given a box it does not fit in. Narrow by
     comparison: a desktop has room, so the faults that survive there are
     tracks sized for content they no longer hold. */
  await p.setViewportSize(DESK);
  for (const entry of SCREENS) {
    const name = entry[0];
    const drew = await drawScreen(p, entry);
    if (drew !== 'ok') {
      bad(name + ' did not draw at ' + DESK.width + 'px', drew);
      continue;
    }
    shapes.push(...await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('*').forEach(e => {
        if (e.classList.length) out.push([...e.classList].sort().join(' '));
      });
      return [...new Set(out)];
    }));
    const d = await p.evaluate(scrId => {
      const scr = document.getElementById(scrId);
      if (!scr) return { err: 'NO SCREEN ' + scrId };
      /* THE SHELF'S DESKTOP LAYOUT IS THE TABLE, and the table is only drawn
         once the list is on - the tiles are what an untouched shelf shows.
         Measuring the tiles would have missed the very fault this pass was
         written for. Put back below, because a pass that leaves app state
         behind cannot be trusted and neither can what runs after it. */
      const wasSub = S.shelfSub;
      if (scrId === 'scr-shelf') { S.shelfSub = 'all'; renderShelf(); }
      const seen = e => e.getClientRects().length > 0;
      const clip = [], lap = [];
      scr.querySelectorAll('*').forEach(e => {
        if (!seen(e)) return;
        /* SVG LAYS ITSELF OUT and answers scrollWidth by its own rules, so
           the radar and the map read as clipped on every screen they are on.
           Excluded out loud rather than quietly tuned away. */
        if (e instanceof SVGElement || e.closest('svg')) return;
        const cs = getComputedStyle(e);
        if (cs.overflowX !== 'visible') return;
        const over = e.scrollWidth - e.clientWidth;
        if (over > 1) {
          clip.push(String(e.className || e.tagName).slice(0, 28)
            + ' needs ' + over + 'px more than it was given');
        }
      });
      /* AND NOTHING SITS ON TOP OF WHAT COMES AFTER IT. A clipped box and an
         overlapping one are different faults: a grid track too small clips,
         and a painted glyph wider than its track laps the next column. */
      scr.querySelectorAll('.item, .listhead').forEach(r => {
        if (!seen(r)) return;
        const kids = [...r.children].filter(seen);
        for (let i = 0; i < kids.length - 1; i++) {
          const x = kids[i].getBoundingClientRect();
          const y = kids[i + 1].getBoundingClientRect();
          if (x.right > y.left + 1.5) {
            lap.push(String(kids[i].className || '?').slice(0, 22) + ' laps '
              + String(kids[i + 1].className || '?').slice(0, 22)
              + ' by ' + Math.round(x.right - y.left) + 'px');
          }
        }
      });
      if (scrId === 'scr-shelf') { S.shelfSub = wasSub; renderShelf(); }
      const uniq = a => [...new Set(a)];
      return { clip: uniq(clip).slice(0, 5), clipN: clip.length,
               lap: uniq(lap).slice(0, 5), lapN: lap.length,
               page: document.documentElement.scrollWidth };
    }, entry[2]);
    if (d.err) { bad(name + ' could not be measured at a desktop', d.err); }
    else if (d.clipN || d.lapN) {
      bad(name + ' gives everything on it room at ' + DESK.width + 'px',
        d.clip.concat(d.lap).join('\n')
        + (d.clipN + d.lapN > 5
            ? '\n(' + (d.clipN + d.lapN) + ' in all)' : ''));
    } else {
      ok(name + ' gives everything on it room at ' + DESK.width + 'px');
    }
  }
  const deskDead = await deadAt();

  /* THE COLUMN STOPS, AND NOTHING ELSE HERE LOOKS. Every pass above runs
     at 1024 or 390 and the content cap is wider than both, so the one
     width at which the cap does anything was measured by nothing - raise
     it, lower it or lose it and every check stayed green. One screen is
     enough, because the cap is on .screen and the nav rather than on
     anything a screen draws. The number is READ OUT OF THE STYLESHEET
     rather than typed here: two places holding one number is how they come
     to disagree (30d). */
  const capSrc = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const capM = capSrc.match(/\.screen\{max-width:(\d+)px\}/);
  if (!capM) {
    bad('the content cap could be read from the stylesheet',
      'no `.screen{max-width:NNNpx}` rule - this check has stopped '
      + 'measuring the thing it names');
  } else {
    const CAP = +capM[1];
    const WIDE = { width: CAP + 400, height: 900 };
    await p.setViewportSize(WIDE);
    await drawScreen(p, SCREENS.find(r => r[0] === 'shelf'));
    const c = await p.evaluate(() => {
      const s2 = document.querySelector('.screen.on').getBoundingClientRect();
      const n2 = document.querySelector('nav').getBoundingClientRect();
      return { w: Math.round(s2.width), navW: Math.round(n2.width),
        left: Math.round(s2.left),
        right: Math.round(window.innerWidth - s2.right),
        navLeft: Math.round(n2.left),
        navRight: Math.round(window.innerWidth - n2.right),
        page: document.documentElement.scrollWidth,
        win: window.innerWidth };
    });
    const capBad = [];
    if (c.w !== CAP) capBad.push('the screen is ' + c.w + 'px, not ' + CAP);
    if (c.navW !== CAP) capBad.push('the nav is ' + c.navW + 'px, not ' + CAP);
    if (Math.abs(c.left - c.right) > 1) {
      capBad.push('the column is not centred: ' + c.left + 'px left against '
        + c.right + 'px right');
    }
    if (Math.abs(c.navLeft - c.navRight) > 1) {
      capBad.push('the nav is not centred: ' + c.navLeft + 'px left against '
        + c.navRight + 'px right');
    }
    if (c.page > c.win) {
      capBad.push('the page scrolls sideways at ' + c.win + 'px');
    }
    if (capBad.length) {
      bad('the content column stops at ' + CAP + 'px and centres',
        capBad.join('\n'));
    } else {
      ok('the content column stops at ' + CAP + 'px and centres, measured at '
        + WIDE.width + 'px');
    }
  }

  await p.setViewportSize(PHONE);
  const phoneDead = await deadAt();
  /* AND IT FOUND RULES AND SHAPES TO READ. A rewrite that stopped matching
     either would pass for ever. */
  if (phoneDead.rules < 150 || phoneDead.shapes < 200) {
    bad('the dead-rule scan read the page',
      'only ' + phoneDead.rules + ' class rules and ' + phoneDead.shapes
      + ' element shapes - it has stopped reading one of them');
  } else {
    const both = phoneDead.dead.filter(d => deskDead.dead.indexOf(d) >= 0);
    if (both.length) {
      bad('no declaration is overruled everywhere it is drawn',
        both.join('\n'));
    } else {
      ok('no declaration is overruled everywhere it is drawn ('
        + phoneDead.rules + ' class rules over ' + phoneDead.shapes
        + ' element shapes, at both widths)');
    }
  }


  /* ------------------------------------------------------------------
     EVERY GROUND IS PAINTED WITH A COLOUR THE THEME CAN MOVE.

     A STATE IS DRAWN BY NO SCREEN HERE, so until 2026-12-12 it was measured
     by nothing. A field the lookup filled, a field a refusal is waiting on,
     an error box, a held reel: each is a class the app adds at a moment this
     file never reaches, and each carried a hard-coded light ground under an
     ink that FLIPS. .field.needed was 1.01:1 at night and .field.looked
     1.08 - photographed on a real phone, with 305 layout checks green. The
     repaint had already learned this once (the four --tint-* tokens exist
     because the TAG grounds had the same fault) and left eight more behind.

     SO THE QUESTION IS THE RULE, NOT THE RATIO. Measuring one was the first
     attempt and it cried wolf on every mark in the app: a probe has to put
     words inside the element to measure ink, and a syncdot, a meter fill
     and a typing dot never hold any - 17 findings, none of them real.
     A LITERAL GROUND IS WRONG EVEN WHERE IT IS LEGIBLE, which is the
     stronger claim and the one that needs no words: a tag painted #E4EDE4
     read at 5.26 in both themes and was still a daylight swatch sitting in
     a dark card. Every ground the theme can move is already measured, on
     real screens with real text, by the night pass above.

     IT READS THE STYLESHEET, NOT A LIST, which is the whole difference from
     a curated roster of states: a rule written tomorrow is judged tomorrow.
     ARTWORK IS THE ONE ALLOWANCE and it is named with its reason - a felt,
     a wooden board and a liquid are pictures of real things, not UI colours,
     and --artflip is how the app turns a picture over at night. */
  /* THREE GROUNDS ARE WRITTEN OUTSIDE THE THEME ON PURPOSE, each with the
     reason it is right rather than a bare name - and the list is held to
     being USED below, because an allowance that has stopped being needed
     is a fault of its own. */
  const GROUND_ALLOW = {
    '.overlay':
      'a scrim darkens whatever is behind it, which is right in either theme',
    'nav button[aria-current="page"]':
      'a 10% wash over the nav, and chrome does not flip',
    '.mapctl button':
      'these float on the map, a light illustration in BOTH themes - the '
      + 'same reason their glyph is --ink-ground rather than --ink-deep'
  };
  const litGrounds = allow => p.evaluate(allow => {
    const LIT = /#[0-9A-Fa-f]{3,8}\b|\brgba?\(|\bhsla?\(/;
    const out = [], used = [];
    let rules = 0;
    const read = rs => {
      for (const r of rs) {
        if (r.cssRules && r.conditionText !== undefined) {
          if (window.matchMedia(r.conditionText).matches) read(r.cssRules);
          continue;
        }
        if (!r.selectorText || !r.style) continue;
        /* :root is where a literal belongs - that IS the theme. */
        if (/(^|,)\s*:root\b/.test(r.selectorText)) continue;
        const bg = r.style.getPropertyValue('background-color')
          || r.style.getPropertyValue('background');
        if (!bg) continue;
        rules++;
        if (!LIT.test(bg)) continue;
        /* A picture of a real thing, turned over by --artflip. */
        if (/gradient\(/.test(bg)) continue;
        if (allow[r.selectorText]) { used.push(r.selectorText); continue; }
        out.push(r.selectorText + ' { background: ' + bg.trim() + ' }');
      }
    };
    for (const sheet of document.styleSheets) {
      let rs; try { rs = sheet.cssRules; } catch (e) { continue; }
      read(rs);
    }
    return { lit: out, rules: rules, used: [...new Set(used)] };
  }, allow);

  const GROUND_FLOOR = 100;
  {
    const g = await litGrounds(GROUND_ALLOW);
    const stale = Object.keys(GROUND_ALLOW)
      .filter(k => g.used.indexOf(k) < 0);
    if (g.rules < GROUND_FLOOR) {
      bad('the ground scan read the stylesheet',
        'it found only ' + g.rules + ' rule(s) painting a ground, under the '
        + 'floor of ' + GROUND_FLOOR + ' - it has stopped reading them');
    } else if (stale.length) {
      bad('every ground written outside the theme still needs its allowance',
        stale.join('\n') + '\nno longer paints a literal ground - take it off '
        + 'GROUND_ALLOW, or the next one to land there is excused unseen');
    } else if (g.lit.length) {
      bad('every ground is painted with a colour the theme can move',
        g.lit.length + ' of ' + g.rules + ' ground(s) are written outside it:\n'
        + g.lit.join('\n'));
    } else {
      ok('all ' + g.rules + ' painted grounds take a colour the theme can '
        + 'move (' + g.used.length + ' allowed, each with its reason)');
    }
  }

  if (threw.length) bad('the page threw while drawing', threw.join('\n'));
  await b.close();
  console.log('\n  ' + SCREENS.length + ' screenshots in shots/');
  /* LAYOUT, not phone: these run at 390 AND at 1024 now, and a tally that
     says phone is how a desktop fault comes to look like somebody else's
     problem. */
  console.log(fails ? '✖ ' + fails + ' of ' + checks + ' layout checks '
    + 'found something' : '✓ all ' + checks + ' layout checks pass');
  process.exit(fails ? 1 : 0);
})();
