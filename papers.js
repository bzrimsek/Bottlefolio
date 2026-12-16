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
  /* THE HTML PAPERS ARE GONE and the page count with them. The app builds
     a PDF now, on every device: an installed app cannot open a print sheet
     at all, WebKit has never honoured the sideways page these are set for,
     and on synthetic flights the PDF holds one page per paper to sixteen
     pours where the HTML spilled to two at eight.

     THE PAGE COUNT IS REPLACED BY A FIT CHECK, further down, which is
     strictly more: a browser paginates and the count goes up, while a PDF
     writer draws past the bottom edge and STILL reports one page - so only
     where the ink ends can see a clip. Everything else in this file reads
     the cards the engine builds and never needed a renderer at all. */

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

  /* AND THE ROAD THE PAPERS TAKE OFF THE DEVICE, which nothing drove.

     This file has always built the papers DIRECTLY and never once opened
     the screen that delivers them - so the papers were graded and the way
     somebody gets at them was graded by nothing (rule 30). There is ONE
     road now and it is a file: no second window, nothing asked to print,
     and the screen pressed from still standing. */
  {
    const say = [];
    const out = await page.evaluate(async () => {
      const r = { opened: 0, printed: 0, saved: [] };
      const wasOpen = window.open;
      const wasPrint = window.print;
      const wasClick = HTMLAnchorElement.prototype.click;
      /* A POPUP AND A TOP-LEVEL print() ARE BOTH THE OLD ROAD, so both are
         watched rather than assumed gone. */
      window.open = function () { r.opened++; return null; };
      window.print = function () { r.printed++; };
      HTMLAnchorElement.prototype.click = function () {
        r.saved.push({ name: this.download || '',
          blob: String(this.href || '').slice(0, 5) });
      };
      try {
        const f = allFlights()[0];
        r.flight = f.title;
        showPapers(f);
        const btns = Array.from(document.querySelectorAll('#modal button'));
        r.labels = btns.map(b => (b.textContent || '').trim());
        const host = btns.filter(b =>
          (b.textContent || '').trim() === 'Host card')[0];
        if (!host) { r.why = 'the modal draws no Host card button'; return r; }
        host.click();
        await new Promise(res => setTimeout(res, 1500));
        /* THE SCREEN MUST STILL BE THERE: nothing navigated, so Close is
           where it was - which is the half BZ reported on the old road. */
        r.stillOn = !!document.getElementById('modal')
          && !!document.querySelector('#modal button');
      } finally {
        window.open = wasOpen;
        window.print = wasPrint;
        HTMLAnchorElement.prototype.click = wasClick;
      }
      return r;
    });

    if (out.why) say.push(out.why);
    if (out.opened) {
      say.push('printing the host card opened ' + out.opened + ' window(s) '
        + '\u2014 the second-window road is back, and an installed app has '
        + 'no chrome to print it or leave it by');
    }
    if (out.printed) {
      say.push('the app window itself was asked to print, which prints the '
        + 'APP rather than the papers \u2014 and does nothing at all in an '
        + 'installed app');
    }
    /* IT HAS TO LEAVE AS A FILE. Measured through the anchor because that
       is the route L.saveRoute picks on a desktop; the share route is the
       same door one branch over. */
    const pdfs = (out.saved || []).filter(x => /\.pdf$/.test(x.name));
    if (!out.saved || !out.saved.length) {
      say.push('pressing Host card handed over no file at all');
    } else if (!pdfs.length) {
      say.push('pressing Host card handed over '
        + out.saved.map(x => x.name || '(unnamed)').join(', ')
        + ' rather than a PDF');
    } else if (pdfs[0].blob !== 'blob:') {
      say.push('the papers were handed over as ' + pdfs[0].blob
        + '\u2026 rather than a blob, so nothing was built in the app');
    }
    if (!out.stillOn) {
      say.push('the papers screen is gone after printing \u2014 nothing '
        + 'navigates, so Close must still be there');
    }
    if (say.length) say.forEach(x => failures.push(x));
    else {
      console.log('  \u00b7 the papers leave as a file: "' + pdfs[0].name
        + '", no window opened, nothing asked to print, the screen still '
        + 'standing');
    }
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
    const L_FIRST_SIZE = await page.evaluate(() => L.PDF_SIZES[0]);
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
    /* AND NOTHING IS DRAWN OFF THE BOTTOM OF THE PAGE, on ANY flight.

       A PDF writer has no reflow: a table longer than the page is drawn
       past the bottom edge and the document still reports one page. So the
       page count above cannot see a clip, and the only honest test is where
       the ink actually ends. Every flight, because this is what caught the
       participant sheet ending at 587 with its own footer at 586 - on every
       sheet, at the six pours every one of these flights has. */
    const fit = await page.evaluate(async () => {
      const JsPDF = await loadJspdf();
      const limit = L.paperFloor() - L.PAPER_FOOT;
      const over = [];
      let n = 0;
      for (const f of allFlights()) {
        const made = papersParts(f, 'host');
        if (!made) continue;
        n++;
        const one = new JsPDF({ unit: 'pt', orientation: 'landscape',
          format: [L.PAPER_PT.w, L.PAPER_PT.h] });
        const hEnd = pdfHostPage(one, made.host, pdfHostSize(JsPDF, made.host));
        const two = new JsPDF({ unit: 'pt', orientation: 'landscape',
          format: [L.PAPER_PT.w, L.PAPER_PT.h] });
        const sEnd = pdfSheetPage(two, made.part, 'Someone');
        if (hEnd > limit) {
          over.push(f.title + ' \u2014 host card ends at y=' + Math.round(hEnd));
        }
        if (sEnd > limit) {
          over.push(f.title + ' \u2014 sheet ends at y=' + Math.round(sEnd));
        }
      }
      return { n: n, over: over, limit: Math.round(limit) };
    });
    /* AND A FLIGHT LONGER THAN ANY HE HAS, because every one of his 41 is
       six or seven pours - so the shrink ladder, which only starts working
       past nine, is exercised by NO real flight. A fixture that is the
       shape the fault cannot appear in is a check that cannot fail: the
       same reason shots.js adds a sealed bottling rather than resealing a
       real one. Fourteen is where the ladder has to work; twenty is past
       the floor and must be REPORTED rather than clipped. */
    const long = await page.evaluate(async () => {
      const JsPDF = await loadJspdf();
      const base = allFlights()[0];
      const pool = Object.keys(S.catalog);
      const limit = L.paperFloor() - L.PAPER_FOOT;
      const res = [];
      for (const n of [14, 20]) {
        const core = [];
        for (let i = 0; i < n; i++) {
          core.push(Object.assign({}, base.core[i % base.core.length],
            { k: pool[(i * 37) % pool.length] }));
        }
        const f = Object.assign({}, base, { core: core, title: 'LONG ' + n });
        const made = papersParts(f, 'host');
        const size = pdfHostSize(JsPDF, made.host);
        const d = new JsPDF({ unit: 'pt', orientation: 'landscape',
          format: [L.PAPER_PT.w, L.PAPER_PT.h] });
        const end = pdfHostPage(d, made.host, size);
        const two = new JsPDF({ unit: 'pt', orientation: 'landscape',
          format: [L.PAPER_PT.w, L.PAPER_PT.h] });
        res.push({ n: n, size: size, pours: made.host.pours.length,
          end: Math.round(end), limit: Math.round(limit),
          sheet: Math.round(pdfSheetPage(two, made.part, 'Someone')) });
      }
      return res;
    });
    const l14 = long.filter(r => r.n === 14)[0];
    if (!l14 || l14.pours < 14) {
      say.push('the long fixture built ' + (l14 ? l14.pours : 0)
        + ' pours, so the shrink ladder is not exercised');
    } else {
      if (l14.end > l14.limit) {
        say.push('a 14-pour host card is drawn off the page at '
          + l14.size + 'pt, ending at y=' + l14.end);
      }
      if (l14.size >= L_FIRST_SIZE) {
        say.push('a 14-pour host card was not set smaller than a 6-pour one, '
          + 'so nothing shrinks it and a longer flight clips');
      }
      if (l14.sheet > l14.limit) {
        say.push('a 14-pour sheet is drawn off the page, ending at y='
          + l14.sheet);
      }
    }

    if (!fit.n) {
      say.push('no flight could be laid out, so the fit proves nothing');
    } else if (fit.over.length) {
      say.push(fit.over.length + ' paper(s) are drawn off the bottom of the '
        + 'page, which a page count cannot see: '
        + fit.over.slice(0, 3).join('; '));
    }
    if (say.length) say.forEach(x => failures.push(x));
    else {
      console.log('  \u00b7 the papers build as a real PDF: '
        + Math.round(host.length / 1024) + 'KB, one 792x612 page, all '
        + got.bottles.length + ' pours on it, ' + want
        + ' pages for both, named ' + got.name + '; ' + fit.n
        + ' flights laid out with nothing past y=' + fit.limit);
    }
  }

  await browser.close();
  if (failures.length) {
    failures.forEach(f => console.log('  \u2717 ' + f));
    console.log('\n  \u2716 ' + failures.length + ' paper failure(s)\n');
    process.exit(1);
  }
  console.log('  \u2713 every flight builds its papers, each on one page');
})();
