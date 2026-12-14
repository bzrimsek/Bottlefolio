/* TWO DOORS, ONE SHELF: where the app's identity doors contradict each other.
 *
 *   node agree.js            grade against the recorded disagreements
 *   node agree.js --write    record today's as the new allowance
 *   node agree.js --selftest the cases a quiet catalogue cannot prove
 *
 * WHY. On 2026-12-09 the spin machine said no bottle was shared with two
 * buddies and the Venn drew 33 in the middle, on one shelf, at one moment.
 * Both were right about what they asked: the spin keyed a product with
 * L.shopNorm and the Venn's sets were keyed with L.shelfKeyOf, so the two
 * halves of one screen were looking up different strings. Eighteen harnesses
 * were green throughout, correctly - every one of them drives ONE door at a
 * time, and a test that drives one path cannot see two paths disagreeing.
 *
 * WHAT IT ASKS. Each identity door sorts the catalogue into groups of
 * bottlings it considers one bottling. Two doors agree when they draw the
 * same groups. Where they differ, the PAIR is named - this product and that
 * one, which this door joins and that one separates - because a pair is the
 * unit a person can judge and a group count is not.
 *
 * MOST DISAGREEMENTS ARE CORRECT, which is why this is a ratchet and not a
 * pass/fail. L.shelfKeyOf reads the library, so it knows "W.L. Weller 12 Year
 * Old" and "Weller 12 Year Old" are one bottling and L.shopNorm cannot. That
 * is the library doing its job. What matters is that the number is what it
 * was: a pair appearing or vanishing means something about identity moved,
 * and that is the moment to look.
 *
 * STATE THE POPULATION. Ten pairs out of 336,610 possible pairs across 821
 * products, on a filled-in shelf of 390 bottles (2026-12-09). A new shelf has
 * no library forwarding at all and would show none of them.
 *
 * NO BROWSER. These are pure engine functions, so this runs in about a second
 * off engine.js's own shelf loader rather than booting the app.
 */
const fs = require('fs');
const path = require('path');
const E = require('./engine.js');
const L = E().L;
const FILE = path.join(__dirname, 'agree.json');

const write = process.argv.indexOf('--write') >= 0;
const selftest = process.argv.indexOf('--selftest') >= 0;

/* THE DOORS, each one a way of saying "these two are the same bottling".
   Named here rather than discovered, because a function that happens to
   return a string is not thereby an identity door - and a door added to the
   app without a line here is simply not graded, which is honest and visible,
   where a guess would be neither. */
const DOORS = [
  ['shopNorm', (p, lib) => L.shopNorm(p.name)],
  ['shelfKeyOf', (p, lib) => L.shelfKeyOf(p, lib, {}, null)]
];

/* THE PAIRS ONE DOOR JOINS. A door's answer is a partition; the comparable
   form of a partition is the set of pairs inside its groups. */
function pairsOf(fn, products, lib) {
  const groups = {};
  products.forEach(p => {
    let k;
    try { k = fn(p, lib); } catch (e) { k = 'THREW ' + e.message; }
    if (!k) k = '(no key)';
    (groups[k] = groups[k] || []).push(p.k);
  });
  const out = new Set();
  Object.keys(groups).forEach(k => {
    const g = groups[k];
    for (let i = 0; i < g.length; i++)
      for (let j = i + 1; j < g.length; j++)
        out.add([g[i], g[j]].sort().join('||'));
  });
  return out;
}

function disagreements(products, lib) {
  const sets = DOORS.map(d => [d[0], pairsOf(d[1], products, lib)]);
  const found = [];
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const [an, a] = sets[i], [bn, b] = sets[j];
      [...a].filter(x => !b.has(x)).forEach(x =>
        found.push({ pair: x, joins: an, splits: bn }));
      [...b].filter(x => !a.has(x)).forEach(x =>
        found.push({ pair: x, joins: bn, splits: an }));
    }
  }
  return found;
}

/* THE CASES A CATALOGUE THAT HAPPENS TO AGREE CANNOT PROVE. A clean run
   looks identical whether this file is right or wrong.

   AND THEY RUN ON EVERY RUN, not only under --selftest, which is the shape
   persists.js already has. Until 2026-12-14 this was `if (selftest)` and
   the branch EXITED, so the cases ran INSTEAD of the check - and nothing
   passes that flag: not checks.json, not gate.py, not the workflows. Six
   cases proving the door that every disagreement is measured through had
   never run in a gate. A selftest nobody runs is a check nobody asks.

   They are proved BEFORE the catalogue is read, because a broken judge
   makes every line under it worthless and these cost no shelf load. */
{
  let bad = 0;
  const t = (what, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) bad++;
    console.log('  ' + (ok ? '✓ ' : 'FAIL ') + what
      + (ok ? '' : '\n      got  ' + JSON.stringify(got)
            + '\n      want ' + JSON.stringify(want)));
  };
  const P = [{ k: 'a' }, { k: 'b' }, { k: 'c' }];
  t('a door that joins nothing makes no pairs',
    [...pairsOf(p => p.k, P, {})], []);
  t('a door that joins everything makes every pair',
    [...pairsOf(() => 'one', P, {})].sort(), ['a||b', 'a||c', 'b||c']);
  t('a pair is written smaller-first, so two doors compare',
    [...pairsOf(() => 'one', [{ k: 'z' }, { k: 'a' }], {})], ['a||z']);
  t('a door that throws does not take the run down',
    [...pairsOf(() => { throw new Error('x'); }, P, {})].length, 3);
  t('and a door that answers nothing groups them, rather than each alone',
    [...pairsOf(() => '', P, {})].length, 3);
  /* The shape the real check reads: who joins and who splits, both ways. */
  const two = [['j', p => 'one'], ['s', p => p.k]];
  const save = DOORS.slice();
  DOORS.length = 0; two.forEach(d => DOORS.push(d));
  const d = disagreements([{ k: 'a' }, { k: 'b' }], {});
  DOORS.length = 0; save.forEach(x => DOORS.push(x));
  t('a disagreement names which door joins and which splits',
    d, [{ pair: 'a||b', joins: 'j', splits: 's' }]);
  console.log(bad ? '✖ ' + bad + ' selftest case(s) failed'
    : '  · 6 selftest cases hold, before the catalogue is read');
  if (bad) process.exit(1);
  if (selftest) process.exit(0);
}

const shelf = E.shelf(__dirname);
const catalog = E.catalogFor(shelf);
const lib = shelf.library || {};
const products = Object.values(catalog);
/* A CATALOGUE THAT DID NOT LOAD JUDGES NOTHING. Against an empty catalogue
   every door agrees perfectly, which is the answer that grows when the read
   has not landed. */
if (products.length < 400) {
  console.log('✖ the catalogue holds ' + products.length
    + ' products, which is less than the app runs - nothing graded');
  process.exit(1);
}

const name = k => (catalog[k] || {}).name || k;
const found = disagreements(products, lib);
const say = f => {
  const [a, b] = f.pair.split('||');
  return name(a) + ' == ' + name(b) + '  (' + f.joins + ' joins, '
    + f.splits + ' splits)';
};
const now = found.map(say).sort();

if (write) {
  fs.writeFileSync(FILE, JSON.stringify({
    asOf: new Date().toISOString().slice(0, 10),
    products: products.length,
    known: now
  }, null, 1) + '\n');
  console.log('  recorded ' + now.length + ' known disagreement(s) over '
    + products.length + ' products');
  process.exit(0);
}

let known = { known: [] };
try { known = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
catch (e) {
  console.log('✖ no agree.json - run `node agree.js --write` once and read it');
  process.exit(1);
}
const was = new Set(known.known || []);
const fresh = now.filter(x => !was.has(x));
const gone = (known.known || []).filter(x => now.indexOf(x) < 0);

console.log('  ' + DOORS.length + ' identity doors over ' + products.length
  + ' products (' + (products.length * (products.length - 1) / 2)
  + ' possible pairs)');
console.log('  ' + now.length + ' disagreement(s), ' + was.size + ' of them known');
/* A RECORDED DISAGREEMENT THAT STOPS HAPPENING IS ALSO A FINDING, and the
   first draft only reported it. An allowance that is no longer needed is a
   fault of its own: these ten exist because the library knows two names are
   one bottling, so one of them vanishing means a door STOPPED knowing that -
   which is the spin's fault exactly, where L.shelfKeyOf ignored the library
   and the machine could not find a bottle the Venn could see.
   It is also what made the mutation proof work: because shelfKeyOf falls
   through to shopNorm, breaking shopNorm moves BOTH doors in lockstep and
   nothing new appears - only the real door breaking shows, and it shows by
   subtraction. */
if (fresh.length || gone.length) {
  if (fresh.length) {
    console.log('✖ ' + fresh.length + ' NEW disagreement(s) - two doors '
      + 'started contradicting each other:');
    fresh.forEach(x => console.log('      ' + x));
  }
  if (gone.length) {
    console.log('✖ ' + gone.length + ' recorded disagreement(s) STOPPED '
      + 'happening - a door changed its mind:');
    gone.slice(0, 10).forEach(x => console.log('      ' + x));
  }
  console.log('      Read them, then `node agree.js --write` once you know why.');
  process.exit(1);
}
console.log('✓ every identity door agrees, except the '
  + was.size + ' pairs recorded as understood');
