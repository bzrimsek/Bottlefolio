/* WHERE ONE SCREEN DISAGREES WITH ANOTHER.

   Every other check in this project asks whether a screen is right about
   itself: shots.js measures the marks on it, screens.js draws it,
   consistency.js reads the wiring behind it. Not one of them can see two
   screens answering the same question two ways, which is the whole of what
   a person meets when they use the app - a list with a head here and none
   there, a button called Pour on one row and Pour it on the next, a column
   right-aligned on one list and left on its twin.

   "My consistency ask was much broader than you read." Four dimensions:
   lists and columns, controls, words, marks.

   IT WALKS shots.js's OWN TABLES. A list of screens here would drift, and
   the screen that fell out of it is exactly the one nobody would be
   comparing (30d). */
const { SCREENS, drawScreen, boot, PHONE, DESK } = require('./shots.js');
const fs = require('fs'), path = require('path');
const LEDGER = path.join(__dirname, 'sameness.json');

let fails = 0, checks = 0;
function ok(w) { checks++; console.log('  \u2713 ' + w); }
function bad(w, d) {
  checks++; fails++;
  console.log('  \u2716 ' + w);
  if (d) console.log(d.split('\n').map(l => '      ' + l).join('\n'));
}

/* A LIST'S HEAD AND ITS ROWS ARE ONE OBJECT. A head is a row of column
   names and it is only a head if it sits on the same tracks as the rows
   under it: a different track count is a head naming the wrong things, and
   a different alignment is a name that does not point at its own column.

   READ AT BOTH WIDTHS, because a head is hidden on a phone in most of
   these lists and a column language only has to agree where both are
   drawn. */
const LISTS = `(() => {
  const vis = n => n.getClientRects().length > 0;
  const tracks = n => getComputedStyle(n).gridTemplateColumns
    .split(' ').filter(Boolean)
    .map(v => Math.round(parseFloat(v)) || v).join(' ');
  const cells = n => Array.prototype.slice.call(n.children)
    .filter(c => getComputedStyle(c).position !== 'absolute')
    .map(c => ({
      align: getComputedStyle(c).textAlign,
      just: getComputedStyle(c).justifySelf,
      left: Math.round(c.getBoundingClientRect().left),
      right: Math.round(c.getBoundingClientRect().right),
      text: (c.textContent || '').trim().slice(0, 20)
    }));
  const out = [];
  document.querySelectorAll('.screen.on .listhead').forEach(h => {
    if (!vis(h)) return;
    /* THE ROWS OF THIS HEAD ARE THE ONES WEARING ITS SHAPE. A screen may
       hold two lists, and matching on "the next .item" pairs a head with
       whatever happens to follow it in the markup. */
    /* A HEAD PAIRS WITH THE ROWS IT SITS OVER, found by STRUCTURE rather
       than by name. Pairing on a shared class missed the SHELF entirely -
       its head is .listhead.shelfgrid over rows of .item.cols7, so the two
       halves of the biggest list in the app share no class and nothing
       could connect them. Which is itself worth knowing: the two grid
       templates are written twice and only the geometry holds them
       together, so the geometry is what this asks about. */
    const shape = Array.prototype.slice.call(h.classList)
      .filter(c => c !== 'listhead')[0] || '';
    const box = h.parentElement;
    if (!box) return;
    const rows = Array.prototype.slice.call(box.querySelectorAll('.item'))
      .filter(vis);
    if (!rows.length) return;
    /* THE TRACKS THEMSELVES, not just how many. Two grids may agree about
       the count and disagree about the widths - the shelf's head sat
       OUTSIDE the list and its rows INSIDE the list's 1px border, so every
       column name was 2px off the column it names. Nobody can see 2px;
       the point is that nothing was measuring it. */
    out.push({ shape: shape, headTracks: tracks(h),
      rowTracks: tracks(rows[0]), head: cells(h), row: cells(rows[0]),
      rows: rows.length });
  });
  return out;
})()`;

/* EVERY ROW LIST ON THE SCREEN, by the shape its rows wear. A shape is a
   list's column language: `.item.hcols` is the log, `.item.lncols` a
   lineup, `.item.cols7` the shelf. */
const ALL_LISTS = `(() => {
  const vis = n => n.getClientRects().length > 0;
  const out = {};
  document.querySelectorAll('.screen.on .item').forEach(r => {
    if (!vis(r)) return;
    const shape = Array.prototype.slice.call(r.classList)
      /* A COLUMN LANGUAGE IS NAMED EITHER WAY in this app - hcols,
         lncols, bcols, and cols7, which is the SHELF and is the biggest
         list there is. Matching only the first spelling left it out of
         the one check written to cover every list. (No backticks in this
         comment: the walk is handed to the page as a template string.) */
      .filter(c => /^(cols\\d+|[a-z]+cols)$/.test(c))[0];
    if (!shape) return;
    if (!out[shape]) out[shape] = { shape: shape, rows: 0, head: false };
    out[shape].rows++;
  });
  /* BY STRUCTURE, not by a shared class - the same pairing check 1 needed.
     The shelf's head is .listhead.shelfgrid over .item.cols7 rows, so
     asking whether a head wears the row's class reported the biggest list
     in the app as headless when it has one. */
  document.querySelectorAll('.screen.on .listhead').forEach(h => {
    if (!vis(h) || !h.parentElement) return;
    h.parentElement.querySelectorAll('.item').forEach(r => {
      Array.prototype.slice.call(r.classList).forEach(c => {
        if (out[c]) out[c].head = true;
      });
    });
  });
  return Object.keys(out).map(k => out[k]);
})()`;

/* EVERY CONTROL ON THE SCREEN, by the words on it. A label is what a
   person recognises a control BY, so two controls carrying one label are
   one control to them and have to look like it - and one job carrying two
   labels is two things to them when it is one. */
const CONTROLS = `(() => {
  const vis = n => n.getClientRects().length > 0;
  const out = [];
  document.querySelectorAll('.screen.on button, .screen.on a.btn')
    .forEach(n => {
      if (!vis(n)) return;
      const t = (n.textContent || '').trim();
      /* A WORD, NOT A GLYPH. A bare + or x is a MARK rather than a label:
         the map's zoom button and the circles strip's new-circle tab both
         say "+" and are not one control, so holding them to one drawing
         says nothing to a reader. What governs a mark is the 20px floor a
         one-mark button is held to, in shots.js. */
      if (!t || t.length < 2 || t.length > 28) return;
      /* AND A NAME, NOT A DATUM. A tile reads "Bourbon134" - its words
         plus the count it carries - and a shelf drawing that tile large and
         the same type small is two sizes of one thing rather than two names
         for one act. A label holding a digit is content, so it is left to
         the type and tap passes, which measure it where it is drawn. This
         walk is handed to the page as a template string, so a backtick in a
         comment here ends the template - the same trap a bare escape is. */
      if (/[0-9]/.test(t)) return;
      /* AND A WORD, NOT A ROW OF MARKS: five stars are a mark the same way
         a bare + is, and the 20px floor in shots.js is what governs it. */
      if (!/[A-Za-z]/.test(t)) return;
      const cs = getComputedStyle(n);
      const r = n.getBoundingClientRect();
      out.push({
        label: t,
        cls: Array.prototype.slice.call(n.classList).sort().join(' '),
        size: cs.fontSize, weight: cs.fontWeight, radius: cs.borderRadius,
        h: Math.round(r.height),
        /* A SHEET'S ANSWER IS A SENTENCE, not a named control - Delete it
           and Keep it are read as a pair with the question above them.
           That is the same line the App use check already draws. */
        inSheet: !!n.closest('.modal, .overlay'),
        /* A BUTTON THAT FILLS ITS LINE IS READ WITH THE SENTENCE ABOVE IT,
           which is the one case the rename let keep the word: "Pour it"
           under "Next for you" is an answer, and "Pour" on a shelf row is a
           verb in a row of controls. That is the same line the App use
           check draws with this class. Until 2026-12-14 the .sheet CARD
           class stood in for it by accident - .sheet is a card here, not a
           modal, so that filter was excluding most of the app from the
           comparison rather than excluding an answer. */
        wide: n.classList.contains('wide'),
        /* A TAB IS COMPARED WITH TABS. Its corner is rounded at the TOP
           ONLY because it is a folder tab, which is the app's stated
           exception for a roundness that means something, and the one in
           front is set heavier because it is the one you are standing on.
           Both differences are what being a tab IS, so holding a tab to a
           plain button's drawing says nothing to a reader - the line the
           bare + mark already drew. Partitioned rather than dropped, so a
           tab drawn two ways among tabs still fails. */
        isTab: n.classList.contains('ftab')
          || !!n.closest('.chiprow[role="tablist"]'),
        /* THE STATE A CONTROL IS IN, because a control in two states is two
           drawings on purpose: the tab you stand on is set heavier, the
           chip you picked is filled. Those are marked by an ATTRIBUTE and
           carry the same classes, so until 2026-12-14 the second drawing
           was dropped as a duplicate and an on-state could be drawn two
           ways with nothing to see it. With the state in the key an
           on-state is only ever compared with other on-states, which is
           what makes comparing the LOOK safe. */
        state: ['aria-selected', 'aria-pressed', 'data-on']
          .map(a => n.getAttribute(a) || '').join('|')
      });
    });
  return out;
})()`;

/* WHAT A ROW LETS YOU DO. Pour it, rate it, take it off - the three acts a
   row can carry. A list offering fewer than its neighbour is not WRONG on
   its own: a buddy's bottle is not yours to pour and a sealed glass is
   opened rather than poured. So this is a RATCHET, the shape agree.js
   already has - the answer is recorded, and what fails is a CHANGE
   nobody looked at. A row quietly losing its Pour is the fault; the log
   row had exactly that for three builds. */
const ACTS = `(() => {
  const vis = n => n.getClientRects().length > 0;
  /* THE CONTROL, NEVER ITS SLOT. pourslot and rateslot are the CELLS a
     row keeps for those controls and they are there whether the control
     is or not - counting them made this read "you can pour here" off an
     empty box, and the mutant that took the Pour button away passed. */
  const kinds = { pourglass: 'pour', favstar: 'rate', dismiss: 'drop',
    sorthead: 'sort' };
  const out = {};
  document.querySelectorAll('.screen.on .item').forEach(r => {
    if (!vis(r)) return;
    const shape = Array.prototype.slice.call(r.classList)
      .filter(c => /^(cols\\d+|[a-z]+cols)$/.test(c))[0];
    if (!shape) return;
    if (!out[shape]) out[shape] = { rows: 0, acts: {} };
    out[shape].rows++;
    Object.keys(kinds).forEach(cl => {
      if (r.querySelector('.' + cl)) out[shape].acts[kinds[cl]] = 1;
    });
  });
  return Object.keys(out).map(k => ({ shape: k, rows: out[k].rows,
    acts: Object.keys(out[k].acts).sort().join('+') || 'none' }));
})()`;

(async () => {
  console.log('\n  WHERE ONE SCREEN DISAGREES WITH ANOTHER\n');
  const { b, p, threw } = await boot();
  const seen = {}, lists_ = {}, ctrls = {}, acts = {};

  for (const width of [PHONE, DESK]) {
    await p.setViewportSize(width);
    const w = width.width;
    for (const entry of SCREENS) {
      const drew = await drawScreen(p, entry);
      if (drew !== 'ok') continue;
      (await p.evaluate(CONTROLS)).forEach(c => {
        const k = c.label + '\u0000' + w + '\u0000' + (c.isTab ? 'tab' : '')
          + '\u0000' + c.state;
        if (!ctrls[k]) ctrls[k] = [];
        /* ONE RECORD PER CLASS STRING AND DRAWING, so 356 identical shelf
           rows are one control rather than 356, while a row drawn
           differently is still two. The class string alone was the test
           until 2026-12-14, which made every difference an ATTRIBUTE
           drives invisible - a selected tab carries the same classes as an
           unselected one. The state is in the key above, so like is
           compared with like and the drawing can be part of what counts as
           a second record. */
        const way = c.cls + '\u0000' + c.size + '/' + c.weight;
        if (!ctrls[k].some(x => x.cls + '\u0000' + x.size + '/' + x.weight
          === way)) {
          c.screen = entry[0];
          ctrls[k].push(c);
        }
      });
      if (w === PHONE.width) {
        /* A LIST ON A SCREEN IS THE UNIT. Keyed on the shape alone, the
           FIRST screen drawing it won and every other screen's answer was
           invisible - a row losing its Pour on one of two screens changed
           nothing, which a mutant proved. */
        (await p.evaluate(ACTS)).forEach(a => {
          acts[a.shape + ' on ' + entry[0]] = a.acts;
        });
      }
      const lists = await p.evaluate(LISTS);
      lists.forEach(l => {
        const key = l.shape + ' @' + w;
        if (!seen[key]) seen[key] = { screen: entry[0], w: w, l: l };
      });
      /* EVERY LIST, headed or not. A head that is missing is the fault
         this dimension exists for, and a pass that only looks at lists
         WITH heads can never see one. */
      const all = await p.evaluate(ALL_LISTS);
      all.forEach(a => {
        const key = a.shape + ' @' + w;
        if (!lists_[key]) lists_[key] = { screen: entry[0], w: w, a: a };
      });
    }
  }

  /* 1. THE HEAD SITS ON ITS ROWS' TRACKS. */
  const offTracks = [];
  /* THE TRACK WIDTHS ARE NOT COMPARED, and that is a decision rather than
     an omission. A head's box may hold a nested list as well as its own
     rows - a lineup's groups do - so "the first .item under this head" is
     sometimes somebody else's row, and asking about widths reported two
     false findings out of three on its first run. Count and alignment are
     exact. The one real thing it found, the shelf's head sitting outside
     the list's 1px border while its rows sit inside it, is fixed at the
     source instead. */
  const offAlign = [];
  Object.keys(seen).forEach(k => {
    const { screen, w, l } = seen[k];
    if (l.headTracks !== l.rowTracks) {
      offTracks.push(l.shape + ' on ' + screen + ' at ' + w + 'px: the head '
        + 'is ' + l.headTracks + ' column(s) over ' + l.rowTracks
        + ' in its ' + l.rows + ' row(s)');
    }
    const n = Math.min(l.head.length, l.row.length);
    for (let i = 0; i < n; i++) {
      const h = l.head[i], r = l.row[i];
      /* THE NAME POINTS AT ITS OWN COLUMN. Compared by which EDGE each
         sits against rather than by the textAlign word: a cell may be
         placed by justify-self, by text-align or by the track's own size,
         and all three put the words somewhere. What a reader meets is the
         edge. */
      /* THE EDGE, RESOLVED. The two lines that used to stand here computed
         an edge for each cell and then tested h.align !== r.align - the
         textAlign word the comment above says this does NOT use, with the
         edges dropped on the floor. A cell that does not stretch is placed
         by justify-self and its textAlign says nothing. */
      const side = c => (c.just && c.just !== 'auto' && c.just !== 'stretch'
        ? (c.just === 'end' ? 'right' : c.just === 'start' ? 'left' : c.just)
        : (c.align === 'right' ? 'right'
          : c.align === 'center' ? 'center' : 'left'));
      if (side(h) !== side(r) && h.text && r.text) {
        offAlign.push(l.shape + ' on ' + screen + ' at ' + w + 'px, column '
          + (i + 1) + ': the head "' + h.text + '" sits ' + side(h)
          + ' and the row "' + r.text + '" sits ' + side(r));
      }
    }
  });

  if (!Object.keys(seen).length) {
    bad('a headed list was found on no screen', 'this check is blind');
  } else if (offTracks.length) {
    bad(offTracks.length + ' head(s) do not sit on their rows\u2019 columns',
      offTracks.join('\n'));
  } else {
    ok(Object.keys(seen).length + ' headed list(s) put each column name '
      + 'over its own column');
  }

  if (Object.keys(seen).length && !offAlign.length) {
    ok('every column name is set the way its column is');
  } else if (offAlign.length) {
    bad(offAlign.length + ' column name(s) are set against their column',
      offAlign.join('\n'));
  }

  /* 2. A LIST OF COLUMNS HAS A HEAD, OR NO LIST DOES. A head is what
     names a column and what sorts it; one list without one is the odd one
     out rather than a simpler list, and Recent pours was that list for as
     long as it existed. Asked at DESKTOP width only - every one of these
     heads is deliberately hidden on a phone, where a row stacks. */
  const wide = Object.keys(lists_).filter(k => / @1024$/.test(k))
    .map(k => lists_[k]);
  const headless = wide.filter(x => !x.a.head);
  if (!wide.length) {
    bad('no row list was found at 1024px', 'this check is blind');
  } else if (headless.length && headless.length < wide.length) {
    bad(headless.length + ' of ' + wide.length + ' column list(s) have no '
      + 'head while the rest do',
      headless.map(x => x.a.shape + ' on ' + x.screen + ', ' + x.a.rows
        + ' row(s)').join('\n'));
  } else {
    ok('all ' + wide.length + ' column list(s) at 1024px name their '
      + 'columns the same way: ' + wide.map(x => x.a.shape).join(', '));
  }

  /* 3. ONE LABEL, ONE CONTROL. The same words drawn two ways is two
     things to a reader; it is also how a button comes to be 13px on one
     screen and 14 on the next with every type check green, since each
     screen is within its own cap. Size, weight and CORNER, which this app
     states it has exactly one of. A sheet's answer is left out of the
     comparison with a page control, for the reason CONTROLS gives. */
  const twoWays = [];
  Object.keys(ctrls).forEach(k => {
    const [label, w, kind] = k.split('\u0000');
    const page = ctrls[k].filter(c => !c.inSheet);
    if (page.length < 2) return;
    const look = c => c.size + '/' + c.weight + '/' + c.radius;
    const kinds = {};
    page.forEach(c => { (kinds[look(c)] = kinds[look(c)] || []).push(c); });
    if (Object.keys(kinds).length < 2) return;
    twoWays.push('"' + label + '"' + (kind ? ' (tab)' : '') + ' at ' + w
      + 'px is drawn '
      + Object.keys(kinds).length + ' ways: ' + Object.keys(kinds)
        .map(x => x + ' on ' + kinds[x].map(c => c.screen).join('/'))
        .join('   and   '));
  });
  const nCtrl = Object.keys(ctrls).length;
  if (!nCtrl) {
    bad('no control was found on any screen', 'this check is blind');
  } else if (twoWays.length) {
    bad(twoWays.length + ' label(s) are drawn more than one way',
      twoWays.join('\n'));
  } else {
    ok(nCtrl + ' label(s) are each drawn one way wherever they appear');
  }

  /* 4. ONE JOB, ONE NAME. A verb with "it" on one screen and without it on
     the next is two names for one act - the rename that took "it" off six
     labels at 24 sites left exactly this kind of residue behind, and
     nothing could see it. The pairs that KEEP the word are a sheet's
     answer, which is a sentence, so they are left out above. */
  const words = {};
  Object.keys(ctrls).forEach(k => {
    const label = k.split('\u0000')[0];
    ctrls[k].forEach(c => {
      if (c.wide) return;
      if (!words[label]) words[label] = c;
    });
  });
  const twoNames = [];
  Object.keys(words).forEach(label => {
    const m = /^(.+) it$/.exec(label);
    if (!m) return;
    const bare = m[1];
    if (!words[bare]) return;
    if (words[label].inSheet || words[bare].inSheet) return;
    twoNames.push('"' + bare + '" and "' + label + '" are the same act '
      + 'under two names (' + words[bare].screen + ' / '
      + words[label].screen + ')');
  });
  if (twoNames.length) {
    bad(twoNames.length + ' act(s) are named two ways', twoNames.join('\n'));
  } else {
    ok('no act on a page carries a name and the same name with '
      + '\u201cit\u201d on it');
  }

  /* 5. WHAT EACH LIST'S ROWS LET YOU DO, against what they let you do
     last time. */
  const was = fs.existsSync(LEDGER)
    ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : null;
  const moved = [];
  if (!Object.keys(acts).length) {
    bad('no row list was found at phone width', 'this check is blind');
  } else if (!was) {
    fs.writeFileSync(LEDGER, JSON.stringify(acts, null, 2) + '\n');
    ok('recorded what ' + Object.keys(acts).length + ' list(s) let you do '
      + '\u2014 a change from here on is a finding');
  } else {
    Object.keys(acts).forEach(k => {
      if (!(k in was)) moved.push(k + ' is new: its rows offer ' + acts[k]);
      else if (was[k] !== acts[k]) {
        moved.push(k + ' offered ' + was[k] + ' and now offers ' + acts[k]);
      }
    });
    Object.keys(was).forEach(k => {
      if (!(k in acts)) moved.push(k + ' is gone; it offered ' + was[k]);
    });
    if (moved.length) {
      bad(moved.length + ' list(s) changed what their rows let you do',
        moved.join('\n') + '\nIf this is right, delete sameness.json and '
        + 'run again to record it.');
    } else {
      ok('all ' + Object.keys(acts).length + ' list(s) let you do what '
        + 'they did last time: ' + Object.keys(acts)
          .map(k => k + ' ' + acts[k]).join(', '));
    }
  }

  if (threw.length) bad('the page threw', threw.join('\n'));
  await b.close();
  console.log(fails ? '\n\u2716 ' + fails + ' of ' + checks + ' agreement '
    + 'checks found something' : '\n\u2713 all ' + checks + ' agreement '
    + 'checks pass');
  process.exit(fails ? 1 : 0);
})();
