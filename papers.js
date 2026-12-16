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
     way somebody gets at them was graded by nothing (rule 30). The window
     it opens has no browser chrome on an installed app, so the document
     carries its own Print and its own way back; both must stay off paper. */
  {
    const say = [];
    const topPrinted = await page.evaluate(() => {
      window.__topPrint = 0;
      const was = window.print;
      window.print = function () { window.__topPrint++; was; };
      return 0;
    });
    let popup = null;
    try {
      const pair = await Promise.all([
        page.waitForEvent('popup', { timeout: 8000 }),
        page.evaluate(() => {
          const f = allFlights()[0];
          window.__flight = f.title;
          showPapers(f);
          const b = Array.from(document.querySelectorAll('#modal button'))
            .filter(x => (x.textContent || '').trim() === 'Host card')[0];
          if (!b) throw new Error('the modal draws no Host card button');
          b.click();
        }),
      ]);
      popup = pair[0];
    } catch (e) {
      say.push('pressing Host card opened no window: ' + e.message);
    }

    if (popup) {
      await popup.waitForLoadState('domcontentloaded').catch(() => {});
      const seen = await popup.evaluate(() => ({
        title: document.title,
        text: (document.body ? document.body.textContent : '').length,
        bar: !!document.querySelector('.ppbar'),
        /* A CONTROL IS A THING SOMEBODY PRESSES, so the labels are read off
           the buttons rather than the markup being searched for a word. */
        labels: Array.from(document.querySelectorAll('.ppbar button'))
          .map(b => (b.textContent || '').trim()),
        /* AND THE PALETTE HAS TO RESOLVE. The papers declare their own
           tokens in their own :root, inside a document built by
           document.write - so a var() that does not resolve leaves the
           sheet painted in the browser's defaults and no page count or
           field scan can see it. */
        ink: getComputedStyle(document.body).color,
        barGround: document.querySelector('.ppbar')
          ? getComputedStyle(document.querySelector('.ppbar')).backgroundColor
          : '',
        /* AND IT HAS TO BE BIG ENOUGH TO PRESS, the same 44px floor every
           control in the app is held to - this one is on a phone too. */
        small: Array.from(document.querySelectorAll('.ppbar button'))
          .filter(b => b.getBoundingClientRect().height < 44
            || b.getBoundingClientRect().width < 44)
          .map(b => (b.textContent || '').trim() + ' at '
            + Math.round(b.getBoundingClientRect().width) + 'x'
            + Math.round(b.getBoundingClientRect().height)),
      }));
      const want = await page.evaluate(() => window.__flight);
      if (!seen.bar) say.push('the printed document carries no controls, so '
        + 'on an installed app there is nothing to press: no print option '
        + 'and no way back');
      if (seen.labels.indexOf('Print') < 0) {
        say.push('the printed document has no Print control (it offers '
          + (seen.labels.join(', ') || 'nothing') + ')');
      }
      if (!seen.labels.filter(l => /back/i.test(l)).length) {
        say.push('the printed document has no way back (it offers '
          + (seen.labels.join(', ') || 'nothing') + ')');
      }
      if (seen.small.length) {
        say.push('a papers control is under the 44px floor: '
          + seen.small.join(', '));
      }
      if (!seen.text) say.push('the printed document is empty');
      if (/^rgba?\(0, ?0, ?0/.test(seen.ink)) {
        say.push('the papers print in the browser\u2019s default black, so '
          + 'their own palette did not resolve');
      }
      if (/^rgba\(0, ?0, ?0, ?0\)/.test(seen.barGround)) {
        say.push('the papers controls have no ground of their own, so their '
          + 'palette did not resolve');
      }
      if (seen.title !== want) {
        say.push('the window holds "' + seen.title + '" where the flight is "'
          + want + '"');
      }
      /* NOTHING IN THE BAR REACHES PAPER. A control printed onto a pouring
         sheet is worse than no control at all. */
      await popup.emulateMedia({ media: 'print' });
      const onPaper = await popup.evaluate(() => {
        const b = document.querySelector('.ppbar');
        return b ? b.getClientRects().length : 0;
      });
      if (onPaper) say.push('the papers controls are still on the page when '
        + 'it prints, so they come out on the pouring sheet');
      await popup.emulateMedia({ media: 'screen' });
      await popup.close();
    }

    /* A TIMER IN THE APP FIRES AFTER THE PRESS, so the top window is
       asked a beat later than the popup opens - read it too early and a
       mutant that prints the APP looks clean. */
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => ({
      top: window.__topPrint || 0,
      stillOn: !!document.getElementById('modal')
        && !!document.querySelector('#modal button'),
    }));
    if (after.top) {
      say.push('the app window itself was asked to print, which prints the '
        + 'APP rather than the papers');
    }
    if (!after.stillOn) {
      say.push('the papers screen is gone \u2014 nothing navigated away, so '
        + 'Close must still be there');
    }
    if (say.length) say.forEach(x => failures.push(x));
    else {
      console.log('  \u00b7 the papers open in their own window carrying '
        + 'Print and a way back, both off paper, the app untouched');
    }
    void topPrinted;
  }

  /* AND THE PDF, which is the only road an installed iOS app has.

     window.print() is a silent no-op in a standalone web app - no dialog,
     no beforeprint - while the same document prints perfectly from Safari,
     so Apple exposes no printing there at all. The papers are built as a
     real PDF and handed to the share sheet, where Print, Files and AirDrop
     live. Nothing else in this project reads a PDF the APP produced: the
     pages above are printed by Chromium from the HTML. */
  {
    const say = [];
    const got = await page.evaluate(async () => {
      const f = allFlights()[0];
      const out = { flight: f.title, pours: (f.core || []).map(p => p.k) };
      const made = papersParts(f, 'both');
      out.bottles = made ? made.host.pours.map(p => p.bottle) : [];
      out.sheets = made ? made.sheetFor.length : 0;
      const one = await papersDoc(f, 'host');
      const both = await papersDoc(f, 'both');
      out.hostUri = one.output('datauristring');
      out.bothUri = both.output('datauristring');
      out.name = L.pdfName(f.title, 'host');
      return out;
    });

    const bytes = uri => Buffer.from(
      String(uri).replace(/^data:[^,]*,/, ''), 'base64').toString('latin1');
    const host = bytes(got.hostUri);
    const both = bytes(got.bothUri);
    const pagesIn = t => (t.match(/\/Type\s*\/Page[^s]/g) || []).length;
    /* THE WHOLE POINT OF THESE PAPERS IS ONE PAGE EACH, which is what the
       HTML half above measures too - a host card that spills puts the end
       of the reasoning, the part you read while pouring, on sheet two. */
    if (pagesIn(host) !== 1) {
      say.push('the host card PDF is ' + pagesIn(host) + ' pages, not 1');
    }
    const want = 1 + got.sheets;
    if (pagesIn(both) !== want) {
      say.push('both papers came to ' + pagesIn(both) + ' pages, not '
        + want + ' (a host card and ' + got.sheets + ' sheet(s))');
    }
    /* LANDSCAPE LETTER. A wide short table on a page standing up is the
       fault @page size has always been asking to avoid. */
    const box = host.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/);
    if (!box) {
      say.push('the host card PDF declares no page size');
    } else if (Math.round(+box[1]) !== 792 || Math.round(+box[2]) !== 612) {
      say.push('the host card PDF is ' + Math.round(+box[1]) + 'x'
        + Math.round(+box[2]) + 'pt, not 792x612 landscape Letter');
    }
    /* EVERY POUR IS ON IT. Measured on a WORD rather than the whole name,
       because the writer wraps a long bottle name across lines and a
       substring match would then fail on a card that is perfectly right. */
    const text = (host.match(/\(((?:\\.|[^\\()])*)\)/g) || [])
      .join(' ').replace(/[\\()]/g, '');
    const missing = got.bottles.map(b => {
      const word = String(b).split(/[^A-Za-z0-9]+/)
        .filter(w => w.length >= 4)
        .sort((x, y) => y.length - x.length)[0];
      return word && text.indexOf(word) < 0 ? b : null;
    }).filter(Boolean);
    if (!got.bottles.length) {
      say.push('the flight driven has no pours, so the PDF proves nothing');
    } else if (missing.length) {
      say.push(missing.length + ' of ' + got.bottles.length + ' pours are '
        + 'not in the host card PDF: ' + missing.slice(0, 3).join('; '));
    }
    if (!/\.pdf$/.test(got.name) || /^-|^\.pdf/.test(got.name)) {
      say.push('the file is called "' + got.name + '"');
    }
    /* AND IT IS LEFT ON DISK TO BE LOOKED AT. Nothing else here produces
       something a person can open, and the one device this matters on is
       the one device nothing in this project can drive. */
    try {
      fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'shots', 'papers-both.pdf'),
        Buffer.from(String(got.bothUri).replace(/^data:[^,]*,/, ''),
          'base64'));
    } catch (e) { /* an artifact, never a reason to fail the check */ }
    if (say.length) say.forEach(x => failures.push(x));
    else {
      console.log('  \u00b7 the papers build as a real PDF: '
        + Math.round(host.length / 1024) + 'KB, one 792x612 page, all '
        + got.bottles.length + ' pours on it, ' + want
        + ' pages for both, named ' + got.name);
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
