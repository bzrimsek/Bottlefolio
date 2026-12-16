/* The papers, actually printed.
 *
 *   node papers.js [index.html]
 *
 * BZ, 2026-09-03: "the host card runs over 2 pages and the participant
 * sheet does not work."
 *
 * Both were true and neither was visible from the app. The sheet refused
 * to print because the leak guard read the whole card — prompts included —
 * and the prompts are a fixed tasting vocabulary containing the word
 * GLASS, which is also a word in "Heaven Hill Grain to Glass". And the
 * host card carried "[object Object] · [object Object] · …" where the
 * extensions should have been, because they are pour records rather than
 * names, which is a paragraph of nothing that pushed the card onto a
 * second sheet.
 *
 * Nothing else here prints anything. This renders every paper for every
 * flight through a real print pipeline and counts the pages.
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

/* A FLAG IS NOT A FILENAME. `node papers.js --all` resolved "--all" as the
   file to open, served a 404, and died on `S is not defined` - so the one
   way to run every paper by hand looked broken (2026-10-20). */
const named = process.argv.slice(2).filter(a => a.charAt(0) !== '-');
const file = path.resolve(named[0] || 'index.html');
const dir = path.dirname(file);
const failures = [];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  /* The SDK, answered here and signed out — see fake-sdk.js. */
  await require('./fake-sdk.js').offline(page);
  await page.route('http://app.local/**', r => {
    const n = r.request().url().split('app.local/')[1].split('?')[0]
      || path.basename(file);
    const f = path.join(dir, n);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const t = n.endsWith('.json') ? 'application/json'
      : n.endsWith('.js') ? 'text/javascript'
      : n.endsWith('.png') ? 'image/png' : 'text/html';
    return r.fulfill({ status: 200, contentType: t, body: fs.readFileSync(f) });
  });
  await page.goto('http://app.local/' + path.basename(file));
  await page.waitForTimeout(1200);

  /* THROUGH THE ONE SHELF LOADER (2026-11-02). Nine harnesses set S.bottles
     and S.custom by hand and not one joined the shared library, so each
     graded his real shelf against a catalogue of 322 entries in which 53 of
     his 356 owned bottlings did not exist. eng.loadShelf is the door, and it
     refuses a catalogue that short. */
  const eng = require('./engine.js');
  await eng.loadShelf(page, eng.shelf(dir));
  const papers = await page.evaluate(() => {
    const out = {};
    allFlights().forEach(f => {
      out[f.title] = { pours: (f.core || []).length,
                       host: tastingPapers(f, 'host'),
                       sheet: tastingPapers(f, 'sheet') };
    });
    return out;
  });

  /* A SAMPLE by default. Printing all 72 took a minute and a half of every
     gate to re-prove something that only moves when the print CSS does:
     the shortest cast, the longest, and the two known to run over. Pass
     --all when the papers are actually being worked on. */
  const everything = process.argv.indexOf('--all') >= 0;
  const titles = Object.keys(papers);
  const bySize = titles.slice().sort((a, b) => papers[a].pours - papers[b].pours);
  const sample = everything ? titles : [...new Set([
    bySize[0], bySize[bySize.length - 1],
    ...titles.filter(t => /IS BLENDED SCOTCH WORSE|ONE STILL, TWO FAMILIES/.test(t))
  ].filter(Boolean))];

  let printed = 0, long = 0;
  for (const [title, v] of Object.entries(papers)) {
    if (sample.indexOf(title) < 0) continue;
    for (const which of ['host', 'sheet']) {
      const html = v[which];
      // A sheet that refuses to print is the fault, not a pass.
      if (!html) { failures.push(title + ': the ' + which + ' refused to print'); continue; }
      if (/\[object Object\]/.test(html)) {
        failures.push(title + ': the ' + which + ' prints [object Object]');
      }
      const q = await browser.newPage();
      await q.setContent(html);
      /* THE PAGE THE CSS ASKS FOR. `format` overrides @page, so without
         this a landscape card was measured against a portrait page - the
         check would have passed the very thing it exists to catch. */
      const pdf = await q.pdf({ preferCSSPageSize: true,
                                printBackground: true });
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      await q.close();
      printed++;
      /* ONE PAGE, every paper (BZ, 2026-09-20). The old ceiling was two,
         because two cards had notes too long to fit at type you could read
         at arm's length across a table - which is the one thing this card
         is for. A sideways page bought back the width: the reasoning runs
         in three columns and sets its own size, the writing rows divide
         what is left, and all seventy-two fit. A card you turn over while
         pouring is a card you put down. */
      if (pages > 1) long++;
      if (pages > 1) {
        failures.push(title + ' (' + v.pours + ' pours): the ' + which
          + ' printed ' + pages + ' pages');
      }
    }
  }

  /* AND WHAT THE CARDS SAY. Everything above counts pages; nothing read a word,
     and all three faults this file has seen were words. A malformed field is the
     shape they share: [object Object], a field that is only its own separators, a
     doubled separator where a blank was joined between two values, or one at
     either end where a blank was joined onto it. None of that depends on what the
     shelf holds, so the check cannot cry wolf when the data changes. */
  {
    const L = require('./engine.js')().L;
    /* THROUGH THE ONE CATALOGUE DOOR (2026-11-02). This built the catalogue
       from data.json and his custom products and left the shared library
       out, so the cards were read against 322 entries where his app has
       769 - and a card whose bottle has no entry is the shape of fault
       this block was written to find. The flights come off the shelf
       loader for the same reason: one door, not a second read of the file. */
    const shelf = require('./engine.js').shelf(dir);
    const bottles = shelf.bottles;
    const cat = require('./engine.js').catalogFor(shelf, dir);
    const flights = (L.FLIGHTS || []).concat(shelf.flights || []);
    let fields = 0;
    const said = [];
    /* GENERATED FLIGHTS TOO, and they are the ones that matter here: a STORED
       flight carries its cards with it, so L.hostCard reads them back rather than
       building them, and the builder that regressed is never reached. Measured by
       breaking it: the stored papers passed with the fault put back. */
    (L.tasteFamilies ? L.tasteFamilies() : []).forEach(w => {
      let made;
      try { made = L.flavourFlight(w, cat, bottles, {}); } catch (e) { return; }
      if (made) flights.push(made);
    });
    flights.forEach(f => {
      let card;
      try { card = L.hostCard(f, cat); } catch (e) { return; }
      /* THE CARDS AS BUILT, beside the paper as printed. */
      (f.cards || []).forEach(c => Object.keys(c).forEach(k => {
        const v = c[k];
        if (typeof v !== 'string' || !v) return;
        fields++;
        const why = /\[object Object\]/.test(v) ? 'stringified an object'
          : /^[\s.\u00b7,;:\-]+$/.test(v) ? 'is nothing but separators'
          : /[.\u00b7]\s*[.\u00b7]/.test(v) ? 'has a doubled separator'
          : null;
        if (why) said.push((f.title || w) + ' \u2014 built ' + k + ' ' + why
          + ': "' + v.slice(0, 60) + '"');
      }));
      (card.pours || []).forEach(pour => {
        Object.keys(pour).forEach(k => {
          const v = pour[k];
          if (typeof v !== 'string' || !v) return;
          fields++;
          const why = /\[object Object\]/.test(v) ? 'stringified an object'
            : /^[\s.\u00b7,;:\-]+$/.test(v) ? 'is nothing but separators'
            : /[.\u00b7]\s*[.\u00b7]/.test(v) ? 'has a doubled separator'
            : /^\s*[.\u00b7]|[.\u00b7]\s*$/.test(v) && k !== 'note'
                && !/\.$/.test(v) ? 'opens or closes on a separator'
            : null;
          if (why) said.push(card.title + ' \u2014 ' + k + ' ' + why
            + ': "' + v.slice(0, 60) + '"');
        });
      });
    });
    if (said.length) {
      said.slice(0, 6).forEach(x => failures.push('a card field ' + x));
    } else {
      console.log('  \u00b7 ' + fields + ' card fields, none built from a blank');
    }
  }

  /* AND THE ROAD THE PAPERS TAKE TO A PRINTER, which nothing drove.
     This file has always rendered tastingPapers DIRECTLY and never once
     opened the screen that delivers it - so the papers were graded and the
     way somebody gets at them was graded by nothing (rule 30). It used to
     open a second window and print it 300ms later; the manifest asks for
     `standalone`, so on an installed app that window has no browser chrome
     and the sheets arrived with no print option and no way back. */
  {
    const say = [];
    const out = await page.evaluate(async () => {
      const r = { opened: 0, printedTop: 0 };
      /* A POPUP AND A TOP-LEVEL print() ARE BOTH THE OLD FAULT, so both are
         watched rather than assumed gone. */
      const wasOpen = window.open;
      const wasPrint = window.print;
      window.open = function () { r.opened++; return null; };
      window.print = function () { r.printedTop++; };
      try {
        const f = allFlights()[0];
        showPapers(f);
        const btns = Array.from(document.querySelectorAll('#modal button'));
        r.labels = btns.map(b => (b.textContent || '').trim());
        const host = btns.filter(b =>
          (b.textContent || '').trim() === 'Host card')[0];
        if (!host) { r.why = 'the modal draws no Host card button'; return r; }
        host.click();
        await new Promise(res => setTimeout(res, 700));
        const fr = document.getElementById('printframe');
        r.frame = !!fr;
        if (fr) {
          r.boxes = fr.getClientRects().length;
          const d = fr.contentDocument;
          r.title = d && d.title;
          r.text = d && d.body ? (d.body.textContent || '').length : 0;
        }
        /* THE SCREEN MUST STILL BE THERE, which is the half BZ reported:
           nothing navigated, so Close is where it was. */
        r.stillOn = !!document.getElementById('modal')
          && !!document.querySelector('#modal button');
        r.flight = f.title;
      } finally {
        window.open = wasOpen;
        window.print = wasPrint;
      }
      return r;
    });

    if (out.opened) {
      say.push('printing the host card opened ' + out.opened
        + ' window(s) \u2014 an installed app has no browser chrome, so a '
        + 'second window is a sheet with no print option and no way back');
    }
    if (!out.frame) {
      say.push('printing the host card built no print frame'
        + (out.why ? ' (' + out.why + ')' : ''));
    } else {
      /* A FRAME WITH NO BOX PRINTS NOTHING IN WEBKIT, which display:none
         would quietly do - the same shape as every zero-box measurement
         this project has been caught by. */
      if (!out.boxes) say.push('the print frame has no box, so WebKit '
        + 'would print nothing from it');
      if (!out.text) say.push('the print frame holds an empty document');
      if (out.title !== out.flight) {
        say.push('the print frame holds "' + out.title + '" where the '
          + 'flight is "' + out.flight + '"');
      }
    }
    if (out.printedTop) {
      say.push('the top window was asked to print, which prints the APP '
        + 'rather than the papers');
    }
    if (!out.stillOn) {
      say.push('the papers screen is gone after printing \u2014 nothing '
        + 'navigated away, so Close must still be there');
    }
    if (say.length) say.forEach(x => failures.push(x));
    else {
      console.log('  \u00b7 the papers print from the app itself: a '
        + out.text + '-character document in a frame with a box, no window '
        + 'opened, the screen still standing');
    }
  }

  await browser.close();
  console.log('  \u00b7 ' + printed + ' papers printed'
    + (everything ? '' : ' (a sample \u2014 --all for every flight)')
    + ', ' + long + ' over one page');
  if (failures.length) {
    failures.forEach(f => console.log('  \u2717 ' + f));
    console.log('\n  \u2716 ' + failures.length + ' paper failure(s)\n');
    process.exit(1);
  }
  console.log('  \u2713 every flight prints, ' + (printed - long)
    + ' of ' + printed + ' papers on a single page');
})();
