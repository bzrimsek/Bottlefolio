/* Hunting the KINDS of fault this app keeps producing.
 *
 * Almost every real bug found on 2026-09-04 was found by BZ looking at a
 * screen: an id that did not exist, a field parsed and then dropped, a
 * state key that never synced, a literal \u2014 in a string, a dead
 * function left behind. Every one of those is visible in the source
 * without running anything — the suite could not see them because it
 * tests behavior through L, and these live in the wiring.
 *
 * This reads index.html as text and asks the questions that would have
 * caught them.
 */
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/index.html', 'utf8');
/* The three story movements, named once. */
const L_OPENERS_MOVEMENTS = { scope: 1, signature: 1, habit: 1 };
let bad = 0, checks = 0;
const fail = (what, detail) => {
  bad++;
  console.log('  \u2716 ' + what);
  (detail || []).slice(0, 8).forEach(d => console.log('      ' + d));
};
const ok = what => console.log('  \u2713 ' + what);
const check = (what, offenders) => {
  checks++;
  if (offenders && offenders.length) fail(what, offenders);
  else ok(what);
};

/* FIRST, BECAUSE EVERY SLICE BELOW RESTS ON IT: the two anchors that mark
   where the engine starts and stops appear ONCE EACH in index.html.

   engine.js, admin.html and this file all find the engine by searching for
   a literal string. A second copy of one of them - in a comment, in prose
   explaining what the anchors are - moves where the slice begins, and
   nothing says so.

   WHAT ACTUALLY HAPPENED, 2026-11-02. A rewritten file header named the end
   anchor on line 10 as "the STATE + RENDER banner". Two checks here cut the
   engine at `indexOf('STATE + RENDER')`, which was now line 10, so the
   engine was the first ten lines of the file: both allowance checks went red
   reporting that six function pairs "no longer happen" - a true statement
   about a ten-line engine, and no help at all in finding the cause.

   THE LOOSE FORMS, NOT THE FULL ANCHORS. The first version of this check
   tested the whole banner comment, which that header never duplicated, so it
   passed over the very fault it was written for. What the tools actually
   search for is `const L = {}` and `STATE + RENDER`, so those are what must
   be unique - a check tests the string its readers use, not the tidier one.

   AND IT RUNS BEFORE THE ENGINE IS LOADED. A duplicated start anchor makes
   engine.js slice HTML into a Function constructor and throw, which ends
   this file before any check speaks. Placed after the load, this said
   nothing twice. */
{
  const trouble = [];
  [['the engine start', 'const L = {}'],
    ['the engine end', 'STATE + RENDER']].forEach(([name, a]) => {
    const n = src.split(a).length - 1;
    if (n !== 1) {
      trouble.push(name + ', `' + a + '`, appears ' + n + ' times and must '
        + 'appear once' + (n > 1 ? ' - writing it in a comment is enough to '
          + 'move the slice' : ''));
    }
  });
  if (!trouble.length
      && src.indexOf('const L = {}') > src.indexOf('STATE + RENDER')) {
    trouble.push('the end anchor comes before the start anchor');
  }
  check('the engine anchors appear once each, so no slice can move',
    trouble);
}

/* THE MANIFEST'S ICONS: EACH FILE EXISTS, IS THE SIZE IT CLAIMS, AND IS
   NAMED IN THE SLOT IT WAS DRAWN FOR.

   Two sets of icons are drawn: a plain one, and a maskable one carrying the
   safe-zone margin Android crops to. The maskable file was named in the
   "any" 512 slot as well as its own, so the launcher and the Play splash
   screen drew the padded art and the mark came out small inside it, while
   the unpadded icon-512.png sat on the site unused by the manifest. Nothing
   looked at it: audit.py asks only whether SOME maskable icon exists.

   A maskable file in an "any" slot is the fault, not a style: "any" is
   drawn as given and "maskable" is drawn cropped, so one file cannot be
   correct in both. The size is read out of the PNG's own IHDR rather than
   trusted from the manifest, because a mislabelled size is the same class
   of fault one step along. */
{
  const bad = [];
  let mf = null;
  try {
    mf = JSON.parse(fs.readFileSync(__dirname + '/manifest.json', 'utf8'));
  } catch (e) { bad.push('manifest.json does not parse: ' + e.message); }
  const icons = (mf && mf.icons) || [];
  if (mf && !icons.length) bad.push('the manifest declares no icons');
  const named = new Set();
  icons.forEach(i => {
    const name = String(i.src || '').replace(/^\.\//, '');
    named.add(name);
    const p = __dirname + '/' + name;
    if (!fs.existsSync(p)) {
      bad.push(name + ' is declared and is not in the repo');
      return;
    }
    const b = fs.readFileSync(p);
    // A PNG's IHDR carries width then height at bytes 16 and 20.
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    if (i.sizes !== w + 'x' + h) {
      bad.push(name + ' is ' + w + 'x' + h + ' and is declared ' + i.sizes);
    }
    const masky = /mask/.test(name);
    if (masky && i.purpose !== 'maskable') {
      bad.push(name + ' carries the maskable safe-zone margin and is in the "'
        + i.purpose + '" slot, where it is drawn uncropped and small');
    }
    if (!masky && i.purpose === 'maskable') {
      bad.push(name + ' has no safe-zone margin and is in the maskable slot,'
        + ' where Android will crop into the mark');
    }
  });
  // Every icon the site serves is named, or it is downloaded for nothing.
  // mark.png is the in-page mark rather than an app icon, so it is not here.
  (fs.readFileSync(__dirname + '/.github/workflows/gate.yml', 'utf8')
    .match(/icon-[\w-]+\.png/g) || []).forEach(n => {
    if (!named.has(n)) {
      bad.push(n + ' is published and the manifest never names it');
    }
  });
  check('the manifest names the right icon in each slot, at its real size',
    bad);
}

/* A DEFINITION IS READ IN A LIST AND ASKED ON ITS OWN (BZ, 2026-09-20).
   "At least 51% wheat, new charred oak, the same proof limits" is clear
   under the bourbon entry and means nothing as a question, because the
   limits it refers to are on another line. An entry that leans on its
   neighbours cannot be asked, so it must not be written that way. */
check('no definition leans on the entry above it', (() => {
  const found = [];
  const DANGLE = /\bthe same (?:rules|proof limits|limits)\b|\bas (?:above|before)\b/i;
  /* The definitions are quoted strings on `def:` lines in the reference. */
  const re = /\bdef:\s*'((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(src))) {
    if (DANGLE.test(m[1])) {
      found.push('line ' + src.slice(0, m.index).split('\n').length + ': '
        + m[1].slice(0, 70) + '\u2026');
    }
  }
  return found;
})());

/* A CHIP IS A CONTROL; A LABEL IS A PILL (BZ, 2026-09-20). .chip carries
   min-height:40px so that a thumb can hit it, and a label wearing it spends
   that height for nothing - four of them cost 88px of a phone screen on
   Home, which is a tenth of the screen on four short words. Anything not
   pressable is .pill, which has no target size to keep. */
/* THE SHARE VERDICT IS ASKED IN ONE PLACE. L.shareHealth turns an audit row
   into theyCanSeeMine / iCanSeeTheirs. A caller that works it out again is
   the fault of 2026-10-04 coming back: one did, and read r.outSeen and
   r.inSeen, which fbShareAudit does not write and nothing else does either,
   so every person in the admin list read "no sharing" while sharing both
   ways (BZ: "no sharing? yet we are buddies"). Nothing could see it - the
   engine tests do not run the glue, lint checks identifiers rather than
   fields, and the duplicate-decision check compares shapes, which differ
   when the copy reads different names. */
check('the share verdict comes from L.shareHealth', (() => {
  const found = [];
  /* COMMENTS BLANKED IN PLACE, not deleted: this check names the two dead
     fields in its own note above, and reading that note it reported them as
     faults. A checker that reads comments is checking the wrong file. Spaces
     for the text and the newlines kept, so a line number still points at the
     real one. */
  const bare = src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/^(\s*)\/\/.*$/gm, '$1');
  const dead = /\b(?:outSeen|inSeen)\b/g;
  const lineAt = at => bare.slice(0, at).split('\n').length;
  let m;
  while ((m = dead.exec(bare))) {
    found.push('line ' + lineAt(m.index) + ': ' + m[0]
      + ' is read but nothing writes it');
  }
  /* And the verdict assigned from anything but shareHealth's answer. */
  const asg = /\b(?:theySeeYours|youSeeTheirs)\s*:\s*([^,\n]+)/g;
  while ((m = asg.exec(bare))) {
    const from = m[1].trim();
    if (!/theyCanSeeMine|iCanSeeTheirs|shareHealth/.test(from)) {
      found.push('line ' + lineAt(m.index)
        + ': the verdict is worked out again, from ' + from.slice(0, 48));
    }
  }
  return found;
})());

check('an offer to the library is built by one door', (() => {
  /* TWO WRITERS BUILT THE OFFER ROW and signed it differently - one through
     L.offerRow (the library entry plus `src` and `fromLookup`), one through
     L.libraryEntry alone. JSON.stringify keeps a null, so the two signatures
     differed for 400 of 400 of the library's entries, and FB.offered - the
     one map that exists to stop a bottle being offered twice - held whichever
     wrote last. Each writer then read the other's signature as a changed
     offer and sent it again.

     THE SUITE CANNOT SEE THIS. Both writers are screen code (rule 30), and
     once both build through L.offerRow an engine assertion that they agree
     proves only that they share a builder. So the guard is here: a row
     stamped with who sent it and when is an OFFER, and an offer is built by
     L.offerRow. */
  const found = [];
  const bare = src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/^(\s*)\/\/.*$/gm, '$1');
  const lineAt = at => bare.slice(0, at).split('\n').length;
  /* The bookkeeping an offer carries and nothing else does. */
  const stamp = /by:\s*S\.displayName/g;
  let m;
  while ((m = stamp.exec(bare))) {
    /* The call this row was built from sits just above the stamp. */
    const before = bare.slice(Math.max(0, m.index - 260), m.index);
    /* L.fixRow IS THE SAME DOOR one layer up - it builds through L.offerRow
       and adds the field list a correction claims - so a row built by it is
       built by the one builder. Named here rather than matched loosely,
       because the whole value of this check is that it knows which
       functions may produce an offer row. */
    if (/L\.(offerRow|fixRow)\s*\(/.test(before)) continue;
    found.push('line ' + lineAt(m.index)
      + ': an offer row stamped with who sent it is not built by L.offerRow'
      + ' \u2014 two builders sign the same bottle differently');
  }
  return found;
})());

check('no label is dressed as a chip', (() => {
  const found = [];
  const re = /el\(\s*'(div|span|p|li)'\s*,\s*'([^']*\bchip\b[^']*)'/g;
  let m;
  while ((m = re.exec(src))) {
    found.push('line ' + src.slice(0, m.index).split('\n').length + ': a '
      + m[1] + " with class '" + m[2] + "' \u2014 a chip is a control, so "
      + 'use pill for a label');
  }
  return found;
})());

/* 1. An element id that is written to but never exists in the markup.
      This is the brandActs bug: the dot was inserted into a container
      that had never been there, so it silently never appeared. */
const declared = new Set();
(src.match(/\bid="([A-Za-z0-9_-]+)"/g) || []).forEach(m =>
  declared.add(m.slice(4, -1)));
(src.match(/\.id = '([A-Za-z0-9_-]+)'/g) || []).forEach(m =>
  declared.add(m.split("'")[1]));
// setAttribute('id', ...) declares one just as much as .id does.
(src.match(/setAttribute\('id',\s*'([A-Za-z0-9_-]+)'\)/g) || []).forEach(m =>
  declared.add(m.split("'")[3]));
const used = new Set();
(src.match(/getElementById\('([A-Za-z0-9_-]+)'\)/g) || []).forEach(m =>
  used.add(m.split("'")[1]));
(src.match(/\$\('#([A-Za-z0-9_-]+)'\)/g) || []).forEach(m =>
  used.add(m.split('#')[1].split("'")[0]));
check('every id the code reaches for exists',
  [...used].filter(id => !declared.has(id)));

/* 2. A literal \u escape inside a string. Written by a heredoc that
      escaped the backslash, so the app prints \u2014 instead of a dash. */
check('no literal unicode escapes in output strings',
  (src.match(/\\\\u[0-9a-fA-F]{4}/g) || []));

/* 3. An L function defined and never called anywhere. L.peatScale was
      built when Smoke came off the radar, then Smoke came back. */
const defined = (src.match(/^L\.([a-zA-Z_][a-zA-Z0-9_]*) = function/gm) || [])
  .map(m => m.match(/^L\.([a-zA-Z0-9_]+)/)[1]);
/* The TEST file counts as a use. bottleGaps was reported dead, removed,
   and the suite immediately stopped running: it had assertions and no
   caller in the app, which is a different fault — built and never wired,
   like the admin badge writing to an element that no longer existed. That
   is worth knowing about, and it is not the same as unused. */
const codeOnly = src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');
/* THE SAME, BUT KEEPING THE LINE NUMBERS. codeOnly deletes comments, which
   moves every line after them: a check that reports "index.html:10005" needs
   the comment blanked in place instead. Comments are where a check goes
   vacuous - twice now a guard has been satisfied by the very sentence
   forbidding the thing - so any check that reads lines reads these. */
const blankComments = text => text
  .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
  .replace(/^(\s*)\/\/.*$/gm, '$1');

/* THE ENGINE ITSELF, so the inventory check below reads the app's own
   declaration rather than a copy of it kept in this file. A contract
   restated in two places is the very fault these checks exist to find. */
const ENGINE = require('./engine.js')().L;

const tests = fs.readFileSync(__dirname + '/killer-bs-test.js', 'utf8');
/* THE NIGHTLY JOBS CALL THE ENGINE TOO, so a door only a job asks is a
   door in use rather than a dead one. */
/* livescan.js joined on 2026-12-06: it is the only thing in the project
   that reads the LIVE database, and L.liveFaults is the judging it runs. */
const JOBS = ['refdata.js', 'livescan.js',
               'logwatch.js'].map(f => fs.existsSync(__dirname + '/' + f)
  ? fs.readFileSync(__dirname + '/' + f, 'utf8') : '').join('\n');
/* AND THE ADMIN PAGE CALLS IT TOO (2026-10-27). admin.html holds the admin
   screens and reaches the engine through A.L.<name>, so a use there is a use -
   exactly as it is in the nightly jobs above. It is normalised to L. so one
   counting rule still serves every caller, and its comments are blanked first
   because they NAME engine doors (L.plainError, L.shareHealth, L.settingsView)
   and would otherwise look like calls. Without this, shareHealth,
   shareRepairOps, peopleRows and peopleLine all read as tested-but-unwired the
   moment People left index.html. */
const ADMIN = fs.existsSync(__dirname + '/admin.html')
  ? blankComments(fs.readFileSync(__dirname + '/admin.html', 'utf8')
      .replace(/<!--[\s\S]*?-->/g, ''))
      .split('A.L.').join('L.')
  : '';
const dead = [], unwired = [];
defined.forEach(fn => {
  /* AGAINST THE CODE, NOT THE SOURCE. This counted mentions in `src`, so a
     function named in its own explanatory comment looked called — which is
     the same fault the plain-function check below already had fixed, three
     lines away, with the reason written out. L.isCleanup and L.pendingUpcs
     both hid here for as long as their comments existed. A checker that
     reads comments is checking the wrong file. */
  const inApp = codeOnly.split('L.' + fn).length - 1
    + JOBS.split('L.' + fn).length - 1
    + ADMIN.split('L.' + fn).length - 1;
  if (inApp > 1) return;
  (tests.indexOf('L.' + fn) >= 0 ? unwired : dead).push(fn);
});
check('no L function is defined and never used', dead);

/* 3b. And plain top-level functions, which the check above did not see.
       reviewLibraryFill was replaced by writeLibraryFill and sat there
       whole, 2,600 characters of it, because it is not an L function. */
/* COMMENTS STRIPPED FIRST, because they count as uses otherwise and this
   check has been blind to exactly that. fbContribute lost its caller,
   offered nothing to the library for however long, and this passed the
   whole time - the name appears in the changelog header inside index.html
   and in its own explanatory comment, so it looked called. Second time
   today a source-reading check has read prose as code; a checker that
   reads comments is checking the wrong file. */
/* AND IT READS admin.html TOO (2026-11-02). It read index.html alone, so
   the admin split carried 85 functions out from under it on 2026-10-27 and
   the guard did not follow - which is the whole shape of rule 30d's cousin:
   moving code to a new file disarms every check that names the old one.
   intakeBudgetRow came over with the library, was called from nowhere for
   six days, and this passed every run; the daily lookup allowance it draws
   was on no screen at all and A.budget sat at 100 with no way to move it.
   Found by reading, not by any check, which is the second time that
   sentence has been written about this file. */
const stripComments = t => t
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');
const code = stripComments(src);
const deadPlainIn = (text, where) => {
  const body = stripComments(text);
  return (body.match(/^function (\w+)\(/gm) || [])
    .map(m => m.match(/^function (\w+)/)[1])
    .filter(fn => body.split(new RegExp('\\b' + fn + '\\b')).length - 1 <= 1)
    .filter(fn => body.indexOf("'" + fn + "'") < 0)   // not called by name
    .filter(fn => text.indexOf('"' + fn + '"') < 0)   // nor from markup
    .map(fn => where ? where + ': ' + fn : fn);
};
const plainDead = deadPlainIn(src, '')
  .concat(ADMIN ? deadPlainIn(ADMIN, 'admin.html') : []);
check('no plain function is defined and never called', plainDead);

/* A SCREEN THAT CHANGES WHAT IS POURABLE MUST REDRAW EVERYTHING THAT READS
   IT. Fourteen call sites each spelled out their own redraw list and answered
   in five different ways, so whether a screen went stale depended on which
   button you pressed: sealing a bottle left the Flights screen saying 38 of
   your 41 could be poured tonight when the true answer was 36, an inventory
   count retired bottles the flights went on offering, and filing bottles
   properly rekeyed them under the reels' feet. The copy check could not see
   it - a two-line redraw list is not a decision it recognises - so this names
   the shape instead.

   MUTATES means a bottle's state, its existence or its KEY, because those
   three are what L.pourable and L.flightReady read. A function that redraws
   the shelf for a FILTER change is not caught and must not be: the data has
   not moved, only the view of it. */
const POURABILITY = [
  /\.\s*status\s*=\s*'(open|sealed|keep|gone)'/,
  /L\.setState\(/,
  /\.drained\s*=/,
  /S\.bottles\.push\(/,
  /S\.bottles\s*=\s*S\.bottles/,
  /b\.k\s*=\s*p\.to/
];
const staleDraws = (() => {
  /* COMMENTS BLANKED FIRST. The note above openBottle says "it wrote b.status
     directly", which is the very pattern below - a guard that reads prose is
     the shape that has gone vacuous here twice. */
  const cut = src.indexOf('STATE + RENDER');
  const lines = blankComments(src).slice(cut).split(String.fromCharCode(10));
  let fn = '(top level)';
  const mutates = {}, draws = {};
  lines.forEach(ln => {
    const m = ln.match(/^function ([A-Za-z0-9_]+)/);
    if (m) fn = m[1];
    if (POURABILITY.some(r => r.test(ln))) mutates[fn] = true;
    if (ln.indexOf('redrawShelfScreens()') >= 0) (draws[fn] = draws[fn] || []).push('door');
    else if (/renderShelf\(\)/.test(ln)) (draws[fn] = draws[fn] || []).push('own');
  });
  return Object.keys(mutates)
    .filter(k => draws[k] && draws[k].indexOf('door') < 0
      && draws[k].indexOf('own') >= 0)
    .map(k => k + ' changes what is pourable and redraws the shelf itself '
      + '— go through redrawShelfScreens(), or the flights and the reels '
      + 'keep the old answer');
})();
check('a screen that changes what is pourable redraws through one door',
  staleDraws);

/* A MARKED STATE THE STYLESHEET CANNOT SEE. Every data-on rule in the file
   reads [data-on="true"], so a writer that puts anything else there marks the
   element in the DOM and changes nothing a reader sees. scoreRow wrote '1'
   for the rung you chose and the chosen rung looked exactly like the four you
   did not choose - the fault that marking was added to fix, shipped inside
   the fix, and invisible to every check in the project because the attribute
   WAS being set.

   A BOOLEAN IS FINE: it stringifies to "true"/"false", which is what nineteen
   of the twenty writers do. What this refuses is a literal that is neither.
   Read off the stylesheet rather than written down, so a rule that moves to
   another value takes this check with it. */
/* A PHRASE THE APP ALREADY DECLARES, WRITTEN OUT AGAIN. The two-doors check
   fires when one function calls another; the copy check reduces a function to
   its shape. Neither sees a SENTENCE typed a second time, which is how one
   fact came to be spelled four ways across four screens - a person's buddy
   status read "buddy" on a chip, "Or a buddy" in a picker, "One of your
   buddies" on a list and "A buddy - not poured for yet" on a card, every one
   of them correct on its own.

   WHAT IT CAN PROVE is the narrow half: a literal whose words are a declared
   phrase's words. That is the copy that will drift, because changing the
   constant leaves the literal behind. Punctuation and case are ignored, so
   "Nobody yet." is caught against L.NOBODY_SAY.

   WHAT IT CANNOT SEE is the same fact said in DIFFERENT words, which is the
   wider half and is still found by reading. Stated so the next reader does
   not take a green here for more than it is.

   TEN CHARACTERS IS THE FLOOR: shorter literals are labels like 'Clear' or
   'Any', where two screens using one word is agreement rather than a copy. */
check('no screen writes out a phrase the engine declares', (() => {
  const text = blankComments(src);
  const DECL = new RegExp("L[.]([A-Z][A-Z_0-9]+)[ ]*=[ ]*'([^']{10,})'", 'g');
  const says = {};
  const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/[ ]+/g, ' ').trim();
  let d;
  while ((d = DECL.exec(text))) says[norm(d[2])] = d[1];
  const out = [];
  const LIT = new RegExp("'([^']{10,})'", 'g');
  let m;
  while ((m = LIT.exec(text))) {
    const name = says[norm(m[1])];
    if (!name) continue;
    /* A SENTENCE, NOT A LABEL. At two words the same words are routinely a
       different fact: "Something else" on a suggestion button is not
       L.PLACE_OTHER, which is where you poured it, and the first draft
       reported three such coincidences against one real copy. Four words is
       where a phrase stops colliding by accident. */
    if (norm(m[1]).split(" ").length < 4) continue;
    const before = text.slice(Math.max(0, m.index - 60), m.index);
    if (/L[.][A-Z][A-Z_0-9]+[ ]*=[ ]*$/.test(before)) continue;
    /* AN App use TERM IS SUPPOSED TO BE THE CONTROL'S OWN WORDS - rule 9z
       asks for exactly that, and the check that fails a named control with
       no entry matches on those words. So a term equal to a declared phrase
       is the documentation doing its job, not a screen writing one out.
       It surfaced when two short terms were added above an existing one and
       shifted this regex's quote pairing, so 'Who is with you' began
       matching as a string after years of not being one. */
    if (/\{[ ]*term:[ ]*$/.test(before)) continue;
    out.push('line ' + text.slice(0, m.index).split('\n').length
      + ': writes out L.' + name + " \u2014 '" + m[1].slice(0, 44) + "'");
  }
  return out;
})());

check('every data-on mark is a value the stylesheet reads', (() => {
  const wants = new Set();
  (src.match(/\[data-on="([^"]*)"\]/g) || []).forEach(m =>
    wants.add(m.split('"')[1]));
  if (!wants.size) return ['no [data-on="..."] rule found - has the mark moved?'];
  const bad = [];
  const re = /\.dataset\.on\s*=\s*([^;\n]+)/g;
  let m;
  while ((m = re.exec(code))) {
    const v = m[1].trim();
    const lit = v.match(/^'([^']*)'$/) || v.match(/^"([^"]*)"$/);
    /* Anything computed is a boolean or a String() of one; only a written
       literal can be wrong in a way reading the file can prove. */
    if (!lit) continue;
    if (wants.has(lit[1]) || lit[1] === 'false') continue;
    bad.push('line ' + code.slice(0, m.index).split('\n').length + ": writes '"
      + lit[1] + "' where the stylesheet reads " + [...wants].map(w => '"' + w + '"').join(', '));
  }
  return bad;
})());

/* RETAINED ON PURPOSE, with the reason written down.

   L.parseUpcListing read a pasted distributor price list into barcode
   pairings. Its screen went in v1.8.88 — BZ, of that sheet, "sorry but who
   would do this?" — and the function is kept rather than deleted because
   removing its assertions is what broke the harness four times in one
   afternoon: a section there sits inside a GROUP, so the closing brace
   belongs to the group and never to the section beside it.

   It comes out with its tests the next time that file is reorganised on
   purpose. Until then it is a few lines nobody calls, which is cheaper than
   another afternoon of that. */
/* THE CATALOGUE SCHEMA, unwired ON PURPOSE and only for now (BZ,
   2026-09-26: segregated until proven). The new catalogue is written beside
   the live library rather than into it, by a tool rather than by the app,
   so the two leaf functions of that shape - the one that says what state a
   field is in and the one that refuses a bad record - have no caller in
   index.html yet. They are tested to the hilt, which is the point of
   building the shape before the rows.

   They come off this list the day the app reads the new catalogue. If that
   day does not come, they come out with their tests instead; what must not
   happen is this line quietly outliving the decision that put it here. */
/* AND TWO THAT THE ADMIN SPLIT UNWIRED (2026-10-27). L.publishWrite built
   the write a publish made FROM A SHELF; L.clearFieldLocally cleared a field
   on this device's own rows so its copy would not publish the fault back.
   Both served one account - an admin publishing off their own shelf - and
   that road is gone: everybody offers, the admin accepts on admin.html, and
   the accept path builds its own write.

   KEPT RATHER THAN DELETED for the reason the entry above records: their
   fifteen assertions sit across five blocks of killer-bs-test.js, which is
   the exact shape that broke that harness four times in one afternoon, and
   the end of a three-thousand-line move is the worst moment to try it.

   THEY COME OUT one of two ways, and this line must not outlive either:
   with their tests when that file is next reorganised on purpose, or sooner
   if libraryAddWrite on admin.html is made to ask L.publishWrite rather
   than build its own update - which is the one-door answer to why there are
   two ways to write a batch into the library at all, and is its own job. */
/* AND ONE THAT BELONGS TO A NIGHTLY JOB RATHER THAN TO THE APP (2026-12-23).
   L.fillSplit divides one night's lookup budget between gap-filling, which
   shrinks, and the market-price refresh, which never does. Only libfill.js
   spends a budget, so no screen has a reason to ask it - the engine is where
   it lives so the assertion suite can hold the arithmetic rather than
   libfill's selftest restating it (30d). It comes off this list if a screen
   ever offers to run a fill with a budget.
   L.fixesToWrite is the same case: what a run may correct with nobody
   watching, asked by intake.js alone. On the admin page a person presses,
   so it asks L.intakeFixes instead and may overrule. */
const KEPT_UNWIRED = ['parseUpcListing', 'stateOf', 'catFault',
  'publishWrite', 'clearFieldLocally', 'fillSplit', 'fixesToWrite'];
check('no L function is tested but never wired into the app',
  unwired.filter(fn => KEPT_UNWIRED.indexOf(fn) < 0));

/* 4. Every axis has a search phrase. The axis list and AXIS_ASK drifted
      apart when Origin became World and the phrase still said Scotch. */
/* Only the SHELF_AXES block, not every object literal in the file that
   happens to have an id — the first pass matched `{ id: 'got', label:`
   from unrelated code and reported eight axes that do not exist. */
const axBlock = src.slice(src.indexOf('L.SHELF_AXES = ['),
  src.indexOf('L.SHELF_AXES = [') + 1200);
const axisIds = (axBlock.match(/\{ id: '([a-z]+)'/g) || [])
  .map(m => m.split("'")[1]);
/* TO THE END OF THE OBJECT, not a magic number of characters. This read the
   first 1400 bytes after L.AXIS_ASK, so the day a ninth axis was added the
   last two phrases fell off the end of the window and the check reported two
   axes as unsearchable when every one of them had a phrase (2026-10-05). A
   check that fails when the thing it checks GROWS teaches you to ignore it. */
const askBlock = (() => {
  const at = src.indexOf('L.AXIS_ASK');
  if (at < 0) return '';
  const end = src.indexOf(String.fromCharCode(10) + '};', at);
  return src.slice(at, end < 0 ? at + 1400 : end);
})();
/* EVERY TITLE THE CARD CAN DRAW HAS ITS OWN SENTENCE UNDER IT.

   A title missing from L.TITLE_LINES falls through to collectorLine's
   computed branches, which know nothing about the title - so the card
   draws a sentence somebody else's shelf gets too. Both halves were
   correct on their own and nothing could see it: ten of the twenty-one
   titles once shared "You go deep, and you still go everywhere." between
   them, and stepping the rotation moved the headline and left the sentence
   under it where it was.

   BOTH KEY KINDS, because collectorLine tries the set title and then the
   single chip's id, and the fault was found at the chip end. The table and
   the two lists are read out of the source rather than the running engine,
   so a sentence dropped in a refactor fails here. */
{
  const setsBlock = (src.match(/L\.PORTRAIT_SETS = \[([\s\S]*?)\n\];/) || [])[1] || '';
  /* BOTH TABLES. The small-shelf titles are chips like any other and reach
     collectorLine by the same door, so a check that read only the big table
     would pass a band of shelves whose every card drew somebody else's
     sentence - the fault this check exists for, in the one place it was not
     looking. A guard follows the code it guards. */
  const chipBlock = ((src.match(/L\.PORTRAIT_TITLES = \[([\s\S]*?)\n\];/) || [])[1] || '')
    + ((src.match(/L\.SMALL_TITLES = \[([\s\S]*?)\n\];/) || [])[1] || '');
  const lineBlock = (src.match(/L\.TITLE_LINES = \{([\s\S]*?)\n\};/) || [])[1] || '';
  const titles = (setsBlock.match(/title: '((?:[^'\\]|\\.)*)'/g) || [])
    .map(x => x.replace(/title: '|'$/g, ''));
  const ids = (chipBlock.match(/id: '([a-z]+)'/g) || [])
    .map(x => x.replace(/id: '|'$/g, ''));
  const missing = titles.filter(t => lineBlock.indexOf("'" + t + "'") < 0)
    .concat(ids.filter(id => !new RegExp('\\n\\s*' + id + ':').test(lineBlock)));
  check('every portrait title has its own line',
    titles.length && ids.length ? missing
      : ['no set titles or chip ids found to check']);
}

/* THE TITLES THE WELCOME SCREEN NAMES ARE TITLES THE APP CAN DRAW.

   The first screen a new user reads promised "PX Lover, Peat Head, Proof
   Hunter" and Proof Hunter has never been a title - the strength one is
   Full Proof. It sat there unread by every check in the project and was
   found by opening the live site. The examples are the half of that
   sentence a table can verify, so they are the half checked: the names
   before the dash, against all three title tables.

   It also catches a title RENAMED or REMOVED, which is how it came to be
   written - no rebuy title means Creature of Habit must not be named here
   either. */
{
  const say = (src.match(
    /'A title your shelf has earned',[\s\S]{0,600}?'([^']*)'/) || [])[1] || '';
  const examples = say.split('\\u2014')[0].split(',')
    .map(x => x.trim()).filter(Boolean);
  const known = ((src.match(/L\.PORTRAIT_TITLES = \[([\s\S]*?)\n\];/) || [])[1] || '')
    + ((src.match(/L\.SMALL_TITLES = \[([\s\S]*?)\n\];/) || [])[1] || '')
    + ((src.match(/L\.PORTRAIT_SETS = \[([\s\S]*?)\n\];/) || [])[1] || '');
  const strays = examples.filter(t => known.indexOf("title: '" + t + "'") < 0);
  check('the welcome screen names titles the app can actually draw',
    examples.length >= 2 ? strays
      : ['only ' + examples.length + ' example titles found, expected 2+']);
}


/* EVERY CHIP A PARAGRAPH CAN BE KEYED TO HAS AN OPENER.

   The same fault as a title with no line, one level down: each movement of
   the Home story opens on a sentence about the collector, keyed by the chip
   the paragraph was drawn for, and a chip with no entry falls through to
   that movement's fallback - so two different titles open on one sentence
   and the paragraph stops being about the title above it.

   Read out of the SOURCE of the three movement functions rather than from
   the running engine, so a chip id introduced by a new sentence fails here
   on the build that adds it. Both ways a sentence names its chips are
   scanned: `ids: ['x']` on the sentence itself, and `id: 'x'` inside the
   marks list the habit movement builds its first sentence from. Dynamic ids
   - the leading cask family, which is a wood name and only sometimes a chip
   - are covered by the fallback and by the assertions that drive real
   shelves. */
{
  const body = name => {
    const at = src.indexOf('L.' + name + ' = function');
    if (at < 0) return '';
    const end = src.indexOf(String.fromCharCode(10) + '};', at);
    return src.slice(at, end < 0 ? at + 4000 : end);
  };
  const openBlock = (src.match(/L\.STORY_OPENERS = \{([\s\S]*?)\n\};/)
    || [])[1] || '';
  const per = { scope: 'storyScope', signature: 'storySignature',
    habit: 'storyHabit' };
  /* One movement's slice of the table, so a scope opener cannot satisfy a
     habit chip - which is how a flat read of the whole table would pass. */
  const slice = m => {
    const at = openBlock.indexOf(String.fromCharCode(10) + '  ' + m + ': {');
    if (at < 0) return '';
    const end = openBlock.indexOf(String.fromCharCode(10) + '  }', at);
    return openBlock.slice(at, end < 0 ? openBlock.length : end);
  };
  const gaps = [];
  let seen = 0;
  Object.keys(per).forEach(m => {
    const fn = body(per[m]);
    const mine = slice(m);
    if (!mine) { gaps.push(m + ' has no opener table'); return; }
    if (!/\n\s+'': '/.test(mine)) gaps.push(m + ' has no fallback opener');
    const ids = {};
    ((fn.match(/ids: \['([a-z]+)'/g) || [])
      .concat(fn.match(/id: '([a-z]+)'/g) || []))
      .forEach(x => { ids[x.replace(/.*'([a-z]+)'.*/, '$1')] = 1; });
    Object.keys(ids).forEach(id => {
      seen++;
      if (!new RegExp('\\n\\s+' + id + ': ').test(mine)) {
        gaps.push(m + '/' + id);
      }
    });
  });
  check('every chip a story paragraph is keyed to has an opener',
    seen >= 6 ? gaps
      : ['only ' + seen + ' chip ids found in the movements, expected 6+']);
}

/* AND NO OPENER RESTATES THE VERDICT LINE IT IS DRAWN UNDER.

   The two sit two inches apart on the card: the line says what earning the
   title says about the collector, the opener says what the figures below are
   about to show. Five of the first nine openers made the same claim as the
   line for the same chip - "You want it undiluted" over "You want whisky the
   way the cask gave it" - which is the fault L.TITLE_LINES exists to prevent,
   one level down.

   WHAT THIS CATCHES AND WHAT IT DOES NOT, stated because a partial check
   that looks total is worse than none: it catches an exact repeat, and a
   repeat that reuses one of the line's own content words, which was three of
   those five. The other two said the same thing in different words - one of
   them the OPPOSITE of its line - and were caught by reading the drawn card.
   Reading is still the check for that; this one holds the floor. */
{
  const lineBlock = (src.match(/L\.TITLE_LINES = \{([\s\S]*?)\n\};/) || [])[1]
    || '';
  const openBlock = (src.match(/L\.STORY_OPENERS = \{([\s\S]*?)\n\};/)
    || [])[1] || '';
  /* Sentences joined over their continuation lines, because both tables wrap
     a long one across two source lines with a `+`. */
  const flat = b => b.replace(/'\s*\n\s*\+ '/g, '');
  const entries = b => {
    const out = {};
    (flat(b).match(/\n\s+([a-z']+): '((?:[^'\\]|\\.)*)'/g) || []).forEach(x => {
      const m = x.match(/\n\s+([a-z']+): '((?:[^'\\]|\\.)*)'/);
      if (m && m[1] !== "''") out[m[1]] = m[2];
    });
    return out;
  };
  const lines = entries(lineBlock);
  const SMALL = ('a an and as at but by do does for from has have in is it its '
    + 'not of on or rather than that the them there these this to too up was '
    + 'what when where which while with you your').split(' ');
  const words = t => String(t).toLowerCase().replace(/[^a-z ]/g, ' ')
    .split(/\s+/).filter(w => w.length > 2 && SMALL.indexOf(w) < 0);
  const clashes = [];
  let pairs = 0;
  const openers = [];
  Object.keys(L_OPENERS_MOVEMENTS).forEach(m => {
    const mine = entries((openBlock.match(
      new RegExp('\\n  ' + m + ': \\{([\\s\\S]*?)\\n  \\}')) || [])[1] || '');
    Object.keys(mine).forEach(id => {
      openers.push(m + '/' + id + '\t' + mine[id]);
      if (!lines[id]) return;
      pairs++;
      if (mine[id] === lines[id]) { clashes.push(m + '/' + id + ' is the line'); return; }
      const shared = words(mine[id]).filter(w => words(lines[id]).indexOf(w) >= 0);
      if (shared.length) {
        clashes.push(m + '/' + id + ' reuses the line\u2019s word "'
          + shared[0] + '"');
      }
    });
  });
  /* And no two openers are one sentence, whichever movement they sit in. */
  const said = openers.map(x => x.split('\t')[1]);
  said.forEach((x, i) => {
    if (said.indexOf(x) !== i) clashes.push('two openers share "' + x + '"');
  });
  check('no story opener restates the line above it',
    pairs >= 5 ? clashes
      : ['only ' + pairs + ' opener/line pairs found, expected 5+']);
}

/* A LABEL READ SPEAKS BEFORE IT CONTRIBUTES.

   BZ photographed a bottle, saw it filling, then nothing for forty-five
   seconds - and nothing was broken. The name was in hand the moment the
   read returned, and the screen was queued behind fbPublishToLibrary: a
   read of the shared library and a write to it, on a phone, before a word
   was said. Two of the four capture paths did it, and both had no catch,
   so a library that never answered meant no sign the read had worked at
   all.

   The rule is the shape rather than the instance: any path that publishes
   to the shared library must say something to the person FIRST, and must
   catch. Checked by position - the first toast has to come before the
   publish - because that is the thing that was wrong, and it is invisible
   to every other harness here. */
{
  const problems = [];
  ['awayReadBottle', 'shopReadBottle', 'readTheLabel', 'productForm']
    .forEach(fn => {
      const i = src.indexOf('function ' + fn + '(');
      if (i < 0) { problems.push(fn + ' is gone'); return; }
      /* BRACE-MATCHED, not "up to the next function". The first version
         sliced to the next `\nfunction `, which for a function near the end
         of the file swept in hundreds of lines of somebody else's code -
         and the check then failed on the FIXED version, reporting a
         renderShop() that belonged to another function entirely. A reader
         that does not know where its subject ends is measuring the wrong
         thing in both directions. */
      let d = 0, end = i, started = false;
      for (let j = i; j < src.length; j++) {
        if (src[j] === '{') { d++; started = true; }
        else if (src[j] === '}') { d--; if (started && d === 0) { end = j; break; } }
      }
      /* COMMENTS STRIPPED FIRST. These functions explain themselves at
         length and the explanation NAMES fbPublishToLibrary - so the check
         found the word in the prose above the code and concluded that
         everything below it, including the code that runs first, came
         after the write. It failed on the fixed version for the second
         time in five minutes. A source-reading check has to read code. */
      const body = src.slice(i, end)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      const pub = body.indexOf('fbPublishToLibrary');
      if (pub < 0) return;                    // nothing to wait on
      /* NOT "is there a toast before it" - the first version asked that,
         and passed when the success toast was deleted, because these
         functions all open with an error toast for an unreadable label.
         A guard that cannot fail is not a guard, and this one was proved
         by breaking it.

         So it asks the thing that was actually wrong: none of the work
         that ANSWERS the person may sit after the publish call. If the
         box, the redraw or the scroll is downstream of a shared-library
         write, the person waits on the network to find out their
         photograph worked. */
      const after = body.slice(pub);
      ['renderShop()', 'scrollIntoView', "$('#shopQ').value"]
        .forEach(work => {
          if (after.indexOf(work) >= 0) {
            problems.push(fn + ' does ' + work
              + ' only after the library write');
          }
        });
      if (!/fbPublishToLibrary\([\s\S]{0,400}?\.catch\(/.test(body)) {
        problems.push(fn + ' publishes with no catch');
      }
    });
  check('a label read speaks before it contributes', problems);
}

/* EVERY FILTER IS DECLARED, OR THE BACK BUTTON GOES AGAIN.

   Three times the shelf lost its way back from a filtered list, and BZ
   said so three times - the last of them "we had that exact conversation
   yesterday". Every fix was to a line. The fault was that the filter
   STATE, the test for whether anything is on, and the function that clears
   them were three hand-kept lists, so a filter added to the state and
   forgotten in the other two put somebody in a list with no way out.

   They are one declaration now, L.FILTERS. This is what stops it drifting
   back: a key in the filter state that is neither declared as a filter nor
   named in L.NOT_FILTERS fails the build. Adding a filter is a line in
   L.FILTERS; adding something that is not one is a line in L.NOT_FILTERS;
   forgetting is not an option that ships. */
{
  const st = (src.match(/filters: \{([\s\S]*?)\},\n/) || [])[1] || '';
  const stateKeys = [...new Set((st.match(/([a-zA-Z]+):/g) || [])
    .map(x => x.replace(':', '')))];
  const dec = (src.match(/L\.FILTERS = \[([\s\S]*?)\n\];/) || [])[1] || '';
  const declared = (dec.match(/k: '([a-zA-Z]+)'/g) || [])
    .map(x => x.replace(/k: '|'/g, ''));
  const notFilters = ((src.match(/L\.NOT_FILTERS = \[([^\]]*)\]/) || [])[1] || '')
    .split(',').map(x => x.trim().replace(/'/g, '')).filter(Boolean);
  const problems = [];
  if (!stateKeys.length) problems.push('the filter state could not be read');
  if (!declared.length) problems.push('L.FILTERS could not be read');
  stateKeys.forEach(k => {
    if (declared.indexOf(k) < 0 && notFilters.indexOf(k) < 0) {
      problems.push(k + ' is in the filter state and in neither L.FILTERS '
        + 'nor L.NOT_FILTERS');
    }
  });
  declared.forEach(k => {
    if (stateKeys.indexOf(k) < 0) {
      problems.push(k + ' is declared a filter and is not in the state');
    }
  });
  check('every filter is declared, so the back button cannot go again',
    problems);
}

/* NO HELP ENTRY IS WRITTEN TWICE.

   Rule 9z says App use is updated with every build, and two builds running
   added an entry that was already there - `Scan the library for
   inconsistencies` and `Sharing check` were each in twice, same term and
   same source. It cost more than tidiness: an anchor that matches twice
   makes every later edit to that file fail its own uniqueness check, which
   is how the copy-diagnostics entry silently never landed at all in
   v2.0.16 while the button shipped.

   Term AND source together, because a word can honestly appear in two
   glossaries - Proof and Finish are both a reel face and a label - and
   only the same word in the same place is a duplicate. */
{
  const seen = {}, dup = [];
  const re = /\{ term: '((?:[^'\\]|\\.)*)', src: '([^']*)'/g;
  let m;
  while ((m = re.exec(src))) {
    const k = m[1] + ' \u2014 ' + (m[2] || 'no source');
    if (seen[k]) dup.push(k);
    seen[k] = 1;
  }
  check('no App use entry is written twice', dup);
}

/* NO CSS RULE FOR A CLASS NOTHING EMITS.

   Rule 6 says tidy dead code after every change, and twelve dead classes
   had accumulated by 2026-09-10 - two of them mine from the Buddies
   rebuild that week, the rest older. A removal takes the code that emits a
   class and leaves the rule styling it, and nothing notices, because a
   stylesheet with an extra rule works perfectly.

   `buddyrow` is allowed by name: the only mention left is a comment
   explaining why it went, which is the kind of note worth keeping. */
{
  const styleEnd = src.indexOf('</style>');
  /* FROM <style>, NOT FROM BYTE ZERO. Everything above it is the author
     header and the version line bump.py writes, and a dotted name in either
     - "L.canLock is gone" - matches the class pattern below, so a build
     whose changelog summary opened with an engine function reported that
     function as a dead CSS rule. The text before the stylesheet is prose,
     and prose is not a selector. */
  const css = src.slice(src.indexOf('<style>'), styleEnd);
  const body = src.slice(styleEnd);
  const ALLOWED_DEAD = ['buddyrow'];
  /* URLs and @imports stripped first: a font link contains
     `.googleapis`, which is not a class and was reported as a dead one the
     first time this ran. A checker that cries wolf gets ignored. */
  const clean = css
    .replace(/url\([^)]*\)/g, '')
    .replace(/@import[^;]*;/g, '')
    .replace(/https?:\/\/[^\s"')]+/g, '');
  const classes = [...new Set((clean.match(/\.[a-z][a-z0-9-]{2,}/gi) || [])
    .map(c => c.slice(1)))];
  const dead = classes.filter(c =>
    ALLOWED_DEAD.indexOf(c) < 0
    && !new RegExp('\\b' + c + '\\b').test(body));
  check('no CSS rule styles a class nothing emits', dead);
}

/* AND THE ADMIN PAGE'S CLASSES, BOTH WAYS.

   admin.html carries 3,000 lines of markup that came from index.html, and
   the class names came with it - so its stylesheet had to grow its own
   versions of .dupgrid, .tiles, .scrollbox and two dozen more. Two failures
   are possible there and both are silent:

     emitted and not styled   the markup renders unstyled. The duplicate
         grid would collapse to a stack of bare text and photograph as
         though nothing were wrong.
     styled and not emitted   dead weight, which is what the check above
         exists for and what THIS build created in index.html when the scan
         left and .dupgrid stayed.

   This existed as a sentence in admin.html's stylesheet before it existed
   as a check, which is the worse of the two: a comment claiming a guard
   that is not there teaches a reader to trust none of them. */
{
  const f = __dirname + '/admin.html';
  const bad = [];
  if (fs.existsSync(f)) {
    const at = fs.readFileSync(f, 'utf8');
    /* FROM `<style`, NOT FROM BYTE 0, so the HEAD is not read as a
       stylesheet. Slicing from the start of the file swept the head's own
       markup in, and the first `href` ending in a file extension was
       harvested as a selector: adding a favicon made the page "style .png
       and emit it nowhere". */
    const css = at.slice(Math.max(0, at.indexOf('<style')),
      at.indexOf('</style>'));
    /* The MARKUP and the SCRIPT both emit classes - one in the shell's
       HTML, one through el('div', 'sheet'). Comments blanked, because the
       moved code's comments name classes it no longer emits. */
    const body = blankComments(at.slice(at.indexOf('</style>'))
      .replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' ')));
    const clean = css.replace(/url\([^)]*\)/g, '')
      .replace(/@import[^;]*;/g, '')
      .replace(/https?:\/\/[^\s"')]+/g, '');
    const styled = [...new Set((clean.match(/\.[a-z][a-z0-9-]{2,}/gi) || [])
      .map(c => c.slice(1)))];
    styled.forEach(c => {
      if (!new RegExp('\\b' + c + '\\b').test(body)) {
        bad.push('admin.html styles .' + c + ' and emits it nowhere');
      }
    });
    /* THE OTHER WAY: every class the script asks for, out of el()'s second
       argument and any className assignment, must be styled. A class list
       like 'item pair' is two classes. */
    const asked = new Set();
    const re = /el\(\s*'[a-z0-9]+'\s*,\s*'([a-z0-9 -]+)'/gi;
    let m2;
    while ((m2 = re.exec(body))) {
      m2[1].split(/\s+/).forEach(c => { if (c) asked.add(c); });
    }
    const re2 = /className\s*=\s*'([a-z0-9 -]+)'/gi;
    while ((m2 = re2.exec(body))) {
      m2[1].split(/\s+/).forEach(c => { if (c) asked.add(c); });
    }
    /* Classes the SHELL styles under a parent (.tile .v) or that exist only
       as a state the script toggles are still styled; the test is whether
       the stylesheet mentions the name at all. */
    [...asked].sort().forEach(c => {
      if (!new RegExp('\\.' + c + '\\b').test(clean)) {
        bad.push('admin.html emits .' + c + ' and styles it nowhere');
      }
    });
  }
  check('the admin page styles every class it emits, and emits every class '
    + 'it styles', bad);
}

/* NOBODY COUNTS A SHELF BY HAND.

   BZ, comparing Home with the admin list: 346 on my devices, 348 here - I
   call BS. He was right. fbPushStats sent (S.bottles||[]).length, the raw
   array including every bottle ever retired, while Home asks L.shelfStats,
   which filters to what you actually own. The two disagreed by exactly the
   number he had given away or finished - and this is the worst place for
   that pair to exist, because it is the number an admin reads about
   SOMEBODY ELSE'S shelf and has no way to check.

   So: anything that reports a shelf size asks L.shelfStats. Counting the
   array is how the second answer gets born. */
{
  const bad = [];
  /* NEGATED USES ARE A DIFFERENT QUESTION and are allowed: `!(S.bottles ||
     []).length` asks whether anything has ever been added, which is what
     decides the empty-shelf welcome, and a shelf whose bottles have all
     been retired should still see it. Two live uses read that way and
     flagging them would have made this a check somebody switches off
     rather than satisfies. What is banned is REPORTING that number. */
  /* REPORTED, not tested. The count appears half a dozen times as a
     question - is there anything on this shelf at all - which decides the
     empty-shelf welcome and the nothing-open card, and a shelf whose
     bottles have all been retired should still see both. Those are fine.
     What is banned is putting that number in a PAYLOAD as the size of
     somebody's shelf, which is what fbPushStats did and what BZ read in
     the admin list. Two attempts at a broader rule flagged four correct
     lines, and a check that flags correct code is one somebody switches
     off rather than satisfies. */
  const re = /\b[a-zA-Z]+:\s*\(S\.bottles \|\| \[\]\)\.length/g;
  let m;
  while ((m = re.exec(src))) {
    const line = src.slice(0, m.index).split('\n').length;
    bad.push('index.html:' + line + ' reports a shelf size from the raw array');
  }
  check('nothing reports a shelf size by counting the array', bad);
}

/* ONE PHRASE FOR ONE ACT.

   BZ asked for a check on consistent tense across the app. It found three
   buttons doing one job - recording a glass already drunk - reading "I
   poured this", "I had that" and "Poured it" on three different screens.
   Nothing was broken and nobody would have reported it; it just made the
   app sound like three people wrote it.

   The distinction worth keeping is between DOING and RECORDING: "Pour it"
   pours one now, "I drank this" logs one you have had. This fails if a
   fourth way of saying either turns up. */
{
  const noC = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const labels = [...new Set([...noC.matchAll(
    /el\('button',\s*'[^']*',\s*'((?:[^'\\]|\\.)+)'/g)].map(m => m[1]))];
  /* THE ACT, NOT THE PRONOUN. The first version matched anything starting
     with "I" and reported "I would rather not say" and "I bought it",
     neither of which records a pour - and a checker that cries wolf is one
     somebody switches off rather than satisfies. */
  const past = labels.filter(x => /\b(poured|drank|had a glass)\b/i.test(x));
  const odd = past.filter(x => x !== 'I drank this');
  check('one phrase for recording a glass already drunk', odd);
}

/* NO CONSTANT IS DECLARED AND NEVER READ.

   BZ asked for old comments to be tightened on 2026-09-10, and the longest
   comment block in the file turned out to be sixty lines of reasoning for
   the shelf arrangement feature he had removed thirty builds earlier - with
   L.STORAGE_KINDS, L.STORAGE_LABEL and L.SCAR_RANK still sitting under it,
   each referenced exactly once, by its own declaration.

   The existing checks could not see it. One looks for L FUNCTIONS never
   called and these are objects and arrays; the linter cares that a name
   resolves, not that anybody wants it. A removal that takes the functions
   and leaves the data leaves exactly this shape behind, and the comment
   above it is the part that misleads: it reads as live reasoning. */
{
  const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ');
  const dead = [];
  const re = /^L\.([A-Z][A-Z0-9_]{2,})\s*=/gm;
  let m;
  while ((m = re.exec(code))) {
    const n = m[1];
    const uses = (code.match(new RegExp('L\\.' + n + '\\b', 'g')) || []).length;
    /* A NAME THIS CHECKER READS OUT OF THE SOURCE IS NOT DEAD.
       L.NOT_FILTERS exists so the filter check can tell "not a filter"
       from "somebody forgot", and it is read here rather than by the app -
       so the first version of this reported the checker's own contract as
       rot. A checker that flags correct code gets switched off. */
    const readHere = require('fs')
      .readFileSync(__filename, 'utf8').indexOf('L.' + n) >= 0;
    /* AND SOME ARE READ BY NAME AS A STRING. L.REF_GROUPS carries
       { data: 'TASTING' } and the reference screen does L[g.data], so
       L.TASTING is read every time somebody opens Learn - and looking for
       `L.TASTING` finds nothing. Three false-positive classes now: read by
       this checker, read dynamically, and read by a harness. The rule for
       this check is that it reports; it does not drive a deletion on its
       own. */
    const namedAsString = new RegExp("'" + n + "'").test(code);
    /* AND SOME ARE READ ONLY BY A HARNESS, which is a legitimate reader:
       L.LOOKUP_MISS_LIMIT is asserted three times in the suite and used
       nowhere else, and a constant the tests pin is not rot. Fourth and
       last false-positive class. */
    let inTests = false;
    try {
      inTests = require('fs')
        .readFileSync(__dirname + '/killer-bs-test.js', 'utf8')
        .indexOf('L.' + n) >= 0;
    } catch (e) { /* no suite beside us, nothing to learn */ }
    /* AND SOME ARE READ ONLY BY THE ADMIN PAGE, which is a legitimate
       reader exactly as the harness and the nightly jobs are. Fifth and
       last false-positive class: L.INTAKE_EVERY is the intake's interval and
       the intake runs on admin.html since 2026-10-27, so looking for it in
       index.html finds the declaration and nothing else. ADMIN already
       normalises A.L. to L. for the check above. */
    const inAdmin = ADMIN.indexOf('L.' + n) >= 0;
    if (uses <= 1 && !readHere && !namedAsString && !inTests && !inAdmin) {
      dead.push('L.' + n + ' is declared and never read');
    }
  }
  check('no constant is declared and never read', dead);
}

/* TWO DOORS TO ONE ANSWER.

   BZ, after the consistency scan missed this: how did you miss the library
   consistency issue when I asked you to look for consistent things? Fair.
   I scanned for ten pairs I had written down by hand, so the one I had not
   thought of could not be found - a scan that confirms suspicions rather
   than one that looks. And the miss was a bad one: L.libraryAudit LITERALLY
   CALLS L.importAudit on its first line, adds four checks to the result,
   and both were being called from screens. The shelf got five checks and
   the library got nine, for no reason anybody chose.

   The shape, stated so a machine can find it: A returns what B returned,
   and the app calls BOTH. Then there are two ways to ask one question and
   they can drift - which is rule 30d, written after L.mashbill and
   L.mashShape did exactly this.

   THE NARROWING MATTERS. "A calls B" finds 251 pairs, nearly all of them
   helpers - L.shopNorm is called by ninety functions and is nobody's
   second opinion. Requiring B's answer to BECOME A's answer finds 23, and
   with tonight's bug put back, 24. A check that flags 251 correct pairs is
   one somebody switches off.

   A RATCHET, not a wall: the 23 here today are allowed by name, and
   anything new fails the build. Most are legitimate - a wrapper that
   relabels or clamps - but they are listed rather than reasoned about,
   because the point is to catch the NEXT one. */
const TWO_DOORS_OK = [
  /* WHICH GLASS IS DUE, AND THE WHOLE LIST OF THEM. L.lineupSlots is every
     slot a card holds and is what draws the list; L.lineupDue is the one
     that comes next, which is a different question and was being decided in
     two screens at once - the Taste tab and the card on Home - so one could
     offer a glass the other called drunk. It answers with the slot rather
     than only its number because every caller needs both, and getting it
     from the list a second time at each call site is the copy this allowance
     is cheaper than. */
  'lineupDue>lineupSlots',
  /* THE SAME GLASS, ASKED TWO WAYS. lineupScoreKey is the key a glass is
     scored under and lineupScoreWas is the one it USED to be scored
     under - the second builds the pour the OLD way, with the shelf handed
     in, which is the whole difference between them. */
  'lineupScoreWas>scoreWas',
  /* ONE DOOR, ASKED OF A POUR RATHER THAN OF A SEED. seedOwned matches a
     seed against a list somebody hands it; pourMine is what says that list
     is YOUR shelf and that the seed is a log row, whose name may sit in
     `away`. Spelling that out at the row would be the copy. */
  'pourMine>seedOwned',
  /* A SECOND QUESTION, NOT A SECOND ANSWER. L.setState stays the one place
     that writes a bottle's status, and L.setLock asks it to. They are not
     one question: the stage slider asks where a bottle is along sealed to
     open to finished, and the lock asks whether a sealed one is marked do
     not open - which is why the row draws two controls and not four chips.
     setLock adds the rule the stage road has no reason to know, that an
     OPEN bottle cannot be told not to be opened, and then writes through
     the same door rather than touching status itself. */
  'setLock>setState',
  /* IT ASKS THE LIST RATHER THAN RE-DERIVING IT. L.guestList is the one
     place that says which guests exist - named, not stamped off - and
     L.circleGuests keeps the ones a circle names, in that list's order.
     Spelling the "which guests exist" test out beside the circle is exactly
     the copy this check exists to stop, and the screens call guestList
     directly wherever the whole list is wanted. */
  'circleGuests>guestList',
  /* A LAYER, NOT A SECOND ANSWER. L.awayPour stays the one place that
     decides whether a poured bottle is one you own or a name you met
     elsewhere; L.lineupPour asks it and then names the lineup on the entry.
     Spelling that resolution out beside the lineup would be a second copy
     of the rule the away pour already owns, and the screens call awayPour
     directly for a single glass poured out. */
  'lineupPour>awayPour',
  /* THE KEY THE POUR ITSELF WOULD CARRY. A score is shown beside a slot
     BEFORE it is poured and recorded by the pour afterwards, and those two
     must be one value - so the question is asked of the pour rather than
     rebuilt from the slot, which is exactly what would drift. */
  'lineupScoreKey>lineupPour',
  /* A SECOND QUESTION. L.lineupSlots answers what all of them are, which
     the list draws; L.lineupNext answers which one to offer, which is a
     default and not a gate. The screens need both because the next pour is
     a card of its own above a list of twelve. */
  'lineupNext>lineupSlots',
  /* A FALLBACK, NOT A SECOND ANSWER. L.cleanName stays the one place that
     tidies a typed name and L.suggestName the one place that reads a name
     off the Google account; myName is the order in which they are asked,
     which is the whole of its job and the thing four call sites disagreed
     about. Two of them fell back to the account and two did not, so an
     account that had never typed a name published an empty one and every
     screen that names that buddy said "a buddy" instead. Inlining either
     half at a call site is what this check exists to catch. */
  'myName>cleanName',
  'myName>suggestName',
  /* A FILTER, NOT A SECOND ANSWER. L.guestList stays the one place that
     knows which guests are live, and both of these ask it. guestsHere then
     drops the ones who hold a buddy account, because being a buddy is
     strictly more and a person named in both lists is named twice on the
     sheets and twice on the record. The screens call guestList directly in
     two places on purpose: the POUR ladder keeps a buddy sitting in your
     room, since the pour comes out of your bottle and your log is its only
     record. A second liveness rule would still fail this check. */
  'guestsHere>guestList',
  /* A SENTENCE, NOT A SECOND ANSWER. Why the flight guest list is empty is
     two different facts - nobody added yet, or everybody added holding an
     account now - and a host told the first when the second is true goes
     looking for names already entered. It reads both lists to tell them
     apart, which is the whole of its job, and it lives in the engine so the
     row asks one door instead of assembling the rule itself. */
  'guestsHereNone>guestList',
  /* A CALLER, NOT A SECOND ANSWER. L.lookupUrl stays the one place that
     knows how to address the service; giftLookupUrl adds the one thing a
     gift link needs on top - the token, so the service can check the link
     is live and count the call against its daily cap before spending
     anything. Building the address a second way is exactly what would let
     the shopper's path quietly skip the counter (BZ, 2026-10-17). */
  /* THE WHOLE POINT OF THE PAIR. Writing a list out loud was spelled out
     inside L.fieldList while L.andList already did it, four thousand lines
     apart - the copy this check is named for, and it survived because the
     map in front of the join made the two shapes differ. fieldList keeps
     only the job of turning field keys into words. */
  'fieldList>andList',
  /* A CALLER, NOT A SECOND ANSWER. L.sentenceCase stays the one place that
     knows how a sentence starts; sayRefused needs it for the half of its
     answer that opens with the thing the person did. */
  'sayRefused>sentenceCase',
  'giftLookupUrl>lookupUrl',
  /* A LAYER, NOT A SECOND ANSWER. searchLibrary stays the one matcher - the
     shelf's box, the library screen and this all ask it, so none of them can
     give a different answer to one search. addCandidates asks it for a wider
     net and then RANKS for somebody halfway through typing a name: what they
     have typed so far is the strongest thing known about what they mean, so a
     name that starts with it comes before one that merely contains it.
     Alphabetical is right for browsing a library and wrong mid-word. A second
     matcher would still fail this check (2026-09-30). */
  'addCandidates>searchLibrary',
  /* A CALLER, NOT A SECOND ANSWER. A whisky nobody owns is asked about the
     same way as one on the shelf - L.bottleAsk measures it - and
     L.prospectAsk only hands it the prospect's context and marks the ask as
     one. A second way of measuring a bottle against the shelf would still
     fail this check. */
  'prospectAsk>bottleAsk',
  /* A CALLER, NOT A SECOND ANSWER. The flights line says where the whole
     programme stands - what is pourable tonight, what waits on one bottle -
     by asking L.flightReady about each flight, which stays the single door
     for whether a flight can be poured. The cards ask it directly for one
     flight; this asks it for all of them and writes a sentence. */
  'flightsLine>flightReady',
  /* A CALLER, NOT A SECOND ANSWER. L.roomNotes asks L.pourable whether a
     bottle both shelves own is open on both — so it QUOTES the single
     door rather than deciding openness itself. Named specifically, so a
     second way of deciding pourable would still fail this check. */
  'roomNotes>pourable',
  /* A CALLER, NOT A SECOND ANSWER. An empty reply that carries a service
     error IS a failure, so lookupEmptySay hands that case to
     lookupFailSay rather than wording it again. Named specifically, so a
     second way of phrasing a failure would still fail this check. */
  'lookupEmptySay>lookupFailSay',
  /* ONE SOURCE, TWO READERS. The audit names the release a bottle's name
     implies, and the suggestion offers to set it - both by asking
     L.guessScar, which is the single door. Rule 30d is about two
     functions DECIDING one fact from different evidence; these decide
     nothing, they quote. If a second way of reading a release ever
     appears, that is the thing to catch, and this entry does not hide
     it: it names guessScar specifically. */
  /* libraryAudit no longer reads guessScar itself: the five per-row
     findings it shared with the intake are L.rowFaults now, and that is
     the only caller. The suggestion still quotes the same single door. */
  'rowFaults>guessScar',
  /* THE ADVICE IS THE FIX, READ ALOUD. auditSuggestion used to work out the
     release and the proof-in-the-name itself, beside auditFix doing the same
     to offer its button - two readings of one finding. It now asks the fix
     and says what the button would do. Named specifically, so a sentence
     that works a finding out on its own again is still caught. */
  'auditSuggestion>auditFix',
  /* CALLERS THAT NARROW A DOOR. alreadyNamed asks libKeysNamed which keys
     hold a name and hands back the first entry; offerSig asks contribSig to
     sign an offer with its bookkeeping taken off. Neither decides the thing
     its door decides. */
  'alreadyNamed>libKeysNamed', 'offerSig>contribSig',
  /* A CALLER, NOT A SECOND ANSWER - and it did not use to be either. The
     body of libKeysNamed was COPIED into resolveLibKey eleven lines below
     it, which this check could not see: it finds duplicated call graphs,
     not duplicated expressions. Asking instead of copying is what turned
     it into a pair anybody can review, and naming libKeysNamed here leaves
     the check able to catch a genuinely second way of finding an entry by
     name. */
  'resolveLibKey>libKeysNamed',
  /* DIFFERENT QUESTIONS, one wrapping the other. L.fillSnap answers
     "what notch is this number", which the slider asks of a raw drag
     position. L.fillOf answers "what is this BOTTLE's level", which
     includes deciding that an unset one is full, and it asks fillSnap to
     finish the job. A screen calling both is a screen doing two things,
     not two answers to one question. */
  'fillOf>fillSnap',
  'ownedCount>myBottles', 'pourGlasses>reelMatches', 'viewFor>clampView',
  'zoomAbout>clampView', 'shopIsNewBottle>shopNorm',
  'parseDelimited>parseCSV', 'placeLine>titleCase', 'recap>lookupDaysSince',
  'awayPour>logEntry', 'contribSig>syncSig', 'axisLabel>titleCase',
  'addPour>relabel', 'removePour>relabel', 'movePour>relabel',
  'sortByProof>relabel', 'readFailSays>isNetworkFail',
  'shelfTodo>enhanceQueue',
  /* The two note queues ask one builder now; pourable is its to ask. */
  'lookupQueue>pourable', 'typedName>tidyName', 'suggestName>cleanName',
  'lookupAllowed>lookupTally',
  /* THE SAME QUESTION, ASKED AGAIN WITH MORE TO GO ON - which is the whole
     point of it. L.intakeSettle does not judge an offer; it takes what the
     search came back with, puts it on the row, and hands the row to
     L.intakeVerdict, which is the single door. A second way of deciding an
     offer's fate is exactly what this check should still catch, and naming
     intakeVerdict specifically leaves it able to. */
  'intakeSettle>intakeVerdict',
  /* And the budget asks the day's allowance how much of it is left, the
     same way lookupAllowed asks lookupTally above. */
  'intakeBudgetLeft>lookupTally', 'intakeBudgetLeft>intakeSpent',
  'countIntake>intakeSpent',
  /* resolveLibKey ASKS libKey and then checks the answer against the
     library, which is the point of it: a key worked out from a name can
     point at a node that is not there, and a delete against a node that is
     not there succeeds silently. The check is right that one calls the
     other; they do not answer the same question. Caught by the check added
     the same night, on its author, which is the best sort of proof. */
  'resolveLibKey>libKey',
  /* L.readBottle DECIDES, L.newBottle BUILDS. The question readBottle answers
     is what a bottle read off a photograph is - open, with the level the camera
     saw - and it hands that answer to newBottle the way every other caller
     hands its own status in. newBottle is called from five other places with
     five different statuses, none of them this decision, so this is a ruling in
     front of a constructor rather than a second door to it. The same shape as
     resolveLibKey>libKey above. */
  'readBottle>newBottle',
  /* L.guestPeople MAPS what L.guestList returned - it answers "what can be
     done with each of them", which is a different question from "who is on
     the list", and the list is simply where it starts. The check reads the
     `return L.guestList(` and cannot see the `.map` that follows it; writing
     it through a variable does not help, since the flow branch matches
     `return rows.map(` just as readily. Named rather than dodged. */
  'guestPeople>guestList'
];
{
  const cut = src.indexOf('STATE + RENDER');
  const engineSrc = src.slice(0, cut).replace(/\/\*[\s\S]*?\*\//g, ' ');
  const appSrc = src.slice(cut).replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ');
  const bodies = fnBodies(engineSrc,
    /^L\.([a-z][A-Za-z0-9]*)\s*=\s*function/gm);
  const fns = Object.keys(bodies);
  const inApp = n =>
    (appSrc.match(new RegExp('L\\.' + n + '\\(', 'g')) || []).length;
  const twin = [];
  fns.forEach(a2 => fns.forEach(b2 => {
    if (a2 === b2) return;
    const body = bodies[a2];
    if (body.indexOf('L.' + b2 + '(') < 0) return;
    if (!inApp(a2) || !inApp(b2)) return;
    const direct = handsBack(body, b2);
    let flows = false;
    const asg = new RegExp('(?:const|let|var)\\s+(\\w+)\\s*=\\s*L\\.'
      + b2 + '\\(', 'g');
    let am; while ((am = asg.exec(body))) {
      if (new RegExp('return\\s+' + am[1] + '\\b').test(body)) flows = true;
    }
    if (!direct && !flows) return;
    const pair = a2 + '>' + b2;
    if (TWO_DOORS_OK.indexOf(pair) >= 0) return;
    twin.push('L.' + a2 + ' returns what L.' + b2 + ' returned, and the '
      + 'screens call both \u2014 two ways to ask one question');
  }));
  check('no two functions answer one question for the screens', twin);

  /* And the allowed list cannot rot: a pair that no longer exists must
     come off it, or the list quietly stops meaning anything. */
  const stale = TWO_DOORS_OK.filter(p2 => {
    const ab = p2.split('>');
    return !bodies[ab[0]] || bodies[ab[0]].indexOf('L.' + ab[1] + '(') < 0;
  }).map(p2 => p2 + ' is allowed and no longer happens');
  check('the two-doors allowance has no stale entries', stale);

  /* AND THE FAULT CLASS OF 2026-10-02, on the whole file: nothing may ask
     what the library does NOT hold without something making sure it has
     been read. */
  unreadLibrary(src, check);
}

/* NOTHING ASKS WHAT THE LIBRARY LACKS WITHOUT READING IT FIRST.

   Four faults in one day had this one shape (2026-10-02), each of them a
   confidently wrong report BZ had to catch: 115 forwarding addresses called dead
   against an empty library, duplicate pairs judged before the brand registry
   arrived, a scan drawn on a cache a merge had just nulled, and - found by
   sweeping for it - every bottle on the shelf offered for publication and every
   row of a CSV import written as a new entry.

   THE DANGEROUS QUESTIONS ARE THE ONES WHOSE ANSWER GROWS when the read is
   missing: what the library does NOT hold. A function that lists or fills
   shrinks to nothing by itself and needs no guard, which is why this names the
   askers rather than every reader. */
function unreadLibrary(src, check) {
  const ASKS = ['pendingForLibrary', 'notInLibrary', 'strandedBottles',
    'deadForwards', 'libraryImportPlan'];
  /* Any of the ways a caller can refuse, or wait, before asking. */
  const GUARDED = /libraryIsRead|needsLibraryFirst|withLibrary|!LIB\.products|Object\.keys\(LIB\.products\)\.length|is not read yet/;
  const lines = src.split('\n');
  const bad = [];
  lines.forEach((line, i) => {
    const m = line.match(/L\.([A-Za-z0-9_]+)\(/);
    if (!m || ASKS.indexOf(m[1]) < 0) return;
    if (!/LIB\.(products|graves)/.test(line)) return;
    /* The guard may be anywhere in the ten lines above the call. */
    const near = lines.slice(Math.max(0, i - 10), i + 1).join('\n');
    if (GUARDED.test(near)) return;
    bad.push('line ' + (i + 1) + ': L.' + m[1] + ' is asked what the library '
      + 'does not hold, without anything making sure it has been read');
  });
  check('nothing asks what the library lacks before reading it', bad);
}

/* NO RULE IS WRITTEN OUT TWICE.

   The check above finds one function CALLING another and handing back its
   answer. It cannot see one function COPYING another - the same predicate
   typed out again - because there is no call to find. That is how four
   second answers were added to this file in one day with every check green,
   and how twenty-one engine functions came to spell out "these two names
   are one bottle" for themselves (BZ, 2026-09-16: "More different things
   doing the same thing. Rules were not followed very well").

   HOW. Every engine function is reduced to its shape: comments gone,
   strings and numbers made alike, every local name made alike, and the
   iterators that ask "is there one" (some, find, filter) made alike. Only
   the L. calls keep their names, because those are the part that makes two
   lines the SAME rule rather than similar code. A run of COPY_WINDOW tokens
   that appears in two functions, and holds at least one L. call and one
   comparison, is a rule written twice.

   Proven red before trusting it: on its first run it found sixteen groups,
   all of them real but one. */
const SCREEN_COPY_WINDOW = 14;
const SCREEN_COPIES_OK = [
  /* CALLERS OF ONE DOOR, each asking it the same question and branching on
     the answer. None of these decides the thing itself. */
  // Two different engine questions (L.tastingForGuest, L.readShelfQuestion)
  // that both take the shelf and give up on no answer. Shape, not a rule.
  'fbReadTastings + renderShopAsk',
  /* contribFillFirst + libraryFillRun and libraryFillRun + spendLookups
     both went to admin.html on 2026-10-27 with the intake and the fill, and
     are allowed there instead - see ADMIN_COPIES_OK below. */
  // Both sync paths and the push ask L.resetSide which side replaced a list.
  'fbLoadAfterWipeCheck + fbOnRemote + fbPush',
  // Four screens ask the engine of the shelf and draw if it answers anything.
  // shelfToolsItself joined them on 2026-10-03, asking L.shelfFaults the same way:
  // the shape is "ask the engine, draw if there is something", which is what a
  // screen is FOR - not a rule stated twice. Each asks a different door.
  /* The flight sheet became two pickers on 2026-10-18 and no longer shares
     a shape with these, so its three entries went. What is left is the pair
     that was always inside the trio. */
  /* showLessons dropped its unbuilt-shapes list on 2026-10-19 and no
     longer shares a shape with either of these. */
  /* TWO PRESSES NOW, not three: libraryFillStart went to admin.html on
     2026-10-27 and the other two still refuse with the one no-service
     sentence. The shape is "no address, say the shared sentence, stop" -
     one door being used, not a rule copied. */
  'labelCapture + pickShelfPhotos',
  // The service answers, and L.parseLookup reads it.
  'productForm + shopAnswer',
  /* What the shelf and the wishlist say about a bottle, asked of the engine.
     The away half moved out of renderAway into askAfterAway when the Out
     screen stopped writing its own pour and started going through the gate
     every other pour control uses. */
  'askAfterPour + readShelf', 'askAfterPour + renderShopQuestion',
  // A name looked up in this device's catalog first.
  'renderAway + shopAnswer',
  // The shelf counts, asked once each.
  'renderShelf + renderShelfFilters'
];

const COPY_WINDOW = 12;
const COPIES_OK = [
  /* ONE DOOR, DIFFERENT QUESTIONS. What a pour is (pourKind) decides how
     each of these answers - what to call it, what proof to place it at.
     They quote the door; neither decides the kind. pourAvailable asked the
     same way until 2026-10-06, when its wish branch learned to ask the
     shelf and its shape stopped matching theirs. */
  'pourAvailable + pourLabel + pourProof',
  /* AND THE PAIR THAT IS LEFT at the other width, since pourAvailable's
     wish branch learned to ask the shelf (2026-10-06). Same exception. */
  'pourLabel + pourProof',
  /* WRITING A GRAVE AND FOLLOWING ONE (2026-11-01). Both ask L.mergedInto
     and then compare its answer to the key they started with, which is the
     same four tokens; what they do with it is opposite. buryKey is recording
     a merge and uses the answer to refuse a CYCLE — it will not point a
     survivor at something already buried. carryCustomToGraves is reading an
     existing merge and uses the answer to decide whether a private copy
     stays where it is, moves, or goes. Neither decides what a grave means;
     both quote the door that does. */
  'buryKey + carryCustomToGraves'
];
/* WHERE A FUNCTION BODY ENDS, by matching braces rather than by looking for
   the first `};` at the start of a line. Four checks cut bodies that way -
   the two-doors check and the three copy checks - and a function written out
   whole on ONE line does not end that way, so it swallowed every function
   after it until one did: measured on this engine, 7 of 1321 bodies were
   invisible and the longest body read 101,610 characters where the real one
   is 19,158. A swallowed neighbour is both a pair reported that nobody
   wrote and a pair hidden that somebody did.

   STRINGS, LINE COMMENTS AND REGEX LITERALS ARE SKIPPED, because a brace or
   a quote inside any of them is not code. Telling a regex from a division
   needs the token before it: after a value a slash divides, and after `(`
   `,` `=` `:` `[` `!` `&` `|` `?` `{` `;` `+` `>` or a keyword it opens a
   pattern. Each of those was added because a real function here broke
   without it - escHtml replaces /'/g, csvCell returns /[",\n\r]/.test(t),
   and templateCSV opens a line with /[",]/ straight after an arrow.

   Answers the body text of every function a pattern declares, keyed by
   name. */
/* DOES THIS FUNCTION HAND BACK THAT ONE'S ANSWER, or merely start a return
   with it? `return L.door(x)` is one door quoting another; `return L.isOwned(b)
   && !L.isOpen(b) && !L.isKeeper(b)` is a rule of its own that happens to
   open with a call, and reading the two alike is how this check came to
   report pairs nobody wrote. Matching on the text alone cannot tell them
   apart, so the call's own brackets are walked and what follows is read: a
   semicolon means the answer was handed back, anything else means the
   function went on to do something with it.

   Answers whether a function returns another's answer unchanged. */
function handsBack(body, name) {
  const re = new RegExp('return\\s+L\\.' + name + '\\s*\\(', 'g');
  let m;
  while ((m = re.exec(body))) {
    let i = body.indexOf('(', m.index + 7);
    let depth = 0;
    for (; i < body.length; i++) {
      const c = body[i];
      if (c === '\\') { i++; continue; }
      if (c === '"' || c === "'" || c === '`') {
        const q = c;
        for (i++; i < body.length; i++) {
          if (body[i] === '\\') { i++; continue; }
          if (body[i] === q) break;
        }
        continue;
      }
      if (c === '(') depth++;
      else if (c === ')' && !--depth) break;
    }
    if (/^\s*;/.test(body.slice(i + 1))) return true;
  }
  return false;
}

function fnBodies(text, declRe) {
  const out = {};
  const re = new RegExp(declRe.source, declRe.flags.replace('g', '') + 'g');
  const opens = /[(,=:[!&|?{;+>]\s*$/;
  const words =
    /(^|[^.\w])(return|typeof|case|new|throw|delete|void|yield|await|in|of|do|else)\s*$/;
  let m;
  while ((m = re.exec(text))) {
    let i = text.indexOf('{', m.index);
    if (i < 0) continue;
    let depth = 0;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '\\') { i++; continue; }
      if (c === '/' && text[i + 1] === '/') {
        const nl = text.indexOf('\n', i);
        if (nl < 0) { i = text.length; break; }
        i = nl; continue;
      }
      // A BLOCK COMMENT IS SKIPPED WHOLE, and this is not optional: the copy
      // checks hand over the source with its comments still in it, so one
      // apostrophe in a sentence of prose opens a string and the walk runs
      // past the end of the function. Measured when it was missing - eleven
      // engine functions reported as copies of each other, every window
      // reaching into a neighbour.
      if (c === '/' && text[i + 1] === '*') {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) { i = text.length; break; }
        i = end + 1; continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        const q = c;
        for (i++; i < text.length; i++) {
          if (text[i] === '\\') { i++; continue; }
          if (text[i] === q) break;
        }
        continue;
      }
      if (c === '/') {
        const before = text.slice(Math.max(0, i - 18), i);
        if (opens.test(before) || words.test(before)) {
          let cls = false;
          for (i++; i < text.length; i++) {
            if (text[i] === '\\') { i++; continue; }
            if (text[i] === '[') cls = true;
            else if (text[i] === ']') cls = false;
            else if (text[i] === '\n') break;
            else if (text[i] === '/' && !cls) break;
          }
          continue;
        }
      }
      if (c === '{') depth++;
      else if (c === '}' && !--depth) {
        out[m[1]] = text.slice(m.index, i + 1);
        break;
      }
    }
  }
  return out;
}

/* THE SHAPE OF CODE, for finding the same rule written twice. Comments
   gone, strings and numbers made alike, local names made alike, the "is
   there one" iterators made alike - and the names that make two lines the
   SAME rule kept: engine calls, and the app's state roots. Shared by both
   copy checks below, so the checks are not themselves written twice. */
function copyGroups(text, fnRe, width, counts) {
  const KEY = new Set(['if', 'return', 'const', 'let', 'function', 'true',
    'false', 'null', 'undefined', 'typeof', 'new', 'else', 'for', 'of', 'in',
    'Object', 'String', 'Number', 'Math', 'Array', 'JSON', 'await', 'async']);
  const shape = body => {
    const code = body.replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ');
    const re = /L\.[A-Za-z0-9_]+|\.[A-Za-z_][A-Za-z0-9_]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\d+(?:\.\d+)?|[A-Za-z_$][A-Za-z0-9_$]*|===|!==|=>|&&|\|\||[<>]=?|[-+*/%!=?:;,(){}\[\]]/g;
    const out = [];
    let tk;
    while ((tk = re.exec(code))) {
      let x = tk[0];
      if (/^['"`]/.test(x)) x = 'S';
      else if (/^\d/.test(x)) x = 'N';
      else if (/^L\./.test(x)) { /* an engine call keeps its name */ }
      else if (/^(S|LIB|FB|firebase)$/.test(x)) { /* so does app state */ }
      else if (/^[A-Za-z_$]/.test(x) && !KEY.has(x)) x = 'id';
      if (x === '.some' || x === '.find' || x === '.filter') x = '.ITER';
      out.push(x);
    }
    return out;
  };
  const where = {};
  const bodies = fnBodies(text, fnRe);
  Object.keys(bodies).forEach(name => {
    const whole = bodies[name];
    // The declaration itself is not the rule: every function here opens with
    // the same half-dozen tokens, so shaping it would group functions by
    // their signature rather than by what they decide.
    const tk = shape(whole.slice(whole.indexOf('{') + 1, whole.lastIndexOf('}')));
    for (let i = 0; i + width <= tk.length; i++) {
      const w = tk.slice(i, i + width);
      if (!counts(w)) continue;
      (where[w.join(' ')] = where[w.join(' ')] || new Set()).add(name);
    }
  });
  const groups = {};
  Object.keys(where).forEach(k => {
    const names = [...where[k]].sort();
    if (names.length < 2) return;
    const g = names.join(' + ');
    if (!groups[g]) groups[g] = k;
  });
  return groups;
}

{
  const cut = src.indexOf('STATE + RENDER');
  const engineGroups = copyGroups(src.slice(0, cut),
    /^L\.([A-Za-z0-9_]+)\s*=\s*function\s*\([^)]*\)\s*\{/gm,
    COPY_WINDOW,
    w => w.some(x => x.indexOf('L.') === 0)
      && w.some(x => x === '===' || x === '!==' || x === '<' || x === '>'));
  const copies = Object.keys(engineGroups).sort()
    .filter(g => COPIES_OK.indexOf(g) < 0)
    .map(g => g + ' write out one rule twice: ' + engineGroups[g].slice(0, 90));
  check('no rule is written out twice in the engine', copies);
  const staleCopies = COPIES_OK.filter(g => !engineGroups[g])
    .map(g => g + ' is allowed and no longer happens');
  check('the copies allowance has no stale entries', staleCopies);

  /* AND THE SCREENS, which is where most of today's copies were. BZ,
     2026-09-16: "Are you confident that all duplicate/similar functions have
     been consolidated?" Not while half the file went unscanned. The screens
     are mostly layout - "append a line with this text" is the same shape in
     three hundred places and means nothing - so a window only counts when it
     DECIDES something (a comparison or an if), reads the engine or the app's
     state at least twice, and is not DOM furniture. On its first run that
     found twenty-two groups: the lookup limit checked seven ways with four
     wordings, the no-service sentence seven ways, a publish path that
     silently failed for everybody but an admin, a scan fix that never
     reached other devices from one of its two screens. What is allowed
     below are callers of one engine function, which is a door being used,
     not a rule being copied. */
  const DOM = ['.appendChild', '.textContent', '.className', '.style',
    '.querySelector', '.querySelectorAll', '.onclick', '.dataset',
    '.marginTop', '.disabled', '.innerHTML', '.type', '.placeholder',
    '.value'];
  /* WHAT COUNTS AS A RULE IN A SCREEN, named once because two files of
     screens are checked with it now (2026-10-27) and a predicate written
     twice would drift - which is the fault this whole check is for. */
  const screenCopyRule = w => {
    const decides = w.some(x =>
      ['===', '!==', '<', '>', '<=', '>=', 'if'].indexOf(x) >= 0);
    const dom = w.filter(x => DOM.indexOf(x) >= 0).length;
    const reads = w.filter(x => x.indexOf('L.') === 0).length
      + w.filter((x, j) => (x === 'S' || x === 'LIB')
        && /^\./.test(w[j + 1] || '')).length;
    return decides && dom <= 1 && reads >= 2;
  };
  const screenGroups = copyGroups(
    src.slice(cut, src.lastIndexOf('</script>')),
    /^(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*\{/gm,
    SCREEN_COPY_WINDOW, screenCopyRule);
  const screenCopies = Object.keys(screenGroups).sort()
    .filter(g => SCREEN_COPIES_OK.indexOf(g) < 0)
    .map(g => g + ' decide one thing the same way twice: '
      + screenGroups[g].slice(0, 90));
  check('no rule is written out twice in the screens', screenCopies);
  const staleScreen = SCREEN_COPIES_OK.filter(g => !screenGroups[g])
    .map(g => g + ' is allowed and no longer happens');
  check('the screen copies allowance has no stale entries', staleScreen);

  /* AND THE ADMIN PAGE, which is three thousand lines of screens that
     nothing checked for copies until 2026-10-27. BZ's original question was
     "are you confident all duplicate/similar functions have been
     consolidated?", and the answer was no while half the file went
     unscanned; the admin split made that true again of a different file.

     ITS OWN BODY, not appended to index.html's. Twenty-two names exist in
     both files - the small shell (toast, openModal, buttonWorking), the
     library cache (withLibrary, libNow, refBrands) - and a function is not
     a copy of itself. Comparing across the two would report those instead
     of a rule written twice inside one of them, which is what this check is
     for. Whether those twenty-two should be shared at all is a real
     question and a separate one: index.html is one file with no build step,
     on purpose. */
  /* ONE ENTRY, and it is the one index.html allowed until both halves of it
     moved here on 2026-10-27: the intake's fill and the library fill each
     STOP at the day's lookup limit without spending it. That is the limit
     being asked, not a copy of the one place that counts it - adminService
     is the only thing on this page that spends.

     Measured, not guessed. Three groups were guessed into this list first
     and the stale-entry check named all three, which is the allowance
     mechanism working in the direction nobody expects: it refuses an excuse
     for something that is not happening. Nothing new may join it without
     its reason (rule 28a). */
  const ADMIN_COPIES_OK = ['contribFillFirst + libraryFillRun'];
  const adminFile = __dirname + '/admin.html';
  if (fs.existsSync(adminFile)) {
    const at = fs.readFileSync(adminFile, 'utf8');
    /* NORMALISED FIRST, or this check cannot see this file. copyGroups keeps
       an engine call's name by matching /L\.name/, and here the engine is
       A.L: the tokeniser takes `A` as an id, then `.L`, then `.name`, throws
       the name away, and every window reads as zero engine calls - so the
       predicate below is never true and the check passes whatever the file
       holds. A mutant proved exactly that before this line existed.

       A.L. -> L. and A. -> S. is the same normalisation ADMIN does further
       up, for the same reason: one counting rule serving every caller. */
    const body = at.slice(at.indexOf('<script>') + 8, at.lastIndexOf('</script>'))
      .split('A.L.').join('L.')
      .split('A.').join('S.');
    /* AND index.html's OWN PREDICATE, not a second copy of it. A copy check
       written out twice would be a poor joke, and the two would drift. */
    const adminGroups = copyGroups(body,
      /^(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*\{/gm,
      SCREEN_COPY_WINDOW, screenCopyRule);
    const adminCopies = Object.keys(adminGroups).sort()
      .filter(g => ADMIN_COPIES_OK.indexOf(g) < 0)
      .map(g => g + ' decide one thing the same way twice: '
        + adminGroups[g].slice(0, 90));
    check('no rule is written out twice on the admin page', adminCopies);
    const staleAdmin = ADMIN_COPIES_OK.filter(g => !adminGroups[g])
      .map(g => g + ' is allowed and no longer happens');
    check('the admin copies allowance has no stale entries', staleAdmin);
  }
}

/* NO BUTTON IS DISABLED BY DATA THE SCREEN HAS NOT FETCHED.

   BZ: the inconsistency scan button does not seem to do anything. Then, an
   hour later: why can't I export the library? Same fault, twice, and I
   fixed the first and walked past its neighbour sitting four lines away.

   Both read `!libCount` at RENDER time, and libCount comes from
   LIB.products, which is empty until somebody has opened the library. So
   on a fresh open both buttons were dead - and looked live, because this
   stylesheet had one :disabled rule in it and that was for .glass.

   A button that can fetch its own data has no business refusing to. */
{
  const dead = [];
  /* COMMENTS STRIPPED FIRST. The first version of this check fired on the
     clean file, because the comments ABOVE both fixes quote the line they
     replaced - so it reported the explanation as the offence. Third time
     tonight a source check has read prose as code, and the same one-line
     lesson every time. */
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, m2 =>
    m2.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, ' ');
  const re = /(\w+)\.disabled\s*=\s*!(\w*[Ll]ib\w*)/g;
  let dm;
  while ((dm = re.exec(codeOnly))) {
    const line = codeOnly.slice(0, dm.index).split('\n').length;
    dead.push('index.html:' + line + '  ' + dm[1]
      + ' is disabled by ' + dm[2] + ', which is empty until the library '
      + 'has been read');
  }
  check('no button is disabled by data the screen has not fetched', dead);
}

/* ONE HOUSE TEST, NOT FOUR.

   BZ's bottle screen said "This is your only bottle from Angel's Envy"
   above "Pour it against Angel's Envy Bourbon Madeira Cask Finish. Same
   house, same strength." He owns many. A label read had stored ANGELS
   ENVY beside Angel's Envy, and FOUR functions were asking whether two
   whiskies come from the same house - one through L.houseSame and three
   by comparing raw strings.

   It was found and fixed once, in bottleContext, and the other three were
   walked past. The worst of them fed the SERVICE, which wrote a true
   sentence from false facts and stored it, so the prose stayed wrong
   after the shelf changed.

   Rule 30d: two functions must not answer one question from different
   evidence. Nothing in the suite could see it - each was correct on its
   own - so it is a text check, which would have caught it in a second. */
{
  const raw = [];
  const code = src.replace(/\/\*[\s\S]*?\*\//g, m2 =>
    m2.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, ' ');
  /* ANY comparison of a distillery, not just dist against dist. The
     first version of this matched only `x.dist === y.dist` and passed
     while five more sites compared a distillery to a plain value -
     `p.dist === d`, `x.dist === h.value` - which is the same fault
     wearing different clothes. */
  const re = /\.dist\s*===\s*[^;)\n]+/g;
  let dm;
  while ((dm = re.exec(code))) {
    const line = code.slice(0, dm.index).split('\n').length;
    raw.push('index.html:' + line + '  ' + dm[0]
      + ' \u2014 use L.houseSame, or ANGELS ENVY and Angel\'s Envy are '
      + 'two houses');
  }
  check('one house test, not four', raw);
}

check('every axis has a search phrase',
  axisIds.filter(id => askBlock.indexOf(id + ':') < 0));

/* 5. Every state key initialised in the default shelf is either synced or
      deliberately local. A key nobody listed is a key that silently does
      not follow the account — which is how libLedger and tastingsSeen
      were per-device. */
const defBlock = src.slice(src.indexOf('refGroup:'), src.indexOf('refGroup:') + 2600);
const stateKeys = (defBlock.match(/^\s{10,14}([a-zA-Z][a-zA-Z0-9_]*):/gm) || [])
  .map(m => m.trim().replace(':', ''));
/* To the closing bracket, not a fixed 700 characters. Comments inside the
   list pushed bottleSaid past the window and the check reported a synced
   key as unsynced — a check that reads a fixed slice of a file it does not
   control will eventually be wrong about it. */
const syncBlock = src.slice(src.indexOf('L.SYNC_KEYS'),
  src.indexOf('];', src.indexOf('L.SYNC_KEYS')));
/* Deliberately per-device: screen state, the sync bookkeeping itself, and
   the spend meter, which is a guard on THIS device rather than a fact
   about the account. */
const LOCAL_ON_PURPOSE = ['filters', 'fflt', 'shop', 'shopMode', 'shopDim',
  'lastList', 'updated', 'pushedAt', 'lookupTally', 'axisTurn', 'base',
  /* What the offered-library queue has spent vetting today. Per device for
     exactly the reason lookupTally is (BZ: "I think we need to keep the
     allowances separate") - it is drawn from that same per-device
     allowance, so a shared count would be an allowance with two meanings.
     The BUDGET it stops at is a preference and does sync. */
  'intakeTally',
  'lookupUrl', 'lookupMine', 'libLedgerAt', 'reelState', 'seenTips',
  'installDismissed',
  /* 'log' was here and is not any more: BZ asked for one user and one
     log, so it follows the account and merges. */
  /* When THIS device last opened the shelf tools. Per-device on purpose:
     the dot is about what somebody sitting here has looked at, and a
     desktop clearing it should not clear the phone's. */
  'toolsSeen',
  'offerText', 'barSort', 'reels', 'held',
  /* Which account-wide replacements THIS device has applied (L.resetSide).
     Synced, it would tell every device it had applied what only one had. */
  'resetSeen'];
check('every stored key is synced or marked local on purpose',
  stateKeys.filter(k => syncBlock.indexOf("'" + k + "'") < 0
    && LOCAL_ON_PURPOSE.indexOf(k) < 0));

/* 6. Anything L.SYNC_MERGE declares must actually be in L.SYNC_KEYS, or
      the declaration is a comment. libLedger sat like that for weeks. */
/* To the CLOSING BRACKET, the way the merge check further down reads it.
   This took the first 500 characters, and the declaration passed 1,300 once
   its comments grew: the seven keys from 'tastingsSeen' on were never
   looked at, and the check stayed green - the fault check 7 below
   describes, a truncating reader under-reporting. A declaration it cannot
   find fails, rather than passing with nothing to compare. */
const mergeBlock = (src.match(/L\.SYNC_MERGE = \[([\s\S]*?)\];/) || [])[1];
const mergeKeys = ((mergeBlock || '').match(/'([a-zA-Z]+)'/g) || [])
  .map(m => m.replace(/'/g, ''));
check('every mergeable key is actually synced',
  mergeBlock === undefined ? ['L.SYNC_MERGE = [ ... ]; is not in index.html']
    : mergeKeys.filter(k => syncBlock.indexOf("'" + k + "'") < 0));

/* 7. Three lists must agree: the state defaults, what is written to this
      device (KEYS), and what follows the account (L.SYNC_KEYS). A key in
      the defaults and not in KEYS does not survive a reload — which is
      how six keys added in one day were living in memory only, including
      the record of which tastings had already been applied. */
/* To the CLOSING BRACKET, not a fixed number of characters. This read the
   first 900 characters of the declaration, so the list silently lost its
   last entries the moment a comment inside it grew - which is exactly what
   happened when lookupMine was added, and it reported the two keys that
   fell off the end as unsaved rather than reporting itself. A truncating
   reader fails by under-reporting, which is the worst way for a check to
   fail: green while blind. */
const keysBlock = src.slice(src.indexOf('const KEYS = ['),
  src.indexOf('];', src.indexOf('const KEYS = [')));
check('every stored key survives a reload',
  stateKeys.filter(k => keysBlock.indexOf("'" + k + "'") < 0
    && ['filters', 'fflt', 'shop', 'shopMode', 'shopDim', 'lastList',
        'base', 'reels', 'held', 'offerText', 'reelState', 'seenTips',
        'installDismissed', 'libLedgerAt'].indexOf(k) < 0));

/* 8. And anything that follows the account must be written down first. */
check('everything synced is also saved locally',
  (syncBlock.match(/'([a-zA-Z]+)'/g) || []).map(m => m.replace(/'/g, ''))
    .filter(k => keysBlock.indexOf("'" + k + "'") < 0));

/* 11. Two functions with the SAME NAME. The later definition silently
       replaces the earlier one and the app calls the wrong body — which is
       exactly what broke the browser walk when a split reused the name
       shopBottleView, and it cost a revert and two two-minute runs to
       find. JavaScript does not complain, so something has to. */
const names = (src.match(/^function (\w+)\(/gm) || [])
  .map(m => m.match(/^function (\w+)/)[1]);
const seen = {}, dupes = [];
names.forEach(n => {
  if (seen[n]) { if (dupes.indexOf(n) < 0) dupes.push(n); }
  seen[n] = 1;
});
check('no two functions share a name', dupes);

/* 12. And the same for L, where a collision would silently replace a
       tested helper with an untested one. */
const lNames = (src.match(/^L\.(\w+) = function/gm) || [])
  .map(m => m.match(/^L\.(\w+)/)[1]);
const lSeen = {}, lDupes = [];
lNames.forEach(n => {
  if (lSeen[n]) { if (lDupes.indexOf(n) < 0) lDupes.push(n); }
  lSeen[n] = 1;
});
check('no two L helpers share a name', lDupes);

/* 13. An id emitted by a function that runs many times per page must be
       unique. Every glass emitted id="cg", so a payline of three had the
       same id three times and url(#cg) resolved to whichever came first —
       the fill on every glass after it depended on one it did not own. */
const svgIds = (src.match(/<(?:clipPath|linearGradient|mask|filter) id="([^"]+)"/g) || [])
  .map(m => m.match(/id="([^"]+)"/)[1])
  .filter(id => !/'\s*\+|\+\s*/.test(id));   // built ids are fine
/* A DECLARATION, NOT THE WORD. This looked backwards for the string
   'function ' and found it in the changelog header at the top of the file -
   "readable by the one function that reads them" - so an id in static markup
   2,600 lines below was reported as emitted by a repeated drawing, and the
   audit failed on a sentence. A check that fires on prose is a check nobody
   trusts (v2.5.47). */
check('no fixed svg id is emitted by a repeated drawing',
  svgIds.filter(id => {
    const i = src.indexOf('id="' + id + '"');
    const before = src.slice(0, i);
    let fn = -1, m;
    const DECL = /function\s+\w+\s*\(|function\s*\(/g;
    while ((m = DECL.exec(before))) fn = m.index;
    // inside a function that returns markup: it will run more than once
    return fn > 0 && src.slice(fn, i).indexOf('return') >= 0;
  }));

/* 14. Every stored key needs a DEFAULT of the right shape.

       load() compares a stored value against the shape of S[k], so a key
       in KEYS with no entry in S is discarded as corrupt on every single
       load. That is not cosmetic: a discarded key forces "remote wins",
       so the account silently takes the device — and the only sign is a
       toast saying some local data would not read.

       bottleSaid shipped like that and cost a sync before BZ's log
       caught it. */
{
  const km = src.match(/const KEYS = \[([\s\S]*?)\];/);
  const sm = src.match(/const S = \{([\s\S]*?)\n\};/);
  const keys = km ? [...km[1].matchAll(/'([a-zA-Z]+)'/g)].map(m => m[1]) : [];
  const defaults = sm ? sm[1] : '';
  check('every stored key has a default in S',
    keys.filter(k => !new RegExp('\\b' + k + ':').test(defaults)));
}

/* 15. US spelling on screen.

       BZ: it better not use UK english. Screen literals only — the data
       keys stay as they are, because 'colour' is a field name on 325
       catalog entries and renaming it would break every one of them.
       This checks the strings a person reads, not the strings the code
       looks things up by. */
{
  /* EIGHT WORDS LET TWENTY-NINE THROUGH. BZ asked for a scan for any
     non-US English on 2026-09-10 and it found spelled, judgment, catalog
     and traveling all over the screen text - none of which this knew to
     look for. A check is only as good as its list, and a short list reads
     as a passing check rather than as an unasked question. */
  /* THE LIST ITSELF MUST STAY BRITISH. The US-spelling pass of 2026-09-10
     Americanised this array, so the checker started hunting for `judgment`
     and `color` and flagging every correct word on the screen. A checker
     that contains the thing it forbids is the one file a blanket
     find-and-replace must never touch. */
  const BR = new RegExp('\\b(' + [
    'colour', 'flavour', 'favourite', 'neighbour', 'honour', 'labour',
    'behaviour', 'harbour', 'rumour', 'organise[dr]?', 'recognise[d]?',
    'realise[d]?', 'apologise', 'summarise', 'analyse[d]?', 'catalogue',
    'dialogue', 'grey', 'travelling', 'travelled', 'cancelled', 'labelled',
    'modelling', 'centre', 'metre', 'litre', 'theatre', 'defence',
    'licence', 'whilst', 'amongst', 'learnt', 'spelt', 'burnt', 'storey',
    'jewellery', 'programme', 'sceptical', 'ageing', 'judgement',
    'acknowledgement', 'fulfil', 'instalment', 'enrol', 'maximise',
    'minimise', 'prioritise', 'customise', 'specialise'
  ].join('|') + ')\\b', 'i');
  /* DATA KEYS AND SOMEBODY ELSE'S STRINGS. `color` is a field name on 325
     catalog entries and renaming it orphans every tasting note; the
     Firebase error codes are not ours to spell. */
  /* A BRAND SPELLS ITSELF. Grey Goose is a name, not prose, and neither
     is it ours to Americanise - the same way the Firebase error codes
     below are not. The bare 'grey' was already allowed; the brand needed
     saying separately because the check matches whole strings. */
  const KEYS = new Set(["'colour'", "'flavour'", "'flavoured'", "'grey'",
                        "'grey goose'",
                        /* The pigment is called burnt umber in American
                           English too, the same as burnt sienna. */
                        "'burnt umber'",
                        /* A SPELLING IN THE PALATE TABLE IS A DATA KEY, not
                           prose: it exists to match what somebody else wrote
                           in a tasting note, and notes say burnt sugar. */
                        "'burnt'",
                        /* The wheel's own wording for the fault, in American
                           English too: nobody writes "burned rubber". */
                        "'burnt rubber'",
                        "'centre'", "'litre'", "'favourite'",
                        "'auth/cancelled-popup-request'"]);
  const lines = src.split('\n');
  const found = [];
  lines.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('*') || t.startsWith('/*') || t.startsWith('//')) return;
    const quoted = l.match(/'(?:[^'\\\n]|\\.)*'/g) || [];
    quoted.forEach(q => {
      if (KEYS.has(q)) return;            // a data key, not prose
      if (BR.test(q)) found.push((i + 1) + ': ' + q.slice(0, 50));
    });
  });
  check('screen text uses US spelling', found);

  /* AND THE LIST IS STILL THE BRITISH ONE. A blanket US-spelling pass
     Americanised this very array on 2026-09-10, so the check began hunting
     for `judgment` and `color` and flagged every correct word on the
     screen. A file that contains the thing it forbids is the one a
     find-and-replace must never touch, and nothing was watching. */
  check('the spelling list is still spelt the way it hunts',
    ['colour', 'behaviour', 'catalogue', 'judgement', 'centre']
      .filter(w => BR.source.indexOf(w) < 0)
      .map(w => w + ' has gone from the list it is meant to catch'));
}

/* 16. The gap list and the weights that score it must agree.

      L.GAP_WORTH sums to 100 and entryScore is 100 minus what is missing,
      so a gap added to L.LIBRARY_GAPS without a weight is FREE — it costs
      nothing and the score quietly stops meaning "nothing left to get".
      Adding `mash` as a fifth gap was one line, and it was one more line
      before the score was wrong in a way no screen would have shown.

      Same shape as check 5: two lists that have to be edited together, and
      nothing making anyone do it. */
{
  const gapsM = src.match(/L\.LIBRARY_GAPS = \[([^\]]*)\]/);
  const worthM = src.match(/L\.GAP_WORTH = \{([^}]*)\}/);
  const gaps = gapsM ? [...gapsM[1].matchAll(/'([a-z]+)'/g)].map(m => m[1]) : [];
  const worth = {};
  if (worthM) {
    [...worthM[1].matchAll(/([a-z]+)\s*:\s*(\d+)/g)]
      .forEach(m => { worth[m[1]] = +m[2]; });
  }
  check('every library gap has a weight',
    gaps.filter(g => worth[g] === undefined));
  const sum = Object.keys(worth).reduce((a2, k) => a2 + worth[k], 0);
  check('the gap weights total 100',
    sum === 100 ? [] : ['they total ' + sum]);
  check('no weight is declared for a gap that does not exist',
    Object.keys(worth).filter(k => gaps.indexOf(k) < 0));
}

/* 19. An L function nobody asserts anything about.

      Check 3 catches a helper DEFINED and never used, and the unwired
      check catches one tested and never called. Neither catches the third
      case: wired into the app, doing real work, and no test over it. A
      full review on 2026-09-07 found three — labelSame, labelLabel and
      labelShow — shipped across nine versions with nothing asserting
      anything about them, so a change to any would have been caught by
      nothing at all. That is rule 27, broken three times in one day
      without a single check noticing.

      Not every L member deserves a test: a constant is a constant. So this
      looks only at FUNCTIONS, and only at ones the app actually calls. */
{
  const fns = (src.match(/^L\.([a-zA-Z_][a-zA-Z0-9_]*) = function/gm) || [])
    .map(m => m.match(/^L\.([a-zA-Z0-9_]+)/)[1]);
  const untested = fns.filter(fn => {
    const usedInApp = src.split('L.' + fn).length - 1 > 1;
    if (!usedInApp) return false;               // check 3 owns that case
    return tests.indexOf('L.' + fn) < 0;
  });

  /* A RATCHET, not a wall.

     This check found 21 on the day it was written, of which 8 were fixed
     immediately and 13 were older than any of today's work. Failing the
     gate on all 13 would block every delivery until somebody paid a debt
     they did not incur, and a check that stands between you and shipping
     gets switched off rather than satisfied.

     So the known 13 are allowed BY NAME and anything else fails. The list
     only ever shrinks: delete a name when you write its tests, and never
     add one. A new helper with no assertions over it stops the build, which
     is the rule (27) working from today forward rather than retroactively.

     Coverage was 95% of 407 when this was drawn. judgeListing and
     fitUnlocks are the two worth doing first: both score a bottle against
     the shelf, which is arithmetic somebody acts on. */
  /* EMPTY, AND IT STAYS EMPTY. Every L function the app uses is asserted
     by something as of v1.9.36 - the last thirteen went in together, the
     heaviest of them by building the small world each needed rather than
     by waving them through. The check below fails on a stale name, so an
     allowance cannot outlive its need; this one fails on a NEW untested
     function, so the coverage cannot slip back. A function added without a
     test now stops the gate, which is the ratchet finally closed rather
     than merely tightened. */
  const KNOWN_UNTESTED = [];
  /* THE RATCHET TIGHTENED at v1.9.35: worldReach, isHardGap, noteText,
     hasFlavour, stripMarkup, varInText and byAvailability came off, and
     they cannot go back on - the check below fails on a name that no
     longer needs its allowance, so this list can only shrink. What is left
     is the set that needs a whole flight or a whole lookup around it to
     mean anything, which is a session of its own rather than a line. */
  check('no NEW L function is used by the app and asserted by nothing',
    untested.filter(fn => KNOWN_UNTESTED.indexOf(fn) < 0));
  /* And the list may not rot: a name here that HAS tests now is a name to
     delete, or the ratchet loosens without anybody noticing. */
  check('the allowed-untested list has no stale entries',
    KNOWN_UNTESTED.filter(fn => tests.indexOf('L.' + fn) >= 0));
}

/* 21. A control the help does not know about, and a control the help
      describes that nobody can press.

      App use is 69 entries describing what each screen does, and it drifted
      twice in one day: it still told people to press "Fill in the rest"
      after that button was removed, and it called the Out screen "Poured
      somewhere else" after it was renamed. Both were caught by reading,
      not by any check.

      This is the reverse of the label check (30c): not whether a control
      matches its documented name, but whether a control somebody added has
      any documentation at all. Named buttons only, because a chip or an
      icon is not something anybody looks up.

      AND BOTH WAYS ROUND SINCE 2026-11-06, which is the half the tab check
      below has had since BZ counted the tabs himself and found Map still in
      the help. Drift goes in both directions and only one of them was
      watched here. */
{
  /* WHAT A NAME ON THIS LIST CLAIMS, AND BOTH HALVES ARE CHECKED NOW: that
     the app DRAWS this control, and that App use DESCRIBES it. It only ever
     claimed the second half, and read the wrong text to claim it - see the
     two checks under the list. */
  const CONTROLS = ['Back', 'Put it down', 'Remove',
    'Photograph the label', 'Export everything', 'Export for import',
    'Photograph', 'Fill what is missing', 'Import a collection',
    'Back up everything', 'Add to the shelf',
    /* Added with the setting that says what may be offered, 2026-12-11. */
    'Offer what is not whiskey',
    /* THE LINEUP'S OWN CONTROLS, 2026-12-11. Photograph a card is the only
       way in, so it is the whole of the empty state; Start it is the form's
       press, and Pour it is what the next-glass card offers. */
    'Photograph a card', 'Type the list', 'Start it', 'Blind',
    /* AND THE TWO A CARD READ BY A MACHINE NEEDS, 2026-12-12. A lineup was
       written once and had no door to change or remove it: one write site,
       no edit, no delete, so a misread card was permanent. */
    /* THE WAY TO GO AND LOOK, 2026-12-20. It was a tag inside the bottle's
       NAME, so it sat inline after a short name and dropped below a long
       one; it is a control on its own line now, beside what shops list the
       bottle at. */
    'Find it',
    'Edit the card',
    /* THE APP'S OWN CONTRADICTION LIST, 2026-12-11. It was drawn for weeks with
       no App use entry and no entry here, so the nine faults it raises - the
       price read in cents among them - reached a screen nobody could look up.
       A stale entry is caught by nothing and a MISSING one was too. */
    'Show me what contradicts itself',
    /* THE TWENTY-NINE THE LIST HAD NEVER HEARD OF, 2026-12-11, found by the
       check below reading the app instead of this list. Thirteen were already
       described in App use and simply sat on no list, so nothing checked
       whether the app still drew them; sixteen were described nowhere at all -
       most of Settings, including both import doors, both exports, clearing
       the shelf, resetting your changes and signing in. */
    'Edit details', 'Look it up', 'Have a look',
    'Put them back on my shelf', 'Show me which', 'Count the shelf',
    'Mark bottles open or sealed', 'Photo import', 'Data import',
    'Check the import', 'Export to a spreadsheet', 'Export for importing back',
    'Import what you paid', 'Clear my shelf', 'Look further', 'Log it',
    'Not this time', 'I bought it', 'Reset my changes', 'Sign out',
    'Sign in with Google', 'Delete account', 'Open the sheet', 'Copy the log',
    'Clear it', 'Check for an update', 'Force a clean reload',
    'Show me the log', 'Send it',
    /* Added with the location lookup on Taste, 2026-10-09. */
    'Find where I am',
    /* Added with the seven suggested flights, 2026-10-19. */
    'Show me seven others',
    /* THE THREE CHIPS OF WHOSE SHELF COUNTS, where one select used to stand.
       One control was answering two questions - whose shelves, and whether a
       bottle must be on one of them or all of them - so a named subset could
       not be reached. Any of them and All of us draw only with two or more
       buddies picked, which `draws` sees because it reads the source. */
    'Just me', 'Any of them', 'All of us',
    /* THE GUEST CONTROLS. Just me is the state the who control opens in, so
       it is the one label a person sees before they have done anything - and
       it is the SAME word the spin's own control uses, declared once as
       L.SOLO_SAY, which is why it is listed in both groups above rather than
       spelt differently in each; Someone new and Add them take a name;
       Invite one to join is the buddy link, reached from the guest sheet and
       from a flight. Guests is the heading on the flight's own row and is
       looked up as one, since it sits beside Who was there and is not the
       same thing. */
    'Just me', 'Someone new', 'Add them', 'Invite one to join',
    'Guests',
    /* THE ROOM, added 2026-12-07. The ladder follows ONE person and the pour
       reaches everybody, so these two are not the same control: Anyone else
       here is the second list, and Not this time is the Buddies card that
       asks whether an invited pour happened. "Log it" on that card is NOT
       listed - the flight's run sheet already draws those words, so the
       guard would pass on somebody else's entry, the way 'Your shelf' would
       have passed on the masthead. */
    'Anyone else here', 'Not this time',
    /* TWO PLACES DRAW IT since the empty shelf started offering it: the
       Settings tool and the first-run card. One label, one function. */
    'Photograph your shelf',
    /* MAPPING A GUEST ONTO AN ACCOUNT YOU ALREADY HAVE. The link was only
       ever offered when a request came in - and then only from inside the
       picker, for the guest ALREADY picked, which picking one closes. It
       draws on the guest screen now, under the name it is asking about. */
    'This is one of my buddies',
    /* THE 1-5 SCALE, 2026-12-07. The run and its skip; the five rungs
       themselves are drawn by scoreRow from L.SCORE_SAY and are not named
       labels. 'Rate your shelf' is the Shelf tab that holds the run and the
       taste pairs; 'Your shelf' is the other chip on that row and is NOT
       here, because the masthead above it draws those same words and the
       check would pass on them whether the chip existed or not - the way
       'The other titles, one at a time' passed on its own App use entry. */
    'Score what you own', 'Skip this one', 'Rate your shelf',
    /* AND A BUDDY PICKED AS THE PERSON IN THE ROOM. The Who-is-here list was
       L.guestList only, so somebody holding an account could not be chosen at
       all - they had to be typed in as a stranger first. */
    /* AND THE ONE PLACE THE LIST IS KEPT, 2026-12-06. Inviting sat in the
       Who is here sheet, the buddy link on the pouring screen and Take off
       back in the sheet, so no one screen answered who you pour for. */
    'Pours', 'People', 'Who you pour for', 'Manage the list', 'Invite to join',
    'Take off the list', 'Pour for them',
    /* THE TWO ROADS TO A POUR FOR A GUEST, 2026-12-06. The screen had only
       the taste road, so the only way to a bottle you had already chosen was
       to search for it and hope. Both labels come from L.GUEST_ROADS, so a
       renamed road fails here rather than silently leaving App use wrong. */
    'Pick a bottle', 'Ask what they like',
    /* PUTTING COOPER'S CONVERSATION DOWN. The thread is kept on the device
       now, so without this it is the one thing in the app somebody cannot
       undo. It draws only once you have said something - L.guideCanClear -
       which `draws` sees because it reads the source. */
    'Start a new conversation',
    /* THE BOTTLE THEY NAMED, 2026-12-06. A heading rather than a button, like
       Guests above it, and on the list for the same reason: it is the only
       door to pouring the bottle a person went looking for, since the ladder
       below it answers at a DISTANCE from that bottle and can never hold it.
       Drawn only when the seed is one the host owns, which `draws` sees
       because it reads the source and not the screen. */
    'You have this one',
    /* POUR IT, RATE IT, SHARE IT - 2026-12-08. Rating reached four screens
       where pouring reached eight, and sharing a bottle could not be reached
       from a bottle at all. Rate is scoreIcon's label before anything is
       said and Clear is the way back, both drawn by one function for every
       row. The three share roads are named because which one is right
       depends on where the person is, which is the whole of what the sheet
       is asking. 'Send it' and 'Save' are NOT listed - generic words that
       other sheets already draw, so the guard would pass on somebody
       else's button, the way 'Your shelf' would have. */
    'Rate', 'Clear', 'Share',
    'Pour it with them', 'Ask a buddy', 'Tell a buddy',
    /* WHAT A BUDDY SUGGESTED, and the two answers to it. */
    'Want', 'No thanks',
    /* FIXING WHAT IS ALREADY WRITTEN DOWN. Rename keeps the guest's key, so
       the pours follow; the date on a log row is the way in to editing one,
       which is why it is looked up as 'Edit this pour'. */
    'Rename',
    /* On the flight itself since 2026-10-26, where More used to be. */
    'Print papers', 'Log the flight',
    /* Added with the drinks budget, 2026-09-13. */
    'Running a tasting',
    /* BOTH LEFT WITH THE ADVANCED TAB, 2026-11-02. Check the service asked the
       live deployment which build it runs, which the cloud gate asks before
       every deploy and fails the build on; the shelf photo read ceiling is a
       constant now, because a field a user can raise is a bill a user can
       raise. The names stay out of here so the check fails if either comes
       back undocumented. */
    /* THE PAID HALF OF THE SHELF QUESTION, which is the one NAMED control on
       that screen: the ask itself is an input with a placeholder, and a
       placeholder is not something anybody looks up. It stands where 'Ask
       your shelf' stood - an App use heading that the app never drew, and
       one of the eight named in the removal note below. */
    'Look further',
    /* Added with the Buddies tab, 2026-09-07. App use said "Settings, set a
       display name, turn on findable" for a whole version after both moved
       to a tab — a help page naming a place that no longer holds the thing
       is worse than one saying nothing. */
    'Let anyone find me by name', 'Invite a buddy',
    /* Added with bulk marking, v1.9.21. A control named in the app and not
       in here is one the check cannot see. */
    'Mark bottles open or sealed',
        /* v1.9.32 */
    /* v2.9.35: 'Not me' and 'Put aside' went when the portrait veto became
       a rotation. One control replaced two, and it is named here - and the
       two that went are NOT on the list, which is how it should be.

       ITS NAME IS BUILT, NOT WRITTEN: `'The other titles, one at a time (' +
       at + ...`, because the control counts the titles it steps through. No
       whole literal of it exists in the app at all, so the check that asked
       for one found the App use entry instead and passed either way. That
       is why the name is matched from its opening quote now.

       v2.9.72: it was 'Another title for this shelf' until the names beside
       it became pressable. Those names reach four titles and the round is
       fifteen, so this is what reaches the rest - and the name says that
       rather than describing a step.

       AND NOW THERE ARE TWO, because one glyph could only go one way: a
       recycle that overshot a title meant going round the whole round of
       fifteen to reach it again. The runner-up names went with the change -
       the arrows reach every title in either direction, so the row under the
       card listed two of fifteen and cost 53px at both widths for it. Both
       names are built rather than written, the same way, so both are matched
       from their opening quote. */
    'The previous title',
    'The next title',
    /* v1.9.40 */
    /* THE WISHLIST'S OWN BUTTON. 'Text the list, or text a link' was the App
       use heading over two messages; the buttons are this one and 'Make a
       link', further down. 'Copy it instead' is the third button on that
       card and was drawn for a dozen builds with nothing naming it: the
       check that reads this list cannot see a control nobody added, which
       is the half of rule 9z a machine can hold and the reason the App use
       entry now says either message can be copied. */
    'Text the list', 'Copy it instead',
    'With a guest', 'Whiskey only', 'The library', 'Add to wishlist',
    'How much is left', 'That was your last one', 'Gone', 'Photograph fill levels',
    'Their shelf',
    /* v2.5.46: the palate vocabulary's one visible line. */
    'Tastes of',
    /* v2.5.51: the sixth view on the guest ladder. */
    'Tastes like it',
    /* v2.5.56 */
    'Shape your taste recommendations',
    /* v2.8.26: the delete was gated on a flag only the app's own
       flight builder sets, so every IMPORTED flight was
       undeletable - forty-two of his own records, no button. */
    'Delete this flight',
    /* v2.8.28: the mark-bottles pills filter now, and taking what
       the filter left is its own button. */
    'Select all shown',
    /* v2.8.31: flipping ONE bottle between open, sealed and do not
       open. The old control drew only where a not-open bottle
       already existed, so most of his shelf had none. */
    'Open or sealed',
    /* Added 2026-10-18, AFTER the fact. The gift link shipped across a
       dozen builds with no App use entry at all and this check said
       nothing, because it reads a list of names and nobody had added
       these. Rule 9z is the rule; this is the half of it a machine can
       hold. */
    'Make a link',
    /* Added 2026-10-27 with build 2 of the admin split. "Tidy your shelf"
       is where the shelf-crossing half of the admin's old Clean up page
       went, drawn for every user; "Offer marked" is what "Publish marked"
       became when everybody started offering instead of one account
       writing. A control named in the app and not in here is one this
       check cannot see (rule 9z). */
    'Tidy your shelf', 'Offer marked',
    /* Added 2026-10-27 when the door moved to Learn. It was never on this
       list while it lived on Settings › Admin mode, which is part of how it
       came to be the one control in the app that nobody could find: a
       control behind a switch is still a control (rule 9z). */
    'Open the library'];
  /* EIGHT NAMES CAME OFF ON 2026-11-06, and every one of them was an App use
     heading that the app has never drawn as a control. They were on the list
     claiming to guard something and guarding nothing: the check below reads
     the app without the help now, so a name only the help knows fails.

     'Ask your shelf', 'Whose shelf counts' and 'Text the list, or text a
     link' are headings over screens whose own controls are an input with a
     placeholder, a pick list ("A pick list, not chips") and two buttons
     respectively; 'Look further' and 'Text the list' are those buttons and
     are on the list in their place. 'Removing a library entry', 'Scan the
     library for inconsistencies' and 'Diagnostics by user' all say
     `src: 'the admin page'`, and the admin page's own labels are Remove it,
     Scan and Diagnostics - this list guards index.html, and admin.js guards
     admin.html. 'Where the reference data comes from' and 'Where the flavor
     words come from' are the Credits section's own entries rather than
     controls, and the credit they were put here to protect is guarded
     directly below instead.

     Three names were also on the list TWICE ('Add to wishlist', 'With a
     guest', 'Scan the library for inconsistencies'), which cost nothing and
     said nothing. */
  const refAt = src.indexOf('L.FEATURES = [');
  const refEnd = src.indexOf('L.REFERENCE') > 0
    ? src.indexOf('L.REFERENCE') : src.length;
  const ref = src.slice(refAt, refEnd);
  /* AND THE SLICE MUST BE FINDABLE, the way the tab section below must be.
     With no App use to read, the first check would pass on an empty list of
     offenders while the second one shouts; a check that goes quiet when its
     anchor moves is worse than no check. */
  check('the App use entries can be found',
    refAt > 0 && refEnd > refAt ? []
      : ['App use is not where this check reads it']);
  /* THE APP WITHOUT THE HELP, AND WITHOUT THE COMMENTS.

     THE FAULT THIS FIXES, 2026-11-06: the haystack was the whole file, App
     use included, so an App use entry naming its own control satisfied the
     test for that control existing. 'The other titles, one at a time' is the
     case that showed it - the only whole literal of that name in the file is
     the App use entry, because the control builds its name by concatenation
     - and the check passed whether the control was on screen or not. Every
     one of the eight names above passed the same way.

     Comments go too, for the reason every check here strips them: a guard
     satisfied by the sentence describing it is not a guard. */
  const drawn = refAt > 0
    ? blankComments(src.slice(0, refAt)) + blankComments(src.slice(refEnd))
    : '';
  /* A STRING OR A TAG THAT STARTS WITH THE NAME, closing quote not required,
     because a name a control builds up has no closing quote after it. Every
     control on the list is found by the opening single quote today; the
     other three forms are there for a label written in a double-quoted
     string, a template string, or straight into markup as `>Name<`.

     NOT A BARE NAME ANYWHERE, which would be simpler and would also match
     every passing mention in prose. */
  /* A LABEL IS DRAWN WHEN SOMETHING CARRIES IT WHOLE, not when something
     STARTS with it. The test used to ask for a quote followed by the words,
     so `Look up` was satisfied by `Look up the ones it cannot settle` - a
     control that no longer exists passing on the strength of an unrelated
     sentence. Three ways to carry it: a literal equal to it, a literal that
     is it plus a space (a label finished by concatenation, like
     `'Tastes of ' + what`), and the text between two tags.

     ONE ALLOWANCE, WITH ITS REASON: the five-rung score control is a row of
     stars and carries no word at all - its aria-label says what you chose,
     not what pressing it does - so `Rate` names the act rather than a label.
     An icon is not something anybody looks up (check 21's own line), and
     this is the entry that documents one. */
  const ICON_ONLY = ['Rate'];
  const draws = c => ICON_ONLY.indexOf(c) >= 0
    || ["'", '"', '`'].some(q => drawn.indexOf(q + c + q) >= 0
      || drawn.indexOf(q + c + ' ' + q) >= 0)
    || drawn.indexOf('>' + c + '<') >= 0;
  check('every named control is described in App use',
    CONTROLS.filter(c => draws(c) && ref.indexOf(c) < 0));
  /* AND THE OTHER WAY ROUND, as the tab check below has had since BZ counted
     the tabs himself. A control on this list that the app no longer draws is
     a sentence in the help describing something nobody can press, which is
     rule 9z in his own words: a help page describing a screen that has been
     rebuilt is worse than one saying nothing. The fix is to take it out of
     BOTH places - this list and App use. */
  check('no control is described that the app does not draw',
    CONTROLS.filter(c => !draws(c))
      .map(c => c + ' - on the list, and nothing in the app draws it'));
  /* AND THE LIST'S OWN BLIND SPOT, which is how it came to miss one.

     THE FAULT, 2026-12-11: "Show me what contradicts itself" had been drawn
     on Settings for weeks with no App use entry and no entry on the list -
     so the nine faults it raises reached a screen nobody could look up. The
     two checks above are both ABOUT the list: one asks whether a name on it
     is documented, the other whether a name on it is still drawn. Neither
     can ask the question that mattered, because a control nobody added is
     a control neither of them has heard of. A curated list can only check
     what somebody remembered to curate.

     SO THIS READS THE APP AND NOT THE LIST. Every button the screens build
     with a literal label must be on the list, which then puts it under both
     checks above. Three structural exclusions, and each one is a rule rather
     than a name:

     A LABEL OF ONE WORD is an icon or a verb in a row of controls, and
     check 21's own line is that a chip or an icon is not something anybody
     looks up.

     A `chip` IS NOT LOOKED UP either, same line. It is a filter, a tab or a
     pick - read in the row it sits in.

     A `wide` BUTTON FILLS A DIALOG, so it is read with the sentence above
     it: "Delete it" and "Keep it" are a pair answering one question, not two
     controls somebody searches the help for. 60 of the 98 undocumented
     labels were this, measured before the rule was written.

     AND A DISMISSAL SAYS ONLY "no". A button whose only act is closeModal
     carries no behaviour to document. Detected rather than allowed, because
     a named exemption for each one would be the curation this check exists
     to stop needing.

     What is left is 20 labels, and 16 of them were real: Photo import, Data
     import, Clear my shelf, Reset my changes, Show me the log and the rest -
     named controls on Settings cards, none of them in the help. */
  {
    const screens = src.indexOf('   STATE + RENDER');
    const lines = src.split('\n');
    /* THE ENCLOSING FUNCTION, so a finding says where to look rather than
       only what is missing. */
    const fnAt = [];
    const fre = /\nfunction ([A-Za-z0-9_]+)\s*\(/g;
    let f;
    while ((f = fre.exec(src))) fnAt.push([f.index, f[1]]);
    const owner = i => {
      let n = '(top level)';
      for (const [at2, nm] of fnAt) { if (at2 < i) n = nm; else break; }
      return n;
    };
    /* A BUTTON WHOSE ONLY ACT IS CLOSING THE DIALOG. The handler sits on the
       line after the button in every case here, which is what makes this
       readable from the source at all. */
    const dismiss = i => {
      const ln = src.slice(0, i).split('\n').length;
      return /\.onclick = closeModal;/.test(lines[ln] || '');
    };
    const ALLOW_UNLISTED = [
      /* The other half of the taste-restart question, read with the sentence
         that poses it - its partner "Keep them" is a dismissal and is caught
         by the rule above, so only this one needs naming. */
      'Start over',
      'Back to the lineup',
      /* A way back to the screen you came from, not a control with any
         behaviour of its own. */
      '\\u2039 What to look for'
    ];
    const unlisted = [];
    const bre = /el\('button',\s*'([^']*)',\s*'([^']{2,40})'\)/g;
    let m;
    while ((m = bre.exec(src))) {
      if (m.index < screens) continue;
      const cls = m[1], label = m[2];
      if (label.indexOf(' ') < 0) continue;
      if (/\bchip\b/.test(cls) || /\bwide\b/.test(cls)) continue;
      if (dismiss(m.index)) continue;
      if (CONTROLS.indexOf(label) >= 0) continue;
      if (ALLOW_UNLISTED.indexOf(label) >= 0) continue;
      unlisted.push(label + ' - drawn by ' + owner(m.index)
        + ', on no list, so nothing checks whether the help knows it');
    }
    check('no named button is missing from the list', unlisted);
    /* AND THE ALLOWANCES MAY NOT ROT, the way every other allowance here is
       held: a name that is no longer drawn is a name to delete. */
    check('the unlisted-button allowances are all still drawn',
      ALLOW_UNLISTED.filter(c => !draws(c)));
  }
  /* THE CREDIT THE LICENCE ASKS FOR, guarded where it actually lives.
     Wikipedia's list of Scottish distilleries is CC BY-SA 4.0 and the palate
     vocabulary is a 1994 paper whose authors ask to be told what was done
     with their data; both are repaid in App use's Credits section and
     nowhere else. Two of the eight names above were standing in for this and
     could not do it, being neither controls nor readable as code. */
  {
    const at = ref.indexOf("section: 'Credits'");
    const cred = at < 0 ? '' : ref.slice(at);
    check('App use still carries the credits it owes',
      at < 0 ? ['no Credits section in App use']
        : ['Where the reference data comes from',
          'Where the flavor words come from']
          .filter(t => cred.indexOf("term: '" + t + "'") < 0));
  }

  /* And every TAB, since a tab is the coarsest control there is and one of
     them went undocumented for a version. Read off the nav rather than a
     list, so adding a ninth cannot quietly skip this. */
  {
    const nav = src.slice(src.indexOf('<nav>'), src.indexOf('</nav>'));
    const tabs = (nav.match(/>([A-Za-z]+)<\/button>/g) || [])
      .map(m => m.replace(/>|<\/button>/g, ''));
    check('every nav tab is described in App use',
      tabs.filter(t => ref.indexOf("term: '" + t + "'") < 0));

    /* AND THE OTHER WAY ROUND. BZ: app use says 8 tabs, I count 7 - map
       is removed. Both true. The check above only ever asked whether a
       real tab was documented; nothing asked whether a documented tab was
       still real, so Map sat in the help for however long after the
       screen went, and the section still called them eight.

       A help page describing a screen that does not exist is worse than
       one saying nothing, which is rule 9z in BZ's own words. */
    /* THE TAB SECTION ONLY. The first version ran to the next `{ section:`
       and there is not one, so it swallowed the glossary and reported
       Color, Nose and Palate as tabs. A boundary that is not really a
       boundary is how a check invents work. */
    /* THE TAB SECTION, BOUNDED BY THE NEXT ONE. There IS a next section -
       "Shop, which is three screens" - and two versions of this check
       walked past it: the first searched for ' { section:' with a leading
       space that is not always there, the second started the search 14
       characters in, which is inside the heading it had just found. Both
       ran on into the glossary and reported Color, Nose and Palate as
       tabs. A boundary that is not a boundary is how a check invents
       work, and a check that cries wolf gets switched off. */
    const secRe = /section: 'The \w+ tabs'/.exec(src);
    const sec = secRe ? secRe.index : -1;
    const secEnd = sec > 0 ? src.indexOf('section:', sec + 30) : -1;
    const tabSec = sec > 0 && secEnd > sec ? src.slice(sec, secEnd) : '';
    /* IT MUST NOT PASS BY FINDING NOTHING. The first version anchored on
       the literal "The seven tabs", so renaming the heading to eight made
       the slice empty and the check below passed on an empty list - proved
       by putting a dead Map tab back and watching it stay green. A check
       that goes quiet when its anchor moves is worse than no check, so a
       missing section is now itself the failure. */
    check('the tab section in App use can be found',
      tabSec ? [] : ['no "The <n> tabs" section in App use']);
    const described = (tabSec.match(/\{ term: '([A-Za-z ]+)'/g) || [])
      .map(m => m.replace(/\{ term: '|'/g, ''))
      .filter(t => t !== 'Getting started');
    check('no tab is described that the nav does not have',
      described.filter(t => tabs.indexOf(t) < 0));

    /* And the number in the heading is the number of tabs. A count
       written in prose is a fact that goes stale silently. */
    const WORDS = { five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
    const said = /section: 'The (\w+) tabs'/.exec(src);
    check('the tab count in App use matches the nav',
      said && WORDS[said[1]] !== tabs.length
        ? ['App use says ' + said[1] + ' tabs; the nav has ' + tabs.length]
        : []);
  }
}

/* 23. A card that offers options its own sentence does not mention.

      BZ: text and options do not match. The Out card said "Photograph the
      shelf, or the list" while offering three chips — the sentence predated
      A bottle being added and nobody revisited it — and it said LIST where
      the chip says MENU.

      Same shape as check 21, one screen over: prose describing controls,
      drifting from the controls. This one reads the option labels out of
      AWAY_SUBJECTS and asks whether the card's own sentence names each. */
{
  const subs = (src.match(/AWAY_SUBJECTS = \[([\s\S]*?)\];/) || [])[1] || '';
  const labels = (subs.match(/label: '([^']+)'/g) || [])
    .map(m => m.replace(/label: '|'/g, ''));
  const card = src.slice(src.indexOf("'What\\u2019s in front of me'"));
  const intro = card.slice(0, 900);
  check('the Out card names every option it offers',
    labels.filter(l => {
      /* "A bottle" in a list reads as "a bottle", so compare on the noun
         rather than the chip's exact capitalisation. */
      const noun = l.replace(/^An? /i, '').toLowerCase();
      return intro.toLowerCase().indexOf(noun) < 0;
    }));
}

/* 24. Two elements with the same id.

      A second <section id="scr-buddies"> survived from before Buddies was a
      tab, and nothing saw it: the suite cannot, the audit did not, and it
      took a browser walk complaining about a strict-mode violation. Invalid
      HTML, and worse than untidy — getElementById and url(#id) both take
      whichever came first, so half the code was addressing one element and
      half the other.

      Rule 19b says an id emitted more than once is a fault. This is the
      static half of it, one line and a second to run. */
{
  const ids = (src.match(/\sid="[^"]+"/g) || [])
    .map(m => m.replace(/\sid="|"/g, ''));
  const seen = {}, dupes = {};
  ids.forEach(i => { if (seen[i]) dupes[i] = 1; seen[i] = 1; });
  check('no id is declared twice in the document', Object.keys(dupes));
}

/* 25. A COLLECTION THAT SYNCS BY REPLACEMENT LOSES CHANGES.

      BZ found this the hard way twice in one morning. The wishlist refused
      a removal — it accepted it, and the account's copy replaced the local
      one wholesale and put it back. The house merge looped — it wrote the
      library and not the shelf, and the next publish undid it. One shape:
      a fact kept in two places and updated in one.

      A scalar is fine to replace: last writer wins is what you want for a
      display name. A COLLECTION is not, because replacing it silently
      discards whatever the other side did to it.

      So every synced key that holds a collection must either merge by
      record (LISTS) or merge as a map (SYNC_MERGE). Anything else has to be
      named here as a scalar on purpose, which is a sentence somebody has to
      write and therefore a decision somebody has to make. */
{
  /* `shelfCaps` and `storage` stood here. The shelf arrangement feature
     they belonged to was removed whole at v2.0.14 - BZ: too many
     variables - so there is nothing left for either to describe. */
  /* SETTINGS, not collections: one value that the newer side simply wins.
     `shelfCaps` and `storage` stood here too and went with the shelf
     arrangement feature at v2.0.14 - BZ: too many variables. */
  const SCALARS = ['displayName', 'findable', 'wishShared', 'fxRate',
    /* The title you starred: ONE NAME, not a collection, so the newer side
       wins exactly as it does for displayName. Clearing it writes an empty
       string rather than deleting the key, so there is nothing for a merge
       to bring back. */
    'portFav',
    /* showFill is a switch, not a collection: whether the fill gauge is
       drawn. The newer side wins, which is right - somebody turning it on
       at the shelf on their phone means it on, everywhere. */
    'showFill',
    /* Whether Cooper has a tab. A switch about the person, and the newer side
       wins: turning him on at one device means on at all of them. */
    'guideOn',
    /* Whether what is not whiskey may be offered. A switch about what this
       person wants suggested, and the newer side wins: deciding it on a
       phone decides it everywhere. */
    'offerAll',
    /* And what he calls them: one word somebody chose about themselves, so
       the newer answer wins rather than two devices merging a preference. */
    'guideCalled',
    /* How many lookups the offered-library queue may spend vetting on its
       own. One number somebody chose, not a collection to merge. */
    'intakeBudget',
    /* Whether a sealed bottle may be poured for a guest: one answer, so
       the newer one wins like every other switch. */
    'guestSealed',
    /* The Google Sheet copy of the shelf: a switch, and its address. */
    'sheetOn', 'sheetUrl',
    /* The Lately paragraph and the recap's, whole: the newer one is kept. */
    'lately', 'recaps', 'quiz'];
  /* `deleted` used to sit here as a known gap: it cannot take a plain
     union, because a deletion undone on one device would be resurrected by
     the other. It got the tombstone treatment `wish` already had at
     v1.9.30 - union both sides, then lift the deletions somebody actually
     took back, recorded under 'd:' - so it is declared in SYNC_MERGE now
     and this list is empty. Empty is the point: a gap named here is a
     sentence somebody wrote, and nobody should have to write another one
     without meaning it. */
  const KNOWN_GAP = [];
  const keys = (src.match(/L\.SYNC_KEYS = \[([\s\S]*?)\];/) || [])[1] || '';
  const merge = (src.match(/L\.SYNC_MERGE = \[([\s\S]*?)\];/) || [])[1] || '';
  const lists = (src.match(/const LISTS = \[([\s\S]*?)\];/) || [])[1] || '';
  const named = t => (t.match(/'([a-zA-Z]+)'/g) || []).map(x => x.replace(/'/g, ''));
  const covered = named(merge).concat(named(lists))
    .concat(SCALARS).concat(KNOWN_GAP);
  check('every synced collection merges rather than replaces',
    named(keys).filter(k => covered.indexOf(k) < 0));
}

/* 26. A CLAIM ABOUT YOUR SHELF IS COUNTED FROM YOUR SHELF.

      BZ, after the map drew eight countries for a one-bottle shelf: can
      you scan the whole of things for this owned versus catalog issue.
      The scan ran every catalog-walking function twice — once against
      the full catalog holding one bottle, once against a catalog of
      just that bottle — and seven answered differently. Three were
      user-facing claims reading everything the app knows: the gap advice,
      the import check, and what you have to publish.

      S.catalog is the MERGED catalog: the shipped seed, the shared
      library everybody adds to, and your own bottles. Handing it to
      something that speaks about "your shelf" asks has anybody heard of
      this whisky when the question is do you have one.

      So these three take ownedCatalog(). Named rather than pattern-matched,
      because the fix is a call site and a call site cannot be spotted by
      shape — but a name in this list that stops being used gets caught by
      the check below it.

      THIS IS NO LONGER THE MAIN GUARD, and on its own it never was one. It
      was written around the three offenders that one scan happened to
      find, which makes it a whitelist rather than a rule, and the
      twenty-five catalog-walking functions written since were checked by
      nothing at all. §341 in killer-bs-test.js is the rule now: every
      function a call site hands S.catalog is RUN twice, once against the
      whole library and once against a three-bottle shelf, and the answers
      must match. This stays because it is free and catches a regression at
      these three call sites by text before the suite runs. */
{
  const OWNED_ONLY = ['pendingForLibrary', 'importAudit', 'shelfGaps'];
  const wrong = OWNED_ONLY.filter(fn => {
    const re = new RegExp('L\\.' + fn + '\\(\\s*S\\.catalog');
    return re.test(src);
  });
  check('no claim about your shelf is counted from the whole catalog',
    wrong.map(f => f + ' is handed S.catalog'));
  /* And the filter itself has to still exist, or the line above passes by
     accident the day somebody renames it. */
  check('the owned-only filter exists',
    /function ownedCatalog\(\)/.test(src) ? [] : ['ownedCatalog is gone']);
}

/* NO ENGINE FUNCTION IS DEFINED TWICE.

   Today L.noteMiss was defined a second time, for something completely
   different, and the second silently replaced the first. Nothing caught
   it: lint sees two valid assignments, and it only surfaced because a
   test written months ago for the ORIGINAL function started failing with
   "cannot read properties of undefined".

   Two functions with one name is rule 30d in its crudest form, and it is
   a one-line check that would have said so instantly. */
{
  const defs = (src.match(/^L\.([A-Za-z0-9_]+) = function/gm) || [])
    .map(m => m.replace(/^L\.| = function$/g, ''));
  const seen = {}, twice = [];
  defs.forEach(n => {
    if (seen[n] && twice.indexOf(n) < 0) twice.push(n);
    seen[n] = 1;
  });
  check('no engine function is defined twice',
    twice.map(n => 'L.' + n + ' is assigned more than once'));
}

/* EVERY FINDING'S ITEMS CARRY A KEY.

   BZ: any places that should have actions that do not? The `sizename`
   finding pushed bare STRINGS as its items while every other finding
   pushes {key, text} - so its rows could not identify the entry, which
   is why it was the one finding you could neither fix nor dismiss. A row
   without a key is a row that cannot do anything, and nothing said so. */
{
  const pushes = src.match(/items: [a-zA-Z]+\.map\(p => p\.name\)/g) || [];
  check('no finding lists bare names instead of keyed items',
    pushes.map(x => x + ' — items need { key, text }'));
}

/* A LOST ANSWER NEVER COUNTS AS A MISSING MODE. Apps Script redirects to a
   single-use URL, and a 404 there with a Google page in the body means the
   script RAN and its answer was lost coming back - which says nothing about
   whether the mode exists. Counted, two of them switch the mode off until
   reload, so a flaky phone takes away a feature that works (2026-09-24).
   Every place that tells the memory about a 404 must ask first. */
{
  const calls = src.match(/rememberMiss\(/g) || [];
  const guarded = src.match(/!\w+\.lostAnswer\)\s*rememberMiss\(/g) || [];
  check('a lost answer is never counted as a missing mode',
    calls.length && guarded.length === calls.length - 1 ? []
      : [guarded.length + ' of ' + (calls.length - 1) + ' rememberMiss calls '
         + 'ask L.lostAnswer first \u2014 an unguarded one switches a working '
         + 'mode off when a redirect is lost']);
}

/* HOW LONG A LOOKUP WAITS IS A NAMED THING. Four call sites typed 30000
   and askLookup defaulted to it, while L.LOOKUP_MS said 45000 - so the
   label fill and the library intake asked the same question with less
   patience than the screens, and a buddy's label fill gave up at 30s on an
   answer the service takes longer than that to give 4% of the time
   (2026-09-22). A literal is invisible to the copy checks, which compare
   the shapes of functions. */
{
  const bare = (src.match(/askLookup\([^)]*?,\s*\d{3,}/g) || [])
    .map(m => m.replace(/\s+/g, ' ').slice(0, 60));
  check('no lookup is given a bare number of milliseconds',
    bare.map(b => b + ' \u2014 name it, like L.LOOKUP_MS and '
      + 'L.INTAKE_LOOKUP_MS'));
  /* And the unattended one stays the shorter of the two, or its name is a
     lie about why it exists. */
  const ms = n => Number((src.match(new RegExp('L\\.' + n + ' = (\\d+)')) || [])[1]);
  check('the unattended lookup waits less than a person does',
    ms('INTAKE_LOOKUP_MS') && ms('LOOKUP_MS')
      && ms('INTAKE_LOOKUP_MS') < ms('LOOKUP_MS') ? []
      : ['L.INTAKE_LOOKUP_MS is ' + ms('INTAKE_LOOKUP_MS') + ' against '
         + 'L.LOOKUP_MS ' + ms('LOOKUP_MS')]);
}

/* EVERY SEALED FILE IS UNSEALED BY THE GATE. push.py seals BZ's shelf
   files and sends only the .gpg; the workflow decrypts them by name into a
   shell loop. Add one to push.py and not to the loop - which is what
   happened to bz-custom.json on 2026-09-20 - and the build passes here and
   dies in the cloud on a missing file. */
{
  const push = fs.existsSync('push.py') ? fs.readFileSync('push.py', 'utf8') : '';
  const yml = fs.existsSync('.github/workflows/gate.yml')
    ? fs.readFileSync('.github/workflows/gate.yml', 'utf8') : '';
  const sealed = ((push.match(/SHELF = \[([\s\S]*?)\]/) || [])[1] || '')
    .match(/'([^']+\.json)'/g) || [];
  const names = sealed.map(x => x.replace(/'/g, ''));
  check('every sealed shelf file is unsealed by the gate',
    names.length ? names.filter(n => yml.indexOf(n) < 0)
      .map(n => n + ' is sealed by push.py but the workflow never '
        + 'decrypts it') : ['push.py declares no shelf files at all']);
}

/* ONE NOTICE. It appears in Settings, at the foot of both printed papers
   and in LICENSE, and every one of them asks L.COPYRIGHT - because the
   year moves, and a notice typed out four times moves in one of them. */
{
  const m = src.match(/L\.COPYRIGHT = '([^']+)'/);
  check('the copyright notice exists once, in the engine',
    m ? [] : ['L.COPYRIGHT is gone \u2014 the papers and Settings ask it '
      + 'by name and would print nothing']);
  if (m) {
    const notice = m[1].replace('\\u00a9', '\u00a9');
    /* A second hand-typed copy anywhere in the app. */
    const typed = (src.match(/All rights reserved/g) || []).length;
    check('nothing spells the notice out for itself',
      typed > 1 ? [typed + ' copies of the notice in index.html \u2014 ask '
        + 'L.COPYRIGHT instead, so the year only has to move once'] : []);
    const lic = fs.existsSync('LICENSE')
      ? fs.readFileSync('LICENSE', 'utf8').split('\n')[0].trim() : null;
    check('LICENSE opens with the same notice the app shows',
      lic === notice ? []
        : ['LICENSE says ' + JSON.stringify(lic) + ', the app says '
           + JSON.stringify(notice)]);
  }
}

/* TWO RATCHETS, NOT TWO WALLS.

   BZ: what other hygiene checks can we run? These two found real debt -
   129 hard-coded hex colours and 2 !important - and both are too large to
   clear in one go. Rule 28a is explicit about what to do: allow the known
   offenders by NUMBER, fail anything new, so the debt can only shrink.

   A check that stands between somebody and shipping gets switched off
   rather than satisfied; a check that says "you added one more" gets
   fixed in the same minute. */
{
  /* EXCEPT the colour scale, whose colours ARE the content: they are what
     whisky looks like, printed beside the Color box on the room's sheet,
     and a CSS variable would be wrong for every one of them. Cut the table
     out before counting, so the allowance below still covers everything
     else at the number it always did. */
  const scale = src.match(/L\.COLOUR_SCALE = \[[\s\S]*?\n\];/);
  check('the colour scale is one table the counter can find',
    scale ? [] : ['L.COLOUR_SCALE is not where the hex ratchet looks for it '
      + '\u2014 its colours would be counted as theme debt']);
  /* AND EXCEPT THE THEME ITSELF, which is what this check is named for and
     was counting anyway. A hex inside `:root` or inside the dark block IS
     where a theme change happens - it is the definition every `var()` in the
     file resolves to - so counting it as debt scored a token exactly the
     same as a colour buried in a component rule, which is the thing the
     ratchet exists to hunt. Adding a dark theme made that visible: fifteen
     token definitions, none of them reachable by any other means, tripped a
     check whose own wording excludes them.

     THE RATCHET IS NOT WEAKENED BY THIS, it is pointed at the debt, and the
     allowance came DOWN rather than up: measured the same way, the file held
     107 component colours before the repaint and holds 104 after it, so 104
     is the new ceiling. Raising the allowance to 144 to accommodate a theme
     block would have been exactly the move this check exists to prevent
     (rule 28a) - what was wrong was the measurement, not the number. */
  const themes = [];
  const root = src.match(/\n:root\{[\s\S]*?\n\}/);
  if (root) themes.push(root[0]);
  const night = src.match(/@media \(prefers-color-scheme: dark\)\{[\s\S]*?\n  \}\n\}/);
  if (night) themes.push(night[0]);
  /* EVERY PAGE THE SITE SERVES SAYS WHAT IT IS IN A TAB. With no
     `rel="icon"` a browser draws its own generic page glyph, and admin.html
     carried none at all - so the admin tab sat among the others as a blank
     document for as long as the page has existed. It is read off the file
     rather than a list kept here, and a comment mentioning the attribute
     does not count, which is why the tag is matched with its angle bracket. */
  /* EVERY SERVICE THE APP REACHES IS IN THE PRIVACY POLICY.

     The policy is mandatory for the stores and its claims have to stay true
     to the code, which until now was a thing a person remembered. It said
     Anthropic receives "the bottle name or the photograph" - but asking the
     in-app guide a question posts the whole tool_result back, which can
     carry this person's shelf and a buddy's name and counts. The words were
     written when a lookup was all there was, and the feature grew past
     them.

     PROSE CANNOT BE CHECKED, SO THIS CHECKS THE HOSTS. A service named in
     the code and in no sentence of the policy is the failure that can be
     caught, and the table forces a DECISION when a new host appears rather
     than letting it ship undeclared. Each host names the phrase the policy
     must carry, and a host that is ours names none. */
  const SERVICE_SAID = {
    'firebaseio.com': 'Firebase',
    'script.google.com': 'Apps Script',
    'overpass-api.de': 'Overpass',
    'overpass.kumi.systems': 'Overpass',
    'overpass.osm.ch': 'Overpass',
    'overpass.private.coffee': 'Overpass',
    'world.openfoodfacts.org': 'Open Food',
    'fonts.googleapis.com': 'Fonts',
    'fonts.gstatic.com': 'Fonts',
    'www.gstatic.com': 'CDN',
    'www.google.com': 'CDN',
    'bottlefolio.app': ''
  };
  {
    const policy = fs.existsSync(__dirname + '/privacy.html')
      ? fs.readFileSync(__dirname + '/privacy.html', 'utf8') : '';
    /* Comments carry example addresses and the odd note about a service
       that is not contacted, so they are not evidence of a request. */
    const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^(\s*)\/\/.*$/gm, '$1');
    const hosts = [...new Set((code.match(/https:\/\/[a-z0-9.-]+/g) || [])
      .map(u => u.slice(8)))];
    const faults = [];
    /* BY SUFFIX, LONGEST FIRST. The database lives at a project subdomain
       of firebaseio.com and the fonts at one of gstatic.com, so an exact
       match asks the table to list every subdomain anybody ever adds -
       which is the named-list fault the dead-address guard already had. */
    const keys = Object.keys(SERVICE_SAID)
      .sort((a, b) => b.length - a.length);
    const entryFor = h => keys.find(k => h === k || h.endsWith('.' + k));
    hosts.forEach(h => {
      const key = entryFor(h);
      if (!key) {
        faults.push(h + ' is contacted by the app and is in no privacy '
          + 'policy entry \u2014 name it, or say here why it needs none');
        return;
      }
      const said = SERVICE_SAID[key];
      if (said && policy.toLowerCase().indexOf(said.toLowerCase()) < 0) {
        faults.push(h + ' is contacted but privacy.html never says "'
          + said + '"');
      }
    });
    check('every service the app reaches is in the privacy policy ('
      + hosts.length + ' hosts)', faults);
    /* AND IT READS HOSTS RATHER THAN NOTHING. A rewrite that stopped
       matching would pass every time. */
    check('and that check found addresses to read',
      hosts.length >= 8 ? []
        : ['only ' + hosts.length + ' hosts found in index.html \u2014 the '
           + 'addresses were reworded and this check has stopped reading them']);
  }

  /* THE POLICY PAGE IS PAINTED IN THE APP'S OWN TOKENS, and the only thing
     that can prove it is a comparison between the two files. privacy.html
     says in its own stylesheet that it carries "the app's own palette, so the
     page reads as part of it" - and it carried the PRE-REPAINT palette for
     five weeks after the app moved: four of its six tokens existed nowhere in
     index.html, and its gold put every link on the page at 4.27:1 against the
     4.5 AA asks of body text. On the one page a store reviewer reads.

     A COMMENT STATING AN INTENT IS NOT THE MECHANISM, which this project has
     paid for before. Rendering the page catches the ratio (admin.js does);
     only reading both files catches the DRIFT, which is what happens next
     time the app is repainted and nobody remembers this file.

     BY NAME AND VALUE, against index.html's own :root, which is why the two
     stylesheets now spell --mute the same way. A token privacy.html invents
     is as much a fault as one whose value has moved: it is a colour with
     nowhere to follow from. */
  {
    const polPath = __dirname + '/privacy.html';
    const pol = fs.existsSync(polPath) ? fs.readFileSync(polPath, 'utf8') : '';
    const rootOf = text => {
      const at = text.indexOf(':root{');
      if (at < 0) return null;
      const end = text.indexOf('}', at);
      if (end < 0) return null;
      const out = {};
      const re = /(--[a-z-]+)\s*:\s*(#[0-9A-Fa-f]{6})/g;
      let m;
      while ((m = re.exec(text.slice(at, end)))) out[m[1]] = m[2].toUpperCase();
      return out;
    };
    const app = rootOf(src);
    const page = rootOf(pol);
    const drift = [];
    if (!app || !page) {
      drift.push('one of the two :root blocks could not be read \u2014 '
        + 'index.html: ' + (app ? Object.keys(app).length : 'none')
        + ', privacy.html: ' + (page ? Object.keys(page).length : 'none'));
    } else {
      Object.keys(page).forEach(t => {
        if (!app[t]) {
          drift.push('privacy.html defines ' + t + ' and index.html\'s '
            + ':root does not \u2014 a colour with nothing to follow');
        } else if (app[t] !== page[t]) {
          drift.push(t + ' is ' + page[t] + ' on privacy.html and '
            + app[t] + ' in the app \u2014 the page stopped following the '
            + 'repaint');
        }
      });
    }
    check('the privacy policy is painted in the app\'s own tokens ('
      + (page ? Object.keys(page).length : 0) + ')', drift);
    /* AND IT READ SOME. A page whose block stopped parsing would pass with
       nothing compared, which is the shape of every vacuous check here. */
    check('and that comparison had tokens to compare',
      page && Object.keys(page).length >= 5 ? []
        : ['privacy.html yielded ' + (page ? Object.keys(page).length : 0)
           + ' tokens \u2014 the block was reworded and this check has '
           + 'stopped reading it']);
  }

  const PAGES = ['index.html', 'admin.html', 'privacy.html'];
  check('every page the site serves names itself in a tab',
    PAGES.filter(f => fs.existsSync(__dirname + '/' + f))
      .filter(f => !/<link[^>]+rel="(?:shortcut )?icon"/i
        .test(fs.readFileSync(__dirname + '/' + f, 'utf8')))
      .map(f => f + ' declares no favicon \u2014 a browser draws its own '
        + 'generic page glyph for it'));

  check('the theme blocks are where the counter expects them',
    themes.length === 2 ? []
      : ['found ' + themes.length + ' of the 2 theme blocks \u2014 a token '
        + 'definition would be counted as component debt, or a component '
        + 'colour would stop being counted at all']);
  let counted = scale ? src.replace(scale[0], '') : src;
  themes.forEach(t => { counted = counted.replace(t, ''); });
  /* AND COMMENTS COME OUT, which is the lesson the !important ratchet below
     learned in 2026-09-28 and this one did not: a hex inside a comment is a
     measurement being EXPLAINED, not a colour anybody painted. Eight of the
     file's hexes live only in prose - the --mute that measured 4.34, the
     #8A6A28 that was 3.57:1 on the bar - and writing down why a token moved
     made the ratchet fire on the build that moved it. Measured the same way
     it comes DOWN rather than up, which is the only direction it goes (30f).

     BOTH COMMENT FORMS. This file is HTML holding CSS holding JS, so the
     prose that explains a colour is as often <!-- --> as it is a block. */
  counted = counted.replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const hexes = (counted.match(/#[0-9A-Fa-f]{6}\b/g) || []).length;
  const HEX_TODAY = 65;
  /* And the excluded block holds colours and nothing else. */
  check('nothing hides inside the colour scale',
    scale && /(function|=>|document\.|S\.)/.test(scale[0])
      ? ['L.COLOUR_SCALE carries code, not just colours \u2014 the hex '
         + 'ratchet skips this block, so anything in it goes unchecked']
      : []);
  check('no new hard-coded colour outside the theme',
    hexes > HEX_TODAY
      ? [hexes + ' hard-coded hex colours, was ' + HEX_TODAY
         + ' — use a CSS variable so a theme change reaches it']
      : []);
  /* And the allowance cannot rot: if the debt is paid down, the number
     comes with it, or the ratchet stops ratcheting. */
  check('the colour allowance is not stale',
    hexes < HEX_TODAY - 5
      ? ['only ' + hexes + ' hard-coded colours now — lower HEX_TODAY '
         + 'to ' + hexes + ' so the ratchet keeps holding']
      : []);

  /* COMMENTS STRIPPED FIRST. A comment explaining why a carve-out exists
     rather than a second override counted as an override itself, and the
     ratchet fired on a file that had one fewer than before (2026-09-28).
     This app has been caught by the same shape before - a check satisfied by
     a word appearing inside the sentence that forbade it - and a comment
     cannot override a rule, so it cannot be what this is hunting. */
  const bangs = (src.replace(/\/\*[\s\S]*?\*\//g, '')
    .match(/!important/g) || []).length;
  /* THREE, not two: my first baseline counted LINES containing
     !important while the check counts occurrences, and one line carries
     two. A ratchet set from the wrong measurement fires on day one. */
  const BANG_TODAY = 3;
  check('no new !important',
    bangs > BANG_TODAY
      ? [bangs + ' uses of !important, was ' + BANG_TODAY
         + ' — a rule that cannot be overridden is a rule nobody can fix']
      : []);
}

/* EVERY MODAL HAS A WAY OUT. Sixty-three of them build their own body,
   and one without a close is a screen somebody is stuck on. */
{
  const opens = src.match(/openModal\([^,]{0,70}, (?:m|box|sheet) => \{/g)
    || [];
  const trapped = [];
  opens.forEach(o => {
    const at = src.indexOf(o);
    let d = 1, i = at + o.length;
    while (i < src.length && d > 0) {
      if (src[i] === '{') d++;
      else if (src[i] === '}') d--;
      i++;
    }
    if (src.slice(at, i).indexOf('closeModal') < 0) {
      trapped.push(o.slice(11, 50) + ' has no way out');
    }
  });
  check('every modal can be closed', trapped);
}

/* EVERY WRITE THAT CREATES A LIBRARY ENTRY ASKS THE ONE GUARD.
 *
 * BZ, at the publish modal: "Worried that Penelope becomes a dupe." He was
 * right. Consolidating two entries DELETES the losing key, so every path
 * that asks "is this in the library" gets `no` for a key somebody buried on
 * purpose. The contributions path was taught to read the graves months ago
 * and three other paths were not, so the shelf kept offering the losing
 * side back and publishing it recreated it.
 *
 * L.libraryAccepts is the one question. This check says every path that
 * CREATES an entry asks it — a field update does not (the entry already
 * exists and nobody is resurrecting anything), and a delete obviously does
 * not.
 *
 * A RATCHET, not a wall: the one deliberate exception is named, and a new
 * unguarded creation fails. The companion check stops the exception list
 * from rotting.
 */
{
  /* BOTH FILES THAT MAY WRITE THE LIBRARY (2026-10-27). Five of the six
     creation sites moved to admin.html with the admin screens, and this
     check read index.html - so the strongest guard in this file would have
     gone green while looking at the one file that no longer creates
     anything. Where a fault is reported matters, so each file is scanned
     under its own name. */
  const FILES = [{ name: 'index.html', text: src }];
  if (fs.existsSync(__dirname + '/admin.html')) {
    FILES.push({ name: 'admin.html',
      text: fs.readFileSync(__dirname + '/admin.html', 'utf8') });
  }
  /* An admin's Undo restores the exact entry the admin just removed, in
     the same write that lifts the tombstone. That is a deliberate act by
     the only person who can do it, and guarding it would make undo
     impossible. Named, so it is a decision rather than an oversight. */
  const ALLOWED_UNGUARDED = ['lifts the tombstone'];
  const creations = [], unguarded = [];
  FILES.forEach(f => {
  const lines = f.text.split('\n');
  lines.forEach((l, i) => {
    if (!/catalog\/products\/'/.test(l)) return;
    if (/\+ '\/'/.test(l)) return;                         // field update
    /* A TRAILING SEGMENT IS A FIELD, NOT AN ENTRY. This named five fields
       and so had to be edited every time a write touched a sixth - the
       shape of allowance that rots, the way the dead-address guard's list
       of six files did. A creation writes the entry path and stops there;
       anything with a field after it is writing INTO an entry that must
       already exist, which is a different act with a different guard. */
    if (/catalog\/products\/' \+ [^;]*\+ '\/[a-zA-Z]+'/.test(l)) return;
    if (/\/(style|dist|tn|tnSrc|name)'/.test(l)) return;   // named field
    if (/\]\s*=\s*null|:\s*null/.test(l)) return;          // a delete
    /* A READ IS NOT A CREATION. `ref.child('catalog/products/' + key)
       .once('value')` matched, once the guard it feeds sat five lines below
       it rather than one (2026-09-16). */
    if (/\.(once|on)\(\s*'value'/.test(l)) return;
    creations.push(f.name + ':' + (i + 1));
    // The guard is asked within the same block of work, not a file away.
    const near = lines.slice(Math.max(0, i - 30), i + 4).join('\n');
    if (near.indexOf('libraryAccepts') >= 0) return;
    if (ALLOWED_UNGUARDED.some(a => near.indexOf(a) >= 0)) return;
    unguarded.push(f.name + ':' + (i + 1) + '  ' + l.trim().slice(0, 58)
      + '  — creates a library entry without asking L.libraryAccepts');
  });
  });
  check('every write that creates a library entry asks the guard', unguarded);

  /* And the guard is only worth asking if it is TOLD about the merges.
     Passing three arguments leaves `graves` undefined, which reads as "no
     merges have ever happened" and is exactly the bug. */
  /* AND IN BOTH FILES, for the same reason: admin.html asks the guard five
     times and a three-argument call there is the same bug. A.L. is the same
     door under this page's name for the engine. */
  const calls = (src.match(/L\.libraryAccepts\([^;]*?\);/g) || [])
    .concat(FILES.filter(f => f.name !== 'index.html')
      .map(f => f.text.match(/A?\.?L\.libraryAccepts\([^;]*?\);/g) || [])
      .reduce((a, b) => a.concat(b), []));
  const blind = calls
    .filter(c => c.split(',').length < 4)
    .map(c => c.replace(/\s+/g, ' ').slice(0, 66) + '  — no graves argument');
  check('and every call tells it about the merges', blind);

  /* The allowance cannot rot. If the creation sites drop, the exception
     may already be gone with them. */
  /* Measured 2026-10-27, across both files, after the library admin moved.
     Five, all of them in admin.html: index.html creates nothing in the
     library any more, it offers. The allowance above still names something
     real - the Undo that lifts a tombstone went to admin.html with the rest
     of the admin, and is the one creation there that may skip the guard. */
  const CREATIONS_TODAY = 5;
  check('the library-write allowance is not stale',
    creations.length < CREATIONS_TODAY
      ? ['only ' + creations.length + ' library creation sites now, was '
         + CREATIONS_TODAY + ' — lower CREATIONS_TODAY and re-check whether '
         + 'ALLOWED_UNGUARDED still names anything real']
      : []);
}

/* EVERY RUNG THE LADDER DECLARES IS PINNED BY AN ASSERTION, AND THE
 * CLASSIFIER IS DRIVEN WITH ITS SEED FIELDS MISSING.
 *
 * BZ, at the guest ladder seeded with a bottle that is not in the catalog:
 * why show Jack family in next door when clearly house. Because the seed
 * was typed in and came back with a name and no distillery, and the house
 * branch is guarded on the field being present on BOTH sides — so the
 * missing field did not fail, it fell through to a weaker answer. That is
 * the shape worth guarding, not the bottle: a classifier that downgrades
 * quietly when an optional input is absent.
 *
 * Two ratchets. A rung nobody asserts can be wrong for as long as nobody
 * looks, and the absent-seed cases are the ones that were missing when
 * this shipped, so the suite has to keep carrying them.
 */
{
  const ladderBlock = src.slice(src.indexOf('L.LADDER = ['),
    src.indexOf('L.LADDER = [') + 900);
  const rungs = [...new Set((ladderBlock.match(/\{ id: '([a-z]+)'/g) || [])
    .map(m => m.split("'")[1]))];
  const suite = fs.readFileSync(__dirname + '/killer-bs-test.js', 'utf8');
  check('every rung the ladder declares is pinned by an assertion',
    rungs.filter(r => suite.indexOf("'" + r + "'") < 0)
      .map(r => 'rung ' + r + ' is declared and no assertion expects it'));

  /* The classifier must still be driven with the seed fields absent. Named
     by the expected value rather than by the wording of the assertion, so
     a rewrite of the test prose does not break the gate (rule 30c). */
  const drivesEmpty = /L\.rungOf\(\s*\{\s*\}/.test(suite)
    && /L\.rungOf\(\s*\{\s*name:[^}]*\}\s*,/.test(suite);
  check('the rung classifier is still driven with its seed fields missing',
    drivesEmpty ? []
      : ['nothing calls L.rungOf with an empty seed and a name-only seed '
         + '\u2014 that pair is what caught a dist-less seed calling its '
         + 'own house "different maker"']);
}

/* AND THE INVENTORY ITSELF IS CHECKED.
 *
 * A declaration nobody validates rots into decoration. An action naming a
 * function that no longer exists enforces nothing and says it passed; an
 * `allow` entry for a screen that was deleted is a hole left open for a
 * reason that expired. Both fail silently and look green, which is the
 * exact shape of the problem the inventory was written to end.
 */
{
  const bad = [];
  const acts = ENGINE.ACTIONS || [];
  if (!acts.length) bad.push('the inventory is empty');
  acts.forEach(act => {
    if (!act.id) bad.push('an action with no name');
    /* WHICH FILE THE DOOR IS IN. An action may name `where`; without one it
       is index.html's, which is what every action was before admin.html
       existed. A declaration that cannot say which file would have to look
       for its door in the wrong one and pass by failing to find it. */
    const WHERE = { 'index.html': codeOnly, 'admin.html': ADMIN };
    const inFile = act.where || 'index.html';
    if (!WHERE[inFile]) {
      bad.push('"' + act.id + '" names the file ' + inFile
        + ', which this check does not read');
    }
    (act.through || []).concat(act.pressed || [], act.inner || []).forEach(fn => {
      /* The function it names has to be real, and has to be DEFINED in the
         file the action says it is in rather than merely mentioned. */
      const def = new RegExp('(?:function |L\\.)' + fn + '\\s*[=(]');
      if (!def.test(WHERE[inFile] || '')) {
        bad.push('"' + act.id + '" routes through ' + fn
          + ', which is not defined in ' + inFile);
      }
    });
    if (!(act.through || []).length) {
      bad.push('"' + act.id + '" names no shared function, so it enforces '
        + 'nothing');
    }
    Object.keys(act.allow || {}).forEach(who => {
      if (!act.allow[who] || act.allow[who].length < 12) {
        bad.push('"' + act.id + '" allows ' + who + ' with no reason given');
      }
    });
  });
  /* NO TWO ACTIONS SHARE A NAME, or one silently replaces the other. */
  const ids = acts.map(a => a.id);
  if (new Set(ids).size !== ids.length) {
    bad.push('two actions share a name');
  }
  check('the action inventory names real functions and gives its reasons',
    bad);
}

/* THE RETIRED ADDRESS.
 *
 * The repo was renamed from Bottle-Tracker to Bottlefolio, and GitHub Pages
 * does not follow a rename: that address answers 404. On 2026-09-15 two
 * places still named it - the iPhone sign-in help, which sent people to a
 * dead page, and SHELF_URL in Code.gs, which four enrichment jobs fetch
 * their catalog from. Nothing caught either, because nothing here read a
 * URL.
 *
 * IT READ A NAMED LIST OF SIX FILES, AND THE LIST WAS THE FAULT. On
 * 2026-11-02 lookup.js was found still carrying the dead address in its own
 * SHELF_URL - an Apps Script ancestor of Code.gs saved under a .js name, in
 * no push list, named by no harness and reached by no check. It sat outside
 * this guard for seven weeks because the scope was a list, and a list holds
 * only the files somebody remembered to type into it. The scope is now
 * every authored file in the project, and the few that may carry the
 * address are named WITH THE REASON, the way an action's `allow` is.
 *
 * What is not read, and why: node_modules and __pycache__ are not ours;
 * _superseded IS the record of retired things and holds them on purpose;
 * refcache is fetched data rather than authored; shots and pics are images;
 * and the named lock copies are frozen cuts of index.html, which IS read -
 * audit.py would refuse an edited lock anyway, so a fault found in one
 * would be a fault nobody could fix.
 */
{
  const dead = 'github.io/Bottle-Tracker';
  /* MAY CARRY IT, WITH THE REASON. */
  const allow = {
    'CHANGELOG.md':
      'the record of the rename, which cannot say what moved without naming it',
    'consistency.js':
      'this check explains itself, and that means quoting the address it forbids'
  };
  const SKIP_DIR = {
    node_modules: 1, _superseded: 1, __pycache__: 1, '.git': 1,
    refcache: 1, shots: 1, pics: 1
  };
  const TEXT = /\.(js|gs|mjs|cjs|html|htm|py|json|yml|yaml|md|css|txt|csv)$/i;
  const LOCK = /^bottlefolio-v[\d.]+(\.html|-sw\.js|-admin\.html)$/;
  const where = [];
  const walk = dir => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
      const full = dir + '/' + e.name;
      if (e.isDirectory()) { if (!SKIP_DIR[e.name]) walk(full); return; }
      if (!TEXT.test(e.name) || LOCK.test(e.name)) return;
      const rel = full.slice(__dirname.length + 1);
      if (allow[rel]) return;
      let body;
      try { body = fs.readFileSync(full, 'utf8'); } catch (err) { return; }
      if (body.indexOf(dead) >= 0) where.push(rel + ' names the retired address');
    });
  };
  walk(__dirname);
  /* AN ALLOWANCE NOBODY NEEDS IS ONE NOBODY WILL REMOVE, so a file allowed to
     name the address and no longer naming it is a fault of its own - that is
     what kept this check honest when the scope was a list, and the list is
     what failed. A reason is required for the same cause as an action's. */
  Object.keys(allow).forEach(rel => {
    const p = __dirname + '/' + rel;
    const body = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    if (body.indexOf(dead) < 0) {
      where.push(rel + ' is allowed to name the retired address and does not');
    }
    if (allow[rel].length < 12) {
      where.push(rel + ' is allowed with no reason given');
    }
  });
  check('nothing points at the retired Bottle-Tracker address', where);
}

/* THE ACTION INVENTORY.
 *
 * BZ: why, after so many builds, so many tests and so many scans, did we
 * just find this now — literally the same stuff, 3x, done 3 ways.
 *
 * Because nothing here ever asked "is this the same as that?". Every check
 * anchors to a stated promise, and nobody had stated that three screens
 * photograph a bottle the same way. L.ACTIONS states it. This enforces it.
 *
 * For each declared action: find every site performing it, and fail any
 * that does not go through the one shared function. Sites that
 * legitimately differ are named in the action's `allow` WITH THE REASON,
 * so the exceptions are a short readable list rather than a silence.
 */
{
  const lines = codeOnly.split('\n');
  const srcLines = src.split('\n');
  const realLine = txt => {
    const t = txt.trim();
    const at = srcLines.findIndex(x => x.trim() === t);
    return at >= 0 ? (at + 1) : '?';
  };
  /* The enclosing function of a line, which is how a site is named. */
  const owner = i => {
    for (let j = i; j >= 0; j--) {
      const m = lines[j].match(/^(?:async )?function ([a-zA-Z0-9_]+)/);
      if (m) return m[1];
    }
    return '(top level)';
  };

  const bad = [];
  (ENGINE.ACTIONS || []).forEach(act => {
    /* THIS CHECK READS index.html. An action whose door is in another file
       has its own check below; running this one over it would look at the
       wrong lines and pass. */
    if ((act.where || 'index.html') !== 'index.html') return;
    const through = act.through[0];
    const rx = new RegExp('\\b' + through + '\\(');
    lines.forEach((l, i) => {
      if (!rx.test(l)) return;
      if (/^(?:async )?function /.test(l)) return;      // the definition
      const who = owner(i);
      /* A site named in `allow` is a deliberate exception and its reason
         is on record. */
      if (Object.keys(act.allow || {}).some(k =>
        who.toLowerCase().indexOf(k.split(' ')[0].toLowerCase()) >= 0)) return;
      const near = lines.slice(Math.max(0, i - 16), i + 40).join('\n');
      /* Only the ones a person pressed: a site that reports to a message
         element or a button is one somebody is waiting on. */
      const isPressed = /lookMsg|say\(|buttonWorking/.test(near);
      (act.pressed || []).forEach(need => {
        if (!isPressed) return;
        if (near.indexOf(need) >= 0) return;
        bad.push('index.html:' + realLine(l) + '  ' + who + ' performs "'
          + act.id + '" without ' + need);
      });
    });
  });
  check('every screen performs an action the one declared way', bad);
}

/* AND NOTHING GOES ROUND THE DOOR.
 *
 * The check above looks at the sites that USE an action's door. It never
 * saw a site that skipped it - which is exactly what NEXT-THREE #2 found on
 * v2.4.4: the offer reader said what the shelf thinks of a bottle in its
 * own words while the shop and the bar went through fitTwoWays. An action
 * that names `inner`, the answer living behind its door, makes a direct
 * call to that answer from anywhere but the door a failure - unless the
 * site is named in `allow`, with its reason.
 */
{
  const lines = codeOnly.split('\n');
  const srcLines = src.split('\n');
  const realLine = txt => {
    const tt = txt.trim();
    const at = srcLines.findIndex(x => x.trim() === tt);
    return at >= 0 ? (at + 1) : '?';
  };
  /* The enclosing function, whether declared plainly or on L. */
  const owner = i => {
    for (let j = i; j >= 0; j--) {
      const m = lines[j].match(/^(?:async )?function ([A-Za-z0-9_]+)/)
        || lines[j].match(/^L\.([A-Za-z0-9_]+)\s*=\s*function/);
      if (m) return m[1];
    }
    return '(top level)';
  };
  /* A DRAWING ACTION IS A SCREENS ACTION. An engine function reading the
     same value is deciding with it, not showing it - weighting a tally,
     counting what is left to ask - and policing those would mean a named
     exception per reader, which is the curation a rule exists instead of.
     `half: 'screens'` says so once. */
  /* READ OFF `src`, NOT `codeOnly`. The banner IS a comment, and codeOnly
     blanks comments - so indexOf answered -1 there, slice(0,-1) took almost
     the whole file, and every line in the app counted as engine: the check
     could not fail. The two texts are line-for-line, because comments are
     blanked in place rather than removed. */
  const bannerAt = src.indexOf('STATE + RENDER');
  if (bannerAt < 0) throw new Error('the engine anchor is gone');
  const firstScreenLine = src.slice(0, bannerAt).split('\n').length - 1;
  const bad = [];
  (ENGINE.ACTIONS || []).forEach(act => {
    if ((act.where || 'index.html') !== 'index.html') return;
    (act.inner || []).forEach(fn => {
      const rx = new RegExp('\\bL\\.' + fn + '\\(');
      lines.forEach((l, i) => {
        if (!rx.test(l)) return;
        if (act.half === 'screens' && i < firstScreenLine) return;
        const who = owner(i);
        if ((act.through || []).indexOf(who) >= 0) return;
        if (Object.keys(act.allow || {}).indexOf(who) >= 0) return;
        bad.push('index.html:' + realLine(l) + '  ' + who + ' calls ' + fn
          + ' directly - "' + act.id + '" goes through ' + act.through[0]);
      });
    });
  });
  check('nothing answers a declared action by going round its door', bad);
}

/* AND THE ADMIN PAGE'S OWN DOOR, CHECKED IN THE ADMIN PAGE.
 *
 * The two checks above read index.html. admin.html asks the same lookup
 * service and, since 2026-10-27, is declared in L.ACTIONS as doing it
 * through adminService - because postWithRetry's retry, lane queue and wake
 * lock are a phone's problems and copying 135 lines of them onto a desktop
 * page would be a second copy of the app's most-tested path rather than a
 * second door to a service.
 *
 * A declaration nobody validates is decoration, which this file says about
 * its own inventory two checks up. So: anything in admin.html that names the
 * lookup address must be inside the declared door. Before this existed,
 * every call that file made was outside every guard here.
 *
 * Proven red before being trusted: a fetch of A.lookupUrl written into
 * countOffers was reported, and the same fetch inside adminService was not.
 */
{
  /* BY THE FILE IT NAMES, not by words in its id. Picking it with
     id.indexOf('lookup service') meant renaming the action to "...from
     somewhere" still satisfied this check, which a mutant found at once:
     the matcher, not the rule, was what the declaration had to satisfy. */
  const act = (ENGINE.ACTIONS || []).filter(a => a.where === 'admin.html')[0];
  const bad = [];
  if (!ENGINE.ACTIONS || !ENGINE.ACTIONS.length) {
    bad.push('the inventory is empty, so nothing declares the admin door');
  } else if (!act) {
    bad.push('no action declares how admin.html reaches the lookup service');
  } else if (!fs.existsSync(__dirname + '/admin.html')) {
    bad.push('admin.html is declared in L.ACTIONS and is not beside this file');
  } else {
    const door = act.through[0];
    /* Comments blanked, lines kept: the door's own comment explains what it
       is NOT (postWithRetry), and a check that reads that sentence as a call
       is the green-for-the-wrong-reason fault this file keeps finding. */
    const lines = blankComments(
      fs.readFileSync(__dirname + '/admin.html', 'utf8')
        .replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '))
    ).split('\n');
    /* Which function each line is in, by walking back to its declaration. */
    const owner = i => {
      for (let j = i; j >= 0; j--) {
        const m = lines[j].match(/^(?:async )?function ([A-Za-z0-9_$]+)/);
        if (m) return m[1];
      }
      return '(top level)';
    };
    let defined = false;
    lines.forEach((l, i) => {
      if (new RegExp('^(?:async )?function ' + door + '\\b').test(l)) {
        defined = true;
      }
      /* REACHING IT IS BUILDING THE REQUEST, not naming the address. The
         engine door that turns the address into a url for one question is
         A.L.lookupUrl, and a fetch of the address is the other way to do
         it. Asking `if (!A.lookupUrl)` - whether a service is configured at
         all - is neither, and the first version of this check reported four
         of those as faults. A check that reports correct code gets switched
         off, which is why it reads a call. */
      const builds = /A\.L\.lookupUrl\s*\(/.test(l);
      const fetches = /\bfetch\s*\(/.test(l) && /lookupUrl/.test(l);
      if (!builds && !fetches) return;
      const who = owner(i);
      if (who === door) return;
      bad.push('admin.html:' + (i + 1) + '  ' + who
        + ' reaches the lookup service directly - "' + act.id
        + '" goes through ' + door);
    });
    if (!defined) {
      bad.push('admin.html does not define ' + door
        + ', which L.ACTIONS says is its door to the lookup service');
    }
  }
  check('the admin page reaches the lookup service one way', bad);
}

/* EVERY LOOKUP BUTTON BEHAVES THE SAME.
 *
 * BZ: the bottle lookup for shop and taste are very different — and then,
 * on what he wanted instead: I'd prefer the look ups to operate the same
 * from a user pov even if one brings back or need more data. They had
 * drifted in three ways at once. One grew a filling bottle on its button
 * and the other still put a note at the far end of a row. One printed the
 * raw exception on screen, internals and all. And an answer with no bottle
 * in it was "nothing known yet, add it by name" on one and a red failure
 * on the other, for the same event.
 *
 * Whether a screen needs a proof to accept the answer is internal. What a
 * person sees is not, so the three user-facing pieces are shared and this
 * fails when a lookup handler stops using one of them.
 */
{
  /* REAL LINE NUMBERS. codeOnly has the comments stripped out, so its line
     numbers are not the file's — reporting them sent me to publishBatch
     looking for a lookup. The scan still runs on the stripped code, and
     the number is found by locating the line in the real source. */
  const lines = codeOnly.split('\n');
  const srcLines = src.split('\n');
  const realLine = txt => {
    const t = txt.trim();
    const at = srcLines.findIndex(x => x.trim() === t);
    return at >= 0 ? (at + 1) : '?';
  };
  const bad = [];
  lines.forEach((l, i) => {
    if (!/await askLookup\(/.test(l)) return;
    /* The handlers a person presses: the ones that report to a message
       element. A background fill has nobody watching it. */
    const near = lines.slice(Math.max(0, i - 14), i + 40).join('\n');
    if (!/lookMsg|say\(/.test(near)) return;
    if (!/buttonWorking\(/.test(near)) {
      bad.push('index.html:' + realLine(l) + '  a lookup a person presses '
        + 'with no progress on its control');
    }
    if (!/lookupFailSay/.test(near)) {
      bad.push('index.html:' + realLine(l) + '  a lookup that reports its '
        + 'failure in its own words rather than the shared sentence');
    }
  });
  check('every lookup a person presses behaves the same', bad);
}

/* EVERY SERVICE CALL GOES THROUGH THE ONE DOOR.
 *
 * BZ: check everywhere for this same shape. postWithRetry carries the
 * timeout, the 404 retry, the wake lock and the service queue. askService
 * used a raw fetch because it asks with its question in the URL rather
 * than in a body — so it alone had none of the four, which is why a shelf
 * upload recovered from a 404 and a lookup gave up on the identical one.
 * The door takes a GET now.
 *
 * A raw fetch of a LOCAL file is not this: map.json, data.json and a blob
 * URL are not the service and have nothing to retry.
 */
{
  const lines = codeOnly.split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    if (!/\bfetch\(/.test(l)) return;
    const near = lines.slice(Math.max(0, i - 3), i + 3).join('\n');
    if (/postWithRetry/.test(near)) return;        // the door itself
    if (/'\.\/|"\.\//.test(l)) return;              // a file beside the app
    if (/blob|dataURL|createObjectURL/.test(near)) return;
    if (/lookupUrl|S\.lookupUrl|script\.google/.test(near)) {
      bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 50)
        + '  \u2014 the service reached without the retry, the wake lock '
        + 'or the queue');
    }
  });
  check('every service call goes through the one door', bad);
}

/* A SNAPSHOT WALK MAY NOT RETURN A VALUE (2026-09-30).
 *
 * A Firebase DataSnapshot's forEach cancels the walk when the callback returns
 * true. An arrow with an EXPRESSION body returns that expression, and what
 * gets written there is almost always truthy: push() returns the new length,
 * an assignment returns the value, a counter returns the count.
 *
 * `snap.forEach(c => uids.push(c.key))` therefore stopped after ONE child, on
 * every node it read, for days - the buddy list came back "1 of 3" on every
 * boot and the app papered over it with three extra reads off the directory.
 * When the directory was slow the compensation had nothing to work with and
 * every buddy read as not sharing (BZ, 2026-09-30: "You broke all sharing").
 *
 * So: a callback on a snapshot walk takes a block body. It may still return
 * early with a bare `return`, which is undefined and does not cancel; what it
 * may not do is hand back a value by accident.
 */
{
  const bad = [];
  /* The snapshot names this app uses. A plain Array.forEach is unaffected -
     it ignores what the callback returns - so this is deliberately narrow. */
  const SNAP = /\b(snap|snapshot|sn|dir|who)\.forEach\(\s*(?:\(\s*[\w,\s]*\)|[\w$]+)\s*=>\s*([^{\s])/;
  blankComments(src).split('\n').forEach((l, i) => {
    const m = l.match(SNAP);
    if (!m) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 52)
      + '  \u2014 an expression body returns a value, and a truthy one '
      + 'cancels the walk');
  });
  check('a snapshot walk cannot cancel itself by accident', bad);
}

/* AN ASK IS WITHDRAWN WHERE IT LIVES (2026-09-30).
 *
 * A request lives under the account being asked - requests/<them>/<me> - so
 * forgetting it on this device changes nothing for anybody else. "Give up on
 * it" cleared S.asked and left the record there for ever, which is how an ask
 * to an account deleted thirty-six minutes earlier was still sitting in the
 * database, and still on the screen of the person who sent it.
 *
 * The third time in two days that something with two ends was cleared at one:
 * the account wipe, the share record, and now this. So it gets a check rather
 * than a resolution to be careful.
 *
 * AND THE ACCOUNT'S OWN COPY IS STAMPED, NOT REMOVED (2026-11-02). Removing
 * it was the second attempt and it failed for a reason nothing here was
 * looking at: `asked` is in SYNC_MERGE and mergeSyncValue ends in
 * Object.assign({}, local, remote), so a merge can only ADD keys. A key the
 * account no longer holds survives on whichever device still has it, and
 * that device pushes it back. So the check is no longer "is it deleted at
 * both ends" but "does a value travel" - a `dropped` stamp merges like any
 * other value and wins, where an absence cannot.
 */
{
  const bad = [];
  const lines = blankComments(src).split('\n');
  const all = lines.join('\n');
  /* READ THE WITHDRAWAL BY NAME, not a window of lines under the button's
     label. The window was 26 lines forward from 'Give up on it', and the
     day those writes moved up into withdrawAsk() the window found no
     S.asked at all, took that to mean it was looking at the wrong button,
     and returned - so this passed with the whole withdrawal gutted. A
     mutant proved it: strip the stamp and both writes and it still said
     yes. A guard that decides it is not looking at the thing is a guard
     that cannot fail. */
  const fnBody = (name) => {
    const a = all.indexOf('function ' + name + '(');
    if (a < 0) return null;
    const b = all.indexOf('\nfunction ', a + 1);
    return all.slice(a, b < 0 ? all.length : b);
  };
  const body = fnBody('withdrawAsk');
  if (!body) {
    bad.push('withdrawAsk has gone - nothing holds the withdrawal, and '
      + 'every caller is writing its own');
  } else {
    const req = /fbDropRequest\(/.test(body);
    const mine = /fbDropAsked\(/.test(body);
    /* AND THE LOCAL COPY IS STAMPED TOO: a local key the account has
       stamped would simply be handed back by the merge, so a delete here
       is the old bug wearing the new call. */
    const kept = /dropped:/.test(body) && /S\.asked = /.test(body)
      && !/delete /.test(body);
    const says = [];
    if (!req) says.push('leaves requests/<them>/<me> behind');
    if (!mine) says.push('leaves this account’s own asked/<them>, which '
      + 'is merged on load and hands the ask straight back');
    if (!kept) says.push('does not stamp the local copy, so the merge '
      + 'hands the ask back on the next load');
    if (says.length) bad.push('withdrawAsk ' + says.join(', and '));
  }
  /* AND EVERY WAY OUT GOES THROUGH IT. A second place writing those three
     things is a second withdrawal to keep in step (rule 30d). */
  lines.forEach((l, i) => {
    if (!/Give up on it/.test(l)) return;
    const near = lines.slice(i, i + 20).join('\n');
    if (!/withdrawAsk\(/.test(near)) {
      bad.push('index.html:' + (i + 1) + '  the Give up button does not go '
        + 'through withdrawAsk');
    }
  });
  /* AND THE APP WITHDRAWS ONE TO A DELETED ACCOUNT WITHOUT BEING ASKED.
     The tombstone is proof the account is gone, so 'no answer is coming'
     beside a button asking whether to give up is a question with one
     answer that the app already had. */
  {
    const a = all.indexOf('askTombstone(w.uid)');
    const near = a < 0 ? '' : all.slice(a, a + 900);
    if (a < 0) {
      bad.push('nothing asks whether the account is still there');
    } else if (!/withdrawAsk\(/.test(near)) {
      bad.push('an ask to a deleted account is drawn and left for the '
        + 'person to withdraw - the tombstone already settles it');
    }
  }
  /* And the withdrawal exists at all, since a check for a call is worth
     nothing if the thing it calls has gone. */
  if (!/function fbDropRequest\s*\(/.test(src)) {
    bad.push('fbDropRequest has gone - nothing can withdraw an ask');
  }
  if (!/function fbDropAsked\s*\(/.test(src)) {
    bad.push('fbDropAsked has gone - the merge will restore every ask '
      + 'anybody gives up on');
  }
  /* AND IT WRITES RATHER THAN REMOVES. A withdrawal that calls .remove() on
     the account's copy is the shape that failed twice. */
  if (/function fbDropAsked\s*\([^)]*\)\s*\{[\s\S]{0,400}?\.remove\(\)/
      .test(src)) {
    bad.push('fbDropAsked removes the entry - an absence does not survive '
      + 'mergeSyncValue, which can only add keys');
  }
  /* AND L.askState READS THE STAMP, or the record travels and nothing
     looks at it. The function is sliced out by its own two ends rather
     than searched within a character window: the window was 900, the
     comment explaining the stamp pushed the code to 1096, and the check
     went red over how much prose sits in the middle. */
  {
    const a = src.indexOf('L.askState = function');
    const b = a < 0 ? -1 : src.indexOf('\nL.', a + 1);
    const body = a < 0 ? '' : src.slice(a, b < 0 ? src.length : b);
    if (!/\.dropped\b/.test(body)) {
      bad.push('L.askState does not read the dropped stamp - the '
        + 'withdrawal would sync and still show as a wait');
    }
  }
  check('giving up on an ask withdraws it, not just forgets it', bad);
}

/* ONE PLACE MAY INVENT A NAME (2026-09-30).
 *
 * BZ, reading his own Buddies tab: "who is Somebody . P3bIGp". It was a test
 * account he had removed, and the app knew its name - a share is written
 * {at, name} so that a buddy who stops being findable is still nameable.
 *
 * Two fallbacks is what broke it. fbSharesMine looked only in the directory,
 * found nothing because the account was gone, invented "Somebody . <uid>" and
 * passed it along AS A NAME; L.buddyRows, holding the real fallback, then had
 * to test for the word to know a name was not one. The record's own name was
 * never read by either.
 *
 * So: exactly one place may build that stub. A second one means two answers to
 * "what do we call this person", and the one that runs first wins by accident.
 */
{
  const stub = /Somebody\s*(?:\\u00b7|\u00b7)/g;
  const found = [];
  blankComments(src).split('\n').forEach((l, i) => {
    if (stub.test(l)) found.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 54));
    stub.lastIndex = 0;
  });
  check('only one place invents a name for somebody it cannot name',
    found.length === 1 ? [] : (found.length
      ? found.map(f => f + '  \u2014 ' + found.length + ' places build the stub')
      : ['nothing builds it any more \u2014 an account with no name '
         + 'anywhere now shows blank']));
}

/* A FAULT THE AUDIT HAS NO WORDS FOR IS COMPUTED AND NEVER SHOWN (2026-10-01).
 *
 * L.rowFaults decides that a row contradicts itself and names the fault; the
 * intake refuses the row on that, and L.ROW_FAULT_SAYS carries the words that
 * put it on the Clean up screen. Five ids added in v2.6.63 had no words, so
 * sixty-four contradicting rows sat in the library while the screen said
 * "Nothing contradicts itself". A check that computes a fault and cannot show
 * it reads as a clean library, which is worse than no check.
 *
 * Both directions: an id with no words is invisible, and words for an id
 * nothing emits is a line nobody will ever delete.
 */
{
  /* A FUNCTION ENDS AT `};` AND A TABLE AT `];`, and reading for the wrong one
     returns nothing - which made this check report every id as missing the
     first time it ran, red for the right reason by accident. */
  const body = (name, close) => {
    const at = src.indexOf('L.' + name + ' =');
    if (at < 0) return '';
    const end = src.indexOf('\n' + close, at);
    return end < 0 ? '' : src.slice(at, end);
  };
  const idsIn = (text) => [...new Set((text.match(/id: '([a-z]+)'/g) || [])
    .map(m => m.slice(5, -1)))].sort();
  /* ROW FAULTS, WHEREVER THEY ARE RAISED. They were all in rowFaults until the
     cask-field three moved into L.finFaults to stay under the line ceiling, and
     this then called all three words for a fault nothing emits. Where a fault is
     raised is not this check's business: the question is whether every id has
     words and every set of words has an id. */
  const faultSrc = body('rowFaults', '};');
  /* AND A HELPER MAY TAKE MORE THAN THE ROW. This matched `L.x(p)` exactly,
     so L.homeFault(p, houses) was invisible and its words read as words for
     a fault nothing emits. The name is still the characters between `L.`
     and the last three, since both shapes end in three. */
  const emits = idsIn(faultSrc + (faultSrc.match(/L\.(\w+)\(p[,)]/g) || [])
    .map(c => body(c.slice(2, -3), '};')).join('\n'));
  const said = idsIn(body('ROW_FAULT_SAYS', '];'));
  const bad = [];
  emits.forEach(id => {
    if (said.indexOf(id) < 0) {
      bad.push(id + ' \u2014 rowFaults emits it and nothing shows it');
    }
  });
  said.forEach(id => {
    if (emits.indexOf(id) < 0) {
      bad.push(id + ' \u2014 the audit has words for a fault nothing emits');
    }
  });
  if (!emits.length) bad.push('rowFaults names no fault at all \u2014 read it');
  check('every row fault has words that show it', bad);
}

/* ONE WAY OUT OF THE APP WITH A FILE (2026-09-29).
 *
 * iOS users reported having no download option, and six buttons each built
 * their own anchor - while downloadCsv sat there labelled "ONE DOWNLOAD, THREE
 * CALLERS" and three of the six ignored it, copying its BOM comment across
 * instead. A comment claiming a door is not a door.
 *
 * So: the object URL and the download attribute are both named here, because
 * either one outside saveFile is a second way out, and a second way out is how
 * one platform fault reached six buttons.
 */
{
  const bad = [];
  const lines = blankComments(src).split('\n');
  /* The function each line is inside, by the last one declared above it. Only
     a declaration in column ONE counts: saveFile's own inner `anchor` arrow is
     indented, and reading that as the enclosing function reported the door as
     its own offender. */
  let inside = '(top level)';
  lines.forEach((l, i) => {
    const d = l.match(/^(?:function\s+([A-Za-z_$][\w$]*)|const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function|\())/);
    if (d) inside = d[1] || d[2];
    if (!/\.download\s*=|URL\.createObjectURL/.test(l)) return;
    if (inside === 'saveFile') return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 50)
      + '  \u2014 in ' + inside + ', not saveFile: a second way out with a file');
  });
  check('a file leaves the app through one door', bad);
}

/* A KEY PUT FIRST IS ONLY A SUGGESTION (2026-09-29).
 *
 * `Object.assign({ k: key }, record)` assigns the record second, so a record
 * carrying its own `k` wins and the row is keyed by whatever the record says.
 * 150 of 759 live library entries carry a `k` from before the keys were slugs,
 * and four engine sites read the library that way: for a fifth of the library
 * `row.k` was a display name. libfill built its ledger under those and Firebase
 * refused the write for the full stop in "James E. Pepper Barrel Proof".
 *
 * The map is read in ONE place now, L.libraryRows. This forbids the shape
 * itself rather than that one function, because the trap is the argument order
 * and it is just as wrong on any other record. No exceptions: a check with a
 * carve-out is how two of this project's guards turned into decoration.
 */
{
  const bad = [];
  [['index.html', src], ['libfill.js', fs.readFileSync(
    __dirname + '/libfill.js', 'utf8')]].forEach(([file, text]) => {
    blankComments(text).split('\n').forEach((l, i) => {
      if (!/Object\.assign\(\s*\{\s*k\s*:/.test(l)) return;
      bad.push(file + ':' + (i + 1) + '  ' + l.trim().slice(0, 56)
        + '  \u2014 the key is assigned first, so the record overrides it');
    });
  });
  check('a key is never assigned before the record that could overrule it',
    bad);
}

/* THE LIBRARY IS READ AS ROWS IN ONE PLACE (2026-09-29).
 *
 * The screens half had `libraryRows` and it was right; the engine typed the
 * three lines out four times and got them backwards every time, where no
 * harness could see them. Turning the keyed map into rows is one question.
 */
{
  const bad = [];
  [['index.html', src], ['libfill.js', fs.readFileSync(
    __dirname + '/libfill.js', 'utf8')]].forEach(([file, text]) => {
    const lines = blankComments(text).split('\n');
    lines.forEach((l, i) => {
      /* Object.keys(x).map(k => ... ) building a row out of x[k]. */
      if (!/Object\.keys\([^)]*\)[\s\S]{0,40}\.map\(k =>/.test(l)) return;
      if (!/Object\.assign|\{\s*k\s*:/.test(l)) return;
      if (/L\.libraryRows = /.test(lines[i - 1] || '')) return;
      bad.push(file + ':' + (i + 1) + '  ' + l.trim().slice(0, 56)
        + '  \u2014 reads a keyed map as rows; L.libraryRows does that');
    });
  });
  check('the keyed library is turned into rows in one place', bad);
}

/* ONE DOOR TO THE FLAVOUR WORDS (v2.5.46).
 *
 * L.PALATE is a table of 80 terms and their spellings. The reason it is a
 * table and not a pile of regexes spread through the code is the fault this
 * project keeps making: the lookup limit was checked in seven places with
 * four wordings, and twenty-one functions each spelled out that two names
 * are one bottle. A vocabulary is exactly the kind of thing that gets
 * copied, so only L.palateIndex may read it, and everything else asks
 * L.palateTerms or L.palateOf.
 */
{
  const lines = codeOnly.split('\n');
  const bad = [];
  let inDoor = false;
  lines.forEach((l, i) => {
    if (/L\.palateIndex\s*=\s*function/.test(l)) inDoor = true;
    else if (inDoor && /^\};/.test(l)) inDoor = false;
    if (inDoor) return;
    if (/L\.PALATE\s*=/.test(l)) return;               // the table itself
    if (!/L\.PALATE(?![_A-Za-z])/.test(l)) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 60)
      + '  — the flavour table read outside L.palateIndex');
  });
  check('only one function reads the palate table', bad);
}

/* ONE DOOR TO "DID THE LOOKUP MAKE THIS?" (v2.5.48).
 *
 * The boolean lived inside `src` beside the provenance stamps, so one word
 * meant two things and the guard over the stamps had to be told to ignore it.
 * It has its own field now, and L.fromLookup reads both shapes because stored
 * accounts still carry the old one. Anything else reaching into src.lookup is
 * a fifth copy of that knowledge.
 */
{
  const lines = codeOnly.split('\n');
  const bad = [];
  let inDoor = false;
  lines.forEach((l, i) => {
    if (/L\.fromLookup\s*=\s*function/.test(l)) inDoor = true;
    else if (inDoor && /^\};/.test(l)) inDoor = false;
    if (inDoor) return;
    if (!/\.lookup\b/.test(l)) return;
    if (!/src\s*(?:\.|\[)/.test(l) && !/\{\s*lookup\s*:/.test(l)) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 60)
      + '  \u2014 the lookup flag read outside L.fromLookup');
  });
  check('only one function reads the lookup flag', bad);
}

/* NO SECOND VOCABULARY (v2.5.50).
 *
 * This is the check that was missing. L.FLAVORS held forty flavour families as
 * regexes from 2026-09-17; L.PALATE was written on 2026-09-26 without finding
 * it, and for a day the app carried two tables answering "what does this taste
 * of" - 28 names in common, different words for the same bottle. The
 * duplicate-rule check could not see it because a table of regexes and a table
 * of spellings do not reduce to the same shape.
 *
 * So this one counts flavour words instead: any top-level L table that names
 * six or more of the vocabulary's own terms is a second vocabulary, whatever
 * shape it is written in. The three that legitimately do are named.
 */
{
  /* The tables that are allowed to name flavours: the vocabulary itself, its
     coarse layer, its family list, and the curated list of words a flight may
     be built around. */
  const ALLOWED = ['L.PALATE', 'L.PALATE_LAYER', 'L.PALATE_FAMILIES',
    'L.FLAVOUR_WORDS'];
  /* The vocabulary's own canonical terms, read off its rows. */
  const terms = [];
  src.split('\n').forEach(l => {
    const m = /^  \['([a-z ]+)',\s+'[a-z]+',\s+'(?:ll)?',/.exec(l);
    if (m) terms.push(m[1]);
  });
  /* Tables that open and close on their own lines. A one-line array cannot
     hold a vocabulary and swallowed the next four tables when this tried to
     read it as a block. */
  const lines = src.split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    const m = /^L\.([A-Z_0-9]+) = \[$/.exec(l);
    if (!m) return;
    const name = 'L.' + m[1];
    let j = i + 1;
    const body = [];
    while (j < lines.length && lines[j] !== '];') { body.push(lines[j]); j++; }
    if (j >= lines.length) return;
    if (ALLOWED.indexOf(name) >= 0) return;
    const text = body.join('\n');
    const hits = terms.filter(t => text.indexOf("'" + t + "'") >= 0);
    /* A LOOKUP TABLE KEYED BY A FLAVOUR IS NOT A VOCABULARY. What makes one is
       matching: a regex, or rows carrying several spellings of one thing. */
    const matcher = /\/[^/\n]{3,}\//.test(text)
      || body.filter(r => (r.match(/'/g) || []).length >= 6).length >= 3;
    if (hits.length >= 6 && matcher) {
      bad.push(name + ' names ' + hits.length + ' flavour terms ('
        + hits.slice(0, 5).join(', ') + '\u2026) and matches text with them'
        + ' \u2014 a second vocabulary');
    }
  });
  check('no second flavour vocabulary', bad);
}

/* THE DOOR INDEX IS CURRENT (v2.5.59).
 *
 * DOORS.md lists every L function and table with the headline its author wrote
 * above it, so somebody about to write a function can search for the QUESTION
 * rather than guess a name. It exists because twice in two days something was
 * built that already existed - a flavour vocabulary beside L.FLAVORS, a palate
 * profile beside L.tasteProfile - and both were missed because the door was
 * named in a different vocabulary from the thing that duplicated it.
 *
 * An index nobody checks is an index nobody trusts, so this fails when the
 * file and the engine disagree. `node doors.js` writes it.
 */
{
  const { execFileSync } = require('child_process');
  let bad = [];
  try {
    execFileSync(process.execPath, [__dirname + '/doors.js', '--check'],
      { stdio: 'pipe' });
  } catch (e) {
    bad = ['DOORS.md is not what the engine says — run `node doors.js`'];
  }
  check('the door index is current', bad);
}

/* THE PAPERS NAME FUNCTIONS THAT EXIST (v2.8.47).
 *
 * CLAUDE.md named `L.ROAD_TO` and `L.ROAD_NEIGHBOURS` as the place BZ's guest
 * rules live, and told the reader to go and read them rather than re-derive
 * them. Neither had been in index.html for some time, so the one instruction
 * on this app's hardest-won rules sent the reader looking for nothing - and
 * the step after failing to find them is the re-deriving that paragraph
 * exists to forbid. Three of five attempts to reason those rules out were
 * wrong, so that is a real cost rather than a tidiness point.
 *
 * ONLY THIS APP'S OWN PAPERS. The shared rule book belongs to the rules
 * session, and DOORS.md is generated and guarded above.
 */
{
  const PAPERS = ['CLAUDE.md', 'README.md'];
  const bad = [];
  PAPERS.forEach(name => {
    let text = '';
    try { text = fs.readFileSync(__dirname + '/' + name, 'utf8'); }
    catch (e) { bad.push(name + ' is missing'); return; }
    const claimed = {};
    (text.match(/L\.[a-zA-Z_][a-zA-Z0-9_]*/g) || []).forEach(m => {
      claimed[m.slice(2)] = true;
    });
    Object.keys(claimed).sort().forEach(n => {
      if (ENGINE[n] === undefined) {
        bad.push(name + ' names L.' + n + ', which the engine does not have');
      }
    });
  });
  check('the papers name functions that exist', bad);
}


/* APP USE COUNTS THE AXES CORRECTLY (v2.5.64).
 *
 * BZ: "All app use notes need to remain up to date." The radar went from seven
 * axes to eight and two entries went on saying seven and six - a help page
 * that miscounts the thing in front of the reader is worse than one that says
 * nothing.
 *
 * SCOPED TO THE ENTRY THAT IS TALKING. The first version allowed any number
 * matching either axis set, so the radar could go on saying seven because the
 * Shop pills have seven, and it passed while wrong - a check that cannot tell
 * which thing is being counted cannot catch a miscount.
 */
{
  const WORDS = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
    nine: 9, ten: 10 };
  const countIn = (re, lineRe) => {
    const m = src.match(re);
    if (!m) return 0;
    return m[1].split('\n').filter(l => lineRe.test(l)).length;
  };
  const shelfAxes = countIn(/^L\.SHELF_AXES = \[([\s\S]*?)^\];/m,
    /^\s*\{\s*id:/);
  const nearAxes = countIn(/^L\.NEAR_AXES = \{([\s\S]*?)^\};/m,
    /^\s*[a-z]+:/);
  const fpAxes = countIn(/^L\.FP_AXES = \[([\s\S]*?)^\];/m,
    /^\s*\{\s*id:/);
  /* Which App use entry counts which set. */
  const OWNED = [
    ['The shape of your shelf', shelfAxes],
    ['Home', shelfAxes],
    ['The dimension pills', nearAxes]
  ];
  const bad = [];
  OWNED.forEach(pair => {
    const at = src.indexOf("term: '" + pair[0] + "'");
    if (at < 0) return;
    const def = src.slice(at, src.indexOf('},', at));
    const m = /\b(three|four|five|six|seven|eight|nine|ten)\s+axes\b/i
      .exec(def);
    if (!m) return;
    const said = WORDS[m[1].toLowerCase()];
    if (said !== pair[1]) {
      bad.push('"' + pair[0] + '" says ' + m[0] + ' and the engine has '
        + pair[1]);
    }
  });
  /* AND EVERYWHERE ELSE IN THE FILE, because a named list of places to read
     IS the fault: this check read App use entries only, and three sentences
     outside them were wrong. The WELCOME SCREEN - the first screen a new
     user meets - promised six axes where the chart draws nine; the comment
     above L.SHELF_AXES said six as well; and the payload handed to the
     lookup service called itself "their taste profile as eight axes",
     where it sends L.shelfAxes, which is nine, and the taste radar it named
     is L.tasteFamilies, which is twelve. None of the three was an App use
     term, so none was inside any check here. All were found by reading the
     live app.

     THE APP COUNTS FOUR DIFFERENT SETS OF AXES, so a flat comparison
     against L.SHELF_AXES would be wrong in the other direction. Each
     sentence is matched to the set it is about by a phrase only that
     sentence carries, and checked against THAT table in the engine - an
     allowance that merely excuses a number would have let the eight
     through, since it read like one of these. Anything the table does not
     claim is about L.SHELF_AXES, which is the common case and the default.
     A new one goes here with its own anchor and its own engine count. */
  const SETS = [
    ['choose how the shelf beside a bottle is measured', nearAxes,
      'L.NEAR_AXES, the dimension pills'],
    ['with a weight for each', fpAxes, 'L.FP_AXES, the fingerprint'],
    /* A NOTE ABOUT A FAULT THAT WAS FIXED, not a claim about today: four of
       five axes once never reached the cards. It is the one entry here that
       names no table, because the sentence is history. */
    ['never reached the cards below', 5, 'a fixed fault, recorded']
  ];
  const every = [];
  const re = /\b(three|four|five|six|seven|eight|nine|ten)\s+axes\b/gi;
  let m;
  while ((m = re.exec(src))) {
    const near = src.slice(m.index, m.index + 160);
    const set = SETS.filter(x => near.indexOf(x[0]) >= 0)[0];
    every.push({ said: WORDS[m[1].toLowerCase()], saw: m[0],
      want: set ? set[1] : shelfAxes,
      of: set ? set[2] : 'L.SHELF_AXES, the shape of the shelf' });
  }
  every.filter(x => x.said !== x.want).forEach(x => {
    bad.push('"' + x.saw + '" is about ' + x.of + ', which has ' + x.want);
  });
  check('every axis count in the app matches the engine',
    every.length >= 6 ? bad
      : ['only ' + every.length + ' axis counts found in the app, expected 6+']);
}

/* AND THE SPREADSHEET SAYS HOW WIDE IT IS.

   Same fault as the axes, found the same way: App use promised "26 columns,
   one row per bottle" where L.EXPORT_COLS holds 42. Nothing read that
   sentence, and a person who opens the file counts the columns themselves -
   so the app is caught telling them something they can check in one glance.

   The column list is the one in the engine because a CSV is a thing a test
   can hold whole, so the count is there to be read. */
{
  const cols = ((src.match(/L\.EXPORT_COLS = \[([\s\S]*?)\n\];/) || [])[1] || '')
    .split(',').filter(x => /'/.test(x)).length;
  const at = src.indexOf("term: 'Export everything'");
  const def = at < 0 ? '' : src.slice(at, src.indexOf("' }", at));
  const said = (/\b(\d{1,3}) columns\b/.exec(def) || [])[1];
  const bad = [];
  if (!cols) bad.push('L.EXPORT_COLS not found');
  else if (!said) bad.push('"Export everything" states no column count');
  else if (Number(said) !== cols) {
    bad.push('App use says ' + said + ' columns and L.EXPORT_COLS has ' + cols);
  }
  check('App use counts the spreadsheet columns the engine writes', bad);
}

/* EACH SCREEN WEIGHS THE RIGHT PERSON'S TASTE (v2.5.66).
 *
 * L.tastesLike breaks its ties toward whoever's weights it is handed, and the
 * right answer differs by screen:
 *
 *   tastesLikeCard - the bottle page and Shop. YOUR taste, from the profile.
 *   L.pourView     - a guest. THE BOTTLE THEY NAMED, handed straight in, so the
 *                    list is ranked by how much of their profile each of yours
 *                    carries. Never your own weights: the list looks the same
 *                    either way, so nobody would notice it pouring for you.
 *
 * Every screen must pass weights and must pass the right ones, so this checks
 * both which door they come from and that they come at all - a guard that only
 * forbids the wrong source is satisfied by passing nothing.
 */
{
  const bad = [];
  /* Which door each caller's weights must come from. */
  const WEIGH = {
    tastesLikeCard: { from: 'shelfProfileNow', whose: 'the owner\'s own' },
    'L.pourView': { from: 'seed', whose: 'the bottle the guest named' }
  };
  Object.keys(WEIGH).forEach(name => {
    const want = WEIGH[name];
    const at = src.indexOf(name.indexOf('L.') === 0 ? name + ' = function'
      : 'function ' + name + '(');
    if (at < 0) {
      bad.push(name + ' has gone - whose taste it weighs is the thing being '
        + 'checked here');
      return;
    }
    const body = src.slice(at, at + 3000);
    const call = body.indexOf('L.tastesLike(');
    if (call < 0) {
      bad.push(name + ' no longer asks L.tastesLike');
      return;
    }
    /* Walked to the MATCHING paren, not to the first `);` on the way - the call
       is followed by a .map().filter() chain whose own parens closed first, and
       the arguments came back with half the chain attached. */
    const open = call + 'L.tastesLike('.length;
    let end = open, d = 1;
    while (end < body.length && d) {
      if ('([{'.indexOf(body[end]) >= 0) d++;
      if (')]}'.indexOf(body[end]) >= 0) d--;
      if (d) end++;
    }
    const m = { index: call, 1: body.slice(open, end) };
    const line = src.slice(0, at + m.index).split('\n').length;
    /* THE FIFTH ARGUMENT ALONE, split at the commas between arguments rather
       than every comma. Reading the whole list made this check vacuous for
       L.pourView, whose FIRST argument is `seed` too: it passed while the
       screen weighed the host (2026-09-27). */
    const args = [];
    let depth = 0, cur = '';
    m[1].split('').forEach(ch => {
      if (ch === '(' || ch === '{' || ch === '[') depth++;
      if (ch === ')' || ch === '}' || ch === ']') depth--;
      if (ch === ',' && !depth) { args.push(cur); cur = ''; return; }
      cur += ch;
    });
    args.push(cur);
    if (args.length < 5) {
      bad.push('index.html:' + line + '  ' + name + ' asks L.tastesLike with '
        + 'nothing to break its ties, so two equally alike bottles come back '
        + 'in no meaningful order - it should be given ' + want.whose + ' ('
        + want.from + ')');
      return;
    }
    if (args[4].indexOf(want.from) < 0) {
      bad.push('index.html:' + line + '  ' + name + ' breaks its ties on `'
        + args[4].trim() + '` rather than ' + want.whose + ' - this screen '
        + 'must pass ' + want.from + ', and the list looks the same either '
        + 'way, so nothing else will catch it');
    }
  });
  check('each screen weighs the right person\'s taste', bad);
}

/* WHAT HE SAYS ABOUT DRINKING IT IS SAID ONCE (v2.5.67).
 *
 * Three copies of it before today - the Taste screen, the flight sheets and the
 * line under Learn and Flights - so when BZ reworded it, two could move and the
 * third stay old, and the app would tell a person two different things about the
 * same thing. L.RESP_LINE is the copy; everything else asks for it.
 *
 * Prose is the one kind of duplication the shape-reducer cannot catch, which is
 * why this is spelt out. The words are matched loosely - a few distinctive ones,
 * and the ones it used to use - so rewording the constant does not mean
 * rewording the check. What it forbids is a SECOND place saying it.
 */
{
  const WORDS = [/drink\s+responsibly/i, /water\s+and\s+snacks/i,
    /know how you/i, /nobody\s+drives/i, /taste, do\s?(?:not|n.t)\s+finish/i];
  const at = src.indexOf('L.RESP_LINE = ');
  const bad = at < 0
    ? ['L.RESP_LINE has gone - the line about drinking it is said on several '
       + 'screens and it needs exactly one copy']
    : [];
  /* The declaration itself is the copy, so its own lines are skipped. */
  const first = at < 0 ? 0 : src.slice(0, at).split('\n').length;
  const last = at < 0 ? 0
    : src.slice(0, src.indexOf(';', at)).split('\n').length;
  src.split('\n').forEach((l, i) => {
    const n = i + 1;
    if (n >= first && n <= last) return;
    if (l.indexOf('RESP_LINE') >= 0) return;         // asking for it is right
    if (/^\s*(\*|\/\*|\/\/)/.test(l)) return;          // a comment may quote it
    if (WORDS.some(re => re.test(l))) {
      bad.push('index.html:' + n + '  ' + l.trim().slice(0, 56)
        + '  \u2014 a second copy of what he says about drinking it; ask '
        + 'L.RESP_LINE for the words instead');
    }
  });
  check('what he says about drinking it is said in one place', bad);
}

/* THE SERVICE IS OFFERED THE SAME FLAVOUR WORDS THE APP CARRIES (v2.5.70).
 *
 * Exactly the fault the category list already has a check for, and for the same
 * reason: the taxonomy was widened once and the prompt was not, so the model
 * was asked to file a gin into a whisky taxonomy and nulled what would not fit.
 * WHEEL_TERMS_ in Code.gs is generated from L.PALATE, and these two files are
 * edited in different sessions by different hands.
 */
{
  const gs = fs.readFileSync(__dirname + '/lookup.gs', 'utf8');
  const block = (gs.match(/var WHEEL_TERMS_ = \[([\s\S]*?)\];/) || [])[1];
  const said = block ? (block.match(/'([^']+)'/g) || [])
    .map(x => x.slice(1, -1)) : [];
  const mine = ENGINE.PALATE
    .filter(r => ENGINE.NOT_A_TASTE.indexOf(r[1]) < 0).map(r => r[0]);
  const missing = mine.filter(t => said.indexOf(t) < 0);
  const extra = said.filter(t => mine.indexOf(t) < 0);
  const bad = [];
  if (!block) {
    bad.push('Code.gs carries no WHEEL_TERMS_ \u2014 the service cannot name '
      + 'what it found and every note goes back to being guessed at');
  }
  if (missing.length) {
    bad.push('the app knows ' + missing.length + ' flavour words the service '
      + 'is never offered: ' + missing.slice(0, 8).join(', '));
  }
  if (extra.length) {
    bad.push('the service is offered words the app cannot read back: '
      + extra.slice(0, 8).join(', '));
  }
  check('the service is offered the flavour words the app carries', bad);
}

/* EVERY ORIGIN ENTRY CAN ACTUALLY BE REACHED (v2.5.72).
 *
 * Two were not, and neither the tests nor the gate could see it, because an
 * unreachable entry breaks nothing - it simply never fires:
 *
 *   L.ORIGIN.wood.wine was keyed `wine` where L.woodFamily answers `table`, so
 *     every Bordeaux, Sauternes and Burgundy finish contributed nothing.
 *   L.ORIGIN_GRAIN had no `wheat`, so a wheat whiskey had no baseline at all
 *     and every flavour it has came back as the distillery being singular.
 *
 * So both directions are checked: a key nothing produces, and a thing produced
 * that has no key.
 */
{
  const bad = [];
  const fams = Object.keys(ENGINE.WOOD_FAMILIES);
  Object.keys(ENGINE.ORIGIN.wood).forEach(w => {
    if (w === 'age' || fams.indexOf(w) >= 0) return;
    bad.push('L.ORIGIN.wood.' + w + ' is keyed by something L.woodFamily never '
      + 'answers, so no cask can ever reach it');
  });
  const rings = Object.keys(ENGINE.ORIGIN.grain);
  Object.keys(ENGINE.ORIGIN_GRAIN).forEach(sub => {
    const g = ENGINE.ORIGIN_GRAIN[sub];
    if (rings.indexOf(g) < 0) {
      bad.push(sub + ' is said to be ' + g + ' and there is no ' + g + ' ring');
    }
  });
  const reached = Object.keys(ENGINE.ORIGIN_GRAIN).map(k => ENGINE.ORIGIN_GRAIN[k]);
  rings.forEach(g => {
    if (reached.indexOf(g) < 0) {
      bad.push('the ' + g + ' ring is written and no category reaches it — '
        + 'a whiskey made of it would get no baseline');
    }
  });
  /* And every word named in it must be a word the vocabulary has. */
  Object.keys(ENGINE.ORIGIN).forEach(kind => {
    Object.keys(ENGINE.ORIGIN[kind]).forEach(srcName => {
      ENGINE.ORIGIN[kind][srcName].forEach(t => {
        if (!ENGINE.PALATE.some(r => r[0] === t)) {
          bad.push('L.ORIGIN.' + kind + '.' + srcName + ' names "' + t
            + '", which is not a term, so it can never match a note');
        }
      });
    });
  });
  check('every origin entry can actually be reached', bad);
}

/* THE ANSWERS REACH THE PROFILE (v2.5.72).
 *
 * L.tasteProfile takes the this-or-that answers as its FOURTH argument, and
 * shelfProfileNow passed three. So everything BZ answered was recorded, saved
 * and synced between his devices, and then weighed nothing on any screen -
 * with every check green, because a missing optional argument is valid
 * JavaScript and the profile it returns is a perfectly good profile.
 *
 * Found by reading, not by a check, which is why there is now a check.
 */
{
  const bad = [];
  const at = src.indexOf('function shelfProfileNow(');
  const memoAt = src.indexOf('function shelfMemo(');
  if (at < 0) {
    bad.push('shelfProfileNow has gone - it is the one door every screen asks '
      + 'for the taste profile');
  } else {
    const body = src.slice(at, at + 700);
    const call = /L\.tasteProfile\(([^)]*)\)/.exec(body);
    if (!call) {
      bad.push('shelfProfileNow no longer builds a taste profile');
    } else if (call[1].indexOf('tasteAB') < 0) {
      bad.push('shelfProfileNow builds the profile without S.tasteAB, so every '
        + 'answer to Shape your taste recommendations weighs nothing');
    }
    /* And the memo must notice a new answer, or the screen keeps the old
       profile until something else rebuilds the shelf. */
    const memo = memoAt < 0 ? '' : src.slice(memoAt, memoAt + 900);
    if (memo.indexOf('tasteAB') < 0) {
      bad.push('shelfMemo does not key on S.tasteAB, so answering a question '
        + 'changes nothing on screen until the shelf is rebuilt');
    }
  }
  check('the taste answers reach the profile', bad);
}

/* THE PROSE RULES AND THE NUMBER THAT REWRITES THE PROSE (v2.5.99).
 *
 * BZ, 2026-09-27, on a recap written to rules that had already been replaced:
 * "seems like a list restatement". It was the same sentence to the character,
 * because a write-up is kept on the account and only rewritten when its stamp
 * changes - and L.LATELY_RULES is the part of that stamp which says which
 * rules it was written to. The rules in recap.gs were rewritten and the number
 * was not, so every cached paragraph still counted as current and the new
 * rules were never asked.
 *
 * The same shape as GS_BUILD against L.GS_BUILD, and for the same reason: a
 * thing deployed while the app goes on using what it had. So the rules text is
 * hashed here, and a change to it without a change to the number fails.
 *
 * WHEN THIS FIRES: rewrite the rules, bump L.LATELY_RULES in index.html, and
 * put the new hash below. All three move together or none of them does.
 */
{
  const crypto = require('crypto');
  const RULES_AT = { 5: 'bd9b987cd0', 6: '8ff9e685d7', 7: 'e25dce3285',
    8: '300d65683c', 9: 'de21ea7c27', 10: '5d404a83db',
    11: 'f1a95ad2b8' };
  const bad = [];
  const gs = fs.existsSync(__dirname + '/recap.gs')
    ? fs.readFileSync(__dirname + '/recap.gs', 'utf8') : '';
  const m = /var LATELY_RULES_ = \[([\s\S]*?)\]\.join/.exec(gs);
  const ver = ENGINE.LATELY_RULES;
  if (!m) {
    bad.push('LATELY_RULES_ is not in recap.gs — this check is now blind');
  } else if (!RULES_AT[ver]) {
    bad.push('L.LATELY_RULES is ' + ver + ' and consistency.js has no hash '
      + 'recorded for it — record the rules hash beside it');
  } else {
    const got = crypto.createHash('sha1').update(m[1]).digest('hex').slice(0, 10);
    if (got !== RULES_AT[ver]) {
      bad.push('recap.gs rules hash to ' + got + ', but L.LATELY_RULES is '
        + ver + ', recorded as ' + RULES_AT[ver] + ' — the rules changed and '
        + 'every kept write-up still counts as current, so nobody sees them');
    }
  }
  check('the prose rules and the number that rewrites the prose move together',
    bad);
}

/* THE ANSWERS DO NOT SPEAK AS THE LOG (v2.5.96).
 *
 * BZ, 2026-09-27: "What you reach for ... - who is reaching?" Nobody. The app
 * names the three sources itself and they are not interchangeable:
 *
 *   the shelf     what you have collected    L.tasteAxes, L.shelfAxes
 *   the answers   what you SAY you prefer    L.tasteWantAxes, L.tasteWeights
 *   the log       what you reach for         L.pourVsStock, and only there
 *
 * L.pourVsStock puts it plainly - "The shelf says what was bought; the log
 * says what gets reached for" - and the taste profile still told somebody it
 * knew what they reached for, on a card that has never read a pour.
 *
 * A COMMENT WAS NOT ENOUGH. One sat directly above the line, forbidding the
 * exact phrase, and the line said it regardless. So: the screens that draw the
 * profile are read with their comments STRIPPED - codeOnly, not src, because a
 * check that can be satisfied by the sentence forbidding the thing is the fault
 * this project keeps finding in its own guards.
 */
{
  const POUR_VERB = /reach(es|ed)? for|what you pour|you poured|go(es)? for/i;
  /* tasteShapeCard JOINED 2026-09-27, having said "You reach for Cherry,
     Cinnamon and Mint over the rest" right through the build that fixed the
     phrase everywhere else. A guard watching three of the four screens is a
     guard that reports success. */
  const SCREENS = ['tasteSection', 'renderTasteShape', 'tasteLayerPanel',
    'tasteShapeCard'];
  const bad = [];
  SCREENS.forEach(name => {
    const at = codeOnly.indexOf('function ' + name + '(');
    if (at < 0) { bad.push(name + ' is gone — this check is now blind'); return; }
    const end = codeOnly.indexOf('\n}', at);
    const body = codeOnly.slice(at, end < 0 ? at + 4000 : end);
    /* The strings a person actually reads, not the identifiers around them. */
    (body.match(/'(?:[^'\\]|\\.)*'/g) || []).forEach(lit => {
      if (POUR_VERB.test(lit)) {
        bad.push(name + ' says ' + lit.slice(0, 62)
          + ' — that is the pour log talking, and this card reads the answers');
      }
    });
  });
  check('the taste profile does not claim to have read the log', bad);
}

/* A FIXED SENTENCE NEVER CLAIMS A PROPORTION (v2.5.78).
 *
 * BZ, 2026-09-27: "Most held sherry is a bit of an overstatement." It was. The
 * Sherry Cellar opener read "a shelf the casks built, and most of them held
 * sherry" on a shelf where 67 bottles of 351 are in sherry wood - nineteen per
 * cent. The set is earned by leaning PX, leaning sherry and going back to the
 * same houses, and by nothing that counts a majority.
 *
 * These strings are written once and shown to every shelf that earns the
 * title, so they cannot know how much of one anything is. Any sentence that
 * wants to say a proportion has to be built from a count (rule 13d).
 */
{
  const CLAIMS = /\b(most of them|most of it|majority|nearly all|almost all|all of them|every one of them|half of them)\b/i;
  const bad = [];
  ['STORY_OPENERS', 'STORY_CLOSERS', 'SET_LINES'].forEach(name => {
    const table = ENGINE[name];
    if (!table) return;
    Object.keys(table).forEach(k => {
      const said = String(table[k]);
      if (CLAIMS.test(said)) {
        bad.push('L.' + name + '["' + k + '"] says "'
          + (said.match(CLAIMS) || [''])[0] + '" — a fixed sentence '
          + 'cannot know how much of a shelf anything is');
      }
    });
  });
  check('no fixed sentence claims a proportion', bad);
}

/* NO LOOKUP IS GIVEN LESS TIME THAN THE SERVICE TAKES.
 *
 * BZ typed Yellowstone and was told the lookup timed out — at twelve
 * seconds. Every button in the app that looks a bottle up had a ceiling
 * below the service's floor: three at 15000 and one at 12000, against a
 * log where the real lookups answered at 18.1, 24.1, 49.7, 67.3, 82.7 and
 * 86.9 seconds and not one came back under 15. A timeout beneath the
 * ordinary answering time cannot protect anybody — it only guarantees the
 * slow answers are discarded, and the slow ones are the searches that had
 * work to do.
 *
 * The version check is the deliberate exception: it asks for a string the
 * deployment already holds and answered in 0.8 to 8.3 seconds every time.
 */
{
  const rx = /(askService|askLookup)\(([^;]{0,140}?)(\d{4,6})\s*[,)]/g;
  const mean = [];
  let m;
  while ((m = rx.exec(codeOnly)) !== null) {
    const ms = Number(m[3]);
    if (ms >= 20000) continue;
    mean.push('a lookup given only ' + ms + 'ms \u2014 this service answers '
      + 'in 18 to 87 seconds, so the ceiling is under the floor');
  }
  check('no lookup is given less time than the service takes', mean);
}

/* A SERVICE ERROR IS LOGGED WITH ITS EVIDENCE.
 *
 * BZ photographed a two-page menu and got nothing. The log said "shelf
 * read: bad json from the model" and no more — while the service had
 * already sent back the unreadable text as `raw`, which the app threw
 * away. The one fact that identifies a truncation is that the text STOPS
 * rather than being wrong at the start, so the discarded part was the
 * whole diagnosis.
 *
 * Handlers that read .error must log something alongside it. Costs
 * nothing, and turns a six-round guess into a one-round read.
 */
{
  const lines = codeOnly.split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    if (!/appLog\(/.test(l)) return;
    if (!/\.error\b/.test(l)) return;
    const near = lines.slice(i, i + 4).join('\n');
    /* EVIDENCE BEYOND THE VERDICT. The first version of this excused any
       handler whose window contained the word `raw` — which every one of
       them does, because the verdict is `raw.error`. Every handler
       excused itself and the check was green against the bug it was
       written for. It wants the BODY: raw.raw, a tail, a slice, a
       stringify. */
    if (/raw\.raw|\btail\b|slice\(|JSON\.stringify/.test(near)) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 52)
      + '  \u2014 logs the verdict and drops what the service sent with it');
  });
  check('a service error is logged with what came back', bad);
}

/* NOTHING RELOADS THE PAGE TO "BE SURE".
 *
 * BZ: if I click Check for An Update, it actually goes back a version.
 * reg.update() resolves when the new sw.js has been FETCHED, not when the
 * worker built from it has installed, so reg.waiting was still null and
 * the code concluded there was no update and reloaded anyway. That reload
 * is served by the OLD worker out of the OLD cache — a freshly uploaded
 * build replaced by the one before it.
 *
 * A reload is never a way to find something out. It serves what the cache
 * already holds, so at best it changes nothing and at worst it undoes an
 * install that was still in flight. The only legitimate reload is the one
 * controllerchange fires after a NEW worker has taken over.
 */
{
  /* AGAINST THE CODE, NOT THE PROSE. The first version of this allowed a
     reload whose neighbourhood mentioned controllerchange — and the
     comment explaining the fix says that word, so restoring the bug left
     the check green. Twice in one day a checker has read comments and
     believed them. */
  const lines = codeOnly.split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    if (!/location\.reload\(/.test(l)) return;
    const near = lines.slice(Math.max(0, i - 14), i + 3).join('\n');
    /* The two reloads that are the point: a new worker taking over, and a
       deliberate cache wipe somebody confirmed. */
    if (/controllerchange|_swReloading|clean reload|confirmDelete/.test(near)) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 46)
      + '  \u2014 a reload serves the cache, so it can only repeat or undo');
  });
  check('nothing reloads the page hoping to find a newer build', bad);
}

/* EVERY SERVICE ANSWER IS READ THROUGH readService.
 *
 * BZ pressed Check the service on a deployment he had just pasted and was
 * told it was too old to answer. Wrong, and mine: postWithRetry resolves
 * to the fetch RESPONSE, so reading a field straight off it is always
 * undefined — and the check reported every deployment, correct or not, as
 * stale. A false accusation about somebody's deployment is worse than no
 * check, because it sends them to redeploy something already right.
 *
 * The unit tests covered the verdict and the verdict was never the broken
 * part. This is the wiring, which is what the suite cannot see: a
 * postWithRetry whose result is used without readService between them.
 */
{
  const lines = src.split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    if (!/=\s*await postWithRetry\(|postWithRetry\(/.test(l)) return;
    const name = (l.match(/(?:const|let)\s+([a-zA-Z0-9_]+)\s*=\s*await postWithRetry/) || [])[1];
    if (!name) return;                       // a .then chain, checked below
    const near = lines.slice(i, i + 12).join('\n');
    if (near.indexOf('readService(' + name) >= 0) return;
    bad.push('index.html:' + (i + 1) + '  ' + l.trim().slice(0, 52)
      + '  \u2014 the response is used without readService, so every field '
      + 'read off it is undefined');
  });
  check('every service answer is parsed before it is read', bad);
}

/* EVERY SPOKE ON THE CHART IS FILLABLE THE SAME WAY.
 *
 * L.gapFills used to be an if-chain ending in `return false`, so a spoke
 * nobody had written a branch for answered "no bottle on earth fills this"
 * in silence. Oak was exactly that, and Cask was worse: it asked
 * L.woodsOf, a FINER table whose names are sherry, fortified, table,
 * brandy, spirit and oak, for a rung called beer/ale, which that table can
 * never say. Both read as "the world has nothing" on a chart that had just
 * said BUY THIS.
 *
 * L.GAP_MATCH is keyed by spoke so the hole is a missing key, and this
 * holds it to L.SHELF_AXES in BOTH directions - a matcher for a spoke that
 * no longer exists is as wrong as a spoke with no matcher.
 */
{
  const said = [];
  const spokes = (src.match(/L\.SHELF_AXES\s*=\s*\[[\s\S]*?\n\];/) || [''])[0];
  const ids = (spokes.match(/\bid:\s*'([a-z]+)'/g) || [])
    .map(m => m.replace(/.*'([a-z]+)'.*/, '$1'));
  const table = (src.match(/L\.GAP_MATCH\s*=\s*\{[\s\S]*?\n\};/) || [''])[0];
  const keys = (table.match(/^\s{2}([a-z]+):/gm) || [])
    .map(m => m.trim().replace(':', ''));
  if (ids.length < 5) {
    said.push('consistency.js cannot read L.SHELF_AXES');
  } else if (!keys.length) {
    said.push('consistency.js cannot read L.GAP_MATCH');
  } else {
    ids.filter(id => keys.indexOf(id) < 0).forEach(id => {
      said.push('the ' + id + ' spoke has no matcher, so every bottle in '
        + 'the world answers no to filling it and the chart can mark it '
        + 'BUY THIS over an answer that cannot exist');
    });
    keys.filter(k => ids.indexOf(k) < 0).forEach(k => {
      said.push('L.GAP_MATCH has a matcher for "' + k + '" and the chart '
        + 'has no such spoke');
    });
  }
  /* AND CASK ASKS THE FILL TABLE, not the finer wood one. */
  if (!/wood:\s*\(p, g\) => L\.fillsOf\(p\)/.test(table)) {
    said.push('the Cask spoke is not asking L.fillsOf \u2014 its rungs are '
      + 'the SWA\'s four fills and no other table names them');
  }
  check('every spoke on the chart can be filled', said);
}

/* THE LIBRARY IS ASKED BEFORE THE WEB, AND A BUY THIS MARK IS FULFILLABLE.
 *
 * Both are orderings inside screen code, which 10,150 assertions cannot
 * reach (rule 30): the engine doors are tested and dropping either call
 * site restores the whole fault with every one of them green. The chart
 * then marks the nearest rung whatever can fill it and the modal spends a
 * lookup on a gap its own library already answers - which is the fault BZ
 * photographed, "Nothing came back this time" over a category holding
 * seven bottles he does not own.
 */
{
  const said = [];
  const bodies = fnBodies(src,
    /function (gapSearch|gapFillableNow|warmPicks)\s*\(/);
  if (!/gapLibraryRows\(/.test(bodies.gapSearch || '')) {
    said.push('the gap modal no longer asks the library before the web '
      + '\u2014 every gap would spend a lookup, including the ones its own '
      + 'catalogue can already answer');
  }
  if (!/gapLibraryPlan\(/.test(bodies.warmPicks || '')) {
    said.push('warmPicks no longer skips a rung the library fills, so the '
      + 'chart pays for answers it will not show');
  }
  if (!/L\.gapHasFiller\(/.test(bodies.gapFillableNow || '')) {
    said.push('nothing asks the library whether a rung can be filled, so '
      + 'the buy-this mark is back to being a promise about the shelf '
      + 'rather than one the app can keep');
  }
  const marks = (src.match(/L\.axisRows\(/g) || []).length;
  const asked = (src.match(/L\.axisRows\(ax, gapFillableNow\(ax\)\)/g)
    || []).length;
  /* ONE LOOKUP-ONLY CALLER, named here with its reason the way an action's
     allowance is. axisRungs wants the rung LIST and nothing downstream of
     it reads `pick`, while gapFillableNow walks the whole catalogue per
     rung - so asking it there would cost a full scan per rung of every axis
     for a mark nobody draws. An allowance that stops being needed fails
     this check too. */
  const look = fnBodies(src, /function (axisRungs)\s*\(/).axisRungs || '';
  const free = (look.match(/L\.axisRows\(/g) || []).length;
  if (!free) {
    said.push('axisRungs no longer reads L.axisRows \u2014 the allowance '
      + 'written for it is stale');
  }
  if (marks !== asked + free) {
    said.push('L.axisRows is called ' + marks + ' time(s) and only ' + asked
      + ' ask whether the rung can be filled \u2014 a caller that does not '
      + 'marks BUY THIS over an answer nobody has');
  }
  /* AND THE LOOKUP READS EVERY RUNG, not the gaps. They are two different
     lists - the gaps are the rungs the shelf falls SHORT on, and the modal
     offers every rung on the axis - so resolving against `ax.gaps` meant a
     rung he already covers found nothing, skipped the library whole and
     went to the web: "Nothing came back this time" over European oak, which
     his own library answers eight times. Measured on the real shelf: 82 of
     107 pressable rungs could never ask the library, and it answers 77 of
     them. */
  /* AND THE DIMENSION TRAVELS WITH THE ASK. `axis` read S.shopDim - the
     Shop screen's own chip - while `axisOf` beside it read the ask's spoke,
     so opening an Oak rung after pressing Regions told the service the
     person was exploring region. Both halves of one question, and only one
     of them was about the question asked. */
  const askc = fnBodies(src, /function (askForCandidates)\s*\(/)
    .askForCandidates || '';
  if (!/L\.askDim\(/.test(askc)) {
    said.push('askForCandidates no longer asks L.askDim for the dimension '
      + '\u2014 an ask off a spoke then carries whatever the Shop screen was '
      + 'last set to rather than its own');
  }
  if (/axis:\s*S\.shopDim/.test(askc)) {
    said.push('askForCandidates sends the screen\'s dimension as the ask\'s '
      + '\u2014 the ask carries its own spoke and the two disagree');
  }
  /* AND THE LIST'S LINES ARE BUILT TOGETHER. A reason EVERY row shares is
     not a reason to pick one, and that cannot be seen a row at a time -
     on an oak gap all three rows printed "36 of your bottles are in oak
     wood", true of each and useless for choosing between them. */
  const draw = fnBodies(src, /function (renderCandidateList)\s*\(/)
    .renderCandidateList || '';
  if (!/L\.candTrim\(/.test(draw)) {
    said.push('renderCandidateList no longer trims the reasons every row '
      + 'shares \u2014 a suggestion list then repeats one line down its '
      + 'whole length');
  }
  /* AND A BUDDY IS NAMED ONCE. The row prints who has it and the stock
     line beside it said "A buddy has it" again, vaguer, two lines down. */
  if (!/stockRow\(b, buds, /.test(draw)) {
    said.push('renderCandidateList does not tell stockRow the row already '
      + 'named the buddies \u2014 one fact is then printed twice on every '
      + 'row a buddy holds');
  }
  const stk = fnBodies(src, /function (stockRow)\s*\(/).stockRow || '';
  if (!/findLikelySay\([\s\S]*?,\s*named\s*\)/.test(stk)) {
    said.push('stockRow takes the named flag and does not pass it on');
  }
  /* AND THE SCORE TRAVELS WITH THE WORD. L.likelySay places the row on
     L.LIKELY_RUNGS by SCORE and takes the verdict only as "is there
     anything to say" - so a call handing over the word alone reads every
     row at the floor rung, "little to go on", whatever its verdict says.
     The rungs themselves are asserted; this is the call site no assertion
     reaches. */
  /* AND THE GATE READS THE SAME TABLE AS THE WORD. L.LIKELY_RUNGS carries
     the verdict beside the word so one score cannot be gated one way and
     described another; judgeListing spelling the floors out again is a
     second copy of them that agrees today and drifts the day one moves
     (30d). Numerically identical while it lasts, so nothing but this can
     see it. */
  const judge = fnBodies(src, /L\.(judgeListing) = function/)
    .judgeListing || '';
  if (!/L\.likelyRung\(/.test(judge)) {
    said.push('judgeListing works out its verdict without L.likelyRung '
      + '— the word a reader meets and the gate the code tests then '
      + 'read two copies of one set of floors');
  }
  if (/'(for you|worth a look)'/.test(judge)) {
    said.push('judgeListing names a verdict of its own — the rungs are '
      + 'where a verdict is decided');
  }
  const lines = fnBodies(src, /L\.(candLines) = function/).candLines || '';
  if (/L\.likelySay\(/.test(lines)
      && !/L\.likelySay\(\{[\s\S]*?score:/.test(lines)) {
    said.push('candLines asks L.likelySay for a rung and does not hand it '
      + 'the score — every suggestion then reads "'
      + 'little to go on" however likely it is');
  }
  const rung = fnBodies(src, /function (gapRungFor)\s*\(/).gapRungFor || '';
  if (!/axisRungs\(/.test(rung) || /\.gaps\b/.test(rung)) {
    said.push('gapRungFor resolves a pressed rung against the GAPS rather '
      + 'than every rung \u2014 a rung the shelf already covers then finds '
      + 'no rung, skips the library and spends a lookup on an answer the '
      + 'device already holds');
  }
  check('a buy-this mark is one the app can fill', said);
}

/* A CONTROL THAT CANNOT ACT SAYS SO WHERE IT IS PRESSED. Delete was drawn
   live on every one of 359 bottlings the shelf held and only toasted
   "Finish its bottles before deleting it" - a dead end naming the next
   step and declining to take it, which is what made deleting a bottle hard
   enough to be reported. The whole of it is screen code (rule 30): the
   engine door can be perfect and the button never ask it. */
{
  const said = [];
  const body = fnBodies(src, /function (deleteBtn)\s*\(/).deleteBtn || '';
  const near = body.slice(Math.max(0, body.indexOf("'Delete'") - 400),
    body.indexOf("'Delete'") + 600);
  if (body.indexOf("'Delete'") < 0) {
    said.push('deleteBtn draws no Delete control \u2014 this check has '
      + 'lost the thing it guards');
  } else {
    if (!/L\.deleteWhyNot\(/.test(near)) {
      said.push('the Delete control does not ask L.deleteWhyNot \u2014 it '
        + 'is drawn live on every bottling the shelf holds and answers a '
        + 'press with an instruction instead of an action');
    }
    if (!/\.disabled\s*=/.test(near)) {
      said.push('the Delete control is never disabled \u2014 a refusal '
        + 'after the press is the dead end this exists to stop');
    }
    if (!/aria-label/.test(near)) {
      said.push('the Delete control gives no aria-label \u2014 a greyed '
        + 'control has to say why, to everybody');
    }
  }
  check('a control that cannot act says so before it is pressed', said);
}

/* THE THREE PRICES, AND THE TWO CELLS THAT MUST REST ON ONE PIECE OF
   EVIDENCE. The premium was read off `p.sec` whatever its age, so a figure
   the replacement door has just declined to count as current would still
   print a premium beside it - one screen disagreeing with itself about one
   number, which is the agree.js fault inside a single grid. And the
   replacement cell is the whole point of the build: the engine can answer
   perfectly and the page never ask. Screen code, so no assertion reaches
   either (rule 30). */
{
  const said = [];
  const body = fnBodies(src, /function (bottleFacts)\s*\(/).bottleFacts || '';
  if (!body) {
    said.push('bottleFacts is gone \u2014 this check has lost the screen '
      + 'it guards');
  } else {
    if (!/L\.replacementCost\(/.test(body)) {
      said.push('the bottle page never asks L.replacementCost \u2014 what '
        + 'it would cost to put this bottle back is the number the shelf '
        + 'is positioned on and the page does not print it');
    }
    if (!/'To replace'/.test(body)) {
      said.push('the bottle page draws no To replace cell \u2014 a missing '
        + 'control is not a bad mark, and every layout check passes over it');
    }
    if (!/L\.premium\([^)]*L\.secFresh\(/.test(body)) {
      said.push('the premium is not gated on L.secFresh \u2014 a market '
        + 'price too old to answer "what does this cost now" still prints a '
        + 'premium, beside a replacement cell that has just refused it');
    }
  }
  check('the bottle page prices rest on one piece of evidence', said);
}

/* THE CHECKS READ lookup.gs AND THE GATE DEPLOYS Code.gs, SO THEY MUST BE
 * THE SAME FILE.
 *
 * Found 2026-10-27, on the way into a Code.gs fix. Three checks here and
 * three in gscheck.js read `lookup.gs`; `gate.yml` sends `Code.gs` and never
 * sends `lookup.gs` at all, because two copies in one Apps Script project
 * would define every function twice. They are byte-identical today and
 * nothing held them that way - so editing the file that ships would leave
 * every check grading the file that does not, including the build-stamp
 * check directly below. The app would then ask the live service for a build
 * nobody had deployed, and consistency.js would say the stamps agree.
 *
 * Held rather than fixed by repointing: the delivery is called Code.gs (rule
 * 25f) and lookup.gs is the name it arrives under, so both names stay and
 * one assertion makes the copy harmless.
 */
{
  const a = fs.readFileSync(__dirname + '/Code.gs', 'utf8');
  const b = fs.readFileSync(__dirname + '/lookup.gs', 'utf8');
  check('Code.gs and lookup.gs are the same file',
    a === b ? [] : ['Code.gs is ' + a.length + ' bytes and lookup.gs is '
      + b.length + ' — the gate deploys Code.gs and every check here '
      + 'reads lookup.gs, so whichever you edited, half of this is now '
      + 'grading the other one. Copy Code.gs over lookup.gs.']);
}

/* THE TWO BUILD STAMPS AGREE.
 * Code.gs states which build it is and the app states which it needs. They
 * live in different files edited in different sessions, which is exactly
 * the pair that drifts. If they disagree the app would report a correct
 * deployment as stale, or worse, a stale one as current.
 */
{
  const gsB = (fs.readFileSync(__dirname + '/lookup.gs', 'utf8')
    .match(/var GS_BUILD = '([^']+)'/) || [])[1];
  const appB = (src.match(/L\.GS_BUILD = '([^']+)'/) || [])[1];
  check('the app and Code.gs agree which service build is current',
    (gsB && appB && gsB === appB) ? []
      : ['Code.gs says ' + (gsB || '(none)') + ' and the app expects '
         + (appB || '(none)') + ' \u2014 bump both together']);
}

/* THE SHELF READ'S SHAPE IS A CONTRACT, AND THE APP READS IT.
 *
 * shelf.gs declares the item shape the model must answer in, and
 * L.lineupFromRead reads fields off each item. Nothing held the two
 * together, and it cost two faults in one evening: the shape had no price,
 * so a tasting card printing one had nowhere to put it; and it had no abv,
 * so a card stating strength as a percentage came back with proof null on
 * all twelve rows. Both were found by sending a real photograph to the live
 * service and reading what came back - which no check here does, because a
 * fixture built by hand carries the app's own field names by construction.
 *
 * A reader asking for a field the shape never promises is the fault. The
 * other direction is not: the shape may offer more than this reader wants,
 * and `take` and `read` are not item fields at all.
 */
{
  const bad = [];
  const gs = fs.existsSync(__dirname + '/shelf.gs')
    ? fs.readFileSync(__dirname + '/shelf.gs', 'utf8') : '';
  const shape = (gs.match(/var shape = ([\s\S]*?);\n/) || [])[1] || '';
  const promised = (shape.match(/"([a-z_]+)"\s*:/g) || [])
    .map(x => x.replace(/[":]/g, '').trim());
  const body = (src.match(
    /L\.lineupFromRead = function[\s\S]*?\n};/) || [''])[0];
  const read = [...new Set((body.match(/\bit\.([a-z_]+)/g) || [])
    .map(x => x.slice(3)))];
  if (!promised.length) bad.push('shelf.gs declares no item shape to read');
  if (!read.length) bad.push('L.lineupFromRead reads no field off an item');
  read.forEach(k => {
    if (promised.indexOf(k) < 0) {
      bad.push('L.lineupFromRead reads `' + k + '` and shelf.gs never '
        + 'promises it \u2014 the model is not asked for it, so it is always '
        + 'absent (shape offers: ' + promised.join(', ') + ')');
    }
  });
  check('every field the card read asks for is one the service promises', bad);
}

/* THE SERVICE IS OFFERED THE SAME CATEGORIES THE APP CARRIES.
 *
 * BZ: we already widened the taxonomy. It was — L.TYPES carries rum,
 * vodka, gin, mezcal, liqueur, brandy and other — and the lookup prompt
 * was not widened with it, so the model was asked to file a gin into a
 * whisky taxonomy and nulled what would not fit, the distillery among it.
 * Thirteen of the fourteen entries his library scan reported had arrived
 * through that prompt.
 *
 * Two files, one list, and they are edited in different sessions by
 * different hands. This is the check that makes them stay equal.
 */
{
  const gs = fs.readFileSync(__dirname + '/lookup.gs', 'utf8');
  const appList = (src.match(/L\.TYPES = \[([\s\S]*?)\]/) || [])[1] || '';
  /* 'other' IS DELIBERATELY NOT OFFERED. It is the category somebody
     chooses by hand when nothing fits, and the prompt forbids the service
     from ever answering it.
     This check used to pass on it for the worst possible reason: it read
     600 characters past the enumeration, which swept in the sentence
     "Never answer other" — so the word appearing in its own PROHIBITION
     counted as the category being offered. Narrowing the window to the
     enumeration exposed it. A check satisfied by a word in a sentence
     forbidding that word was green and meant nothing. */
  const appTypes = [...appList.matchAll(/'([^']+)'/g)].map(m => m[1])
    .filter(t => t !== 'other');
  /* ONLY THE ENUMERATION. The prompt now explains, after the list, that a
     category outside it is allowed as a last resort — so reading 600
     characters past "sub is one of" swept that prose in and reported
     sentences as missing categories. The list ends at the full stop that
     closes it. */
  const gsBlock = (gs.match(/sub is one of:([\s\S]*?)\./) || [])[1] || '';
  /* `other` is SELECTABLE, NEVER GUESSED — the app says so where the list
     is declared, and a bottle the model cannot place must stay null so it
     can be filled in later. The prompt forbids it by name, so it is the
     one category that must NOT be offered. */
  const missing = appTypes
    .filter(t => t !== 'other')
    .filter(t => gsBlock.indexOf(t) < 0);
  /* And the forbidding has to still be there. */
  if (!/Never answer "other"/.test(gs)) {
    missing.push('the prompt no longer forbids answering "other"');
  }
  check('the lookup prompt offers every category the app carries',
    missing.map(t => t + ' is in L.TYPES and not in the lookup.gs prompt '
      + '\u2014 the service will never return it'));
}

/* SEAMS: AN ACTION THAT ONLY SOME OF ITS PLACES FINISH.
 *
 * BZ: I keep finding these little seams of inconsistent capability - can
 * you scan for this? Four of them turned up in one day and every one was
 * the same shape. A lookup answered and kept the answer, while every other
 * lookup offered it to the library. The publish modal wrote a key without
 * asking the merge record, while the contributions path asked. Both accept
 * paths did the same. None of them failed — each did something slightly
 * weaker, which is why they survived a green gate for months.
 *
 * A unit test cannot see this: every one of those paths is correct on its
 * own. What is wrong is that the SET disagrees. So the check is a registry
 * of "wherever X happens, Y happens near it", and the value is that adding
 * a pair takes one line, so every seam found by hand from here becomes a
 * seam found by the gate.
 */
{
  const SEAMS = [
    /* TWO DOORS TO ONE SERVICE, which is where this whole family of seams
       comes from. askLookup counts the lookup against the daily cap,
       refuses when the cap is spent, and offers the answer to the shared
       library. askService does none of the three. Every caller of the raw
       door silently gets a free, uncounted lookup whose answer is thrown
       away, and each one looks perfectly correct on its own.
       Allowed by name, so the four that exist today are a decision and a
       fifth is a failure (rule 28a). */
    { what: 'a lookup that goes round the counted door',
      when: /\bawait askService\(/g, must: 'THIS_IS_THE_COUNTED_DOOR',
      within: 8,
      allow: ['Through the one door, like every other question',
              'AN ARRAY. L.lookupUrl does',
              'this is not the shop',
              'lookMsg.textContent'],
      why: 'askLookup counts the cap and teaches the library; askService '
         + 'does neither. A caller on the raw door gets an uncounted '
         + 'lookup and discards what came back.' },
    /* CREATIONS ONLY. A write to catalog/products/<key>/<field> updates an
       entry that already exists and resurrects nothing, which is the same
       line the creation check above draws. Without it this reported four
       field updates and taught nobody anything. */
    { what: 'a library write that does not ask the guard',
      when: /catalog\/products\/' \+ [a-zA-Z][a-zA-Z0-9_.]*\](?!\s*=\s*null)/g,
      must: 'libraryAccepts',
      within: 32, allow: ['lifts the tombstone'],
      why: 'Consolidating deletes the losing key, so a path that does not '
         + 'read the graves offers to put it back.' }
  ];
  SEAMS.forEach(seam => {
    const hits = [];
    let m;
    seam.when.lastIndex = 0;
    while ((m = seam.when.exec(src)) !== null) {
      const at = m.index;
      const line = src.slice(0, at).split('\n').length;
      const lines = src.split('\n');
      const near = lines.slice(Math.max(0, line - 1 - seam.within),
        line - 1 + seam.within).join('\n');
      if (near.indexOf(seam.must) >= 0) continue;
      if ((seam.allow || []).some(a => near.indexOf(a) >= 0)) continue;
      hits.push('index.html:' + line + '  ' + lines[line - 1].trim().slice(0, 52)
        + '  \u2014 no ' + seam.must + ' within ' + seam.within + ' lines');
    }
    check(seam.what, hits);
  });
}

/* THE RULES AND THE APP AGREE ON HOW LONG A KEY MAY BE.
 *
 * The fault, 2026-12-06: firebase-rules.json capped an offer slug at 60
 * characters and L.libKey has built keys up to 120 for as long as it has
 * existed. Every bottling with a long name was refused by the DATABASE, so
 * no test of the app could see it, and the refusal was silent, so no person
 * reported it. 45 writes from one account went nowhere in a day; 89 of 764
 * library entries were keyed past 60 and could be offered by nobody.
 *
 * Two numbers answering one question, in two files, with no reader in
 * common - which is rule 30d across a file boundary. L.KEY_CAP is the
 * number now, and this fails if any key pattern in the rules disagrees
 * with it. The cap may still be CHANGED: it is changed in the engine, and
 * the rules follow, which is the only order that cannot drift.
 */
{
  const rulesText = fs.readFileSync(
    __dirname + '/firebase-rules.json', 'utf8');
  const caps = [];
  const pat = /\[a-z0-9_\]\{1,(\d+)\}/g;
  let m;
  while ((m = pat.exec(rulesText)) !== null) caps.push(Number(m[1]));
  const wrong = caps.filter(n => n !== ENGINE.KEY_CAP);
  check('the rules cap a key where the engine does (' + caps.length
    + ' key patterns, all ' + ENGINE.KEY_CAP + ')',
    wrong.length
      ? ['firebase-rules.json caps a key at ' + [...new Set(wrong)].join(', ')
         + ' and L.KEY_CAP is ' + ENGINE.KEY_CAP
         + ' \u2014 the database refuses what the app builds']
      : []);
  /* AND THERE IS AT LEAST ONE TO CHECK. A regex that matches nothing passes
     every time: this check was written against three patterns, and a
     rewording of the rules that spelled the character class differently
     would leave it green over a file it no longer reads. TWO since
     2026-12-18, when what's popular was removed and took its node's
     pattern with it - the floor follows the real count, because a floor
     above it is a standing red and a floor of nothing is no guard. */
  check('and that check reads patterns rather than nothing',
    caps.length >= 2 ? []
      : ['only ' + caps.length + ' key patterns found in firebase-rules.json '
         + '\u2014 the rules were reworded and this check has stopped reading them']);

  /* AND THE INVITE ID, for the same reason and in the same direction. The
     id travels on a buddy request, so the rules cap its LENGTH rather than
     its character class: a cap below what the app mints refuses every
     request that carries one, and the asker falls back to no id without
     ever being told why. L.INV_CAP is the number; the rules follow. */
  const invPat =
    /"inv"\s*:\s*\{\s*"\.validate"\s*:\s*"newData\.isString\(\) && newData\.val\(\)\.length <= (\d+)"/;
  const im = invPat.exec(rulesText);
  check('the rules cap an invite id where the engine does',
    !im
      ? ['firebase-rules.json has no inv cap this check can read \u2014 the '
         + 'field was reworded or removed, and nothing now holds the rules '
         + 'to L.INV_CAP']
      : Number(im[1]) === ENGINE.INV_CAP ? []
      : ['firebase-rules.json caps an invite id at ' + im[1]
         + ' and L.INV_CAP is ' + ENGINE.INV_CAP
         + ' \u2014 the database refuses what the app sends']);

  /* AND A NAME ON A PUBLISHED CARD, which is the one of these on a node
     EVERY BUDDY READS. `pours` was validated as `hasChildren()` and nothing
     else, so a host could put a row of any shape and any size under it and
     every buddy of theirs fetched it - the class view/$uid is in. The app
     capped a TYPED name at a literal 120 and a PHOTOGRAPHED one at nothing,
     which is the asymmetry a single number closes. L.LINEUP_NAME_MAX is the
     number; the rules follow.

     IT READS THE NODE RATHER THAN SCANNING THE TEXT, because the first
     version of this did scan and matched a `name` capped at 300 somewhere
     else in the file - a check reading the wrong field reports a fault that
     is not there, which costs the same as missing one. */
  {
    const rules = JSON.parse(rulesText);
    const row = (((((rules.rules || {})['bz-apps'] || {}).whisky || {})
      .lineups || {})['$hostUid'] || {})['$stamp'];
    const pours = ((row || {}).pours || {})['$i'];
    const capSaid = ((pours || {}).name || {})['.validate'] || '';
    const capNum = /length <= (\d+)/.exec(capSaid);
    check('the rules cap a card name where the engine does',
      !pours || !capNum
        ? ['firebase-rules.json has no published-name cap this check can '
           + 'read \u2014 the node was reworded or removed, and nothing now '
           + 'holds the rules to L.LINEUP_NAME_MAX']
        : Number(capNum[1]) === ENGINE.LINEUP_NAME_MAX ? []
        : ['firebase-rules.json caps a card name at ' + capNum[1]
           + ' and L.LINEUP_NAME_MAX is ' + ENGINE.LINEUP_NAME_MAX
           + ' \u2014 the database refuses what the app publishes']);

    /* AND A PUBLISHED ROW MUST REFUSE A FIELD NOBODY NAMED, for the reason
       the lineup's own top level already does: a guest must never travel,
       and an unbounded row is where one would ride. The six the app can
       send are name, k, dist, sub, proof and msrp - `dist` is the one a
       bound written from L.LINEUP_FACTS alone would have refused, since
       only the photograph reader sends it. */
    const named = Object.keys(pours || {})
      .filter(k => k !== '.validate' && k !== '$other');
    const want = ['name', 'k', 'dist', 'sub', 'proof', 'msrp'];
    check('a published pour row is bounded field by field',
      [].concat(
        ((pours || {})['$other'] || {})['.validate'] === false ? []
          : ['a published pour row does not refuse an unnamed field '
             + '\u2014 a node every buddy reads is unbounded'],
        want.filter(w => named.indexOf(w) < 0)
          .map(w => 'the rules bound no `' + w + '` on a published pour row, '
            + 'and the app can send one'),
        named.filter(n => want.indexOf(n) < 0)
          .map(n => 'the rules bound `' + n + '` on a published pour row, '
            + 'which the app never sends')));
  }

  /* AND THE COPY OF YOUR SHELF YOUR BUDDIES READ, which is the oldest node
     in this class and the one this paper has flagged longest: view/$uid
     carried a read rule and a write rule and NOTHING ELSE, so an account
     could put any field, of any shape, there and every buddy of theirs
     fetched it. The lineup's rows were the same fault one node over.

     THE SHELF'S OWN SHAPE IS LEFT FREE, deliberately and for the stated
     reason bz-apps/whisky/$uid carries no shape rule either (REVIEW.md
     1.3, 2026-09-03): a .validate on a node whose shape changes with every
     feature would break weekly. What is bounded is the SET of top-level
     fields, which changes rarely, and the NAME - which buddyName paints
     onto every chip, sheet and history row, and which the app caps at
     L.NAME_MAX.

     THE FIELD LIST IS READ OFF THE BUILDER, not typed here, so a field
     added to fbBuildShared without a rule fails this gate rather than
     being published unbounded. Measured against the live node before it
     shipped: seven accounts carry six of the eight keys between them, and
     the two nobody has turned on are wish and proposals - so refusing an
     unnamed field refuses nothing that exists. */
  {
    const rules = JSON.parse(rulesText);
    const node = (((((rules.rules || {})['bz-apps'] || {}).whisky || {})
      .view || {})['$uid']) || {};
    const bodies = fnBodies(src, /function (fbBuildShared)\s*\(/);
    const body = bodies['fbBuildShared'] || '';
    const fields = [...new Set([
      ...[...body.matchAll(/^\s{4}([a-z]+):/gm)].map(m => m[1]),
      ...[...body.matchAll(/\bout\.([a-z]+)\s*=/g)].map(m => m[1])
    ])];
    const bound = Object.keys(node)
      .filter(k => k !== '.read' && k !== '.write' && k !== '.validate'
        && k !== '$other');
    const nameSaid = ((node.name || {})['.validate']) || '';
    const nameCap = /length <= (\d+)/.exec(nameSaid);
    check('the published shelf is bounded field by field', !body
      ? ['consistency.js cannot find fbBuildShared — the builder was '
         + 'renamed, and nothing now holds the rules to what it publishes']
      : !fields.length
      ? ['consistency.js read no fields out of fbBuildShared — the '
         + 'object literal was reshaped and this check is blind']
      : [].concat(
        (node['$other'] || {})['.validate'] === false ? []
          : ['view/$uid does not refuse an unnamed field — the node '
             + 'every buddy reads is unbounded'],
        fields.filter(w => bound.indexOf(w) < 0)
          .map(w => 'the rules bound no `' + w + '` on the published shelf, '
            + 'and fbBuildShared sends one'),
        bound.filter(n => fields.indexOf(n) < 0)
          .map(n => 'the rules bound `' + n + '` on the published shelf, '
            + 'which fbBuildShared never sends')));
    check('the rules cap a published name where the engine does',
      !nameCap
        ? ['firebase-rules.json has no published-name cap this check can '
           + 'read — the field was reworded or removed, and nothing '
           + 'now holds the rules to L.NAME_MAX']
        : Number(nameCap[1]) === ENGINE.NAME_MAX ? []
        : ['firebase-rules.json caps a published name at ' + nameCap[1]
           + ' and L.NAME_MAX is ' + ENGINE.NAME_MAX
           + ' — the database refuses the name the app publishes']);
  }

  /* WHAT A "REMEMBER" WRITER REMEMBERS HAS TO SURVIVE THE PAGE. Each of
     these computes something about the account, writes it onto S and calls
     save_ - and save_ walks KEYS and nothing else, so a key missing from
     that list is computed, saved, and gone on the next load. buddySeen was
     missing for the whole life of the three-light fix that rests on it: its
     own comment promises that the next cold start begins knowing where to
     look, and there was no cold start that knew anything. A warm app never
     showed it; a new build is the one thing that reloads an installed app,
     and then the first empty who-shares-with-me answer had nothing to
     contradict it and every buddy was drawn red - a claim about a person,
     made with no evidence.

     The rule is read off the code rather than from a list of keys: a
     function whose name begins `remember` and which calls save_ is making
     exactly that promise about every key it assigns. The same shape as
     Cooper's conversation, capped at forty turns under a comment saying it
     survived a reload while `guide` sat in no key list either. */
  {
    const bodies = fnBodies(src, /function (remember\w*)\s*\(/);
    const names = Object.keys(bodies);
    const km = /const KEYS = \[([\s\S]*?)\];/.exec(src);
    const kept = km ? [...km[1].matchAll(/'([A-Za-z_]\w*)'/g)].map(m => m[1])
      : [];
    const promised = [];
    names.forEach(n => {
      if (!/\bsave_\s*\(/.test(bodies[n])) return;
      [...bodies[n].matchAll(/\bS\.([A-Za-z_]\w*)\s*=[^=]/g)]
        .forEach(m => promised.push([n, m[1]]));
    });
    check('what a remember writer saves is a key the device keeps',
      !names.length
        ? ['consistency.js found no remember* writer \u2014 they were '
           + 'renamed, and nothing now holds their keys to KEYS']
        : !km
        ? ['consistency.js cannot read KEYS, so this check is blind']
        : !promised.length
        ? ['consistency.js read no saved key out of ' + names.length
           + ' remember* writer(s) \u2014 the shape changed and this check '
           + 'is vacuous']
        : promised.filter(x => kept.indexOf(x[1]) < 0)
          .map(x => x[0] + ' saves S.' + x[1] + ', which is not in KEYS '
            + '\u2014 save_ walks KEYS, so it is computed and then lost on '
            + 'the next load'));
  }

  /* AN ASK THAT DID NOT ANSWER IS NOT AN EMPTY WORLD, AT THE PLACE THAT
     DRAWS IT. ASK_FAIL exists to tell "it did not answer" from "there is
     nothing", and only the Shop ask read it - five thousand lines from the
     gap modal that is this app's main road to the service. So a token that
     was not ready, a timeout and a slow phone all printed "Nothing came
     back this time" under a chart that had just marked that gap BUY THIS,
     and the gap was then recorded as answered-with-nothing. Reported on
     four ordinary asks in one sitting - a mizunara finish, Australia,
     single grain, a 25 year old - empty twice on a phone and answered on a
     desktop, which is a token and never a world.

     The suite cannot see this: both doors are screen code (rule 30) and the
     rule is about the ORDER they are asked in, which is the call-site hole
     this file has had to close four builds running. */
  {
    const bodies = fnBodies(src, /function (gapSearch)\s*\(/);
    const body = bodies['gapSearch'] || '';
    const iFail = body.indexOf('ASK_FAIL');
    const iRec = body.indexOf('recordAsk');
    check('a gap that did not answer is told from a gap with no answer',
      !body
        ? ['consistency.js cannot find gapSearch \u2014 it was renamed, '
           + 'and nothing now holds the gap modal to reading ASK_FAIL']
        : iFail < 0
        ? ['gapSearch never reads ASK_FAIL \u2014 an ask that failed and '
           + 'an ask that found nothing reach the screen as one sentence, '
           + 'under a chart that has just said BUY THIS']
        : iRec >= 0 && iFail > iRec
        ? ['gapSearch reads ASK_FAIL only after recordAsk \u2014 a '
           + 'failed ask is written down as a gap with nothing in it before '
           + 'anything asks whether the search ran']
        : []);
  }

  /* AN INDIVIDUAL POUR ASKS WHAT YOU MADE OF IT; AN EVENING DOES NOT.
     "Always ask for rating and note when an individual pour. Let a flight
     work naturally." A run writes one glass per bottling, so a verdict
     sheet over each of them would stop the evening being one - and every
     glass goes through the same recorder every other pour uses, so nothing
     but this keeps the sheet off them. */
  {
    const bodies = fnBodies(src, /function (runFlightNow)\s*\(/);
    const body = bodies['runFlightNow'] || '';
    check('a flight pours without stopping to ask about each glass',
      !body
        ? ['consistency.js cannot find runFlightNow \u2014 it was renamed, '
           + 'and nothing now keeps the verdict sheet off a flight']
        : /askAfterPour/.test(body)
        ? ['runFlightNow reaches askAfterPour \u2014 an evening of six '
           + 'bottlings would stop six times to ask what you made of each, '
           + 'which is exactly what a flight is not']
        : []);
  }

  /* A PHOTOGRAPHED SHELF MEANS TWO DIFFERENT THINGS, AND THE SCREEN IS THE
     ONLY THING THAT KNOWS WHICH. One card is drawn on Shop, where the only
     thing you can do with a bottle is buy it, and on Out and Taste, where
     the only thing you can do is pour one - and it was written for the bar,
     so a store shelf came back "IF YOU POUR ONE ... the best reason to have
     it here rather than buy a bottle of it" ("Wrong Shop advice", "Correct
     for Out/Taste"). The engine turns on that one argument: the judging
     door, the order, the heading and where a tapped row goes. Both call
     sites are SCREEN code, which the suite cannot see (rule 30), and
     dropping the argument restores the whole fault silently - readWhere
     falls back to the bar, which is right for a caller that says nothing
     and wrong for the one that forgot. */
  {
    const bodies = fnBodies(src,
      /function (renderShop|awayLookingCard|awayResultBox)\s*\(/);
    const want = { renderShop: 'shop', awayLookingCard: 'bar' };
    const said = [];
    Object.keys(want).forEach(fn => {
      const body = bodies[fn] || '';
      if (!body) {
        said.push('consistency.js cannot find ' + fn + ' \u2014 it was '
          + 'renamed, and nothing now says which place its read is in');
        return;
      }
      const m = /awayResultBox\(([^)]*)\)/.exec(body);
      if (!m) {
        said.push(fn + ' no longer draws the read\'s result');
        return;
      }
      const arg = (m[1].split(',')[1] || '').trim().replace(/['"]/g, '');
      if (arg !== want[fn]) {
        said.push(fn + ' draws the shelf read as \''
          + (arg || 'nothing, which reads as a bar')
          + '\' where it is \'' + want[fn] + '\' \u2014 '
          + (want[fn] === 'shop'
            ? 'a store shelf would be answered with which one to POUR, and '
              + 'every row would tap into a pour box that screen has not got'
            : 'a back bar would be answered with which one to BUY'));
      }
    });
    /* AND THE CARD SAYS WHO ELSE HAS IT. A bottle on a buddy's shelf is a
       fact about the bottle in front of you, and the shelves can only be
       read by a screen - so dropping the line puts the fact back out of
       reach with every assertion green. */
    const card = bodies.awayResultBox
      || fnBodies(src, /function (awayResultBox)\s*\(/).awayResultBox || '';
    if (!card) {
      said.push('consistency.js cannot find awayResultBox');
    } else if (!/L\.buddiesWith\(/.test(card)) {
      said.push('the read\'s card no longer says who else has the bottle '
        + '\u2014 a buddy owning it is a reason to try theirs before buying '
        + 'one, and nothing else on that screen can see their shelves');
    }
    check('a photographed shelf is answered for the place you are in', said);
  }

  /* WHAT THE SEARCH SAW, AND WHERE IT HAS TO BE READ. All three of these are
     screen code, which no assertion reaches (rule 30), and each one restores
     the whole fault silently when it is dropped: the ranking falls back to
     cheapest-first while every row goes on printing a likeness the order
     never read, the stock data stops being carried at all, and a gap keeps
     its BUY THIS on five bottles no shop listed. */
  {
    const said = [];
    /* THE DECLARATION, NOT A CALL. The first version of this pattern also
       matched `L.parseCandidates(` at its two call sites, so it walked the
       braces from a CALL and read 190 characters of somebody else's
       function - and reported the door missing from a function that has
       it. A pattern that matches a call is a check aimed beside the
       thing. */
    const bodies = Object.assign(
      fnBodies(src, /function (renderCandidateList|gapFillableNow)\s*\(/),
      fnBodies(src, /L\.(parseCandidates)\s*=\s*function\s*\(/));

    const rank = bodies.renderCandidateList || '';
    if (!rank) {
      said.push('consistency.js cannot find renderCandidateList \u2014 it was '
        + 'renamed, and nothing now says the five are ordered by anything');
    } else if (!/L\.rankCandidates\(/.test(rank)) {
      said.push('the five suggestions are no longer ordered by L.rankCandidates '
        + '\u2014 the list falls back to cheapest-first while every row goes on '
        + 'printing a likeness the order has never read, which is how it came '
        + 'back 41%, 52%, 62%, 63%, ascending');
    }

    const fill = bodies.gapFillableNow || '';
    if (!fill) {
      said.push('consistency.js cannot find gapFillableNow');
    } else if (!/L\.buyableSay\(/.test(fill)) {
      said.push('a cached ask is read as a filled gap again without asking '
        + 'L.buyableSay \u2014 a rung keeps its BUY THIS on bottles no shop '
        + 'listed, which is the whole complaint');
    }

    const parse = bodies.parseCandidates || '';
    if (!parse) {
      said.push('consistency.js cannot find L.parseCandidates');
    } else if (!/L\.candStock\(/.test(parse)) {
      said.push('a suggestion no longer carries what the search saw it selling '
        + 'for \u2014 every stock line and the whole buyable test go quiet '
        + 'together, with the assertions green');
    }
    check('what a shop lists it at is carried, ranked and believed', said);
  }

  /* AND THE LOOKUPS FEED THE LIBRARY. Verifying a candidate costs a full
     lookup and comes back with the whole bottling; reading one field off it
     and dropping the rest is what this undoes ("Be data hungry"). Screen
     code again, so dropping the call restores the waste with everything
     green - and the shop prices must never ride along, because msrp is what
     the MAKER asks and this library has already been wrong about that. */
  {
    const said = [];
    const bodies = fnBodies(src,
      /function (gapSearch|offerWhatTheLookupFound)\s*\(/);

    const show = bodies.gapSearch || '';
    if (!show) {
      said.push('consistency.js cannot find gapSearch');
    } else if (!/offerWhatTheLookupFound\(/.test(show)) {
      said.push('a verified suggestion no longer reaches the library — '
        + 'the app pays for a full lookup per candidate and reads one field '
        + 'off it, which is the waste "Be data hungry" was about');
    }

    const offer = bodies.offerWhatTheLookupFound || '';
    if (!offer) {
      said.push('consistency.js cannot find offerWhatTheLookupFound');
    } else {
      if (!/offerToLibrary\(/.test(offer)) {
        said.push('the suggestions are written somewhere other than through '
          + 'offerToLibrary — every guard on that door is bypassed, '
          + 'including the one that refuses a library nobody has read');
      }
      if (/\b(low|high)\b/.test(offer)) {
        said.push('a shop price is travelling with the offer — msrp is '
          + 'what the MAKER asks and a listing is what a shop asks, and this '
          + "library already carries a shop's $79.99 over a maker's $40");
      }
    }
    check('the lookups a suggestion costs feed the library', said);
  }

  /* AND THE LIBRARY IS ASKED ONLY ONCE IT HAS LOADED. An unread library
     answers "nothing for this gap", which is word for word a real empty
     answer - so the app went to the web and waited forty seconds over five
     bottles sitting in a read still in flight. data.json ships ONE single
     grain and he owns it, so the shipped catalogue's zero is honest and the
     only thing separating "no" from "not yet" is whether the read landed. */
  {
    const said = [];
    const bodies = fnBodies(src, /function (gapSearch)\s*\(/);

    const dec = bodies.gapSearch || '';
    if (!dec) {
      said.push('consistency.js cannot find gapSearch');
    } else {
      if (!/gapLibraryRows\(/.test(dec)) {
        said.push('gapSearch no longer reads the library first — every '
          + 'gap would spend a lookup, including the ones the device can '
          + 'already answer');
      }
      if (dec.indexOf('gapLibraryRows(') > dec.indexOf('askForCandidates(')) {
        said.push('gapSearch asks the web before the library — the order '
          + 'IS the rule: library, then web');
      }
      if (!/gapMergedRows\(/.test(dec)) {
        said.push('the web replaces the library rows instead of joining them '
          + '— a gap holding three came back with only what the search '
          + 'returned');
      }
      if (/out\.innerHTML\s*=/.test(dec)) {
        said.push('gapSearch clears the panel — that is what wiped the '
          + "library's own rows before an empty web answer printed over them");
      }
      /* AND LOOK FURTHER IS A FURTHER STEP, NOT A REPEAT. It was hidden
         where the library had answered in full and the web was never
         asked - the one case where pressing it does something new - and
         shown again at the foot of a search it would only re-run, beside
         a control that also opens a search. Read off the text after the
         web call, because an assertion cannot reach a screen (rule 30). */
      const after = dec.slice(dec.indexOf('askForCandidates('));
      if (after && /find\.hidden\s*=\s*false/.test(after)) {
        said.push('gapSearch offers Look further after the search has run '
          + '\u2014 pressing it repeats the call that just finished, which '
          + 'is why it and the browser search read as one control');
      }
      if (/find\.hidden\s*=\s*enough/.test(dec)) {
        said.push('gapSearch hides Look further where the library answered '
          + 'in full \u2014 that is the one place asking the service is a '
          + 'further step');
      }
    }
    check('library first, and the web only adds to it', said);
  }

  /* AND WHAT TO POUR TONIGHT READS WHAT YOU MAKE OF YOUR OWN BOTTLES.
     L.fingerprintPicks ranked on L.bottleScore alone - how like your shelf
     a bottle is - which is the question that was wrong on the Shop list and
     was corrected there and never here, so the Taste screen never once read
     357 ratings. The profile is an OPTIONAL argument, so dropping it at the
     call site restores the whole fault with every assertion green: this is
     the call-site hole, and only a text read can see it. */
  {
    const said = [];
    const call = /L\.fingerprintReport\(([\s\S]{0,400}?)\);/.exec(src);
    if (!call) {
      said.push('consistency.js cannot find the fingerprintReport call');
    } else if (!/shelfProfileNow\(\)/.test(call[1])) {
      said.push('the Taste screen does not hand its taste profile to '
        + 'L.fingerprintReport \u2014 what to pour tonight is then ranked on '
        + 'shelf resemblance alone and every rating is ignored');
    }
    const body = fnBodies(src, /L\.(fingerprintReport)\s*=\s*function/)
      .fingerprintReport || '';
    if (body && !/fingerprintPicks\([\s\S]{0,200}profile/.test(body)) {
      said.push('L.fingerprintReport takes the profile and does not pass it '
        + 'to L.fingerprintPicks, so it stops where it starts');
    }
    check('what to pour tonight reads your ratings', said);
  }


  /* AND WHAT A DEVICE PUBLISHES ABOUT ITSELF. diagnostics/$uid carried a
     read rule and a write rule and NOTHING ELSE - the same class as
     view/$uid and the lineup's published rows, and the last node in it that
     every account writes. An admin's People tab fetches whatever is there.

     THE CAPS SIT ABOVE THE APP'S OWN rather than exactly on them, which is
     the direction L.INV_CAP's check already states: a rule capping what the
     app sends to the character refuses the write the moment either side is
     reworded, and fbPushDiag swallows its own failure on purpose, so
     nobody would ever be told. Measured against the live node before it
     shipped: two accounts, carrying exactly the four fields the writer
     sends, with reports of 5,356 and 4,713 characters against a 60,000
     cap - so refusing a fifth field refuses nothing that exists.

     THE FIELD LIST IS READ OFF THE WRITER, not typed here, so a field
     added to fbPushDiag without a rule fails this gate rather than being
     published unbounded. */
  {
    const rules = JSON.parse(rulesText);
    const node = (((((rules.rules || {})['bz-apps'] || {}).whisky || {})
      .diagnostics || {})['$uid']) || {};
    const bodies = fnBodies(src, /function (fbPushDiag)\s*\(/);
    const body = bodies['fbPushDiag'] || '';
    const fields = [...new Set(
      [...body.matchAll(/^\s{8}([a-z]+):/gm)].map(m => m[1]))];
    const bound = Object.keys(node)
      .filter(k => k !== '.read' && k !== '.write' && k !== '.validate'
        && k !== '$other');
    const capOf = f => {
      const m = /length <= (\d+)/.exec(((node[f] || {})['.validate']) || '');
      return m ? Number(m[1]) : null;
    };
    check('the published diagnostic is bounded field by field', !body
      ? ['consistency.js cannot find fbPushDiag \u2014 the writer was '
         + 'renamed, and nothing now holds the rules to what it publishes']
      : !fields.length
      ? ['consistency.js read no fields out of fbPushDiag \u2014 the '
         + 'object literal was reshaped and this check is blind']
      : [].concat(
        (node['$other'] || {})['.validate'] === false ? []
          : ['diagnostics/$uid does not refuse an unnamed field \u2014 a '
             + 'node an admin fetches is unbounded'],
        fields.filter(w => bound.indexOf(w) < 0)
          .map(w => 'the rules bound no `' + w + '` on the published '
            + 'diagnostic, and fbPushDiag sends one'),
        bound.filter(n => fields.indexOf(n) < 0)
          .map(n => 'the rules bound `' + n + '` on the published '
            + 'diagnostic, which fbPushDiag never sends')));
    check('and its caps sit above what the app sends',
      [].concat(
        [['why', 'DIAG_WHY_MAX'], ['text', 'DIAG_TEXT_MAX'],
         ['origin', 'DIAG_ORIGIN_MAX']].map(pair => {
          const cap = capOf(pair[0]);
          return cap === null
            ? 'firebase-rules.json has no `' + pair[0] + '` cap this check '
              + 'can read \u2014 nothing now holds it to L.' + pair[1]
            : cap > ENGINE[pair[1]] ? null
            : 'firebase-rules.json caps `' + pair[0] + '` at ' + cap
              + ' and L.' + pair[1] + ' is ' + ENGINE[pair[1]]
              + ' \u2014 the database refuses what the app publishes, and '
              + 'fbPushDiag swallows the refusal';
        }).filter(Boolean)));
  }

  /* AND THE ORDER THAT DECIDES WHOSE SHELF IS IN THIS BROWSER. The guard is
     `kb.owner`: fbAuthSignedIn reads the stamp, calls forgetOtherAccount if
     a different account signed in, and only then claims the browser. All
     three steps have to happen BEFORE FB.base is pointed at the new
     account, because from that moment anything that pushes pushes whatever
     is in S - and until 2026-12-14 the comparison sat in fbFirstLoad,
     behind an async suspension check, with FB.base already set.

     IT IS AN ORDERING INSIDE ONE FUNCTION, which is the one thing the
     assertion suite cannot reach (rule 30) and the one thing a text read
     can: syncemu.js proves the behaviour, in the cloud, against two real
     accounts; this proves the order on every run. The comparison before the
     write is the half that matters most - written the other way round,
     every account looks like the one that was already here and the guard
     can never fire. */
  {
    const bodies = fnBodies(src, /function (fbAuthSignedIn)\s*\(/);
    const body = bodies['fbAuthSignedIn'] || '';
    const at = pat => body.search(pat);
    const reads = at(/getItem\('kb\.owner'\)/);
    const forgets = at(/forgetOtherAccount\(/);
    const writes = at(/setItem\('kb\.owner'/);
    const base = at(/FB\.base\s*=/);
    const writers = (src.match(/setItem\('kb\.owner'/g) || []).length;
    check('the browser is claimed for an account in the right order', !body
      ? ['consistency.js cannot find fbAuthSignedIn \u2014 the sign-in path '
         + 'was renamed, and nothing now holds the owner guard to its order']
      : [].concat(
        reads < 0 ? ['fbAuthSignedIn never reads kb.owner \u2014 nothing '
          + 'decides whether another account was signed in here'] : [],
        forgets < 0 ? ['fbAuthSignedIn never calls forgetOtherAccount '
          + '\u2014 the previous account\u2019s shelf is merged rather than '
          + 'put away'] : [],
        writes < 0 ? ['fbAuthSignedIn never claims kb.owner \u2014 the stamp '
          + 'is written somewhere that may never run'] : [],
        base < 0 ? ['fbAuthSignedIn never sets FB.base'] : [],
        (reads >= 0 && writes >= 0 && reads > writes)
          ? ['fbAuthSignedIn claims kb.owner before it reads it \u2014 every '
             + 'account then looks like the one already here and the guard '
             + 'can never fire'] : [],
        (forgets >= 0 && base >= 0 && forgets > base)
          ? ['fbAuthSignedIn points FB.base at the new account before the '
             + 'other-account check \u2014 a push in that window sends the '
             + 'previous account\u2019s shelf into this one'] : [],
        (writes >= 0 && base >= 0 && writes > base)
          ? ['fbAuthSignedIn claims kb.owner after FB.base is set'] : [],
        writers === 1 ? []
          : ['kb.owner is written in ' + writers + ' places \u2014 one stamp '
             + 'with two writers is a stamp that can disagree with itself']));
  }

  /* AND A CARRIED POUR LEAVES AN IDENTITY BEHIND. L.recordId reads `k`, so
     moving a pour onto the entry its bottling was merged into MINTS a new
     record - and the buried one stands on the account untombstoned, where
     "a record absent from one side and not tombstoned is kept" brings it
     straight back on the next load. Carrying it again then stacks a third.
     Two pours of one bottle read as eight on a real account.

     THE ENGINE ANSWERS `gone` AND ONLY THE CALL SITE CAN ACT ON IT, which
     is where no assertion reaches (rule 30): dropping the tombstone loop
     restores the whole fault with every assertion green. L.pourEdit makes
     the same move for the same reason, and that one is screen code too. */
  /* EVERY ROAD TO THE PAPERS ASKS THE LEAK GUARD.

     A sheet naming a guest who gives the flight away must not print - a
     Weller at a Weller flight - and L.sheetLeaks is where that is decided.
     papersParts is the one door that asks it, and the reason it exists:
     the printed HTML and the PDF are two renderers now, and a second road
     that built the cards for itself would be a hole straight through the
     guard with every check green (measured 2026-12-15: dropping the call
     from papersDoc passed all 167 of these, lint.js and the whole suite).

     So the two card builders get ONE caller each in the screens, and it is
     the function that holds the guard. A third renderer is welcome; it has
     to come through here. */
  {
    const screens = src.slice(src.indexOf('STATE + RENDER'));
    const callers = name => {
      const out = [];
      const re = new RegExp('L\\.' + name + '\\s*\\(', 'g');
      let m;
      while ((m = re.exec(screens))) {
        const before = screens.slice(0, m.index);
        const fn = before.match(/\n(?:async )?function (\w+)\s*\(/g) || [];
        const last = fn[fn.length - 1] || '';
        out.push((last.match(/function (\w+)/) || [, '(top level)'])[1]);
      }
      return out;
    };
    const guard = screens.indexOf('L.sheetLeaks(') >= 0;
    const bad = [];
    if (!guard) {
      bad.push('nothing in the screens asks L.sheetLeaks \u2014 a sheet '
        + 'naming a guest who gives the flight away would print');
    }
    ['hostCard', 'participantCard'].forEach(name => {
      const who = callers(name);
      const stray = who.filter(fn => fn !== 'papersParts');
      if (!who.length) {
        bad.push('nothing builds the ' + name + ' \u2014 this check has '
          + 'stopped reading the screens');
      } else if (stray.length) {
        bad.push('L.' + name + ' is built in ' + stray.join(', ')
          + ' as well as papersParts \u2014 that road does not ask the leak '
          + 'guard, so a sheet naming a guest can print');
      }
    });
    /* AND THE GUARD HAS TO BE IN THE DOOR, not beside it. */
    const door = screens.slice(screens.indexOf('function papersParts'),
      screens.indexOf('function papersParts') + 1200);
    if (guard && door.indexOf('L.sheetLeaks(') < 0) {
      bad.push('papersParts no longer asks L.sheetLeaks \u2014 every road to '
        + 'the papers goes through it, so the guard is gone from all of them');
    }
    check('every road to the papers asks the leak guard', bad);
  }

  {
    const at = src.indexOf('S.history = walked.history;');
    const near = at < 0 ? '' : src.slice(at, at + 400);
    const before = at < 0 ? '' : src.slice(Math.max(0, at - 400), at);
    check('a pour carried onto a merged entry buries the identity it left',
      at < 0
        ? ['consistency.js cannot find where the history carry is applied '
           + '— nothing now holds it to burying the old identity']
        : [].concat(
          /S\.removed\s*=\s*walked\.removed/.test(near) ? []
            : ['the history carry is applied without taking its removed map '
               + '— the buried copy merges back beside the carried one '
               + 'on the next load'],
          /S\.removed\s*\)/.test(before) ? []
            : ['the history carry is not handed S.removed — it would '
               + 'answer a map holding only this run’s burials and every '
               + 'earlier one would be forgotten']));
  }

  /* AND THE SAME FOR A CORRECTION'S FIELD LIST, which is the one of these
     that rides an EXISTING node rather than a new one. contrib/$uid/$slug
     had no $other:false, so an unbounded `fix` would have been accepted by
     the database and bounded by nothing - the looseness that makes a cap
     worth writing down in the first place. L.FIX_CAP is the number; the
     rules follow. */
  const fixPat =
    /"fix"\s*:\s*\{\s*"\.validate"\s*:\s*"newData\.isString\(\) && newData\.val\(\)\.length <= (\d+)/;
  const fm = fixPat.exec(rulesText);
  check('the rules cap a correction\u2019s field list where the engine does',
    !fm
      ? ['firebase-rules.json has no fix cap this check can read \u2014 the '
         + 'field was reworded or removed, and nothing now holds the rules '
         + 'to L.FIX_CAP']
      : Number(fm[1]) === ENGINE.FIX_CAP ? []
      : ['firebase-rules.json caps a correction at ' + fm[1]
         + ' and L.FIX_CAP is ' + ENGINE.FIX_CAP
         + ' \u2014 the database refuses what the app sends']);

  /* AND THE SAME FOR A BUDDY'S SUGGESTION. The note travels to another
     account, so the rules decide whether it lands - and a cap written here
     that disagreed with L.NUDGE_NOTE_MAX would refuse a note the app was
     happy to send, which is the shape of the key cap that refused 45 writes
     in a day. The engine is the number; the rules follow. */
  const nudgePat =
    /"note"\s*:\s*\{\s*"\.validate"\s*:\s*"newData\.isString\(\) && newData\.val\(\)\.length <= (\d+)"/;
  const nm2 = nudgePat.exec(rulesText);
  check('the rules cap a buddy\u2019s note where the engine does',
    !nm2
      ? ['firebase-rules.json has no note cap this check can read \u2014 the '
         + 'field was reworded or removed, and nothing now holds the rules '
         + 'to L.NUDGE_NOTE_MAX']
      : Number(nm2[1]) === ENGINE.NUDGE_NOTE_MAX ? []
      : ['firebase-rules.json caps a note at ' + nm2[1]
         + ' and L.NUDGE_NOTE_MAX is ' + ENGINE.NUDGE_NOTE_MAX
         + ' \u2014 the database refuses what the app sends']);

  /* AND THE CAP HAS ROOM OVER THE TOKEN. A boundary with no headroom is how
     a value that passes here is refused in the account: the token is
     L.INV_LEN characters by construction, and the cap must be above it so
     a token is never the exact size of the limit it is measured against. */
  check('an invite id is shorter than the cap it is measured against',
    ENGINE.INV_CAP > ENGINE.INV_LEN ? []
      : ['L.INV_CAP is ' + ENGINE.INV_CAP + ' and L.INV_LEN is '
         + ENGINE.INV_LEN + ' \u2014 a token sits exactly on the limit']);

  /* AND THE REQUEST STILL DEMANDS ONLY THE THREE. An id that became
     REQUIRED would refuse every request from an app build that sends none,
     which is every installed copy until each one updates.

     IT READS TO THE CLOSING BRACKET AND NOT TO THE CLOSING QUOTE, because
     the same .validate carries the tombstone clause below. Pinned on the
     `)` straight after `'at'`, so a fourth name inside hasChildren still
     fails here however the rest of the condition grows. */
  check('an invite id is optional on a request',
    /"\.validate"\s*:\s*"newData\.hasChildren\(\['from','name','at'\]\)/
      .test(rulesText) ? []
      : ['the buddy request no longer validates on exactly from, name and '
         + 'at — if an invite id became required, every app build that '
         + 'sends none is refused']);

  /* AND AN ASK TO A DELETED ACCOUNT IS REFUSED. Two live accounts each sent
     one to an account that was gone, the second two and a half months after
     the wipe, and both sat unanswerable for ever: the rules let somebody
     write their own ask and never read it back, so nobody watches the one
     they sent and the person asked no longer exists to answer it. The
     tombstone is the only thing that knows an account is gone.

     IN .validate AND NOT IN .write, which is what keeps the rows already
     there removable - .validate does not run on a delete, and an admin
     clearing them is the one road there is. rulestest.js holds both halves
     in the emulator, with a mutant each way. */
  check('an ask to a deleted account is refused',
    /hasChildren\(\['from','name','at'\]\) && !root\.child\('bz-apps\/whisky\/wiped'\)\.child\(\$toUid\)\.exists\(\)"/
      .test(rulesText) ? []
      : ['the buddy request no longer asks the tombstone — anybody '
         + 'can go on asking an account that is gone, and nothing '
         + 'anywhere says so']);
}

/* THE APP WRITES NOTHING INTO THE SHARED LIBRARY.
 *
 * BZ's rule - only an admin writes the shared library, everybody else offers
 * - became true of the code on 2026-10-27 and was held by audit.py naming
 * twenty-four moved functions. A name list cannot see a NEW write, and one
 * survived the move: a card on Tidy your shelf took back library notes with
 * an update to bz-apps/whisky/shared, which only an admin may make from a
 * page that must not know who is an admin. Every press of it was refused for
 * everybody but one account.
 *
 * So this asks the question by PATH rather than by name: no write of any
 * kind, through a ref or through a composed update key, into shared. Reads
 * are the whole of what the app does there - the library, removed, renamed,
 * the brand registry - and every one of them is a .once or a query.
 */
{
  const lines = blankComments(src).split('\n');
  const bad = [];
  lines.forEach((l, i) => {
    /* A WRITE THROUGH A REF. The path and the write method can sit on one
       line (ref('...shared').update) or the ref can be held in a const and
       written later, so this reads the whole statement the ref opens: up to
       four lines, which is longer than any of the app's own ref chains. */
    const m = /ref\(\s*'bz-apps\/whisky\/shared(?:\/[^']*)?'\s*\)/.exec(l);
    if (m) {
      const stmt = lines.slice(i, i + 4).join(' ');
      if (/\.(update|set|push|remove|transaction)\s*\(/.test(stmt)) {
        bad.push((i + 1) + ': ' + l.trim().slice(0, 90));
      }
    }
    /* AND A COMPOSED KEY. fbEncodePaths-style updates address shared by
       string: an update whose key starts shared/ is the same write. */
    if (/\[\s*'shared\//.test(l) || /'shared\/[^']*'\s*\]\s*=/.test(l)) {
      bad.push((i + 1) + ': ' + l.trim().slice(0, 90));
    }
  });
  check('the app writes nothing into the shared library',
    bad.length === 0 ? []
      : ['index.html writes into bz-apps/whisky/shared, which only an admin '
         + 'may do - and the app cannot ask who is an admin, so the write is '
         + 'refused for everybody else: ' + bad.join('; ')]);
}

/* A WRITE THE ACCOUNT REFUSES, AND NOBODY IS TOLD.
 *
 * This is the fault that let a slug cap sit undiscovered for weeks. The
 * rules capped an offer key at 60 characters, the app builds keys up to 120,
 * and one account had 45 offers refused in a day. Every refusal was caught,
 * turned into a line in the device's own log, and dropped. The person saw a
 * bottle save normally. No screen, no badge and no node anywhere said that
 * the thing they had just done had not happened.
 *
 * So: a catch attached to a DATABASE WRITE must reach something that can
 * tell somebody - fbWriteFailed, which is the door, or the sync status, or
 * a toast. A catch whose only act is appLog fails here.
 *
 * `sayError` deliberately does NOT count. It formats a message, and both
 * the usage writes used it to format a LOG line - which reads like
 * reporting and is not.
 *
 * THE ALLOWANCES ARE BY FUNCTION AND CARRY THEIR REASON, the way an
 * action's allow does: every one of them writes a counter the app keeps for
 * itself, and none of them writes anything the person did. An allowance
 * that stops being needed is a fault of its own.
 */
{
  const WRITE = /\.(set|update|remove)\s*\(/;
  const REF = /(ref|child)\s*\(|FB\.base|[fF]bRef|Ref\(\)|database\(\)/;
  const SAYS = /fbWriteFailed|fbSetStatus|toast\(|finishDelete/;
  const MINE = {
    fbCheckInherited: 'clears a one-off marker the app set itself',
    fbTouchStats: 'records that a device was here',
    fbPushStats: 'counts reads for the usage figures',
    fbPushDiag: 'publishes the log, so it cannot report its own failure',
    fbPushLog: 'publishes the log, for the same reason',
  };
  const lines = src.split('\n');
  const indent = s2 => s2.length - s2.replace(/^ */, '').length;
  const silent = [];
  let seen = 0;
  lines.forEach((ln, i) => {
    if (!/\.catch\(/.test(ln)) return;
    /* THE HEAD OF THE CHAIN THIS CATCH IS ON: the nearest line above that is
       indented less. A walk over leading dots alone stopped at the `})` that
       closes a .then and read the chain as two characters long, so the very
       write this check exists for was invisible to its first draft. */
    const want = indent(ln);
    let h = i;
    for (let j = i - 1; j >= 0 && i - j < 60; j--) {
      if (lines[j].trim() && indent(lines[j]) < want) { h = j; break; }
    }
    const chain = lines.slice(h, i + 1).join('\n');
    if (!WRITE.test(chain) || !REF.test(chain)) return;
    if (/localStorage|new Set|dataset/.test(chain)) return;
    seen++;
    let owner = '?';
    for (let j = i; j >= 0; j--) {
      const m = /^(?:async )?function ([A-Za-z0-9_$]+)/.exec(lines[j]);
      if (m) { owner = m[1]; break; }
    }
    if (MINE[owner]) return;
    const body = lines.slice(i, Math.min(lines.length, i + 7)).join('\n');
    if (SAYS.test(body)) return;
    /* A CATCH THAT RETURNS ANOTHER WRITE IS A FALLBACK, NOT A SWALLOW. The
       rules deploy separately from the app, so a write carrying a field the
       live rules predate is tried and then retried without it - the name on
       a share, the id on a buddy request. The retry's own failure travels
       out to the caller, which reports it, so the chain is not silent and
       an allowance per fallback would be a list that grows with every new
       optional field. Narrow on purpose: a RETURNED write only. A catch
       that writes without returning is still silent, and still fails. */
    /* INSIDE THE CATCH, not on its own line. The first draft read the line
       the `.catch(` sits on, which in both fallbacks here is the ORIGINAL
       write - `return ref.set(...).catch(e => {` - so every catch on a
       returned write excused itself and a mutant that fired the fallback
       and forgot it passed. The body starts one line down. */
    const inner = lines.slice(i + 1, Math.min(lines.length, i + 8)).join('\n');
    if (/return[\s\S]{0,80}?\.(set|update|remove)\s*\(/.test(inner)) return;
    silent.push('index.html:' + (i + 1) + '  ' + owner
      + '  \u2014 the write fails and only the log hears about it');
  });
  check('every database write that fails says so (' + seen + ' writes, '
    + Object.keys(MINE).length + ' the app keeps for itself)', silent);
  /* AND THE ALLOWANCE LIST CANNOT ROT. A name that no longer owns a write
     is an allowance excusing nothing, which is how a list stops describing
     the code it guards. */
  check('every allowance on that check still owns a write',
    Object.keys(MINE).filter(fn =>
      src.indexOf('function ' + fn + '(') < 0)
      .map(fn => fn + ' is allowed a silent write and is not in index.html'));
}

/* THE CONVERSATION IS NEVER COVERED OVER (BZ's screenshot, 2026-09-28: the
   "Worth it?" modal on top of the thread). A chat bot whose last act is to
   throw a dialog over itself is not a conversation, and the route in was
   pourNow, which asks for the verdict in a modal unless it is told not to.

   Cooper asks it as another turn instead. Two ways to lose that again, both
   checked: opening a modal from his half of the screen, and logging a pour
   without the quiet flag. */
{
  const ls = src.split('\n');
  const HIS = ['renderGuide', 'cooperOpens', 'guideTranscript', 'guideReplies',
    'guideInput', 'cooperHears', 'cooperAnswers', 'cooperPicks', 'cooperChose',
    'cooperStarts', 'cooperTakes', 'cooperFinishes', 'cooperVerdict',
    'cooperDone'];
  const found = [];
  HIS.forEach(name => {
    /* Column 0 to the column-0 closing brace, the same way the size ratchet
       below reads a function. */
    const at = ls.findIndex(l => l.startsWith('function ' + name + '('));
    if (at < 0) { found.push(name + ' is gone \u2014 was the guide renamed?'); return; }
    let body = '';
    for (let j = at + 1; j < ls.length && !/^\}/.test(ls[j]); j++) {
      body += ls[j] + '\n';
    }
    if (/\bopenModal\s*\(/.test(body)) {
      found.push(name + ' opens a modal over the thread');
    }
    if (/\bpourNow\s*\(/.test(body) && !/quiet:\s*true/.test(body)) {
      found.push(name + ' logs a pour that will ask for a verdict in a modal');
    }
  });
  check('nothing Cooper does covers the conversation', found);

  /* AND HIS SWITCH IS WHERE PEOPLE LOOK (BZ, 2026-09-28: "I don't see the
     guide", written from Settings). He ships OFF, so the switch is the whole
     of the feature to anybody who has not found it, and it was appended to
     nameCard - which nothing draws but the sheet behind the gear on Buddies.
     Every check was green: the switch worked, it just was not anywhere. */
  /* REACHABLE FROM SETTINGS, not literally inside renderSettings. The first
     version asked whether that function contained the word, which was true
     while the card was built inline and false the moment the card became its
     own function - with the switch in exactly the same place on the screen.
     A check that fails when code is tidied teaches people not to tidy code.
     So it follows one call: the screen, and what the screen names. */
  const bodyOf = name => {
    const at = ls.findIndex(l => l.startsWith('function ' + name + '('));
    if (at < 0) return '';
    let out = '';
    for (let j = at + 1; j < ls.length && !/^\}/.test(ls[j]); j++) {
      out += ls[j] + '\n';
    }
    return out;
  };
  /* AS DEEP AS THE PAGE IS, AND NO DEEPER. Settings draws a tab strip and one
     panel, so the switch is renderSettings -> settingsPanel -> guideCard ->
     guideSwitch: one hop found it when Settings was three cards in a column and
     found nothing once it was tabs. Capped at three bodies because the question
     is whether the switch is reachable from the settings SCREEN - follow far
     enough and a check of this shape always passes. */
  const seen = {};
  const walk = (name, left) => {
    if (left < 0 || seen[name]) return '';
    seen[name] = 1;
    const b = bodyOf(name);
    return b + (b.match(/\b([a-zA-Z_][\w$]*)\s*\(/g) || [])
      .map(c => walk(c.replace(/\s*\($/, ''), left - 1)).join('\n');
  };
  const reach = walk('renderSettings', 2);
  check('the guide can be switched on from Settings',
    /\bguideSwitch\s*\(/.test(reach) ? []
      : ['nothing Settings draws calls guideSwitch \u2014 a feature with no '
        + 'switch on the settings screen does not exist']);
}

/* THE BACKGROUND WORK STANDS ASIDE FOR THE GUIDE (BZ's log, 2026-09-29: his
   second call came back 404 after fifty-one seconds while the Sheet mirror
   went up twice at 175KB). One Apps Script deployment serves the guide, the
   mirror and the nightly fill, and Apps Script refuses its own script running
   many times at once - so anything nobody is waiting on must wait for the one
   thing somebody IS waiting on.

   READ FROM THE SOURCE, and weaker for it: this proves the guard is written,
   not that it works. A browser check was tried first and could not be made to
   fail with the guard deleted, and a check that cannot fail is worse than
   none. */
{
  const ls = src.split('\n');
  const at = ls.findIndex(l => l.startsWith('function pushShelfSheet('));
  let body = '';
  for (let j = at + 1; at >= 0 && j < ls.length && !/^\}/.test(ls[j]); j++) {
    body += ls[j] + '\n';
  }
  const found = [];
  if (at < 0) {
    found.push('pushShelfSheet is gone \u2014 was the Sheet mirror renamed?');
  } else if (!/\bcooperThinking\b/.test(body)) {
    found.push('the Sheet mirror does not stand aside for the guide: one '
      + 'deployment serves both, and 175KB going up mid-answer took his call '
      + 'down with a 404');
  }
  check('background work waits for the guide', found);
}

/* A NEW WHISKY REACHES THE LIBRARY, or says why not (BZ, 2026-09-29: "I add a
   bottle that is in my hand - it must get to the library - still feels like a
   condition of the prior moment"). It was: every path where the app learned of
   a bottle from somewhere else offered it, and neither of the two where a
   PERSON was the source did - so the one bottle somebody had held was the one
   the library never heard of.

   Three sites genuinely do not offer, and each is named with its reason. A gap
   named here is a sentence somebody wrote; an unnamed one is a bottle quietly
   kept to oneself. */
{
  const ls = src.split('\n');
  const WHY_NOT = {
    'snap.custom': 'restoring a snapshot is not a new whisky',
    'S.custom[p.k] = p': 'the library fill, which is the library\u2019s own '
      + 'writer and must not offer its work back to itself',
    'x.proof': 'an away pour carries a name and a proof, which the bar '
      + 'refuses anyway'
  };
  const found = [];
  ls.forEach((line, i) => {
    if (!/\bS\.custom\[[^\]]+\]\s*=\s*[A-Za-z]/.test(line)) return;
    const near = ls.slice(Math.max(0, i - 6), i + 9).join('\n');
    if (/offerToLibrary\s*\(/.test(near)) return;
    const excused = Object.keys(WHY_NOT).filter(k => near.indexOf(k) >= 0)[0];
    if (excused) return;
    found.push('index.html:' + (i + 1) + '  ' + line.trim().slice(0, 44)
      + ' \u2014 a new whisky nobody offers to the library, and no reason '
      + 'given');
  });
  check('a new whisky reaches the library, or says why not', found);
}

/* ONE ANSWER, READ ONE WAY (BZ, 2026-09-29: "That door came back empty").
   Cooper's new suggest door read the candidates reply itself rather than
   through L.parseCandidates, which is what the Shop tab reads it through -
   the thing that drops names too long to be real, refuses bottles already on
   the shelf, throws out any suggestion with nothing behind it and sorts the
   rest. Read raw, the field it looked for did not exist, so every ask came
   back empty and Cooper said so politely.

   The two-doors check finds one RULE written twice; this finds one ANSWER
   read two ways. Nothing is listed here: the readers are learnt from the
   sites themselves, so a new mode needs no entry and a second reader on an
   old one is noticed the day it turns up. */
{
  const ls = src.split('\n');
  const seen = {};
  ls.forEach((line, i) => {
    const m = /readService\([^,]+,\s*'([a-z]+)'\)/.exec(line);
    if (!m) return;
    const mode = m[1];
    /* What is applied to the answer, within a few lines of reading it. */
    const after = ls.slice(i, i + 8).join('\n');
    const readers = (after.match(/\bL\.(parse|verify)[A-Za-z]*\(/g) || [])
      .map(x => x.replace(/\($/, ''));
    (seen[mode] = seen[mode] || []).push(
      { line: i + 1, readers: readers.join(',') });
  });
  const found = [];
  Object.keys(seen).forEach(mode => {
    const sites = seen[mode];
    if (sites.length < 2) return;
    /* What the others do with it. A mode nobody passes through a reader is
       not one this is about. */
    const used = sites.map(x => x.readers).filter(Boolean);
    if (!used.length) return;
    const want = used.sort((a, b) =>
      used.filter(v => v === b).length - used.filter(v => v === a).length)[0];
    sites.forEach(x => {
      if (x.readers === want) return;
      found.push('index.html:' + x.line + '  a ' + mode + ' reply is read '
        + (x.readers ? 'through ' + x.readers : 'raw')
        + ' where every other site reads it through ' + want);
    });
  });
  check('a service reply is read the same way everywhere', found);
}

/* THE SIGN-IN POPUP OPENS IN THE TAP, AND NOTHING MAY WRAP IT.
 *
 * fbSignIn was `fbLoad(() => { ... signInWithPopup() })` for months, and the
 * cost of that one wrapper was that NOBODY could sign in on the first press:
 * a popup opened from a network callback is not user-initiated, and iOS
 * Safari refuses it. One iPhone's log, 2026-10-26 and 10-27, shows it twice -
 * press one blocked or cancelled, press two "sdk already loaded" and in.
 *
 * ios.js drives the press and is the real check. This one is here because it
 * is free and it fires on the EDIT: the natural way to add anything to
 * sign-in is to wrap it in a loader again, and that reads so reasonably that
 * nobody would look twice. The rule is simple enough to state - between
 * `function fbSignIn` and its closing brace, signInWithPopup must not sit
 * inside a call that takes a callback. */
{
  const bad = [];
  const body = (() => {
    const at = codeOnly.indexOf('function fbSignIn()');
    if (at < 0) return null;
    /* To the next top-level function, which is enough: fbSignIn is short and
       what matters is only what encloses the popup. */
    const rest = codeOnly.slice(at + 10);
    const end = rest.search(/\n(function|const|let) /);
    return end < 0 ? rest : rest.slice(0, end);
  })();
  if (body === null) {
    bad.push('fbSignIn is gone - this check has nothing to guard, and the '
      + 'first press of Sign in is what it was guarding');
  } else if (body.indexOf('signInWithPopup') < 0) {
    bad.push('fbSignIn no longer opens a popup - if sign-in moved, move '
      + 'this check with it');
  } else {
    /* THE DEPTH THE POPUP SITS AT. Counted in brackets from the start of the
       function: the press itself is depth 1, inside fbSignIn's own body. The
       early `if (!FB.ready)` return is a block, so a popup in the tap is at
       1 and anything a loader wrapped is deeper, in a => { } passed to it. */
    const upto = body.slice(0, body.indexOf('signInWithPopup'));
    let depth = 0, arrows = 0;
    for (let i = 0; i < upto.length; i++) {
      const c = upto[i];
      if (c === '{') {
        depth++;
        /* A brace that opens a callback body rather than a plain block. */
        if (/=>\s*$/.test(upto.slice(Math.max(0, i - 4), i))) arrows++;
      } else if (c === '}') {
        depth--;
        if (arrows > depth) arrows = depth;
      }
    }
    if (arrows > 0) {
      bad.push('signInWithPopup sits inside a callback in fbSignIn - it must '
        + 'be called in the tap itself, or iOS Safari refuses the popup and '
        + 'the first press of Sign in cannot work. Warm the SDK instead '
        + '(fbWarmAuth) and leave the press synchronous.');
    }
  }
  /* AND THE WARM ITSELF, which is what makes the synchronous press possible.
     Without it the press finds FB.ready false every time and falls back to
     asking for a second press, which is the old fault wearing a message.

     A CALL, NOT THE DEFINITION. This read `/fbWarmAuth\(/` for about ten
     minutes on 2026-10-27, which `function fbWarmAuth(cb)` satisfies all by
     itself - the assertion could not fail. Found by removing the warm and
     watching this stay green (another check caught it, which is luck, not a
     guard). So the definition and fbSignIn's own fallback call are both cut
     out first, and what must remain is a call from BOOT. */
  const elsewhere = codeOnly
    .replace(/function fbWarmAuth\(cb\) \{[\s\S]*?\n\}/, '')
    .replace(/function fbSignIn\(\)[\s\S]*?\n\}/, '');
  if (!/fbWarmAuth\(/.test(elsewhere)) {
    bad.push('nothing outside fbSignIn warms the auth half of the SDK - '
      + 'boot has to, or every first press falls back to "press again" and '
      + 'the fault is back wearing a politer message');
  }
  check('the sign-in popup opens in the tap, not in a callback', bad);
}

/* THE SIZE RATCHET: THE SCREEN HALF STOPS GROWING.
 *
 * Review item 35, 2026-09-15. The architecture pass measured 19 top-level
 * functions over 150 code lines, 16 of them screens, and 43 over 100. The
 * largest was libraryAdminCard, one function holding ten Firebase calls.
 * Rule 30 says a screen lays things out and hands the computing to a named
 * L. helper \u2014 a 450-line screen is not laying anything out, and every line
 * of arithmetic inside it ships untested because the harness loads only the
 * engine half.
 *
 * This is a RATCHET, not a wall (rule 28a): a wall across debt this size
 * gets switched off rather than satisfied. Every function that is already
 * over the ceiling is allowed BY NAME at exactly the size it is today, so
 * the existing debt ships and cannot grow by one line, and anything new
 * over the ceiling fails on the day it is written.
 *
 * THE CEILING IS 100 CODE LINES, from the measured distribution of the 854
 * top-level functions in this file: 803 of them are at or under 100 (94%),
 * the median is 12, and the count thins out steadily from there \u2014 131 over
 * 50, 103 over 60, 73 over 75, 51 over 100. A hundred is where the curve
 * has already flattened, so it fails the outliers and not the ordinary
 * screens, and it is the same line the review drew.
 *
 * A CODE LINE is a line that is not blank and is not comment-only. This
 * file comments heavily on purpose and a ratchet that counted comments
 * would punish the thing it wants more of.
 *
 * TO UPDATE THE LIST, run:
 *
 *     node consistency.js --sizes
 *
 * which prints BIG_TODAY exactly as it should read for the file as it
 * stands now. Paste it over the block below. That is the whole procedure,
 * and it is deliberately one command, because a ratchet whose list is
 * annoying to update gets its ceiling raised instead.
 *
 * AND THE LIST CANNOT ROT. Four checks, not one:
 *   - a listed function that GREW is a failure, by any amount;
 *   - an UNLISTED function over the ceiling is a failure (nothing new);
 *   - a listed name that is no longer in the file is a failure, so a
 *     rename or a removal cleans the list instead of leaving a ghost that
 *     silently allows a future function of the same name;
 *   - a listed function that SHRANK by more than 5 lines is a failure that
 *     says which number to write, so the allowance follows the work down.
 *     Five lines of slack, the same slack the colour ratchet above uses,
 *     because a one-line tidy should not turn the gate red.
 */
{
  /* TWO FILES, ONE RULE (2026-10-27). admin.html holds admin screens and
     is sized by exactly the same definition below; a function that moves
     between the two is still measured, which is the whole point of a
     ratchet. BIG_TODAY is keyed by name and each offender records which
     file it is in, so a message points at the right one. */
  const SOURCES = [
    { file: 'index.html', ls: src.split('\n') },
    { file: 'admin.html',
      ls: fs.readFileSync(__dirname + '/admin.html', 'utf8')
        .split('\n') }
  ];
  /* A top-level function: the declaration starts at column 0. Anything
     nested is measured as part of its parent, which is correct \u2014 a screen
     does not get smaller by moving its arithmetic into a closure inside
     itself. Four shapes exist at column 0 in this file: `function f(`,
     `async function f(`, `L.f = function` / `L.f = (`, and
     `const f = function` / `const f = (`. */
  const OPEN = /^(?:async\s+function\s+([A-Za-z0-9_$]+)\s*\(|function\s+([A-Za-z0-9_$]+)\s*\(|(?:L|LIB)\.([A-Za-z0-9_$]+)\s*=\s*(?:async\s+)?(?:function\b|\()|(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s+)?(?:function\b|\())/;
  /* The closing brace at column 0 ends it: `}`, `};`, `})`, `});`, `})();`.
     A declaration that reaches the next column-0 declaration without one is
     not measured rather than measured wrongly. */
  const CLOSE = /^\}[)\];(\s]*$/;
  const isCode = s => {
    const t = s.trim();
    return !!t && !t.startsWith('//') && !t.startsWith('/*')
      && !t.startsWith('*');
  };
  const sized = new Map();
  SOURCES.forEach(srcf => {
    const ls = srcf.ls;
    for (let i = 0; i < ls.length; i++) {
      const m = OPEN.exec(ls[i]);
      if (!m) continue;
      const name = m[1] || m[2] || m[3] || m[4];
      let end = -1;
      for (let j = i + 1; j < ls.length; j++) {
        if (CLOSE.test(ls[j])) { end = j; break; }
        if (OPEN.test(ls[j])) break;
      }
      if (end < 0) continue;
      let n = 0;
      for (let j = i; j <= end; j++) if (isCode(ls[j])) n++;
      /* One name, one size. lint.js already fails a name defined twice; if
         one ever slips through, the ratchet holds the larger of the two
         rather than whichever came last. The same applies ACROSS the two
         files: el, toast and sayError exist in both, both small, and the
         larger is the one the ceiling should judge. */
      const was = sized.get(name);
      if (!was || n > was.n) {
        sized.set(name, { name: name, n: n, line: i + 1, file: srcf.file });
      }
      i = end;
    }
  });

  const SIZE_CEILING = 100;
  const SIZE_SLACK = 5;

  /* TODAY'S OFFENDERS, measured 2026-09-15. Regenerate with
     `node consistency.js --sizes` \u2014 never edit a number here by hand, the
     same way a version is never edited by hand. */
  const BIG_TODAY = {
    likelyToLike: 455,
    showBottle: 303,
    productForm: 299,
    renderShelf: 266,
    openLibraryCleanUp: 250,
    shopAnswer: 243,
    renderAway: 220,
    renderGaps: 170,
    renderShelfCharts: 162,
    renderUsers: 138,
    awayLookingCard: 128,
    libraryAudit: 128,
    renderOffer: 128,
    shelfFit: 128,
    flightEditor: 124,
    renderLibrary: 123,
    renderShop: 123,
    renderBuddies: 122,
    fbLoadAfterWipeCheck: 120,
    postWithRetry: 120,
    roomNotes: 120,
    shelfAxes: 106,
    showBulkStatus: 106,
    renderDiag: 104,
    renderFromUrl: 103,
    shelfBuildSheet: 103,
    receiptsDialog: 101
  };

  if (process.argv.indexOf('--sizes') >= 0) {
    const block = [...sized.values()]
      .filter(f => f.n > SIZE_CEILING)
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
      .map(f => '    ' + f.name + ': ' + f.n)
      .join(',\n');
    console.log('\n  const BIG_TODAY = {\n' + block + '\n  };');
    process.exit(0);
  }

  const grew = [], ghosts = [], shrank = [];
  Object.keys(BIG_TODAY).forEach(name => {
    const f = sized.get(name);
    if (!f) {
      ghosts.push(name + ' is in BIG_TODAY and is not a top-level function '
        + 'in index.html or admin.html \u2014 drop the line, or the '
        + 'name is free to come back at any size');
      return;
    }
    if (f.n > BIG_TODAY[name]) {
      grew.push(f.file + ':' + f.line + '  ' + name + ' is ' + f.n
        + ' code lines, allowed ' + BIG_TODAY[name] + ' \u2014 move the '
        + (f.n - BIG_TODAY[name]) + ' new line(s) into a named L. helper '
        + '(rule 30). The allowance does not go up.');
    } else if (f.n < BIG_TODAY[name] - SIZE_SLACK) {
      shrank.push(name + ' is down to ' + f.n + ' from ' + BIG_TODAY[name]
        + ' \u2014 write ' + f.n + ' so the ratchet keeps holding '
        + '(node consistency.js --sizes)');
    }
  });
  const fresh = [...sized.values()]
    .filter(f => f.n > SIZE_CEILING && !(f.name in BIG_TODAY))
    .sort((a, b) => b.n - a.n)
    .map(f => f.file + ':' + f.line + '  ' + f.name + ' is ' + f.n
      + ' code lines, over the ' + SIZE_CEILING + '-line ceiling \u2014 a '
      + 'screen lays things out and calls a named L. helper for the rest '
      + '(rule 30)');

  check('no function over the ceiling has grown', grew);
  check('no new function over the ' + SIZE_CEILING + '-line ceiling', fresh);
  check('the size list has no ghosts', ghosts);
  check('the size list has ratcheted down', shrank);
}

/* THE TABLE THAT DECIDES WHICH CHECKS RUN must cover every check there is.
   checks.json is read by check.js and by gate.py, and the gate SKIPS what it
   does not name - so a harness missing from it stops running, silently, on every
   build. That is worse than a check that cannot fail: it is a check that is
   never asked. */
{
  const table = JSON.parse(fs.readFileSync(
    __dirname + '/checks.json', 'utf8'));
  const gate = fs.readFileSync(__dirname + '/gate.py', 'utf8');
  /* THE GATE'S OWN STEPS, read off its lists rather than typed again here. */
  const steps = [...new Set((gate.match(/\(\s*'([a-z]+)',\s*\[\s*'(?:node|python3)'/g)
    || []).map(m => (m.match(/'([a-z]+)'/) || [])[1]).filter(Boolean))];
  const named = table.checks.map(c => c.name);
  const found = [];
  steps.forEach(st => {
    if (named.indexOf(st) < 0) {
      found.push(st + ' is a gate step and checks.json does not name it, so the '
        + 'gate would skip it on every build');
    }
  });
  named.forEach(n => {
    if (steps.indexOf(n) < 0) {
      found.push(n + ' is in checks.json and is not a gate step - a row nobody '
        + 'reads');
    }
  });
  table.checks.forEach(c => {
    if (!fs.existsSync(__dirname + '/' + c.harness)) {
      found.push(c.name + ' names ' + c.harness + ', which is not here');
    }
    if (!c.always && !(c.reaches || []).length) {
      found.push(c.name + ' is neither always-run nor reached by any change, so '
        + 'nothing would ever ask for it');
    }
  });
  /* THE SUPERSEDED LOCKS LEAVE THE REPO, AND THE SHAPE IS SAID ONCE.
     bump.py has pruned the folder to the version being built since the locks
     existed; push.py only ADDED, so main held 1,669 of them against the four
     here - every build's whole source, 550 builds deep, and invisible for
     months because nothing looks at a repository's size (2026-12-26). The
     failure mode is silence: drop the import or the call and they simply
     start piling up again. */
  {
    const pushSrc = fs.readFileSync(__dirname + '/push.py', 'utf8');
    const bumpSrc = fs.readFileSync(__dirname + '/bump.py', 'utf8');
    if (!/^LOCK_NAME\s*=\s*re\.compile/m.test(bumpSrc)) {
      found.push('bump.py no longer declares LOCK_NAME, which is the one '
        + 'place a named lock is spelled');
    }
    if (!/from bump import [^\n]*LOCK_NAME/.test(pushSrc)) {
      found.push('push.py does not import LOCK_NAME from bump.py, so either '
        + 'the superseded locks stay on the repo or the shape is spelled '
        + 'twice and the two can disagree about which build is current');
    }
    if (/^LOCK_NAME\s*=\s*re\.compile/m.test(pushSrc)) {
      found.push('push.py spells the lock name shape itself as well as '
        + 'importing it - two copies of one decision');
    }
    if (!/superseded_locks\(have, v\)/.test(pushSrc)) {
      found.push('push.py does not work out which locks main holds that this '
        + 'build supersedes, so the repo fills up again');
    }
    if (!/for name in gone \+ stale:/.test(pushSrc)) {
      found.push('push.py works out the superseded locks and does not put '
        + 'them in the tree, so nothing is actually removed');
    }
  }

  /* A SCHEDULED JOB IS RUN IN THE GATE ONLY FOR ITS CASES, NEVER FOR REAL.
     The four nightly jobs joined the gate on 2026-12-25 because each ran its
     selftest ONLY inside its own 04:00 workflow - so a break in one shipped
     green and surfaced the next morning, in the run that spends lookups and
     writes to the shared library. Without --selftest those same files do the
     real night's work, and the cloud gate holds the credentials to do it
     with, so a dropped flag is a money-and-data fault that would pass
     quietly.

     WHICH ROWS ARE JOBS IS DERIVED, NOT LISTED: a harness with a workflow of
     its own name is one. A list here would be the curation a check exists to
     replace, and it would go stale the day a sixth job is written. */
  {
    const wf = __dirname + '/.github/workflows/';
    const jobs = table.checks.filter(c =>
      fs.existsSync(wf + c.harness.replace(/\.js$/, '') + '.yml'));
    if (!jobs.length) {
      found.push('no check runs a scheduled job, so nothing here is proving '
        + 'that a job is run for its cases rather than for real');
    }
    jobs.forEach(c => {
      if ((c.args || []).indexOf('--selftest') < 0) {
        found.push(c.name + ' is a scheduled job and checks.json does not '
          + 'pass it --selftest, so the gate would run the real night - '
          + 'spending lookups and writing to the shared library');
      }
      /* AND THE GATE'S OWN STEP, which is a second place the flag can be
         dropped and the one that runs with the credentials. */
      const step = gate.match(new RegExp("\\(\\s*'" + c.name
        + "'\\s*,\\s*\\[([^\\]]*)\\]"));
      if (step && step[1].indexOf('--selftest') < 0) {
        found.push(c.name + ' is a scheduled job and its gate.py step does '
          + 'not pass --selftest, so the cloud gate would run the real night');
      }
    });
  }
  /* AND EVERYTHING IT NAMES IS SENT. A harness the gate runs but push.py never
     uploads is a file the runner cannot see, and the build dies on it - which is
     what v2.6.88 and v2.6.89 did (2026-10-02): checks.json was added here and
     never added to push.py's list, so consistency.js crashed in the cloud and
     the live site sat a version behind while two gates went red. */
  const push = fs.readFileSync(__dirname + '/push.py', 'utf8');
  const sends = f => push.indexOf("'" + f + "'") >= 0;
  const harnesses = table.checks.map(c => c.harness);
  ['checks.json', 'check.js'].concat(harnesses)
    .forEach(f => {
      if (!sends(f)) {
        found.push(f + ' is needed by the gate and push.py does not send it, '
          + 'so every build would die on it');
      }
    });
  /* AND WHAT THE HARNESSES THEMSELVES REQUIRE. The check above covers the
     files named in the table; it does not cover a file a harness LOADS. On
     2026-10-27 fake-sdk.js was written to answer the Firebase SDK locally,
     eleven harnesses were pointed at it, all eighteen checks passed here -
     and the gate died on MODULE_NOT_FOUND in twotab.js, because a brand new
     file is not in push.py's hand-kept list until somebody puts it there.
     Same fault as the one above, one level down, and the same cost: a red
     gate and a live site left behind. */
  harnesses.filter(f => /\.js$/.test(f)).forEach(h => {
    const at = __dirname + '/' + h;
    if (!fs.existsSync(at)) return;
    const body = fs.readFileSync(at, 'utf8');
    const re = /require\(\s*'\.\/([A-Za-z0-9._-]+)'\s*\)/g;
    let m;
    const seen = {};
    while ((m = re.exec(body))) {
      const want = m[1].indexOf('.') >= 0 ? m[1] : m[1] + '.js';
      if (seen[want]) continue;
      seen[want] = 1;
      if (!sends(want)) {
        found.push(h + ' requires ' + want + ' and push.py does not send it, '
          + 'so the gate dies on MODULE_NOT_FOUND where nothing here can '
          + 'see it');
      }
    }
  });

  check('the table that picks the checks covers every check', found);
}

/* AND THE OTHER NUMBERS THE PAPERS QUOTE (2026-11-02).
 *
 * The check above guards one count and says so: "it is the one number this
 * file knows for certain without running another harness." Three more are
 * just as certain, and all three had drifted, in both papers, in different
 * directions - which is worse than one wrong number, because two papers
 * disagreeing means neither can be trusted:
 *
 *   the app's size    README said 1.9 MB, CLAUDE.md said 1.75 MB, it was 2.66
 *   the gate's checks README said "Ten of them, and all ten must pass" in
 *                     three places; checks.json holds twenty
 *   the site's files  README said eleven, CLAUDE.md said twelve; gate.yml
 *                     copies fourteen, admin.html and Cooper's two pictures
 *                     having joined without either paper noticing
 *
 * EACH IS READ FROM THE THING ITSELF, never from a number typed here: the
 * size from the file, the checks from checks.json, the files from the cp
 * list in gate.yml. A guard holding its own copy of the answer is the fault
 * it is guarding against (rule 30d).
 *
 * THE SIZE HAS A TOLERANCE AND THE OTHER TWO DO NOT. index.html grows a
 * little every build, so an exact figure would fail on the next one and
 * teach somebody to ignore red; a fifth of a megabyte is loose enough to
 * last and tight enough that 1.75 against 2.66 is caught at once. The file
 * counts change only when somebody changes them, so they are exact.
 */
{
  const bad = [];
  const mb = fs.statSync(__dirname + '/index.html').size / 1048576;

  let gate = '';
  try { gate = fs.readFileSync(__dirname + '/.github/workflows/gate.yml', 'utf8'); }
  catch (e) { bad.push('gate.yml is missing, so the site list cannot be read'); }
  const cp = gate.match(/mkdir -p site\n([\s\S]*?)touch site\/\.nojekyll/);
  let siteFiles = 0;
  if (!cp) {
    if (gate) bad.push('gate.yml no longer lists the site files the way this reads them');
  } else {
    siteFiles = (cp[1].match(/[\w.-]+\.(html|js|json|png|webp)\b/g) || []).length;
  }

  let gateChecks = 0;
  try {
    gateChecks = JSON.parse(
      fs.readFileSync(__dirname + '/checks.json', 'utf8')).checks.length;
  } catch (e) { bad.push('checks.json could not be read'); }

  /* THE TABLE RAN OUT AT TWENTY-TWO and the papers reading 'twenty-three'
     came back as the papers having STOPPED saying the count - the same
     shape as the hyphen fault noted below, where a pattern that could not
     reach the word read as the word being absent. It runs to thirty so the
     next check added does not rediscover this. */
  const WORDS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13,
    fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20, 'twenty-one': 21, 'twenty-two': 22,
    'twenty-three': 23, 'twenty-four': 24, 'twenty-five': 25,
    'twenty-six': 26, 'twenty-seven': 27, 'twenty-eight': 28,
    'twenty-nine': 29, thirty: 30 };
  const asNumber = w => WORDS[String(w).toLowerCase()];

  ['CLAUDE.md', 'README.md'].forEach(name => {
    let text = '';
    try { text = fs.readFileSync(__dirname + '/' + name, 'utf8'); }
    catch (e) { bad.push(name + ' is missing'); return; }

    const sz = text.match(/`index\.html`[^.]*?about ([0-9.]+) MB/);
    if (!sz) {
      bad.push(name + ' no longer says how big index.html is');
    } else if (Math.abs(Number(sz[1]) - mb) > 0.2) {
      bad.push(name + ' says index.html is ' + sz[1] + ' MB; it is '
        + mb.toFixed(2));
    }

    const sf = text.match(/(?:serves|packages) the (\w+) files|serves \*\*(\w+) files\*\*/);
    const saidFiles = sf && asNumber(sf[1] || sf[2]);
    if (!saidFiles) {
      bad.push(name + ' no longer says how many files the site serves');
    } else if (siteFiles && saidFiles !== siteFiles) {
      bad.push(name + ' says the site serves ' + saidFiles + ' files; gate.yml '
        + 'copies ' + siteFiles);
    }

    /* A HYPHEN IS PART OF THE WORD. WORDS has carried 'twenty-two' all
       along and this pattern could not reach it, so the count moving
       past twenty read as the papers having stopped saying it. */
    const gc = text.match(/all ([\w-]+)(?:,| must pass| of them)/);
    const saidChecks = gc && asNumber(gc[1]);
    if (!saidChecks) {
      bad.push(name + ' no longer says how many checks the gate runs');
    } else if (gateChecks && saidChecks !== gateChecks) {
      bad.push(name + ' says the gate runs ' + saidChecks + ' checks; '
        + 'checks.json holds ' + gateChecks);
    }
  });

  /* AND THE APP'S OWN HEADER COUNTS THEM TOO. It is one of the two comments
     thin.py keeps, so it is the only prose a stranger reading the delivered
     file ever meets - and nothing checked it, which is how it came to say
     twenty on the day the gate ran thirty (2026-12-26). Both papers are held
     to this count; the header was not, and it has the widest readership of
     the three. */
  {
    const head = fs.readFileSync(__dirname + '/index.html', 'utf8')
      .slice(0, 2000);
    const m = head.match(/runs all ([\w-]+) checks/);
    if (!m) {
      bad.push("index.html's header no longer says how many checks the gate "
        + 'runs, so nothing holds it to the table');
    } else if (gateChecks && asNumber(m[1]) !== gateChecks) {
      bad.push("index.html's header says the gate runs " + m[1]
        + ' checks; checks.json holds ' + gateChecks);
    }
  }

  check('the papers quote the app, the gate and the site correctly', bad);
}

/* ONE ANSWER FILLS BOTH COPIES OF THE LIBRARY.

        fbSyncCatalog reads the live library and writes S.base; withLibrary
        fills LIB.products from a localStorage cache and re-fetches lazily,
        once a session, only when a screen asks for it. rebuildCatalog then
        overlays LIB.products ON TOP of S.base through takeLibraryCanon, so
        whichever copy is stale wins all eight canon fields - a price
        corrected in the library went on reading the old figure on the
        bottle page through every re-read of the library, and clearing the
        field made it permanent rather than fixing it, because a blank reads
        as nothing said and hands the row back to the overlay. */
{
  const bodyOf = n => {
    const i = src.indexOf('function ' + n + '(');
    return i < 0 ? null : src.slice(i, src.indexOf('\n}', i));
  };
  const sync = bodyOf('fbSyncCatalog');
  const hold = bodyOf('holdLibrary');
  const bad = [];
  if (sync === null) bad.push('fbSyncCatalog is not in the app');
  else if (sync.indexOf('holdLibrary(') < 0) {
    bad.push('fbSyncCatalog fills S.base and never calls holdLibrary');
  }
  if (hold === null) bad.push('holdLibrary is not in the app');
  else {
    ['LIB.products =', 'libraryCacheWrite(']
      .filter(w => hold.indexOf(w) < 0)
      .forEach(w => bad.push('holdLibrary never does: ' + w));
  }
  /* AND NOBODY ELSE FILLS THE HELD COPY. Three readers wrote it before
     this - the sync, withLibrary's lazy fetch and the library screen's own
     load - and two of them wrote neither the cache nor where the copy came
     from, which is how a stale one went unnoticed. Only holdLibrary, which
     is the door, and libraryCacheRead, which is the cache itself. */
  const fills = (src.match(/LIB\.products = /g) || []).length;
  if (fills !== 2) {
    bad.push(fills + ' places fill LIB.products; only holdLibrary and '
      + 'libraryCacheRead may');
  }
  check('the library read that fills S.base also fills LIB.products', bad);
}

/* THE COUNT AND THE SEND ASK ONE QUESTION.
 *
 * pendingForLibrary counts and offerToLibrary sends, and where they
 * disagree the card counts work nobody can do: the offer is refused on
 * every boot and the number never moves ("still"). Three
 * ways, all of them the card asking the easier question - worth
 * contributing against nothing, already-offered signed as an addition, and
 * the entry resolved here but looked up RAW there. Each is a call site, so
 * the suite cannot reach any of them. */
{
  const bodyOf = n => {
    const i = src.indexOf('function ' + n + '(');
    return i < 0 ? null : src.slice(i, src.indexOf('\n}', i));
  };
  const bad = [];
  const wrap = bodyOf('pendingForLibrary');
  const offer = bodyOf('offerToLibrary');
  if (wrap === null) bad.push('pendingForLibrary is not in the app');
  else if (wrap.indexOf('L.knownHere(') < 0) {
    bad.push('pendingForLibrary counts without L.knownHere, so it counts '
      + 'bottles offerToLibrary refuses as already named');
  }
  if (offer === null) bad.push('offerToLibrary is not in the app');
  else {
    if (offer.indexOf('L.resolveLibKey(') < 0) {
      bad.push('offerToLibrary decides inLib without L.resolveLibKey, so a '
        + 'correction to an entry filed under a longer name is refused as '
        + '"no such entry"');
    }
    if (/LIB\.products\s*&&\s*LIB\.products\[key\]/.test(offer)) {
      bad.push('offerToLibrary still reads LIB.products[key] raw');
    }
  }
  /* AND THE FILLS TAKE THE ROAD THAT EXISTS. The button counted them and
     sent only the fresh rows for two builds after a correction got a door,
     and said "the library has them" either way. */
  const move = bodyOf('moveShelfFacts');
  if (move === null) bad.push('moveShelfFacts is not in the app');
  else if (move.indexOf('L.fillOffers(') < 0) {
    bad.push('moveShelfFacts counts the fills and never offers them');
  }
  /* AND THE FACTS CARD STOPS COUNTING WHAT IT HAS SENT, which is the half
     that made BZ press the same button on the same ten facts. */
  const plan = bodyOf('shelfFactsPlan');
  if (plan === null) bad.push('shelfFactsPlan is not in the app');
  else if (plan.indexOf('L.alreadyOffered(') < 0) {
    bad.push('shelfFactsPlan counts facts already in the queue, so the '
      + 'number cannot move until an admin accepts them');
  }
  const auto = bodyOf('offerWhatTheLibraryLacks');
  if (auto === null) bad.push('offerWhatTheLibraryLacks is not in the app');
  else if (auto.indexOf('L.fillOffers(') < 0) {
    bad.push('offerWhatTheLibraryLacks leaves the blanks to a press');
  }
  check('what the library card counts is what the offer door sends', bad);
}

/* ONE JUDGEMENT, HOWEVER IT WAS MADE.
 *
 * Two audits raise the SAME findings with the SAME ids over the same rows,
 * and their verdicts are written to two ledgers - shared/reviewed for a
 * shared row, the account for your own bottle. L.allVerdicts exists so the
 * READING is one question. The library scan asked it; the shelf check read
 * S.reviewed raw, so a bottle settled on one screen was asked about by the
 * other for ever ("still"). A reader is a call site,
 * so no assertion can reach it. */
{
  const bad = [];
  /* THE WHOLE CALL, by walking its brackets. A regex that stops at the
     first `)` stops inside `ownedCatalog()` and reports a reader that does
     ask allVerdicts as one that does not - which is this check crying wolf
     rather than a fault. */
  const callsTo = name => {
    const out = [];
    let i = src.indexOf('L.' + name + '(');
    while (i >= 0) {
      let d = 0, j = src.indexOf('(', i);
      for (let n2 = j; n2 < src.length; n2++) {
        if (src[n2] === '(') d++;
        else if (src[n2] === ')') { d--; if (!d) { j = n2; break; } }
      }
      out.push(src.slice(i, j + 1));
      i = src.indexOf('L.' + name + '(', i + 1);
    }
    return out;
  };
  const readers = callsTo('shelfFaults').concat(callsTo('libraryAudit'));
  if (readers.length < 2) {
    bad.push('only ' + readers.length + ' verdict reader(s) found - this '
      + 'check has stopped reading the thing it names');
  }
  readers.forEach(r => {
    if (r.indexOf('L.allVerdicts(') < 0) {
      bad.push(r.slice(0, 40).trim() + '… reads one ledger, not both');
    }
  });
  check('an audit verdict is read from both ledgers, wherever it was made',
    bad);
}

/* THE MAP'S HEADLINE COUNTS WHAT THE MAP DRAWS. L.mapLine counts through
   L.countryCounts now, and that needs the geography tables - handed none
   it claims no countries at all, which is honest and silent. So the call
   site is the thing to hold: a caller that forgets MAPDATA drops the
   count off the screen with every check green. */
{
  const bad = [];
  const i = src.indexOf('L.mapLine(');
  if (i < 0) bad.push('nothing calls L.mapLine');
  else {
    const call = src.slice(i, src.indexOf(';', i));
    if (call.indexOf('MAPDATA') < 0) {
      bad.push('L.mapLine is called without MAPDATA, so the headline '
        + 'cannot count the countries the map draws');
    }
  }
  check('the map headline is given the tables it counts with', bad);
}

/* EVERY CHILD OF shared IS BOUNDED, AND EVERY BOUND IS STILL USED.
 *
 * shared carries the library, and every signed-in account READS it. It had
 * a .read and a .write and nothing else: an admin could put any child, of
 * any shape and any size, under it, and every device fetched it. It is
 * the last of the three nodes this paper has called out since the forty
 * read and write rules were counted; view/$uid and diagnostics/$uid were
 * closed first.
 *
 * The SET of children is bounded and the shape inside each is left free,
 * which is the same bargain those two struck - a shape rule on a node that
 * changes with every feature would break weekly. The names were read off
 * the code AND off the live node before the bound shipped, because a bound
 * written from a partial reading is the slug cap that refused 45 writes in
 * a day: seven children in the code, the same seven live.
 *
 * There is no single writer to read the list off, the way view/$uid reads
 * fbBuildShared - the writers are the admin page, the intake, the fill and
 * the monthly reference job - so this check is what stops the two drifting:
 * a path the code names and the rules do not bound fails, and so does a
 * bound nobody uses. */
{
  const bad = [];
  const rules = JSON.parse(fs.readFileSync(
    __dirname + '/firebase-rules.json', 'utf8'));
  const sh = ((((rules.rules || {})['bz-apps'] || {}).whisky || {}).shared) || {};
  const bound = Object.keys(sh)
    .filter(k => k[0] !== '.' && k !== '$other');
  if (!bound.length) bad.push('the shared node bounds no child at all');
  if (!sh.$other || sh.$other['.validate'] !== 'false') {
    bad.push('shared takes a child nobody named: $other is not refused');
  }
  const cat = sh.catalog || {};
  if (!cat.$other || cat.$other['.validate'] !== 'false') {
    bad.push('shared/catalog takes a child nobody named');
  }
  if (!(sh.stamp || {})['.validate']) {
    bad.push('shared/stamp takes any shape at all');
  }
  /* The project's own files, which is where a new child is named first. */
  const FILES = ['index.html', 'admin.html', 'intake.js', 'libfill.js',
    'refdata.js', 'livescan.js', 'snapshot.js'];
  const text = FILES.filter(f => fs.existsSync(__dirname + '/' + f))
    .map(f => fs.readFileSync(__dirname + '/' + f, 'utf8')).join('\n');
  const named = {};
  let m;
  const direct = /shared\/([a-zA-Z]+)/g;
  while ((m = direct.exec(text))) named[m[1]] = 1;
  const viaConst = /SHARED \+ '\/([a-zA-Z]+)/g;
  while ((m = viaConst.exec(text))) named[m[1]] = 1;
  Object.keys(named).forEach(k => {
    if (bound.indexOf(k) < 0) {
      bad.push('the code writes shared/' + k + ' and the rules bound no '
        + 'such child, so the database refuses it');
    }
  });
  /* AND A BOUND THAT STOPPED BEING NEEDED IS A FAULT OF ITS OWN. `stamp`
     is written as a field of the update rather than by path, so it is
     named here rather than found by the scan. */
  bound.filter(k => k !== 'stamp' && !named[k]).forEach(k => {
    bad.push('the rules bound shared/' + k + ' and nothing names it');
  });
  check('every child of the shared library node is bounded, and used', bad);
}

/* THE SHELF FILLS ITSELF IN, AND THE CALL SITE IS WHERE NO ASSERTION REACHES.
   The engine holds the cap and the suite tests it; whether anything ever ASKS
   is screen code, and this app has put the same bug back three builds running
   with every assertion green. Three claims: the door runs both halves, both
   shelf-up moments go through the door, and the door is the ONLY place the
   automatic fill is started - a second caller would be a second decision about
   when a shelf may spend money. */
{
  const bodyOf = n => {
    const i = src.indexOf('function ' + n + '(');
    return i < 0 ? null : src.slice(i, src.indexOf('\n}', i));
  };
  const bad = [];
  const door = bodyOf('shelfSelfService');
  if (door === null) bad.push('shelfSelfService is not in the app');
  else {
    ['offerWhatTheLibraryLacks(', 'autoFillShelf(']
      .filter(w => door.indexOf(w) < 0)
      .forEach(w => bad.push('shelfSelfService never calls ' + w + ')'));
  }
  /* THE DECLARATION IS NOT A CALL. Counting it made the first run of this
     check report two faults that were not there. */
  const noDecl = src.replace(/function (shelfSelfService|autoFillShelf)\(\)/g,
    '');
  const calls = (noDecl.match(/shelfSelfService\(\)/g) || []).length;
  if (calls !== 2) {
    bad.push(calls + ' call(s) to shelfSelfService; the two moments a shelf '
      + 'first comes up are the only ones');
  }
  const started = (noDecl.match(/autoFillShelf\(\)/g) || []).length;
  if (started !== 1) {
    bad.push(started + ' place(s) start the automatic fill; only '
      + 'shelfSelfService may');
  }
  check('a shelf that has just come up offers AND fills in', bad);
}

/* AND A REFUSAL ABOUT THE RUN STOPS EVERY QUEUE THAT ASKS. Offline, signed
   out and the day's lookup ceiling are each true of the NEXT bottle too, so a
   caller working through a queue must stop rather than ask again - and both
   callers got this wrong in the same way, because the catch reports `failed`
   and `failed` is the one kind the button's error counter deliberately skips.
   With the budget spent, "Fill in 62" asked 62 times and was refused 62
   times.

   THE FLAG IS ON THE ERROR, not matched from its words: a guard that reads
   prose dies the day the prose is reworded. So three claims - the refusals go
   through the one door, fillOneBottle carries the flag out, and both queues
   read it. */
{
  const bodyOf = n => {
    const i = src.indexOf('function ' + n + '(');
    return i < 0 ? null : src.slice(i, src.indexOf('\n}', i));
  };
  const bad = [];
  const ask = bodyOf('askLookup');
  if (ask === null) bad.push('askLookup is not in the app');
  else {
    const bare = (ask.match(/Promise\.reject\(new Error\(/g) || []).length;
    if (bare) {
      bad.push(bare + ' refusal(s) in askLookup reject an error of their own; '
        + 'stopAsking is the door that marks one as being about the run');
    }
    if ((ask.match(/stopAsking\(/g) || []).length !== 3) {
      bad.push('askLookup does not refuse all three run-level cases through '
        + 'stopAsking — offline, signed out and the day\'s ceiling');
    }
  }
  const fill = bodyOf('fillOneBottle');
  if (fill === null) bad.push('fillOneBottle is not in the app');
  else if (fill.indexOf('out.halt = !!e.stop') < 0) {
    bad.push('fillOneBottle does not carry the run-level refusal out as halt, '
      + 'so no caller can tell it from one bottle failing');
  }
  [['autoFillShelf', 'the silent run'],
   ['showEnhance', 'the button']].forEach(pair => {
    const b = bodyOf(pair[0]);
    if (b === null) bad.push(pair[0] + ' is not in the app');
    else if (b.indexOf('r.halt') < 0) {
      bad.push(pair[1] + ' (' + pair[0] + ') does not stop on a refusal about '
        + 'the run, so it asks the rest of the queue and is refused each time');
    }
  });
  check('a refusal about the run stops the queue, in both places', bad);
}

/* AND NOTHING IS ASSERTED ABOUT A BUDDY UNTIL THE READ HAS LANDED. The rows
   come from the OUTBOUND read - who can see yours - so a first run lists
   everybody while the inbound read is still in the air; with `unknown`
   starting false, every one of them was drawn red, claiming they do not
   share, which is what sent somebody round re-asking five people who had
   already said yes.

   THE DEFAULT IS THE WHOLE FIX and it is one word in a literal, so no
   assertion can reach it (rule 30) - the engine door is tested and would
   stay green with the default put back. Two claims: nothing is known at the
   start, and all three screens ask the door rather than the raw field. */
{
  const decl = src.match(/const SHARED = \{[\s\S]*?\};/);
  const bad = [];
  if (!decl) bad.push('consistency.js cannot find the SHARED literal');
  else if (!/unknown:\s*true/.test(decl[0])) {
    bad.push('SHARED does not start with who-shares-with-you unknown — a '
      + 'first run draws every buddy as not sharing while the read is still '
      + 'in the air');
  }
  const asks = (src.match(/L\.shareWhy\(/g) || []).length;
  if (asks < 3) {
    bad.push('only ' + asks + ' of the three places that draw the sharing '
      + 'state ask L.shareWhy — the masthead, the tile and the light');
  }
  check('nothing is said about a buddy until the read lands', bad);
}

/* AND NOTHING SAID IS DECIDED IN ONE PLACE. The merge asks twice - does the
   ACCOUNT hold anything, and has THIS DEVICE set this key - and the two
   disagreed about an empty string for as long as both existed: the first read
   '' as nothing and the second read it as something, so a fresh install kept
   its blank name and pushed it over the account's. Both go through
   L.saidNothing now, and a third `=== ''` inside that function is the copy
   this check exists to stop (30d). */
{
  const i = src.indexOf('function fbLoadAfterWipeCheck(');
  const body = i < 0 ? null : src.slice(i, src.indexOf('\n}', i));
  const bad = [];
  if (body === null) bad.push('fbLoadAfterWipeCheck is not in the app');
  else {
    const asked = (body.match(/L\.saidNothing\(/g) || []).length;
    if (asked < 3) {
      bad.push('the merge asks L.saidNothing ' + asked + ' time(s); the '
        + 'account test and the this-device test need three between them');
    }
    if (/=== ''/.test(body)) {
      bad.push('the merge spells out an empty-string test of its own; '
        + 'L.saidNothing is the door');
    }
  }
  check('the merge decides what counts as nothing said in one place', bad);
}

/* A MERGE BURIES THE NAME AS WELL AS THE KEY. A shelf bottle's own k is a
   DISPLAY NAME and the catalogue is keyed by display name, so a forwarding
   address written on library slugs alone leaves that bottle showing nowhere
   - L.showsUnder answers '' for it - while every identity door resolves and
   reports nothing wrong. One of BZ's bottles was stranded exactly that way
   the moment its entry was merged. The assertions hold the engine side; this
   holds the WRITE, which is screen code on the admin page. */
{
  const bad2 = [];
  const i = ADMIN.indexOf('function libraryMergeWrite(');
  if (i < 0) {
    bad2.push('libraryMergeWrite is not on the admin page');
  } else {
    const body = ADMIN.slice(i, ADMIN.indexOf('\n}', i));
    ['was.name', 'kept.name', 'buryKey'].filter(w => body.indexOf(w) < 0)
      .forEach(w => bad2.push('libraryMergeWrite never mentions ' + w
        + ', so a merge may bury the key and not the name it showed under'));
  }
  check('a merge buries the display name as well as the key', bad2);
}

/* THE PAPERS COUNT THESE CHECKS CORRECTLY (v2.8.47).
 *
 * CLAUDE.md and README.md both said "80 wiring checks" while this file ran
 * 116, and both quoted an assertion count from three thousand assertions ago.
 * It is the App-use fault one floor up (rule 9z): a paper that miscounts the
 * thing in front of the reader is worse than one that says nothing, because
 * the reader cannot tell which half of it is stale.
 *
 * ONLY THIS COUNT IS GUARDED HERE - it is the one number this file knows for
 * certain without running another harness.
 *
 * LAST, AND IT COUNTS ITSELF. `checks` is final only once every check above
 * has run, so this sits at the bottom - and the number the papers have to
 * quote includes this check, which is not counted yet while it reads them.
 */
/* US ENGLISH IN EVERYTHING A READER MEETS. BZ, 2026-12-19, of a flight screen
   reading "POURED NOWHERE ELSE IN THE PROGRAMME": "US English please. We've
   gone over this." The "again" is the finding - it had drifted back more than
   once, because nothing checked it and because the service writes whatever
   the model leans toward.

   WHAT IT READS, and why only these. Help entries and HTML text are the words
   a reader actually meets; the .gs prompt strings are what the model is told,
   and the prose it writes from them reaches the screen - which is why the
   shared US_SPELLING_ rule exists and why this check holds the prompts to it
   as well. Engine door names, data keys and comments are NOT read: `colour` is
   the key of a column in every saved note on every device and cannot move, and
   a comment is for whoever is reading the code. That is the same ruling the
   Bottleprint rename landed on - of 40 uses the reader met three.

   THREE THINGS KEEP A BRITISH SPELLING and each says why, the way an action's
   allowance does. An allowance that stops being needed fails this check. */
{
  const BRITISH = [
    [/\bprogramme/i, 'program'], [/\bcolour/i, 'color'], [/\bflavour/i, 'flavor'],
    [/\bfavourite/i, 'favorite'], [/\bneighbour/i, 'neighbor'], [/\bbehaviour/i, 'behavior'],
    [/\bgrey\b/i, 'gray'], [/\blitre/i, 'liter'], [/\bageing\b/i, 'aging'],
    [/\brecognis/i, 'recognize'], [/\banalys[ei]/i, 'analyze'], [/\borganis[ei]/i, 'organize'],
    [/\bnormalis[ei]/i, 'normalize'], [/\blabelled/i, 'labeled'], [/\bcancelled/i, 'canceled'],
    [/\bjudgement/i, 'judgment'], [/\bencyclopaedia/i, 'encyclopedia'],
    [/\bcharacteris[ae]/i, 'characterize'], [/\bcentre\b/i, 'center'],
    [/\bwhilst\b/i, 'while'], [/\bmillilitre/i, 'milliliter'], [/\brealis[ei]/i, 'realize'],
  ];
  /* ALLOWED, WITH THE REASON, because each is a thing that is not a word. */
  const ALLOWED = [
    // Brand and place names are spelled the way their owner spells them.
    'Cask Favourites', 'Earl Grey', 'Grey Goose', 'Kintyre',
    // The note column's key, which is in every saved note on every device.
    // L.tnWord is the one door that says what a reader is shown instead.
    "'colour'", '"colour"', 'colour, nose, palate', 'tnWord',
    // An input alias: somebody typing the British word still matches.
    "'sulphurous'",
    // The axis id, which keys the stored taste profile. Its `say` and
    // `label` sit on the same line and ARE read.
    "id: 'flavour'",
    // A field of the service's own JSON answer, read back by name.
    'r.colour',
    // Words printed on a Scotch label, quoted so a reader knows them.
    'added colour, non-chill filtered',
    // An error code from Firebase, not our prose.
    'auth/cancelled-popup-request',
    // The shared rule itself has to name the spellings it forbids.
    'US_SPELLING_', 'Never the British spelling',
  ];
  const excused = line => ALLOWED.some(a => line.indexOf(a) >= 0);
  const offenders = [];
  const look = (where, line, n) => {
    if (excused(line)) return;
    BRITISH.forEach(([re, us]) => {
      const m = line.match(re);
      if (m) offenders.push(where + ':' + n + '  ' + m[0] + ' -> ' + us
        + '   ' + line.trim().slice(0, 70));
    });
  };
  /* The help entries and the markup of every page the site serves. A `def:`
     or `term:` is read by a person in the app; text between two tags is on
     the screen. Nothing else in index.html is read, because the rest is code
     and comments. */
  [['index.html', src], ['privacy.html', fs.existsSync(__dirname + '/privacy.html')
      ? fs.readFileSync(__dirname + '/privacy.html', 'utf8') : ''],
   ['admin.html', fs.existsSync(__dirname + '/admin.html')
      ? fs.readFileSync(__dirname + '/admin.html', 'utf8') : '']]
    .forEach(([name, text]) => {
      text.split('\n').forEach((line, i) => {
        const t = line.trim();
        if (/^(\/\/|\*|\/\*)/.test(t)) return;          // a comment is not read
        if (/\b(def|term|say|label|teach|placeholder)\s*[:=]\s*['"]/.test(line)
            || />[^<>]*[A-Za-z]{3}[^<>]*</.test(line)) look(name, line, i + 1);
      });
    });
  /* The prompts. What the model is told becomes what it writes, so a British
     word here comes back on a screen. Only string literals, so the comments
     around them stay the author's own. */
  ['Code.gs', 'label.gs', 'recap.gs', 'shelf.gs'].forEach(name => {
    if (!fs.existsSync(__dirname + '/' + name)) return;
    fs.readFileSync(__dirname + '/' + name, 'utf8').split('\n')
      .forEach((line, i) => {
        const t = line.trim();
        if (/^(\/\/|\*|\/\*)/.test(t)) return;
        if (/['"]/.test(line)) look(name, line, i + 1);
      });
  });
  check('US English in everything a reader meets', offenders);
}

{
  const mine = checks + 1;
  const bad = [];
  ['CLAUDE.md', 'README.md'].forEach(name => {
    let text = '';
    try { text = fs.readFileSync(__dirname + '/' + name, 'utf8'); }
    catch (e) { bad.push(name + ' is missing'); return; }
    const m = text.match(/node consistency\.js +# *([0-9,]+) wiring checks/);
    if (!m) {
      bad.push(name + ' no longer says how many wiring checks there are');
      return;
    }
    const said = Number(m[1].replace(/,/g, ''));
    if (said !== mine) {
      bad.push(name + ' says ' + said + ' wiring checks; there are ' + mine);
    }
  });
  check('the papers count these checks correctly', bad);
}



console.log('\n  ' + (bad ? '\u2716 ' + bad + ' of ' + checks + ' checks found something'
  : '\u2713 all ' + checks + ' consistency checks pass'));
