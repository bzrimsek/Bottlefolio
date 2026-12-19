/* EVERY POUR CONTROL IN THE APP, DRIVEN, AND WHAT EACH ONE WRITES.
   Every other check here asks whether a screen is right about itself; this
   one asks whether the thing somebody does most often does the same thing
   wherever they press it. Three recorders exist - pourNow, pourAway and
   renderAway's own inline write - and nothing held them to one another, so
   a pour out at a bar named nobody, reached nobody's account and had no way
   back, while the same bottle poured off the shelf did all three.

   It walks shots.js's own SCREENS and MODALS so a screen added there is
   measured here too (30d), with two people in the room, and presses every
   control whose words are a pour. */
const { SCREENS, MODALS, drawScreen, boot } = require('./shots.js');

/* WHAT A POUR CONTROL SAYS. Not a guess at class names: the label is what
   somebody reads, and the aria-label is what the drawn ones carry. */
const POUR_WORDS = /^(pour|pour it|log it|pour again|pour it with them)$/i;

/* WITH NOBODY IN THE ROOM EVERY PATH LOOKS IDENTICAL, which is why this
   fixture is two named people: the differences only exist when there is
   somebody to record. */
const ROOM = { nik: { name: 'Nik' }, mo: { name: 'Mo' } };

async function main() {
  const { b, p } = await boot();
  const rows = [];
  for (const entry of SCREENS) {
    const name = entry[0];
    try { await drawScreen(p, entry); } catch (e) { continue; }
    const found = await p.evaluate(([words, room]) => {
      const re = new RegExp(words, 'i');
      /* INSTRUMENTED AT THE RECORDERS, not at the button: what matters is
         what reached the log and who it reached, and a button may route
         through any of three doors. */
      S.guests = Object.assign({}, S.guests, room);
      GUEST.who = 'nik'; GUEST.others = ['mo'];
      const seen = [];
      const labels = [];
      const scope = document.querySelector('.screen.on') || document.body;
      /* ONLY WHAT IS ON THE SCREEN. Every panel of the pour tab shares
         scr-pour and stays in the DOM when hidden, so a search over the
         active screen finds the Out form's Log it from six different
         panels - the trap this project already records about a step that
         pressed somebody else's button. getClientRects is the test the tap
         scan has always used. */
      [...scope.querySelectorAll('button')].forEach(b => {
        if (!b.getClientRects().length) return;
        const t = (b.textContent || '').trim();
        const al = (b.getAttribute('aria-label') || '').trim();
        if (re.test(t) || re.test(al)) labels.push(t || al);
      });
      return labels;
    }, [POUR_WORDS.source, ROOM]);
    /* ONE OF EACH, because a shelf of 356 rows draws 356 of one control and
       pressing them all would say the same thing 356 times. */
    for (const label of [...new Set(found)]) {
      /* REDRAWN BEFORE EACH PRESS. A pour changes the shelf, the log and
         the screen, so a step that presses two controls off one drawing is
         measuring whatever the first one left behind. */
      try { await drawScreen(p, entry); } catch (e) { continue; }
      const got = await p.evaluate(([words, room, want]) => {
        const re = new RegExp(words, 'i');
        S.guests = Object.assign({}, S.guests, room);
        GUEST.who = 'nik'; GUEST.others = ['mo'];
        let shared = 0;
        const realShare = window.shareTasting;
        window.shareTasting = function () {
          shared++;
          return realShare ? realShare.apply(null, arguments) : null;
        };
        let undo = false;
        const said = [];
        const realToast = window.toast;
        window.toast = function (t, o) {
          said.push(String(t).slice(0, 48));
          if (o && o.label) undo = true;
          return realToast.apply(null, arguments);
        };
        const scope = document.querySelector('.screen.on') || document.body;
        const btn = [...scope.querySelectorAll('button')].find(b => {
          if (!b.getClientRects().length) return false;
          const t = (b.textContent || '').trim();
          const al = (b.getAttribute('aria-label') || '').trim();
          return (t === want || al === want) && (re.test(t) || re.test(al));
        });
        if (!btn) return { miss: true };
        const before = S.history.length;
        /* THE MODAL HOST IS ONE PERSISTENT NODE and the overlay is always in
           the markup, so "is a modal on screen" answers yes to whatever the
           last step left standing - which reported all nineteen controls as
           asking, including the one already measured as writing silently. It
           is the CHANGE that is the answer, so the overlay is closed first
           and the open class read after. */
        /* A Log it WITH AN EMPTY FORM WRITES NOTHING AND SAYS SO, which
           reads exactly like a control that behaves. Every field on the
           screen is filled first, or this measures the refusal rather than
           the pour. */
        [...scope.querySelectorAll('input, textarea')].forEach(f => {
          if (f.type === 'checkbox' || f.type === 'radio') return;
          if (!f.getClientRects().length) return;
          if (String(f.value || '').trim()) return;
          f.value = f.tagName === 'TEXTAREA' ? 'Measured Dram' : 'Measured Dram';
          f.dispatchEvent(new Event('input', { bubbles: true }));
          f.dispatchEvent(new Event('change', { bubbles: true }));
        });
        const ov = document.getElementById('overlay');
        if (ov && ov.classList.contains('on')) closeModal();
        const wasOpen = !!(ov && ov.classList.contains('on'));
        try { btn.click(); } catch (e) { return { threw: e.message }; }
        const asked = !!(ov && ov.classList.contains('on')) && !wasOpen;
        /* ANSWER THE SHEET. Stopping at "it asked" is a check that cannot
           fail: nothing is written, so nothing can be missing from it. The
           room is already ticked when the sheet opens, so pressing its own
           Pour is the ordinary thing somebody does, and what lands in the
           log afterwards is the whole question. */
        let answered = false;
        let sheetBtns = null;
        let err = null;
        if (asked) {
          const sheet = document.getElementById('modal');
          sheetBtns = [...sheet.querySelectorAll('button')]
            .map(b => (b.textContent || '').trim()).join('|');
          const yes = [...sheet.querySelectorAll('button')]
            .find(b => (b.textContent || '').trim() === 'Pour');
          if (yes) {
            try { yes.click(); answered = true; }
            catch (e) { err = e.message; }
          }
        }
        /* AND AN INDIVIDUAL POUR ASKS WHAT YOU MADE OF IT - the rating AND
           a note, every time. A flight is deliberately not this, so only
           the controls that write ONE glass are held to it. */
        let verdict = null;
        if (answered) {
          const sheet = document.getElementById('modal');
          const open = !!(ov && ov.classList.contains('on'));
          /* scoreRow builds `.chiprow.scale` of plain chips - a selector
             guessed at its class name found none and reported every pour
             as asking for no rating, which is this file's own standing
             lesson about a step that blames the app for its own driving. */
          const rungs = sheet.querySelectorAll('.scale .chip').length;
          const box = sheet.querySelector('textarea, input.field');
          verdict = { open: open, rungs: rungs, note: !!box, kept: null };
          if (open && box) {
            box.value = 'Measured note';
            box.dispatchEvent(new Event('input', { bubbles: true }));
            const save = [...sheet.querySelectorAll('button')]
              .find(b => (b.textContent || '').trim() === 'Save');
            if (save) {
              save.click();
              const e2 = S.history[S.history.length - 1];
              verdict.kept = /Measured note/.test(
                JSON.stringify(S.edits || {}) + JSON.stringify(e2 || {}));
            }
          }
        }
        const wrote = S.history.length - before;
        const e = wrote > 0 ? S.history[0] : null;
        const e2 = wrote > 0 ? S.history[S.history.length - 1] : null;
        const rec = (e && e.kind === 'pour' && e.g) ? e
          : (e2 && e2.kind === 'pour' ? e2 : e);
        window.shareTasting = realShare;
        window.toast = realToast;
        if (wrote > 0) S.history.length = before;
        return { asked: asked, answered: answered, wrote: wrote,
          sheetBtns: sheetBtns, err: err, said: said.join(' / '),
          verdict: verdict,
          room: rec && rec.g ? rec.g.join('+') : null,
          withU: rec && rec.with ? rec.with.join('+') : null,
          shared: shared, undo: undo };
      }, [POUR_WORDS.source, ROOM, label]);
      rows.push(Object.assign({ screen: name, label: label }, got));
    }
  }
  console.log('');
  if (!rows.length) {
    console.log('  pours.js found no pour control on any screen — the words '
      + 'changed, and this check is now blind');
    await b.close();
    process.exit(1);
  }
  console.log('  screen        control   asked  wrote  room     shared  undo');
  rows.forEach(r => {
    console.log('  ' + (r.screen + '            ').slice(0, 13)
      + ' ' + (r.label + '        ').slice(0, 9)
      + ' ' + (r.miss ? 'GONE' : r.threw ? 'THREW' : (r.asked ? 'yes ' : 'no  '))
      + '   ' + (r.wrote === undefined ? '-' : r.wrote)
      + '      ' + ((r.room || '-') + '       ').slice(0, 8)
      + ' ' + ((r.shared === undefined ? '-' : r.shared) + '      ').slice(0, 7)
      + ' ' + (r.undo === undefined ? '-' : r.undo ? 'yes' : 'no'));
  });
  /* WRITING IS THE TEST, NOT ASKING. A control that opens the who-was-this
     -for sheet writes nothing yet and is correct by construction; one that
     has already written a pour must carry the room, whatever it opens
     afterwards - the score sheet comes up AFTER the write, so judging on
     "did a modal appear" passed every one of these. */
  const bad = rows.filter(r => !r.miss && !r.threw && r.wrote > 0 && !r.room);
  /* A SHEET THAT OPENED AND WROTE NOTHING WHEN ANSWERED is a dead control,
     and would otherwise read as a pass by writing no bad row. */
  const dead = rows.filter(r => r.answered && r.wrote === 0);
  console.log('');
  if (bad.length) {
    bad.forEach(r => console.log('  \u2716 ' + r.screen + ' \u00b7 "' + r.label
      + '" writes a pour naming nobody, with two people in the room'
      + (r.shared ? '' : ', and it reaches no account')
      + (r.undo ? '' : ', and offers no way back')));
  }
  /* A CONTROL WHOSE SHEET THIS PASS CANNOT ANSWER IS NOT GRADED, and must
     not be counted among the ones that behaved: a lineup slot opens its own
     glass sheet, not the who-was-this-for sheet, so nothing here presses it
     through to a write. Said out loud, because a pass that measured nothing
     must not read like a pass. */
  const ungraded = rows.filter(r => !r.miss && !r.threw && !r.answered
    && r.wrote === 0);
  const graded = rows.length - ungraded.length;
  ungraded.forEach(r => console.log('  \u00b7 not graded: ' + r.screen
    + ' \u00b7 "' + r.label + '" opens a sheet this pass cannot answer'));
  dead.forEach(r => console.log('  \u2716 ' + r.screen + ' \u00b7 "' + r.label
    + '" asked who the pour was for and then wrote nothing'
    + (r.sheetBtns ? '  [sheet: ' + r.sheetBtns + ']' : '')
    + (r.err ? '  [threw: ' + r.err + ']' : '')
    + '  [said: ' + (r.said || 'nothing') + ']'));
  /* THE RATING AND THE NOTE, ASKED EVERY TIME. */
  const noAsk = rows.filter(r => r.wrote > 0 && r.verdict
    && (!r.verdict.open || !r.verdict.rungs || !r.verdict.note));
  noAsk.forEach(r => console.log('  \u2716 ' + r.screen + ' \u00b7 "' + r.label
    + '" pours and then asks '
    + (!r.verdict.open ? 'nothing'
      : !r.verdict.rungs ? 'for no rating'
      : 'for no note')));
  const lost = rows.filter(r => r.verdict && r.verdict.kept === false);
  lost.forEach(r => console.log('  \u2716 ' + r.screen + ' \u00b7 "' + r.label
    + '" took a note and kept none of it'));

  /* THE FLOOR. With no control driven all the way to a write there is
     nothing to be right or wrong about, and the four that can be are the
     four roads a pour takes: a shelf row, a history row, a bottle page and
     the Out screen. */
  const FLOOR = 4;
  console.log('  ' + rows.length + ' pour control(s) on '
    + [...new Set(rows.map(r => r.screen))].length + ' screen(s): '
    + graded + ' driven to a pour, ' + ungraded.length + ' not graded, '
    + (bad.length + dead.length) + ' that do not carry the room');
  if (graded < FLOOR) {
    console.log('  \u2716 only ' + graded + ' control(s) reached a pour, '
      + 'under the floor of ' + FLOOR + ' \u2014 this pass proved nothing');
  }
  if (bad.length + dead.length + noAsk.length + lost.length
      || graded < FLOOR) process.exit(1);
  await b.close();
}
main();
