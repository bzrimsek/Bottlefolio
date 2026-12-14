/* Every screen, driven directly, in seconds.
 *
 * The gap this fills. browser.js walks the app like a person — clicking
 * nav, waiting for selectors — and takes two minutes, so it is run at the
 * end and a failure in it is expensive to diagnose. Most of what it
 * catches is a screen that THREW while drawing, and that does not need
 * clicking: calling the render function is enough.
 *
 * Written after a split of renderShop broke the walk and the cause took
 * two full runs and a revert to find. The cause was a NAME COLLISION —
 * the new function reused a name that already existed, so the app called
 * the wrong body. This probe reproduced it in seven seconds, and
 * consistency.js now refuses a build with two functions sharing a name.
 *
 * It does not replace the walk. It catches the throw; the walk catches the
 * button that no longer leads anywhere.
 */
const { chromium } = require('playwright');
const path=require('path'), fs=require('fs');
/* The folder this file is IN, not a path typed once and outlived. It said
   /home/claude/kb, which was the container path in an earlier session and
   has not existed for weeks - so this scan threw on its own data file and
   stayed broken for however long nobody ran it. A scan that cannot run is
   worse than one that fails, because a failure is reported and this was
   not. Found 2026-09-09 when BZ asked for all of them to be run. */
const dir = __dirname;
(async()=>{
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:900,height:900}});
  const threw=[];
  p.on('pageerror',e=>threw.push(e.message));
  /* The SDK, answered here and signed out — see fake-sdk.js. */
  await require('./fake-sdk.js').offline(p);
  await p.route('http://app.local/**', r=>{
    const n=r.request().url().split('app.local/')[1].split('?')[0]||'index.html';
    const f=path.join(dir,n);
    if(!fs.existsSync(f)) return r.fulfill({status:404,body:''});
    const t=n.endsWith('.json')?'application/json':n.endsWith('.js')?'text/javascript':n.endsWith('.png')?'image/png':'text/html';
    r.fulfill({status:200,contentType:t,body:fs.readFileSync(f)});
  });
  await p.goto('http://app.local/index.html'); await p.waitForTimeout(1200);
  const eng = require('./engine.js');
    /* THROUGH THE ONE SHELF LOADER (2026-11-02). Nine harnesses set
       S.bottles and S.custom by hand and not one joined the shared library,
       so each graded his real shelf against a catalogue of 322 entries in
       which 53 of his 356 owned bottlings did not exist. eng.loadShelf is
       the door, and it refuses a catalogue that short. */
  await eng.loadShelf(p, eng.shelf(dir));
  // drive the screen directly: no clicking, no waiting on selectors
  const out = await p.evaluate(()=>{
    const r={};
    ['store','plan','offer','online'].forEach(m=>{
      S.shopMode=m; S.shop={}; S.shopFound=null;
      const box=document.getElementById('shopQ'); if(box) box.value='';
      try { renderShop(); r[m]=document.querySelectorAll('#scr-shop .sheet,#scr-shop .modetile').length; }
      catch(e){ r[m]='THREW '+e.message; }
    });
    /* Every OTHER screen, called directly. The walk clicks its way to
       these and takes two minutes; a screen that throws while drawing
       does not need clicking to prove it. */
    [['home', 'renderHome'], ['shelf', 'renderShelf'],
     ['flights', 'renderFlights'], ['settings', 'renderSettings'],
     ['library', 'renderLibraryScreen'],
     /* ['shared', 'renderShared'] stood here. The screen was deleted in
        thread 6 when the Buddies tab replaced it, and this list kept
        asking for it - reported as "shared MISSING renderShared" on every
        run, which nobody saw because the scan itself had been unable to
        start since its data path went stale. */
     ['pour', 'renderReels'], ['info', 'renderReference'],
     /* THIS LIST IS HAND-KEPT, so a new screen is invisible to it until
        somebody adds it - which is why the guests page is here the day it
        was written. The PERSON page is not: renderPerson returns at once
        with nobody chosen, so calling it here would pass without drawing
        anything. The walk taps a row to reach it, which is real. */
     ['guests', 'renderGuestsPage'],
     ['map', 'renderMap'], ['log', 'renderHistory']].forEach(([nm, fn]) => {
      if (typeof window[fn] !== 'function') { r[nm] = 'MISSING ' + fn; return; }
      try { window[fn](); r[nm] = 'ok'; }
      catch (e) { r[nm] = 'THREW ' + e.message; }
    });

    /* THE SHEET FOR A BOTTLE ON SOMEBODY ELSE'S SHELF, both ways round. It
       offered "Pour" for a whisky BZ does not hold while hiding the bottle
       page for the same reason (2026-10-01: "the options make no sense if I
       don't have the bottle"), and nothing opened this sheet at all - it is
       three screens deep, behind a region of the Venn and then a row.

       BOTH WAYS, because the fault was one button asking and the other not: a
       check that only opened the not-mine sheet would pass a build that never
       offered a pour to anybody. */
    try {
      const sheetSays = p => {
        showPourChoice(p, ['Kevrin']);
        const m3 = document.getElementById('modal');
        const said = m3 ? [...m3.querySelectorAll('button')]
          .map(b => b.textContent.trim()) : [];
        closeModal();
        return said;
      };
      const held = Object.keys(S.catalog)[0];
      const theirs = sheetSays({ k: 'nothing_of_mine_at_all',
        name: 'A Whisky Of Theirs' });
      const ours = held ? sheetSays(S.catalog[held]) : ['Pour'];
      r.pourSheet = theirs.indexOf('Pour') >= 0
        ? 'THREW it offers to pour a bottle you do not hold'
        : theirs.indexOf('Open its page') >= 0
          ? 'THREW it offers the bottle page for a bottle you do not hold'
        : !theirs.some(b => /^Propose this pour/.test(b))
          ? 'THREW it does not offer to propose the pour'
        : ours.indexOf('Pour') < 0
          ? 'THREW it does not offer to pour a bottle you DO hold'
        : 'ok(' + theirs.length + ' theirs, ' + ours.length + ' mine)';
    } catch (e) { r.pourSheet = 'THREW ' + e.message; }

    /* EVERY TAB OF SETTINGS, TWICE EACH (BZ, 2026-10-01: one place for
       settings, in tabs). renderSettings above proves whichever tab was saved;
       the other six were new and undrawn, and a panel that throws leaves a
       working tab strip above a blank page - a fault that photographs fine.

       DRAWN TWICE, AND THE SECOND ONE JUDGED. Not for doubling - renderSettings
       empties the body and builds a fresh panel div, so an appending panel
       appends into a new box and nothing can stack. For the other half of rule
       30e: a panel that consumes a queue, moves finished elements or reads a
       module-level array is right on the first draw and empty or throwing on the
       second, which is exactly how the SETTINGS_ONPAGE hoist used to fail. */
    /* THE ORGANISING SWITCH ONLY (2026-10-27). S.admin reveals the advanced
       tabs and is this device's own, so it stays. The field this line used
       to set beside it - whether the account may write the library - does
       not exist in index.html any more, and a harness that sets it is a
       harness asserting it still does. */
    S.admin = true;
    L.settingsView('account', true).tabs.forEach(t => {
      try {
        S.settingsTab = t.id;
        renderSettings();
        /* THE PANEL, NOT THE BODY. Counting the body passed an empty panel,
           because the tab strip above it is seven buttons of its own - found by
           making aboutPanel return before drawing and watching this stay
           green. The panel is the last thing renderSettings appends. */
        const seen = () => {
          const b = document.getElementById('settingsBody');
          const p = b && b.lastElementChild;
          return p ? p.querySelectorAll('button,input,select,textarea,.sheet')
            .length : 0;
        };
        const once = seen();
        renderSettings();
        const twice = seen();
        r['tab:' + t.id] = !once ? 'EMPTY'
          : !twice ? 'THREW it drew nothing the second time'
          : 'ok(' + twice + ')';
      } catch (e) { r['tab:' + t.id] = 'THREW ' + e.message; }
    });
    S.settingsTab = 'account';

    /* The MODALS, which nothing else opens.

       Every screen check draws a page; none of them opens the sheets that
       sit on top, and that is where a whole day of bugs lived — a fill
       that offered two entries, a take-back with no detail, a finder that
       looked like an explainer. Opening one and counting what it drew is
       enough to catch a throw or an empty sheet. */
    LIB.products = {};
    for (let i = 0; i < 12; i++) {
      LIB.products['e' + i] = { name: 'Entry ' + i, proof: 100,
        dist: 'House ' + i, sub: 'scotch' };
    }
    /* NO LIB.admin (2026-10-27). The field is gone from index.html - the
       library admin is admin.html's - and a harness that sets it is a
       harness asserting it still exists. */
    S.lookupUrl = 'https://example.invalid/lookup';
    /* THE LIBRARY FILL MOVED TO admin.js with the sheet it opens. Both
       checks went with it: the one that counts what the sheet draws, and
       the one that reads the number in its heading. */
    [['import', () => importDialog()],
     ['receipts', () => receiptsDialog()],
     ['bottle form', () => productForm(null)]].forEach(([nm, open]) => {
      try {
        open();
        const m2 = document.getElementById('modal');
        const n = m2 ? m2.querySelectorAll('button,input,textarea').length : 0;
        r['modal:' + nm] = n ? 'ok(' + n + ')' : 'EMPTY';
        closeModal();
      } catch (e) { r['modal:' + nm] = 'THREW ' + e.message; }
    });
    /* The fill-offers check moved to admin.js on 2026-10-27, and its reason
       went with it: the sheet offered two entries when the library held 422,
       because the snapshot was keyed on a field the rows do not carry and
       they all collapsed into one bucket - so the check reads the heading a
       person actually sees rather than asking the list helper. */

    /* THE GRAIN BLOCK: TWICE, AND IN SEQUENCE (rule 30e).

       A published bill and a category rule must not read the same, and the
       second bottle opened must not wear the first one's label. Rendered
       twice as well, because this block appends into the sheet and a
       doubled render is how appended blocks fail. */
    try {
      const mk = (k, name, extra) => Object.assign(
        { k: k, name: name, sub: 'scotch', style: 'single malt', proof: 92 },
        extra || {});
      /* One with nothing printed - the category rule applies - and one with
         a bill the producer published. */
      S.custom = Object.assign({}, S.custom, {
        zzLaw: mk('zzLaw', 'Rule Only 12'),
        zzSaid: mk('zzSaid', 'Printed Bill 12',
          { mash: '80% malted barley, 20% rye' })
      });
      S.bottles = (S.bottles || []).concat([
        { id: 'zb1', k: 'zzLaw', status: 'open' },
        { id: 'zb2', k: 'zzSaid', status: 'open' }
      ]);
      save_(); rebuildCatalog();

      const words = () => {
        const d = document.getElementById('scr-detail');
        return d ? d.textContent : '';
      };
      const tags = () => {
        const d = document.getElementById('scr-detail');
        return d ? d.querySelectorAll('.tag.grain').length : 0;
      };
      const SAYS_RULE = /What the category requires/;

      show('detail'); showBottle('zzLaw');
      const lawOnce = tags();
      if (!SAYS_RULE.test(words())) {
        r.mashLabel = 'THREW a by-law bill is not labelled as the rule';
      } else if (/80% malted barley/i.test(words())) {
        r.mashLabel = 'THREW the rule bottle shows another bottle\u2019s bill';
      } else {
        /* SECOND RENDER, same bottle: appended blocks double or they do not. */
        showBottle('zzLaw');
        r.mashLabel = tags() === lawOnce
          ? 'ok(' + lawOnce + ' tags)'
          : 'THREW the grain tags doubled on a second render: '
            + lawOnce + ' then ' + tags();
      }

      /* Case-insensitively since v2.5.76: a bill the tags say in full is no
         longer printed underneath them as well, and the tags capitalise the
         grain. What is being checked is that the published bill is SHOWN and
         is not called the category rule, which both still hold. */
      /* THE SEQUENCE. Rule bottle, then printed bottle, then back. */
      showBottle('zzSaid');
      const saidWords = words();
      showBottle('zzLaw');
      const backWords = words();
      r.mashSeq =
        SAYS_RULE.test(saidWords)
          ? 'THREW a published bill is called the category rule'
        : !/80% malted barley/i.test(saidWords)
          ? 'THREW a published bill is not shown'
        : !SAYS_RULE.test(backWords)
          ? 'THREW the rule label is lost after another bottle'
        : /80% malted barley/i.test(backWords)
          ? 'THREW the previous bottle\u2019s bill survived the next render'
          : 'ok';
    } catch (e) { r.mashLabel = 'THREW ' + e.message; }

    /* THE TASTE LINE: TWICE, AND IN SEQUENCE (rule 30e, v2.5.46).

       It is appended into the tasting card, which is how a doubled render
       shows up, and it must not carry the previous bottle's flavours into
       the next one. A bottle whose notes say only a colour and a finish
       must show no line at all, because neither is a taste - that is the
       case a screen gets wrong by showing an empty label. */
    try {
      const mk = (k, name, tn) => ({ k: k, name: name, sub: 'bourbon',
        style: 'straight bourbon', proof: 100, tn: tn });
      S.custom = Object.assign({}, S.custom, {
        zzTaste: mk('zzTaste', 'Tastes Of Things',
          { nose: 'Vanilla and toasted oak', palate: 'Caramel, cinnamon',
            finish: 'Long, drying' }),
        zzPeat: mk('zzPeat', 'Peated Thing',
          { nose: 'Peat smoke and sea salt', palate: 'Iodine' }),
        zzMute: mk('zzMute', 'Nothing To Say',
          { colour: 'Deep amber', finish: 'Long and smooth' })
      });
      S.bottles = (S.bottles || []).concat([
        { id: 'zb3', k: 'zzTaste', status: 'open' },
        { id: 'zb4', k: 'zzPeat', status: 'open' },
        { id: 'zb5', k: 'zzMute', status: 'open' }
      ]);
      save_(); rebuildCatalog();

      /* THE ORIGIN LINES since v2.5.73, where the flat taste line used to be:
         the same duty, which is that a bottle page names what the notes say,
         once, per bottle, and never the last bottle's. */
      const lines = () => Array.prototype.slice.call(
        document.querySelectorAll('#scr-detail #originLines'))
        .map(n => n.textContent);

      show('detail'); showBottle('zzTaste');
      const once = lines();
      showBottle('zzTaste');
      const twice = lines();
      showBottle('zzPeat');
      const peat = lines().join(' ');
      showBottle('zzMute');
      const mute = lines();

      r.tasteLine =
        once.length !== 1
          ? 'THREW the taste line is not on the bottle: ' + once.length
            + ' found'
        : !/vanilla/i.test(once[0]) || !/caramel/i.test(once[0])
          ? 'THREW the lines do not name what the notes say: ' + once[0]
        : /amber|long/i.test(once[0])
          ? 'THREW a colour or a finish length is offered as a taste: '
            + once[0]
        : twice.length !== 1
          ? 'THREW the lines doubled on a second render: ' + twice.length
        : !/peat/i.test(peat)
          ? 'THREW the next bottle does not get its own flavours: ' + peat
        : /vanilla|caramel/i.test(peat)
          ? 'THREW the previous bottle’s flavours survived: ' + peat
        : mute.length
          ? 'THREW a colour and a finish alone produced flavour lines: '
            + mute[0]
          : 'ok(' + once[0] + ')';
    } catch (e) { r.tasteLine = 'THREW ' + e.message; }

    /* THE TASTE PAIR CARD: TWICE, AND IN SEQUENCE (rule 30e, v2.5.56).
       It redraws itself after every answer, into a container it empties
       first - which is the arrangement an appended card gets wrong. */
    try {
      S.tasteAB = {};
      /* ON SHELF NOW, under Rate your shelf, and reached BY THE CHIP rather
         than by setting SHELF.tab - a harness that sets the state itself
         cannot say the control works. */
      show('shelf');
      renderShelfTab();
      const rateChip = () => [...document.querySelectorAll('#shelfTabs .chip')]
        .filter(c => /^Rate your shelf$/.test(c.textContent.trim()))[0];
      if (!rateChip()) throw new Error('no Rate your shelf chip on Shelf');
      rateChip().click();
      const draw = () => renderShelfTab();
      const cards = () => document.querySelectorAll('#tasteShapeBody .sheet').length;
      const chips = () => document.querySelectorAll('#tasteShape .chip').length;
      const first = cards();
      draw();
      const twice = cards();
      const before = document.getElementById('tasteShape')
        ? document.getElementById('tasteShape').textContent : '';
      const chip = document.querySelector('#tasteShape .chip');
      if (chip) chip.click();
      const after = document.getElementById('tasteShape')
        ? document.getElementById('tasteShape').textContent : '';
      r.tastePair =
        first !== 1 ? 'THREW the card is not drawn once: ' + first
        : twice !== 1 ? 'THREW it doubled on a second render: ' + twice
        : chips() < 3 ? 'THREW it offers fewer than two flavours and neither'
        : cards() !== 1 ? 'THREW answering it stacked a second card'
        : !Object.keys(S.tasteAB).length ? 'THREW the answer was not kept'
        : before === after ? 'THREW it asked the same thing again'
        : 'ok';
    } catch (e) { r.tastePair = 'THREW ' + e.message; }

    /* AND NEITHER CARD MAY LEAVE THE TAB EMPTY. Both disappeared when they
       had nothing left to ask, which is right beneath somebody else's screen
       and wrong for a tab that is nothing but the two of them. The run card's
       always-show path was reached by no check at all: the walk scores a
       shelf of four and never empties it.

       AND IT PUTS THE SHELF BACK, including which half of the tab is up. */
    try {
      const wasB = S.bottles, wasS = S.scores;
      /* NOT BY EMPTYING THE SHELF, which is the trap the first draft fell
         into: a bare shelf hides the tab row and forces the list, so nothing
         redrew the card and the assertion read the one left standing from the
         pair check above - green with the card gone. SCORE EVERY BOTTLING
         instead, which is the real nothing-left-to-ask. */
      S.scores = {};
      (S.bottles || []).forEach(b => {
        if (b.k) S.scores[b.k] = L.scoreRecord(L.SCORE_MID, L.todayISO());
      });
      renderShelfTab();
      const done = (document.querySelector('#scoreRunBody .sheet') || {})
        .textContent || '';
      const run = L.scoreRun(S.catalog, S.bottles, S.scores, S.history);
      /* AND THE ROW GOES WITH THE FILTER BAR on a bare shelf, never leaving
         anybody stranded on the half that is hidden. */
      S.bottles = [];
      renderShelfTab();
      const rowGone = document.getElementById('shelfTabs').style.display;
      const stranded = SHELF.tab;
      S.bottles = wasB;
      S.scores = wasS;
      SHELF.tab = 'shelf';
      renderShelfTab();
      r.scoreRunKept = run.next
          ? 'THREW the fixture did not empty the run: ' + run.left + ' left'
        : !done
          ? 'THREW the run card leaves the tab empty once all are scored'
        : !/score/i.test(done)
          ? 'THREW it says nothing about scoring: ' + done.slice(0, 60)
        : rowGone !== 'none'
          ? 'THREW the tab row shows on a bare shelf: ' + rowGone
        : stranded !== 'shelf'
          ? 'THREW a bare shelf leaves you on the hidden half: ' + stranded
        : document.getElementById('shelfList').style.display === 'none'
          ? 'THREW the list did not come back when the tab did'
          : 'ok';
    } catch (e) { r.scoreRunKept = 'THREW ' + e.message; }

    /* ICONS THAT ARE ACTUALLY VISIBLE.

       A touch-target fix gave the masthead buttons a ::before carrying the
       visible box. The pseudo-element is positioned and the gear glyph is
       not, so the box painted over the top and both buttons came out
       blank — a fix that deleted the icons, and nothing caught it because
       the button was still there, still 44px, still tappable.

       Anything that is a button with no text needs something inside it a
       person can see. */
    const blind = [];
    let looked = 0;
    /* EVERY SCREEN, NOT WHICHEVER ONE WAS LEFT STANDING. This scanned the
       document once, at the end, and skipped any button whose box had no
       size - which is every button on a screen that is not `on`, so all
       forty-two of the screens drawn above were checked by nothing and the
       whole check rested on the last one drawn. The same blindness
       shots.js had behind a closed tab.

       `show` only moves the `on` class and does not redraw, so each screen
       can be stood up, measured and put back. The count of what was
       actually measured is reported with the verdict, because a scan that
       silently looks at nothing passes exactly like a clean one. */
    const scrn = [].slice.call(document.querySelectorAll('[id^="scr-"]'));
    const wasOn = scrn.filter(x => x.classList.contains('on')).map(x => x.id);
    const look = el2 => {
      const r2 = el2.getBoundingClientRect();
      if (!r2.width || !r2.height) return;
      looked++;
      const hasText = el2.textContent.trim().length > 0;
      /* A MASK IS AN ICON. The mark is drawn as a masked element - the png
         supplies the shape and `background` the colour, which is what lets
         it take a theme token instead of being a picture no theme can
         reach - so it is neither text nor an <img>, and this read the
         masthead's home button as blank. Recognised by the technique
         rather than excused by name: a genuinely blank button has no mask
         either, so the rule is not weakened the way "or has a background"
         would weaken it. */
      const masked = [el2].concat([].slice.call(el2.querySelectorAll('*')))
        .some(n => {
          const cs2 = getComputedStyle(n);
          const m = cs2.maskImage || cs2.webkitMaskImage || 'none';
          return m && m !== 'none';
        });
      const hasSvg = !!el2.querySelector('svg, img') || masked;
      /* The sync dot is a colored circle by design — it IS the icon, drawn
         in CSS, and it carries an aria-label. Excluded by name rather than
         by weakening the rule to "or has a background", which would let a
         genuinely blank button through. */
      if (el2.id === 'syncDotMast') return;
      if (!hasText && !hasSvg) {
        const where = el2.closest('[id^="scr-"]');
        blind.push((where ? where.id + ' ' : '')
          + (el2.id || el2.className || 'button'));
      }
    };
    scrn.forEach(sc => {
      scrn.forEach(o => o.classList.remove('on'));
      sc.classList.add('on');
      sc.querySelectorAll('button').forEach(look);
    });
    /* PUT IT BACK, because every check after this one reads the screen
       this one borrowed. */
    scrn.forEach(o => o.classList.remove('on'));
    wasOn.forEach(id => {
      const x = document.getElementById(id);
      if (x) x.classList.add('on');
    });
    // The chrome outside any screen - the masthead and the nav.
    document.querySelectorAll('button').forEach(el2 => {
      if (!el2.closest('[id^="scr-"]')) look(el2);
    });
    /* THE FLOOR IS THE POINT. Standing each screen up took this from 68
       buttons to 154 - 86 of them, more than half, had been measured by
       nothing - and the failure mode of the old shape was to look at less
       and still pass. Anything that quietly stops showing a screen lands
       back near 68, so the floor sits above it rather than just above
       zero. Raise it only alongside a real gain, never to fit a drop. */
    const LOOK_FLOOR = 120;
    r.buttonsLooked = looked < LOOK_FLOOR
      ? 'EMPTY only ' + looked + ' button(s) measured, under the ' + LOOK_FLOOR
        + ' this scan reaches when every screen is stood up'
      : 'ok(' + looked + ')';
    r.blankButtons = blind.length ? 'THREW ' + blind.slice(0, 4).join(', ')
      : 'ok';

    /* THE BUDDY TAB, WITH A SHELF ON IT.

       Half of that tab only exists once a buddy's copy has landed - the
       Venn, the write-up, the pooled flight - and every check here left
       SHARED.shelves empty, so the panel returned at its wait notice and
       none of it was ever drawn. The pooled flight moved onto this tab on
       2026-09-24, which moved it into code nothing ran.

       One buddy holding eighty bottles the host has not got open, which is
       what it takes for pooling to gain a flight: with twelve the sheet came
       up empty and this check passed anyway, on a button count that was
       really the two ways out of an empty sheet. */
    try {
      /* What the host cannot pour, which is what a buddy is for: bottles
         he owns but has not opened count, because a sealed bottle is not in
         the pool and the buddy's copy is then the only pourable one. On his
         shelf the ones he does not own at all come to two. */
      const have = L.openKeys(S.bottles);
      const their = { catalog: {}, bottles: [] };
      Object.keys(S.catalog).filter(k2 => !have[k2]).slice(0, 80)
        .forEach(k2 => {
          their.catalog[k2] = S.catalog[k2];
          their.bottles.push({ id: 'b-' + k2, k: k2, status: 'open' });
        });
      SHARED.names.bud1 = 'Dale';
      SHARED.shelves.bud1 = their;
      const pane = el('div');
      document.body.appendChild(pane);
      buddiesOnePanel(pane, 'bud1', SHARED.names,
        { id: 'me', name: 'You',
          map: L.shelfSet({ catalog: S.catalog, bottles: S.bottles }) },
        null);
      const btn = Array.prototype.slice.call(pane.querySelectorAll('button'))
        .filter(x => /both shelves|cannot pour alone/.test(x.textContent))[0];
      if (!btn) {
        r.pairPool = 'THREW no pooled-flight button on the buddy tab';
      } else {
        btn.click();
        const m3 = document.getElementById('modal');
        /* A FLIGHT TO PRESS, not a button count: the count was satisfied by
           the corner cross and the Close button of an empty sheet. */
        const found = m3 ? m3.querySelectorAll('.find').length : 0;
        r.pairPool = found ? 'ok(' + found + ')'
          : 'THREW the pooled sheet offered no flights';
        /* AND THE ROW LEADS TO THE FLIGHT, not to a form. Every row led to
           the designer, which asked again for the variable the row had
           already named and cast it afresh from a different group - so the
           cast the row was judged on never reached the screen (BZ,
           2026-09-24). A form has a variable picker; a flight does not. */
        const row = m3 && m3.querySelector('.find');
        if (!row) {
          r.pairRow = 'THREW the pooled sheet has no flight to press';
        } else {
          row.click();
          const m4 = document.getElementById('modal');
          const asks = m4 ? m4.querySelectorAll('select').length : 0;
          /* THE BOTTLES. A proposal with none of them still draws its
             question, what it holds still and its warnings, which is what
             the pooled sheet was showing: the pours are keyed on the POOL
             and were being looked up on the host's own shelf, so every row
             was skipped. */
          const pours = m4 ? m4.querySelectorAll('.recent .item').length : 0;
          /* AND WHOSE THEY ARE. The sheet says how many the buddy brings;
             the pours have to say WHICH, or the host cannot act on it. */
          const marks = m4 ? Array.prototype.slice
            .call(m4.querySelectorAll('.recent .item *'))
            .filter(t => /brings this/.test(t.textContent)
              && !t.querySelector('*')) : [];
          /* AND NOT INSIDE THE NAME, which is clamped to two lines: the
             longest names ate both and the label was clipped away, so a
             borrowed bottle read as the host's own (BZ, 2026-09-25). */
          const clipped = marks.filter(t => t.closest('.nm')).length;
          r.pairRow = asks ? 'THREW the row opened a form, not a flight'
            : pours < 4 ? 'THREW the flight drew ' + pours + ' bottles'
            : !marks.length ? 'THREW no pour says who brings it'
            : clipped ? 'THREW who brings it sits inside the clamped name'
            : 'ok(' + pours + ' pours, ' + marks.length + ' borrowed)';
        }
        closeModal();
      }
      /* ONE TILE PER BUDDY, including one who never shared back. The tiles
         are the only way to a person's tab now and the ask lives there, so
         a tile that does not draw is an ask nobody can reach (BZ,
         2026-09-25). */
      SHARED.names.bud2 = 'Nobody Back';
      SHARED.outList = [{ uid: 'bud1', name: 'Dale' },
        { uid: 'bud2', name: 'Nobody Back' }];
      const tiles = el('div');
      document.body.appendChild(tiles);
      const rws = L.buddyRows(SHARED.shelves, SHARED.outList, SHARED.names,
        SHARED.granted);
      buddyTiles(tiles, rws, SHARED.names,
        { id: 'me', name: 'You',
          map: L.shelfSet({ catalog: S.catalog, bottles: S.bottles }) });
      const drawn = tiles.querySelectorAll('.roomcell').length;
      const numbers = Array.prototype.slice
        .call(tiles.querySelectorAll('.rc-n'))
        .filter(x => /^[0-9]+$/.test(x.textContent.trim())).length;
      r.budTiles = drawn !== rws.length
        ? 'THREW ' + drawn + ' tiles for ' + rws.length + ' buddies'
        : numbers ? 'ok(' + drawn + ' tiles, ' + numbers + ' counted)'
        : 'THREW no tile carries a number';
      /* And the one who never shared back still gets a panel that says so
         rather than the wait notice for a shelf that is coming. */
      const back = el('div');
      document.body.appendChild(back);
      buddiesOnePanel(back, 'bud2', SHARED.names,
        { id: 'me', name: 'You', map: {} },
        rws.filter(x => x.uid === 'bud2')[0]);
      r.budNoShare = /has not shared back/.test(back.textContent)
        ? 'ok' : 'THREW the panel does not say they never shared';
      tiles.remove();
      back.remove();
      pane.remove();
      delete SHARED.shelves.bud1;
      delete SHARED.names.bud1;
      delete SHARED.names.bud2;
    } catch (e) { r.pairPool = 'THREW ' + e.message; }

    // and a named bottle, which is the half being extracted
    try {
      S.shopMode='store'; document.getElementById('shopQ').value='Ardbeg Ten';
      renderShop();
      /* TIDY YOUR SHELF (2026-10-27), the shelf half of the admin's old
         Clean up page, drawn for everybody. Each of its cards is seeded with
         something to say: a page that draws nothing because the data was
         empty is the vacuous version of this check.

         THE SEEDING WENT STALE ON 2026-12-06 and the count check went with
         it. One of the three cards reviewed library notes written for a
         flight card, and its only repair was a write to the shared library -
         which only an admin may make, from a page that must not know who is
         an admin. It left, the prompt entry seeded here for it left with it,
         and `tidy:cards >= 2` then had exactly one head: a fixture whose
         second card was the one being removed. So the facts card is seeded
         here now, on its own two halves - a fact the library has never held,
         which is what gives that card its button, and one that disagrees
         with the entry, which is the half drawn as a list.

         THE WORDING IS ASSERTED, not just the presence of a button. This
         page shipped for twenty minutes of its own build saying "Publish 26
         to the library" over an action that offers - a screen telling
         somebody it would write to a shared list when it files an offer -
         and nothing static could see it. */
      try {
        /* AN OPEN ONE. flightPourJoins only offers a bottle L.pourable
           answers for, so the first owned key is the wrong pick when it is
           sealed. */
        const own = Object.keys(L.ownedCounts(S.bottles))
          .filter(k2 => L.pourable(k2, S.bottles))[0];
        /* A LIBRARY THAT HOLDS ALMOST NOTHING OF HIS, so the offer card has
           a population - and one entry this device disagrees with, which is
           the facts card's second half. */
        LIB.products = { probe_clash: {
          name: 'Probe Clash', dist: 'Probe House', proof: 90,
          sub: 'scotch' } };
        LIB.graves = {}; LIB.removed = {};
        /* FACTS ON THIS DEVICE: one bottling the library has never held,
           which is what the card's button acts on, and one proof that
           contradicts the entry above. shelfFactsPlan reads custom and
           edits, not the shelf, so seeding a bottle would do nothing. */
        S.custom['Probe Whisky'] = { k: 'Probe Whisky', name: 'Probe Whisky',
          dist: 'Probe House', proof: 92, sub: 'scotch' };
        S.edits['Probe Clash'] = { name: 'Probe Clash', proof: 100 };
        /* A FLIGHT ASKING FOR A BOTTLE HE OWNS under a longer name, which
           is the card whose repair writes HIS flight and nobody else's.

           ON `core` AND KEYED. It read `pours: [{ n: ... }]` and drew
           nothing for as long as it existed: flightPourJoins walks
           `f.core` and matches on `p.k`, so a seed under another field name
           with no key was invisible to it - and the card it was seeding
           never once appeared in this check. */
        /* AN AGE, NOT A STYLE. `Kentucky Straight Wheated` adds three
           real words and pourFitsBottle excuses only three kinds of
           addition - an age the other name is silent about, a bare run, and
           a lone year - so the old seed fitted nothing at all. The first
           open bottle whose name plus an age fits exactly itself; if none
           does, the card below says so rather than passing. */
        const joinName = Object.keys(L.ownedCounts(S.bottles))
          .filter(k2 => L.pourable(k2, S.bottles))
          .map(k2 => k2 + ' 12 Year Old')
          .filter(nm => Object.keys(L.ownedCounts(S.bottles))
            .filter(k3 => L.pourFitsBottle(nm, k3, S.catalog)).length === 1)[0]
          || (own + ' 12 Year Old');
        S.customFlights = [{ id: 'zzprobe', title: 'A probe flight',
          core: [{ k: joinName, n: joinName }] }];
        /* SIGNED IN, because the facts card refuses to draw without a user
           and so drew nothing here either. Put back below: a step that
           changes app state cannot be trusted about what it measures, and
           neither can the steps after it. */
        const wasUser = FB.user;
        FB.user = FB.user || { uid: 'probe', email: 'probe@example.com' };
        openShelfTidy();
        const host = document.getElementById('scanBody');
        const heads = Array.from(host.querySelectorAll('h3'))
          .map(n => n.textContent.trim());
        const txt = host.innerText || '';
        const btns = Array.from(host.querySelectorAll('button'))
          .map(n => n.textContent.trim());
        r['tidy:drew'] = host.children.length ? 'ok('
          + host.children.length + ')' : 'EMPTY';
        /* EACH CARD BY NAME, not a count of them. A count is satisfied by
           any two of three, so when one card stopped drawing the other two
           carried it - which is how two of the three seeds here sat dead
           for weeks. Named, a card that stops drawing says WHICH. */
        r['tidy:cards'] = heads.join(' | ') || 'EMPTY no cards at all';
        [['offer', /library has never held/],
         ['facts', /Bottle facts on this device/],
         ['flightjoin', /asks? for (a )?bottles? you already own/]]
          .forEach(pair => {
            r['tidy:card:' + pair[0]] = heads.some(h => pair[1].test(h))
              ? 'ok' : 'EMPTY that card did not draw: ' + heads.join(' | ');
          });
        /* OFFER, NEVER PUBLISH. */
        r['tidy:offers'] = btns.some(b2 => /^Offer \d+ to the library$/.test(b2))
          ? 'ok' : 'EMPTY no offer button: ' + btns.join(' | ');
        r['tidy:nopublish'] = /Publish/.test(txt)
          ? 'EMPTY it still promises a publish' : 'ok';
        /* AND NOTHING THAT CANNOT BE ACTED ON. Every card here must carry a
           button, which is the entry condition for the page existing (BZ:
           a finding with no way to act is not a finding). */
        const cards = Array.from(host.querySelectorAll('.sheet'));
        const mute = cards.filter(c => !c.querySelector('button'));
        r['tidy:actionable'] = mute.length
          ? 'EMPTY ' + mute.length + ' card(s) with nothing to press'
          : 'ok(' + cards.length + ')';
        FB.user = wasUser;
        delete S.custom['Probe Whisky'];
        delete S.edits['Probe Clash'];
      } catch (e) { r['tidy:drew'] = 'THREW ' + e.message; }

      /* THE STATE EVERY NEW USER MEETS, AND THE ONE NOTHING HERE DREW.
         Every pass in this project boots a shelf: the real one, or a
         fixture. A first run has neither - no bottles, no log, no flights,
         nobody signed in - and the only fault ever found in it was found by
         OPENING the app, which is how the masthead came to read "Your shelf
         / Your shelf / Rate your shelf" on the live site. The shelf tab's
         own bare-shelf test above is the one piece of it anything covers.

         IT GOES LAST AND PUTS EVERYTHING BACK, because a pass that changes
         the state cannot be trusted about what it measures and neither can
         the ones after it. */
      try {
        const keep = { b: S.bottles, h: S.history, c: S.customFlights,
          sc: S.scores, w: S.wish, u: FB.user };
        /* BOTH FLIGHT LISTS, AND BOTH ARE ARRAYS. allFlights() is
           S.flights.concat(S.customFlights), so emptying one to `{}` makes
           concat append the object itself and the tab reads "1 flights" on
           a shelf with none - a fixture inventing the thing it measures. */
        S.bottles = []; S.history = []; S.flights = []; S.customFlights = [];
        S.scores = {}; S.wish = []; FB.user = null;
        const shown = e => e.getClientRects().length > 0;
        const empties = [], mute = [], blank = [], stutters = [];
        const diag = {}, seen = {};
        let drew = 0;
        Object.keys(TAB_RENDER).forEach(tab => {
          /* show() TAKES THE TAB'S OWN NAME, not the screen's id. Passing
             'scr-shelf' moves nothing and leaves the previous screen
             standing, so every tab measured whatever the test above left on
             - one screen, read eight times, passing. */
          try { show(tab); } catch (e) {}
          try { TAB_RENDER[tab](); } catch (e) {
            empties.push(tab + ' threw: ' + e.message); return;
          }
          const scr = document.querySelector('.screen.on');
          if (!scr) { empties.push(tab + ' has no screen'); return; }
          /* AND IT MUST BE THIS TAB'S SCREEN. A screen that did not move is
             the vacuous pass this check was written with. */
          if (seen[scr.id]) {
            empties.push(tab + ' left ' + scr.id + ' standing');
            return;
          }
          seen[scr.id] = tab;
          drew++;
          const words = (scr.innerText || '').replace(/\s+/g, ' ').trim();
          if (words.length < 20) blank.push(tab + ' says ' + words.length + ' chars');
          /* A FIRST RUN WITH NOTHING TO PRESS IS A DEAD END, and the nav
             does not count: it is on every screen and leads away from this
             one. */
          const acts = [...scr.querySelectorAll('button,a,input,select')]
            .filter(shown);
          if (!acts.length) mute.push(tab);
          /* AND NO TWO LINES NEXT TO EACH OTHER MAY SAY THE SAME WORDS,
             which is the fault that actually shipped: the live site read
             "Your shelf / Your shelf / Rate your shelf", the masthead's bare
             label stuttering against the chip below it.

             IT READS THE LINES, NOT A LIST OF SELECTORS. The first version
             gathered headings and chips and could not fire on that very
             fault, because the masthead is neither - a check that cannot
             fail is not a check. What a person meets is the rendered text,
             so that is what is compared; on a first run there are no rows,
             which is what makes two identical lines a fault rather than two
             bottles of one name. */
          words.split('\n');
          const lines = (scr.innerText || '').split('\n')
            .map(l => l.trim()).filter(Boolean);
          diag[tab] = { lines: lines.length, acts: acts.length };
          lines.forEach((l, i) => {
            if (i && l === lines[i - 1]) {
              stutters.push(tab + ': "' + l.slice(0, 40) + '" twice over');
            }
          });
        });
        /* WHAT IT MEASURED IS PRINTED WITH THE VERDICT, because this check
           passed on ONE screen read eight times before the counts were put
           where they could be seen: show() takes a tab's name and not a
           screen's id, so nothing moved and the stale screen answered every
           question. */
        const lineTotal = Object.keys(diag)
          .reduce((n, k) => n + diag[k].lines, 0);
        r['firstrun:drew'] = empties.length
          ? 'EMPTY ' + empties.join('; ')
          : drew < 8 ? 'EMPTY only ' + drew + ' tabs drew on a first run'
          : 'ok(' + drew + ' tabs, ' + lineTotal + ' lines)';
        r['firstrun:says'] = blank.length
          ? 'EMPTY a first run says almost nothing on ' + blank.join('; ')
          : 'ok';
        r['firstrun:actionable'] = mute.length
          ? 'EMPTY nothing to press on a first run: ' + mute.join(', ')
          : 'ok';
        r['firstrun:stutter'] = stutters.length
          ? 'EMPTY ' + stutters.join('; ') : 'ok';
        S.bottles = keep.b; S.history = keep.h; S.customFlights = keep.c;
        S.scores = keep.sc; S.wish = keep.w; FB.user = keep.u;
        show('scr-home');
        try { TAB_RENDER.home(); } catch (e) {}
      } catch (e) { r['firstrun:drew'] = 'THREW ' + e.message; }

      r.named=document.querySelectorAll('#scr-shop .sheet').length;
      r.backs=document.querySelectorAll('#shopBack').length;
    } catch(e){ r.named='THREW '+e.message; r.where=(e.stack||'').split('\n')[1]; }
    return r;
  });
  /* EMPTY FAILS TOO. The verdict asked for THREW alone, so every check here
     that answers EMPTY - the modal sheets, and the settings tabs - printed a
     word nobody acted on and passed. A sheet that opens with no controls in it
     is what those checks are FOR. Found by making a panel draw nothing and
     watching this stay green. */
  const bad = Object.keys(out)
    .filter(k => /THREW|EMPTY/.test(String(out[k])));
  if (bad.length || threw.length) {
    bad.forEach(k => console.log('  \u2716 ' + k + ': ' + out[k]));
    threw.forEach(t => console.log('  \u2716 threw while loading: ' + t));
    process.exitCode = 1;
  } else {
    const missing = Object.keys(out).filter(k => /MISSING/.test(String(out[k])));
    missing.forEach(k => console.log('  \u00b7 ' + k + ' ' + out[k]));
    console.log('  \u2713 ' + (Object.keys(out).length - missing.length)
      + ' screens draw without throwing, a named bottle answers ('
      + out.named + ' sheets, ' + out.backs + ' back)');
  }
  await b.close();
})();
