# Bottlefolio

A whiskey collection app. One file, `index.html`, about 3.32 MB, plus a
service worker and four Apps Script files. No build step, no framework, no
bundler — what is in `index.html` is what runs.

---

## The rules

**The rule book is `..\DEV-RULES.md`, one for every app** (BZ, 2026-10-03).
It lives in `Apps I've Built\`, beside this folder, and `..\CLAUDE.md` imports
it, so it is loaded in full at the start of every session. This file does
not repeat it and must never start to: two copies of one rule set is exactly
the fault those rules exist to prevent (30d), and the day they disagree is
the day neither is trusted.

There is no copy in this folder. `push.py` publishes the shared book into the
repo as `DEV-RULES.md`; that copy is never edited. If a rule turns out to be
wrong or missing, propose the change to the rules session (it owns the shared
book). Do not write a second version of it here.

---

## Bottlefolio's own rules

Moved out of the shared rule book on 2026-10-03 because they name
Bottlefolio's code and no other app has the thing they govern. They keep
their numbers, because `consistency.js` and `says.js` cite them.

**9z** App use is updated with every build, alongside the changelog and the
version bump. BZ: remember to update App Use with each build. A help page
describing a screen that has been rebuilt is worse than one saying nothing,
and consistency.js only checks the controls it has been told about — so a
new named control goes in BOTH the App use entry and the CONTROLS list that
guards it.

**25f** CALL THE APPS SCRIPT FILE Code.gs. It is delivered from the
container as lookup.gs and it lives in my project as Code.gs, and two names
for one file is how a paste lands in the wrong place. Say Code.gs when
handing it over. label.gs and shelf.gs match on both sides and keep their
names.

Two shared rules, as they apply here:

- **22b, the linter:** `lint.js` is one of the thirty checks below, and
  its `ALLOWED` list is empty.
- **30f, the size ratchet:** it measures `index.html` AND `admin.html` by
  one definition since 2026-10-27 — a function that moves between them is
  still measured, which is what stopped `renderUsers` walking out of the
  ratchet with the admin split. The allowances are `BIG_TODAY` in
  `consistency.js`, measured 2026-09-15 with 51 functions over 100 code lines;
  39 were still over on 2026-10-03. Regenerate with `node consistency.js
  --sizes`, never by hand. **A LONG COMMENT INSIDE A FUNCTION COUNTS
  TOWARD ITS CEILING**: `isCode` skips a line only where it STARTS with
  `//`, `/*` or `*`, and this codebase does not prefix continuation lines
  with `*`, so the second and later lines of a block comment inside a
  function are measured as code. Put the note ABOVE the function - which
  is where a note explaining the whole function belongs anyway.
- **35, timing the gate:** `gatetime.py` keeps the last thirty runs and
  gives the median of nine. The checks themselves are run by `check.js`,
  described under Building below.

---

## The paint

**ONE CORNER FOR THE WHOLE APP.** `--radius`, 4px, on 53 card corners -
61 were written out across four values with nothing saying which was the
app's. The 18 shapes whose roundness MEANS something keep their own: a pill
is 999px because it is a pill, a circle is 50% because it is a circle. A
chip is neither - it is a control, and it takes the app's corner.

**TWO FACES, AND THE DISPLAY FACE IS LARGE OR IT IS NOT USED.** Instrument
Serif ships ONE weight and no caps variant, so the old inscriptional face
set uppercase at 600 has no equivalent in it. It is set on the two things
that are genuinely large - the portrait title and the wordmark - and every
heading is Archivo. Set on `h1,h2` it was the eighth type setting on three
screens and the ratchet refused it, correctly: an h1 here is 24px in one
place and 16px in another, and at 16px a high-contrast serif goes spindly.

**NIGHT FOLLOWS THE PHONE AND HAS NO CONTROL.** `@media
(prefers-color-scheme: dark)` redefines ONLY token values. A rule written
inside that block exists in one theme and is how a page comes to draw one
theme's text on the other's ground. There is no setting, because the device
already knows and a setting would be a named control to document (9z), guard
and sync for a question nothing asks.

**`--felt` IS RAISED AT NIGHT, NOT INVERTED.** The app's one dark surface is
the darkest thing on a daylight screen; beneath a darker card at night it
reads as a HOLE and the ghost button drawn on it disappears. Emphasis in the
dark is what comes FORWARD.

**AND ONE TOKEN WAS DOING TWO JOBS, which only a second theme could show.**
`--ink-deep` was the darkest text colour in 34 places and a dark GROUND in 9
- the nav bar, the gold button, your own chat bubble - and daylight hid it
because both wanted the same value. Inverting it put white text on a pale
bar. **Ink flips at night; chrome does not**, so chrome is `--ink-ground`.
Before theming anything else, check whether a token is used as both a colour
and a background.

**A SHELF ROW'S COLOUR SAYS WHAT THE ROW DOES NOT** (2026-12-11, *"with
type and proof in the list, what makes the most sense for the user?"*). It
carried THREE colour marks at once and nobody had asked what any of them
added: `.item::before` down the edge, a `.proofspine` painted OVER its
middle, and a `.dot` before the name. The first and the third both read
`--bar`, which `rowBar` overrode inline with the CASK's colour - so one
mark meant liquid on some rows and type on others with nothing saying
which, which is what BZ saw (*"all of the one in the screen shot were
scotch and the dots were quite variable"*).

- **THE QUESTION IS WHAT THE ROW ALREADY SAYS IN WORDS.** Measured at
  390px on the real shelf, 356 rows: a type class on **356 of 356**, a
  printed proof number on **350**, a proof band on the same **350** - the
  same fact twice - and a cask colour on **133**. And `.item .ty` is
  `display:none` under 560px, so **the type word is not on a phone row at
  all** while the proof number is. The colour has to carry what the row
  cannot say, and that is the TYPE.
- **THE SPINE'S OWN COMMENT HAD ADMITTED IT.** It was `aria-hidden`
  *"because the row prints the proof already: a screen reader meeting both
  would hear one fact twice, and the number is the better telling"* - true
  of a reader's eyes as much as a screen reader's. The proof ramp went with
  it: five rules, `PROOF_CLASS`, and ten `--proof-*` token definitions
  across the two themes. **The five filter pills are untouched**, and
  `L.proofBand` still resolves against `L.PROOF_BANDS` for the number's
  title, so the one place the `lo <= n < hi` test lives is unchanged.
- **AND THE DOT WENT FROM ALL FIVE ROWS THAT DREW IT** - the shelf list,
  history, the join-me list and a flight's pours. On the shelf list it was
  redundant twice over (the type is a word in its own column above 560px,
  the state is in the Have column AND in the Open button); on the other
  four it was honest, since `rowBar` never touched them, but a mark drawn
  in one place meaning type and in another meaning liquid is not a mark.
- **A ROW IS A SEVEN-TRACK GRID AT PHONE WIDTH** and an eighth child takes
  an eighth track even out of flow - 356px of row holding 375px of tracks.
  That is why the spine was positioned inside the first cell rather than
  beside it, and it is the constraint any future row mark inherits.

**AND THE CASK COLOUR MOVED TO THE BOTTLE PAGE, WHERE IT CAN BE NAMED.**
Deleting it was the other option and would have taken five engine names and
seventeen assertions with it. The two things that made it unreadable on a
row - unlabelled, and absent on two thirds of them - are both fixed by a
page: `caskBlock` draws a swatch beside the cask tags with the colour's own
word under it ("Tawny"), and a bottling with no known cask draws nothing
rather than the palest stop, which would read as "a gentle whisky" about a
bottle nothing is known of.

- **THE FILL IS THE DATUM AND THE BORDER CARRIES THE CONTRAST**, so the
  swatch does NOT declare `data-ink`. The colour IS the content - a real
  liquid, not a UI colour - and the pale stops of a 25-step scale can never
  clear 3:1 against paper without ceasing to be the colour they report.
  1.4.11 asks it of a graphical object needed to UNDERSTAND the content and
  the name is written beside it, so what a reader must make out is the
  swatch's SHAPE, which `--edge` carries in both themes. A mark that opts
  out of the ink walk has to say why, in the code, where the next person
  reading it will ask.
- **AND NOTHING ASSERTED IT EXISTED**, which is this file's oldest lesson
  about a thing that is drawn rather than pressed: every layout check
  measures the marks that ARE there, and a missing one is not a bad mark.
  The walk draws a bottling whose cask is known and one whose cask is not,
  and demands the colour, the NAME, a fill, a border, and silence on the
  second.
- **`showBottle` PAID FOR IT BY LOSING THE BLOCK.** The cask markup moved
  whole into `caskBlock`, 349 code lines down to 339 - the ratchet comes
  down, which is the only direction it moves (30f).

**AND THE SHELF'S LIST WAS MEASURED BY NOTHING.** The tab opens on its
TILES, so `shots.js` had never drawn a single row: 0 rows, and a band
painted the colour of its own card passed every check. The wide pass had
already learned this and turned the list on for itself; the colour, type
and tap passes had not. `shelflist` is its own `SCREENS` row with a named
`list` setup, and 210 checks became 223. It found four faults nobody had
ever looked at - the unscored stars drawn in `--line`, a BORDER token
standing in for a text colour at 1.59:1 by day and 1.27:1 at night; a
13px type setting off the app's own scale, 356 times; and a shape rule
firing on 356 rows of 356, which is **a rule crying wolf**: it exists for
rows of PEERS, ten chips or sixteen books where one landing alone is
plainly wrong, and a shelf row's children are a name, a proof, a price
and a button, deliberately stacked. It asks for one shape to cover three
quarters of the children now, and a stretched chip still fires it.

**THE HEX RATCHET SKIPS BOTH THEME BLOCKS.** It is named "no new hard-coded
colour outside the theme" and was counting the theme's own tokens, so a
`:root` definition scored the same as a colour buried in a component rule.
Measured the same way it came DOWN rather than up, 107 to 104. Never raise
`HEX_TODAY` to fit a token block - the measurement was wrong, not the number.

---

## Shape of the file

`index.html` is two halves, and which half code belongs in is not a matter
of taste:

- **The engine** — everything on `L.`, from `const L = {};` down to the
  `STATE + RENDER` banner. Pure functions. No DOM, no `S.`, no network.
  The test harness loads only this half, so **logic outside it ships
  untested** (rule 30).
- **The screens** — everything after that banner. Templating only. If a
  render function is computing something, extract it to a named `L.`
  helper and call it.

`S` is the app state, `LIB` the shared library, `L` the engine.

---

## Building

Two commands, on BZ's Windows PC (`python`, not `python3`). Run push.py
(and audit.py or gate.py) with the Python install's own
`%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe`. The `python` on PATH
is the WindowsApps alias, which cannot see the Playwright browsers, so under
it the audit's browser checks crash. Since 2026-09-15 a crash fails the
audit, so the push stops there:

```
python bump.py "what changed, in full sentences"
python push.py "short subject for the commit"
```

`bump.py` is the **only** way to set a version (rule 9). It writes five
places and the changelog entry. Never edit a version by hand.

`push.py` does the rest and prints each step as it lands — relay them
(rule 25c): the audit here; BZ's shelf files re-sealed if they changed;
every changed file to the `build` branch as ONE commit; then the gate below
runs on GitHub's servers (`.github/workflows/gate.yml`), and only a green
gate moves `main` — which is what https://bzrimsek.github.io/Bottlefolio/
serves. A red gate leaves the live site untouched and push.py prints the
failing log. `python push.py --dry-run` lists what would go without sending,
and writes nothing here — not even the sealed shelf files. push.py refuses
to push while an earlier gate run on `build` is still queued or running,
and prints that run's link; the gate itself refuses, before deploying
anything, a build whose `main` has moved since it was pushed.

Credentials: BZ's `gh auth login` (Windows Credential Manager). The **four**
shelf files — `bz-bottles.json`, `bz-flights.json`, `bz-custom.json` and
`bz-library.json` — go to the public repo ONLY as `.gpg`; the key is
`%USERPROFILE%\.bottlefolio\shelf.key`, outside OneDrive, and the same key is
the repo secret `SHELF_KEY`. push.py refuses to send a plain shelf file, a
CSV, the database export or `_superseded/`.

**They are a snapshot, and a stale one answers wrongly.**
`node snapshot.js --write`, with `FIREBASE_SA_FILE` pointing at the admin
key, refetches all four from the live database; without
`--write` it prints what would change. Nothing in the project had a
refresher before 2026-11-02, so the custom catalogue was 42 days old and
`bz-library.json` did not exist at all: every harness that claims to grade
"BZ's real shelf" was grading it against a catalogue of 322 entries where
his app runs 769, with 53 of his owned bottlings invisible. `engine.js`
warns past 21 days. Read what it says before trusting an answers.js or
says.js verdict.

The gate, all thirty, in this order — `gate.py` runs them in the cloud
with the clock pinned to UTC. Nothing depends on that any more: §351 used to
fail on BZ's PC and pass in the cloud, because it stamped a date at midnight
UTC and `L.todayISO` answers the LOCAL calendar day on purpose — so the one
instant that lands on a different day everywhere west of Greenwich. It stamps
noon now and passes in Ohio, UTC and Tokyo alike (2026-09-27). A standing red
check locally is worth removing: it teaches you to ignore red.

```
python3 audit.py index.html  # the named lock matches index.html
node killer-bs-test.js    # 10,476 assertions
node lint.js              # nothing undefined, twice-defined, unreachable
node consistency.js       # 189 wiring checks, incl. rules copied twice
node screens.js           # 44 screens draw, every button measured
node answers.js           # what the answers SAY, on BZ's real shelf
node shots.js             # every screen at 390px, photographed AND measured
node sameness.js          # where one screen disagrees with another
node persists.js          # press a control, then ask the DISK
node agree.js             # where two identity doors contradict each other
node instances.js         # every row a card can be drawn for, not one
node gift.js              # the gift page, which nothing else renders
node logwatch.js --selftest   # the four scheduled jobs, for their CASES
node intake.js   --selftest   #   only - never for real. Each ran its own
node livescan.js --selftest   #   cases at 04:00 and nowhere else, so a
node libfill.js  --selftest   #   break shipped green (90 cases, ~1s)
node seq.js               # screens in PAIRS: what the last one left behind
node papers.js            # both papers, and the road they take to a printer
node render.js            # screens agree with the engine
node twotab.js            # two devices, merge holds
node gscheck.js           # Apps Script wiring
node browser.js           # the walk, a real browser  (~97s)
node sync.js              # push, load, reload, refuse (~60s)
node ios.js               # the app in WebKit, at iPhone size (~11s)
node says.js              # what every screen SAYS, on BZ's real shelf
node update.js            # an old worker installed, a new build landing
node admin.js             # the admin page AND the policy page, their
                          #   colour in both themes, and index.html's
                          #   anchors broken
node cost.js              # what the engine COSTS, against a ratcheting budget
node pours.js             # every pour control, pressed, on every screen
node rulestest.js         # the Firebase rules, run in the emulator
```

`rulestest.js` needs Java, so it runs in the cloud gate only (BZ,
2026-09-16); on BZ's PC it prints SKIPPED, which is not a pass. It also runs
the suite against rules broken on purpose and fails if it misses one.

All thirty must pass. Report each one as it lands rather than running the
loop silently (rule 25c) — and read the whole output of each, not the last
line; a check once sat broken for several builds because the failure was
thirty lines above a blank final line.

**One command runs them, four at a time:**

```
node check.js --all          # 104s, where one after another is 253s
node check.js                # only what this change can break
```

It reads `checks.json`, the same table `gate.py` reads, so both agree about
which check a change can break. It judges by what a harness SAYS, not its exit
code — `consistency.js` prints its failures and exits 0. Longest first, four
lanes, each a separate process: nothing shared, because the Firebase in the walk
and in sync is an in-page stub and the only harness that writes anything writes
into `shots/`. **The WALK is the floor now, at 97 seconds** — it overtook
sync, which is 60, when it grew the steps that pour a bottle (2026-12-06);
eight lanes measured the same as four (2026-10-02). Every number in this
section is a measured one and goes stale: the walk was documented at ~45s
for months while it actually ran 128, which is how a person comes to
distrust the whole table. Re-read them off `check.js --all` when they look
wrong.

Picking checks by what changed saves less than it looks: any edit to
`index.html` reaches `engine` or `screens`, which is 16 of the 24 and every
expensive one. Running them at once is what actually shortened it. The cloud
gate has run its groups in parallel since it was split.

A delivery is `index.html` + `sw.js` + `admin.html` + `privacy.html` +
**four** named lock files — `bottlefolio-vX.Y.Z.html`, `-sw.js`,
`-admin.html` and `-privacy.html`. **The policy page's lock joined on
2026-12-14**, for the reason the admin page's did and two years later: the
site has served it since 2026-11-02, every claim on it is read off the code,
and nothing proved the delivered copy was the copy that was checked. It is
also the one page a store reviewer opens without installing anything. The
admin lock joined on 2026-10-27, the day after the page itself did: for one day
`audit.py` could prove the delivered app was the tested file and nothing
proved it for the admin page, which is the exact fault a lock exists to
catch. Rule 25 still says three files in total; the wording is the rules
session's to change, not this one's, and the proposal is on the table —
*"every file the app serves + the named lock files its bump script writes,
listed in the app's CLAUDE.md"*, which stays true for MadGolf and Extras
Manager, neither of which has an admin page.

`push.py` sends a finished build to the repo and refuses to run unless
`audit.py` has passed.

**Retiring a file takes TWO moves, and the second one is `push.py`'s
`RETIRED` list** (2026-11-02). Moving a file into `_superseded/` retires it
here and changes nothing in the repo: a push adds and updates, and
`_superseded/` is on the never-send list. `lookup.js` was moved, the widened
dead-address check read the repo copy still sitting at the root, and the
gate went red twice over a file this folder no longer had - which no edit
here could have fixed. So a retired file goes on `RETIRED` in `push.py`,
with the reason it went, and the push removes that path in the same commit
as the rest of the build. The entry stays for good: it is a standing claim
that the path does not belong in the repo, not a record of a deletion.
`push.py` refuses a name that is still in this folder, or that a push list
also asks for.

**The site serves `index.html` with its comments removed.** Since 2026-11-02
`thin.py` writes the delivered copy: **3,086KB to 1,695KB raw, 1,047KB to
484KB gzipped** (measured 2026-12-10 at v2.9.92; 492KB over the wire from
the live site), which roughly halves a first visit. `index.html` itself is
never touched — it stays the source, the file every check tests, and the
file the named lock is cut from.

So "what is in `index.html` is what runs" is now a stronger claim rather
than a weaker one: **the delivered file is the tested file with nothing but
comments removed, proved on every push.** `thin.py` refuses, and fails the
build, unless the stripped text holds the same code tokens as the source and
still carries every anchor another file slices `index.html` on. `audit.py`
runs `thin.py --selftest --verify`, so a push cannot start while that proof
fails; `gate.yml` runs it for real in **Thin the delivered app, then run
it**, which also drives `lint.js`, `screens.js` and the whole assertion
suite against the actual file the site will serve — token equality is a
claim about text, and running it is the claim about the app.

Two comments survive the strip, and both for a reason:

- **The `STATE + RENDER` banner.** `admin.html` and `engine.js` find the end
  of the engine by searching for it, and it IS a comment. Strip it and the
  admin page cannot boot, which is the failure `admin.js` tests for.
- **The author header**, because a file served to strangers should say whose
  it is.

The scanner is a one-pass state machine, not a regex, because `/*` inside a
string and `//` inside a URL are not comments. `thin.py --selftest` holds
the five cases the whole file cannot prove — `index.html` has no comment
welded between two bare tokens, so only a small case can show that the
separator `a/**/b` leaves behind actually matters.

---

## The admin half

`admin.html` is a second page beside the app, added 2026-10-27 in two
builds. It holds **four tabs**: People — everybody with an account, each
person's published report, the four-record sharing check and its repair,
Suspend and Remove — and then the whole library: **Library** (browse,
search, the entry editor, export and import), **Offered** (the queue, with
its count on the tab) and **Clean up** (the contradiction scan and the
lookup fill). The automatic intake runs there too, started from the gate
four seconds in and then on a timer; `fbCheckAdmin` used to start it and
exists in no file now, because the gate already reads `admins/<uid>` and two
places answering one question is the fault rule 30d is for. All of that used to be inside `index.html`, behind `S.admin` — which
is a local switch anybody may flip, not a permission — so every installed
copy of the app carried screens whose every read the database refused. BZ:
separate out admin functions. It matters more now the app is headed for the
stores, where the people installing it are strangers.

**It keeps no second copy of anything.** At boot it fetches `index.html`
and slices four things out of it: the `L.` engine (between `const L = {};`
and the `STATE + RENDER` banner, the same two anchors `engine.js` uses), the
Firebase config, `APP_VERSION`, and the three SDK urls. So 36,037 engine
lines stay written in one place and the two pages can never disagree about a
rule — and **`index.html`'s engine anchors are now load-bearing in a second
file**. It slices a fifth thing since build 2: the lookup address.
`admin.js` breaks each anchor on purpose and demands the page say it cannot
boot; `audit.py` refuses a delivery where `LIB.admin` or any of twenty-four
moved names is back in `index.html` as code, or where `admin.html` has grown
an engine, a config or a version of its own.

**Desktop only, by decision** (BZ, 2026-10-27). No manifest, no icons, no
phone layout, and deliberately NOT in `sw.js` — a stranger's browser must
never cache a page it can never use. It is published with the site because
same origin is what lets it read the engine; it is public and harmless,
since without a uid under `bz-apps/whisky/admins` every read it makes is
refused, `admins/$uid` is `write:false`, and the Firebase web key was never
a secret.

**Build 2, the same day, moved the library whole.** The offers queue, the
automatic intake, the entry editor, taking entries out and putting them
back, export and import, the lookup fill and the contradiction scan: 85
functions, 2,819 lines out of `index.html`. It does not split — every cut
tried duplicated a decision. `pickLibraryEntry` is wanted by the editor AND
the queue, `libraryMergeWrite` by the editor AND the scan, and the scan is
the only door to the fill, which is the only thing there that needs the
lookup service. One web, or nothing.

**Nothing in `index.html` reads `LIB.admin` any more**, and that is the
acceptance test rather than a hope: `audit.py` refuses a delivery where the
field or any of twenty-four moved names is back in the app as code. The
field itself is gone from `LIB`, because a field nothing ever sets is a trap
for the next reader. BZ's own rule is finally true of the code: only an
admin writes the shared library, everybody else offers.

**So two things became everybody's**, which is what made the move possible
(BZ, 2026-10-27, asked which way it should go):

- **`reviewBatch` offers where it published.** "Offer marked", not "Publish
  marked". An admin's own corrections travel the same road as anybody
  else's, through `offerToLibrary`, and are accepted on the admin page.
  `publishBatch` and `publishMineIfAdmin` are gone from both files — the
  second published on every shelf save, silently, for one account.
- **Tidy your shelf**, on Settings › Shelf, is the shelf-crossing half of
  the old Clean up page, drawn for every user: bottles the library has never
  held, facts of yours that belong in it, invented flight notes that reached
  it, and a flight asking for a bottle you own.

**THE BADGE ON HOME IS GONE AND THE OFFERING IS AUTOMATIC** (2026-12-10).
  It counted what your shelf holds that the library does not and asked for a
  press — but `L.pendingSplit` separates ADDITIONS from CORRECTIONS, and a
  correction had no offer kind at all, so part of what it counted could
  never be settled from that screen. `offerWhatTheLibraryLacks` sends them
  on its own at the one moment the shelf and the library can first be
  compared, through `offerToLibrary` — so every guard that protected the
  press still holds. `L.autoOfferPick` and `L.autoFixPick` are the
  decisions and the suite tests them; `L.autoCap` is the one place the cap
  is resolved, and `L.AUTO_OFFER_MAX` paces a photographed shelf of
  hundreds so one account cannot fill the queue in a morning.

**THE LIBRARY DECIDES WHAT A BOTTLE IS, AND THE CATALOGUE TAKES IT**
(2026-12-10). *"incorrect shelves should take from library to be correct"*.
`shelfFactsPlan` had always said the library wins a clash and left it
standing anyway, so a wrong fact could sit on a shelf for ever with a card
naming it and nothing acting.

- **AND THE WRONG FACTS WERE NOT ON THE SHELF AT ALL — they are in
  `data.json`.** The shipped catalogue files a bottling under a SHORT name
  and the library under a long one — "Angel's Envy Bourbon Madeira Cask
  Finish" against "Angel's Envy Kentucky Straight Bourbon Whiskey Finished
  in Madeira Casks" — so the join that overwrites by display name does not
  overwrite, it ADDS a second row. A bottle then sits on the shipped facts,
  which for a whole house carry the BRAND in the distillery field. Found by
  running the thing against the real shelf and reading what it would write;
  the shelf-edits version was built first and that population is EMPTY.
- **`L.takeLibraryCanon` is the overlay**, in `rebuildCatalog` and in
  `engine.js`'s `catalogFor` — the two spellings of the join — so a harness
  cannot grade a catalogue the app does not have. `setupState` gets it free
  because it calls `rebuildCatalog`.
- **`L.LIBRARY_CANON` is the split, and it is a real distinction.** A
  bottling has ONE distillery, region, style, sub-type, finish, maker's
  price and age — a shelf disagreeing is a shelf that is wrong. **PROOF AND
  SCARCITY ARE NOT LIKE THAT**: a single barrel genuinely differs bottle to
  bottle, so a shelf reading the label in its own hand is not wrong. On the
  real shelf: six fields taken, four disagreements fell to one, and the one
  left is a Barrell Private Release whose proof is its own.
- **AND IT RESOLVES THROUGH `L.resolveLibKey`, NOT AN EXACT KEY.** An index
  matched the two Angel's Envy rows and missed Elmer T. Lee, which the
  library holds under a far longer name — the same long-name filing §371
  added that door for, and the same mistake made twice in one build.
- **PUTTING THE DISTILLERY RIGHT ERASED THE BRAND, and only `answers.js`
  could see it.** The library carries a distiller with NO brand on 745 of
  its 800 entries, so overwriting `dist` deleted the only name anybody
  searches by: "what am i missing from penelope" answered nothing, because
  Penelope Bourbon had become Ross & Squibb Distillery with no label name
  left. The shipped `dist` IS the brand for that class of row, so it moves
  to `brand` as the real distiller moves in; `L.houseHas` reads either, so
  the question keeps working and gains the true distiller beside it.

**AND IT PAINTED OVER WHAT THIS DEVICE HAD JUST TYPED** (2026-12-11,
*"Unable to update this price."* — of a bottle page reading **MSRP $7999**).
`rebuildCatalog` applies `L.takeLibraryCanon` ON TOP of
`mergeCatalog(S.base, S.edits, ...)`, so Edit details was a dead control
for all eight canon fields: the edit reached `S.edits` and survived there
while the catalogue read the library's value again a moment later, with
nothing on the screen saying why.

- **THE OVERLAY WAS BUILT FOR THE SHIPPED CATALOGUE and could not tell it
  from a person.** `data.json` carries the brand in the distillery field for
  a whole house, which is what the entry above fixes; a value typed into
  Edit details a second ago is a different kind of thing entirely, and
  `takeLibraryCanon` received neither provenance nor the edits and so
  treated both as stale. It takes `edits` now and leaves a field this device
  has spoken about alone.
- **IT COSTS THE CANON FIX NOTHING, which is why it is the right line.**
  Measured on the real shelf before the change: the overlay wins **six**
  fields and **all six** are shipped facts — **zero** land on an edit of
  his. All six still move: both Angel's Envy rows, Elmer T. Lee's region and
  price, and Barrell's price and age.
- **`factSrc` COULD NOT DRAW IT.** The obvious line was "the library beats a
  model's guess and not a person's", and `L.FACT_FIELDS` is `proof`, `dist`
  and `sub` — three fields. Five of the eight canon fields, `msrp` among
  them, carry no provenance at all, so the stamp answers nothing about the
  one that was reported. `S.edits` is this device's claim either way, and
  that is the whole distinction needed.
- **A BLANK IS NOT A CLAIM.** An edits record exists for any bottle anybody
  has touched at all, so an absent or emptied field has to read as nothing
  said — otherwise one edit anywhere would freeze that entire row against
  the library.
- **AND THE DISAGREEMENT STILL TRAVELS.** Keeping the typed value is not
  keeping it to yourself: `L.shelfFactsPlan` still raises the clash and Tidy
  your shelf still offers it, which is the road a correction already had.
- **THE CALL SITE IS WHERE NO ASSERTION CAN REACH.** The engine rule is
  asserted and a mutant reds it — and dropping `S.edits` from
  `rebuildCatalog`'s call restores the entire bug with **9,726 assertions,
  `lint.js` and all 152 consistency checks green**, measured. So the walk
  presses the real control: open a bottle the library prices, Edit details,
  type a figure, Save, and read what the PAGE says. **And the first run of
  that step failed on its own selector** — the bottle screen is
  `scr-detail`, not `scr-bottle` — which is this file's standing rule about
  a step that reports its own driving as the app's fault.

**A CORRECTION HAS A ROAD OUT OF THE APP, AND ONLY ITS BLANKS TRAVEL
ALONE** (2026-12-10). `L.libraryAccepts` refuses an offer whose key the
library already holds, which is every correction — so a shelf disagreeing
with the library about a proof or a distillery could say so on Tidy your
shelf and nowhere else. `moveShelfFacts` said as much about itself:
*"offering a FACT about an entry that already exists would need an offer
kind this app has not got"*. It has one now.

- **It rides the SAME row through the SAME door.** `offerToLibrary(entry,
  how, diff)` — one door, two kinds — because a door of its own would
  have been a second copy of every guard on it (30d), and the guards are
  the value: a duplicate, a bottle not worth contributing, one an admin
  buried and one this device already sent are all still refused. `L.fixRow`
  adds the only thing new, a capped string naming the fields claimed, so
  the rules bound ONE field and `L.FIX_CAP` is one number `consistency.js`
  holds them to — the discipline `L.KEY_CAP` and `L.NUDGE_NOTE_MAX` have.
- **`L.fixAccepts` IS THE MIRROR of `L.libraryAccepts`**: an addition is
  refused where the entry exists, a correction where it does NOT. A removal
  and a merge stop both, because those are judgments a correction must not
  walk back either.
- **IT PATCHES ONLY WHAT IT NAMES, AND IT CAN NEVER RENAME.** A whole-entry
  write is what an addition does and is exactly wrong here — it would
  carry one shelf's view of every other field into a row everybody reads.
  `name` is not in `L.CORRECTABLE`, so a correction cannot move a key and
  strand the shelves pointing at it. The previous values travel with the
  patch as `autoFix`, so it can be taken back the way `autoIn` can.
- **AND THREE OF FOUR WOULD HAVE MADE THE LIBRARY WORSE**, measured on the
  real shelf before any of it shipped. Two said `dist` should go from
  "Louisville Distilling" to "Angel's Envy" — but dist is who MADE it and
  brand is the name on the label, so the library was right and the shelf
  was carrying a brand in the distillery field. A third put an Elmer T. Lee
  `msrp` of 79.99 over 40, which is a shop's price and not a maker's. So
  the automatic half is **blanks only**, which is the line `L.pendingSplit`
  already draws: *filling a blank is not correcting anybody*. `L.fixFills`
  is that split. A disagreement between two people waits for an admin, and
  `admin.html` logs what it is about to OVERRULE with the old value, since
  a press there is the only way it happens.
- **AND THE KEY IS RESOLVED, NOT LOOKED UP RAW.** This refused all four
  corrections as "the library has no such entry" while every one of them
  sat there under a longer name — Angel's Envy Kentucky Straight Bourbon
  Whiskey Finished in Madeira Casks is filed as
  `angel_s_envy_bourbon_madeira_cask_finish`. `L.resolveLibKey` is the door
  and §371 added it for exactly this; the half that FINDS a correction
  has asked it all along, so only the half that applies one disagreed. **No
  check could see it** — it was found by running the thing against the
  real shelf and reading what it would write.
- **The nightly job and the admin page both judge through `L.intakeFixes`**,
  so the page and the job cannot disagree about what a correction does.
- **AND FOR A FORTNIGHT NO CORRECTION COULD ARRIVE AT EITHER** (2026-12-24).
  Three faults in a row, each hiding the next. `intake.js` looked for
  `x.row.entry.fix` on rows shaped `{ uid, slug, entry }`, so it recognized
  none; `L.intakePlan` judged them as additions, so both the job and the
  admin page's background run cleared them as "already in the library"; and
  the job's own write would have patched every field, overrules included,
  then thrown on a `fills` nobody declared. **`L.fixVerdict` is asked inside
  `L.intakePlan` now**, the one sorter both share: `plan.over` is a person's
  and `plan.fix` holds the rest. `L.fixesToWrite` is what may land with
  nobody watching, one offer at a time, so a second answer to one blank
  waits rather than overwriting the first.
- **THE SELFTEST WAS GREEN THROUGHOUT, on a shape built by hand.** It handed
  `L.intakeFixes` the row it expects rather than the row the run makes.
  `main` takes its reading and writing as an argument now and the selftest
  drives a whole night, so the call site is what is tested.
- **AND `buttonWorking` ON THE ADMIN PAGE ANSWERED NOTHING**, where five
  callers call its answer to put the button back: Drop selected and Put back
  each wrote and then threw before the toast and the redraw. Found by
  pressing one.

**One finding did not survive and it is worth knowing which.**
`shelfJoinFinding` — "this bottle is not filed under the entry it reads as"
— has exactly one repair, and that repair writes a forwarding address in the
library. Nothing in the app may write the library, and the admin page has no
shelf to read. A finding with no way to act is not a finding (BZ), so rather
than draw a dead row it went. It comes back when the admin page can read a
shared shelf, or when the app can offer a filing for an admin to accept.
`mergeHouseOnShelf` and `clearMineToo` went with it, for a better reason:
both tidied an admin's own rows straight after that admin wrote the library,
and a shelf follows the library on its own through the merge record.

**The admin page has its own door to the lookup service, declared.**
`L.ACTIONS` carries `reach the lookup service from the admin page`, through
`adminService`, `where: 'admin.html'` — because `postWithRetry`'s retry, lane
queue and wake lock all exist for a phone that suspends a backgrounded tab,
and copying 135 lines of them onto a desktop page would be a second copy of
the most-tested path in the app rather than a second door to a service. Rule
30d got STRONGER, not waived: before that entry existed the two action
checks read `index.html` only, so every call `admin.html` made was outside
every guard in `consistency.js`. Three more checks followed the code there —
the library-creation guard, the unused-constant check, and a copy check over
`admin.html`'s own 3,000 lines of screens. That last one passed on its first
run and a mutant proved it vacuous: `copyGroups` keeps an engine call's name
by matching `L.`, and on that page the engine is `A.L.`

**`index.html`'s lookup address is the fifth thing the page slices out**,
beside the engine, the config, the version and the SDK urls, for the same
reason: `DEFAULT_LOOKUP_URL` has never changed and a second spelling of it is
how it comes to be changed in one place only.

One thing it says twice on purpose: the `bz-apps/whisky` node paths. They
are gathered in one `NODE` map at the top of `admin.html` rather than
scattered, because `index.html` names them too — 40 sites across 25 distinct
paths, with no shared table to read from. One shared path table in the engine is
the fix and is its own job; half-migrating 67 call sites would leave two
doors, which is worse than one flagged copy.

---

## The Apps Script half

Four files — `lookup.gs` (delivered as **Code.gs**, rule 25f), `shelf.gs`,
`label.gs`, `recap.gs` — run as a deployed web app and answer lookups,
photograph reads and write-ups.

**A paste is not a deploy.** Apps Script serves the DEPLOYED version, not
the saved one. Deploy → Manage deployments → pencil → New version. This
has cost a whole debugging round: a file was pasted, the file was
confirmed to contain the fix, and the live service ran months-old code
anyway (rule 25e).

`lookup.gs` carries `GS_BUILD` and `index.html` carries `L.GS_BUILD`. When
the service changes, both move together — `consistency.js` fails if they
disagree, and the **Check the service** button in Settings asks the live
deployment which build it is actually running.

**Deployed by the cloud gate since 2026-09-15.** When `Code.gs`,
`label.gs`, `recap.gs`, `shelf.gs` or `apps-script/appsscript.json`
changes, `gate.yml` sends exactly those five — the live project's file set,
script "Enrich Bottles", checked by cloning it — with clasp, runs
`update-deployment` on the SAME deployment so the app's URL never changes,
and asks the live service for its build before the site moves. That is a
paste AND a deploy, so rule 25e is satisfied by the machine. `lookup.gs` is
a second copy of `Code.gs` and `recap-handler.gs` is not in the project;
neither is ever sent, because either would define every function twice.
A hand paste is now only the fallback. Credentials: secrets `CLASPRC`,
`GAS_SCRIPT_ID`, `GAS_DEPLOYMENT_ID`.

---

## Store work

Headed for Google Play as a **Trusted Web Activity**: the installed app is
this site in a Chrome tab with no address bar, not a rewrite. Started
2026-11-02.

**The blocker is the origin.** A TWA proves it owns its site with a Digital
Asset Links file at `/.well-known/assetlinks.json` **at the origin root**.
The app lives at `bzrimsek.github.io/Bottlefolio/`, a subpath of an origin
that is not ours - `bzrimsek.github.io/` 404s, and anything under
`.well-known/` there would verify every repo on that account, not this one.
So the TWA needs a domain. BZ chose to buy one; `bottlefolio.app` and
`bottlefolio.io` were unregistered on 2026-11-02, `.com` and `.net` have
been somebody else's since 2013.

**Do not add a `CNAME` file before the DNS records exist.** GitHub Pages
starts serving the new name the moment that file lands, and until DNS points
at it the live site is down.

Twelve places name the address and must move with it: `og:image` and
`twitter:image` in `index.html`, the iPhone sign-in sentence at ~47521,
`SHELF_URL` in `Code.gs` and `lookup.gs`, `LIVE` in `push.py`, the
dead-address guard in `consistency.js`, four in `gate.yml`, and the local
`.claude/settings.local.json`. **A SHARED LINK IS NOT ONE OF THEM** - the
gift link, the buddy link and the share url are all built from
`location.origin` / `location.href`, so they follow whichever origin made
them with nothing to change.

**THE DOMAIN IS BOUGHT AND THE TEST PIPELINE IS PARKED** (2026-12-18,
*"we can park the test site pipeline until I'm app store live"*).
`bottlefolio.app` serves the app; `push.py`'s `LIVE` and `gate.yml` both
name it. There is ONE repo and ONE Pages site, so **the gate deploys
straight to production and every push goes live with no test hop** -
`bzrimsek.github.io/Bottlefolio/` is a REDIRECT SHIM `gate.yml` writes, a
meta refresh to the new origin, explicitly not one of the sixteen files the
site serves. Anything above or below that describes a test origin is the
PLAN, not the build.

**TWO ORIGINS, ONE DATABASE** was the shape agreed on 2026-12-17 (asked
directly and answered *"share the one database"*) and is what to build when
he is live in the store. `bottlefolio.app` stays PRODUCTION and
`bzrimsek.github.io/Bottlefolio/` becomes the TEST site, so a build can be
clicked through with a real sign-in before strangers meet it - the one
thing the 24-check gate cannot do for itself. GitHub Pages serves one site
per repo, so test is a SECOND REPO: the gate publishes its 16-file package
there first and promotes the same artifact to production. The named locks
and `audit.py`'s proof that the delivered file is the tested file travel
with the production path.

- **THE DATA IS SHARED ON PURPOSE AND THE RISK IS ACCEPTED.** A test build
  writes to the real account - the same thing that happens today whenever
  the live site is opened - so a bad build can reach the real shelf and the
  real library. The alternative was measured and declined: a separate data
  root (`bz-apps/whisky-test`) is blocked on the shared node-path table,
  since `index.html` names those paths at 40 sites across 25 distinct paths,
  and it would need a second copy of the whisky branch in
  `firebase-rules.json` - the duplicate-rules fault 30d exists for. A second
  Firebase project was declined as more machinery still, with no realistic
  data in it.
- **THE TEST ORIGIN MUST BE ADDED TO FIREBASE AUTH'S AUTHORIZED DOMAINS**,
  or signing in there fails while every read keeps working.
- **ONLY PRODUCTION GETS `assetlinks.json` AND
  `prefer_related_applications`.** A TWA proves it owns its site at the
  ORIGIN ROOT, which is the whole reason the domain is needed; pointing the
  Play app at the test origin would verify the wrong site.

`lookup.js` named the pre-rename address rather than this one, and it is
gone: retired to `_superseded/2026-11-02/` on 2026-11-02. It was an Apps
Script ancestor of `Code.gs` saved under a `.js` name, carrying the retired
repo's `data.json` in a `SHELF_URL` of its own - in no push list, no
`gate.yml` file list and no `checks.json` entry, so nothing loaded it and
nothing read it. 37 of its 38 functions are in `Code.gs`, which has 45, and
it is an ancestor of `_superseded/2026-09-15/lookup.gs`, which was itself
already retired.

**The dead-address guard read a named list of six files, and the list was
the fault.** It reads every authored file in the project now, with the two
that may carry the address - `CHANGELOG.md` and `consistency.js` itself -
named WITH THE REASON, the way an action's `allow` is; an allowance that
stops being needed is a fault of its own. Both branches were proved by
mutation, and the widened check caught a literal address written into this
very paragraph by accident, which the list could not have seen.

**What is done.** The privacy policy (`privacy.html`, mandatory, and the
same URL answers the data-safety form's deletion question); in-app account
deletion, which Play requires and which `runDeleteAccount` has done
thoroughly since before this; the manifest icons, which named the padded
maskable art in the plain 512 slot until 2026-11-02.

**What is left.** `assetlinks.json` with the real signing fingerprint, which
Play App Signing only hands over after the first upload; a workflow that
builds the AAB with Bubblewrap in the cloud, because that needs JDK 17 and
the Android SDK and BZ has no Java locally (which is why `rulestest.js`
prints SKIPPED here); a 1024x500 feature graphic; the Data Safety
declaration; and `prefer_related_applications` in the manifest once the
package id is real, so Chrome offers the Play app instead of the PWA. The
phone screenshots already exist in `shots/` at 390x844.

---

## How the site gets published

Since 2026-09-15 the gate packages the sixteen files the site serves - the
app, the admin page, the privacy policy, the worker, the manifest, the four
icons, the barcode decoder, the PDF writer, data.json, map.json and Cooper's
two pictures, plus the .nojekyll marker - and deploys THAT, rather than GitHub rebuilding
the whole
repository (805KB changelog, the harnesses, ten superseded lock copies) with
Jekyll twice per release. The list is in `gate.yml`, under "The site, and
only the site", and `consistency.js` fails a paper that miscounts it.

Two settings make it work, and both are already set:

- **Settings -> Pages -> Source: GitHub Actions** (`build_type: workflow`).
- **The `github-pages` environment must allow the `build` branch.** The gate
  runs on `build`, and by default that environment only allows the default
  branch: the publish job is then refused before a single step runs, in two
  seconds, with no log. That is what a red run with a green gate looks like.

`gate.yml` carries both publish jobs and picks by reading the live setting,
so neither switch is assumed: `publish` deploys the artifact, and
`publish-from-branch` asks for a branch build instead.

---

## What reads the live database

**Every check above grades the CODE**, against a snapshot taken on this PC.
Not one of them reads the account. That is not a gap in any of them - it is
the reason a whole class of fault was invisible until 2026-12-06, when the
offer rules capped a key at 60 characters and `L.libKey` had always built
them up to 120. Forty-five writes from one account were refused in a day;
89 of 764 library entries were keyed past 60, so the library held bottlings
no ordinary user could offer. Eighteen checks were green throughout,
correctly: the app was right, the database disagreed with it, and nothing
asked the database.

Five scheduled jobs ask it now, and they ask different questions. This
paper said THREE until 2026-12-10 and named `logwatch`, `intake` and
`livescan`; `libfill` appeared in no paper at all, which is the one that
matters, because it SPENDS LOOKUPS AND WRITES TO THE SHARED LIBRARY every
night. A job nothing documents is a job nobody checks:

- **`logwatch.js`** reads what every account's LOG says went wrong. A log
  line exists only because a device wrote one.
- **`intake.js`** WORKS THE LIBRARY'S QUEUE, which is the only one of the
  three that changes anything. The automatic intake has existed since
  2026-09-16 and ran only while `admin.html` was OPEN - from that page's gate
  four seconds in, then on a timer - so the queue moved when BZ sat at a
  desktop and not otherwise: fifteen offers stood waiting on 2026-12-06 and
  one had waited since 11/20 for a distillery lookup nobody was there to
  spend. **It is not a second copy of the intake**: every decision is an
  engine call and it walks the same three doors in the same order as
  `intakeVetRun` does on the page - `L.intakeWork`, `L.intakeAfterLookup`,
  `L.intakeToWrite`. Reading, asking the service and writing is all the
  page's own half is too. It also writes each entry's `ident`, which needs
  the brand registry and so can only happen where the registry is read: this
  job or the admin page, never the app. **A dry run is the default and spends
  NOTHING** - the service call sits outside every write guard, so "what would
  you do" would otherwise cost exactly what doing it costs. Its budget
  defaults to 40 rather than the page's 100, because two spenders share one
  API key and the page's tally lives in a browser this job cannot see.
  `--selftest` holds the twelve cases a quiet queue cannot prove.
- **`livescan.js`** reads the DATABASE ITSELF - which keys exist, which
  records have one end, which belong to an account that is gone. The 89
  unreachable library entries appear in no log at all. **And how stale the
  shelf snapshot is**, which is the fifth question and the only one about a
  file in this repository: `shelf-asof.json` carries the four counts and the
  date, written by `snapshot.js --write`, and `L.snapshotDrift` compares them
  to the account. Counts are the question and age is the backstop past
  `L.SNAP_STALE_DAYS` - a snapshot that matches is not stale however old, but
  a count cannot see a row renamed. The stamp holds no bottle, no name and no
  uid, because the repository is public, and the live counts come back through
  `shallow=true`, so counting 390 bottles does not pull 390 bottles into a
  cloud runner.

- **`libfill.js`** FILLS THE GAPS IN ENTRIES THE LIBRARY ALREADY HOLDS, which
  is the half the intake does not do: the intake handles offers ARRIVING, and
  an entry already in with something missing waited for an admin to press
  "Look up N due". Nightly at 04:00 UTC, within `LIBFILL_BUDGET` (default
  100). Every decision is an engine call - `L.libraryLists`, `L.lookupUrl`,
  `L.parseLookup`, `L.enhanceDiff`, `L.recordLookup` - so the button and the
  job cannot disagree. It never overwrites: the write is a PATCH of exactly
  the fields that were absent. **The run is `runFill`, with the asking handed
  in**, because the whole night used to be welded around a bare `fetch` and
  this was the one money-spending job with no `--selftest`. It holds
  seventeen cases now, and the one that earns its place is that **a dry run
  asks nobody anything** - that guard sat BELOW the asking until 2026-12-09,
  so the one command for finding out what a run would cost cost exactly what
  the run cost.
- **`refdata.js`** is the odd one out: monthly rather than nightly (the 2nd,
  `refdata.yml`), and it reads the PUBLIC registries rather than the account -
  Wikidata for distilleries, the TTB label approvals for brand to category.
  `node refdata.js load` writes the canon the library files houses by. Its
  `refcache/` is kept between runs as an artifact and is never pushed.

`L.liveFaults` is the judging, in the engine, so the assertion suite tests
it; `livescan.js` reads and prints, and `node livescan.js --selftest` holds
the fifteen cases a clean night cannot prove. **A node that did not load fails
the run and judges nothing** - against an absent library every key looks
unreachable, and "what is MISSING" is exactly the question that answers
everything when the read has not landed.

**An alarm that fires once is an alarm for a fault that happens once.**
`logwatch` DID see those refusals and DID mail them - in November, once, as
the shape `offering N to the library failed: PERMISSION_DENIED`, which
reads like one person's flaky network. `seen[shape]` was a stamp and `new`
meant "not in seen", so the 37 times it happened afterwards were silent.
`L.logwatchFresh` raises a shape again when it has DOUBLED since it was
last raised, or when it is still happening after `L.LOG_QUIET_DAYS`.

**AND NEITHER RULE MAY FIRE ON LINES THAT ALREADY HAPPENED, which the first
version of this got wrong in the other direction.** It was written believing
a thirty-day window made the count self-limiting - that a fault which
stopped drops out and can never re-raise. A fault that stopped two days ago
sits in that window for twenty-eight more, and its count KEEPS GROWING as
more of the lines it already wrote come into range: the slug-cap refusals
went 19 to 45 after the cap was fixed, doubled on that, and mailed BZ about
a fault that could no longer happen. A standing red teaches you to ignore
red, and so does a red for something already fixed. So `logwatch`'s reducer
records when each shape LAST HAPPENED and `L.logwatchFresh` gates on it
first: nothing newer than the mark means quiet, whatever the count says.
Compared by the DAY, because a log line is stamped `MM/DD` and a line
written an hour after the mail must not read as older than it; an unknown
`last` counts as new, because a missed mail is the dangerous direction and
an extra one is not.

That reducer is this project's own code rather than the engine's, so the
suite cannot see it, and a clean night looks identical whether it is right
or wrong. `node logwatch.js --selftest` holds the thirteen cases a clean
night cannot prove, and the nightly workflow runs it BEFORE it reads
anything.

**And a refused write now says so in the app.** `fbWriteFailed` is the one
door - the shelf push had the sync status and every write BESIDE the shelf
had nothing, so an offer, a barcode, a shared evening and the directory
entry each caught their own error, wrote a log line and returned as though
nothing had happened. It toasts once per kind per session (forty refused
bottles must not be forty toasts) and draws a line on Settings > Account
that clears itself when the retry lands. `consistency.js` fails a catch on
a database write whose only act is `appLog`, with seven allowances named
and reasoned - all of them counters the app keeps for itself.

**The key cap is one number.** `L.KEY_CAP`, declared where keys are made,
and `consistency.js` reads `firebase-rules.json` and fails if any key
pattern there disagrees with it. Change it in the engine; the rules follow.
That is the only order that cannot drift.

## Firebase rules

`firebase-rules.json` holds this app's branch, `rules → bz-apps → whisky`,
which on 2026-09-15 was the whole database. When the file changes, the
cloud gate runs `node rules.js deploy`: it swaps in that branch and nothing
else, refuses if the live rules carry comments a rewrite would lose, and
reads the rules back to prove the branch matches and nothing else moved —
before the site publishes. Never paste the whole file over the console
again; that is what `rules.js` exists to stop.

The database is the one the app uses: `rules.js` reads `databaseURL` and
`projectId` from index.html's Firebase config and refuses a key for any other
project. The project is `bottlefolio`. `bottle-tracker-7d3a1` is the old,
dormant one, and the first automated deploy went there by mistake
(2026-09-15). The admin Remove person flow reads another user's
`shares/{uid}` and `requests/{uid}`; keep those admin reads.

To compare live with the file at any time, on BZ's PC:
`FIREBASE_SA_FILE=%USERPROFILE%\.bottlefolio\firebase-admin.json node rules.js diff`.
The admin key lives only there and in the `FIREBASE_SA` secret; push.py
refuses any key file.

---

## Facts that are easy to get wrong

Carried out of `HANDOVER.md`, `HANDOFF.md` and `REVIEW.md` when those four
papers were retired to `_superseded/2026-09-15/` on 2026-09-15. Each was
re-checked against the file that day rather than copied forward.

- **`data.json` ships an empty shelf on purpose.** 324 catalogue entries,
  **0 bottles and 0 flights** — a new user starts empty. BZ's own shelf
  lives beside the app in the four sealed `bz-*.json` files and is never
  shipped.
- **`data.json` is not the catalogue the app runs, and a harness that
  pretends it is will grade the wrong thing.** The app joins the shared
  library on top: 324 entries from `data.json` and 764 in the library,
  joined by display name, which is **781** in the app — 307 of the
  library's entries are the same bottling under the same name as a
  `data.json` one. `bz-custom.json` was the third source and is **0** both
  live and on disk, so a count that adds it is adding nothing. Every
  harness reads it through one door —
  `engine.js`'s `catalogFor(shelf)` and `loadShelf(page, shelf)`, the
  second of which refuses a page holding fewer than 400 entries rather than
  quietly grading a third of a shelf.
- **A library entry carries BOTH `dist` and `brand`** (BZ, 2026-11-02:
  "dist stays the distillery, add a brand field"). `dist` is who made it,
  `brand` is the name on the label; Redbreast, Spot and Powers are all
  Midleton. Everything that asks "is this bottling this house's" asks
  `L.houseHas`, which reads either field, and everything that asks where a
  house IS asks `L.geoFor`, which tries the house key and then the brand
  against a table built by `L.geoIndex`. Before those existed nine of his
  brands could not be asked for at all and 47 of his owned bottlings sat
  on no pin.
- **The bar shelf is inventory, and `L.isWhisky` / `L.NOT_WHISKY` are the
  one place that says which is which.** Rum, vodka, gin, mezcal, tequila,
  liqueur and FLAVORED count as bottles and are excluded from every
  analysis. Flavored joined on 2026-09-24, on the law: 27 CFR 5.151 makes
  flavored spirits a class of their own and 5.155 redesignates the class
  once more than 2.5% is added, so a flavoured whiskey is a flavored spirit
  whose base was whisky. It is stock on the shelf; it is not whiskey, and it
  is never recommended (BZ: NEVER RECOMMEND FLAVORED).
- **The guest rules are BZ's, not derivable.** Five things hold them, and
  they are a ladder: `L.POUR_RUNGS` is the rungs, `L.rungOf` puts a bottle
  on one, `L.ADJACENT_TYPES` says which types are down the road, and once a
  pick has crossed the pond `L.POND_ORDER` and `L.pondRank` say who greets
  it. He corrected them five times in one sitting; three of five attempts to
  reason them out from first principles were wrong. Read them, do not
  re-derive them.
- **Two doors to the service, and both read through `readService`.**
  `postWithRetry` for POSTs, `askService` for questions. `readService`
  turns a stale Apps Script deployment into a sentence rather than a parser
  error. `consistency.js` fails a third door.
- **The Firebase web API key in `index.html` is not a secret.** It
  identifies the project and authorises nothing; every protection rests on
  `firebase-rules.json`, which is why the rules review matters and the key
  does not.
- **What somebody thinks of a whisky is ONE TO FIVE, it lives in a MAP, and
  `L.scoreWeight` is the only way it reaches anything.** BZ, 2026-12-07:
  *"What about a simple scale 1-5. I don't like that Again currently defaults
  to a favorite."* So `L.SCORES` is the rungs, `L.SCORE_SAY` the word on each,
  `L.SCORE_MID` the hinge, and `L.SCORE_WEIGHT` what a rung is worth - a 3
  weighs exactly 1, which is what every bottle weighed before scores existed,
  and a 1 weighs 0, so saying no votes for nothing rather than against
  anything. Five screens ask it and all five draw `scoreRow`, which writes
  through `keepScore`.
  - **IT IS A SHELF FEATURE, NOT A TASTE FEATURE** (BZ, 2026-12-07: *"i think
    the shape your taste is more of a shelf feature than a taste feature"*).
    So the Shelf tab has **two top tabs** - `L.SHELF_TABS`, **Your shelf
    first** because the list is what somebody opens the tab for - and the
    second, **Rate your shelf**, holds the score run AND the taste pairs,
    both of which used to stand at the top of Taste. Neither is about
    tonight, and Taste is the screen for choosing tonight's pour. `SHELF.tab`
    is in memory only and is never kept between visits, which is also what
    makes the mast safe to leave standing: the list is always drawn before
    the second tab can be reached.
  - **A CARD THAT MAY VANISH CANNOT BE THE WHOLE OF A TAB.** Both cards
    disappeared when they had nothing left to ask, which is right beneath
    somebody else's screen and leaves a tab empty - an empty state over full
    data is a fault. `scoreRunCard(into, alwaysShow)` and
    `tasteShapeCard(into, alwaysShow)` take the same second argument, and the
    Rate tab passes `true` to both.
  - **NO TAB ROW ON A BARE SHELF**, and `L.shelfBare` is the one place that
    decides. A first run has nothing to rate, and the masthead's summary is
    empty then - so the live site, signed out, read **"Your shelf / Your
    shelf / Rate your shelf"**, the masthead's bare label stuttering against
    the chip. Found by opening it, which is the one state no check here holds.
    `SHELF.tab` is forced back to the list so nobody is stranded on the hidden
    half. **And the test was already written TWICE** - `renderShelf` and
    `renderShelfFilters` each spelled out `!(S.bottles || []).length &&
    !S.filters.wishOnly` under a comment claiming one place decided it. An
    inline expression inside a long function is the copy the shape check
    cannot see (rule 30d).
  - **A GUARD THAT CHANGES THE STATE IT MEASURES GOES VACUOUS.** The first
    draft of the always-show check emptied the shelf - which now hides the row
    and forces the list, so nothing redrew the card and the assertion read the
    one left standing from the check above. It scores every bottling instead,
    which is the real nothing-left-to-ask, and asserts the run is empty before
    judging what the card says.
  - **ONE FUNCTION DRAWS ALL THREE TAB ROWS.** `tabChips(rowId, table, on,
    pick)`: where you are on Taste, the two halves of a look backward, the
    two halves of Shelf. Each built its own chips before, which is three
    places deciding what a tab looks like (rule 30d) - and the shapes were
    close enough that a fourth copy would have been flagged as one.
  - **It is STATE, not an event.** `S.scores` is keyed by bottling and is in
    `MAP_KEYS`, `SYNC_KEYS` and `SYNC_MERGE`; `L.scoreMerge` is in
    `mergeSyncValue` because newest must win per bottle - an opinion is the
    one value a person revises, and the plain merge gives the account's copy
    the last word whatever its age. An away pour has no product key, so
    `L.scoreKey` builds one from the name.
  - **It reaches the app in ONE place: `L.palateShelf`'s tallies.** Weighting
    `tasteProfile.flavour` alone changed NOTHING an app user would see -
    `L.likelyToLike` never reads that field and reaches the palate through
    `palateShelf().apart`. Measured on his shelf: with the weight in
    `palateShelf`, the Shop verdict's taste half moved for 40 of 40 unowned
    described bottlings and a sherry-liking shelf and a peat-liking shelf
    offer different things. The POPULATIONS stay counts - `described` is
    printed, and the eight-bottle guard on the lift is a population test.
  - **It must never move a title**, and that is measured rather than hoped:
    0 of 24 rotations of his real shelf changed title or also-called, because
    no portrait title reads the flavour tally. Only the palate sentence
    follows. **And it does not mark a favourite** - nothing reads
    `profile.starred`, proved by swapping 46 favs for none and getting
    byte-identical output.

- **THE LADDER FOLLOWS ONE PERSON; THE ROOM IS SEVERAL.** Two different
  lists, and until 2026-12-07 the app held only the first - so three people
  drinking one bottle were recorded as whichever of them answered the
  ladder's question. The engine was already right: every reader of a pour's
  `g` treats it as a list, and ONE line built a list of exactly one.
  `GUEST.who` is the seed, `GUEST.others` is everyone else here, `L.roomOf`
  joins them with the seed first, and **`guestRoom()` is the one door** -
  the ladder draws it, every pour on that screen writes it, and a Pour it
  anywhere else asks it. Per visit, like the type narrowing: a room is an
  evening, not a setting.
  - **A BUDDY GOES IN `with`, A GUEST IN `g` - ON A POUR AS WELL AS A
    FLIGHT.** A buddy poured for off the Venn has no guest entry and must
    not be given one behind your back, so there has to be somewhere else to
    put them; it is the two-field shape `L.flightRunRecord` has always had.
    **`L.guestIn` is the one door** that answers for both, which is why
    widening it reached `L.guestPours`, `L.guestHadLine` and `L.guestHad` at
    once instead of teaching three places about buddies. **It must guard on
    `Array.isArray`**: `fbReadTastings` writes `with` as the HOST'S NAME, one
    string, and `indexOf` on a string is a SUBSTRING test - so the unguarded
    read answers true for any uid sitting inside a name. Two meanings under
    one field is worth knowing about; re-shaping it would rewrite logs that
    are already on devices.
  - **ONE SHARED RECORD FOR THE WHOLE ROOM, never one per head.**
    `L.roomUids` says who here holds an account, deduplicated because two
    guest entries may be linked to one person, and `shareTasting` writes one
    record carrying every uid - the way a flight run has always shared an
    evening. Each reader filters `who` for themselves.
  - **A POUR ELSEWHERE ASKS, BUT ONLY WITH SOMEBODY IN THE ROOM** ("3 but
    not if I'm home just me"). `pourAsking` is the gate in front of
    `pourNow`: an empty room pours in one tap exactly as before, which is the
    whole reason `pourNow` has the shape it does. It is an ASK rather than a
    default, because pouring one for yourself while two people sit in the
    next room is an ordinary thing to do and a pour written onto somebody
    else's record cannot be seen by them to be corrected. **Cooper's pour is
    deliberately outside it** - a modal thrown over his thread is what
    stopped it being a conversation.
  - **"JOIN ME FOR A POUR" WROTE NOTHING AT ALL** - not for him, not for
    them. It opens an SMS, and its own words are that everyone pours whenever
    they get to it, so there was nothing true to log when it was sent.
    Two steps now ("Two steps, invite then log if done"): the invite is
    remembered in `S.pourAsks` and `poursAskedCard` on Buddies asks once,
    with the names ticked. **Only the people ticked get the pour**, because
    the ones who did not pour cannot see it to correct it. It stops asking
    after `L.INVITE_DAYS`, and **`L.inviteClose` STAMPS rather than deletes**
    - `pourAsks` is in `SYNC_MERGE` and a removed key comes straight back
    from the other device. A card answered for a bottle the catalogue no
    longer holds says so rather than closing the question and logging
    nothing.
  - **ONE FUNCTION DRAWS ALL THREE PEOPLE ROWS.** `peopleChips`, the way
    `tabChips` draws all three tab rows: the flight's guest half, the
    flight's buddy half and the room. The shapes were already close enough
    that a fourth would have been flagged as a copy.
  - **TWO OF THE POUR TAB'S FOUR STATES WERE MEASURED BY NOTHING.**
    `L.POUR_WHERE` holds four and `shots.js` drove `home` and `history`
    only, so With a guest and Out had never been photographed or measured at
    phone size - the same shape as the three tabs it drove past until
    2026-11-02. All four are in `SCREENS` now, plus a `room` row with a
    setup, because the new chips draw only once somebody is named. 67 phone
    checks became 82. **The setup is NAMED, not passed as code**: `S`, `L`
    and `GUEST` are top-level consts and not on `window`, so a string run
    through `new Function` would resolve them in the wrong place.

- **A HISTORY ROW CARRIES THE CONTEXT OF THE POUR, NOT JUST THE BOTTLE**
  (*"In my history I'd expect to see who I poured with if available.
  Similarly, if out, where I poured it. So more than just the bottle, the
  context of the tasting."*). `L.pourWho` is the one door that answers who
  was there and `L.pourContext` joins it to the place, in that order, on
  ONE line - `with Nik and Mo Tanaka · The Aviary, Chicago` - which is
  the shape he picked over two lines marked by kind. Either half may be
  empty, and a pour alone off your own shelf has neither and says nothing,
  which is most of them.
  - **`with` CARRIES TWO MEANINGS AND BOTH ARE REAL.** A uid LIST written on
    this device, and the HOST'S NAME, one string, on a record `fbReadTastings`
    applied - so a string is already a name and a list is looked up.
    `Array.isArray` is the guard, the same one `L.guestIn` needs, because
    `indexOf` on a string is a SUBSTRING test.
  - **A UID NOBODY CAN NAME IS STILL SOMEBODY.** `L.BUDDY_UNNAMED` is the one
    spelling of that word and `buddyName` reads it, because a chip, a sheet
    and a log row must not disagree; dropping the uid instead would hide that
    the pour was shared at all.
  - **A RUN'S POURS POINT AT THE EVENING AND DO NOT COPY IT.** Each pour a
    flight run logs carries `fl`, the flight's title, and takes its context
    from the flight entry. Stamping the room onto every glass as well would
    count a guest ONCE PER POUR *and* once for the evening, because
    `L.entryPours` opens a flight entry into its pours - so `L.guestHad`
    would have said three people drank six bottles twice over. An orphaned
    run pour reads itself rather than throwing.
- **AND THE RECEIVING HALF WROTE A SHAPE NOTHING COULD READ.**
  `fbReadTastings` applied an evening shared to you as
  `L.logEntry('pour', { pours: [k], at, with })` - `pours` is a FLIGHT's
  field, and a pour entry names its bottling in `k`. So `L.historyRows`
  dropped the row (it keeps a pour only for a known `k` or an `away` name)
  and `L.entryPours` counted it as nothing: **every tasting ever shared to an
  account landed on it and was invisible on it.** Four records went out on
  2026-12-07 alone and not one of them could ever have shown. The suite
  cannot see `fbReadTastings` (rule 30), so the shape it must produce is
  asserted instead - including the old shape, which must still come back
  empty.

- **THE SIXTH POUR WRITER WAS THE ONE OFF THE VENN, and it named nobody.**
  `showPourChoice` - the sheet that opens from a bottle on a buddy's shelf or
  a Venn region - had its own **Pour it** that pushed
  `L.logEntry('pour', { k: p.k })` straight into the log: no guests, no
  buddies, no share, no undo. Five doors were routed through `pourAsking` and
  this was the sixth, which is the door a real pour for three people went
  through on 2026-12-07: the record named nobody and nothing reached the other
  two accounts. It goes through `pourAsking` now.
  - **`who` IS UIDS, AND THE ROOM IS A SECOND QUESTION.** `who` is the
    buddies whose shelves the list spans and gates the PROPOSAL, because the
    message says all of you have it open and that is only true of a bottle
    they hold. `room` is who is HERE, which is the pour's question: on a pair
    panel a bottle of your own is still poured with the buddy you are looking
    at. Passing names rather than uids is what made the two look like one.
  - **`confirmDone` CLOSED THE MODAL AFTER CALLING `onDone`**, so a sheet
    opened inside it was shut again immediately and the flow looked like it
    did nothing. It closes first now. One caller, so the order was never
    tested; it is a trap for the next one.
  - **AN INVITE IS REMEMBERED THROUGH ONE DOOR.** `rememberPourAsk` - both
    the group's *Join me for a pour* and a bottle on the Venn write through
    it, rather than two copies of the same four lines (rule 30d).
- **A PRE-FILL THAT SAYS NOTHING IS THE SILENT OPTION HE REJECTED.**
  `stillThere` carries the bar forward from your last pour out within
  `L.RECENT_AWAY_HOURS`, which is right - *"a blank place is how the second
  Michter's lost Walden"* - but it filled the field without a word, so a pour
  at the second bar of an evening was filed at the first. It says so now.
  The away fallback inside `pourAway` has no Where field at all, so it asks
  `L.recentAway` itself and the toast names the place it used.

- **POUR IT, RATE IT, SHARE IT - and the three are not equally reachable
  unless somebody checks.** Pouring reached eight surfaces, rating four, and
  sharing a bottle could not be reached from a bottle at all. `scoreIcon` and
  `askScore` are the one door that carries rating onto a row - a shelf row and
  a log row, which is where a pour is recorded and so the most natural place
  there is to be asked. `scoreRow` now MARKS the rung you chose; five screens
  drew those rungs with nothing showing which was yours, so a bottle you had
  scored looked exactly like one you had not.
  - **A SCORE IS CLEARED BY A STAMP, NEVER A DELETE.** `scores` is in
    `SYNC_MERGE` and a removed key comes straight back from the other device,
    so `L.scoreClear` writes `{v: 0}` - 0 is not a rung, `L.scoreOk` refuses
    it and `L.scoreOf` already answered null for it with no change. `keepScore`
    CANNOT do this: `L.scoreRecord` answers null for anything that is not a
    rung, which is exactly how the clear is stamped, so `clearScore` is its own
    door and both are declared in `L.ACTIONS`.
  - **`L.scoreToast` ANSWERS FOR A CLEARED SCORE**, because three of the four
    screens drawing the rungs toast whatever it says. Saying it there is what
    let the clear travel through all of them without a fourth screen learning
    anything new about scoring.

- **SHARE SPLITS THREE WAYS, AND NONE OF THE THREE IS A NEW KIND OF THING.**
  Asked directly whether sharing is a recommendation or a tasting, the answer
  is both plus the case where somebody is standing there: *"3+ the case where
  they are with you physically and you just pour it"*. So **where the person
  is** decides which road, and each road is something the app already was -
  **Pour it with them** is a pour with a room (`pourAsking`), **Ask a buddy**
  is the invite (`inviteToPour`), and **Tell a buddy** is **a wish, sent**.
  - **A NUDGE IS A WISH, NOT A NEW CONTENT TYPE.** The receiving end of "you
    should try this" already existed: the wishlist, whose rows already carry a
    reason, already including ones like *"Poured at The Aviary, and you would
    again"*. So `L.nudgeWish` turns one into a row through `L.wishAdd` and it
    shows up where somebody already shops. The first attempt built it as its
    own content type with its own inbox, staleness rule and read-stamps, and
    it immediately needed two date helpers that do not exist - which is the
    tell that a feature is growing parallel machinery.
  - **IT IS NOT A TASTING EITHER.** `tastings/$stamp` demands `flight` and
    `pours`, so sending a nudge through it would mean faking both to satisfy
    the validator - two meanings under one field, which is the trap `with`
    already carries and which is worth knowing about rather than repeating.
    So `nudges/$toUid/$fromUid/$slug` is its own node.
  - **NESTED UNDER THE SENDER, and the sender is read off the PATH.** Keying
    on the bottling alone would let Nik and Mo nudging you about one bottle
    overwrite each other. `L.nudgeRows` takes `from` off the path because the
    path is the half the rules prove (`from` must equal `$fromUid`); a mutant
    rule set that lets a record name any sender is in `rulestest.js`.
  - **A DELETE IS SAFE HERE and a stamp is not needed**, which is the opposite
    of `guests` and `pourAsks`: this is a database node the reader owns, not a
    synced map where `Object.assign` brings a removed key straight back.
  - **`L.NUDGE_NOTE_MAX` IS ONE NUMBER**, and `consistency.js` fails if the
    rules' note cap disagrees - the same discipline the invite id has, for the
    same reason the slug cap refused 45 writes in a day.
  - **AN AWAY POUR REACHES THEM TOO, and the deferral that said otherwise was
    a mis-sizing.** `pourAway` named buddies and never called `shareTasting` -
    the same fault the Venn's own Pour it had. v2.9.69 shipped without it on
    the claim that `L.tastingRecord` and `fbReadTastings` had to be widened
    together; **reading them showed only the SENDER was missing.**
    `L.tastingForGuest` already resolves a row with no key against the
    reader's own catalogue by NAME - which is what it had always done for a
    bottling the host held and the reader did not - and the rules never
    required `k` on a pour row. So the whole receiving half was already
    correct and one row shape was the fix. **Size a deferral by reading the
    code, never by asserting** (BZ, 2026-12-08: *"if you look at the time to
    build v the time to push, adding to a build will always win"*).
  - **ONE BOTTLE ONCE, BY KEY WHERE THERE IS ONE.** The dedup inside
    `L.tastingRecord` is keyed on `k`, and a keyless row on its normalised
    name. Collapsing everything by name was tried and reverted: **a flight
    may hold two bottlings the name door would pair**, so one shared evening
    would silently lose a pour. The assertion now states the behaviour that
    protects the flight rather than the tidier rule.
  - **`L.roomShare` IS THE ONE DOOR that says who in this room gets a copy** -
    the linked guests, then the buddies poured for off the Venn, deduplicated.
    `pourNow` spelled it out inline and called `L.roomUids` twice to do it;
    `pourAway` would have been the second copy of the same two lines (30d).
  - **A MUTANT THAT CRASHES THE SUITE PROVES NOTHING.** Putting the old shape
    back made `L.tastingRecord` answer null, so the first assertion threw and
    the seven after it were never reached - one `FAIL` line read as a check
    that works. The away assertions are null-safe on purpose, and all eight
    go red on that mutant.

- **A POUR CAN BE EDITED, AND WHAT MAY MOVE DEPENDS ON THE RECORD.**
  `L.pourEditable` decides and `L.pourEdit` does it; delete-and-pour-again was
  the only remedy before, and it loses the moment the record was made.
  - **THE IDENTITY MOVES WHEN THE NIGHT DOES.** `L.recordId` reads the day, so
    changing the place or the room keeps the id and changing the night mints a
    new one - which has to be tombstoned or the next sync merges the original
    back beside the edited copy. `L.pourEdit` returns `was` and `is` for
    exactly that.
  - **AND AN IN-PLACE EDIT SURVIVES A SERVER-FIRST SYNC**, which was checked
    before any of it was built: `L.recordPrint` flattens every field, so a
    changed place or room marks the record dirty and `L.mergeRecords` keeps
    this device's version until it is pushed. No sync work was needed.
  - **A GLASS FROM A FLIGHT RUN IS NOT EDITABLE and says which evening to edit
    instead.** It takes its night, place and room from the evening, so stamping
    them onto the glass as well would have `L.guestHad` counting the same
    people twice (`L.entryPours` opens an evening into its pours).
  - **`with` AS A STRING IS LEFT ALONE.** That is the host's name on an evening
    somebody else shared onto this account, and this device may not rewrite
    another person's record - the same two meanings `L.guestIn` and `L.pourWho`
    guard with `Array.isArray`.
  - **THE DATE ON A LOG ROW IS THE WAY IN**, because a fourth control beside
    the pour, the score and the removal does not fit a 390px row.

- **A GUEST IS RENAMED, NEVER RE-ADDED.** `L.guestKey` builds the key out of
  the name they were first given and every pour names them by it, so adding
  them again under a new spelling mints a second guest and strands everything
  the first one drank. `L.guestRename` moves the name and leaves the key. Two
  guests MAY share a display name on purpose - *"Big Bill and smoky bill"* -
  so a collision is allowed rather than refused, and `L.guestMatch` already
  answers nothing where two guests match one name. Offered off `onList`, a
  field that already says "this is one of mine", rather than a new flag beside
  `drop` that would hold the same answer.

- **TWO RAW WISHLIST PUSHES WROTE FIELDS NOTHING READS.** `S.wish.push({name,
  why, at})` in two places, where `L.wishAdd` writes `reason` and `added` - so
  `L.wishRows` sorted them below every proper row (no `added`) and the reason
  never displayed. The sentence *"Poured at The Aviary, and you would again"*
  had never once been shown. Both go through the one door now, and there are
  no raw pushes left.

- **A described whisky has a nose AND a palate.** BZ decided it on
  2026-09-16; `L.slotOpen(p, 'notes')` holds the whole rule and every notes
  question asks it. A person's note short of a part is added to, never
  replaced (`L.noteMerge`).
- **The library intake acts on its own.** Offers are sorted, looked up
  within a daily budget (Settings, default 100) and complete ones added
  without a press, stamped `autoIn` and listed for a fortnight with a take
  back. It reads the library fresh every run and judges nothing if the read
  is empty, because against an empty library every offer looks new.
- **Only an admin writes the shared library** (rules, v2.4.17). Everybody
  else offers through `offerToLibrary`, which files the offer in `contrib`;
  an old comment or paper that says anybody may create a library entry
  predates that.
- **One search, one house key.** Every search box asks `L.matchesSearch`;
  every "same distillery?" asks `L.houseSame`, which asks `L.houseKey`.
- **A guest is not a buddy, and the two must not be merged.** A buddy holds
  an account, is reached through `shares/`, and an evening is published to
  them; a **guest** is a name in the host's own `S.guests` and is published
  to nobody - no number, no address, nothing but a name and what was poured
  to it. BZ, 2026-12-06, asked directly: *"A buddy and a guest are
  separate"*. So a flight run carries `with` (buddy uids) AND `g` (guest
  keys) and never one list; `view/<uid>`, which a buddy reads, carries no
  guest at all. Linking the two when a guest turns up as an account is
  **offered** through `L.guestMatch` and never assumed - a buddy request may
  carry exactly three fields, the rules refuse a fourth, so a NAME is all
  there is to match on and a wrong guess hands one person's evenings to
  another. `g` IS ALWAYS A LIST, on a pour as much as on a flight: one
  bottle poured for two people is one pour both of them had.
- **A GUEST WHO BECOMES A BUDDY IS NAMED ONCE, and `L.guestsHere` is the
  one door that decides.** The link was recorded and never read for one
  build: `L.guestMatch` was its only reader, and only to avoid offering
  twice, so a linked person stood in the Guests row AND under Who was there
  - twice on the sheets and twice on the record, once in `with` and once in
  `g`. Being a buddy is strictly more, so they leave the guest list. **The
  POUR ladder deliberately keeps them**: a buddy sitting in your room still
  gets a pour out of your bottle and your own log is the only record of it,
  so it is only where the two lists stand side by side that one has to
  give. Both call sites are SCREEN code, which 9,414 assertions cannot see
  (rule 30) - the walk drives `flightGuestRow` and `flightGuests` directly
  with a linked guest and a real buddy, because a mutant that drops the
  buddy list survives the whole suite.
- **The two names come from two different people, so an exact key is not
  enough.** The host types what they call somebody; that person signs up as
  they please. `L.guestKey` makes `ren` and `ren-takeda` of "Ren" and "Ren
  Takeda" - no match, no offer, and the host is never asked, which is how
  the commonest pair there is went silently unlinked. `L.guestMatch` tries
  the exact key and then ONE loose rung, `L.guestNamePrefix`: a word prefix
  in either direction. Only a prefix, because that is the case this is - a
  first name known, a fuller name arriving - and a looser rung starts
  guessing at nicknames, so "Mo" is not evidence of "Mohammed" and a
  surname alone is not a prefix. **Two guests matching answers nothing
  rather than picking one.** Widening what is ASKED is not widening what is
  assumed: every match still goes to the host through `confirmAsk`, and a
  loose one says BOTH names (`L.guestLinkSay`), because that pair is the
  whole of what the host is judging.
- **AND THE HOST CAN SAY IT HIMSELF.** Every road to `L.guestLink` ran
  through an INCOMING buddy request, so a guest already in the list and a
  buddy already in the directory could never be joined: nothing arrives,
  nothing is offered, and the two of them stand side by side for good. The
  picker offers `This is one of my buddies` when the guest showing has no
  uid and some buddy has no guest, and `guestLinkPick` draws those buddies
  as chips. **`L.buddyUnlinked` is what decides who is on offer** - a buddy
  no guest is stamped with - because offering one who is already linked
  would hand two names to one person. It writes through `L.guestLink`, the
  same door the accept path uses, so a hand link and an offered link are
  the same stamp; `L.guestsHere` then takes them out of the Guests row with
  no further code.
- **AN INVITE CARRIES AN ID** (BZ, 2026-12-06: *"on invite should they be
  given an id#"*). A name is the most a name can prove; a token the host
  minted and handed to one person proves WHICH person. **Random, and never
  the guest key** - the key is built from the name the host typed, so a
  forwarded link would carry that name to a stranger. It lives in the
  FRAGMENT of the link, which never reaches a server or a log, and it rides
  back on the buddy request, **which is the only road there is**: `fbAccept`
  writes `shares/<host>/<asker>`, so the asker may read the host's view and
  not the reverse, and a host can read nothing of theirs at the moment they
  let them in. **So `firebase-rules.json` grew a fourth field, OPTIONAL** -
  required would refuse every installed copy that sends none, which is the
  shape of the slug cap that refused 45 writes in a day. Three checks hold
  it: the rules' cap must equal `L.INV_CAP`, the field must stay optional,
  and the cap must sit ABOVE `L.INV_LEN` rather than exactly on it.
  `rulestest.js` has four emulator cases and two mutant rule sets. **Still
  only an offer**: whoever holds the link holds the token, so the host is
  asked - the sentence says the invite came back instead of guessing at a
  name. With no strong random source there is no id and the plain invite
  goes instead, because a guessable value saying "this is the person I
  invited" is worse than none; `L.guestMatch`'s name rung stays for
  somebody who found the app on their own.
- **A catch that RETURNS another write is a fallback, not a swallow.** The
  check that fails a database write whose only act is `appLog` could not
  tell the two apart, so a write tried with a new field and retried without
  it looked silent - and that shape now exists twice, the name on a share
  and the id on a request. It excuses a returned write, and **its first
  draft read the line the `.catch(` sits on**, which in both fallbacks IS
  the original write: every such catch excused itself and a mutant that
  fired the fallback and forgot it passed. It reads one line down.
- **The papers print for everybody at the table, buddies included** (BZ,
  2026-12-06, asked directly: *"print for everybody there"*). Buddies used
  to be pickable only when the evening was LOGGED - which happens after the
  papers come out of the printer - so the papers could not name one and
  anybody at the table with an account got no sheet. `FLIGHT_WITH` holds
  them beside `FLIGHT_GUESTS`, same lifetime and same reason, and
  `flightWithRow` draws on the print screen AND the run sheet, so somebody
  ticked while printing is still ticked when the evening is logged.
  `flightGuestNames` reads both halves, which also puts a buddy's name
  under the leak guard. `confirmRun` used to build its own array of who was
  there, and that is exactly why a buddy could not be picked before the
  modal existed; it reads the one list now. `buddyName` is the single place
  that says what to call a buddy, because a chip, a sheet and the host card
  must not disagree about somebody's name.
- **NAMING A BOTTLE MAKES IT THE SEED, so the rung list cannot hold it.**
  `L.pourFor` answers with what sits at a rung's DISTANCE from the seed -
  correct, and the reason picking the bottle you went looking for took it off
  the screen with no door left to pour it. **`L.seedOwned` is that door** and
  `guestSeedTop` draws it - a card above the ladder when the seed is a bottle
  you own, matched on `L.sameBottle` rather than a key, because a seed can
  arrive from `S.catalog`, from `LIB.products` or from a lookup and those
  three key differently or not at all. **An EMPTY brand registry is worse
  than none** there: `bottleIdentity` keys the whole name as the brand when
  it cannot resolve one, so a shelf row carrying a `dist` and a seed carrying
  only a name key apart and the pair is refused. **And the app passes NO
  registry at all**: `index.html` reads `LIB.ref` in six places and sets it
  nowhere - only `admin.html` writes it - so `refBrands()` answers `null` in
  every installed copy. That is deliberate and the suite says so: at the
  lookup compare the loose behaviour is the one wanted, because an answer in
  other words is still the same bottle. **BUT A "COULD THESE BE THE SAME"
  TEST CANNOT IDENTIFY ONE BOTTLE OUT OF 356, and `L.seedOwned` asked it
  to** - it took the first owned product `L.sameBottle` did not reject, which
  with no registry was the WRONG bottle for **94 of 356** owned products:
  naming Penelope Wheated drew a card offering Avión Reposado, a tequila,
  and the bottle somebody went looking for had no door at all, which is the
  very fault the card exists to fix, one layer down. It asks in order now -
  the seed's own `k`, then its name through `L.shopNorm`, and only then the
  loose test, which must land on exactly ONE bottle or it answers nothing
  (the rule `L.guestMatch` follows for two guests of one name). **The walk
  had seeded with `guestShelf()[0]`**, the single seed for which "take the
  first" is correct, so that step was green throughout; it computes a bottle
  the loose rule gets wrong now, and the suite asserts all 356 of them
  against the real shelf. `guestSeedTop` also appends `guestRungPicker`, which is what
  keeps `renderGuest` at its allowance - the ratchet does not go up (30f). **And the PHRASE path
  was the one list on that screen pouring against nobody** - `guestTasteBox`
  called `pourNow` without the guest, silently, with the guest's name at the
  top of the screen and every other pour there carrying it. Two lists doing
  one job and only one holding the guest (rule 30d). **And the card read the
  POURABLE shelf**, so a bottle with nothing of it open got none:
  `guestSeedTop` asks `guestShelf(true)` and says the bottle is sealed and
  that pouring it is your call, while the ladder still will not offer it.
  **State the population, because the first diagnosis of this was wrong** -
  it is 0 of 356 owned products on BZ's shelf today, since all 15 of his
  sealed bottles are second bottles of something already open. What makes it
  matter is that **a photo import adds every bottle SEALED**, so a shelf
  built from a photograph is nothing but this case; the walk seals a product
  itself, because the real shelf cannot show it.
- **A filter over the whole log cannot prove what one click did.** The walk
  guard for that phrase pour counted pours carrying the guest and the
  named-bottle click five lines earlier had already logged one, so it passed
  with the bug put back - a check that could not fail. It reads the entry the
  click made, which for `pourNow` is the LAST one, since `pourNow` pushes
  while the away-pour path unshifts.
- **Taking a guest off the list STAMPS `off`; it never deletes the key.**
  `guests` is in `SYNC_MERGE` and `mergeSyncValue` ends in
  `Object.assign(local, remote)`, so a removed key comes straight back from
  the other device's copy. A value saying "not any more" merges and wins.
  The same reason `asked` is stamped rather than cleared.
- **ONE node now binds who writes and not what shape, and it is the one
  that was accepted with its eyes open.** `bz-apps/whisky/$uid` carries no
  `.validate` by decision (REVIEW.md §1.3, 2026-09-03): a shape rule on a
  node that changes with every feature would break weekly. This paper said
  that was **the only** such write; reading all 40 read and write rules on
  2026-12-10 found **three** — `$uid`, `view/$uid` and `diagnostics/$uid`.
  **`view/$uid` was bounded on 2026-12-14** (v2.10.69) and
  **`diagnostics/$uid` the same day**, each as a bounded SET of top-level
  fields with the shape inside left free, the field list read off its
  writer so it cannot go stale. Three remain unvalidated and are
  **admin-only**, which is a different risk and is the job still open:
  `shared`, `shared/stamp` and `shared/catalog` — and
  `shared/catalog/products/$key` is itself bounded, so what is loose is the
  three parents. Everything else is bounded, and the one node every
  signed-in person can read is tight — `directory/$uid` requires exactly
  `uid`, `name` and `key`, each 2 to 24 characters, with `$other: false`
  refusing a fourth field.

---

**WHAT'S POPULAR WAS REMOVED, AND THE ARITHMETIC IS WHY** (2026-12-18,
*"remove popular"*). It counted what other people keep that you do not: an
opt-in setting, a nightly job, `popular/in` and `popular/totals`, six engine
doors, a card at the foot of Shop's Plan mode and a note on a bottle page.

- **ITS FLOOR AND ITS POPULATION COULD NOT BOTH BE SATISFIED.** Nothing
  shows until three people keep a bottling, and three accounts counted -
  so every bottling that cleared the floor was on all three shelves, and
  the card could only ever say *"You already have all 8"*. Measured against
  the live totals the day it went: 3 people, 8 bottlings, every one of them
  at `shelves: 3`. The code's own comment had said this would happen; the
  database confirmed it.
- **IT WENT WITH ITS RULES, so what is stored is unreachable rather than
  deleted.** The `popular` branch is out of `firebase-rules.json`, which
  means nothing can read or write those nodes; the data itself is still
  there and is BZ's to delete when he says so.
- **AND RETIRING THE JOB TOOK BOTH MOVES** - `_superseded/2026-12-18/` here
  AND `RETIRED` in `push.py`, which is what removes the two paths from the
  repo in the same commit as the build. A file moved and not listed is a
  file the repo keeps serving.
- **THE REMOVAL FOUND THREE THINGS NOTHING ELSE WOULD HAVE.**
  `showBuddySetup` had exactly one caller left and became dead the moment
  the card went; the key-cap check's floor of three patterns was written
  when there were three, and one of them was this node's, so the floor
  follows the real count or it is a standing red; and a `rulestest.js`
  mutant pointed at a case that no longer exists - which is the shape that
  failed a gate on v2.10.66, caught here by reading every mutant's pointer
  locally rather than 280 seconds into a push.
- **AND THE FIRST POINTER CHECK WAS VACUOUS.** It looked for `catches:` and
  the mutants are positional arrays, so it reported **0 pointers** and
  "every pointer resolves" over a file holding a broken one. A check that
  finds nothing to check is not a check.

## What this app has learned the hard way

Short list, because each one cost a day. The detail is in `CHANGELOG.md`,
which is the reliable record — `BACKLOG.md` baselines at v2.0.48 and the
build is far past it, so a good deal of what it lists as open is done.

**One thing, done one way.** `L.ACTIONS` declares each fundamental user
action and the single function every screen must go through to perform it;
`consistency.js` fails any screen that invents its own. This exists because
looking a bottle up had grown five different shapes across seven places and
photographing something had three — every one correct on its own, which is
why nothing caught them. A test that drives one path at a time cannot see
two screens disagreeing.

**Never reason about data you cannot see.** The user's shelf, the deployed
build, the log, the device. Every confident claim about any of those has
been wrong. Instrument, ship, read what comes back — a build that logs its
decision per item settles in one round what inference does not settle in
six (rule 13c).

**State the population with the measurement** (rule 13d). Not "325 entries
have a proof" but "325 entries on a filled-in shelf, which is the end state
of a shelf and not the one somebody imports tomorrow". Written that way the
overreach is visible while you are writing it.

**A check that cannot fail is not a check.** Break the thing on purpose and
watch it go red before trusting a guard. Several have been green for the
wrong reason: one was satisfied by a word appearing inside the sentence
that *forbade* it; another excused every caller because the excuse pattern
matched the thing being tested.

**AND A GEOMETRY CHECK HAS THREE MORE WAYS TO BE GREEN FOR NOTHING**, all
three found in the Venn overlap guard on 2026-12-06 after BZ photographed
two names sitting on their own arcs:

- **It can be true only of the fixture.** Whether a name touches its circle
  depends on how LONG the name is, and the walk's buddies are Nik and
  Tyson. Measure an invariant no fixture can satisfy by accident - every
  name wholly above the highest point of every circle or wholly below the
  lowest - rather than "do these two overlap".
- **`getBBox()` answers a box of ZEROS inside a screen that is not `on`.**
  The step that drives the buddies tab never arrives at it, so three names
  of no height compared equal and everything cleared. `show(name)` only
  moves the `on` class and does not redraw, so a guard may show the screen,
  measure, and put it back. **Refuse a box of no height out loud.**
- **AND A PANEL BEHIND A CLOSED TAB MEASURES THE SAME WAY** (2026-12-07).
  `getBoundingClientRect` answers zeros for anything inside a
  `display:none` panel, so every hidden card in `shots.js` fell into one
  bucket at 0px and the gutter check read two gutters on a screen drawing
  one. The type count had the subtler half: it DID skip
  `display === 'none'`, but only for the node itself - **a child of a
  hidden panel computes its own display**, so every word behind a closed tab
  had been counted as type a reader meets, on every screen, for as long as
  the check existed. `getClientRects().length` is the test, and it is the
  one the tap-target scan had been using all along. **A panel behind a tab
  is measured by nothing unless it is named in `SCREENS`**: moving the 1-5
  rungs behind a tab would have taken them out of every phone measurement
  in the file, which is why `SHELF_TABS`' second half is its own row there.
**AND A COLOUR CHECK CAN BE BLIND TO EVERYTHING OVER ARTWORK**, which is
how the one check in this project that reads colour went years without
measuring a gradient (2026-12-10). `stopsOf` applied x1 to `color(srgb ...)`,
which carries 0-1 floats, and x255 to `rgb()`, which carries 0-255 bytes -
the exact opposite of its own comment, which had been right all along. The
shelf's wood board, `rgb(107, 75, 42)`, resolved to
`[27285, 19125, 10710]`: a ground 255x too bright, whose relative luminance
pins at 1, so **every dark mark and every dark word sitting on a gradient
cleared any ratio ever asked of it.** `groundFor` opens a gradient with that
reader, so it blinded the TEXT walk as much as the new mark check. Two real
AA failures on the book spines, both older than the repaint, were sitting
behind it.

- **THREE MUTANTS PASSING IN A ROW IS THE FINDING.** Each was read as a bad
  mutant and the third one was - a near-white spine against a dark board IS
  visible. The first two were the parser. A mutant that does not fire is
  either wrong or standing on a bug, and deciding which costs less than
  trusting the green.
- **`fill` ON AN HTML ELEMENT IS NOT ABSENT, it is `rgb(0, 0, 0)`** - the
  property's initial value. A fallback chain ending in `cs.fill` therefore
  never falls through: seventeen transparent book spines measured as black
  against pale paper, 21:1, and were reported as PASSING on every screen.
  Read `fill` only where `el.ownerSVGElement` says it means something.
- **A GRADIENT WITH A TRANSPARENT REGION IS NOT THE WHOLE GROUND.** The books
  row paints a board 5px tall at the foot of a 170px row and is transparent
  for the other 165, so its one opaque stop made the whole row read as wood -
  and every spine was judged against the plank it stands ON rather than the
  card BEHIND it, failing six at 1.18:1. What a mark must be told apart from
  is what sits behind it.
- **AND DECORATION CANNOT BE TOLD FROM MEANING BY READING PAINT.** A spine is
  a gradient with a near-white gloss band and a near-black fore-edge, so "any
  stop clears 3:1" can never fail it. The mark declares the colour that
  carries its meaning, `data-ink-color`, from the same expression that paints
  it - so the claim and the paint cannot drift apart.

- **ONE TOKEN WAS DRAWING BOTH A HAIRLINE AND A CONTROL'S SHAPE.** `--line`
is right for a divider, where faint is the point, and far too faint for the
edge of a card or a button - 1.59:1 by day and **1.27:1 at night**, against
the 3:1 WCAG 1.4.11 asks of a control. A row of toggles, the spin filters
and the four "what are you doing" frames all came out as smudges on a
phone. The same fault `--ink-deep` had, and again only a second theme made
it visible. `--edge` is the boundary and `--line` stays the hairline; 27
whole borders moved. **Solved against the ground that BINDS** - the paper
by day, since a card sits on it, and the card at night: 3.82/3.15 and
3.17/3.54.

**AND THE CONTRAST WALK SKIPPED EVERY ONE-CHARACTER LABEL.** `txt.length <
2` passed over `+`, `-`, the reset glyph, the gear and a star. The map's
zoom buttons were **1.14:1, white on white, for as long as the dark theme
has existed**: the button hard-codes a light ground on purpose, because the
map is a light illustration in both themes, and its glyph was `--ink-deep`,
which FLIPS. Ink flips at night and chrome does not, so the glyph is
`--ink-ground`. One character is still a word somebody has to read.

**THE MASTHEAD HELD TWO CONTROLS WITH ONE DESTINATION.** A 44px status dot
beside a 44px gear, both opening Settings, one of them a light that had to
be explained. The gear carries the status now - and it says it in words in
the title and the aria-label, because colour alone fails 1.4.1 and because
"saved in this browser only" was never going to fit in a dot. It took four
hard-coded hexes with it: the ratchet came down 104 to 97.

**THE MAP'S PLACE LIST WAS TEN TYPED PLACES.** The world, the US, Kentucky,
Bardstown, Tennessee, Scotland, Islay, Speyside, Ireland, Midleton - a
world beside two towns beside two countries, and no connection to any
shelf. Somebody owning nothing from Bardstown still got Bardstown; eight
Colorado bottles got nowhere to go. **The names are canon and the geometry
is derived**: countries from `countryPos`, US states from `stateOf`, Scotch
regions from `L.SCOTCH_REGIONS`, and a place is framed by the box its own
pins make or by the canon polygon where there is one. Nothing in
`L.mapPlaces` is a coordinate somebody typed. **And it nests** - eight
countries plus fifteen states plus six regions is a row nobody reads, so a
country opens its own places.

- **A POLYGON THAT PLACES NOTHING IS NOT A POLYGON.** The canon carries
  District of Columbia as an EMPTY array, which is truthy - so the state
  holding three of his bottles took the polygon road, got no box, and
  dropped off the row entirely.
- **EVERY PIN DREW ITS NAME AND NOTHING ASKED WHETHER TWO LANDED TOGETHER.**
  Scotland at distillery zoom was a pile - Bunnahabhain over Bruichladdich
  over Bowmore. `L.labelPick` keeps the biggest pin's name and measures from
  the CHARACTER COUNT rather than `getBBox`: this runs on every frame of a
  pinch, and it keeps the decision in the engine, where a box of zeros on a
  hidden screen cannot make it vacuous.
- **AND THE SHADED LAND WAS DEAD GROUND.** US states have been shaded and
  clickable all along, and at world zoom the United States is most of the
  map with a dot on it - tapping the country did nothing. `L.nearestPin`
  answers which pin a tap meant, within `L.LAND_TAP` of the view, so the
  ocean stays dead. **The drag test is in SCREEN PIXELS**: during a pan the
  view moves with the finger, so the map coordinate under the pointer barely
  changes - which is why panning works, and why a drag measured that way
  reads as no travel and every pan would have opened a country.

**COOPER'S CONVERSATION WAS KEPT BY NOTHING.** `L.guideThread` has capped it
at forty turns since it was written, under a comment saying it survives "a
redraw, a reload, coming back tomorrow" - and `guide` was never added to
`KEYS`, so every word died with the page. The cap was trimming a transcript
with nowhere to go. It is local and not synced: a thread is forty turns of
prose, `SYNC_KEYS` pushes on every save, and a conversation belongs to the
moment and the device rather than to the shelf. `privacy.html` says so now.

- **A STORED `null` IS NOT A SHAPE, AND `typeof null` IS `'object'`** - so a
  stored null passed every test in `load()` and replaced an object default
  with nothing, leaving the next reader to throw on a field of it. That is a
  hole under every key, not just this one. **The suite cannot see `load()`**
  (rule 30), so the walk is the only thing that can check it, and a mutant
  proves it does.
- **AND A KEPT CONVERSATION NEEDS A WAY TO PUT IT DOWN**, or it is the one
  thing in the app nobody can undo. **Start a new conversation** draws only
  once you have said something - `L.guideCanClear`, because Cooper opens
  every empty thread himself and offering to clear a greeting is offering
  nothing - and it asks first, since the device is the only place the words
  are. The walk drives the real chip rather than the function: a named
  control is a thing somebody presses, and a mutant that clears without
  asking and one that offers on an untouched thread both go red.
- **`L.guideFresh` IS THE ONE DOOR** to an empty conversation. The shape was
  about to be written in three places - the state's default, the screen's
  first draw and the walk's reset, which it already was, ten times.

**AND THE JOIN-ME BUTTON COUNTED A DIFFERENT ROOM FROM THE VENN ABOVE IT.**
The Venn is drawn for the buddies switched ON; the button is drawn for
everyone whose shelf has landed. So a screen read **33** in the centre of a
diagram and **1 to choose from** directly beneath it - both true, and
together a mistake. The room panel's own comment says this of the region
cells it already removed for it: *"the reader is right every time: it is
the screen's job to be unambiguous"*. `L.joinMeSay` names the room.

**AND NAMING THE ROOM WAS ONLY HALF A FIX** (2026-12-11, *"this bottom
button still makes no sense to me - given a selection, why not the venn
result?"*). The Venn is drawn for the buddies switched ON; Join me for a pour
counted everyone whose shelf had landed - so a screen read **33** in the
middle of a diagram and **"1 that all 6 of you own"** directly beneath it.
`L.joinMeSay` made that sentence honest and left the button answering a
different question from the picture above it, which is the half that mattered.

- **A SELECTION IS AN ANSWER TO "WHO IS HERE".** `roomNow` is the one door:
  the buddies picked, or everyone who has shared when none are - which keeps
  the whole-group pour reachable, since that is what the button has always
  offered. `groupOn` is the one spelling of "switched on", because both
  panels were asking it and the room panel's own comment admitted the gap
  (*"The room below still asks only the shelves that have landed"*).
- **AND THE CENTRE CELL IS NAMED SO THE TWO CAN BE CHECKED AGAINST EACH
  OTHER.** `.vall` on the region everybody holds, which is exactly what the
  button offers. The walk measures the AGREEMENT - the centre against the
  button - rather than either number, because either on its own is satisfied
  by whatever the fixture happens to produce. **No check here could see this
  one**: both panels were right about what they asked, and nothing asked
  whether they were asking the same thing - which is the fault `agree.js`
  exists for one floor down.
- **AND THE CHECK TOOK THREE MUTANTS TO BECOME REAL**, which is this file's
  own rule about a mutant that will not fire. Each run put the old behaviour
  back and each passed. **The fixture was the fault, three different ways**:
  every buddy shelf here is built from made-up keys, so the room's
  intersection with the real shelf is empty whichever room is counted;
  `shelfSetOf` keys a full entry as `id:<identity>` and a thin one as
  `lib:<slug>`, so a buddy holding a bottle spelled the same way still meets
  0 of my 335 and only the REAL product object meets 1; and the switches are
  **alphabetical**, so the step clicks Dave and Eli, not the Tyson the bottle
  had been given to. Diagnosed in three `probe.js` boots rather than three
  more four-minute walks, which is what that file is for.

**THE CHOOSING AND THE ANSWER WERE STACKED, SO ONE SCROLLED AWAY FROM THE
OTHER** (2026-12-18, *"could we put the venn next to the right, tightening up
the page?"*). The group card drew its switches, then `vennSvg` appended a
SECOND card under it - so on a desktop a reader pressed a switch and had to
scroll past the list to see what it did.

- **ONE CARD WITH TWO COLUMNS, which is also what keeps the screen's single
  gutter.** Two cards side by side is two left edges, and the check that
  fails a screen drawing more than one gutter is right to refuse it. So
  `vennSvg` takes the wrapper's CLASS - one door with one option rather than
  a second builder (30d) - and the group card puts the switches in
  `.commonpick` and the diagram in `.commonvenn` inside itself. A `.sheet`
  within a `.sheet` is a card inside a card, which is the mutant.
- **THE DIAGRAM KEEPS ITS OWN 340px RATHER THAN A SHARE OF THE ROW.** That
  is what sent the FIRST attempt at this back: squeezed into a column it
  shrank to press targets of **41.7px** against the 44 floor. Measured
  after: the lens is **73x136** at 1100 and **69x129** on a phone. A column
  given `flex:1 1 0` was tried as the mutant and barely moved it - with both
  columns growing the diagram still landed at 335px - so the mutant that
  proves the floor narrows the column outright.
- **AND ON A CIRCLE THERE IS NOTHING TO SIT BESIDE.** Being in a circle is
  the switch, so no switches are drawn - and an empty left column still
  takes its 280px and pushes the diagram to the right of a blank half card.
  The row drops the column when it is empty and the diagram's auto margins
  centre it, which resolves to nothing when the column is there to grow into
  the free space, so one rule serves both tabs.
- **AND NEITHER FIXTURE DREW THAT CARD WITH BOTH ITS HALVES.** `circles`
  leaves `BUD.group` empty, so `groupOn` answers nobody and the card draws
  its "switch somebody on" line instead of a diagram; `circleopen` draws the
  diagram and, being a circle, no switches. So the two-column shape - the
  one this build is about - was measured by nothing, and its targets are
  exactly what had gone wrong before. `common` is its own `SCREENS` row with
  shelves that OVERLAP, because a region holding nothing gets no hit shape,
  and 529 layout checks became **546**. The fixture asserts the two columns
  per width, since a rule that never applies looks identical to one that
  does on the pass that cannot see it.

**POURING ONE OF YOUR OWN AND POURING OUT ARE TWO THINGS, AND THREE
RECORDERS WROTE THEM** (2026-12-18, *"we need to test every POUR button and
make sure they work the same way, I don't think they do"*, then *"ALL pour
buttons"*, *"Check every page"*). He was right. Driven on every screen with
two people in the room: every control saying **Pour** or **Pour it** - a
shelf row, a bottle page, a history row, Home's history, three lineup rows -
opened the who-was-this-for sheet and wrote nothing until it was answered.
The Out screen's **Log it** wrote at once, named nobody, reached no account
and offered no way back.

- **IT BUILT ITS OWN POUR.** `renderAway` called `L.awayPour` and pushed
  straight into `S.history`, so `pourAway` - the door written to carry the
  room, share the evening and give it an Undo - was reachable only as a
  FALLBACK from `pourNow` when a key had gone. The paper entry saying *"an
  away pour reaches them too"* was true of a door the actual Out screen
  never called.
- **ONE GATE, TWO RECORDERS.** `pourAsking` takes `away`, so the sheet is
  the same sheet and only the door at the end of it differs (30d). The rule
  it was breaking is this app's own: a pour elsewhere ASKS, because pouring
  one for yourself while two people sit in the next room is ordinary, and a
  pour written onto somebody else's record cannot be seen by them to be
  corrected.
- **AND `const go` SHADOWED `const go`.** The gate's own button is called
  `go`, so the recorder named `go` out in the function body was shadowed
  inside the openModal callback and the handler called a DOM node as a
  function - **every pour in the app died on "Something went wrong"**. It
  survived `lint.js` and all 188 wiring checks, and was found only because
  the new pass ANSWERS the sheet rather than stopping at "it asked". A check
  that stops at the question cannot see the answer.
- **AN EVENING OUT IS ONE RECORD, NOT ONE PER GLASS.** `L.tastingRecord`
  already takes a list, so three drams at one bar reach a buddy as one
  evening - the shape a flight run has always shared - and `undoPour` takes
  one entry or several, because the toast offers Undo once.
- **ALWAYS THE RATING AND THE NOTE, FOR AN INDIVIDUAL POUR** (*"Always ask
  for rating and note when an individual pour. Let a flight work
  naturally."*). The sheet asked once per bottle and offered a note
  INSTEAD of a rating, so the commonest answer - a rung and a line - could
  not be given at all, and a second evening with the same bottle was never
  asked about. One sheet now asks both, every time, and `L.pourNoteJoin`
  adds to what is there rather than replacing it, the rule `L.noteMerge`
  already holds for a tasting note.
- **AND A FLIGHT IS NOT AN INDIVIDUAL POUR.** A run writes a glass per
  bottling, so a verdict sheet over each would stop the evening being one -
  and every glass goes through the same recorder, so nothing but a rule
  keeps the sheet off them. `consistency.js` holds it, 178 checks to 179.
  The lineup keeps its own guess and its own per-slot note for the same
  reason.
- **A NOTE GOES WHERE THE THING IT IS ABOUT LIVES**: on the bottle for one
  of yours, where `L.notesFor` reads it back as yours, and on the glass for
  a pour out, which is the only thing that exists.
- **AND HOME'S HISTORY WAS DRAWN BY NOTHING.** The sealed shelf files carry
  391 bottles and NO history, so Home's recent block - and the Pour on its
  rows, which is one of the two he named - had never been drawn by any pass
  in this project. Its own `SCREENS` row with a `poured` setup, and it came
  back with two faults nobody had seen: a THIRD FACE on the screen (the
  taste-shape fold reuses the diagnostics row, whose value is monospace),
  taking Home to eight type settings against a cap of seven; and the
  write-it-up-again mark at 14px against the 20px floor, a text glyph where
  the padlock, the circled + and the History chip had each already been
  redrawn. 546 layout checks became 563.
- **AND THE LOG SCREEN WAS EMPTY TOO.** Seeding Home's history gave the log
  list rows for the first time - `sameness.json` recorded a list it had
  never seen, `hcols on log`, offering drop+pour+rate. Two screens measured
  against an empty fixture, found by one setup.
- **AND `pours.js` IS THE CHECK**, run on every build. Four wrong versions
  before it was real, each one green for a different wrong reason: the modal
  host is one persistent node, so "is a sheet open" answered yes to whatever
  the last step left standing and all nineteen controls looked like they
  asked; an empty form made every Log it write nothing and look like it
  behaved; the pour tab's panels stay in the DOM when hidden, so one Out-tab
  button appeared as six different controls on six screens; and a guessed
  class name for the rung row reported every pour as asking for no rating.
  A control whose sheet it cannot answer is reported NOT GRADED rather than
  counted among the ones that behaved, and a run driving fewer than four
  controls all the way to a pour says it proved nothing.
- **COOPER IS LEFT AS HE IS** (*"Leave him for now"*). His pour passes no
  room, so a glass poured in his thread names nobody even with people in
  the room. Known and deliberate.

**AND BEER WAS FILED UNDER SPIRIT, SO TWO STOUT CASKS COUNTED AS NEITHER**
(2026-12-19, *"dont i have jameson stout cask?"*, then *"fix the beer/ale
table and make sure every spoke on that chart behaves the same"*). He does
not own a Jameson Caskmates - it is in no catalogue here - but he owns
**Nelson Brothers Black Brier** (`Imperial Stout cask`) and **VDC Goose
Island Bourbon County Stout Cask Finish** (`Beer/Stout`), and the question
found three faults.

- **TWO TABLES ANSWER "WHAT WAS IN THE CASK" AND ONLY ONE KNOWS ABOUT
  BEER.** `L.CASK_FILL` is the SWA's four fills - new oak, wine, beer/ale,
  spirits - and it is what the Cask spoke's rungs ARE. `L.WOOD_FAMILIES` is
  a finer table whose names are sherry, fortified, table, brandy, spirit and
  oak: it had **no beer family at all**, and `beer` and `beer/stout` sat in
  **spirit**. So `L.woodFamily('stout')` was null, `'ale'`, `'ipa'` and
  `'porter'` were null, and `'beer'` was a spirit.
- **THE MATCHER ASKED THE WRONG ONE OF THE TWO.** `L.gapFills` compared a
  `WOOD_FAMILIES` name against a rung called `beer/ale`, which that table can
  never say - so the Cask spoke could not be filled by any bottle in the
  world, the same silence the Oak spoke had for want of a branch. It asks
  `L.fillsOf`, the door the spoke itself counts with.
- **AND THE IF-CHAIN ENDED IN `return false`, which is where the silence
  came from.** `L.GAP_MATCH` is keyed by spoke, so a spoke nobody wrote a
  matcher for is a MISSING KEY rather than a confident no, and
  `consistency.js` holds the table to `L.SHELF_AXES` in both directions -
  a matcher for a spoke that is gone is as wrong as a spoke with no
  matcher. **Finishes and Flavor had no branch either** and now answer
  through `L.FINISH_TIERS`/`L.finishDepth` and `L.flavorsOf`. All nine
  spokes measured afterwards: Categories 7, Regions 2, Oak 5, Age 10, Cask
  0, and the four with no gap at all mark no rung.
- **CASK IS STILL 0 AND THAT IS NOW AN HONEST ANSWER**: the catalogue holds
  exactly two beer-cask bottlings and he owns both. The spoke reads 1
  because the Goose Island is `gone`, which is correct.
- **AND "NOT CONFIRMED" TOLD HIM NOTHING** (*"what does NOT CONFIRMED
  actually tell me?"*). It is about AVAILABILITY and nothing else - the
  service did not say whether a shop stocks it - and unlike `hunt` and
  `allocated` it opened no search, so it named a gap and offered nothing.
  Everything but a shelf bottle is worth a search now. **And the library
  rows shipped the day before made it a lie**: a row out of his own
  catalogue has no availability because nobody asked a shop, so it says
  `from the library` instead. **The class is written out rather than
  assembled**, because a class built by concatenation is invisible to the
  check that fails a rule nothing emits.

**THE CHART SAID BUY THIS AND THE LIBRARY HELD THE ANSWER ALL ALONG**
(2026-12-19, *"there is a world of whiskey and we should not just say none
available - what bottles are we searching?"*, then *"we should always
leverage the library before we go to the web"*). Four of his nine spokes
marked a rung BUY THIS and then printed **"Nothing came back this time"** -
single grain, Australia, mizunara, beer cask. His own catalogue held 7
single grains, 5 Australians, 7 mizunaras and 10 bottles at the 25-year
rung, none of them owned. **Haig Club Single Grain Scotch Whisky was sitting
in the library while the screen said nothing existed.**

- **NOTHING ASKED THE LIBRARY. The gap went straight to the web**, which is
  a lookup spent on a question his own data answers for free. `L.gapFillers`
  asks it first and `L.gapPlan` decides whether the service is asked at all;
  measured, that is 2 gaps of 5 rather than 5.
- **AND THE MATCHER COULD NOT SEE THEM WHEN IT WAS ASKED.** `L.shopNorm`
  drops "single", "scotch" and "whisky" as noise, so *Haig Club Single Grain
  Scotch Whisky* normalises to **"haig club grain"** and a two-word rung
  named "single grain" could never match a name. Its `sub` is `scotch`, so
  the equality test missed too. The raw name is read beside the normalised
  one and Categories went **0 to 7**.
- **THE OAK SPOKE HAD NO MATCHER BRANCH AT ALL.** `species` fell through to
  `return false`, so every bottle on earth answered no to "would this fill
  your mizunara gap" and that axis could not be filled by anything. Through
  `L.speciesOf`, the door the chart counts the spoke with, so the two agree:
  **0 to 5**.
- **A VERDICT HAS TO BE FULFILLABLE** (*"we need to make sure that a Buy
  This verdict is fulfillable... then we find the bottles to fill the
  gap"*). `L.gapToMark` walks `L.GAP_WALK` rungs down `L.gapLadder` and
  marks the first one something can fill; an axis that can fill nothing is
  marked nowhere. **NOT ASKED YET IS NOT NO** - `known` answers null and the
  rung keeps the mark, because withholding every recommendation until a
  lookup lands leaves a cold start with none.
- **THE FIVE ARE RANKED TOGETHER AND CAPPED** (*"B with a cap - show 5
  options and then if they want a web search for more, let them punch out to
  a browser like Find It"*). `L.gapRank` is the one comparator both the
  library pass and the merged list sort by: what it closes, then why you
  would buy it, then price. One bottle is one row whichever found it, matched
  on `L.shopNorm`.
- **AND THE TWO MARKS ARE HIS** (*"if a bottle covers more than one gap, I'd
  think a smart system would highlight that and if it sits on a buddies
  shelf"*). `L.axisEffects` returns every gap a bottle counts toward - the
  list was computed and thrown away by `L.axisEffect`, which answered the
  best one - and the buddy half rides `L.buddiesWith`, shipped the same day.
  **A buddy owning it is a fact ranked neither way**, which is what the shop
  card already does with it.
- **THE SERVICE WAS TALKING ITSELF OUT OF REAL ANSWERS.** Nothing in the
  prompt told it to USE the web search tool it is given; the category
  constraint was a bare `It MUST be single grain.` sitting beside the
  distillery rule that licenses an empty answer, where the region rule had
  been fixed long ago with *"an empty list here means you did not look"*;
  and rule 5b told it an unsourced bottle **"will be dropped"**, which is
  false - `L.parseCandidates` keeps it and marks it unconfirmed. Plus two
  rules numbered 2b and five web searches sharing a 2,000-token budget with
  the answer. `GS_BUILD` 2.6.20.
- **BOTH ORDERINGS ARE SCREEN CODE AND NO ASSERTION REACHES THEM**, the
  seventh build running: dropping either call site restores the whole fault
  with 10,264 assertions green. `consistency.js` holds all four claims and
  the mutants report in the fault's own words.
- **AND MY OWN PROBE REPORTED THE APP BROKEN TWICE.** `L.axisEffect` returns
  `gap` as a STRING and the probe read `e.gap.name`, so it answered 0 fills
  for everything and read as a dead matcher; then the real matcher really
  did answer 0, for a different reason. A step that reports its own driving
  as the app's fault is this file's oldest lesson about a harness, met twice
  in one measurement.

**A BOTTLE ON A BUDDY'S SHELF IS A FACT NOTHING BUT THE VENN COULD SEE**
(2026-12-19, *"And would being on a buddy's shelf be another fact for
tasting or shopping decisions?"*). The shelves people share sat in
`SHARED.shelves` and no decision read them.

- **IT IS NOT `popular`, WHICH DIED ON ARITHMETIC.** That counted every
  account, needed an opt-in, a nightly job and two database nodes, and with
  three accounts everything clearing its floor of three was on all three
  shelves. This reads shelves you can ALREADY read: no node, no job, no
  opt-in, no floor. One buddy owning a bottle is a fact, not a statistic.
- **IT POINTS OPPOSITE WAYS AND ONLY ONE OF THEM IS WORTH ACTING ON.** In a
  shop it argues for WAITING - you can try theirs before spending on your
  own, which is this app's *"worth a pour, not a bottle"* said about
  somebody else's bottle. At a bar it is far weaker: a bottle a buddy owns
  is one you could be poured some evening, which is too thin to move a
  ranking with. So it is a FACT on the card in both places and a term in
  neither arithmetic - `L.buyReasons` does not count it, and the bar's
  novelty is untouched.
- **MATCHED BY NAME, NOT BY KEY.** `L.shelfSet` keys a full catalogue entry
  one way and a thin one another - the fault that made a buddy's bottle
  meet nought of 335 - and a bottle read off a shop shelf is a NAME with no
  product behind it at all. `L.shopNorm` is the door the catalogue join
  already uses for exactly this.
- **AND THE CALL SITE IS WHERE NO ASSERTION REACHES**, the sixth build
  running: only a screen holds the shelves, so dropping one line puts the
  fact back out of reach with every assertion green. `consistency.js` holds
  it and the mutant reports it in the fault's own words.

**THE POLICY SAID FOUR THINGS LEAVE ON PURPOSE AND A FIFTH LEFT ON ITS OWN**
(2026-12-19, *"Do we need a data use policy for users to accept? We can use
general bottle data but never disclose or sell link to person"*). The rule
he describes is already true of the code; the paper is where it was wrong.

- **MEASURED ON THE REAL LIBRARY BEFORE ANYTHING WAS WRITTEN.** 808
  entries, and the only person-link published is the string `BZ` on **52**
  of them - his own name, which he put there. No uid, no other name, and
  `mine` is a flag on 3. The uid link lives in `contrib/<uid>`, readable by
  its owner and an admin, which is what lets an offer be taken back. So
  "general bottle data yes, a link to a person never" is a description of
  the code and not a promise about it.
- **AND `privacy.html` DID NOT MENTION THE SHARED LIBRARY AT ALL.** Its
  "Who else can see it" section listed FOUR things and said *"each one is
  something you do on purpose"* - and `offerWhatTheLibraryLacks` has sent
  offers on its own since 2026-12-10. The sentence stopped being true the
  day the badge came off Home. It is five things now, and the fifth says in
  its own words that the app does it without asking.
- **THE ACCEPTANCE IS AT THE SIGN-IN, BECAUSE THAT IS WHERE ANYTHING FIRST
  LEAVES.** Nothing in this app goes anywhere while the shelf is in one
  browser: no shelf, no offer, no share. `fbSignIn` is the one door both
  sign-in buttons already went through, so the gate has one place to be -
  and somebody who never signs in is never asked, which is the honest
  shape.
- **THE VERSION IS THE WHOLE POINT.** An acceptance with no version is a
  record that somebody once agreed to something nobody can name, so
  `L.TERMS_VERSION` moves when what the app does with data changes and
  everybody is asked again. `L.termsOk` reads a missing or older version as
  not accepted and a LATER one as accepted - a device that has seen a newer
  policy is not somebody to downgrade.
- **AND THE MERGE CAN ONLY EVER ASK AGAIN.** `terms` is a map in
  `SYNC_KEYS`, so the plain merge would pair one device's version with the
  other's date and could lower an acceptance already given. `L.termsMerge`
  takes the higher version WHOLE. The dangerous direction cannot happen: a
  version is only ever written by the sheet somebody pressed, so no merge
  can manufacture an acceptance that was never given.
- **THE SHEET IS SHORT ON PURPOSE.** Three headed lines - your shelf is
  yours, bottle facts are shared and you are not, you can take it all back -
  and the policy one tap away. Nobody reads a wall of text in a sheet, and
  a sheet nobody reads is an acceptance that means nothing.
- **AND IT WAS MEASURED BY NOTHING UNTIL IT WAS IN `MODALS`**, which is this
  file's oldest lesson about a sheet. Added there it came back with the
  fault worth having: **the link to the policy was under 44px** - the one
  control a store reviewer opens, and the same 2.5.8 case `privacy.html`'s
  own back link taught, a link standing alone rather than set in a
  sentence. It is a CLASS, not an inline style, because an inline style is
  invisible to every check in this project.
- **AND THE RISK THE GATE INTRODUCES IS THE ONE `ios.js` ALREADY WATCHED.**
  WebKit refuses a popup that is not opened in a tap, and a sheet standing
  between the press and the popup is exactly how that gets broken. The step
  drove one press and read the log; it drives the whole journey now - press,
  accept, and the popup line must still appear - so the check proves the
  gate AND the thing the gate could have broken. Four branches, and the
  mutant that removes the gate reports *"the sign-in went straight through
  with nothing accepted"*.

**THE SHOP SCREEN GAVE BACK-BAR ADVICE, IN A STORE** (2026-12-19, *"Wrong
Shop advice"*, then *"Correct for Out/Taste"*). One photographed-shelf card
is drawn on Shop, where the only thing you can do with a bottle is buy it,
and on Out and Taste, where the only thing you can do is pour one - and it
was written for the bar. A store shelf came back **IF YOU POUR ONE** over
*"the best reason to have it here rather than buy a bottle of it"*: advice
for a thing you cannot do there.

- **THE WORDS WERE THE SMALL HALF.** `L.wouldILike` is bar-shaped on
  purpose - its own comment says *"NOVELTY IS THE VIRTUE AT A BAR, and the
  shop's reasoning is upside down here"* - so the ranking put LEAST like
  your shelf first and the verdicts read *order it* and *worth a pour, not a
  bottle*. In a shop every one of those is backwards.
- **AND THE ROWS UNDER IT WERE DEAD CONTROLS.** Each one writes the name
  into the Out screen's pour box, which `renderShop` has not got, so all
  twelve returned silently - under a sentence reading *"Tap one to put it in
  the pour below."* A control that does nothing beneath an instruction to
  use it. They go to the Shop box now, through `shopConsider`.
- **`L.READ_WHERE` IS THE PLACE AND `L.readWhere` THE ONE DOOR THAT READS
  IT** - the heading, whether it is a shop, and where a tapped row goes. A
  caller that says nothing still gets the bar, which is right for the two
  screens that said nothing before this and wrong for one that forgets, so
  `consistency.js` holds both call sites by name: dropping the argument
  restores the whole fault silently and reds that check in the fault's own
  words.
- **A SHOP IS NOT A BAR TURNED ROUND, it is the app's ORDINARY reasoning.**
  `L.judgeListing` is the door every other shop surface already asks, so the
  verdict, the words and the order are that door's answer rather than a
  second opinion about buying (30d).
- **AND THE REASONS TO BUY ARE SEVERAL, EACH AN EXISTING DOOR** (*"Not
  having is one reason to buy"*, *"Likely to like is also a reason"*, *"As
  is house you know, on your wish list or makes a flight."*). `L.buyReasons`
  reads `L.fitTwoWays` - which already answers a house you know, ground you
  do not cover, a flight it completes and a comparison it makes possible -
  plus the palate and `L.onWishlist`. **IT COUNTS RATHER THAN WEIGHS**,
  because the weights would be invented: nothing here says a flight is worth
  two wishlists. A bottle answering three is a better buy than one answering
  one, which is as much as can honestly be claimed.
- **RARITY AND COST ARE REASONS AND ARE NOT IN IT** (*"Rarity and cost also
  play in but we don't have the right canon yet"*). A reason that fires for
  some bottles and is silent for the rest ranks the shelf by what is
  recorded rather than by what is true. They join when there is canon.
- **`readPick` NEVER PASSED FLIGHTS**, so *"it completes a flight"* could
  not have been a reason there however the ranking was written - a fact the
  app cannot read is not a fact it can act on.
- **AND THE FLOOR HAD TO ASK THE PLACE'S OWN QUESTION.** At a bar nothing
  above *worth trying* is a recommendation. In a shop an *unknown* verdict
  usually means the CATALOGUE knows nothing about the bottle, not that the
  shelf has no use for it: measured on a photographed store shelf, **7 of 8
  bottles scored 0 with no taste on record**. Leaving the bar's floor in
  place made the card vanish entirely - so a bottle answering one reason is
  worth naming, and one answering none and scoring nothing is not.
- **TWO TASTE DOORS DISAGREED ON ONE CARD.** The first run printed *"Nothing
  known about how this one tastes"* directly above *"it reads like what you
  go back to"*, because `fitTwoWays` works out a taste of its own and the
  card's sentence comes from `judgeListing`'s. The score the card is about
  to print is handed in instead (30d). `L.judgeListing`'s own sentence went
  the same way: beside the counted reasons it was a second answer to one
  question, and read *"No house, wood or style you drink points at it."*
  above *"Why: it makes a comparison possible."*
- **AND THE WORD IS BOTTLEPRINT** (2026-12-19, *"We should use the word
  Bottleprint in place of fingerprint"*). Measured before touching anything:
  of 40 uses in the app the reader meets **three** - the App use term, its
  definition and the fold on Home. The rest are engine door names
  (`L.shelfFingerprint`, `L.fingerprintPicks`) and comments, and renaming
  those is risk for nothing.

**PRESS POUR, CLOSE THE WINDOW, AND THE POUR STOOD ANYWAY** (2026-12-18,
*"If I press pour but then X the window it still logs"*, then *"And skip
means what?"*, *"If you press pour, log and cancel are the two options"*,
*"Ratings and notes are optional"*). Measured before anything was changed:
with nobody in the room, Pour wrote the glass at once and THEN opened the
verdict sheet - so the sheet read as a gate in front of something already
done, and every way out of it but Save kept the pour.

- **THE SHEET HAD FOUR WAYS OUT AND TWO OF THEM WERE THE SAME.** Save, a
  full-tasting-note button, Skip, and the X. Skip closed the sheet keeping
  the pour, which is exactly what the X does; and nothing there meant no.
  **Log and Cancel, and only those two**, which is the whole answer: Log
  keeps the glass, Cancel takes it back, and the X is the same road as
  Cancel rather than a third behaviour.
- **AND A MODAL HAD NO WAY TO HEAR THAT IT WAS LEFT.** Every road out but a
  sheet's own buttons - the X, Escape, the back gesture - ran nothing, so
  there was no mechanism for "no" to be built on. `openModal` takes a third
  argument now and `closeModal` runs it, taken and cleared before anything
  else so a handler that opens a second sheet cannot arm itself against
  that one; Log clears it, which is what makes closing afterwards harmless.
- **THE POUR IS STILL WRITTEN FIRST, because pouring is one tap by design**
  - an empty room pours without being asked anything, which is the whole
  reason `pourNow` has the shape it does - so Cancel is a real undo through
  the door the toast already offered, and `pourAway` hands over the WHOLE
  EVENING rather than one glass of several.
- **AND THE RATING GOES BACK WITH IT.** The rungs write as they are
  pressed, so a 4 given and then cancelled would otherwise sit on a bottle
  whose pour no longer exists. **Through `clearScore`**, the one door that
  takes a score back (30d), which stamps rather than deletes because
  `scores` is in `SYNC_MERGE`. Spelling the clear out here was written and
  reverted: `L.scoreClear` answers null for a key holding no score and
  assigning that to `S.scores` empties every score in the app. **That is
  unreachable from here** - pressing the marked rung passes null back and
  leaves `rung` null - so the mutant for it does not fire, which is worth
  recording rather than leaving as a danger the comment claims.
- **AND READING THE SIGNATURE WAS THE WHOLE OF IT.** `L.scoreOf` is
  `(k, scores, was)` and the first probe asked it `(scores, k)`, which
  answered null for a rung that had just been pressed and read as "the
  rungs do not write" - a claim about the app that was a claim about the
  probe.
- **REMOVING THE FULL-NOTE BUTTON KILLED A FEATURE, and the check said so.**
  This entry first claimed the full note was *"on the bottle, where it was
  always reachable"*, asserted rather than read - and `askForNote` had no
  other caller. It turned out to be a SECOND form for one job: three
  hard-coded fields against `tastingNoteForm`, which reads `L.TN_ORDER`,
  pre-fills what is there and is drawn on the bottle page as **Add tasting
  notes**. So the claim is true now because the weaker door is gone (30d),
  not because it was checked.
- **THE CHECK PRESSES ALL THREE ROADS**, before the walk rather than after
  it: the walk pours from real bottles and leaves the shelf changed, and run
  afterwards this read came back *"no Pour control on the shelf"* - a step
  that changes the state it measures cannot be trusted about it. Four
  mutants, and each fires on its own branch: nothing armed reds the X and
  Cancel, Log not clearing the arming reds Log and every pour in the walk,
  and the rating left behind reds its own line.
- **AND MY OWN REGION SPLICE DUPLICATED 15,000 CHARACTERS OF THE APP.** The
  end marker was matched with `index.of` and found an EARLIER occurrence
  than the start, so the span between them was written twice and `lint.js`
  reported `_glassId` declared twice. Recovered from the named lock, which
  is what a lock is for: `bottlefolio-v2.11.3.html` is the delivered file,
  proved identical to the tested one. **Patch by LINE RANGE with both ends
  asserted**, never by a text marker that can match twice (16a).

**A FAILED ASK WAS DRAWN AS AN EMPTY WORLD, ON THE APP'S MAIN ROAD TO THE
SERVICE** (2026-12-18, four reports in one sitting: a mizunara finish,
Australia, single grain and a 25 year old, each *"Nothing came back this
time"* under a chart that had just said BUY THIS - *"when the app says BUY
THIS, there need to be viable options"*). Empty twice on a phone and
answered on a desktop is a TOKEN, not a world: `beforeCall` throws
`'signin'` when `serviceToken()` has not resolved inside eight seconds.

- **`ASK_FAIL` EXISTED FOR EXACTLY THIS AND ONE PLACE READ IT.** Its own
  comment draws the line between "it did not answer" and "there is
  nothing", and only the Shop ask did - five thousand lines from
  `showCandidates`, which is the modal every gap on the chart opens. So a
  timeout, a slow phone and a token that was not ready all printed the
  empty sentence, and `L.recordAsk` then wrote the gap down as
  answered-with-nothing. **The third time this app has drawn a failed read
  as a fact** - see the buddy lights and `fbChildrenOf`.
- **AND THE CALL SITE IS WHERE NO ASSERTION REACHES**, the fifth build
  running. Both doors are screen code (rule 30) and the rule is the ORDER
  they are asked in, so `consistency.js` holds it: `showCandidates` must
  read `ASK_FAIL`, and must read it BEFORE `recordAsk`. The mutant that
  drops the branch reports *"an ask that failed and an ask that found
  nothing reach the screen as one sentence, under a chart that has just
  said BUY THIS"*.
- **THREE SPOKES WERE NAMED FOR THE WRONG DISTINCTION** (*"species is
  interesting as opposed to wood and wood is interesting as compared to
  finish"*, then *"wood seem to be more like Finish and Finish is a number
  of finishes - better words"*). Species / Wood / Finish are **Oak / Cask /
  Finishes**: what the barrel is MADE of, what it HELD before, and HOW MANY
  it has had. Measured on the real shelf, which is what shows they are
  three questions and not one - Oak places 50% of owned products, Cask 75%,
  Finishes 100%.
- **AND FOUR OF THE NINE SPOKES SENT NO DIMENSION AT ALL.** `L.AXIS_DIM`
  has no entry for `species`, `smoke`, `finish` or `flavour`, so `S.shopDim`
  was null and the ask reached the service naming no axis; the origin axis
  sent no `region` either. `L.axisSaid` is the one door that says what a
  spoke is ABOUT, in words the service can read, and it resolves through
  `L.axisById` - which `scoreAxis` was already spelling out for itself
  (30d).
- **AND AN AGE BAND ASKED FOR A SINGLE YEAR** (*"and I hope it searches the
  range"*, *"and 29"*, *"needs to be inclusive"*). `row.name` is the band's
  LOWER BOUND, so the 25-29 row asked for *"25 year old whisky"* and the
  no-age row asked for *"0 year old whisky"*. `L.ageBandRange` is the
  arithmetic in one place and `L.ageAskSay` the wording: *25 to 29 year old
  whisky*, *whisky with no age statement, under 5 years old*, *30 year old
  or older*. `L.HOUSE_GAP_DIMS` reads the same door rather than repeating
  the subtraction.
- **THE SERVICE WAS NARROWING ITSELF, which no change here could fix.**
  `suggestBottles` is told the gap in words, that the owned list is only
  there to avoid offering a duplicate, and that a region constraint means
  ANY distillery there - *"an empty list here means you did not look."*
  `GS_BUILD` 2.6.19, in all three places.
- **AND A LONG COMMENT INSIDE THE FUNCTION PUT IT OVER THE CEILING.**
  `showCandidates` went to 167 against an allowance of 145, nine of them
  prose. The story belongs in this file; `candAskFailed` is the branch as
  its own function, and the bare block scoping nothing went with it. 146 to
  145, and the ratchet does not go up (30f).

**THE TITLE YOU LIKED IS THE ONE THAT COMES BACK** (2026-12-18, *"I'd like
to have a Favorite Star on the home page profile so a user can scroll and
note their favorite and then we ensure that one always comes up by
default"*). Fifteen titles behind two arrows, and the one worth keeping had
to be found again every time.

- **A FAVOURITE IS A TITLE, NOT A POSITION.** `S.portAt` is already kept
  between loads, so the card did come back where it was left - and the
  round is REBUILT from what the shelf currently earns, so one bottle
  landing renumbers it and that index is a different name. `L.portraitFavAt`
  finds the starred title in tonight's round, or answers -1 where the shelf
  no longer earns it, which is the one case a stored position cannot
  survive.
- **IT IS APPLIED ONCE PER PAGE LOAD, not per render.** Every press of an
  arrow redraws Home, so homing on every render would undo the stepping
  itself - the control and the default would fight. `PORT_HOMED` is that
  one moment.
- **ONE DOOR, NOT TWO.** "Where is the favourite" and "is this it" were
  written as two engine functions and the copy check refused the second
  correctly: the comparison is the caller's.
- **AND THE STAR IS DRAWN, NOT TYPED.** A star emoji is a colour glyph the
  device picks - gold and three-dimensional on an iPhone, flat elsewhere -
  so it is off this app's palette on one platform and a different mark on
  every other, and it is text on a card already at its type ceiling. The
  same ruling the do-not-open padlock got, and the colour is set in CSS and
  declared on the SHAPE, because a presentation attribute does not resolve
  `var()` and a value captured at draw time would be a DAY value the night
  pass would read as the truth. It is `--gold-lit` filled, not `--gold`,
  which is a dark TEXT colour by day.
- **AND A GLYPH SITS ON A TEXT BASELINE WHERE A DRAWING DOES NOT**, which
  drew it 3px above its neighbours until the button became a flex box - the
  same misalignment the circled `+` on the buddies strip had.
- **IT IS SYNCED AND `portAt` IS NOT.** Which title you chose is a judgment
  about your own shelf and reads the same on the phone and the laptop;
  where the card happens to be standing is about this device. Cleared to an
  EMPTY STRING rather than deleted, so a scalar needs no stamp.
- **THE WHOLE OF IT IS SCREEN CODE (rule 30)**, so the walk presses the real
  control: it steps OFF the title the card opened on first, or starring the
  one it would have shown anyway passes with the entire feature removed.

**AND THE CHOOSING SITS BESIDE THE ANSWER, WITH A PREVIEW WHERE THE ANSWER
GOES** (2026-12-18, *"on desktop seems we can again, better use space"*,
*"maybe it should be titled See what you have in common"*, *"can we show a
blank venn to indicate what gets completed?"*). The switch column took every
spare pixel of a 1100px card - five short rows with the toggle stranded
600px from its label - and the right half stood empty until somebody pressed
something.

- **MEASURED, NOT EYEBALLED**: the switch column is capped at 360 and the
  diagram grew 340 to 560. Press targets 269x269 and 119x223, where the
  floor is 44.
- **AND THE PREVIEW IS THE SAME DOOR.** `commonGhost` hands `vennSvg` two
  placeholder sets, no regions and no `onPick`, so the geometry is not
  written a second time (30d) - and it carries NO caption and NO number,
  because a nought in a cell would read as a count rather than as a picture
  of where one will go. `aria-hidden` on the drawing only: the sentence
  beside the switches is the instruction, and a reader should meet it once.
- **AND IT PUT `buddyGroup` OVER THE CEILING**, 105 against 100, which is
  what made the ghost its own function rather than eight lines inside a
  branch.

**AND THE POPULAR DATA IS DELETED** (2026-12-18, *"If popular is orphaned,
delete it"*). The feature went in v2.10.99 and its branch went out of
`firebase-rules.json` with it, so the stored nodes were unreachable rather
than gone. Verified orphaned before deleting - nothing in the project names
`popular` but the changelog and one comment about its removal, and with no
rules branch every read and write of it is refused - then read, copied off
the account, and removed: `popular/in` held 3 accounts and `popular/totals`
3 keys, 55KB in all. The node now reads `null`.

**AND A CONTROL'S OWN WORDS ARE MEASURED BY NEITHER WALK** (2026-12-10).
  A field's VALUE is not a text node, so the `SHOW_TEXT` walk never reaches
  it, and a control is not a declared `data-ink` mark. `font:inherit`
  carries the FACE and not the COLOUR, and the browser's own stylesheet
  paints a field's text black - so `.field` followed the theme with its
  ground and left its words behind, and anything typed into Cooper's ask
  box was black on a dark card. **Found by opening the app at night and
  typing into it**, which is the one state no check here held. The third
  walk measures every `input`, `textarea` and `select` **even when empty**,
  because the colour belongs to the field rather than to what somebody has
  typed - an empty box is exactly where the fault is invisible and still
  present.

- **A selector takes in more shapes than the artwork.** The seven press
  targets are `circle` elements too, so a bare `circle` selector measured
  ten and could take its band from a 21px target inside the drawing. Say
  the shape count the check measured, and fail on the wrong number.

**AND TWO RULES OF THE SAME WEIGHT CANCEL EACH OTHER SILENTLY**
(2026-12-10). `.btn-gold` and `.btn-sm` were declared 1,100 lines ABOVE
`.btn`, which sets the same properties - and two single-class selectors
weigh the same, so the LATER one wins whatever either of them means. Every
one of the app's **76 gold buttons was drawn as an ordinary dark one** and
all 73 small buttons were full size. **No colour check could see it**: the
computed pair was white on chrome, which passes, so there was nothing to
fail. Found by reading the hard-coded colours and asking the running app
what one of them was actually painted on.

- **AND `--gold` HAD TWO JOBS, which is the `--ink-deep` fault a third
  time.** It is a text colour on pale paper, so it is DARK by day - and
  `.btn-gold` used it as a GROUND under dark ink, 2.60:1. `--gold-lit` is
  the light gold in BOTH themes (8.54 and 7.56) and is already what the two
  chip rows use. **The border stays `.btn`'s**, because `--gold-lit` is 2.00
  against the card by day and the button's own shape needs the dark ring to
  clear 1.4.11; at night the fill carries it at 8.90.
- **THREE MORE WERE CANCELLED AND EACH ONE WAS A BEHAVIOUR.** The gaps list
  could not scroll - `.gaplist` is only ever drawn as `recent gaplist` and
  `.recent`'s `overflow:hidden` clipped it at 244px, which is the exact
  fault that rule was written to fix. A scan row was a flex row rather than
  the two-column grid it declares, because `.item` sets `display` twice and
  both were below it - **`admin.html` had already hit the same collision and
  worked around it with a two-class selector of its own**, which is the
  tell. And `.shopform`'s `gap` only repeated what `.form` already sets.
- **THE CHECK IS JUDGED ON THE DOM, NOT ON THE MARKUP READ AS TEXT.** A
  class string is built by concatenation as often as it is written whole, so
  a source scan cannot tell a fragment from a complete list: it read
  `'btn-gold'` out of `'btn wide ' + (pool ? '' : 'btn-gold')` as the only
  place that class is used, and the dead rule looked alive. The browser
  already knows which classes sit together.
- **AND IT HAS TO WALK THE MEDIA BLOCKS THAT MATCH.** The first version read
  top-level rules only, so it found the two faults whose winner was
  top-level and said nothing about `.scanrow`, whose winner is an `.item`
  inside the 560px block - the one that mattered on a phone. Only the blocks
  `matchMedia` agrees with, so `@media print` is out.

**AND A SCREEN THAT IS NOT IN A SCREEN TABLE IS MEASURED BY NOTHING - THE
BOTTLE PAGE WAS THE LAST ONE** (2026-12-10). Every row in `shots.js` is
reached from the nav; the bottle page is reached by OPENING a bottle, so
nothing in this project had ever drawn it. Added as its own row it came back
with five faults, and the questions that caught four of them had been sitting
in the file all along.

- **A `<button>` CARRIES THE BROWSER'S OWN CHROME, and `.find` was written
  for a `<div>`.** No rule set a background, so every one of those cards was
  painted `rgb(240, 240, 240)` - the UA's grey, in BOTH themes. At night the
  app's own ink landed on it at **1.02:1**: a whole card of words invisible,
  photographed on a real phone the same hour the check found it. The same
  shape as `.field` keeping black text under `font:inherit` - **what a bare
  element already paints is not nothing**, it is the UA stylesheet's value,
  and a class that may be drawn on two tags has to say so.
- **AN INLINE STYLE IS INVISIBLE TO EVERY CHECK IN THIS PROJECT.** The
  instance row was `r.style.cssText = 'display:flex;justify-content:
  space-between'` with no gap and no wrap, and `.chip` carries the default
  `flex:0 1 auto` - so a long label and three controls shrank every button
  narrower than the text inside it and the nowrap words painted across the
  button beside them. The dead-rule scan, the type count and the colour walk
  all read rules; none of them can see a style string. It is `.instrow` now,
  the same wrap-rather-than-shrink shape `.sectionacts` already had.
- **AND TWO TYPE SETTINGS WERE SET WHERE NO STYLESHEET CHECK COULD REACH
  THEM** - a 21px heading in a `style.fontSize` and a 13px chip - both off
  the app's own scale of 12/14/16/20/24.
- **A CONTROL EXEMPTED WITHOUT A MEASUREMENT IS A HOLE**, so the fill
  slider got its own rule rather than a pass: 44px in the axis it is
  dragged in, and never thinner than the 20px thumb somebody grabs. It was
  17px thick at phone size and 13px and CLIPPED at desktop width, because
  the scale's numbers take a 26px gutter out of a 44px rail. The rail is
  48px.

**AND EVERY CHECK HERE MEASURES WHAT IS ON A SCREEN, NEVER WHAT SHOULD BE**
(2026-12-10). The bottle's new state picker was drawn NOWHERE AT ALL -
`tabChips` finds its row with `document.getElementById` and a row being
BUILT is not in the document yet, so it returned silently - and **all 299
layout checks passed**, correctly: contrast, type, tap targets, gutters and
shapes all read the marks that exist. A missing control is not a bad mark;
it is no mark. `CONTROLS` could not see it either, because that list reads
the SOURCE and these three labels come from `L.BOTTLE_STATES`.

- **A PRESS IS THE ASSERTION.** The walk opens a bottle, finds the picker,
  presses the rung that is NOT marked and asks whether the bottle moved -
  so the chip has to exist to be pressed, has to mark the state the bottle
  is in, and has to write. Pressing the marked rung is a no-op by design
  and could not tell a working picker from a dead one.
- **`tabChips` TAKES AN ELEMENT OR AN ID** now. The three tab rows are in
  the markup and are found by id; a picker is built per bottle and is
  handed in directly.

**AND DELETE AND RETIRE WERE ONE IDEA IN TWO VOCABULARIES** (2026-12-10,
*"delete and retire are confusing as a two step process. We need to
simplify"*). Delete refused with *"Retire its bottles before deleting
it"* - a dead end that named the next step and declined to take it, so
taking a bottling off the shelf was two journeys.

- **ONE CONTROL FOR A BOTTLE LEAVING, AND IT ASKS WHY.** **Finish it**,
  with the reason list `retireBottle` always had, and the removal folded
  into its end: the moment the shelf stops holding any of a bottling is
  the moment to ask whether the entry goes too.
- **`removeBottling(k, ask, instead)` IS ONE DOOR**, because the guard is
  one rule - a shelf still holding one of something keeps its entry - and
  spelling it in both callers is the copy rule 30d exists for; the check
  caught it the first time it ran. `ask` is the whole difference between a
  press and a finish, and `instead` is what happens when the shelf says no
  or the question is declined: a press wants to be told why, a finish wants
  to carry on to its next question. A press keeps its undo and gains no
  confirm, which was a deliberate decision and still is.
- **`confirmAsk` GAINED AN OPTIONAL FOURTH ARGUMENT** so a question can
  have a real second answer rather than a dead end. Only the Cancel button
  runs it; Escape and the overlay still just close, because making every
  dismissal mean "no" would make them mean something.
- **THE STATE IS ONE PICKER WITH THREE RUNGS.** Open, Sealed and Do not
  open were two or three separate chips depending on the state the bottle
  was already in - so the controls MOVED ABOUT as you used them, and a
  sealed bottle showed four beside its label, which is what crowded them
  off a phone. `L.BOTTLE_STATES` was already the table and `L.setState`
  already allowed any of the three to follow any other: **the buttons were
  the only thing that made it a ladder.** `stateChip` and `openBottle`
  were the same write with a different toast and both are gone.

**A BOTTLE'S ROW ASKS TWO THINGS AND THEY ARE NOT THE SAME KIND OF THING**
(2026-12-10, *"sealed, open, finished is a lifecycle process. Maybe a
slider?"*). Open, Sealed and Do not open were three chips in a row with
Finish it beside them - four controls that read as four of a kind, filling
the page and saying nothing about how they relate.

- **SEALED TO OPEN TO FINISHED IS ONE ROAD**, so it is one slider.
  `L.BOTTLE_STAGES` is the road, `L.bottleStage` says where a bottle is on
  it, `L.stageIndex` and `L.stageAt` turn that into a stop and back. Any
  stop to any stop, because sealing an open bottle again is a correction
  people make and a one-way control leaves a mis-tap with no way back.
- **DO NOT OPEN IS A LOCK, NOT A STOP.** It is not a stage a bottle passes
  through - it is a note about a SEALED one. `L.bottleLocked` and
  `L.lockWhyNot` are the questions and `L.setLock` turns it, through
  `L.setState` rather than touching `status` itself. It refuses an OPEN
  bottle out loud: a lock is not a way to put a bottle back.
- **IT SITS AT THE SEALED END AND IS DRAWN ON EVERY ROW** (*"the lock should
  be on the side of sealed"*, *"use the icon on all lines for
  consistency"*). Past Finished it read as the last thing in the journey,
  which is the one thing a lock on a sealed bottle is not. And drawing it
  only where it can act pushed that row's track right, so **Sealed sat in
  two different places on one screen** and two bottles of one bottling drew
  two different shapes of row - so it is on every row and GREYED where it
  cannot mean anything, which also keeps the rails aligned.
- **SO THE REASON BECAME ONE SENTENCE IN ONE PLACE.** A greyed control has
  to say why it is greyed, and `L.setLock` already had those words - two
  spellings of one rule, which is the copy no check can see (30d).
  `L.lockWhyNot` is the door: the refusal returns it and the control's
  title and aria-label read it, and an assertion holds the two to the same
  string. **A `canLock` BOOLEAN BESIDE IT WENT**, because one door that
  answers "why not" answers "can you" as well, and the app had stopped
  asking the boolean the moment the control needed the reason.
- **A DISABLED MARK TAKES A TOKEN, NOT AN OPACITY.** It is still a mark
  somebody has to recognise, so it is `--mute`; an opacity would quietly
  drop it under the 3:1 a graphical object is held to.
- **NOTHING IS STORED TWICE.** `status` still carries all four values and
  both doors read it: `'keep'` IS sealed-and-locked, so a keeper answers
  `'sealed'` to the road question and `true` to the lock question. That is
  what makes two controls out of one field without a second field.
- **`L.stageIndex` ANSWERS -1, NOT 0, FOR NOTHING.** A bottle with no stage
  reading as the first stop would have a slider quietly claiming "sealed"
  about something it cannot place.
- **THE SLIDER IS PUT BACK FROM THE BOTTLE, ALWAYS.** Finishing asks why,
  and that question can be cancelled - so the handle must never be left
  sitting at a stage the bottle is not at. The one path that does not redraw
  is a cancel, which is exactly the one this guards.
- **AND `instanceRow` IS ITS OWN FUNCTION NOW**, which took `showBottle`
  from 392 code lines to 349. A row drawn for one bottle out of several is a
  thing in itself, and the ratchet does not go up (30f).

**THE CONTENT COLUMN IS 1100px, AND IT WAS MEASURED BY NOTHING AT 960**
(2026-12-18). The cap has existed since the desktop layout was written -
`.screen` and `nav` both at 960 above 1000px - and a scope written for this
build said there was none, which reading the file would have settled in a
minute. The number went to 1100 because 960 left a wide monitor mostly
margin and 1100 is the app-UI end of the usual 1100-1280.

- **EVERY PASS HERE RUNS AT 1024 OR 390, AND THE CAP IS WIDER THAN BOTH**,
  so the one width at which it does anything was measured by nothing: raise
  it, lower it or lose it and all 529 checks — **and the map's own labels joined on 2026-12-18**, which
  no pass here had ever measured: the only map row draws the WORLD, where
  no distillery name is painted at all, so a zoomed map is its own screen.
  It found every name at **1.03:1 at night** — `--ink` over a land drawn
  the same cream in both themes — and the walk itself was wrong twice
  over: it read `color` on SVG text, where the paint is `fill`, and
  `groundFor` climbed past the land, a painted SIBLING, to the card behind
  the whole screen. A count is grounded on its own pin and a name on the
  land; the mutant that puts `--ink` back now reds the zoomed map and used
  to pass stayed green. The new check
  draws one screen at the cap plus 400 and asks four things - the screen is
  the cap, the nav is the cap, both are centred, and the page does not
  scroll sideways.
- **THE NUMBER IS READ OUT OF THE STYLESHEET, not typed into the harness**,
  because two places holding one number is how they come to disagree (30d).
  That has a cost worth stating: the check proves the CSS and the rendering
  agree, and cannot say the cap is a silly value.
- **AND THE FIRST MUTANT FIRED THROUGH THE WRONG BRANCH.** Cancelling the
  rule inline also stopped the regex matching, so it reported "the content
  cap could be read from the stylesheet" - a real guard, and not the one
  being proved. A later rule setting `max-width:none` leaves the stylesheet
  reading 1100 and the render at 1500, which is the branch that matters.
- **AND A PERCENTAGE PADDING RESOLVES AGAINST THE CONTAINING BLOCK, NOT THE
  CAPPED BOX.** The first attempt centred the column by widening
  `.screen.on`'s side padding with `calc((100% - 1100px) / 2)`. With a cap
  already in force that 100% is the WINDOW, so at 1600px it put 250px of
  padding inside a 960px box and squeezed the content to **460px**. Found
  by measuring rather than by reading the rule.

**AND THE BROWSER'S OWN CONTROL CHROME IS INVISIBLE TO EVERY CHECK HERE**
(2026-12-10). The first slider shipped in the browser's **default blue**,
straight across this app's paper, and **all 299 layout checks passed**: a
range track is not text, so the contrast walk never reaches it, and it is
not a declared `data-ink` mark either. It is the `<button>`-grey fault one
control along, and the third time this shape has appeared - **what a bare
element already paints is not nothing, it is the UA stylesheet's value.**
Painted the way `.fillrail` is, which is the house treatment for a rail.

- **A PADLOCK EMOJI IS A COLOUR GLYPH THE DEVICE PICKS** - three-dimensional
  and bright yellow on an iPhone, flat on Windows - so it is off the palette
  on one platform and a different mark on every other. It is also TEXT,
  which put an eighth type setting on a page whose cap is seven. Drawn as an
  SVG instead.
- **AND A DECLARED INK COLOUR CANNOT BE WRITTEN INTO A `fill` ATTRIBUTE.** A
  presentation attribute does not resolve `var()`, and a `data-ink-color`
  captured at draw time would be a DAY value - which the night pass, which
  re-evaluates the media query on the page already standing without
  redrawing, would then read as the truth. `data-ink` goes on the SHAPE,
  where the walk reads the COMPUTED fill and the theme follows by itself.
- **MARKING THE CURRENT STOP WAS A SECOND ANSWER TO AN ANSWERED QUESTION.**
  The HANDLE says where the bottle is, the way the fill rail's numbers do;
  bolding the stop as well cost the page its eighth type setting for
  nothing.

**AND THE TWO-DOORS CHECK CANNOT SEE PAST A ONE-LINE ENGINE FUNCTION**
(2026-12-10). Its bodies come from `/^L\.(\w+)\s*=\s*function[\s\S]*?\n};/`,
which runs to the first `};` AT THE START OF A LINE - so an engine
function written out whole on ONE line, ending `{ return y; };`, swallows
every function after it until one ends that way. `L.bottleLocked` had eaten
`canLock` and `setLock` whole and was reported as returning what
`L.setState` returned. The existing one-liners `L.isKeeper`, `L.isOpen` and
`L.isOwned` sat inside `L.isSealed`'s body for the same reason, so the hole
is older than this build. Splitting the new ones onto their own lines made
the check name the real pair, `setLock>setState`, which is a declared
allowance with its reason.

**AND THE REGEX WAS WIDENED ON 2026-12-14, which was the real fix.**
`fnBodies` matches braces instead, and **FOUR checks shared the hole**, not
one - the two-doors check and the three copy checks, over the engine, the
screens and the admin page. Measured: **22 bodies were invisible** (7 engine,
11 screen, 4 admin) and the longest engine body read **101,610 characters
where the real one is 19,158**, so a swallowed neighbour was both a pair
reported that nobody wrote and a pair hidden that somebody did. The mutant
that types `scoreOk`'s rule out again inside `exitLine` - one of the seven -
reports `exitLine + scoreOk`, and passed before.

- **A WALK HAS TO SKIP WHAT IS NOT CODE, and each branch was added because a
  real function here broke without it.** Strings and `//` comments first;
  then regex literals, told from division by the token before the slash -
  `escHtml` replaces `/'/g`, `csvCell` returns `/[",\n\r]/.test(t)` after
  the word `return`, and `templateCSV` opens a continuation line with
  `/[",]/` straight after an arrow. **Block comments are not optional
  either**: the copy checks hand over the source with its comments still in,
  so one apostrophe in a sentence of prose opened a string and the walk ran
  past the end of the function - eleven engine functions reported as copies
  of each other, every window reaching into a neighbour.
- **AND THE WIDENED CHECK IMMEDIATELY REPORTED A PAIR NOBODY WROTE**, which
  is what a sharper check is for. `L.isSealed` reads `return L.isOwned(b) &&
  !L.isOpen(b) && !L.isKeeper(b)` - a rule of its own that happens to OPEN
  with a call, and a text match on `return` followed by the call cannot tell
  that from a function handing an answer straight back. `handsBack` walks the call's own brackets
  and reads what follows: a semicolon means the answer was handed back,
  anything else means the function went on to do something with it. The
  standing `guestPeople>guestList` allowance survives it, correctly - that
  pair fires through the variable branch, not the return.
- **THE DECLARATION IS NOT PART OF THE BODY the copy checks shape.** Every
  function here opens with the same half-dozen tokens, so shaping the
  `= function (p) {` line would group functions by their SIGNATURE rather
  than by what they decide.

**A BOTTLE'S ACTIONS ARE THREE GROUPS, NOT FIVE BUTTONS IN A QUEUE**
(2026-12-10, *"add and delete are a pair. Pour and share are a pair. Find
is unique"*). Five buttons in a two-column grid made Delete the fifth
child, and the generic odd-one-out rule spanned it at `width:auto` and
pushed it right - so it hung on a line of its own beneath two tidy pairs.
It is **two lines of its own shape**: Pour it and Share it take HALVES, and
Find it, + Another and Delete share the line below in THIRDS. Six columns
is what lets one row hold both - three apiece above, two apiece below - and
the generic rule had to be BEATEN rather than followed, which these do on
order, weighing the same. **The classes go on at CREATION**, not onto the
appended buttons: `showBottle` is at its allowance and the ratchet does not
go up (30f).

- **AND THE LABEL SHORTENED TO "+ ANOTHER", measured rather than guessed.**
  A third of that row is 105px and "+ Another bottle" needs 129, so it wraps
  to two lines - and a grid cell that stretches stretches its neighbours, so
  **all three buttons go from 44px tall to 59**. Nothing is clipped, so no
  check here can see it: it is a judgement, and the measurement is why. On a
  bottle's page what another one is OF is not in doubt. `L.addBottleSay` is
  the one place the words live.

- **A LONE BUTTON THAT DOES NOT FILL ITS LINE IS NOW A CHECK**, 300 to 301.
  Filling the line is the test rather than being alone on it: an odd one out
  is often right, it just has to look chosen. It reads BUTTONS only, because
  a row may also carry an explaining sentence and a line holding prose is
  not a button left hanging. The mutant that puts the five-in-two-columns
  layout back reports `68 of 272px: "Delete"`, which is the thing that was
  looked at. **AND A NARROWER MUTANT PASSED AND WAS WRONG**: dropping only
  the thirds left the generic span-all rule in charge, so Delete filled the
  line and there was nothing to fail.
- **AND IT FOUND A SECOND ONE ON ITS FIRST RUN.** The entry card's "why you
  would press it" sentence sat BETWEEN the two buttons, so each was alone on
  a line at the wide width - and it was an **inline style**, which no check
  in this project can see. It is `.rowsay` now, beneath the pair, taking the
  whole line.

**A BUTTON SAYS THE VERB, AND "IT" IS THE FIRST THING TO GO** (2026-12-11,
*"can we just say Pour? all buttons with IT in the text can potentially be
shortened"*). `Pour it` wrapped to two lines in the shelf row's own column.
Six labels lost the word - Pour, Share, Find, Photograph, Open, Want - at
24 sites, and the rule is that a button in a ROW of controls says the verb.

- **TWO KINDS KEEP IT.** The answer buttons of a confirm (`Delete it` /
  `Keep it`, `Leave it`, `Got it`) are a SENTENCE, read as a pair, with a
  whole dialog of room; and `Log it` stays because "Log" alone is the noun
  for a thing this app already has. `Pour it with them` is a different
  control and keeps its words - the rename used a negative lookahead for
  exactly that, since a bare replace would have made it "Pour with them".
- **SHORTENING A LABEL CAN SHRINK A CONTROL BELOW THE FLOOR.** `Pour it`
  wrapped to two lines, which made that button accidentally tall enough;
  one word took it to **43x40px**, under the 44 every control here is held
  to. A label is not only words - it is the box's content, and the box was
  sized by it.
- **AND THE TAP SCAN COULD NOT SEE IT, because a shelf row is clickable.**
  `outer.some(q => q.contains(n))` suppressed every control inside one,
  which is right for a 12px icon inside a 48px button and wrong the moment
  the inner control does something DIFFERENT - the row opens the bottle,
  the button pours it. **A child with its own `onclick` is its own target**
  is the rule now, and the first thing it found was a second fault nobody
  had ever measured: the star rating control at **63x40px on all 356
  rows**. Narrowing it by TAG instead - only a `BUTTON` or `A` suppresses
  its children - was tried first and reported 36 findings on Home alone,
  because a clickable SVG group genuinely IS the target for the paths
  inside it.
- **AND A STALE App use ENTRY IS CAUGHT BY NOTHING.** `Finish it`
  described a control the stages slider had replaced two builds earlier.
  The check that fails a control the app does not draw reads its own named
  list; an entry naming a button that no longer exists is invisible to it.

**AND `vino` IS WINE** (2026-12-11, *"and I dont see it"* - of a bottle
whose cask is "Vino de Naranja Casks"). `L.CASK_COLOUR` matched `wine` and
not its Spanish or Portuguese spelling, so a cask named in its own language
read as a cask nobody knows and the bottle drew no colour at all. 2 of the
catalogue's entries and 1 of BZ's owned bottlings. **The swatch also moved
UP onto the cask's own line**, because beneath "read from the label" it
read as belonging to that sentence rather than to the cask above it, and
grew 16px to 22px - it is the thing somebody is meant to look at.

- **AND MOVING IT BROKE THE GUARD THAT HAD JUST BEEN WRITTEN.** `.caskhue`
  became the row holding the cask TAGS, so it exists for every bottling
  that names a cask - and the walk asked whether that ROW was absent to
  prove no colour was drawn. It asks for `.huechip` now. A selector that
  names a container is a guard that stops being about the thing.

**THE COLOR WAS READ FROM THE CASK AND MOST BOTTLES NAME NO CASK**
(2026-12-11, *"why would the swatch not be on all bottles?"*). `L.liquidStep`
opens with `if (!fin) return null`, so the swatch was absent on **207 of BZ's
362 owned bottlings** and 554 of the catalogue's 824. Three different reasons
were hiding under one symptom, and only measuring them apart separated the
gap from the design.

- **FOR MOST OF THEM THE BARREL IS NOT ACTUALLY UNKNOWN.** 27 CFR 5.22
  requires NEW CHARRED oak for straight bourbon, rye and wheat whiskey, and
  the rest of the world ages in the refill barrels those leave behind. So
  `L.TYPE_COLOUR` answers where the label is silent and his shelf went **134
  swatches to 342** - 144 read from a stated cask, 198 from the type, 20
  still none. **It is the weaker claim and has to say so**: `L.liquidColour`
  carries `from`, `L.liquidSay` is the words, and the swatch reads *Deep
  Amber · typical of bourbon*. The unmarked version was offered and refused,
  correctly - it would print a guess as a fact.
- **THE QUALIFIER BELONGS TO THE SWATCH, NOT THE BLOCK.** 33 entries name a
  cask this scale cannot place and take the type's colour anyway, so a
  sentence reading "no cask recorded" would have sat directly beneath the
  cask it records. And the provenance line is drawn only where there IS a
  cask: those words say where the cask was read, so printing them over a
  type colour claims a label that says nothing.
- **THE TABLE IS THE GUARD, which is why no `isWhisky` sits beside it.** A
  tequila's colour is its own question - a blanco is clear and an anejo is
  amber - and FLAVORED is never put in front of anybody here. Neither is in
  the table, so neither gets a step, and an unfiled bottle gets none either.
- **AND `pedro ximenez` HAD BEEN THE DARKEST STEP ALL ALONG.** The catalogue
  spells it *Ximénez*, which is correct, so the richest cask there is matched
  nothing: the word was right and the comparison was wrong, the same shape as
  `vino` one layer down. Accents are folded before the words are asked. 21
  more real casks joined with it - Manzanilla, Apera, Solera, Moscatel,
  Calvados, Brandy, Zinfandel, Pinot Noir, Valpolicella, Vin Santo, Loupiac,
  Cabernet, Imperial Stout, and the refill whisky casks - taking the
  unplaceable from **55 to 33**.
- **ONE DOOR FOR THE AGE SHIFT, because two roads reach the scale now.**
  `L.ageShift` and `L.liquidAt`; spelling the shift out in `typeStep` as well
  would have been the copy no check can see (30d). **And its downward cap
  cannot bind** - the pivot is 10 and a step is 5 years, so -3 needs an age
  of -5. An assertion was written against it, failed, and is now a statement
  of that fact instead: a number nothing can reach is not a test.
- **THE REST WAS NEVER A COLOUR PROBLEM.** 29 entries hold something that is
  not a cask at all - `43% ABV`, `AUD $150.00`, `Lexington, Kentucky`,
  `Maker's Mark Distillery`, `Nutella, honey, tea chest, espresso`. The field
  is read wherever a cask is read, so it is wrong everywhere. **And
  `L.finFaults` already owned the question**: `finscar`, `finclass` and
  `finnote` each clear that same field, and `finnote` fires only past five
  words, which is why a pasted sentence was caught and `80 proof` was not.
  `caskjunk` is a fourth entry in `L.ROW_FAULT_SAYS`, raised last and only
  where the other three found nothing, so one field is never one decision
  asked twice - and it inherits the repair, the bulk controls and the Clean
  up card rather than bolting a second assembly beside them. Writing it as
  its own `notACaskFinding` was the first attempt and was deleted.
- **BOTH TESTS ARE NEGATIVE, AND THE COST IS STATED.** There is no list of
  every cask in the world, so it names no cask the scale knows AND no cask
  word: `Pulque Curado de Cacao Barrels` is left alone as a cask nobody has
  catalogued, and `barrel-proof, non-chill filtered` and `The Single Cask`
  carry a cask word, are not casks, and go unnamed.
- **AND ADDING A FIELD TO A RETURN BROKE AN IDENTITY COMPARE.**
  `L.liquidColour` answered the strip's own object and an assertion asked
  `L.COLOUR_SCALE.indexOf(c)`; carrying `from` makes it a copy, and all six
  cases failed at once. It compares by value now. A function that answered a
  shared object was a contract nothing had written down.

**A PAYOUT IS A WINDOW, THE WAY A REEL IS** (2026-12-11, *"we lost the feel
of the slot machine a bit"*, *"the glasses are much bigger than the text and
the text is more important"*, *"there is no visual separation between the
three"*). The four reels sit in near-white windows on the felt and the three
glasses were drawn straight onto it, so the machine stopped looking like a
machine at the one row that pays out.

- **AND THE WINDOW IS WHAT MAKES THE WHISKY READABLE**, which is the half no
  amount of taste would have settled. The liquid is `TYPE_HEX`, the
  book-spine palette, tuned to ONE luminance so a spine can carry a cream
  label and stand on paper. On the felt all six measured **2.89 to 2.92:1**,
  under the 3:1 WCAG 1.4.11 asks of a graphical object; in the window they
  are **4.45 to 4.50**. The ground had to move, not the colours.
- **AND THE WINDOW IS PAPER, NOT CARD** (*"white background is kinda
  jarring"*). Card gave seven near-white boxes on the felt, and white was
  never what the measurement asked for: a liquid at this palette's one
  luminance needs its ground at **0.514** to clear 3:1, and card is 0.970.
  Paper is 0.792 - every liquid at 4.45 to 4.50, the name at 14.13, the
  proof at 5.42, 13.02 against the felt so the three still read apart, and
  **1.21 against the reels above**, so the payout is a RECESS under them
  rather than an eighth white box. An existing token, so it follows the
  theme on its own: at night it is `#0E120F` and `--ink-deep` flips to
  `#EBEFE8` over it.
- **EVERY GLASS WAS DRAWN A SIXTH FULL.** `glassSvg(fill, level)` had ONE
  caller, always passing 1, and `46 - level * 16` put the whisky's surface at
  y=30 - five pixels off the bottom of a bowl that runs y=6 to y=35. A
  parameter with one value is not a setting, it is a constant written where
  nobody can see it. `L.GLASS_RIM`, `L.GLASS_FLOOR` and `L.GLASS_FULL` are
  the geometry now, and the suite holds the pour between a smear and a glass
  filled to the brim.
- **THE PAYOUT WAS MEASURED BY NOTHING.** `SCREENS` named `renderReels`,
  which draws the reels and nothing else; the glasses come from
  `renderPayline`, which `TAB_RENDER.pour` calls and that table did not. So
  the three glasses, their window, the whisky in them and the mark in an
  empty slot had never been photographed or measured, and 301 checks passed
  over a liquid at 2.89:1. The same hole as the shelf opening on its tiles.
  It is a `payout` setup that runs AFTER the render, because it is a second
  render rather than a fixture, and it fails if no glasses appear.
- **AND THE MARK COUNT WAS THE NUMBER DECLARED, NOT THE NUMBER WALKED.**
  The pass message printed `document.querySelectorAll('[data-ink]').length` -
  every mark in the document, on every screen, whether this one draws it or
  not - while the walk itself measured only what `getClientRects` says is on
  screen. Three marks added to ONE screen moved the reported count of all
  eighteen by three, which is how it was found. The honest numbers are far
  smaller: **Home declares 1 measurable mark, not 27**, and most screens
  declare 1. That is a coverage gap now visible rather than a new one - a
  row's edge is an `::before` and a pseudo-element cannot carry `data-ink`.
- **The gutter check went quiet on that screen and was right to.** It had
  been measuring a stale "Nothing open" card left in `#payline` from boot;
  with the real payout drawn there are no `.sheet` cards there at all, and it
  reports only when it finds some.

**THE SLOT MACHINE ASKED NO DOOR AT ALL** (2026-12-11, *"and these are not
whiskey really"*, of a payout reading Standard Proof Cinnamon Spiced Whiskey).
`L.neverOffer` is the one rule that says what may be put in front of somebody,
and six surfaces asked it - the Venn, Cooper, the guest ladder, the away pick,
what you are likely to like, the flight recast. `L.reelMatches` asked none, so
the one screen whose whole job is to pick a bottle for you could pay out a
tequila, a vodka or a flavored whiskey. **21 of BZ's pourable bottles are not
whiskey** and the machine could land on any of them; it now lands on none.

- **AND IT IS A SETTING RATHER THAN A HARDER RULE** (*"not sure I like
  including non whiskey options - seems like a setting"*). **Offer what is
  not whiskey**, Settings › Shelf, off by default so nobody's
  recommendations moved when it shipped. **It governs FLAVORED too**, by
  decision, which retires a rule this file held in capitals - the law it
  rested on has not changed, but what BZ wants offered on his own shelf is
  his to say.
- **IT TURNS OFF THE CATEGORY REFUSALS AND NOTHING ELSE.** Something that is
  not a spirit at all is still never offered, and neither is a bottle under
  80 or over 150 proof - that is a judgment about the LIQUID, not about its
  category. Measured: of the 21, the setting lets in **14**, and all seven
  it still refuses are under 80 proof. State which rule refuses a bottle,
  because "not whiskey" and "not a strength anybody is sent to" look
  identical from the outside.
- **ONE OPTIONAL ARGUMENT, THREADED, RATHER THAN A SECOND DOOR.**
  `L.neverOffer(prod, onShelf, offerAll)`, and the seven engine functions
  that ask it each take it and pass it on - `axisPourable`, `flightCandidates`,
  `readPick`, `guideGround`, `pourAtRung`, `tastesLike`, `fingerprintPicks`,
  with `pourFor`, `pourView`, `pourOptions`, `recastFlight` and
  `fingerprintReport` carrying it one level further. Every existing call
  passes nothing and gets today's behaviour, which is what made a change
  across sixteen sites safe. **The reels needed no new parameter**: they
  already take an options object, so `matchOpts` carries it - built ONCE
  there, because that function returns in three places and spelling it at
  each would be one decision written three times.
- **AND THE WALK'S MARK COUNT WAS WHAT CAUGHT THE SECOND FAULT.** See the
  payout window above: the honest count showed most screens declare ONE
  measurable mark, which is how a row's edge came to be measured here.

**AND A SETTING THAT DECIDES WHAT IS OFFERED HAS TO REACH THE CONTROLS THAT
OFFER IT** (2026-12-11, *"if off, should not be n the type selector"*). With
the bar shelf switched off the Type reel still showed **Tequila** and
**Flavored**, so choosing one span three empty glasses for ever - and the
table's own comment three lines below those two faces already said the rule:
*"this is a whisky machine and a face nobody wants is a dead control"*. The
comment was right and the data under it was not, which is the one kind of
wrong a comment cannot be caught in.

- **`L.reelFaces` IS WHAT A REEL OFFERS; `L.facesOf` IS WHAT A BOTTLE IS.**
  Two different questions that look like one: describing a tequila on your
  shelf still needs the face, so only the OFFER narrows. Only the type reel
  narrows at all - proof, recognition and occasion say nothing about
  category, and the suite says so.
- **AND A FACE ALREADY CHOSEN CANNOT STRAND ANYBODY.** `L.reelsFixed` puts
  a face the machine no longer offers back to Any, in `renderReels` and
  nowhere else, so switching the bar shelf off while Tequila is showing
  cannot leave the machine spinning nothing for ever. **`S.reels` IS NOT
  SYNCED AND NOT KEPT** - this entry and two comments said it was, for as
  long as they existed. It is in no key list, so the four faces are this
  session's and reset to Any on every load, which is BZ's call (2026-12-18,
  asked directly: *"Don't remember - fix the paper"*). So the half of
  `reelsFixed` that was described as "the value landing from elsewhere"
  cannot happen, and its `save_` keeps nothing of `S.reels`. Found while
  reading why the buddy lights went red after a build: both are keys a
  function writes and saves that `KEYS` does not hold.

**AND A PSEUDO-ELEMENT CANNOT CARRY `data-ink`** (2026-12-11, *"measure the
row marks"*). The shelf row's type edge is `.item::before`, 3px of the type's
colour down the left of every row - the row's ONLY colour mark since the dot
went, and the only thing saying what the row is on a phone, where `.item .ty`
is `display:none`. `data-ink` goes on a node and `::before` is not a node, so
**356 rows of it were measured by nothing**. 300 checks became 305. And **347 once the lineup joined**, whose slot row is three different grids - a day column, a day band, and no day at all - so one row in SCREENS would have left two of them unmeasured.

- **DECLARED IN THE HARNESS, WHICH IS THIS FILE'S ONE DEPARTURE FROM "IT
  MEASURES WHAT DECLARES ITSELF".** The edge is painted by a CSS rule and
  built by eight different row builders, so declaring it on the node would
  be one decision written eight times and 356 attributes on a shelf.
  `PSEUDO` names five - the row edge, the pick chip's caret, both news dots
  and the switch knob - each with what it means.
- **A RING IS PART OF THE MARK.** The first run failed the switch knob at
  1.59:1 reading its FILL, and the knob carries a 1.5px `--edge` ring in its
  box-shadow - the same "the fill is the datum and the border carries the
  contrast" shape the cask swatch states out loud. A check that fails a
  control anybody can see is crying wolf, so the shadow's colours are read
  beside the fill.
- **AND THEN IT WAS RIGHT ANYWAY, which is the finding.** With the ring read
  the knob still cleared only **2.4:1 against its own track**, because the
  OFF track was `--line` - the hairline token doing a boundary's job, the
  exact fault the repaint moved 27 borders for and the one pair it missed.
  The part of a control that shows its STATE is what 1.4.11 is about. On
  `--edge` the knob is 3.82 by day and 3.17 at night, where it was 1.59 and
  **1.27**; on, it is 7.86 and 6.69 against `--ok`. Every switch in the app.
- **AND THE RING THAT WENT WITH IT TOOK A RULE WITH IT.** The track's inset
  `--edge` ring is not a ring once the track IS `--edge`, and the on-state
  rule that turned that ring off then had nothing left to turn off.

**AN EMPTY SLOT'S MARK IS FLAT ARTWORK, AND FLAT ARTWORK HAS A SIDE**
(2026-12-11, *"we agreed to use the logo for blanks"* - of a logo that was
there and could not be seen). The wordmark is dark ink on nothing, so it
survived a near-white window and vanished the moment that window became
`--paper`, which at night is `#0E120F`. `--artflip` is the fix and it is a
TOKEN - `none` by day, `invert(1)` at night - because a rule written inside
the dark block exists in one theme only, which is how a page comes to draw
one theme's ink on the other's ground. The opacity went from .22 to .38 at
the same time: a mark nobody can make out is not a mark.

**AND A PRICE A HUNDRED TIMES TOO BIG IS A PRICE IN CENTS** (2026-12-11,
found under the bottle whose price could not be edited). The library held
**7999** for a four-year-old standard bourbon — $79.99 with the point lost
— and the page printed `$7999`. **`L.parseLookup` bands a proof 20 to 200
and even turns an ABV into one; a price it accepts anywhere from 1 to
100,000**, so whatever the service answers is what the library keeps.

- **THERE IS NO SAFE WAY TO SPOT THE DECIMAL POINT ITSELF.** Dividing
  anything ending in 99 by a hundred corrects Georgia Moon at 1699 and
  wrecks Blade and Bow 30 at 1200, which really is twelve hundred dollars.
  So `L.priceFault` does not guess at the number — it reads the two facts
  the entry states beside it: **a standard release is one anybody can walk
  in and buy, and an age is what makes a whisky cost four figures.** A row
  claiming all three contradicts itself, and which of them is wrong is the
  owner's to say.
- **MEASURED ON THE REAL LIBRARY of 807 entries, 631 of them priced: it
  raises 3, and every one is a lost decimal point** — a 4-year-old at 7999,
  a 2-year-old at 3995 and an unaged corn whiskey at 1699. **Zero false
  positives**: the genuinely dear bottles are cleared by their age (Macallan
  25 at 2500, Glenfiddich 30 at 1299) and the limited ones are never asked.
- **IT IS DELIBERATELY THE CONSERVATIVE TEST.** Kilchoman PX at 8999 and
  Silver Grove at 5999 are almost certainly the same fault and are filed
  `limited`, so they go unraised — a check that cries wolf is worse here
  than one that misses, and scarcity is the one field that can honestly
  justify a price with no age behind it.
- **IT RIDES `L.rowFaults`, so it needed no assembly of its own** — the
  shape `caskjunk` and `homecountry` set. The nightly intake already tests
  that door and answers `ask`, so a bad price refuses at the gate AND shows
  in the library scan AND on Tidy your shelf, and inherits the repair and
  the bulk controls. **The repair clears the PRICE, not the category**: a
  four-year-old standard bourbon is an ordinary row and only the figure is
  absurd.
- **AND ECHO SPIRITS HAD ALREADY SURFACED ONCE, misdiagnosed.** Cooper
  offered it as "your dearest" at **$3,995** and this file recorded that as
  a missing door to the price end of a shelf, which it also was. Nobody
  looked at the price. A fault that has already been seen and explained
  away is the hardest kind to find twice.
- **AND ADDING IT PUT `rowFaults` OVER THE 100-LINE CEILING**, at 101, so
  the two fault doors that answer null-or-a-fault are raised on one line.
  The ratchet does not go up (30f).
- **AND THE SIZE CLAIM IN THESE PAPERS HAD NO HEADROOM LEFT.**
  `consistency.js` allows ±0.2 MB and the figure said 3.01 against a real
  3.2101 — the gate was green twenty minutes earlier and roughly 5KB of
  this build crossed it. Both papers say 3.21 now.

**AND A REPAIR THAT THROWS AWAY A KNOWABLE FACT IS NOT A REPAIR** (2026-12-11,
*"Clearly incorrect."*). The price fault shipped with **Clear the price on**,
which is the repair every other row fault has - and the other rows have it
because their field is JUNK. `caskjunk` is a cask field holding `43% ABV`:
there is nothing to put back. **7999 IS 79.99**, and clearing it loses a number
anybody can work out, leaves the entry blank, and hands it to `libfill.js` to
ask the service for the same bad figure again tonight.

- **DIVIDING IS SAFE ONLY BEHIND THE FAULT.** This file's own note said there
  is no safe way to spot the decimal point, and that is true of a BLIND rule -
  `/100` on anything ending in 99 wrecks Blade and Bow 30 at 1200.
  `L.priceMend` runs only on a row `L.priceFault` has already raised, so the
  entry has itself said it is a standard release with no age behind it. On the
  three it raises the answer is $79.99, $39.95 and $16.99.
- **THE FINDING CARRIES THE VALUE; THE DOOR DOES NOT COMPUTE IT.** A finding
  item was `{ key, text }` and is `{ key, text, put }` - so one write door
  serves both repairs, and no table needs a function in it. A finding with no
  `put` empties the field exactly as before, which is what kept eight other
  faults unchanged.
- **AND THE NAME HAD TO MOVE WITH THE BEHAVIOUR.** A door named `clearFieldPlan`
  writing 79.99 is the kind of lie that costs a day, so it is `L.mendFieldPlan`.
  `L.clearFieldLocally` KEPT its name: it still only clears, and renaming a
  function nothing calls is risk for nothing.
- **A ZERO IS A VALUE AND A BLANK IS NOT.** `put: 0` writes 0, because a free
  bottling is a claim; `put: ''` empties the field, because an empty string
  later reads as "somebody answered this". The same line `S.edits` draws.
- **THE MIDDLE OF THE ROAD IS WHERE NO ASSERTION REACHED LAST TIME.** Both ends
  were testable - the fault carries the figure, the plan writes one - and
  dropping `put` from the collector inside `libraryAudit` restores the old
  behaviour with both ends green. That is the call-site hole that put the edit
  bug back one build ago with 9,708 assertions passing; here it is reachable
  without a browser, so the suite drives `L.libraryAudit` and asserts the item
  the press is handed. The mutant reds two assertions.
- **AND THE COMMENT EXPLAINING IT COULD NOT STAY INSIDE THE FUNCTION.**
  `libraryAudit` sat at its 130-line allowance, and a two-line note took it to
  132 - a long comment inside a function counts toward its ceiling. The note
  belongs on `mendFieldPlan` anyway, and collapsing the fault walk to an arrow
  chain brought the function to **129**. The ratchet comes down (30f).
- **`doors.js` TAKES THE FIRST LINE OF THE LAST PARAGRAPH**, so both new doors
  first read as *"NULL, not an empty string, for the emptying half"* and *"IT IS
  A PROPOSAL AND NEVER A WRITE"* - true sentences that say nothing about what
  the function is for. A closing line that states the purpose is the fix, and it
  is the second time in two builds this has been got wrong.

**AND THE ADMIN PAGE'S COLOUR WAS MEASURED BY NOTHING AT ALL** (2026-12-12,
*"yes, do admin.html too"*). Every colour pass in this project walks
`index.html`'s screens - `shots.js` drives `SCREENS`, and `admin.js` checked
wiring and behaviour only - so **4,753 lines carrying their own eight-token
palette and 60 `var()` uses had no contrast check of any kind, in either
theme, from the day the page shipped.** The app's own faults of exactly this
class were each found by opening it at night: `.field` keeping the UA's black
text under `font:inherit`, `.find` painted the UA's grey at 1.02:1, your own
chat bubble at 1.32:1.

- **THE PAGE IS CLEAN, and that is the finding.** 147 marks across all four
  tabs, nothing below AA by day or at night. Its token block is the correct
  shape - eight tokens on bare `:root`, only their VALUES redefined under
  `prefers-color-scheme: dark` - which is the rule `--ink-deep` cost a build
  to learn. So this is a guard rather than a repair, and it is worth knowing
  rather than assuming.
- **AND THE DOCUMENTATION CHECK DOES NOT TRANSFER, which is why this is a
  colour pass and not the button check one floor up.** The admin page's
  controls are deliberately absent from App use - its own entry says *nothing
  in the app can change the library any more, which is why none of these
  controls appear here* - so "is this named control documented" has no
  reference to ask on that page. Measured anyway, in case the shape was worth
  copying: 24 multi-word button labels, of which the chip and `wide` rules
  leave **two**. There is no gap there to close.
- **THE FIRST RUN WALKED 24 MARKS AND PASSED IN BOTH THEMES.** It was sitting
  on *"Not an admin"* and measuring the refusal message four times over,
  because the boot omitted `fbOpts` and the uid is what makes the account an
  admin. A screen switched on and left empty passes every question asked of
  it. So the gate is asserted shut BEFORE anything is measured, the walked
  count is printed, and a count under a floor fails - **a pass that measured
  nothing must not read like a pass**. The mutant that drops `fbOpts` reports
  both guards and names that same 24.
- **AND BOTH THEMES HAD TO BE PROVED SEPARATELY.** A day-only fault and a
  night-only fault are different mutants, and a single pass that happened to
  re-measure one theme twice would catch only one of them. `--sub` broken at
  night reds the night pass and leaves the day clean; broken by day it reds
  the day and leaves the night clean. 37 marks each way.
- **`accent-color` IS MOOT THERE AND SAYS SO.** The question that caught the
  browser's default-blue slider in the app needs a range, a checkbox, a
  progress bar or a meter, and `admin.html` draws none - so a check for it
  could never fail, and a check that cannot fail is not a check.
- **AND MY OWN REGEX DIED IN A TEMPLATE LITERAL.** The walk is handed to the
  page as a template string, where `\d` is not an escape and silently becomes
  `d` - so `[\d.]+` matched no colour, every mark was skipped, and the walk
  returned **0**. The floor caught it on the first run. It needs `\\d` in the
  source, which is the same escaping trap every edit script here has to
  survive.

**AND THE THIRD PAGE THE SITE SERVES HAD NEVER BEEN LOADED AT ALL**
(2026-12-12, *"yes, do privacy.html too"*). `admin.js` grew a colour pass the
day before; `privacy.html` had a favicon check and a host-table check and
**nothing that rendered it**, from the day it shipped on 2026-11-02. It is
also the one page a store reviewer opens without installing anything, which
is the whole reason the file exists. Four faults, and the first one is the
only one that matters:

- **EVERY LINK ON IT WAS 4.27:1** against the 4.5 AA asks of body text,
  because the page was still painted in the app's **PRE-REPAINT PALETTE** -
  `--ink:#1A1613`, `--paper:#F2EDE3`, `--gold:#8C6A2F` - and **four of its
  six tokens existed nowhere in `index.html`**. Its own stylesheet said, in a
  comment, that it carried *"the app's own palette, so the page reads as part
  of it"*. **A COMMENT STATING AN INTENT IS NOT THE MECHANISM**, which this
  file has recorded once already about a nested merge. The app had fixed this
  exact fault in its own `--mute` (4.34, raised for that reason) and its own
  `--gold`; nothing carried either here, because nothing was looking. On the
  app's tokens every pair clears AA, worst 5.39, and links go 4.27 to 5.42.
- **SO THE GUARD IS A COMPARISON BETWEEN THE TWO FILES, NOT A RATIO.**
  Rendering the page catches the ratio, and `admin.js` does; only reading both
  `:root` blocks catches the DRIFT, which is what happens the next time the
  app is repainted and nobody remembers this file exists. `consistency.js`
  holds every token `privacy.html` defines to `index.html`'s value AND its
  name - which is why the policy page now spells `--mute` the way the app
  does. A token it invents is as much a fault as one whose value has moved:
  it is a colour with nowhere to follow from.
- **AND THE APP'S OWN STATUS BAR WAS THE SAME RETIRED COLOUR.**
  `<meta name="theme-color" content="#1A1613">`, a value `index.html` holds
  nowhere else, and **one meta cannot be right in two themes**: the top of
  this app is `--paper`, so a single dark value painted the phone's status bar
  near-black over a pale page by day and a warm brown over a cool near-black
  one at night. Two metas with `prefers-color-scheme` now, written out,
  because a meta attribute does not resolve a `var()`. Found by reading
  privacy.html's palette and asking where its colours had gone.
- **EIGHT TYPE SIZES, THREE OF THEM INSIDE 0.8px OF EACH OTHER** - 14.4,
  14.88 and 15.2 doing three different jobs - and a `.lead` 5% larger than
  body text, which is a distinction nobody can see. **Five now**, and four of
  the five are on the app's own 12/14/16/20/24 scale. The check names the
  scale rather than accepting what it finds, and counts a setting as size,
  weight AND face: dropping the face collapsed the 14px sans table header
  into the 14px serif bold beside it, and those are two different things for
  a reader to meet. Eight settings, measured, **with no headroom** - an
  allowance with slack in it has already rotted (30f).
- **THE PAGE'S ONE STANDALONE CONTROL WAS 97x16.** Every other link on it
  sits inside a sentence, which WCAG 2.5.8 exempts; *back to the app* is the
  only navigation there is and the only way back for somebody who arrived
  from a store listing. **The exemption is three tags HTML itself calls
  prose** - a paragraph, a list item, a table cell - rather than a list of
  this page's own links, and **a footer is a landmark, not a sentence**,
  which is why that control fell outside every rule in this project until
  now. 101x44. And the check says how many links it measured of how many
  there are, because if the exemption swallowed all three it would pass
  having looked at none.
- **PLUS A DEAD RULE**: seven lines styling `code`, for an element the page
  does not have. It listed database node paths once and does not now.
- **AND EDITING THE PAGE RAN NO CHECK THAT COULD SEE IT.** `kindOf` in
  `check.js` mapped `privacy.html` to **nothing**, so a change to it ran only
  the always-run three - which is how a page that finally HAS a rendered
  check still would not have been reached by an edit to itself. It is its own
  kind now, and the `admin` row reaches it.
- **THE WALK IS DEFINED ONCE FOR BOTH PAGES.** It sat inside the admin
  section while one page used it. A third contrast walk in this project is
  the fault rule 30d exists for - there are already two, `shots.js`'s (which
  opens gradients, because the app paints text over artwork) and this simpler
  one - and the third would have been written the day somebody repainted,
  with nobody able to say which of the three was right.
- **AND THE MUTANT THAT WOULD NOT FIRE WAS THE WRONG MUTANT.** Taking
  `overflow-x:auto` off the table's wrapper changed nothing, and this file's
  own rule says a mutant that does not fire is either wrong or standing on a
  bug. It was wrong: measured at 390px the table is **358px wide with a
  358px scrollWidth** - three columns of short prose wrap to fit, so the
  wrapper is insurance rather than a fix and removing it is correctly
  invisible. A long unbroken node path - the shape this page used to carry -
  takes it to **461 wide in a 390 frame**, and a card at `width:140%` fires
  the other half. Deciding which of the two it was cost one probe; trusting
  the green would have cost the check.
- **THE HEX RATCHET WAS COUNTING PROSE, and explaining a colour tripped it.**
  Writing *"`#1A1613` was the ink of the palette the app had before"* into a
  comment put the count at 92 against an allowance of 90 - the identical
  lesson the `!important` ratchet three lines below it learned in 2026-09-28
  and this one never did. **A hex inside a comment is a measurement being
  explained, not a colour anybody painted.** Eight of the file's hexes live
  only in prose. Measured the same way the ratchet comes **DOWN, 90 to 86**,
  which is the only direction it moves, and it still fires on a real new
  colour in a real rule.

**A FAILED READ IS NOT A FACT, AND THE BUDDIES TAB DREW ONE AS THE OTHER**
(2026-12-13, *"All of may shared buddy status have gone red. Fix it."*).
Every light went red at once on a shelf whose database was entirely intact
- **five people had granted him, six could read his**, every grant mirrored,
and the rules permit every read the app makes. `fbChildrenOf` catches a
failed enumeration and **returns an empty list**, so "the read did not land"
and "nobody shares with you" arrived at the drawing as the same thing.

- **THE EVIDENCE WAS ALREADY BEING KEPT.** `S.buddySeen` is who shared last
  time and `rememberBuddies` only ever adds to it - and the comment beside
  that call already said *"an empty answer is the failure this survives"*.
  It was distrusted enough not to be WRITTEN DOWN and still drawn as fact.
  `L.shareUnknown` is that same reasoning applied to the drawing.
- **"NOBODY" IS THE ANSWER THAT GETS BIGGER WHEN A READ HAS NOT LANDED**,
  which is this file's oldest lesson about a missing read, met one floor
  lower than usual: not a judgment built on absent data, but a NETWORK
  FAILURE flattened into a value before any judgment began.
- **THREE LIGHTS, BECAUSE THERE ARE THREE.** Green you can see theirs, red
  they have not shared, muted where nothing came back. A red light is a
  CLAIM ABOUT SOMEBODY and this app may only make it when it has heard from
  the database; the tile says "not loaded" rather than "nothing back yet",
  and the masthead says the read did not load rather than counting nought
  and telling him to **ask people who had already shared**.
- **AND NO CHECK HERE COULD HAVE SEEN IT.** Every check grades the code
  against a snapshot and the fault is in what the NETWORK did; `livescan.js`
  reads the live database and found the graph consistent, correctly. It was
  found by reading the catch.

**AND THE MEMORY THAT FIX RESTS ON WAS KEPT BY NOTHING** (2026-12-18,
*"Just after a new build, those buddies are red on first open then green
after looking at a different page and going back."*). `L.shareUnknown` reads
`S.buddySeen` and nothing else, and **`buddySeen` was in no key list at
all** - so `rememberBuddies` computed it, called `save_`, and `save_` wrote
every key but that one. The comment beside it promises *"the next cold start
begins knowing where to look"*; there was no cold start that knew anything.

- **A NEW BUILD IS THE ONE THING THAT RELOADS AN INSTALLED APP**, which is
  why that is exactly when he met it and why it had never been seen
  otherwise. A warm app keeps `S.buddySeen` in memory all session, so the
  defence works perfectly right up until the page is replaced.
- **THEN THE FIRST EMPTY ANSWER HAD NOTHING TO CONTRADICT IT.**
  `SHARED.unknown` starts TRUE and the tile reads it, so a read still in
  the air draws MUTED, correctly - the red needs a read that LANDED empty,
  which `L.shareUnknown([], {})` reports as known. Going to another screen
  and back redraws after the real answer has arrived, which is the going-
  green half of what he saw.
- **PROVED ON THE DISK, NOT BY READING.** Set two names, call `save_`, read
  `localStorage`: `kb.buddySeen` is **null**, index in `KEYS` is **-1**, and
  a neighbouring key written by the same call is there - so the probe itself
  is sound. The same shape as Cooper's conversation, capped at forty turns
  under a comment claiming it survived a reload while `guide` sat in no key
  list either.
- **IT IS DEVICE-LOCAL AND MUST NOT SYNC.** `L.forgetBuddy` DELETES a key,
  and a merge can only add, so a buddy this device removed would come
  straight back from the other one. The same reason `pourAsks` stamps
  rather than deletes, met from the other side.
- **AND THE GUARD IS THE RULE, NOT THE KEY.** A function whose name begins
  `remember` and which calls `save_` is promising exactly that every key it
  assigns survives the page, so `consistency.js` reads those bodies and
  holds their keys to `KEYS` - 176 checks became **177**. Two members today
  and one of them was broken; `rememberMiss` writes module-level maps and
  says in its own log that it lasts until a reload, so it is not one. A
  general "every key assigned on `S.` is in `KEYS`" check was measured
  first and is **23 keys**, nearly all of them transient view state - an
  allowance list that size is the curation a check is meant to replace.
- **AND THE BEHAVIOUR IS THE WALK'S, because `load()` is screen code** (rule
  30) - the one place in this project that can ask the DISK rather than the
  engine. Three claims, three messages: that `save_` wrote anything, that it
  came back, and that an empty answer with somebody remembered still reads
  as a read that has not landed. The mutant is the key taken back out and
  it reds all three.
- **ONE CASE IS HONESTLY NOT COVERED.** The update to the build that FIXES
  this still has nothing on disk when it first opens, so the red can appear
  once more on that one load and never again. There is no way to recover a
  memory that was never written.

**AND A BUDDY COULD NOT BE REMOVED** (2026-12-13, *"We need a way to delete
a buddy, I don't see one."*). The tile's switch has only ever revoked what
**you** grant, so somebody who shared with you stayed on the tab for ever
with no control that took them off. The rules had allowed the other half all
along - both share nodes let the person on the RECEIVING end delete, and
only delete - so nothing in the database had to change.

- **BOTH DIRECTIONS, ON THE PERSON'S OWN PANEL** (his call, asked before it
  was built). `fbDropBuddy` goes through `fbRevoke` for the half that
  already existed rather than spelling those two removes again (30d).
- **IT IS APPENDED BY `buddyBody`, NOT DRAWN INSIDE THE PANEL**, because
  `buddiesOnePanel` returns early for somebody whose shelf has not landed -
  and that is exactly the person somebody most wants to remove, so a control
  drawn in one branch would be missing where it is wanted most.
- **AND THE MEMORY HAS TO LET GO.** `L.forgetBuddy` takes them out of
  `S.buddySeen`, or the empty answer that follows reads as a failed read for
  ever by the rule directly above, and the probe keeps asking after a grant
  this device itself deleted. The two doors meet in an assertion.
- **`confirmDelete` GAINED AN OPTIONAL THIRD ARGUMENT** so a delete can say
  what it costs where the name does not - the shape `confirmAsk`'s fourth
  argument already has. A removal that cuts both ways has to say so before
  it is pressed.
- **THE WALK PRESSES IT**, because the whole of it is screen code (rule 30)
  and the tab passed every layout check with no way off it.

**AND `window.scrollTo` MOVED NOTHING, ON EVERY SCREEN, FOR AS LONG AS THE
LAYOUT HAS BEEN THIS SHAPE** (2026-12-13, *"Clocking a distillery on the map
needs the page to scroll up to the list."*). `.screen`'s own comment says it:
*"The active screen is the only thing that scrolls, inside a body sized to
the viewport."* So the `window.scrollTo(0, 0)` closing `show()` was a line
claiming to do a thing it could not do, and **every forward arrival landed
wherever that screen had last been left**.

- **IT SHOWED UP ON THE MAP BECAUSE THAT IS WHERE IT IS WORST.** A pin
  filters the shelf and goes there, so the list it had just built was off
  the top of the screen and the tap read as having done nothing.
- **THE SECOND SPELLING WAS ALREADY THERE**, on another path to the shelf:
  `show('shelf')` followed by that screen's own `scrollTo({top: 0})`. One
  place fixing the symptom it happened to meet is how a third gets written
  (30d); the reset is in `show()` and the copy is gone.
- **NOT ON THE WAY BACK, which was right BY ACCIDENT.** Nothing scrolled a
  screen, so returning from a bottle to the shelf kept your place in the
  list. That is worth keeping deliberately, so the reset asks `isReturn`
  and `_navBack` - and the walk holds BOTH halves, since a fix that reset
  on the way back would pass a check that only looked forward.
- **AND THE CHECK REFUSES A SHELF TOO SHORT TO SCROLL.** Parking it at
  400px and finding 0 means the reset is satisfied by the starting state,
  which is a check that cannot fail; it reports vacuous rather than green.

**A RECAP THAT DOES NOT KNOW A LINEUP READS A CARD AS A WANDERING MONTH**
(2026-12-13, *"Any recap should know about a lineup as part of the story. A
calendar is intentionally variable where a tasting at a distillery would be
focused."*). A lineup glass is logged as an away pour stamped `ln`, so the
writer met six unrelated whiskies in a fortnight with nothing saying they
were one thing - and **variety read as restlessness**.

- **THE DISTINCTION WAS ALREADY IN THE RECORD.** `L.lineupNew` has always
  written `days`, so a card over DAYS is a calendar whose variety belongs to
  the card, and one drunk in a SITTING is a set chosen to hang together.
  `L.lineupShape` derives it rather than storing a kind - a second answer to
  a question the record already holds is one that can disagree with it.
- **NAMED ONCE PER SESSION, THE WAY A FLIGHT IS**, not once per glass, and
  the loose pours beside it are untouched. `latelySessions` takes the
  lineups OPTIONALLY, so handed none it behaves exactly as it did - which is
  what made it safe to leave every other caller alone.
- **THE SHAPE TRAVELS AS A SENTENCE, NOT AS THIS APP'S WORD.** The service
  is told what a calendar IS, so the writer needs none of this vocabulary;
  `recap.gs`'s rules now say a calendar's variety is the card's.
- **AND A GLASS POINTING AT A CARD THIS DEVICE HAS NEVER SEEN NAMES
  NOTHING**, rather than inventing a title for it.

**AND COOPER HAD NO DOOR TO THE LOG AT ALL** (*"Cooper should understand
this part of the history too"*). Every tool he held read the SHELF - what
somebody owns - and "what have I been drinking" fell through to the
catalogue. `read_their_history` reads through the **same doors the recap
does**, `latelySessions` and `lineupGroups`, so he and the paragraph on
Taste cannot disagree about what a month held.

- **NO DATES, ONLY AN ORDER**, which is the rule the write-up already
  follows: a pour is often logged long after it was drunk.
- **A QUALITY HE INVENTS IS REFUSED**, never answered as the default - a
  tool that quietly answers a different question from the one it was asked
  is worse than one that says no.
- **`guideOpen` IS SCREEN CODE AND A TOOL NOT DISPATCHED COMES BACK REFUSED
  RATHER THAN THROWING**, so nothing but a press can tell a wired door from
  a named one. The mutant that unwires it reds the step.
- **AND THE RULES-VERSION GUARD EARNED ITS PLACE.** A kept write-up carries
  the rules version it was written to, so changing `recap.gs`'s rules
  without bumping `L.LATELY_RULES` leaves every stored paragraph counting
  as current and **nobody ever sees the new rules**. 9 to 10, hash recorded.

**A CURATED LIST CAN ONLY CHECK WHAT SOMEBODY REMEMBERED TO CURATE**
(2026-12-11, *"Did you update the App Use with the new feature and other
recent updates?"*). Two checks guarded named controls and both were ABOUT
the list: one asked whether a name on it is documented, the other whether a
name on it is still drawn. Neither could ask the question that mattered -
**a control nobody added is a control neither of them has heard of.** `Show
me what contradicts itself` had been on Settings for weeks with no App use
entry and no entry on the list, so the nine faults it raises reached a
screen nobody could look up.

- **SO THE NEW CHECK READS THE APP AND NOT THE LIST**, and found **29**
  named buttons the list had never heard of. Thirteen were already described
  in App use and simply sat on no list, so nothing checked whether the app
  still drew them; **sixteen were described nowhere at all** - both import
  doors, both exports, clearing the shelf, resetting your changes, signing
  in, the log, the update check. Most of Settings.
- **EVERY EXCLUSION IS A RULE RATHER THAN A NAME**, which is the whole
  difference between this and the list it backs up. A one-word label is a
  verb in a row of controls; a `chip` is a filter, a tab or a pick, read in
  the row it sits in - both are check 21's own line, that a chip or an icon
  is not something anybody looks up. **A `wide` BUTTON FILLS A DIALOG** and
  is read with the sentence above it: *Delete it* and *Keep it* are a pair
  answering one question, not two controls somebody searches the help for.
  Measured before the rule was written: **60 of the 98** undocumented labels
  were wide.
- **AND A DISMISSAL SAYS ONLY "no"** - a button whose only act is
  `closeModal` carries no behaviour to document. Detected rather than
  allowed, because a named exemption for each one would be exactly the
  curation this check exists to stop needing. Two allowances are left,
  each with its reason, and a second check fails one that stops being drawn.
- **THE LABEL IS NOT THE WHOLE TEST - THE CLASSES ARE.** `Sign in with
  Google` is drawn TWICE: `btn wide btn-gold` in the sheet that asks you to
  sign in, and `btn btn-sm btn-gold` as a card control on Settings. The
  first is a dialog's answer and the second is a named control, and only the
  class string tells them apart.
- **AND THREE OF MY OWN MEASUREMENTS OF THIS WERE WRONG BEFORE ONE WAS
  RIGHT.** The help is not one array - the check reads a contiguous slice
  from `L.FEATURES` to `L.REFERENCE`, and a scan that concatenated the four
  doc groups still missed what sits between them. Worse, a bracket-depth
  parse of `CONTROLS` ended early on a `[` inside its own comments and
  reported that a name I had just added was absent. **The mutants were the
  only trustworthy evidence**: appending a letter to an App use term left
  the phrase still inside it and passed, which is a guard satisfied by the
  sentence meant to break it.

**A CATEGORY IS A PLACE, AND NOTHING CHECKED IT** (2026-12-11, *"in admin I
found a number of bottles that had mismatched data - mostly were scotch
labled as bourbon"*). Bourbon is made in the United States and Scotch in
Scotland - 27 CFR 5.22 and the SWR, law rather than habit - so a bottling
whose own distillery sits in another country is filed wrongly. **Highland
Park 15 Year and Laphroaig Cairdeas, both filed as bourbon**, plus a Teeling
single pot still as bourbon, two Australian malts as american single malt
and a Canadian rye as rye: **nine of 824 rows.**

- **`L.regionFault` ASKED THE SAME QUESTION OF THE WRONG FIELD.** It reads
  the REGION, and **562 of 822 rows carry none** - so it caught two of the
  nine and was blind to the rest. The distillery is on 817 of 824.
- **IT RIDES `L.rowFaults`, WHICH THE INTAKE ALREADY REFUSES ON.** That is
  the whole reason this needed no new assembly: the nightly intake tests
  `L.rowFaults` and answers `ask` for a row that contradicts itself, so the
  finding refuses at the door AND shows in the library scan AND on Tidy
  your shelf AND inherits the repair and the bulk controls - the shape
  `caskjunk` set.
- **`houses` IS OPTIONAL AND THAT IS WHAT MADE IT SAFE.** Handed no table
  `rowFaults` answers exactly as it always did - measured: 0 findings - so
  eight call sites did not have to change together.
- **AN EMPTY TABLE MUST ANSWER NOTHING, NOT EVERYTHING.** Against no map
  every bottling looks misfiled, which is this file's oldest lesson about a
  read that has not landed. `L.houseCountries` answers `{}` and
  `L.homeFault` answers null for a house it does not know; 136 houses place
  601 of 822 rows, which is 73% and is stated rather than implied.
- **IT READS THE HOUSE, NEVER THE NAME.** *Starward Lagavulin Cask Finish*
  is an Australian malt finished in Lagavulin casks - a name test would
  call it Scotch. Asserted, because it is the trap this check invites.
- **AND A BOTTLER IS RAISED, NOT EXEMPTED** (*"Raise it, judge it once"*).
  Barrell Craft Spirits is a US blender bottling sourced Canadian whisky,
  so dist and category genuinely disagree. A list of bottlers in code would
  be a second list to maintain and would hide a real fault at one of them;
  the scan's verdicts already exist for exactly this, so it is judged once
  and never returns.
- **AND THE GUARD THAT POLICES IT HAD A HOLE.** `consistency.js` follows
  helpers out of `rowFaults` with `/L\.(\w+)\(p\)/` - an exact `(p)` - so
  `L.homeFault(p, houses)` was invisible and its words read as *"words for a
  fault nothing emits"*. Widened to `\(p[,)]`.

**AND COOPER HAD NO DOOR TO THE DEAR END OF YOUR OWN SHELF** (2026-12-11,
*"no - why would you suggest that? I'm looking for MY 3 dearest rye"*).
`read_their_shelf` offered the peatiest, the strongest, the oldest and the
most sherried, and **no price**. So the question had nowhere to go and fell
through to the catalogue ground, which is 800 entries: he answered with Echo
Spirits at **$3,995, a bottle BZ does not own**, and then pitched it.

- **`L.SHELF_ENDS` GAINED A RUNG, which is all the price half was.** `msrp`,
  the only price this app holds - what somebody paid is recorded nowhere.
- **AND THE DOOR TAKES A CATEGORY**, because "the dearest" across a whole
  shelf cannot answer "my dearest rye". `L.typeKey` settles it, the one
  place a category string is settled.
- **PORTRAIT, TASTE AND OPENINGS IGNORE IT, AND SAY SO.** Each reads the
  whole shelf by construction. **`taste` was the trap**: it took its count
  from the narrowed population while its axes read the whole shelf, so it
  would have reported the shape of 356 bottles under a count of 40 - two
  answers to one question, caught by the assertion that demanded they
  agree.
- **AND THE ANSWER STATES ITS OWN POPULATION** - `of`, `owned` and
  `whole_shelf` - so the far end of a third of a shelf can never be
  reported as the far end of the shelf (rule 13d).
- **THE TOOL SAYS THE RULE IN WORDS**: a question about what they own is
  answered from this door and nothing else, and a bottle they do not own is
  only ever offered when they asked what to buy, which is `openings`.

**YOUR OWN WORDS WERE CHROME TEXT PAINTED IN PAPER** (2026-12-11, *"cant
read my side of the chat"*). `.said.mine .bubble` draws on `--ink-ground`,
which does NOT flip at night, and took `--paper` for its text, which does:
**#0E120F on #242C26, 1.32:1.** The `--ink-deep` fault a fourth time, and
`--felt-ink` is the answer the nav bar and the section band already use -
14.47 by day, 11.79 at night.

- **AND NO CHECK COULD HAVE SEEN IT, because Cooper opens every thread
  himself.** A fresh guide screen holds only HIS bubbles, so the one mark in
  this app drawn on a chrome ground had **never been rendered** by any pass -
  the same hole as the shelf opening on its tiles and the payout drawn by
  `renderPayline`. `shots.js` has a `said` setup that writes a turn of your
  own through `L.guideThread`, and **it fails if no such bubble appears**: a
  setup whose render ignores it is a fixture proving nothing, which is how
  this went unmeasured in the first place.

**AND CLEARING A LIST CLEARED EVERYTHING EXCEPT THE PAGE COUNTING IT**
(2026-12-11, *"clearing the list does not actually clear the list"*). The
state cleared and persisted all along - asked directly, the disk read `{}`.
The tools page BEHIND the modal was never redrawn, so its button still read
*"Searches that found nothing (2)"*, and pressing it reopened the modal from
the list captured in **that button's own closure** - so the words came back
and the control looked dead.

- **REDRAWN THROUGH `showShelfTools`**, the one door that draws that page,
  rather than patching the button's label - which would have left the stale
  closure behind it.
- **AND THE WALK DRIVES IT AS CLICKS.** A check that calls the handler
  cannot tell a cleared list from a redrawn page, which is the entire
  fault; the mutant reports *"after Clear the list the page still offers the
  button and still shows the words"*, which is what BZ photographed.

**AND STARTING A NEW CONVERSATION DESTROYED THE OLD ONE WITH NOTHING SAYING
IT HAD EXISTED** (2026-12-11, *"where does the last convo with cooper go? I
said start a new and there is no evidence on how to get back to the prior"*).
`startNewGuideChat` wrote `S.guide = L.guideFresh()` and saved at once. The
confirm did say the words could not be brought back, so the app was honest -
and the toast said *"Started again"* with no Undo, which this app offers for
a pour and a score.

- **THE LAST THREE ARE PARKED, AND THE TAB ROW IS THE EVIDENCE.**
  `L.guidePark` puts the one you are in away rather than destroying it,
  `L.GUIDE_PAST_MAX` is three, and `L.guideTabs` is the table `tabChips`
  draws - the one door that draws all three tab rows in this app, now four.
- **A CONVERSATION IS NAMED BY THE FIRST THING YOU SAID.** Cooper opens
  every thread himself, so his first line is a greeting and says nothing
  about which conversation this is. **A date cannot do this job**: two
  conversations on one day read identically and you would have to open one
  to tell them apart. `L.GUIDE_LABEL_MAX` is 16, which is what four chips
  share at 390px.
- **A GREETING IS NOT A CONVERSATION**, and that is the same question
  `L.guideCanClear` already asks - so `L.guidePark` asks it through that
  door rather than spelling it again. It also means **the label always
  exists**, which is why no timestamp and no migration were needed.
- **SWITCHING IS A SWAP, NOT A RESHUFFLE.** The one you open becomes the
  conversation you are in and the one you leave takes THE SLOT IT VACATED.
  Parking it at the front instead moved every label on the row, so the chip
  you pressed last is somewhere else next time you look - **a tab that moves
  when you press it is not a tab.**
- **AND THE QUESTION IS ASKED ONLY WHERE SOMETHING IS LOST.**
  `L.guideAskOnNew` answers nothing until the list is full, and then names
  the conversation that would go, by its own words. A question asked when
  nothing is at stake teaches people to press through the ones that matter.
- **THE WHOLE OF IT IS SCREEN CODE AND THE SUITE CAN SEE NONE OF IT** (rule
  30) - the row, the write, the redraw. The walk drives it as CLICKS on the
  real chips and the mutant that destroys the thread reports five failures,
  one of them in BZ's own words: *"nothing on the screen says a past
  conversation exists"*.
- **AND MY OWN CHECK BROKE THE APP'S MODAL HOST.** "Any modal on screen is
  somebody else's" is right - a step measuring *did this ask me something*
  cannot tell its own modal from one an earlier step left standing - but
  `#modal` is a SINGLE PERSISTENT node in the markup, so removing it left
  every later `confirmAsk` writing into null. `closeModal()` is the door,
  and the overlay's `on` class is the question.
- **AND `privacy.html` SAID "the last forty turns and no more"**, which was
  true of one conversation and understates four. Every claim on that page is
  read off the code, so it moved with it.
- **THE ROW BELONGS IN THE BOTTOM CLUSTER, NOT ABOVE THE THREAD**
  (*"i expected those new tabs to be at the bottom with the other 2
  buttons"*). It was put at the top because that is where this app's other
  three tab rows sit - and **Start a new conversation is at the BOTTOM**, so
  the control that PARKS a conversation and the controls that RETURN to one
  were at opposite ends of one screen, which reads as two ideas. It is its
  own row rather than a fifth chip beside the replies: a tab and a reply are
  not the same kind of thing, and four of them cannot share a 390px row -
  *Start a new conversation* alone takes most of it.
- **AND MOVING IT BROKE A CHECK, WHOSE DIAGNOSIS WAS WRONG TWICE OVER.** The
  box check reported the talk *"stranded 57px above what comes under it"* -
  `hug()` measures from the last bubble to `#guideChips` and the tab row now
  sits between them. The first theory was that `row.hidden` was cancelled by
  `.chiprow{display:flex}`, the same weight as the UA's `[hidden]`; measured,
  that is FALSE - `display` computes to `none` and the row has no height. The
  real cause was **this build's own walk step parking three conversations and
  never clearing them**, so every step after it met a tab row it knew nothing
  about. A step that changes app state cannot be trusted about what it
  measures, and neither can the steps after it - which this file already
  says, about a step this one then repeated.

**A LINEUP IS SOMEBODY ELSE'S CARD, AND THE REVEAL IS THE POUR**
(2026-12-11, *"Build it"*, after four rounds on the mockup). An advent
calendar, a flight at a bar, a tour at a distillery: several pours tasted
together that are not off your own shelf, which is what neither **Out** nor
anything **At home** was. `L.lineupNew` is the record and `L.lineupSlots` is
what a screen draws.

- **PHOTOGRAPH THE CARD FIRST, AND BLIND BECOMES A SETTING RATHER THAN A
  MECHANIC.** Every bottling is held from the start, so a score given on day
  7 lands on the real whisky; `hidden` is the SCREEN withholding a name, and
  it follows the TASTING and never the calendar - revealing a day because
  its date has passed would spoil the days you have not drunk, which is the
  one thing blind is for. Opening a glass IS pouring it.
- **ONE NUMBER IS TYPED AND THE REST FALLS OUT OF IT.** `L.lineupSplit` says
  how many glasses each day holds, because the card already knows how many
  bottlings it has and two numbers plus a card of twelve can contradict each
  other. The remainder falls on the EARLY days - a card that does not divide
  runs short at the end rather than in the middle - and more days than
  bottlings is not a slower pace, it is empty days, so the days are capped
  at the pours.
- **`L.lineupNext` IS A DEFAULT AND NEVER A GATE.** Missing a day and
  catching up on your own, or skipping ahead and coming back to the backlog,
  are both the ordinary way a calendar gets drunk, so any slot pours in any
  order and the card above the list is a suggestion.
- **THE PROGRESS CANNOT LIVE ON THE SHARED RECORD.** The lineup is published
  once and never moves; which slots a person has drunk is `S.lineupMine`,
  their own, because somebody on day 3 must not see what another participant
  uncovered on day 9. Scores and notes are each account's own for the same
  reason - the shared half is the CARD, not what anybody made of it.
- **AND A GUEST IS PUBLISHED TO NOBODY, which the first version got wrong.**
  `g` holds guest KEYS and a guest key is built out of the name the host
  typed, so `shareLineup` was about to put a guest's name into a record every
  buddy of that account reads - against this file's own oldest rule about
  guests, and the reason `view/<uid>` carries none either. The share strips
  it AND `firebase-rules.json` refuses a field nobody named (`$other:
  false`), with a mutant rule set in `rulestest.js` for each half: a
  guard in one place only is a guard one edit undoes.
- **A GLASS IS AN AWAY POUR WITH THE LINEUP NAMED ON IT.** `L.lineupPour`
  asks `L.awayPour` - the bottling may be one you own and may not, which is
  a question already answered in one place - and stamps `ln` and `slot`.
  **`fl` WAS NOT REUSED**: two meanings under one field is the trap `with`
  already carries, and `L.pourEditable` had to tell them apart. A lineup
  glass is HALF editable, which is the real distinction: the NIGHT is yours
  because catching up late is ordinary, and the place and the room are the
  LINEUP'S, said once about all of its glasses, so stamping them onto one
  glass would count the same evening twice.
- **FIVE WORDED TABS DO NOT FIT A PHONE.** Measured at 390px: the five want
  381 of the 358 there are, so the last wrapped alone and `.chiprow`
  stretched it across the width. **History became a mark**, because it is
  the one of the five that is a look BACKWARD rather than a place you are -
  and `.chiprow .chip{min-width:0}` (0,2,0) beats `.iconchip{min-width:44px}`
  (0,1,0), so the tab row sets its own floor and the row slides rather than
  wraps. The word survives as the title and the aria-label: one drawing is
  still something somebody has to read.
- **THE SLOT ROW IS THREE GRIDS AND ONLY ONE OF THEM IS SAFE.** A day COLUMN
  on a one-a-day calendar, a day BAND where a day holds several glasses, and
  no day at all for one sitting. The two that HIDE the day label lose a grid
  row, so they are the two that fall under the tap floor - 38.2px on the
  mutant that drops `min-height:44px`, while the plain calendar passes
  because its visible day label makes the row tall enough by accident. Three
  `SCREENS` rows, and the mutant reds exactly the two at risk.
- **A HIDDEN SLOT DRAWS NO EDGE AT ALL.** `.item::before` is the type's
  colour down the left of every row and would say WHAT THE BOTTLE IS before
  it is poured. Repainting it `--line` was the first attempt and the mark
  check refused it at **1.59:1** on its first run - the hairline token doing
  a boundary's job, the same fault 27 borders moved for - and `--edge` would
  have been a mark claiming to mean something. **A mark that means nothing is
  not drawn.**
- **AND THAT FOUND A HOLE IN THE MARK WALK ITSELF: an unpainted
  pseudo-element still computes a `backgroundColor`**, so a rule that turns
  one off left a colour sitting there to be measured and failed a mark
  nobody can see - the same shape as a child of a hidden panel computing its
  own display. It skips `display:none` and `content:none` now, and the
  walked count is printed so a skip cannot quietly empty the check.
**AND OPENING IT FOUND THREE THINGS 347 CHECKS AND 9,622 ASSERTIONS DID
NOT** (2026-12-11, the build after it shipped). Every one of them was
visible in the first two minutes of using the screen, and none of them is
the kind of thing a check here looks for.

- **THE SHEET PROMISED A NOTE AND OFFERED NOWHERE TO WRITE ONE.** Its
  closing sentence reads *"Nobody else in the lineup sees your score or
  your note"*, the App use entry said the same, and the control did not
  exist - *"4) individual notes"* was in the design and was simply not
  built. **A missing control is not a bad mark**, which this file already
  says about the bottle's state picker, so the layout passes measured the
  marks that were there and all 347 were right.
- **IT LIVES ON THE SLOT, BECAUSE A LINEUP GLASS HAS NO OTHER KEY.** A
  personal note already has a home - `S.edits[k].userNote`, keyed by
  CATALOGUE key - and `L.awayPour` resolves one only for a bottle **on your
  own shelf**, which a lineup is by definition not. So `S.lineupMine`
  carries it beside the pour stamp: no second map, no new sync key, and it
  is yours by construction since that node travels in nothing published.
  `L.lineupSetNote` is its own door beside `L.lineupMark` because writing
  and pouring are two acts - a note may be written before the glass is
  logged, after it, or changed - and `L.lineupMark` now MERGES onto the
  slot rather than replacing it, which was quietly throwing the note away.
- **AND THE ROW SAYS `noted`, IN THE CELL THAT ALREADY CARRIES STATUS.** An
  eighth child takes an eighth track, which is the constraint this file
  records about the shelf row; the status column took its 20px off the date
  column, which only ever holds a date. A note nothing announces is a note
  nobody opens the row to find - the fault a parked conversation had.
- **`S.lineupMine` IS A MAP OF MAPS AND THE MERGE IS ONE LEVEL DEEP.**
  `mergeSyncValue` ends in `Object.assign({}, local, remote)` and every
  other map in `SYNC_MERGE` is FLAT, so a lineup drunk on the phone on day
  3 and on the laptop on day 4 **lost one of the two**, and a slot already
  drunk came back undrunk - the shared record telling somebody to pour a
  glass they have had. The intent was written down and the mechanism did
  not honour it: `SYNC_MERGE`'s own comment says *"Replacing would lose
  whichever device pushed second"*. It has its own branch now, like
  `scores` and `resets`. **A comment stating an intent is not the
  mechanism**, and nothing here could see the gap because no check syncs
  two devices through a nested map.
- **AND A LINEUP WITH NO PLACE SAID "no place".** `rec.at || 'no place'` -
  announcing an absence rather than reporting a fact, and the COMMON case
  is the one that got it, since a calendar tasting is typically virtual.
  `L.pourContext` already draws this line for a pour by filtering its empty
  halves; this was that rule written fresh in the one place it was broken,
  **and an assertion had frozen the wrong behaviour in** - a test written
  from the code rather than from what the screen should say.

**GUESSING WHAT IS IN THE GLASS, AND TYPING THE CARD** (2026-12-11, *"If
blind we often try to guess type, proof and cost. Should we allow manual
entry in addition to the photo?"*). Both halves were missing for the same
reason: the only way into a lineup was a photograph, and the only thing a
blind glass did was withhold a name until you pressed.

- **AND A PRICE IS JUDGED BY A FLAT $10, NOT A SHARE OF IT** (2026-12-11,
  *"We can band price within $10"*). A quarter either way was the first
  answer and is too loose where it matters: measured on the 648 priced
  entries the median is **$80**, so it accepted $60 and called that a win.
  **A percentage gets easier exactly where the guessing is hardest** - a
  quarter of $500 is $125 - which is why the band is flat. $10 is 13%
  either way at the median and 10% at $100, where 70% of the catalogue
  sits; at the 90th percentile of $210 it is tight, and 93% are under $250,
  so it bites on few.
- **THE THREE THINGS PEOPLE GUESS ARE THREE THINGS THE APP HOLDS.**
  Measured on the real catalogue of 824: type on 822, proof on 814, the
  maker's price on 648. `L.GUESS_ASK` is the table and **price is the
  weakest of the three AND the wrong kind of number** - it is what the
  maker asks, not what a bar charges - which is why the lineup says for
  itself which it asks rather than asking all three always.
- **WHICH QUESTIONS IT ASKS IS PICKED WHEN THE LINEUP IS BUILT** (*"I pick
  when I build the lineup"*), so `ask` is on the SHARED record: everybody
  tasting one card must be asked the same things or two people's tallies
  are not about the same game. **`firebase-rules.json` therefore grew a
  fourth optional field** - `$other: false` refuses a field nobody named,
  so a required one would refuse every record an installed copy sends
  without it, which is the slug cap that refused 45 writes in a day.
  `rulestest.js` has three emulator cases and a mutant that unbounds it.
- **AND MY OWN MUTANT CUT ANOTHER ONE IN HALF.** Inserted between the
  guest-list mutant's `d = base()` and its `out.push`, my `d = base()`
  stole the object - so the guest mutant would have pushed a rule set with
  its hole already closed and been reported as an undetected break. A
  mutant list built by mutating one shared variable is a list where any
  insertion can silently disarm its neighbour.
- **`L.lineupAsks` IS THE ONE DOOR and it answers nothing for a lineup that
  is not blind.** A guess about a name already printed on the row is not a
  guess, and that rule lives in the engine rather than in each screen that
  draws the questions. The switches are GREYED rather than hidden when
  Blind is off: a control that disappears is a control nobody knows they
  had.
- **THE GUESS IS ASKED FIRST, ON THE SAME SHEET, AND POURING COMMITS IT.**
  `lineupOpen` hands a hidden slot to `lineupGuessSheet` and the name is
  nowhere in that sheet - which is the whole feature, since a guess made
  after the reveal is not a guess. Pouring is still ONE act: no extra
  press, and every field left blank records no guess and reveals the glass
  in one tap, which is what somebody catching up on four days at once
  will do.
- **A FACT THE APP DOES NOT HOLD CANNOT BE GOT WRONG.** `right` is true,
  false or **null**, and the null is the one that matters: the maker's
  price is absent for a fifth of the catalogue and always absent from a
  photographed card, so `L.lineupTally` counts only what could be judged.
  A card the library knows little about reports a small denominator rather
  than a bad score - which is rule 13d about a population, applied to a
  game.
- **GRADED AGAINST THE RECORD'S OWN FACT, catalogue second.** `L.lineupFact`
  asks the pour first because that is what every participant was published:
  two people cannot be marked against two different answers for one glass.
  The catalogue only fills what the card did not say.
- **PROOF IS GUESSED AS A BAND, NOT A NUMBER.** `L.PROOF_BANDS` already
  exists - it is the five filter pills - and 114 against 115 is the same
  whisky to anybody guessing. Asking to the point would be a question
  nobody can win, and inventing a tolerance for proof would be a second
  spelling of a scale the app already has.
- **AND THE TYPE CHIPS COME FROM `L.reelFaces`**, which is the one place
  that says what categories may be put in front of somebody - so the bar
  shelf setting governs the guess too and a whisky machine does not offer
  tequila as an answer. `any` is dropped: that is a filter's word for no
  choice, and declining to guess is leaving it blank. **The first draft
  called a type table that does not exist** and `lint.js` passed - nothing
  in this project lints a property read off `L.`, so a misremembered engine
  name is caught only by running the thing. The paper check caught the same
  name written here, which is why it is described rather than spelled.
- **THE CARD IS AN EDITABLE LIST OF NAMES, however it arrived** (*"Both: a
  way in, and editable after a photo"*). `L.lineupFromLines` reads one
  bottling a line, stripping the numbering people actually type, and the
  textarea is PRE-FILLED by the photo read - so one control answers two
  things that were both missing: a card that arrived as text or was read
  out at a bar had no door at all, and a misread name could only be fixed
  by starting over. Names only, because whatever else the app knows it
  resolves for itself and nobody types twelve rows of fields.
- **AND THE SHEET IS AT ITS CEILING** (30f): 111 code lines, so the switch
  row left as `lineupAskRow` - a thing in itself, the way `instanceRow`
  and `caskBlock` were.
- **A CHIP INSIDE A MODAL IS MEASURED BY NOTHING.** `shots.js` walks
  screens and never opens one, so the guess sheet's fifteen chips are
  checked for the 44px floor in the WALK, which is the only pass that can
  reach them. The walk also presses a type chip that is deliberately
  WRONG - a guess that happens to be right proves only half of a verdict -
  and asserts the tally reads 0 of 1.
- **AND A TYPED CARD CARRIES NOTHING BUT NAMES, so the facts are pinned on
  when it is written.** Every reader would otherwise resolve those names
  against their OWN library, and two people in one lineup graded against
  two different answers is the exact fault `L.lineupFact` exists to prevent
  one layer up. `L.lineupResolve` fills the blanks from the catalogue and
  **never overwrites what the card said** - a photographed card's read is
  what the host actually saw. The price is the one a card can never print,
  so filling it is what makes a price guess gradeable at all, and an
  assertion holds `L.LINEUP_FACTS` to the fields `L.GUESS_ASK` reads, so a
  fourth question without a fact to carry it fails. **A pour inside the
  published record is validated only as `hasChildren`**, which is how `k`
  and `msrp` ride with nothing refused - it is also an unbounded node every
  buddy reads, the class `view/$uid` is in, and tightening it is its own
  job rather than this build's.
- **AND THE NOTE TEST HAD TO MOVE.** On a lineup that asks, an unpoured
  blind slot opens the guess sheet, so the note box is only ever reached on
  a glass already poured - which is correct, and meant the walk's "writing
  is not pouring" claim had nowhere to stand. It is an assertion now, where
  an unpoured slot can be written about without a screen.

- **THE WALK DRIVES THE REAL TAB AND THE REAL BUTTONS**, because the whole
  panel is screen code the suite cannot see (rule 30): a tab that does not
  fit the row is a tab nobody can press, and calling `lineupLog` would pass
  with no control drawn at all. **AND THE FINDERS MUST BE SCOPED** - every
  pour panel stays in the DOM when hidden, and `Pour it` and `Log it` both
  exist on other ones, so a document-wide search pressed somebody else's
  button and the step failed on its own driving rather than on the app. The
  existing tabs step failed the same way, by finding a chip on its text.
- **AND AN App use TERM IS SUPPOSED TO BE THE CONTROL'S OWN WORDS.** Adding
  two short terms above an existing one shifted the quote pairing of the
  check that fails a screen writing out a declared phrase, so `'Who is with
  you'` began matching as a string after years of not being one. Rule 9z
  asks for exactly that collision; the check skips a `{ term:` and a mutant
  proves it still fires on real screen code.

**A STATE IS DRAWN BY NO SCREEN, SO EIGHT GROUNDS WERE MEASURED BY NOTHING**
(2026-12-12, photographed: an Add a bottle field of pale cream with pale text
in it). `.field.looked` - the class a completed lookup adds to a field it
filled - was `background:#FBF6E9` with `color:var(--ink)`, and **ink flips at
night**: `#EBEFE8` on `#FBF6E9` is **1.08:1**. `.field.needed`, the field a
refused buy waits on, was **1.01:1**. All 305 layout checks were green and
correctly so - every one of them measures a screen, and a state class is added
at a moment no screen in `SCREENS` reaches.

- **THE REPAINT HAD ALREADY LEARNED THIS AND LEFT EIGHT BEHIND.** `--tint-gold`,
  `--tint-wine`, `--tint-wood` and `--tint-grain` exist because the four TAG
  grounds had this exact fault, and their own comment says so. The state
  grounds are the same shape and were not looked for. Measured in a real
  browser in both themes: `.warn` 1.07, `.ok` 1.05, `.errs` 3.40,
  `.findtag.f-allocated` 3.03, `.ftab:hover` 1.32 and the bar's gold fill
  against its track **1.94 against the 3:1 a graphical object owes**.
- **EACH ONE TAKES THE TINT WHOSE MEANING IT ALREADY CARRIED** - grain for
  attention, wine for a refusal, wood for a thing settled, gold for a thing
  held - which is reuse rather than a parallel family of eight new tokens
  saying the same thing (30d). The pairs were already established by
  `.tag.gold/.tag.wine/.tag.wood/.tag.grain`. **THE FOLDER TABS COULD NOT TAKE
  ONE**: every tint is paler than the paper, which is the flat-beige fault
  `.ftab`'s own comment records, so they keep their own ground in both themes -
  and at night the back tabs go DARKER than the card, because emphasis in the
  dark is what comes forward. Four border hexes became `--edge`, the app's
  declared boundary token. The hex ratchet came **down 86 to 65**.
- **SO THE GUARD IS THE RULE, NOT THE RATIO.** Measuring one was the first
  attempt and it reported 17 findings, none of them real: a probe has to put
  words inside an element to measure ink, and a syncdot, a meter fill and a
  typing dot never hold any. **A LITERAL GROUND IS WRONG EVEN WHERE IT IS
  LEGIBLE** - `.findtag.f-shelf` read 5.26 in both themes and was still a
  daylight swatch sitting in a dark card - and that claim needs no words at
  all. Every ground the theme CAN move is already measured on real screens
  with real text by the night pass.
- **IT READS THE STYLESHEET, NOT A LIST**, which is the whole difference from
  a curated roster of states: 149 painted grounds, and a rule written tomorrow
  is judged tomorrow. **THREE ARE ALLOWED, each with its reason** - a scrim
  darkens whatever is behind it, a 10% wash sits on chrome which does not
  flip, and the map buttons float on a light illustration in BOTH themes,
  which is the same reason their glyph is `--ink-ground`. An allowance that
  stops being needed fails the check.

**A CHIP THAT MARKS A CLASS NOBODY PAINTS IS A CHIP THAT NEVER LIGHTS**
(2026-12-12, *"Selected answers do not light up"*). The lineup's guess sheet
drew its own chips and marked the pick with `classList.add('on')`. **There is
no `.chip.on` rule in this app** - the on-state is
`.chiprow .chip[data-on="true"]`, an ATTRIBUTE - so on the one screen whose
whole job is to take an answer, every chip somebody pressed looked exactly
like the ones they had not.

- **`peopleChips` IS THE DOOR** and the two rows had each spelled out their
  own "clear them all, then mark this one" instead (30d). It marks, it sets
  `aria-pressed` - which neither row did, so a screen reader could not tell
  either - and it is the same door the room, a flight's guests and a flight's
  buddies draw through. A SINGLE pick with a toggle off is `peopleChips` with
  `isOn` true for one item; the redraw is what makes the others let go.
  `lineupGuessSheet` came **down ten code lines** (30f).
- **THE WALK PRESSED THAT CHIP AND ASKED ONLY THE TALLY.** It has pressed a
  deliberately wrong type since the lineup shipped and asserted the verdict
  read 0 of 1 - which proves the ANSWER landed and says nothing about the
  screen. The same lesson `scoreRow` cost: five screens drew the rungs with
  nothing showing which was yours.
- **AND MY OWN FIRST ASSERTION COULD NOT FAIL.** It held the node it pressed
  and compared its computed background before and after - but the row REDRAWS,
  so that node is detached, and **a detached element's computed background is
  the empty string**, which differs from every colour there is. It read "it
  lit up" whatever the app did. The chip is found again after the click. The
  paint is the assertion rather than the attribute, because a mark nothing
  paints is not a mark.
- **AND THE WALK'S OWN RETURN HAD `marked:` TWICE.** The second spelling
  silently replaced the first, so *"nothing marked the slot drunk"* was
  reading the reveal's tick and `L.lineupTasted` was asserted by nothing at
  that point. A duplicate key in an object literal is legal JavaScript and
  `lint.js` does not read the harnesses.

**A GUEST IS NAMED BY THE HOST AND A BUDDY NAMES THEMSELVES, SO LINKING THEM
THREW THE HOST'S NAME AWAY** (2026-12-12, *"William? That likely Smoky
Bill"* - of a lineup's Who else is tasting it row). `L.guestLink` keeps the
guest record *"because it is the host's note and it holds the evenings"* -
and **nothing ever read its name again**: `L.guestsHere` takes a linked guest
out of the Guests row, and `buddyName(uid)` read only the name the account
published. So a man called Smoky Bill for years became "William" on every
chip, sheet and history line, with nothing on any screen saying the two were
one person.

- **`L.hostNameFor` IS THE DOOR AND `buddyName` IS THE ONLY CALLER**, which
  is why one change reached eleven call sites and `L.nudgeName` as well - that
  function already takes what `buddyName` answers, on the stated ground that
  *"a chip, a sheet and this row must not disagree"*.
- **THE HOST'S NAME WINS, because the host is the one reading the screen.**
  The account's name is the fallback - and it is also what a buddy added
  through the picker is stored with, so that path is unchanged.
- **A RETIRED NOTE MUST NOT GO ON NAMING SOMEBODY**, so it asks through
  `L.guestList`, which already drops a guest stamped `off`.
- **AND THE APP COULD NEVER HAVE OFFERED THIS LINK.** `L.guestMatch`'s loose
  rung is `L.guestNamePrefix`, a word prefix either way, and "Smoky Bill" and
  "William" share none - correctly, since a looser rung starts guessing at
  nicknames. The host says it himself through the picker's *This is one of my
  buddies*, which is the door that exists for exactly this.

**THE CARD WAS READ AND THE SHEET THREW THE READING AWAY** (2026-12-12,
*"The card I scanned a had all three data points."* — of a glass reporting
*Type — you said scotch, and the app holds none for this one*, and the same
of proof and price). Three faults under one symptom, and only measuring them
apart separated them.

- **THE SHEET IS A LIST OF NAMES ON PURPOSE, and `retell()` runs on open.**
  `lineupBuildSheet` pre-fills its textarea with `list.map(p => p.name)` and
  re-reads it on every keystroke through `L.lineupFromLines`, which builds
  name-only rows — so the type and proof the photograph DID read lived
  until the sheet opened and no further. `L.lineupKeepFacts` puts them back
  on a line that still names it. **It is not `L.lineupResolve`**, which
  answers a different question: that one fills blanks from the CATALOGUE and
  stamps the catalogue's key onto the pour, and a card's row is not a
  bottling the app holds — inventing a key there would tell every later
  reader the glass came off the shelf.
- **AND THE SERVICE WAS NEVER ASKED FOR A PRICE.** `shelf.gs`'s item shape
  is name, dist, proof, age, sub, pour, sure, fill — no price at all — so
  `L.lineupFromRead` had nothing to keep and the one guess the catalogue
  most often cannot answer was unanswerable. Asked for now in whole units,
  **only where it is printed beside that bottling and never estimated**,
  because the app grades somebody against it. `GS_BUILD` moves to 2.6.15 in
  all three places.
- **AND A LINEUP HAD ONE WRITE SITE AND NO DOOR TO CHANGE OR REMOVE IT**
  (*"I have no way to edit and fix"*, *"I also can't delete a lineup and
  start over"*). `S.lineups[id] = rec` was the only write in the file: no
  edit, no delete, so a card a machine had misread was permanent. **Edit the
  card** reopens the SAME sheet — a second one would be the same eight
  decisions written twice (30d) — and **Start over** puts it down.
- **THE REMOVAL IS A STAMP, because `lineups` is in `SYNC_MERGE`.**
  `mergeSyncValue` ends in `Object.assign(local, remote)`, so a deleted key
  comes straight back from the other device's copy; `L.lineupDrop` writes
  `off` and **`L.lineupOk` refuses it**, which is the one door `lineupsAll`
  already asks of every record — so a dropped card leaves the tab row, the
  list and every count without a second place deciding what counts as gone.
  The shared copy IS a real delete: it sits under this account's own node
  and every reader re-reads that node on load.
- **AND THE GLASSES ALREADY DRUNK HAD TO MOVE WITH THE CARD.** Progress is
  keyed by lineup and then by SLOT NUMBER, so a line inserted or taken out
  would leave a recorded pour against a different whisky — somebody told
  they have drunk something they have not. `L.lineupRemap` matches by NAME:
  a bottling still on the card keeps its record at its new place, one taken
  off loses it rather than being parked on a neighbour, and a name appearing
  twice on one card is two glasses, so a slot already claimed is not claimed
  again. **Nothing already drunk is re-judged**, because `L.lineupFact` asks
  the pour's own facts before the catalogue.
- **AND THE FORM DID NOT SHOW WHAT IT HELD.** `ti.value` and `ai.value` were
  never set — harmless while every lineup started blank, and the moment the
  sheet opens on one that exists an empty title box over a record that has a
  title reads as having lost it.
- **THE WHOLE OF IT IS SCREEN CODE AND THE SUITE CAN SEE NONE OF IT** (rule
  30), so the walk presses both real buttons: a missing control is not a bad
  mark, and all 348 layout checks passed over a lineup with no way out of
  it. The mutants are the progress not moving, the id being minted again,
  the key being deleted rather than stamped, and `lineupOk` ignoring the
  stamp.

**AND THE READ CAME BACK IN THE CARD'S WORDS, NOT THE APP'S** (2026-12-12,
found by sending BZ's real card through the LIVE service after the build that
asked it for a price). The price came back on all twelve rows, which is what
that build was for — and **`L.lineupFromRead` kept 12 rows with 0 carrying
all three facts.** Two more faults, both invisible to every check here,
because nothing in this project had ever sent a photograph to the real
service and read what came back.

- **A CARD PRINTS STRENGTH AS A PERCENTAGE.** *HP: 50.5%* is an ABV, and the
  reader was asked for `proof`, so it correctly answered **null on all
  twelve**. `L.parseLookup` has doubled an ABV since it was written — *43 is
  not a proof, it is 86* — and that rule lived inside it, where a second
  reader could not reach it. **`L.proofFrom` is the door now**, and the card
  reader is told to put a printed percentage in `abv` rather than to do the
  arithmetic itself. **43 in the `proof` field is still taken as a proof**,
  because 20 to 200 is the band and nothing in a number says which it is —
  which is exactly why the asking had to move rather than the parsing.
- **AND A TYPE THE APP DOES NOT KNOW IS NOT A TYPE.** The read answered
  *single malt scotch*, *irish whiskey*, *blended scotch*, *irish single
  malt* — **`L.facesOf` settles every one of them to `any`**, measured, so
  the type could never be guessed on. `L.TYPES` is the vocabulary
  `L.parseLookup` has always held a lookup to and `L.lineupFromRead` had
  never asked.
- **THE VOCABULARY IS SENT, NOT WRITTEN INTO THE SERVICE.** `readShelf` puts
  `L.TYPES` in the request and `shelf.gs` quotes it back in the prompt, so
  the day a type is added there is no second list to forget (30d). The
  service holds none of the app's words.
- **AND NOTHING HERE COULD HAVE FOUND EITHER.** Every check grades the code
  against a snapshot; the shape of what the model actually returns is not in
  any of them, and a fixture built by hand would have carried the app's own
  vocabulary by construction. The service's item shape is the contract and it
  was never tested against a real answer.

**TWO COPIES OF THE LIBRARY, AND THE DEAD ONE WON** (2026-12-13, *"Penelope
Valencia still reads MSRP 7999 despite my efforts"*, then *"No way the
library is in the way of a single field edit"*). Two readers hold one
library: `fbSyncCatalog` re-reads the live catalogue on EVERY start and
writes `S.base`, while `withLibrary` fills `LIB.products` from a
localStorage cache and re-fetches lazily, once a session, only when a screen
asks. `rebuildCatalog` overlays `LIB.products` ON TOP of `S.base` through
`takeLibraryCanon` - so **the cache beat the fresh read**, and a price
corrected in the library two days earlier went on printing the old figure
through 809 entries re-read three times in one morning.

- **AND THE ONE CONTROL THAT SHOULD HAVE FIXED IT MADE IT PERMANENT.**
  Clearing the field reads as nothing said - correctly, because an edits
  record exists for any bottle anybody has touched - which hands the row
  straight back to the overlay. Typing a value would have stuck; emptying
  one could not.
- **THE EDITING RULE WAS NEVER THE FAULT, and taking `msrp` out of
  `L.LIBRARY_CANON` was the wrong fix** - tried, measured at 9,912 of 9,915
  assertions, and reverted. *"If you don't have a price, the library can
  provide. If you do, it should stand."* is exactly what the per-field guard
  already does for all eight canon fields. A rule that looks broken because
  its INPUT is stale is not a broken rule.
- **`holdLibrary` IS THE ONE DOOR** and `fbSyncCatalog` calls it, so both
  copies come from one answer. A full read replaces the held copy; an
  incremental one carries its changed rows over what is there, because it is
  only ever a subset.
- **NO CHECK HERE COULD HAVE SEEN IT, and both new ones were needed.**
  `consistency.js` fails a sync that fills `S.base` without calling
  `holdLibrary` - which catches the wiring and is blind to a door that
  merges the wrong way round. The walk holds the behaviour: a stale copy,
  a fresh read, and the catalogue asked. The mutant that keeps the stale
  copy's last word reports **0** consistency failures and reds the walk with
  BZ's own symptom.
- **AND NOTHING IN THE ACCOUNT EXPLAINED IT**, which is what made it cost a
  morning. The library said 79.99, `data.json` held no such row, his edits
  carried no `msrp`, the bottle no price, and `bottleSaid`, `reads` and
  `upcs` no `7999` anywhere; `libraryProduct`, `mergeCatalog` and
  `takeLibraryCanon` each answered 79.99 when run on the real entry, and so
  did a full rebuild against his real shelf. Every one of those reads was
  right. The stale value lived only in one device's localStorage, which is
  the one place none of them can see.

**A BAR HIDDEN ON PURPOSE WAS DIAGNOSED AS A BAR THAT FAILED TO MEASURE**
(2026-12-14, found by reading the accounts' logs rather than the code).
`could not measure the bar: no box after three frames` stood at **22 lines,
on iPhone AND Android, last two days ago** - the only ongoing fault in seven
accounts' logs. `body.typing nav{display:none}` takes the bar out of the
layout whole while somebody types, and `getBoundingClientRect` answers zeros
for an element with no box, so `navSelfHeal` waited three frames and reported
a failure for the app doing exactly what it was built to do. The keyboard
guard beside it cannot catch this: it fires only once the visual viewport has
shrunk past three quarters, and the class goes on from the field's own focus.
Whether a thing is on the screen at all is `getClientRects().length`, which
every layout check here already uses.

- **AND THE CHECK FOR IT PASSED FOUR TIMES WITH THE GUARD REMOVED**, which is
  this file's oldest rule meeting four different ways to be green for
  nothing, in one step. **The log line was the wrong assertion**: it fires at
  `NAV_WAITS === 3` and nowhere else, so any state that had already waited
  three frames silenced the mutant. **The counter was right and the fixture
  was not**: `body.typing` is toggled from whether a field holds focus and
  the app clears it again within a frame, so adding the class by hand and
  waiting measured a bar that was already back - `stillTyping:false`,
  `rectsAfter:1`, measured. **And no screen the step could reach had a field
  to focus**, because `show()` only moves the `on` class and does not redraw.
  Each wrong version was diagnosed by making the step PRINT what it measured
  rather than by reasoning about it.
- **SO IT IS TWO CLAIMS, NOT ONE.** That typing takes the bar out of the
  layout is a CSS rule, read from the stylesheet; that a boxless bar is never
  measured is behaviour, driven by giving the bar no box. Welding them
  together is what made the fixture load-bearing.
- **AND BOTH EARLY RETURNS ABOVE THE WAIT LEAVE THE COUNTER AT 0**, which is
  a vacuous pass wearing the right number, so the step names six conditions
  it refuses to grade under and reports each in words.
- **THE EDIT THAT WOULD NOT APPLY WAS THE SAME LESSON ONE FLOOR DOWN.** Two
  steps in `browser.js` share `const out = await page.evaluate(async () => {`,
  so a count assert refused and **nothing was written** - and the run that
  followed tested the previous version while reporting the previous version's
  words. An edit script that asserts writes nothing when an assert fails
  (16a); read the file, not the run, to know which version ran.

**AND THE STATE EVERY NEW USER MEETS WAS DRAWN BY NOTHING** (2026-12-14).
Every pass in this project boots a shelf - the real one, or a fixture. A
FIRST RUN has neither: no bottles, no log, no flights, nobody signed in, and
the only fault ever found in it was found by OPENING the app, which is how
the live site came to read **"Your shelf / Your shelf / Rate your shelf"**.
`screens.js` empties the shelf for the Shelf tab's own row test and nothing
else. It walks all eight tabs now and asks four things: that each one draws
ITS OWN screen, that it says something, that it offers something to press -
the nav does not count, it is on every screen and leads away from this one -
and that no two lines next to each other say the same words.

- **IT PASSED ON ONE SCREEN READ EIGHT TIMES.** `show()` takes a TAB'S NAME
  and not a screen's id, so `show('scr-shelf')` moved nothing and every tab
  measured whatever the previous test left standing - *Tidy your shelf*,
  eight times, green. Found by making the check PRINT what it measured
  rather than reasoning about it, which is this file's own standing advice
  about a step that will not fire. It records which screen answered and
  fails a tab that leaves another one standing; the mutant that puts the id
  back reports seven tabs stranded on `scr-scan`.
- **AND THE STUTTER TEST COULD NOT FIRE EITHER, for a second reason.** It
  gathered headings and chips, and the masthead is neither - so the one
  fault it exists for was outside what it read. It compares the RENDERED
  LINES now, which is what a person meets; on a first run there are no rows,
  which is what makes two identical lines a fault rather than two bottles of
  one name.
- **AND MY OWN FIXTURE INVENTED THE THING IT MEASURED.** `allFlights()` is
  `S.flights.concat(S.customFlights)` - both ARRAYS - so emptying one to
  `{}` made `concat` append the object itself and the tab read **"1
  flights"** on a shelf with none. A fixture that is not the state it claims
  is a check aimed beside the thing.

**A PUBLISHED POUR ROW WAS BOUNDED BY NOTHING, ON A NODE EVERY BUDDY READS**
(2026-12-14). `lineups/$hostUid/$stamp/pours` was `hasChildren()` and
nothing else, so a host could put a row of any shape and any size under it
and every buddy of theirs fetched it - the same class as `view/$uid`, and
the job this file had left open. `who` was the same. The lineup's own top
level has refused an unnamed field since it shipped, which is what makes the
gap inside it worth closing: **a guest must never travel, and an unbounded
row is where one would ride.**

- **THE APP CAPPED A TYPED NAME AT A LITERAL 120 AND A PHOTOGRAPHED ONE AT
  NOTHING.** Measured: `L.lineupFromLines` sliced to 120 and
  `L.lineupFromRead` published a 400-character name unchanged.
  `L.LINEUP_NAME_MAX` is the one number both readers ask and the rules are
  held to, the discipline `L.KEY_CAP`, `L.INV_CAP`, `L.FIX_CAP` and
  `L.NUDGE_NOTE_MAX` already have.
- **AND A PRICE IS A NUMBER OR IT IS NOTHING.** The field was kept raw, so
  whatever shape the model answered in was published and the rules could not
  be told what the field is. `L.toNum` is the door, and a figure it cannot
  read was never gradeable anyway. **The live card answered numbers** - this
  is the shape the reader ACCEPTS, not one measured coming back.
- **`dist` IS THE FIELD A BOUND WRITTEN FROM `L.LINEUP_FACTS` WOULD HAVE
  REFUSED.** Only the photograph reader sends it, and the facts list is
  `sub`, `proof`, `msrp` - so the six a row may carry are name, k, dist,
  sub, proof and msrp, read off the two readers rather than off the table
  that looked like the answer.
- **AND THE RULES WERE BEING PROVED AGAINST A SHAPE THE APP HAS NEVER
  SENT.** `rulestest.js`'s fixture wrote `who: {alice: true}`, a map of
  booleans; `L.lineupNew` builds a LIST of uids and the one real published
  lineup carries one. A fixture that does not match the writer is a guard
  aimed beside the thing.
- **THE CHECK READS THE NODE, NOT THE TEXT.** The first version scanned
  `firebase-rules.json` for a `"name"` cap and matched one of **300**
  somewhere else in the file, reporting a fault that was not there - which
  costs what missing one costs. It parses the file and walks to the node
  now, and it fails three ways: a cap that disagrees with the engine, a
  field the app can send that nothing bounds, and a field the rules bound
  that the app never sends - an allowance that stops being needed is a
  fault of its own. Four mutants, one per message.
- **AND A MUTANT HAS TO MAKE THE RULE WRONG, NOT ABSENT.** Deleting a
  field's rule on a bounded node makes the row STRICTER, because `$other`
  then refuses that field - so each rule mutant replaces the whole `$i` node
  or the whole field with the loose version that shipped.
- **MY OWN `sed` DISARMED A NEIGHBOURING CHECK.** An unanchored rename hit
  the buddy-note check's `!nm2` instead of mine, which `node` caught as an
  undefined name - the unbounded-replace trap, two builds after it was
  written down. Anchor the match and assert the count.

**A CARD'S OWN WORDS FOR A TYPE ARE SETTLED, NOT TESTED - AND THE ASSERTION
FROZE THE WRONG HALF IN** (2026-12-14). The build that taught `shelf.gs` to
answer a type sent `L.TYPES` with the request and then tested the model's
words against that list RAW, which fixed a type settling to `any` by
throwing the type away instead. Measured on eight real card phrasings: the
membership test keeps **one**, a bare `bourbon`, where `L.readSub` settles
**seven** - and the live service answered *single malt scotch*, *irish
whiskey*, *blended scotch* and *irish single malt* on the real card even
having been handed the vocabulary.

- **`L.readSub` IS THE ONE DOOR** that turns a raw type into one of the
  app's own - aliases, and a word inside the value, so *Single Malt Scotch
  Whisky* is Scotch - and answers null where there is none. A type nothing
  can place is still dropped, which is the half that was right.
- **AND THE ASSERTION DEMANDED THE FAULT.** `and one it does not know is
  left unset` fed it *single malt scotch* and required `undefined`, under a
  comment whose own words are *"the type could never be guessed on, 0 of
  12"* - so the test guaranteed the thing the comment complained about. A
  test written from the code rather than from what the screen should say,
  which is a lesson this file already records about a lineup with no place.
  It states the behaviour now and the unplaceable case uses a value nothing
  can settle.

**AND A FACT THE APP CANNOT READ IS NOT A FACT IT CAN BE WRONG ABOUT**
(2026-12-14). `L.guessVerdict` ran the readable test INSIDE the truth test
in all three arms, so an unreadable fact came out `false` rather than null
and the person was marked **WRONG** about something the app cannot place: a
price of `$109.99` (`L.toNum` answers null), a proof of `86 proof`
(`L.proofBand` answers null), a type of *single malt scotch*. The feature's
own rule is the opposite and is written three paragraphs up - *right is
true, false or null, and the null is the one that matters* - so a card the
library knows little about reports a small denominator rather than a bad
score.

- **PRESENT AND READABLE ARE TWO DIFFERENT TESTS**, and `was !== ''` is only
  the first. Each field's reader already answers the second, so the question
  is asked first and the arm stays silent when the answer is no.
- **THE WIN IS BIGGER THAN THE NULL.** Asking `L.readSub` for the fact means
  a card saying *single malt scotch* and a guess of *scotch* now grades
  **true** - it was graded **false**, telling somebody they were wrong about
  a Lagavulin.
- **FOUND WHILE READING THE WRITE PATH FOR A DIFFERENT JOB** - bounding the
  published lineup's pour rows in `firebase-rules.json`, which is still
  open. That reading also turned up the thing that job has to know:
  **`L.lineupFromRead` keeps `dist`**, a fifth field beyond `name`, `k` and
  the three in `L.LINEUP_FACTS`, so a `$other: false` written from the facts
  list alone would refuse every photographed card.

**A BOTTLE WITH NOTHING OPEN LEFT ITS ACTION GRID RAGGED, AND NO FIXTURE
HERE HELD ONE** (2026-12-14, found by driving the live app signed out).
`.sectionacts.pairs` is six columns carrying Pour and Share as HALVES over
Find, + Another and Delete as THIRDS - nine columns of button over six, which
fits because every one of the five is drawn. `pourBtn` is built only for a
pourable bottling, so a SEALED bottle drops one and the row reflows to
Share+Find above and two thirds below, **each line stopping short with a
ragged gap beside it**, and all 493 layout checks passed.

- **THE FIXTURE WAS THE HOLE, not the check.** `shots.js`'s bottle row picks
  "the worst row there is - two bottles, one open and one sealed", so
  `L.pourable` is TRUE there and Pour is always drawn. And the real shelf
  cannot show the other state at all: **all 15 of BZ's sealed bottles are
  second bottles of something already open**, which is the same population
  note `guestSeedTop` records one floor down.
- **THE FIXTURE ADDS A BOTTLING RATHER THAN RESEALING ONE.** A setup's
  mutation persists for every screen drawn after it in the same page, so
  flipping an open bottle to sealed would lie to the shelf, the tiles and
  the pour tab; and it is keyed `shots-sealed` so the desktop pass finds the
  one the phone pass made rather than adding a second - the repeatability
  the `circles` fixture already documents.
- **THE LONE-BUTTON CHECK COULD NOT SEE IT**, correctly: it fires on a line
  holding exactly ONE button, and here both lines hold two. The hole is
  measured off the LAST button of each line against the row's right edge,
  because a gap is what a reader meets - a column count would be a second
  spelling of the CSS. The mutant reports `57px short of 332 after "Find"`
  and `113px short of 332 after "Delete"`, which is what was photographed,
  **and the open bottle still passes** - so the check is about the state the
  fixture adds and not about the page.
- **AND THE FIXTURE'S OWN COMMENT NAMED CONTROLS THAT NO LONGER EXIST** -
  "Open it, Do not open, Retire", all three replaced by the stages slider
  and the lock two builds earlier. A comment describing a screen that has
  been rebuilt is worse than one saying nothing (9z).

**AND THE MASTHEAD SAID "1 whiskies . 1 types"** (2026-12-14, the same walk,
on a shelf of one bottle). Two sentences on that very screen read "1 whisky"
and "1 whisky to search, filter and sort", so the screen disagreed with
itself three lines apart - the `agree.js` fault one floor up, inside one
masthead.

- **THE DOOR ALREADY EXISTED AND NEITHER SITE ASKED IT.** `L.plural(word, n)`
  has handled the singular since it was written; `L.shelfCountLine` wrote
  `ownedAll + ' whiskies'` and the types suffix wrote `types + ' types'`,
  both unconditional. Find the file, not just the function.
- **AND IT COULD NOT HAVE ANSWERED, because a naive plural gives
  "whiskys".** The real English rule is consonant + y takes -ies, so the
  door learned the rule rather than the word. **It cannot move either
  existing caller**: both pass a category out of `L.TYPES`, and measured,
  no type there ends in a consonant and a y.
- **A FIRST RUN IS WHERE THIS LIVES.** A shelf of one is the state nobody
  reaches twice, and it is every new user's second screen.

**A TRUE-OR-FALSE STATEMENT IS LIFTED OUT OF A PARAGRAPH AND HAS TO STAND
UP ALONE** (2026-12-14, *"todays question is horrible"*, of a question
reading **On the rocks — A tulip — Glencairn or copita — gathers aroma at
the rim, and most tasters prefer one; a tumbler lets it go**). The form is
`<term> <separator> <sentence>` and the reader judges whether the sentence
is what the term is. It was working exactly as built, which is what made it
worth reading rather than debugging.

- **THE SEPARATOR WAS AN EM DASH AND SO ARE THE SENTENCES' OWN.** 27 of the
  bank's 130 checkable sentences carry one, so the separator stopped being
  visible and the statement read as three dashed clauses with TWO subjects.
  A colon cannot be mistaken for the sentence's own punctuation and says
  what the form means: this term, so defined. **Rejecting those 27 was the
  other option and was wrong** - the sentence was never the problem.
- **AND A SENTENCE THAT POINTS AT ONE THAT DID NOT COME WITH IT CANNOT BE
  JUDGED AT ALL**: *"Congress declared bourbon exactly that in 1964"*, where
  *that* is a heading three sentences back. `L.quizStandalone` is the door.
  **A pronoun for the TERM is not that fault and must not be refused** - the
  term is printed right in front of the sentence, so *"Usually between 100
  and 130 proof, and it falls as a barrel ages"* needs no repair, and a
  first draft that rejected any `it` threw away 56 of 130 sentences to catch
  13. **Nor is a missing verb**: *"At least 51% wheat, distilled at no more
  than 160 proof, entered into new charred oak"* is exactly what this form
  wants, and a finite-verb test refused 59 sentences, most of them the best
  ones there are.
- **THE LEAD-IN IS WRITTEN AS A SHAPE, NOT AS ITS WORDS.** *"Worth knowing
  precisely: it is a resolution expressing the sense of Congress"* is one
  sentence in the whole bank, and a named exception for it would be a list
  that goes stale; a colon introducing a pronoun is the shape, and it catches
  the next one too.
- **AND THE OPENING TWO SENTENCES ONLY.** A definition leads with what the
  thing IS and a later sentence leans on the ones before it, so the further
  in this reached the more often it came back with something unreadable.
  Measured: the first two yield a statement for **67 entries where every
  sentence yields 71** - four entries for every late back-reference.
- **A DAILY QUESTION IS JUDGED BY WHAT A READER MEETS OVER WEEKS, so the
  repetition is a fault too.** Taking the NEAREST sibling every time gave 60
  asks only **37 distinct statements**, one sentence used four times.
  Rotating within the nearest four moved that to 39 - **barely anything,
  because most entries have no sentence that can stand alone and the same
  few were all the loop could reach**. The quiz already remembers what it has
  asked, so it remembers what it has BORROWED: 37 to **48 of 60**, worst
  repeat 4 down to 2.
- **AND TWO MUTANTS WERE NEEDED, because one of the assertions judges with
  the very function it is testing.** Breaking `L.quizStandalone` reds the
  rule's own assertions and leaves *"every statement it asks stands on its
  own"* green - that one can only ever catch the SELECTION forgetting to ask
  the rule, which is the call-site hole this file has recorded twice. The
  second mutant drops the filter and reds exactly that line.
- **THE OTHER THREE KINDS WERE READ AND LEFT ALONE.** A definition, an
  odd-one-out and a written trick all hold up over 80 draws - and *"Congress
  declared bourbon exactly that in 1964"* is a GOOD definition question,
  because there the struck-out term is the thing *that* points at.

**AND THE REPORT A DEVICE PUBLISHES ABOUT ITSELF WAS BOUNDED BY NOTHING**
(2026-12-14). `diagnostics/$uid` carried a read rule and a write rule and
NOTHING ELSE — the same class as `view/$uid` and the lineup's published
rows, and **the last node in that class every account writes**. An admin's
People tab fetches whatever is sitting there.

- **THE CAPS SIT ABOVE THE APP'S OWN, which is the direction that matters
  here.** `fbPushDiag` capped `why` at a literal 40 and the report at a
  literal 60,000, and **it swallows its own failure on purpose** — *"a
  diagnostic must never be the thing that breaks"* — so a rule capping to
  the character would refuse the write the moment either side was reworded
  and nobody would ever be told. `L.DIAG_WHY_MAX` and `L.DIAG_TEXT_MAX` are
  the numbers and the rules sit above them, the discipline `L.INV_CAP`
  already has.
- **MEASURED AGAINST THE LIVE NODE BEFORE IT SHIPPED**, which is what stops
  this being the slug cap that refused 45 writes in a day: two accounts,
  carrying **exactly the four fields the writer sends**, with reports of
  5,356 and 4,713 characters against a 60,000 cap — so refusing a fifth
  field refuses nothing that exists. The probe read field NAMES and
  lengths only; a person's device log is not something a check prints.
- **EVERY FIELD IS OPTIONAL AND THE SET IS CLOSED.** Requiring all four
  would refuse an older installed copy that omits one, and the live node
  shows the shape unchanged as far back as v2.9.5 — but that is evidence
  about two accounts, not a guarantee. What is refused is a field nobody
  named and a report of any size.
- **AND THE PAPER'S OWN COUNT WAS THE THING TO CORRECT.** It said three
  nodes bind who writes and not what shape; two of the three were closed
  the same day, so it now says one — `bz-apps/whisky/$uid`, the one
  accepted with its eyes open. The three still loose are admin-only and
  are the job left open.
- **FOUR MUTANTS, ONE PER BRANCH**, because both checks passed on their
  first run: no `$other` reports the unnamed field, a missing field rule
  reports the field the writer sends, a cap written EQUAL to the engine's
  reports that the database refuses what the app publishes, and a bound
  field the writer never sends reports itself.
- **AND THE EMULATOR'S POINTERS WERE VERIFIED HERE, not 280 seconds into a
  push.** Each mutant rule set names the case that must catch it; v2.10.66
  failed its gate on `no check named "..."`. A dozen lines of node read
  every `check(` name and every pointer: 160 cases, 29 mutants, every
  pointer resolving. It also surfaced four case names used twice —
  pre-existing, and no mutant points at one, so a pointer is never
  ambiguous today.

**AND THE CHECK THAT DRIVES TWO ACCOUNTS THROUGH ONE BROWSER WAS SCOPED TO
A FILE IT DOES NOT TEST** (2026-12-14). `checks.json` gave `rules` a
`reaches` of `rules` — `firebase-rules.json` — and **half of what that
harness runs is `syncemu.js`**, which drives the real app through two
devices and two accounts against the emulator. So the one check in this
project that asks whether signing into a second account hands over the
first one's shelf ran **only when the rules file changed**: once in four
builds, and the one time it ran it came back red.

- **IT NEEDS JAVA, SO IT RUNS IN THE CLOUD ONLY** — which is what hid the
  mis-scoping. Locally it prints SKIPPED, and a SKIP is not a pass; in the
  cloud it was simply never selected. Guards follow the code, and this one
  had been left pointing at a JSON file while the behaviour it tests moved
  with every build of the app.
- **AND WIDENING IT COSTS NO WALL CLOCK, which is the measurement that
  settles it.** `gate.py` runs the slow group through a ThreadPoolExecutor
  and the group takes as long as its slowest member: the walk at 96.6s
  against `rules` at 74.1s. It now reaches `engine` and `screens` as well,
  so it runs on 16 of 24 rather than on a rules edit alone.
- **THE RED IT CAME BACK WITH IS NOT FROM THAT BUILD, and the locks proved
  it rather than a hunch.** `fbSignOut`, `fbWatch`, `save_`, `KEYS` and
  `SYNC_KEYS` are **byte-identical** between v2.10.69, which passed the
  check, and v2.10.73. It passed on the re-run. So it is intermittent, and
  the window it is intermittent about is real: **`kb.owner` is the guard
  and it is written LATE.** `fbFirstLoad` compares that stamp to the uid
  that just signed in and calls `forgetOtherAccount`, which puts the
  previous account's shelf away rather than merging it — but `fbLoaded`
  writes the stamp only AFTER the shelf has loaded, while
  `fbAuthSignedIn` points `FB.base` at the new account at its top and
  `fbFirstLoad` sits behind an async suspension check. A device that never
  finished loading has no stamp to compare.
- **SO THE CHECK WAS REPORTING ONE MESSAGE FOR TWO FAULTS AND A
  PRECONDITION.** *"the first account's bottle reached the second
  account"* was true whether the bottle merely sat in `S.bottles` or was
  pushed into the other account's node, and said nothing about whether the
  guard had run or could have. It reads three things apart now — the
  stamp before anybody signs in, the local half, the account half — and
  each failure says whether `forgetOtherAccount` ran, off the guard's own
  log line. **A run with no stamp is reported as proving nothing** rather
  than as a pass: with no stamp the guard cannot fire, and a device that
  happens not to push in the window looks identical to one it protected.

**AND THE GUARD THAT KEEPS ONE ACCOUNT'S SHELF OUT OF ANOTHER RAN TOO LATE
AND WAS STAMPED TOO LATE** (2026-12-14). `kb.owner` records whose shelf is
in this browser; `L.otherAccount` compares it to the uid that just signed in
and `forgetOtherAccount` puts the previous account's shelf away rather than
merging it. The rule was right and **both halves of its timing were wrong**.

- **THE COMPARISON SAT BEHIND AN ASYNC CHECK WITH `FB.base` ALREADY SET.**
  `fbAuthSignedIn` pointed `FB.base` at the new account on its first line
  and `fbFirstLoad` ran after `fbCheckSuspended` resolved — so every push
  in that window sent whatever was in `S` to the account that had just
  signed in.
- **AND THE STAMP WAS WRITTEN BY `fbLoaded`, AFTER A SHELF FINISHED
  LOADING** — so a device that signed in and never completed a load had no
  stamp at all, and `L.otherAccount(null, uid)` is **false**. The guard
  could not fire for the very device most likely to be carrying somebody
  else's data, which is the shape of every missing-read fault in this file:
  absent evidence read as evidence of absence.
- **THE COMPARISON NOW COMES BEFORE THE WRITE AND BOTH BEFORE `FB.base`.**
  Read the stamp, act on it, claim the browser, then point at the account.
  Written the other way round **every account looks like the one already
  here** and the guard can never fire, which is why that order is the half
  the check leads with.
- **AND THE STAMP HAS ONE WRITER AGAIN.** It was read in `fbFirstLoad` and
  written in `fbLoaded` — two functions holding one decision, neither of
  which could see the other's timing (30d). Both copies are gone.
- **IT IS AN ORDERING INSIDE ONE FUNCTION, which is exactly what the
  assertion suite cannot reach and a text read can.** `syncemu.js` proves
  the behaviour against two real accounts and runs in the cloud only;
  `consistency.js` proves the order on every run, and its two mutants are
  the old order and the stamp claimed before it is read.
- **ONE CASE IS HONESTLY NOT COVERED.** A device that signed in before this
  build and never completed a load carries no stamp, so its FIRST sign-in
  on this build still cannot be judged — the stamp is written then, and it
  is protected from that point on. There is no way to recover a stamp that
  was never written.

**REWRITING A FIELD THE IDENTITY READS MINTS A NEW RECORD** (2026-12-15,
*"i only poured 2"* — of a history list showing the same bottling six
times). The build before carried a pour onto the entry its bottling had been
merged into, which was right and which `L.recordId` reads: the identity is
kind, key, day and moment, so rewriting `k` MINTED a record and left the
buried one standing on the account. `L.mergeRecords`'s own opening comment
says what happens next — *"a record absent from one side and not
tombstoned is kept, because only the side that has it can be right"* — so
every load merged the old copy back beside the carried one, and carrying it
again stacked a third.

- **THE MOVE WAS ALREADY WRITTEN DOWN ONE FUNCTION OVER.** `L.pourEdit`
  answers `was` and `is` *"for exactly that"*, because changing the night
  moves the identity the same way; its caller tombstones. The carry did the
  same thing to the same field and did not. **It answers `removed`, the map
  with the identities buried**, rather than a list for the screen to walk —
  which also kept `joinDroppedOffers` under the 100-line ceiling it went two
  over (30f).
- **AND THE SAME POUR UNDER BOTH NAMES IS ONE POUR.** Where the list already
  holds the identity a row is carried to — same kind, same moment, same
  day — the row IS that row, so it is dropped rather than added beside
  itself.
- **ONE SIDE MAY HOLD A RECORD TWICE AND NEITHER MERGE LOOP ASKED.** Both
  branches checked only the SECOND side for an identity already seen, so a
  record stacked by an earlier merge never collapsed however many loads it
  survived. That is why six rows could not heal themselves.
- **AND A POUR'S IDENTITY IS EXACT ONLY ONCE THE MOMENT IS ON IT.**
  `L.idExact` is the line: a bottle's id, a flight's title and a wish's name
  each name exactly one thing, and so does a pour carrying a `ts` — nobody
  pours twice in the same millisecond. A pour logged BEFORE `ts` joined the
  identity is kind, key and DAY, and *"two tastes of one bottle on one night
  were one record to the sync"* is `L.logEntry`'s own comment saying it from
  the other side. **Measured on the real log before any of it shipped: 5
  pre-moment pairs from one night in September, which are real and are kept,
  and 2 identities held three times over, which are one pour each.** A blind
  collapse would have taken the five.
- **THE CALL SITE IS WHERE NO ASSERTION REACHES**, the third build running.
  `consistency.js` holds it: the carry must be handed `S.removed` and its
  answer taken, and both mutants report in the words of the fault.
- **AND NOTHING HERE COULD HAVE FOUND IT.** Every check grades the code
  against a snapshot and the stacking only happens across LOADS of a live
  account. It was found by reading the account: 118 rows, 109 distinct
  identities, 7 held more than once.

**AN INSTALLED APP HAS NO BROWSER CHROME, SO A DOCUMENT MUST CARRY ITS OWN
CONTROLS** (2026-12-15, *"Two iPhone issues when creating pouring sheets. No
print option and no way back."*). `showPapers` opened
`window.open('', '_blank')`, wrote the papers into it and called `print()`
300ms later. On a desktop that is a tab with an address bar and a Print in
its menu. **`manifest.json` asks for `standalone`**, so with the app
installed there is no chrome in the app and none in the window it opens
either: the sheets rendered and there was nothing to press. Both of his
words were one fault.

- **THE PAPERS WERE ALREADY ARRIVING, which is the half the first fix got
  wrong.** It replaced the window with a hidden iframe and printed that —
  and **WebKit prints the TOP document**, so on an installed app it printed
  nothing at all: one symptom where there had been two (*"Printing papers on
  ios does not even work now."*). The window was never the fault. **Read
  what the report says arrived** before replacing the thing that delivered
  it.
- **SO THE CONTROLS GO IN THE DOCUMENT**, where no chrome is needed to reach
  them: `papersBar` draws Print and Back to Bottlefolio into the written
  page itself, screen-only, held to the same 44px floor as every control in
  the app. One road on every device rather than a popup and a fallback
  (30d).
- **AND `print()` IS CALLED FROM A TAP, NOT A TIMER.** `setTimeout(() =>
  w.print(), 300)` is the other half of why nothing printed: Safari wants a
  user gesture and 300ms after `document.write` is not one. The button is
  the gesture.
- **A BUTTON THAT SILENTLY DOES NOTHING IS THE FAULT BEING FIXED**, so Back
  says so when `window.close()` is refused rather than looking dead — the
  same line the greyed lock draws, where a control that cannot act has to
  say why.
- **THE PAPERS WERE GRADED AND THE WAY SOMEBODY GETS AT THEM WAS GRADED BY
  NOTHING.** `papers.js` has always called `tastingPapers` DIRECTLY through
  `page.evaluate` and never once opened the screen that delivers it — rule
  30 at the file that exists to print. It presses the real **Host card**
  button now, catches the window it opens and asks six things: that a window
  opened at all, that it holds the flight's own document, that the document
  offers Print, that it offers a way back, that neither control is under
  44px, and that **neither reaches paper** under `emulateMedia('print')` —
  a control printed onto a pouring sheet is worse than no control. Plus that
  the app window itself was never asked to print, which would print the APP.
  Five mutants, one per message.
- **AND THE PRINT MUTANT WOULD NOT FIRE, because the check read too early.**
  A timer in the app fires a beat after the press, and the popup work took
  less than it; the branch was green on a build that printed the app. Found
  by printing what was measured rather than reasoning about it, which is
  this file's standing advice about a mutant that will not fire.
- **AND A CHARACTER THE PDF FONTS CANNOT CARRY LOSES THE WHOLE LINE.** The
  base-14 fonts are WinAnsiEncoded and jsPDF DROPS a string holding anything
  else rather than drawing it with a gap — so one `≈` in the host card's own
  *"≈5 standard drinks each"* took that sentence off **every host card**, and
  the paper that says how much somebody is drinking said nothing. Found by
  the walk asking the PDF for its drinking line rather than the HTML's.
  `L.pdfSafe` is the one door every drawn string folds through, and **only
  what fails is normalised**: decomposing the whole string first took the
  accent off *café*, which WinAnsi carries perfectly well. Measured on the
  real data — 824 catalogue entries and 41 flights hold exactly **three**
  characters WinAnsi cannot carry — so it folds almost nothing today and
  guards the next import that does.

**AN INSTALLED iOS APP CANNOT PRINT AT ALL, AND THREE BUILDS WENT LOOKING
FOR A PRINT CALL THAT WOULD WORK** (2026-12-15, *"back button works but the
print button does not"*). `window.print()` is a SILENT NO-OP in a standalone
web app — no dialog, no `beforeprint`, no `matchMedia('print')` — while
the same document prints perfectly from Safari on the same phone. Apple
exposes no printing there. So no amount of calling it differently helps, and
the first two fixes were both calls: one from a timer, one from a tap.

- **THE EVIDENCE WAS IN WHICH BUTTON WORKED.** Back closed the window and
  Print did nothing, in one document, from one tap each — so gestures,
  scripting and the window were all fine and printing alone was absent. A
  symptom that separates two controls separates two causes.
- **THE ROAD IS A REAL PDF HANDED TO THE SHARE SHEET**, where Print, Files
  and AirDrop live. It shipped as a THIRD road behind a `papersWay` door, which
  asked whether this was the installed app and only then whether it was
  Apple — the window still printed everywhere else. **That door is gone and
  there is ONE road now** (2026-12-16, *"just make the switch"*), and the
  measurement is why: landscape stops being Safari's to give, since WebKit
  has ignored `@page { size: }` since Safari 11 and a PDF is 792x612 before
  it leaves the app; and on synthetic flights the PDF holds one page per
  paper to **sixteen** pours where the HTML road spilled to two at **eight**.
  A door with one answer is not a decision, so it was deleted rather than
  stubbed, and `tastingPapers`, `papersCss`, `papersBar`, `printDoc`,
  `participantSheet`, `colourStrip` and `careLine` went with it — 13KB of
  screen code reachable by nothing, plus the four engine doors only they
  had asked - an HTML escaper, a row height, a reasoning size and the
  numbers behind the last two.
- **A LIBRARY, NOT A HAND-WRITTEN PDF.** jsPDF 4.2.1 (MIT), vendored from
  cdnjs with its published SHA-512 verified on arrival, loaded on demand and
  NOT precached — which is the barcode decoder's reason inverted: scanning
  happens in a shop with no signal, papers are printed at a table with one.
  Writing the bytes by hand was considered and the font metrics are why not:
  wrapping a bottle name into a 150pt column needs real advance widths, and
  inventing a width table is inventing data (rule 2, and *find the file*).
- **WHAT IS ON THE PAPER IS NOT DECIDED TWICE.** The PDF draws from the same
  `L.hostCard` and `L.participantCard` the printed HTML draws from, through
  one door, `papersParts` — which exists because the LEAK GUARD lives there.
  A second road to the same papers that forgot to ask whether a guest's name
  gives the flight away would be a hole straight through it (30d). Only the
  GEOMETRY is new, because a browser sizes a table for itself and a PDF has
  to be told.
- **AND THE PALETTE MOVED INTO THE ENGINE FOR THE SAME REASON.** Six colours
  were written out twelve times in the stylesheet; the PDF needs the same
  six, and a second copy is how two renderings of one document come to
  disagree. `L.PAPER_PALETTE` is the one copy and the hex ratchet came down
  rather than up.
- **THE FIRST DELIVERY WAS A SECOND WAY OUT WITH A FILE, AND THE CHECK SAID
  SO.** `sharePapers` wrote its own share-then-anchor; `saveFile` already
  asks `L.saveRoute`, shares where the platform can, falls back to an anchor,
  has a route for an installed app that cannot present a download, and
  **LOGS WHICH ROUTE A REAL DEVICE TOOK** — which is the one thing knowable
  about a platform nothing here can drive.
- **AND THE LEAK GUARD COULD BE WALKED ROUND WITH EVERY CHECK GREEN.**
  Measured: dropping `papersParts` from `papersDoc` and building the two
  cards there instead passed all 167 consistency checks, `lint.js` and the
  whole suite — a second road to the papers that never asks whether a
  guest's name gives the flight away. So the two card builders now get ONE
  caller each in the screens and it is the function holding the guard; a
  third renderer is welcome and has to come through it. 167 checks became
  168, and both branches are proved — a stray builder, and the guard taken
  out of the door itself.
- **AND THE PAGE WAS DECLARED TWICE, which a mutant found rather than a
  reading.** `L.PAPER_PT` is what the layout measures from and
  `format: 'letter', orientation: 'landscape'` was a second statement of the
  same page: shrinking `L.PAPER_PT` left the real page 792x612 and simply
  put the table off the bottom of it, invisibly, with the size check green.
  The box and the ruler are one number now — and `landscape` has to stay
  beside it, because jsPDF SWAPS an array format to satisfy the orientation
  and portrait is its default, so `[792, 612]` came back as a page standing
  up. That one is not a second declaration: it says which of the two numbers
  is the width.
- **AND THE PDF IS GRADED, not hoped for.** `papers.js` builds it in the
  browser and reads the bytes in node: one 792x612 landscape page per paper,
  every pour on it (matched on a WORD, because the writer wraps a long name
  and a whole-name match would fail on a card that is right), and the file
  named for the flight. It also leaves `shots/papers-both.pdf` on disk,
  because the one device this matters on is the one device nothing in this
  project can drive.

**A PDF WRITER HAS NO REFLOW, SO "ONE PAGE" IS NOT A FIT** (2026-12-16,
asked whether the PDF road should be the only one). A browser paginates a
table longer than the page and the count goes up, which is what `papers.js`
has measured for years. jsPDF draws straight PAST the bottom edge and the
document still reports ONE page — so the page count cannot see a clip, and
the question *"is it one page"* and the question *"does it fit"* came apart
the moment the second renderer existed.

- **AND IT WAS ALREADY CLIPPING, at the six pours every one of his flights
  has.** The participant sheet's closing sentence ended at y=587 with its
  own care line at 586: the table was fitted to the footer and then two more
  lines were drawn under it. **What comes after a table is part of what the
  table must leave room for** — the closing sentence is measured BEFORE the
  rows are sized now. Found by asking where the ink ends rather than how
  many pages there are.
- **THE FOOTER IS INSIDE THE MARGIN ON PURPOSE**, so "inside the page" is
  the wrong test: the care line is drawn below `h - m` because it is a
  footer, and anything else ending at the margin lands on top of it.
  `L.paperFloor` and `L.PAPER_FOOT` are the two numbers, and the floor
  follows the page rather than being a number of its own.
- **AND THE HOST CARD COMES DOWN A LADDER rather than clipping.**
  `L.PDF_SIZES` is 7.5 to 5.5 and `pdfHostSize` draws the card into a
  THROWAWAY document at each size and looks at where it ended. Measured:
  7.5pt holds 9 pours, the ladder carries it to 16, and 20 overflows even at
  the floor — which is now REPORTED rather than hidden, because silently
  losing the end of the reasoning, the part read while pouring, is the one
  outcome worth refusing.
- **EVERY ONE OF HIS 41 FLIGHTS IS SIX OR SEVEN POURS, so the ladder is
  exercised by NO real flight.** A mutant that never shrinks the card passed
  on all 41. The check builds a 14-pour flight his shelf cannot produce —
  the same reason `shots.js` ADDS a sealed bottling rather than resealing a
  real one — and both mutants then report. State the population: the fit is
  proved on 41 real flights and two synthetic ones.
- **AND THE HTML ROAD SPILLS EARLIER, which is the measurement that answers
  the question.** Same synthetic flights through both: the PDF holds one
  page per paper to 16 pours, the HTML road goes to two pages at 8. So the
  PDF is not the weaker layout — it was the less honest one, and that is
  what the fit check fixes.

**A SETTING YOU LEAVE SET, A JOB YOU RUN, OR A FILE** (2026-12-17, *"Show
how much should be a toggle. Look at all setting and make any binary options
like this"*, then *"We also can better organize shelf setting"*). `How much is
left: showing` was a BUTTON that printed its own state, so somebody had to
read the label to find out which way it was set - and every other binary
setting in this app is a switch. Audited by rendering all five Settings tabs
with each switch both ways: **16 controls on Shelf, 5 already switches, and
that was the only one left**; Account, Buddies, Guide and Help hold nothing
binary at all.

- **A CATCH-ALL IS NOT A GROUPING, and the card's own subtitle admitted it.**
  "Everything that acts on the bottles you already have" held a preference,
  two scans and two bulk edits in one run. Six cards became three plus the
  gift links, and what a control IS settles which: Settings, Jobs, Files and
  starting over. The two scans are siblings and now stand together, which
  they always were - one reads what contradicts itself, the other where the
  shelf and the library disagree.
- **AND THE SWITCH AND THE PHOTOGRAPH CAME APART.** `fillGaugeRow` drew both,
  under a comment saying the photograph sits "right under the switch that
  makes them mean anything" - but one is a setting and the other is a job, so
  `fillShotRow` is its own row in Jobs and still only drawn when the gauge is
  on.
- **GIFT LINKS LEFT THE ACCOUNT TAB** (*"gift links may be better as a shelf
  setting than Account"*): a link publishes your WISH LIST. Its own card,
  because it is a LIST rather than a control, and folding a list into one of
  the three is how the old first card became a catch-all.
- **AND `Fill in 1 bottles` NEVER ASKED `L.plural`**, three days after the
  masthead's `1 whiskies . 1 types` was fixed through that same door.

**A SHELF FILLS ITSELF IN, AND THE COST OF THAT IS NOT THE LOOKUPS**
(2026-12-17, *"And can we automate fill in?"*). Measured on the real shelf
first: **0 of 391 owned bottles have no tasting notes**, because `libfill.js`
tops the library up nightly and the shelf reads the library through
`takeLibraryCanon`. So automating it changes nothing for a settled shelf -
the population it is for is a shelf just imported from a photograph, where the
button asked for a press and a ten-minute wait before a single bottle had a
note. State the population before building the thing (13d).

- **`fillOneBottle` IS THE ONE DOOR** and the extraction is the whole build.
  The button's loop was 100 lines welded to a progress bar, a list and seven
  counters; it returns what HAPPENED - filled, partial, nothingNew, noAnswer,
  failed or stale - and the caller draws it. `showEnhance` came down from 139
  code lines to 80, so the ratchet fell (30f).
- **`shelfSelfService` IS THE MOMENT**, not a second pair of calls.
  `offerWhatTheLibraryLacks` had five callers and only two of them are "a
  shelf has just come up"; the other three are about offering specifically.
  **THE CALL SITE IS WHERE NO ASSERTION REACHES**, the fourth build running,
  so `consistency.js` holds all three claims - the door runs both halves,
  both load moments go through it, and nothing else starts the fill - and
  three mutants report in the words of the fault.
- **AND A CLEAR, A RESTORE OR A RESET CAN LAND WHILE A LOOKUP IS IN FLIGHT.**
  A lookup takes seconds and `replaceEverywhere` takes none, so an answer
  about the shelf that WAS there was being written onto the shelf that
  replaced it - cleared bottles growing corrections back. `SHELF_EPOCH` is
  the one number, moved by `replaceEverywhere` and read by whatever is in
  flight; `fillOneBottle` answers `stale` rather than writing, and both
  callers stop.
- **EVERY HARNESS THAT FAKES FIREBASE WAS ABOUT TO CALL THE LIVE SERVICE FOR
  REAL.** Nothing asked the lookup on boot until this build, so only
  `browser.js` blocked `script.google.com`; the first run of `sync.js` against
  the new code spent real lookups and lost the push it was measuring. The
  block is in `fake-sdk.js` now, which is already the one door eleven
  harnesses install the SDK through, and in `sync.js`, which routes gstatic
  its own way with a user.
- **AND THE RED THAT FOLLOWED WAS A BOUNDARY, NOT A REGRESSION.** The cloud
  gate failed the cleared-shelf scenario where the local run passed: that
  test SLEPT 1600ms and then looked, which was enough until the fill put work
  in the same window. It waits for the clear now, up to 12 seconds, and a
  mutant that drops the reset stamp still reds it - a poll fails just as hard
  as a sleep when the thing never happens. Reproduced locally with
  `SYNC_FROM=13 SYNC_TO=0`, which is exactly the slice `gate.py` runs, rather
  than by pushing again to find out.

**AN EMPTY STRING IS NOT A CHOICE, AND THE MERGE ASKED THAT TWICE**
(2026-12-17, a migrating user reporting that his screen name had to be
entered again). `fbLoadAfterWipeCheck` asks two questions - does the ACCOUNT
hold anything, and has THIS DEVICE set this key - and the two disagreed about
`''` for as long as both existed. The first read it as nothing
(`v === null || v === undefined || v === ''`); the second read it as something
somebody chose (`S[k] === null || S[k] === undefined`). So a fresh install
that won the comparison kept its empty `displayName` and pushed it over the
account's real one, and the person was asked for their name again.

- **ONE RULE WRITTEN TWICE, TEN LINES APART, which is the fault 30d exists
  for** - and the honest version was already there, in the function that
  needed it less. `L.saidNothing` is the door and `consistency.js` fails a
  third empty-string test written inside that merge; two mutants, one per
  way back.
- **IT IS NOT A TRUTHINESS TEST.** A rate of 0 and a switch turned off are
  both choices and must survive a merge; only null, undefined and the empty
  string are what a field nobody has filled in holds.
- **AND NOTHING ON ANY SCREEN COULD SHOW IT.** `buddyName` reads
  `view/<uid>/name`, which was still right, so the account carried a blank
  name while every chip, sheet and history row said the real one - visible
  only on a device that had to read the account to find out. Measured on the
  live accounts: **2 of 7**. Found by reading the database, not the code.
- **AND A MIGRATION IS WHAT MAKES AN UNPUSHED CHANGE PERMANENT.** The same
  user's second report, a bottle added the night before, was not this bug:
  his account's log held lines on 12/13 and 12/17 and none in between, and
  the shelf held 70 bottles with none unreachable. Whatever was only in the
  old origin's storage went when the app was deleted. Anyone moving origins
  opens the OLD icon first and lets it sync.

**A passing build can still lie.** Every check in this project proved
that the code RUNS. On 2026-09-15 two screens said false things with all
9,414 assertions green: a Penelope question answered "nothing" above a card
offering "a stronger Penelope", and a Manzanilla ask said the bottle "may
not exist". `answers.js` reads the sentences — it drives the planning
answer with real questions against BZ's real shelf and fails on a screen
that contradicts itself, on a sentence from `L.SAYS_NEVER` (nothing this
app can see establishes that a whisky does not exist) or `L.SAYS_NOT_HERE`
(an answer does not explain itself by naming the library), and on a house
on the shelf coming back as one he does not own. The screens register what
they claim in `ANSWER_SAID`; in the app that only writes to the log.

**A check that finds calls cannot find copies.** The two-doors check
fires when one function calls another and returns its answer, so a rule
typed out a second time was invisible to it - four were added in one day
with every check green, twenty-one engine functions spelled out "these two
names are one bottle" for themselves, and the lookup limit was checked in
seven places with four wordings. `consistency.js` now reduces every function
to its shape and fails any decision that appears in two functions, in the
engine AND the screens (2026-09-16). What it still cannot see is a rule
written *differently* twice - `enhanceDiff` kept its own notes rule that way
and it was found by reading. When two things answer one question, one of
them asks the other; there is always a door to route through (`sameName`,
`sameBottle`, `rowFaults`, `slotOpen`, `spendLookups`, `offerToLibrary`).

**Read what a function returns before using it.** Twice in one day a return
shape was assumed rather than opened — `postWithRetry` answers a fetch
`Response`, `askForCandidates` answers `{all, capped}`. Both broke a screen.

**A comment describes what that section of code does — and no name, no
date, no story.** BZ, 2026-11-02, twice: first *"the comments for each
section of code should describe what that section does. not much more unless
best practice says otherwise"*, then *"BZ says in the comments is not what
we need — we just need code function descriptions. I'm the only brain
here."* So:

- **Lead with what the section does.** That is the whole job of most
  comments, and 3,005 of the 5,926 blocks already do only that.
- **No attribution.** No `BZ, 2026-10-26:`, no `(BZ)`, no bare `(2026-09-28)`.
  He is the only person whose decisions these are, so naming him says
  nothing. **A quoted phrase keeps its words and loses its label** —
  `(BZ, 2026-10-15: "THERE SHOULD ONLY BE ONE CORRECT ANSWER")` becomes
  `("THERE SHOULD ONLY BE ONE CORRECT ANSWER")`, because the words are the
  rule and the name is not.
- **Then only what the code cannot carry**, which is the narrow exception
  best practice asks for: a constraint on the next edit, why a magic number
  is that number, why the obvious alternative breaks.
- **The story of a fix goes in CHANGELOG.md**, which is the record.

967 blocks were de-attributed in v2.9.30 — 624 attribution-only
parentheticals removed whole, 335 quotes kept and unlabelled, 44 sentences
that opened by naming him — with every code token proven identical. What
is left is prose-level and is done by reading, not by a tool: a tool that
proposed cuts by rule got 217 and was caught eating `BZ, 2026-09-15: asking
moves to Shop` and `UP TO 560px, not 430: a Pixel is 449 CSS pixels wide`.
**Measured, so it is not re-argued:** 17% of the prose carries quoted words,
3.3% overlaps CHANGELOG.md, 0.1% is said twice, 20 names are mentioned that
exist in neither file. The comments are the why; they are not build
progress. On 2026-09-16 comment text was cut from 751KB to 434KB with every
code token proven unchanged.

**And the comments no longer cost the user anything — see thin.py below.**

**A REDRAW THAT IS ALSO AN ASK IS A RETRY LOOP.** `latelyBlock` both draws
the write-up and fetches it, and both of its failure paths cleared `busy`
and called itself to redraw - so a reply the recap parser could not use was
asked for again immediately, and again, spending a lookup each time until
the day's allowance was gone. **409 posts in 1.2 seconds**, measured
2026-12-06; in production every one is a real call and a real charge, and a
stale Apps Script deployment or a quota error is enough to set it off. The
fix is a mark on the stamp that failed, so it is asked once per session -
and the half a naive guard would have broken: a failure leaves no text, so
`Ask again` has to draw on the failed mark rather than on text that never
arrived, which is the one moment anybody wants that button.

**Two faults sat behind a pour because no harness had ever poured one.**
Both were found on 2026-12-06 by the new guest step, which is the first
thing in the walk to log a pour: the retry loop above, and an **Undo 29x17**
in every toast - well under the tap floor every other control is held to, on
the one control pressed in a hurry. Neither is about guests. The tap check
walks the screens and no step had ever left a toast standing when it ran;
Cooper's step stubs the service, and the loop's traffic was stealing that
stub seventy steps later. **Each check reported somebody else's fault as its
own**, which is why a step now puts back the guest, the pour and the toast it
made: a harness step that changes app state cannot be trusted about what it
measures, and neither can the steps after it.

**An edit script that asserts on several patterns writes nothing if a later
assert fails** (rule 16a). Verify the change is in the file before
reporting it. One edit per script is the cheap way to avoid this.

**THE AVAILABILITY ON A SUGGESTION WAS A GUESS, AND IT WAS WRONG ABOUT A
BOTTLE DOZENS OF SHOPS CARRY** (2026-12-20, *"its not correct btw"*, of a row
reading *a hunt, since it is listed by one US online retailer rather than on a
shelf* over The Busker Single Grain - which a shopping search returns from
twenty-odd US shops at $19.99 to $54.98). `find` was an adjective the model
chose; nothing checked it, and the row printed it as a fact.

- **THE FIX IS NOT A BETTER GUESS, IT IS A DIFFERENT KIND OF CLAIM.** The
  service already web-searches by design and was never asked what the search
  SAW. It now returns `listings` - title, price, shop, **facts only, no copy,
  no descriptions, no images** - and the row reports a search rather than a
  verdict: *Widely stocked, seen $20-$55*.
- **A COUNT IS A FLOOR, NEVER A TOTAL** (*"there are more than 6 shops in this
  case"* - the first design printed the number). A search returns a page, not
  a market, so the count only ever places a rung and is never printed. The
  error then runs one way: finding fewer shops than exist can make the app
  more cautious about a bottle and never more confident.
- **MATCHING IS THE HARD PART, NOT FETCHING.** That page is about a BRAND:
  34 of its 45 rows are Triple Cask, Single Malt, Single Pot Still, gift sets
  and a bar pour. **And `L.nameAgrees` is too strict for a retail title** -
  built to compare two clean catalogue names, it keeps 5 of 45 and prints
  **$21.99-$44.99**, missing both real ends, because shops append *750ml*,
  *88.6 Proof*, *Bottle* and *| InternetWines.com* to the very same bottling.
  `L.listingTidy` takes that off and asks the SAME door: 11 kept, and the
  range is right. **The door is not replaced, its input is** - a fourth "are
  these one bottle" rule is the copy 30d exists for.
- **SIZE IS LOAD-BEARING, NOT A DETAIL.** The same page carries a 500ml at
  $1.99 and a 2.5cl bar pour at $1.80, so a range built without
  `L.listingStdSize` reads *$1.80 to $54.98* - the confident nonsense the
  guessed adjective was being replaced for. A listing stating NO size is read
  as an ordinary bottle, which is the one place here where a missing fact is
  taken as the common case, and it is stated because every other door in the
  file reads one the other way.
- **THE ENGINE MATCHES AND THE SERVICE REPORTS**, which is why the prompt says
  *do NOT filter them for me*. A matching rule inside a prompt is a rule
  nobody can test.
- **AND THE RANKING PRINTED A NUMBER IT NEVER READ** (*"can we rank the 5
  listed by likely to like?"*). The list sorted by availability then
  cheapest-first and arrived **41%, 52%, 62%, 63% - ascending** - while every
  row printed a likeness the order had never asked for. `L.rankCandidates`
  sorts by it, with the stock rung as the TIEBREAK: availability is a fact
  about a shop and the question the list answers is which of these you would
  want. **A THINLY KNOWN BOTTLE SINKS whatever it scores** - a candidate
  arriving with a name and a proof can score high off one lucky match - and
  it sinks on `L.scoreThin`, the same test the row already prints as *little
  else known*, so the order and the sentence cannot disagree.
- **AVAILABILITY MUST NOT GATE THE BUY THIS MARK, and the reason is
  structural.** The chart asks every spoke on every draw, which is why
  `L.gapHasFiller` exists at all; gating would mean nine web searches per
  render, and the library half has no availability by construction. But
  `gapFillableNow` answered **true for ANY cached ask**, so a rung kept its
  BUY THIS on five bottles no shop had listed. `L.buyableSay` is three valued
  like everything else `known` takes - **null where nobody asked a shop**, so
  a library answer and an ask cached before listings existed cannot un-mark a
  gap that is perfectly fillable.
- **THE BLANK BOX WAS THE UA'S GREY FOR THE THIRD TIME** (*"the big blank
  boxes make no sense and are inconsistently aligned"*). `.findtag.f-hunt` had
  **no rule at all** - the comment introducing it was there and the rule under
  it was gone - so a `<button>` took `rgb(240, 240, 240)` under an
  `--ink-deep` that FLIPS: near-white on light grey at night. After `.find`
  and `.field`, **what a bare element already paints is not nothing**. The
  ground is declared on `.findtag` itself now, so a variant can only change
  it. **And nothing had ever noticed, because the class was ASSEMBLED** -
  `'findtag f-' + find` is invisible to the check that fails a rule nothing
  emits, which is this app's own stated rule being broken in the one place it
  mattered. It was on the Shop gaps list too, not only here.
- **THE ALIGNMENT FOLLOWED FROM THE SAME PLACE.** The tag lived inside the
  NAME, so it sat inline after a short name and dropped below a long one -
  two rows of one list disagreeing about where it goes - and the sentence
  explaining it was welded onto the end of the buy-reason, read as one run-on
  (*"hard to notice, should be its own line"*). `stockRow` is its own line
  with **Find it** beside it.
- **AND THE FOOTER CONTRADICTED THE HEADING** (*"this sentence make no
  sense"*): *Suggested, not verified* sat directly beneath *4 checked and
  real*, and then told you to *check the rest* of nothing in particular.
- **PRICES ARE NATIONAL AND ONLINE, NEVER LOCAL** (*"the Nearby filter was
  tempting but it does not show state controlled stores in OH"*). Roughly a
  third of the country sells spirits through state-contracted stores a
  shopping search cannot see at all, so *on shelves near you* is a claim this
  data cannot carry. `L.controlStateNote` **shows when the state is
  UNKNOWN** and is silent only where the app knows these prices mean what
  they say - the app knows no state today, so everybody is told, which is the
  safe direction and the door names the state the day it can.
- **AND A PATTERN THAT MATCHES A CALL IS A CHECK AIMED BESIDE THE THING.** The
  first version of the new wiring check matched `L.parseCandidates(` at its
  two CALL sites as well as its declaration, so `fnBodies` walked the braces
  from a call, read 190 characters of somebody else's function, and reported
  the door missing from a function that has it.
- **THE OLD AVAILABILITY SORT WENT WITH THE ADJECTIVE IT READ**, having lost its
  only caller, and its assertion now asks `L.findRank` - which its own comment
  had always said was the real rule. `L.byPrice` is one door both rankings
  share, where each had spelled the same cheapest-first-and-a-blank-sinks rule
  out for itself.

**AND THEN IT TOOK 150 SECONDS AND TIMED OUT, FOR A GAP HIS OWN LIBRARY
ANSWERS FIVE TIMES OVER** (2026-12-20, *"A minute and still running for single
grain whiskey - unacceptable"*, then *"Library first."*). Three separate
faults, and the first is the one that mattered.

- **THE LIBRARY WAS NEVER ASKED.** `gapLibraryPlan` returned null unless the
  ask carried the raw rung, and **three of the five doors into that modal**
  build their ask out of a name and a reason and nothing else - so those went
  straight to the web, every time. It recovers the rung from the phrase
  through `L.axisAsk`, the door that MADE the phrase, rather than parsing the
  sentence back.
- **AND EVEN WHEN ASKED, IT HAD TO SUPPLY ALL FIVE.** `L.gapPlan` sets
  `needWeb: rows.length < L.GAP_PICK_CAP`, and `candAlready` waited for that
  to be false - so a gap the library answered twice still went to the web and
  sat there. Anything it can answer is shown at once now; the web is what
  **Look further** has always been. **Measured on the real shelf: the library
  answers 13 of his 25 gaps with no web call, where it used to answer 6.**
- **THE 150 SECONDS WAS `postWithRetry(..., 75000)` RETRYING ONCE.** A sheet
  somebody is sitting in front of is not a background job; `L.ASK_WAIT_MS` is
  40 seconds, and the existence check has `L.VERIFY_WAIT_MS` at 12.
- **AND LOOK FURTHER REPEATED THE IDENTICAL CALL** (*"And Look Further just
  repeats the process?"*), under a message telling him to try again - a dead
  end naming the next step and declining to take it, which is the shape the
  delete-and-retire pair cost a build for.

**THREE FACTORS, NOT ONE BLENDED NUMBER** (2026-12-20, *"Maybe we need 2
factors, likely to like and likely to find. In addition to the gap it
fills."*).

- **AND I HAD READ THE WRONG DOOR FOR THE FIRST ONE, three times after being
  told** (*"How like your shelf may not be the best, likely to like would be
  better. I said it 3x now"*). `L.bottleScore` answers how like your SHELF a
  bottle is, which is resemblance to what you already own; whether you would
  LIKE it is `L.judgeListing`'s score, and that is the door every other shop
  surface already asks. Two doors that both sound like "how good is this for
  me" answer different questions, and the fingerprint one was a second
  opinion about taste (30d) sitting beside the real one.
- **THE BEST EVIDENCE OF FINDING ONE COSTS NOTHING** (*"Library and
  specifically buddies will be a good proxy for availability"*). A buddy
  owning a bottle is proof somebody actually bought one, and it is already on
  the device - where asking the web what shops list cost 150 seconds and timed
  out. `L.FIND_RUNGS` is the ladder: nothing, library, buddy, hunt, stocked.
  The library is the WEAKEST rung, because an entry means somebody catalogued
  it rather than that anybody found it for sale.
- **AND SCARCITY CAPS WHAT A LISTING MAY CLAIM.** `L.findability` already read
  allocation off the name - Pappy, Blanton's, E.H. Taylor - and it is the
  stronger signal, because what a shop lists for one of those is a secondary
  price. It is the prior, the shops are the evidence, and the prior caps the
  claim: an allocated bottle six shops list is `hunt`, never `stocked`.
  **The words have to follow the capped rung**, which the first version got
  wrong by re-deriving them from the count - *"Widely stocked - allocated"*,
  on one line, contradicting itself.
- **THE EXISTENCE CHECK IS SKIPPED ON THE SAME EVIDENCE** (*"Saying that we
  checking that 2 exist seems no longer valid"*). It costs a lookup each and
  exists only to catch a name assembled from real parts; a bottle in a
  buddy's house is not one nobody makes. `L.needsChecking` is the one door,
  so the count the screen prints and the bottles the checker skips cannot
  disagree.

**AND THE LOOKUPS FED NOTHING** (2026-12-20, *"will any of these lookups feed
the library? Be data hungry."*). Verifying a candidate costs a full lookup and
comes back with the whole bottling - proof, distillery, age, finish, style,
region, scarcity, tasting notes - and the app read one field off it and threw
the rest away. `offerWhatTheLookupFound` sends them through `offerToLibrary`,
so every guard holds. **THE SHOP PRICES DO NOT TRAVEL**: `msrp` is what the
MAKER asks and a listing is what a shop asks, and this library has already
been wrong about exactly that, with a shop's $79.99 written over a maker's
$40.

**TWO BOTTLES ARE A COMPARISON** (2026-12-20, *"And 2 can already be a
comparison"*). The line told a shelf holding two that one more would make it
one. `ENOUGH_N` is 3 and stays 3 with its own reasoning - three is the FLIGHT
threshold, enough to taste against each other - so only the word moved.
`L.COMPARE_AT` is the number behind the sentence.

**AND `buddySetsNow()` WAS CALLED ONCE PER ROW** (*"Be sure to optimize
performance"*). It rebuilds every buddy's whole shelf set, and the row has
asked it per row since the who-else-has-it line shipped; this build would have
added four more calls per draw. Worked out once per draw now.

**AND THE LIBRARY-FIRST FIX ASKED A LIBRARY THAT HAD NOT LOADED** (2026-12-20,
*"Epoc fail"*, of single grain still reading *"Nothing came back this time"* -
then *"Miznaura also broken"*, *"Region also fails"*). The build before had
been measured as answering 13 of his 25 gaps from the library. It answered
none of them on his phone.

- **AN UNREAD LIBRARY ANSWERS "NOTHING FOR THIS GAP" IN THE WORDS A REAL
  EMPTY ANSWER USES.** `candAlready` read `plan.have === 0` as the library
  having nothing and fell through to the web, which is this app's oldest rule
  met one layer out from where it is usually met: not a judgment built on
  absent data, but a READ STILL IN FLIGHT flattened into a value before any
  judgment began - the `fbChildrenOf` fault a second time.
- **AND THE SHIPPED CATALOGUE'S ZERO IS HONEST, which is what made it
  invisible.** `data.json` holds **one** single grain, Teeling, and he owns
  it - so before the live library lands the correct answer really is none,
  and the only thing separating "no" from "not yet" is whether the read has
  landed. A fixture built from the snapshot can never show this: `engine.js`
  loads the library before the first screen draws, so every harness here is
  permanently in the state the device reaches a second later.
- **`candDecide` WAITS, AND IT CANNOT HANG** - `withLibrary` answers its
  waiters from the CATCH as well as the then, so a library that will not load
  falls through to the web exactly as before. That was read before the branch
  was written, because a modal stuck on *Reading your library* is worse than
  the fault being fixed.
- **AND UNDER THE CAP THE LIBRARY'S ROWS WERE DROPPED RATHER THAN MERGED**
  (*"Search the library. If 5 or more, show, if less than 5, search the web
  then show"*). `L.poolCandidates` pools the WEB's answers, so a gap holding
  three library rows went to the web and came back with only what the search
  returned. `gapRungFor` is the one place the rung is resolved - both
  `gapLibraryPlan` and `gapWithLibrary` read it - and `L.gapPicks` was already
  the door that joins and de-duplicates the two lists.
- **BOTH ARE SCREEN CODE WHERE NO ASSERTION REACHES**, the eighth build
  running: the engine answered `have: 5` for the real ask object throughout,
  measured, while the screen showed nothing. `consistency.js` holds the wait
  and the merge, and the mutants report in the fault's own words.
- **AND THE DIAGNOSIS TOOK FOUR WRONG THEORIES before `probe.js` settled it.**
  The engine door, the phrase normalisation, `shelfAxesNow`'s memo and the
  cache were each read and each was innocent - `L.shopNorm('single grain
  whiskey')` is `grain` on both sides, and the probe reproduced his exact ask
  object, why line and all. What separated them was asking `data.json` what
  it actually holds. **Ask the data, not the code**, when the code reads
  right and the screen is wrong.

**THE MODAL OFFERS EVERY RUNG AND ONLY THE GAPS COULD BE ANSWERED**
(2026-12-21, *"Still issues"*, of a European oak ask reading *"Nothing came
back this time"* - over a library holding eight European-oak bottlings he
does not own). `gapRungFor` resolved a pressed rung against `ax.gaps`, and
`showAxisGaps` draws `L.axisRows`: the gaps are the rungs the shelf falls
SHORT on, every rung on the axis is pressable, and pressing one he already
covers found no rung at all - so the library was skipped whole and a lookup
was spent on an answer the device already held.

- **MEASURED ON THE REAL SHELF: 82 of 107 pressable rungs could never ask
  the library**, and it answers **77** of them with **374 rows**. Only the
  25 marked as gaps were ever answerable. The two lists are the fault: one
  to press from, another that can be answered, and nothing saying which was
  which.
- **AND THE ALLOWANCE IS NAMED, because the mark costs a catalogue scan.**
  `axisRungs` is the one lookup-only caller of `L.axisRows` - nothing
  downstream reads `pick`, and `gapFillableNow` walks the whole catalogue
  per rung, so asking it on a press would buy a mark nobody draws.
  `consistency.js` holds the allowance and fails it the day `axisRungs`
  stops needing it.
- **THE ROW AND THE ASK IT OPENS SAID DIFFERENT THINGS.** The row read *"11
  on the shelf - your thinnest here"* and the ask read *"11 of your bottles
  sit in european"* - the half that explains the press dropped, and the rung
  printed raw where the title above it capitalises it. `L.axisRowSay` is the
  one sentence both read, and **it never names the rung**: the modal's own
  title IS the rung.
- **AND THE DIMENSION TRAVELLED FROM THE SCREEN, NOT THE ASK.**
  `askForCandidates` sent `axis: S.shopDim` - the Shop screen's own chip -
  beside `axisOf: L.axisSaid(g.axis)`, which reads the ask's spoke. So
  pressing Regions and then opening an Oak rung told the service *the person
  is exploring region*. Two halves of one question and only one about the
  question asked. `L.askDim` is the door; a spoke `L.AXIS_DIM` has no word
  for now sends no dimension rather than somebody else's.
- **THE SERVICE'S FIX IS THE SAME SENTENCE FOR THE THIRD TIME.** The region
  rule and the category rule were each repaired by telling the model
  outright that an empty list meant it had not looked; the other five spokes
  got no such line, so a cask, an oak species, a flavour, an age tier and a
  proof band could all still come back empty under a chart reading BUY THIS.
  A gap with no hard constraint now says so in those words. `GS_BUILD`
  2.6.23.
- **AND AN EMPTY ANSWER DREW THREE FOOTNOTES ABOUT THE ROWS IT DID NOT
  HAVE** - what the prices mean, that owned bottles are left out, and that a
  state store cannot be seen. A note explaining a thing nobody can see is
  noise at the one moment the screen has bad news to give.
- **BOTH CALL SITES ARE SCREEN CODE WHERE NO ASSERTION REACHES**, the ninth
  build running: the engine answered correctly throughout and the screen
  asked it the wrong question. `consistency.js` holds all four claims and
  every mutant reports in the fault's own words.

**A CARD THAT LOOKS LIKE ONE TARGET IS ONE** (2026-12-21, *"clicking these
boxes no longer does anything"*, of the buddy tiles). The handler was
intact, nothing covered the tile and nothing cleared `BUD.person` - the
button holding the name and the two numbers was **66px of a 190px card**,
and the two thirds below it were dead under the hand cursor `.roomcell`
gives every tile, because the ROOM's tiles are buttons themselves.

- **THE EXTRA HEIGHT COMES FROM A NEIGHBOUR.** `.roomgrid` stretches every
  cell in a row to the tallest, and the tallest is whoever carries an
  "Asked - waiting" chip, which wraps inside their switch row. So the dead
  area appears on the cards that are FINE and varies with who else is on
  the row - which is why no fixture here had ever produced it.
- **AND THE SLACK FALLS BELOW THE SWITCHES, NOT ABOVE THEM.** The first
  measurement asked for the gap between the button and the switch row and
  read **8px either way**: the switch row follows the button in normal
  flow, so a button that does not grow leaves the whole stretch as empty
  card UNDERNEATH. That check would have passed on the fault itself.
- **A TALL TILE ALONE ON ITS ROW STRETCHES NOBODY**, and three tiles in a
  two-column grid put it alone. The fixture needed a FOURTH so the tall one
  shares a row - and the mutant then reports *98px of a 228px tile sits
  below its switches doing nothing*, which is what he photographed.
- **AND EQUAL CELLS ARE NOT A TIDY ROW.** At 1024 all four stretch to 191,
  so "is any tile taller than the shortest" finds no difference at all and
  excused the check at the width it had most to say about. The guard is
  STRUCTURAL instead - a switch row holding more controls than its
  neighbour is what makes a row ragged - because a height test cannot tell
  a stretched row from an even one.
- **IT BELONGS IN `shots.js`, NOT THE WALK.** Written into `browser.js`
  first it measured **zeros**: that step runs with the screen not shown,
  and `getBoundingClientRect` answers a box of nothing there. The earlier
  checks in the same step read `textContent` and `className`, which survive
  it. This file's oldest lesson about a hidden panel, met one harness over.
- **NOTHING HERE MEASURED A TILE'S INSIDE.** The tap scan asks whether a
  control is big enough; no check asked whether the card AROUND a control
  does anything at all, and a card drawn with a border and a pointer cursor
  is a promise. 549 layout checks became 568.

**A VERDICT IS NOT A SCALE, AND THREE WORDS WERE NOT RUNGS OF ANYTHING**
(2026-12-21, *"can we come up with a Likely to Like Scale in words - from
Unlikely to Very Likely?"*). The row read **Likely to like: for you**, which
is a label joined to a value that answers a different question - and the
three words it could ever say were `for you`, `worth a look` and `unknown`.
A reader cannot place any of those on a ladder, which is the whole of what
was wrong with it.

- **ONE TABLE CARRIES THE WORD AND THE GATE.** `L.LIKELY_RUNGS` holds each
  rung's floor, the word a reader meets AND the verdict the code tests, and
  `L.likelyRung` is the one door that places a score - so a sentence and a
  gate can never disagree about one score (30d). **BOTH EXISTING FLOORS ARE
  UNCHANGED**, 110 and 45, which is what made this safe: the verdict string
  is compared at **five** sites - `L.offerAdvice`, `fitTwoWays`'s taste
  gate, the bar pick, the offer rank weight and the shop count - and a
  rename would have left every one of them silently reading false.
- **THE TOP BAND SPLIT BECAUSE IT WAS CARRYING TWO ANSWERS.** Measured on
  his 452 unowned whiskies before anything was written: **29** at 160+,
  **184** at 110-159, **158** at 45-109, **81** under 45 - so one word, *for
  you*, covered 213 of 452 with 29 of them standing far above the rest. The
  floors are `L.LIKELY_RUNGS`' to move and the counts are why they are
  where they are.
- **AND THERE IS NO "UNLIKELY" RUNG, WHICH IS THE HALF HE ASKED FOR.** The
  score only ever ADDS - a house +70, each cask family +45, peat +35, a
  style +20, a flavor, a proof band +15 - and **nothing anywhere in it
  subtracts**, so a low score means nothing on this shelf points at the
  bottle and never that anybody would dislike it. Calling 81 bottlings
  unlikely on no evidence against them is this file's oldest fault, and the
  line would often sit directly under *"New ground, and squarely your
  taste."* Earning it would mean letting a 1 vote AGAINST, which
  `L.SCORE_WEIGHT` refuses on purpose (*"saying no votes for nothing rather
  than against anything"*, and *"lack of a rating is not a negative"* two
  days earlier). Put to him with the measurement, he chose **little to go
  on** over his own word.
- **THE FLOOR RUNG SAYS ITS PIECE ALONE.** `judgeListing`'s reason at that
  rung is *"No house, wood or style you drink points at it"* - the same
  thing the word says - so `likelySay` still answers nothing there and the
  caller keeps its own line, which is the behaviour that already existed.
  `L.LIKELY_UNKNOWN_SAY` is built FROM the floor rung's word rather than
  typed, or the bottom of the ladder would be spelled twice.
- **AND BOTH CALL SITES COULD UNDO IT WITH EVERY ASSERTION GREEN**, the
  eleventh build running. `candLines` handed `likelySay` the word and
  **dropped the score**, which puts every row on the floor rung whatever its
  verdict says; and `judgeListing` spelling the two floors out again is a
  second copy that agrees today and drifts the day one moves - measured, the
  mutant for it passed `lint.js`, all 187 consistency checks and 10,293
  assertions. `consistency.js` holds both and each mutant reports in the
  fault's own words.

**EACH SCREEN RAN THE HALF OF THE AUDIT ITS ARGUMENTS ALLOWED** (2026-12-22,
*"Yes, build that door"*). `L.libraryAudit` takes `brands` and `homes`, and
neither caller passed both: the admin library scan passed brands and the ref
registry with **no house table**, so `L.homeFault` could never fire there, and
the app's Tidy your shelf passes the house table with **no brands**, which is
deliberate - `index.html` reads `LIB.ref` in six places and sets it nowhere.
So the one screen that reviews the whole library could not raise a misfiled
category, and nothing said so.

- **THE DATA WAS ALREADY ON THE PAGE.** `LIB.ref.houses` holds **1,106
  houses, 1,076 with a country**, against the **136** `map.json` places - and
  `L.houseCountries` answered **0** for it, because it reads map.json's five
  tables and nothing else. `map.json` is not served to the admin page and is
  not needed: the registry folds into the same door as a sixth source, last,
  so the curated tables win a house both name.
- **KEYED BOTH WAYS, because the registry spells with underscores and
  `L.houseKey` spells with spaces.** Only **422 of 1,106** of its keys equal
  `houseKey` of their own name, and nearly all of the rest are that same
  difference - so the fold reads the record's name AND the key with its
  underscores opened out. Together the table places **1,127** houses and
  **621 of 877** library rows, against 565 from map.json alone.
- **AND THE FIRST DRAFT WOULD HAVE CRIED WOLF THIRTY TIMES.**
  `L.SUB_COUNTRY.scotch` is **Scotland** and the registry says **United
  Kingdom** - **408 of its 1,076 placed houses**, its largest bucket - so
  every registry-placed Scotch read as misfiled: **4 faults to 34**, with
  Aberfeldy 12, Bowmore 15 and Caol Ila 12 among the new ones, each filed
  perfectly correctly. A check that cries wolf is worse here than one that
  misses, and this was caught by measuring against the real library rather
  than by reading the code.
- **A COARSER PLACEMENT IS NOT A CONTRADICTION, only a vaguer answer.**
  `L.COUNTRY_WITHIN` is the one table that says so, and **Ireland is in it
  too**, because Bushmills is in Northern Ireland and so in the UK. With it
  the list is **5**, and the two the registry adds are both right: **Jameson
  Triple Triple filed as bourbon**, and **Kilkerran Bourbon Cask Matured 8
  Year Old Single Malt Scotch Whisky filed as bourbon**, where the cask named
  in the name fooled whoever filed it - the `Starward Lagavulin Cask Finish`
  trap this file already records, met from the other side. On the admin page,
  which has no map.json, it reports **3**; the app's own 4 are unchanged, so
  nothing was taken away from the screen that already worked.
- **AND THE MUTANT THAT WOULD NOT FIRE WAS RIGHT.** Excusing a claim wherever
  its country HAS a parent - `if (L.COUNTRY_WITHIN[says])` rather than
  `=== at` - passed every assertion, because each one either asked a United
  States claim, which has no parent, or a house placed in the parent itself.
  It makes every scotch and every irish unfalsifiable. A scotch whose house
  sits in Australia is the case that discriminates, and nothing had asked it.
- **AND THE REGISTRY'S BELGIAN HALF IS NOT A BAD QUERY, which was asserted
  here before it was measured.** 289 of its rows are Belgian, its second
  largest bucket, including **Delhaize**, a supermarket chain - so this paper
  said the SPARQL was wrong and that it should be fixed. It is not.
  `wd:Q1251750` is *distillery*, and **271 of 400** sampled Belgian rows carry
  `P31 = distillery` directly: Belgium has a large catalogued history of
  jenever distilling, and Delhaize is tagged both supermarket chain and
  distillery because it once distilled. The rest are breweries, malt houses
  and heritage buildings that really do hold a still.
- **AND THEY COST NOTHING, measured rather than assumed.** Of the **400**
  library houses the registry places, every one lands in a plausible country -
  190 United Kingdom, 154 United States, 27 Ireland, and the single unusual
  one is **Milk & Honey Distillery in Israel**, which is correct. Not one
  Belgian row places a library house. **Narrowing the query would be the real
  fault**: only **2** of those Belgian rows are tagged *whisky distillery*, so
  filtering on that would take the table apart to remove rows that match
  nothing. The noise is 289 unmatched rows in a cache, and the thing to do
  about it is nothing.

**AND THERE IS ONLY ONE JACK 7** (*"there is only one jack 7"*). The pair this
work started from was never a naming question: `Jack Daniel's Old No. 7` and
`Jack Daniels 7` are one whisky, filed under two categories, which is why no
identity rule would pair them. Merged through what `libraryMergeWrite` does -
**and that door carries no fields**, so the losing row's `msrp` of 18, its
size and its obscurity were patched onto the keeper first, or a merge would
have thrown away the only price either row had. **One bottle on a real shelf
pointed at the losing row**, which is exactly why the display name is buried
beside the key. 877 entries to 876.

**AN AGE BOTH STATE WAS STANDING IN FOR AN IDENTITY, AND A BOURBON HAS NO
AGE** (2026-12-22, *"Fix the duplicate scan blind spot"*). Three claims look
for a duplicate - `dups` buckets by identity or by normalised name, `samestart`
wants one name to be a prefix of the other, and `samefacts` wants a shared
house, strength and age. **W.L. Weller Full Proof** and **Weller Full Proof
Kentucky Straight Wheated Bourbon Whiskey** reach none of them: they normalise
apart, neither is a prefix, and `samefacts` opens with
`.filter(r => r.name && r.dist && r.proof && r.age)` - so **an entry with no
age statement could never reach it at all**, which is most bourbon.

- **THE AGE REQUIREMENT WAS RIGHT WHEN IT WAS WRITTEN AND IS NOT RIGHT NOW.**
  Its own comment says letting two entries match on having no age reported 257
  pairs on a 766-entry library - true of a house-and-strength rule, which is
  what it was before `identityPairable` joined it. Measured on 877 entries:
  with no registry the list goes **18 to 70** without the age, on the weaker
  type-and-marks test, and with the registry answering it goes **2 to 7**. So
  the age is required where there is no identity to ask and not where there is
  - one condition, `(brands || r.age)`, rather than a fourth claim.
- **AND ALL FIVE NEW PAIRS ARE WORK WORTH DOING**: Bardstown Bourbon **Co**
  against Bardstown Bourbon **Company**, W.L. Weller Full Proof against Weller
  Full Proof, Westland Beer Cask Finish against itself written longer, and two
  Woodford pairs that are judgments. The Bernheim pair ruled on the day before
  now surfaces for judgment rather than hiding.
- **`L.sameBottle` IS NOT EVIDENCE OF A DUPLICATE, which is what the first
  report of this got wrong.** It was cited as proof that the Jack Daniel's pair
  is one bottle - and asked over the library without a registry it calls
  **5,660 pairs of 877 entries** one bottle, a bourbon matching a vodka, a gin
  and a brandy. It answers *could these be the same*, which this file already
  records about `L.seedOwned` one floor down: a test like that cannot identify
  one bottle out of hundreds. It is the decider INSIDE a bucket and nothing on
  its own.
- **AND THE JACK DANIEL'S PAIR IS A MISFILED ROW, NOT A NAMING PROBLEM.**
  `Jack Daniel's Old No. 7` reads `tennessee|jack daniel|jack daniels|||e7|p800`
  and `Jack Daniels 7` reads **`bourbon`**`|jack daniel|jack daniels|||p800` -
  the same house at the same proof, filed under two different categories, which
  is why no identity rule may pair them. A type that disagrees is a real
  distinction and the duplicate finder is right to refuse it; what should raise
  this is the category fault, and that is the job below.
- **WHICH IS BLIND ON THE ADMIN PAGE, and both call sites are half-fed.** The
  library scan calls `libraryAudit(products, reviewed, null, brands, ref)` with
  **no house table**, so `L.homeFault` can never fire there; the app's Tidy
  your shelf passes the house table and **no brands**, so none of the identity
  duplicate rules can fire there. Each screen runs the half of the audit its
  arguments allow and nothing says so. **The data is already on the admin
  page**: `LIB.ref.houses` holds **1,106 houses with a country**, against the
  136 `map.json` places, and `L.houseCountries` answers **0** for it because it
  reads map.json's shape only. A door that builds the table from the registry
  is the fix and is its own job.
- **THREE MUTANTS, ONE PER BRANCH**: the age required unconditionally reds the
  ageless pair, the age dropped entirely reds the no-registry guard, and ages
  no longer having to agree reds that line.

**FOUR ANNUAL RELEASES WERE ONE QUESTION ABOUT ONE GENERIC ENTRY**
(2026-12-21, *"Yes make the derbys unique"*, then *"There are more than
those 4 examples. Needs to be able to sense those regular releases"*, then
*"Smart app can merge"*). Woodford Derby 145, 149, 150 and 152 each sat in
the queue asking whether it was the single library entry *Woodford Reserve
Derby*. Merging them would have collapsed four whiskies into one and
stranded every shelf pointing at them.

- **THE FACTS COULD NOT TELL THEM APART, and a lookup never could.**
  Measured: all four state `proof=90.4, age=-, fin=-` against an entry
  stating exactly the same, because Woodford bottles nearly everything at
  90.4 - so `L.sameBottle` answers **true for all nine** near-matches in
  the queue. What separates a 145 from a 149 is the YEAR, which lives in
  the NAME and in none of the eight fields the comparison reads. Nine
  lookups would have been spent to arrive back where they started.
- **`L.editionsDiffer` NEEDS A MARK ON BOTH SIDES**, which is right for
  telling two releases apart and useless against a generic entry. And
  `L.bottleMarks` reads only one of the shapes in use: measured, *Octomore
  14.1* gives `s14.1` and *Edition 152* gives `e152`, while **Act 10 Scene
  6, Chapter 7 and a bare Derby 145 read as nothing at all**.
- **AND A LIST OF RELEASE WORDS IS THE CURATED LIST THAT GOES STALE.** The
  first version enumerated act, scene, chapter, edition, volume, release,
  series, batch - and he was right that there are always more. **The other
  side is CLOSED**: a number in a whisky name is an age, a proof, an ABV
  or a size, or it says which release this is. `L.NOT_A_RELEASE` names the
  four and everything else is a release, so Cask 42 and Vintage 1998 read
  without anybody listing them.
- **THREE WAYS A NUMBER SAYS WHICH RELEASE, and the OTHER name decides
  which.** The same label carrying a different number (*Edition 2* against
  *Edition 1*); a label the other name has not got (*Chapter 7* against
  *Little Book*); and a bare number too large to be an age (*Derby 145*
  against *Derby*). The third needs `L.RELEASE_MIN` because *Glen
  Something 18* against *Glen Something* is an age and reads identically -
  which is why freshness alone is not the test, and why the decision sits
  in the comparison rather than the reader.
- **AN ORDINAL PUTS THE NUMBER FIRST** - *2nd Edition* says what *Edition
  2* says - and the library's own Heaven Hill rows are filed as *1st
  Edition*, so read as written that pair stated nothing. **Found by my own
  test fixture**, which used those real names and refused to pass.
- **MEASURED FOR OVER-SEPARATION BEFORE IT SHIPPED, which is the risk that
  matters.** Across all 869 library entries, 61 have a near match at all
  and **13 would be kept apart**: eleven are right (Angel's Envy 2021,
  Barrell Batch 34, Heaven Hill 1st Edition, Laphroaig Batch 016, Maker's
  Mark Pharoah 2015) and **two are wrong** - *Jack Daniel's Old No. 7*
  against *Jack Daniels 7*, and *Michter's US\*1 Small Batch* - where the
  number belongs to the product's own name. Two bad separations in 869,
  each costing a duplicate, against collapsing four releases into one.
- **AND THE MERGE THAT MAKES THAT TRADE SAFE HAS A BLIND SPOT.** The
  library scan reports a duplicate for identical names and for near ones
  (*Foo Bourbon Whiskey* against *Foo Bourbon*) - and reports **nothing**
  for the Jack Daniel's pair, though `L.sameBottle` says they are one
  bottle. So the one shape this rule gets wrong is the one shape the scan
  cannot surface. Both those pairs are already in the library, so nothing
  new breaks; what is open is a future offer of that shape. Widening the
  duplicate finder is its own job.
- **AND THE VERDICT STAMP HAD TO MOVE WITH THE RULE.** `L.INTAKE_RULES`
  goes to 3, or every offer already waiting keeps the answer the old rule
  gave it. Measured after: five rows separate - the four Derbys and the
  High West Midwinter - and eight stay as real questions.

**DELETE WAS A DEAD END ON EVERY BOTTLE ANYBODY OWNED** (2026-12-21, a
report from Smoky Bill, *"The retire and delete process remains challenging
to understand and do"*). Measured in the running app: the Delete control on
the bottle page is drawn **enabled, with no title**, on every bottling the
shelf holds - **359 of the 846 in his catalogue** - and pressing it only
toasts *"Finish its bottles before deleting it"*. An instruction where an
action was asked for, on the one control whose name says what somebody
wants.

- **THE RULE HE ASKED FOR WAS ALREADY THERE, which is why this was a
  control fault and not a design one** (*"If only one instance of a bottle
  exists when finished ask why and ask delete or not. If more than one
  instance there would be no delete"*). The stages slider's Finished stop
  asks the reason, and `askWhatNow` then offers **Take it off my shelf**
  the moment `L.canDeleteProduct` says the shelf holds none. More than one
  left and it offers nothing. Nothing in the engine needed changing.
- **AND `removeBottling`'s `ask` BRANCH HAS NEVER BEEN REACHABLE.** It
  carries *"That was your last one. Take X off your shelf as well?"* and
  **both call sites pass false**, because `askWhatNow` IS that question.
  Dead code that reads like the feature working.
- **`L.deleteWhyNot` IS THE ONE DOOR and it names the step that does ask.**
  *"Your shelf still holds 2 bottles - slide each one to Finished, and the
  last one asks whether to delete this entry."* The button's title, its
  aria-label and the guard's own toast all read it, so a refusal before the
  press and a refusal after it cannot disagree (30d). An assertion holds it
  to `L.canDeleteProduct` across every key on the shelf: the two doors
  answer one question and must never split.
- **GREYED, NOT HIDDEN, and the layout is the argument.** The five actions
  are two halves over three thirds; drop one and the line stops short with
  a gap beside it, which has had its own check since 2026-12-14. And a
  control that disappears is a control nobody knows they had - the shape
  the do-not-open lock already settled, where a greyed control has to say
  why it is greyed.
- **AND IT MOVED OUT, because `showBottle` was at its ceiling EXACTLY.**
  303 allowed and 303 used, so four lines took it to 311 and the comment
  explaining them to 319. `deleteBtn` is the control as a thing in itself,
  the shape `instanceRow` and `caskBlock` set, and `showBottle` came down
  to 302. The ratchet does not go up (30f).
- **THE WHOLE OF IT IS SCREEN CODE (rule 30), so it is guarded twice.**
  `consistency.js` fails a Delete control that does not ask the door, is
  never disabled, or carries no aria-label - 187 checks became 188 - and
  the walk presses the real one, reading the instance rows rather than
  trusting its own fixture. The mutant that puts the live button back reds
  the walk in the fault's own words.

**THE TASTE RINGS WERE A PLACE IN A LIST DRAWN AS IF IT WERE A
PROPORTION** (2026-12-21, *"I wonder why Winey is such an outlier"*). The
radar draws two series on one radius: the shape is what the shelf holds, a
real proportion, and the ring was **the word's INDEX in a sorted list**.
Fifteen words therefore scored 100, 93, 86, 79, 71, 64, 57, 50, 43, 36, 29,
21, 14, 7, 0 - even steps, whatever anybody answered - so **every chart ever
drawn carried a 100 and a 0 that said nothing about the person**, and the
caption invited a comparison between a rank and a proportion.

- **THE HONEST NUMBER WAS ALREADY COMPUTED AND THROWN AWAY.**
  `L.tasteOrder` works out wins and losses per word, sorts on `wins minus
  losses`, and only the position survived. `L.tasteWinRate` is the rate.
- **AND `wins MINUS losses` HAD THE BOTTOM WRONG.** It pays a word for
  being asked: on the real answers `oak` is **1-11** and `tobacco` is
  **0-6**, so oak sank below the word that was never once picked and the
  chart named the wrong least-liked flavour. A rate does not care how often
  a word was asked.
- **NOTHING ASKED IS NOT A RATE OF NOUGHT.** `L.tasteOrder` opens a record
  for both members of every pair, so a pair shown and unanswered leaves
  0-0 - which must read as nothing asked, not as a word nobody wants. The
  oldest lesson in this file, met in a new place.
- **MEASURED ON THE REAL ANSWERS, THREE AXES STOPPED DISAGREEING.** Fruity
  84 against a ring of 85 where it was 93; peaty 22 against 22, where it
  was 14; cereal 37 against 40, where it was 29. Those gaps were the scale,
  not the person. Woody goes 0 to 8, earthy 7 to 0, and winey - the
  question that started it - goes 93 to 89 against a shelf of 35, which is
  a real gap and stays.
- **AND THE SCALE STAYS LINEAR, ON PURPOSE** (asked directly, *"Should the
  scaling be non linear?"*). The whole value of the change is that both
  series are now proportions on one radius, so *is the ring inside or
  outside the shape* is a real question; bending one breaks it and bending
  both changes nothing about the comparison. A radar flatters the high end
  because the eye reads AREA, but that bias lands on both series alike, and
  the measured spread uses the whole range rather than bunching.
- **AND THE FIRST ASSERTION FOR IT COULD NOT FAIL.** "Not every ring is
  nought" is satisfied by the position scale, which puts exactly ONE word
  at the bottom. The fixture that discriminates is **two words that each
  won everything and never met**: a rate says 100 and 100, and a position
  can only ever say 100 and 89. The fixture before it was worse than weak -
  eleven of its twelve families fell under `L.tasteAxisFloor` and were not
  drawn at all, so the check was reading a single ring.

**54 OF 56 OFFERS WERE WAITING FOR A PERSON, AND THE RULE THAT PARKED THEM
WAS WRITTEN FOR A FAULT THE QUEUE DID NOT HAVE** (2026-12-21, *"these
searches need improvement - i don't want to be the gating factor"*, with
*"if one is already in the library, it should win any conflict"*). The
nightly intake reported **0 to work through** while the admin page showed
54 needing him - both right, and together the whole fault.

- **A VERDICT OUTLIVED THE RULE THAT REACHED IT.** Every one of the 56
  carried a stored `ask`; the web had had its one try, and an ask only a
  person can clear stands for ever. `L.INTAKE_RULES` is the rule-set
  version and `L.intakeVetted` refuses a stamp from before it - the
  discipline `L.TERMS_VERSION` and `L.LATELY_RULES` already have. Without
  it a changed judgement reaches NEW offers only and every offer already
  waiting keeps the old answer. Measured after: **0 to work through became
  55.**
- **AND THE RULE ITSELF WAS WRITTEN FOR TYPOS, OF WHICH THERE WERE NONE.**
  Its own comment says *"a new distillery or a typo, and the shelf cannot
  tell which"*. Measured on the 39 it had parked: **17 name a distillery in
  the field itself** (Archie Rose Distilling Co., Royal Oak Distillery,
  Tin Shed Distilling Co.), 3 the TTB registry maps, 19 are brands or real
  new houses - **and not one typo.** The cost ran backwards: a typo that
  gets in is one correctable field on a row anybody can reach, while a real
  distillery parked blocks its bottle for ever and lands on one person. It
  goes in marked (`newHouse`), and the library scan lists them.
- **THE MARK IS NOT A ROW FAULT, and that is structural rather than
  tidiness.** The intake gate tests `L.rowFaults`, so a fault here would
  refuse the very entries the finding exists to put in front of somebody -
  a row could never get in to be reviewed. It is its own `add()` in
  `L.libraryAudit`, beside `housename` and `nodist`, and **its repair is
  the Keep them verdict that already existed**: a list of decisions with a
  way to rest each is what that screen already is.
- **AND THE SUGGESTION HAD TO MOVE WITH IT.** `L.houseMeant` answers null
  on an exact match - correct, and it means that once the row is IN, its
  own house is in the library's house list and the proposal can only ever
  answer nothing. `L.newHouseItems` measures against the houses nobody
  doubted, which asks the real question: does this unconfirmed spelling
  read like one the library already trusted? That is the typo case and the
  only case a proposal helps.
- **HIS OWN RULE WOULD HAVE LOST DATA, AND THE EVIDENCE IS FOUR ROWS.**
  Of the 12 `nearly one already in`, **every one genuinely differs** - four
  are Woodford Derby **145, 149, 150 and 152**, all matching one generic
  *Woodford Reserve Derby*. Letting the library win collapses four annual
  releases into one and strands the shelf bottles pointing at them; the
  code's own comment already said so (*"a name that says something the
  entry does not is not moved by the subscription"*). Those 12 asks are
  protecting him, and they stay.
- **AND THE STORED RECORD WAS BUILT BY HAND IN TWO FILES**, so a field
  added to it could land in only one. `L.intakeRecord` is the one door that
  `intake.js` and `admin.html` both write through - found while adding
  exactly such a field.
- **THE NOTE COULD NOT LIVE INSIDE `libraryAudit`.** One `add()` line took
  it from 128 to 129 and the comment explaining it to 137 - a long comment
  inside a function counts toward its ceiling. `L.NEWHOUSE_SAY` and
  `L.newHouseTitle` are the words, which is the shape `housename` already
  had one line above. The ratchet does not go up (30f).
- **AND NOTHING HERE COULD HAVE FOUND ANY OF IT.** Every check grades the
  code against a snapshot; a queue that has stopped moving looks identical
  to one with nothing in it. It was found by running the real job against
  the real account and reading what it said it would do.

**THE TILE'S OUTLINE VANISHED UNDER THE POINTER, AT NIGHT ONLY**
(2026-12-21, *"why does the outline disappear with focus and why is not the
whole box clickable?"*). `.roomcell:hover` lifted the border to
`--ink-ground`, which is CHROME and does not flip - so it painted near-black
on a near-black card. Measured: resting **3.17**, hover **1.18**; by day the
same rule reads 17.12, because `--ink` and `--ink-ground` hold the identical
value there, which is exactly what hid it. The `--ink-deep` fault a fifth
time, in the hover arm. On `--ink` it is 17.12 by day and **14.53** at
night, and nothing moves in daylight.

- **A HOVER STATE IS DRAWN BY NO SCREEN, so no pass here measures one** -
  the same hole as `.field.looked` and the state grounds, one property over.
  All seven hover borders in the app were measured by hand the same day and
  the other six clear both themes; `.chip:disabled:hover` is faint on
  purpose and is not one.
- **AND HALF THE CARD WAS STILL DEAD.** Stretching `.rc-open` fixed the
  space above the switch row and left the row's own slack unclickable, on a
  card drawn with a border and a hand cursor. The CELL carries the press
  now, with `e.target.closest('button, a') !== open` letting every other
  control keep its own - a RULE rather than a list, so a control added to
  that row tomorrow is not swallowed.

**A REASON EVERY ROW SHARES IS NOT A REASON TO PICK ONE** (2026-12-21, from
the first gap list the library ever filled). Each suggestion printed **"36
of your bottles are in oak wood"** - true of each, and useless for choosing
between them, because on an oak gap every row IS an oak bottle. And each
said *"A buddy has it, so one can be got."* two lines under *"Nik has this
- you could try it before buying one."*: one fact twice, the second vaguer.

- **`L.findLikelySay`'s OWN COMMENT HAD CLAIMED THE NAME WAS SOMEBODY
  ELSE'S TO PRINT**, and nothing enforced it. A comment stating an intent is
  not the mechanism - the third time this file has recorded that sentence.
  It says nothing now where the row above has already named them.
- **THE LINES ARE BUILT FOR THE WHOLE LIST BEFORE ANY ROW IS DRAWN**, since
  a shared reason cannot be seen a row at a time. `L.candTrim` is the door
  and the VERDICT survives whatever it says: a list where every row is for
  you is worth knowing, and it is what the order is built on.
- **AND RUNNING IT FOUND TWO FAULTS IN THE CHANGE ITSELF.** `L.LIKELY_LEAD`
  was declared BELOW the sentence that reads it, so the unknown verdict
  built *"undefined: not enough known about it yet."* and the trim threw it
  away as a line it did not recognise. And a trim must never EMPTY a row -
  where every line is shared, which is what a list of bottles nothing is
  known about looks like, it took the lot and left a name with no reason
  under it. An empty state over full data is a fault, met in my own code
  an hour after writing the same sentence about somebody else's.
- **BOTH CALL SITES ARE SCREEN CODE WHERE NO ASSERTION REACHES**, the tenth
  build running. `consistency.js` holds all three claims and each mutant
  reports in the fault's own words.

**THREE PRICES, AND ALL THREE WERE ALREADY IN THE CODE** (2026-12-23, *"i
think i want to position this app for those who consume the spirits, not
those who resell and flip… value is mostly an insurance thing for
replacement cost"*, then *"then there are 3 prices, msrp, what I paid, and
market price"*, then *"what shops list it at today"*). His own shelf had
already made the positioning argument: **362 of 377 owned bottles are open**,
**0 of 359 bottlings have nothing open**, and the do-not-open lock — the
one feature built for holding a bottle back — is used **0 times**.

- **AND I TOLD HIM `msrp` WAS THE ONLY MONEY FIELD, WHICH WAS WRONG.** My
  field scan matched `/price|cost|msrp|street|retail|value|paid/` and `sec`
  does not look like a price, so it reported "msrp only" over a field
  carried by **32 rows**. All three prices existed: `msrp` on 668 of 846
  rows, `paid` on **330 of his 393 bottles** — which this paper said was
  "recorded nowhere" — and `sec` on 32, with `L.premium` already
  computing the ratio and an App use term already calling it *"the honest
  version of an allocation label"*. **Name a field by what it holds, or the
  next scan for it misses it.**
- **THE THREE ARE THREE DIFFERENT KINDS OF THING, which is what settles
  where each lives.** `msrp` is a FACT about a bottling and does not age, so
  it is library canon. `paid` is a fact about THIS BOTTLE — he holds 18
  bottlings more than once, up to four of one, bought at different prices —
  so it is on the instance. **The market price is an OBSERVATION**, and an
  observation with no date cannot answer "what does this cost now": one from
  last spring is not today's replacement cost. So `secAt` travels with it and
  `L.SEC_STALE_DAYS` is 90.
- **AN UNDATED FIGURE IS NEVER COUNTED**, which is the conservative
  direction for a number somebody may hand to an insurer — so all 32
  existing rows go cold until they are next saved. **And the clause that
  says so is belt and braces**: `Number(undefined)` is NaN and `NaN <= 90`
  is false, so the arithmetic already refuses it and the mutant that drops
  the clause does NOT fire. The realistic mistake is a sensible-looking
  default, `Number(r.secAt) || Date.now()`, which makes every undated figure
  read as today's price — that mutant fires. A mutant that will not fire
  is either wrong or standing on a bug, and this one was wrong.
- **THE STAMP MOVES ONLY WHEN THE FIGURE DOES.** `L.secStamp` carries the
  old stamp through an unchanged value, because re-stamping on every save
  would make a figure typed a year ago read as today's after any unrelated
  edit — the one way this number can lie. Both writers ask it, the Edit
  details form and the CSV import, rather than each dating in its own way
  (30d).
- **AND THE TWO CELLS ON THE BOTTLE PAGE HAD TO REST ON ONE PIECE OF
  EVIDENCE.** The premium was read off `p.sec` whatever its age, so a figure
  the replacement door had just declined to count as current would still
  print a premium beside it — one screen disagreeing with itself about one
  number, the `agree.js` fault inside a single grid. The ratio is gated on
  `L.secFresh` now, which blanks it on those 32 rows, correctly.
- **THE REPLACEMENT CELL DRAWS ONLY WHERE A SHOP WAS SEEN**, and the shelf
  total reads *to replace* rather than *at list* only then, for the same
  reason: with no observation the door answers the maker's price, so the two
  figures ARE the same number and printing both is printing one twice.
- **THE LABEL FOLLOWED THE MEANING.** "Secondary" is what a bottle trades
  for between people, which is the flipper's figure; the field holds what a
  shop asks today. **Market price** on the form, on the export header and in
  `L.FIELD_WORDS`, and the import alias list — which already accepted
  *market* and *market value* — gained *market price* so a round trip
  comes back.
- **AND TWO DOORS WERE BUILT AHEAD OF THEIR CALLER AND DELETED.**
  `replaceSay` and `secFromListings` were written to fill the figure
  from the listing search, and the check that fails an L function tested but
  never wired caught both — correctly, because **the listing search never
  asks about a bottle you own**. Every candidate on that path is a gap
  filler and unowned by construction, so there is no capture point today;
  filling is the data-update job and the doors come back with it. A door
  with no caller is dead code wearing a feature's name.
- **BOTH ENGINE WRITERS ARE ASSERTED AND THE SCREEN ONE IS GUARDED.**
  `L.normalizeProduct` and `L.prepareImport` are engine, so the suite
  reaches their call sites; `bottleFacts` is screen code (rule 30), so
  `consistency.js` holds all three of its claims — 188 checks became
  **189** — and each mutant reports in the fault's own words.

**THE SERVICE HANDED BACK ONE NUMBER AND ONE LINE THREW THE LABEL AWAY**
(2026-12-23, *"I don't want manual review. Be smart."*, after *"only fill
blanks in the library and periodically update msrp and market prices"*).
`L.parseLookup` read **`raw.msrp || raw.price`**, so a service that could only
see shop prices answered one anyway and nothing downstream could tell which it
held — which is exactly how a shop's $79.99 came to sit over a maker's $40
in the shared library. Every heuristic for telling them apart afterwards was
guessing at a distinction that had already been discarded on arrival.

- **FIX THE ASKING, NOT THE JUDGING**, which is the Busker fix one layer
  down: that one stopped asking the model for an availability ADJECTIVE and
  started asking what the search SAW. From `GS_BUILD` 2.6.24 the lookup shape
  carries `listings` beside `msrp`, and the rules say outright that msrp is
  the producer's published price and nothing else — if only shop prices
  can be found, msrp is null and those go in `listings`. Then nothing needs
  disambiguating, because each number arrives labeled.
- **AND THE BELT IS CHEAP: an msrp that EQUALS one of the listings is a shop
  price wearing the wrong label.** `L.priceIsAListing` matches exactly rather
  than within a band, because a figure copied off a listing is copied, not
  approximated, and an invented tolerance would start refusing real maker's
  prices that a shop happens to sell near.
- **THE FALLBACK FOR "CANNOT TELL" IS DOING NOTHING, NOT ASKING BZ.** The
  first proposal was a correction queue for an msrp disagreement, which is a
  review queue by another name and the same thing that parked 54 offers
  waiting for him two days earlier. Declining an ambiguous update costs
  nothing: the old msrp is already there and `sec` carries the better number
  for a replacement cost anyway.
- **msrp IS FILL-ONLY AND THE MARKET PRICE IS THE ONE FIELD WRITTEN OVER.**
  That is the opposite of every other rule in `L.enhanceDiff` and the reason
  is the kind of thing each is: a maker's price is a FACT, so a blank is the
  only invitation; a shop's price is an OBSERVATION carrying the day it was
  read, so a newer reading supersedes an older one by construction and a
  wrong one expires on its own inside `L.SEC_STALE_DAYS`. **Only where the
  reading really is newer**, so a run that comes back with nothing can never
  blank a figure still worth having.
- **THE LIBRARY WAS ALREADY THE QUEUE, so no new job and no enqueue-on-add.**
  He asked why a price is not looked up when a bottle is added to a shelf, and
  the answer is that `L.libraryLists` already walks the library by what is
  missing with a per-entry cooldown — the add puts the entry in the
  library, and the library is what the job walks. An add-time lookup would also
  fire **390 calls in a morning** on a photographed shelf, which is the spike
  `L.AUTO_OFFER_MAX` exists to pace, and in a SHARED library two people adding
  one bottling must not both pay for it.
- **BUT THE REFRESH IS KEPT OUT OF THE GAP QUEUE, which is a real
  distinction.** A market price goes cold every 90 days, so filed as a library
  gap it would reopen for ever: 223 entries permanently short of something,
  `lists.done` never meaning done, and `entryScore` depressed on all of them
  for a figure that is doing its job. It is a refresh, not an incompleteness,
  and it is gathered BEFORE the early returns so a COMPLETE entry can still be
  due a price.
- **IT READS WHEN WE LAST ASKED, NOT WHEN WE LAST GOT AN ANSWER.** A bottling
  no shop lists answers nothing, writes no `sec`, and would be due again the
  following night for ever — so `secAsk` is stamped whatever came back, and
  it is the only thing pacing this. A refused CALL leaves no stamp, because
  resting an entry for 90 days over a network fault is a different mistake.
  The figure's own freshness is a separate question and `L.secFresh` is where
  it lives: a price read 100 days ago is both unusable AND due, which is one
  entry answering two questions consistently rather than one question twice.
- **AND GAPS TAKEN FIRST WITH NOTHING HELD BACK STARVE THE REFRESH.**
  Measured on the live library: **277 entries due a gap and 219 due a price,
  against a budget of 100** — so the refresh would never have run. Gap work
  SHRINKS and price work never does, so `L.fillSplit` holds a third back and
  lets either side spend what the other leaves. The share only binds while the
  first backfill runs: 219 entries on a 90-day clock is about two a night.
- **ONLY 223 OF 829 ENTRIES ARE WORTH ASKING A SHOP ABOUT.** Shops sell a
  `standard` bottle at about the maker's price, so msrp already IS the
  replacement cost on the other 533 and a lookup would buy a number the entry
  holds. `L.PRICE_ASK_SCARCITY` is `limited` and `exclusive`.
- **AND A PRICE-ONLY REPLY WAS BEING THROWN AWAY WHOLE.** `L.parseLookup`'s
  emptiness test — did the service actually say anything — was written
  before this field existed, so an answer carrying nothing but listings
  returned **null** and the entire refresh would have come back empty every
  night reporting "nothing to add". Found because a selftest case failed, not
  by reading.
- **AND THE MUTANT FOR THAT DID NOT FIRE, because the assertion was aimed
  beside it.** The guard reads `!out.name` first, so an answer that echoes the
  name is kept whatever else it holds — and the engine assertion gave its
  answer a name. The clause only turns on a NAMELESS reply, which is what a
  price pass actually produces, and the assertion says so now. A mutant that
  will not fire is either wrong or standing on a bug; this one was right and
  the test was pointing at the wrong case.
- **AND `want` HAS NEVER REACHED THE SERVICE.** `libfill` sends it on every
  lookup and `Code.gs` reads it nowhere, so `wantFor`'s claim that naming a
  gap *"steers the search at no extra cost"* is false. It costs nothing and
  breaks nothing — `enhanceDiff` takes what it needs from whatever comes
  back — so it is left as it is, recorded rather than quietly fixed.

**THE APP ICON WAS PAINTED IN THE RETIRED PALETTE, AND THE TAGLINE WAS THE
OLD POSITIONING** (2026-12-23, *"fix the icon palette and I feel like we need
to echo the tag line in the app itself"*). Found while building the Play
feature graphic: `icon-512.png` grounds at **`#F2EDE3`** with ink
**`#26211C`**, which were `--paper` and `--ink` BEFORE the repaint; the day
values are `#E4E7E3` and `#151A17`. **The same fault `privacy.html` carried
until 2026-12-12**, when every link on it measured 4.27:1 because nobody had
repainted the page — and the icon is worse placed, because it is what a
store reviewer and every installed phone sees.

- **IT REMAPS ALONG THE LUMINANCE RAMP, NOT BY SWAPPING TWO COLOURS.** The
  glass is drawn with mid-tones, so a two-colour substitution flattens every
  shade between the ink and the ground into one end or the other. Each
  pixel's position between the OLD pair is measured and placed at the same
  position between the NEW pair, so the drawing is untouched and only its two
  ends move. `recolor-icons.js` keeps the job, and writes alongside as
  `_new-*.png` unless given `--replace`.
- **AND ALPHA IS CARRIED THROUGH, WHICH IS WHAT KEEPS `mark.png` WORKING.**
  That file is a SILHOUETTE used as a CSS mask (`-webkit-mask:url(./mark.png)`)
  where only the alpha channel is read and the colour comes from a token, so
  a recolour that touched alpha would have changed every masked mark in the
  app. It writes RGB only.
- **ALL FOUR ICONS AND THE MARK, measured before and after**: ground
  `#f2ede3` → `#e4e7e3`, ink `#26211c` → `#151a17`, confirmed by
  sampling the written files rather than by trusting the arithmetic.

**AND THE TAGLINE ECHOES THE MARKETING LINE NOW, IN FOUR PLACES.** *"Know
what you own. Know what you love."* was inventory-first — the positioning
the app moved away from the same morning, when the shelf measured 362 of 377
owned bottles OPEN. It is **"Less about your shelf. More about yourself."**
in the Home masthead (which is the card with the mark, the name and the
version), the welcome card's heading, the App use entry that opens with it,
and `manifest.json`'s description, which is what an install and a store
listing read.

- **AND THE PARAGRAPH UNDER THE HEADING HAD TO MOVE WITH IT.** It ended
  *"not just what you have, but what it says about you"*, which IS the new
  heading said longer, and `shelf` would have appeared three times in four
  lines. It pays the line off with mechanism instead. A swap that leaves the
  sentence beneath restating the new line is the stutter `screens.js` checks
  for on a first run, written in by hand.
- **THE LINE IS PUNCTUATED TWO WAYS ON PURPOSE** and `MARKETING.md` says so:
  split into two sentences as a cold open, whole with `and` in the
  80-character short description. Both are BZ's. Do not make them match.

---

**THE GIFT PAGE COULD NOT SCROLL, AND NOTHING HERE HAD EVER DRAWN IT**
(2026-12-25, the first real use of a link: *"the page did not scroll - they
searched for Kentucky Rye"*). Two faults in one sentence, and the second one
is why the first shipped.

- **`#giftScreen` IS NOT A `.screen`, AND `.screen.on` IS WHERE THE SCROLLER
  LIVES.** `body` is a viewport-height flex column with `overflow:hidden` -
  deliberately, so the nav cannot scroll off - and `.screen.on` carries
  `flex:1; min-height:0; overflow-y:auto`. `giftMode()` appends its own
  child of `body` instead, so the one page in this app that is not a screen
  had no scroller at all and anything past the fold was CLIPPED.
- **AT FULL HEIGHT IT FITS, WHICH IS WHY NO EYEBALL CAUGHT IT**: 585px in
  844, 628 once an answer is drawn. **With the keyboard up it does not** -
  390x400 is an iPhone mid-typing, and there **228px is stranded, the answer
  among it**. A 5000px wheel moved the page 43px, which is the body's slack
  and not a scroller. **And typing is the one thing that page exists for**:
  the Ask field is the LAST thing on it and the answer draws underneath, so
  the fault lands exactly on the act it is built around.
- **NOTHING IN THIS PROJECT RENDERED IT.** `boot()` hands over to
  `giftMode()` before anything else draws; it is not a `.screen`, not in
  `shots.js`'s `SCREENS`, and no file here so much as named `giftMode` or
  `#giftScreen`. The oldest lesson in this paper, met on a whole second app
  rather than a panel: 25 checks became **26**, and `gift.js` is its own
  harness because this page needs its own boot.
- **AND A STYLE WAS ANSWERED AS THOUGH IT WERE A BOTTLE.** *"Kentucky Rye"*
  came back **"Not on BZ's shelf."** - true, useless about a whole category
  he owns **40** of - and then spent a real lookup asking the service to
  describe a bottling nobody makes. Any string of two characters did.
- **`L.readSub` ALONE CANNOT TELL THEM APART**, which is the measurement
  that shaped the fix: it settles **425 of 846** real bottling names to a
  type, because the type is written into the name. **The test is whether a
  BRAND SURVIVES** - `L.shopNorm` drops the style and noise words, and what
  is left of a style is either nothing or a type word. Both doors already
  exist, so there is no second vocabulary to keep. Measured: **0 of 846**
  bottlings are called a style, and **0** on just their first two words,
  which is what somebody actually types.
- **ASKED AFTER OWNERSHIP**, so a bottling that really is named for its
  style still answers as the bottle it is.
- **IT REDIRECTS AND DOES NOT JUDGE** (BZ's call, asked with the
  measurement). The link publishes the palate on purpose and could have
  answered *"rye is squarely his taste"*; a count of his ryes is SHELF
  INFORMATION, which is the one thing a gift link exists to withhold, and
  hashes are published rather than names for exactly that reason.
- **THE OWNERSHIP HALF WAS SOUND and the first report of this said
  otherwise.** *Elijah Craig Small Batch* answering "not on the shelf" read
  as a broken check and is simply a bottle he does not own: measured, the
  page answers **359 of 359** exact catalogue names and **355 of 359** on
  just the first three words.
- **AND THE CALL SITE IS WHERE NO ASSERTION REACHES**, the twelfth build
  running. `giftAsk` is screen code (rule 30), so `gift.js` presses the real
  control and **COUNTS the lookups** - and it asks a real bottling too, or
  "it spent no lookup" is satisfied by a page that asks the service about
  nothing at all. Four mutants, one per branch, and the one that drops the
  engine branch reports BZ's own words back.

**THE FOUR SCHEDULED JOBS WERE TESTED BY NOTHING THE GATE RAN** (2026-12-25,
*"add the nightly selftests to the push gate"*). Each holds its own cases -
`logwatch` 12, `intake` 30, `livescan` 17, `libfill` 31 - and every one of
them ran ONLY inside that job's own 04:00 workflow. So a break shipped
green and surfaced the next morning, **in the run that spends lookups and
writes to the shared library**.

- **90 CASES FOR ABOUT A SECOND**, measured cold: 0s, 1s, 0s, 0s. That is
  the whole argument - there was never a cost to weigh against it. 26
  checks became **30**.
- **FOUR ROWS RATHER THAN ONE**, because `check.js` runs a harness that
  changed itself: editing `libfill.js` now runs libfill's cases and nothing
  else, and an engine change runs all four.
- **AND `--selftest` IS NOT OPTIONAL HERE.** Without it these same files do
  the REAL night's work, and the cloud gate holds the credentials to do it
  with - so a dropped flag is a money-and-data fault that would pass
  quietly. `consistency.js` holds the flag in BOTH places it can be
  dropped: `checks.json`'s args and `gate.py`'s own step.
- **WHICH ROWS ARE JOBS IS DERIVED, NOT LISTED** - a harness with a
  workflow of its own name is one. A list here would be the curation a
  check exists to replace, and it would go stale the day a sixth job is
  written. It also fails if it finds no jobs at all, so the rule cannot
  quietly stop applying.
- **ALL FOUR WERE GREEN WHEN THEY WERE WIRED IN**, which is worth recording
  rather than assuming: `persists.js` had a selftest sitting RED through
  every build because nothing in `checks.json` or `gate.py` ever asked for
  it, and a selftest nobody runs is a check nobody asks.
- **`refdata.js` IS THE FIFTH JOB AND HAS NO CASES TO RUN**, so it is left
  out - monthly rather than nightly, and it reads the public registries
  rather than the account. Stated here rather than silently skipped.
- **A VERIFIED SELFTEST NEVER REACHES THE NETWORK**, proved by running all
  four with no credentials in the environment: each exits on the flag
  before any read. That is what makes them safe to run in the cloud gate,
  which does hold the credentials.
- **THREE MUTANTS, ONE PER BRANCH**: the flag dropped from `checks.json`,
  the flag dropped from `gate.py`'s step, and - the one that proves the
  wiring end to end - `libfill`'s dry-run guard moved back below the
  asking, which fails three of its cases, exits 1, and reds
  `check.js --files libfill.js`.

**THE REPO HELD 1,669 NAMED LOCKS WHERE THE FOLDER HELD FOUR** (2026-12-26,
*"delete the old lock files"*). `bump.py` has pruned this folder to the
version being built for as long as the locks have existed; `push.py` only
ever ADDED. So `main` carried every build's whole source, about 550 builds
deep, beside a working tree of 108 real files.

- **A RULE, NOT 1,665 ENTRIES ON `RETIRED`.** That list is a standing claim
  about one path with the reason it went written beside it; a generated
  artifact with a strict name shape needs a shape, not an inventory. The
  rule also means the NEXT build takes the previous build's locks with it,
  so the repo cannot fill up again.
- **AND THE SHAPE IS SAID ONCE.** `bump.py` declares `LOCK_NAME` and
  `push.py` imports it - its work is behind a `__main__` guard, so it is
  safe to import. Two spellings of one shape is how the two halves come to
  disagree about which build is current (30d), and the local prune and the
  repo removal are the same decision.
- **MEASURED BEFORE A BYTE WAS SENT**, which is what deleting 1,665 files
  asks for: 1,669 paths matched, exactly the four of the version being built
  were kept, and **0 paths that are not locks matched** -
  `killer-bs-notes.csv` and `killer-bs-test.js` both clear it, which is the
  trap the old prefix invites.
- **NOTHING IS DESTROYED, AND THAT IS THE HONEST LIMIT.** A path dropped
  from the tree stays in history, so any lock ever pushed is still there by
  its sha - which is what a delivery record needs. This is repo hygiene:
  size, clone time, and the whole-repository rebuild `gate.yml` already
  works around. **It is not what makes the source private**, and nothing
  short of a private repo is.
- **NOTHING READS AN OLD ONE.** `audit.py` proves the delivered file is the
  tested file against the four locks of the version being built, and
  `bump.py` writes them. No other file in this project names a lock at all,
  so the recovery a lock exists for - v2.11.3, when a bad splice duplicated
  15,000 characters - used the CURRENT lock, which is the one that stays.
- **FIVE MUTANTS, ONE PER WAY IT GOES QUIET**: the shape undeclared, the
  import dropped, the shape spelled twice, the superseded set not worked
  out, and worked out but never put in the tree. **The failure mode is
  silence** - nothing looks at a repository's size, which is exactly why
  this ran unnoticed for 550 builds.

**A CSV OF SOMEBODY ELSE'S TASTING NOTES, AND 55 OF THEM ARE IN THE SHARED
LIBRARY** (2026-12-26, *"delete the csv too"*). `killer-bs-notes.csv` was 135
rows of PRODUCERS' own prose - nose, palate and finish, each with the source
it was taken from - dated 2026-09-02, read by nothing, named by no push list
and no `checks.json` entry. `push.py` has refused to send a CSV since long
after it landed, so it sat on `main` by seniority.

- **TWO REASONS IT GOES, AND THE SECOND IS THE ONE THAT MATTERS.** The
  standing rule for any third party is FACTS ONLY - name, age, proof, cask,
  mash, price, release date - and never their copy; and a public repo whose
  LICENSE reserves all rights over everything in it should not be reserving
  rights over somebody else's writing.
- **BUT DELETING THE FILE DOES NOT DELETE THE CONTENT.** Measured on the
  library before it went: **127 of its 136 bottlings are library entries,
  and 67 carry its nose prose BYTE-IDENTICALLY in `tn.nose`.** That is in
  the shared library every signed-in account reads, not in a loose file.
- **AND `tnSrc` SPLITS THE 67 INTO TWO DIFFERENT PROBLEMS.** **55 carry no
  `tnSrc` at all**, which is what an import from before provenance stamping
  looks like - those are the CSV, landed. **12 are stamped `model`**, which
  means the service produced text identical to the producer's official
  notes. The first half is history; the second half is `libfill.js`, which
  asks for tasting notes every night and can do it again tonight.
- **THE LIBRARY AS A WHOLE IS MOSTLY CLEAN, which is worth stating so the
  finding is not read as bigger than it is**: 787 of 829 entries carry
  tasting notes, **632 of them stamped `model`**, 154 unstamped and 1
  `label`. So the exposure is the unstamped tail, not the library.
- **NOTHING WAS REWRITTEN.** 55 shared-library entries is a decision about
  other people's data on a live account, not a cleanup to fold into a build,
  and the 12 `model` ones are a question about what the service is allowed
  to return rather than about any row. Both are BZ's to settle.
- **FOUND BY LOOKING AT THE FILE BEFORE DELETING IT**, which is the only
  reason any of it surfaced: the request was to remove one orphaned CSV, and
  the orphan turned out to be a copy of something already in the library.

**A PHONE THAT CAN NEVER UPDATE READ AS A PHONE BEING REFUSED**
(2026-12-30, from the daily log read). One iPhone had 70 refused writes in a
week, and every one was the removed Popular feature trying to save.

- **THE FAULT IS THE ADDRESS, NOT THE WRITE.** The app moved to
  `bottlefolio.app` in v2.10.83 and the old address answers 301. A browser
  refuses a service worker script that arrives by redirect, so a copy
  installed before the move keeps its build for good. **No build can reach
  it**: the person opens bottlefolio.app in Safari, signs in, adds it to the
  Home Screen and deletes the old icon. Three of seven accounts were on one.
- **THE COPIES THAT NEED THE TAG ARE TOO OLD TO ASK FOR IT.** `L.originSay`
  reads an origin a device has published only since v2.10.87, so the People
  row could not mark a single stuck phone. `L.stuckSay` asks the build
  number, which every copy has always reported.
- **THE LOG READ DROPS A RETIRED FEATURE'S PAIR AND NOTHING ELSE.** The raw
  refusal and the line naming the feature are two lines, and the raw words are
  shared by every write in the app. `L.dropRetired` drops a refusal only when
  the line that owns it sits directly above, so a real one still raises.
- **AND THE REFRESHED SNAPSHOT FOUND TWO BOURBONS NOBODY COULD BE OFFERED.**
  Woodford's Honey Barrel Finish and a Penelope private batch nicknamed
  Peanut Butter S'more were read as flavored on a word in the name. The
  exact phrases join `L.FLAVOR_NOT`; honey and peanut butter whiskeys are
  still refused.
- **AND THREE DERBYS WERE ONE BOTTLE TO THE VENN.** `L.bottleMarks` read
  "Edition 152" as a release and skipped a bare "145", so the identity dropped
  the only word telling them apart. The offers queue had been ruled right on
  2026-12-21 and the identity had not. `L.bareReleases` marks a bare
  three-digit number unless it is the bottle's own proof: 8 names of 901.
  `agree.js` caught it, and recording the pairs would have hidden it.
- **`logcheck.js` READ ONE NIGHTLY JOB OF FOUR**, and the live scan had been
  red three days running with the report saying the nightly job was fine.
  It prints all four, and names the stuck phones.

## Files worth knowing

| | |
|---|---|
| `index.html` | the app |
| `admin.html` | **the admin page** — a desktop page beside the app that reads the engine out of `index.html` rather than copying it. See The admin half |
| `privacy.html` | **the privacy policy** — and `consistency.js` now holds it to the code: every host `index.html` contacts must map to a service the policy names, matched by suffix so a project subdomain needs no new entry. It said Anthropic receives "the bottle name or the photograph", which was true when a lookup was all there was; asking the in-app guide a question posts the whole `tool_result` back, which can carry this person's shelf and a buddy's name and counts. Prose cannot be checked — a host in no entry can, and the table forces a DECISION when a new address appears rather than letting it ship undeclared — a static page beside the app, no sign-in, no install, added 2026-11-02 for the stores. Every claim on it was read off the code, and writing it found two defects. Deliberately NOT in `sw.js`. **And NOTHING RENDERED IT until 2026-12-12** - it had this host check and a favicon check and no colour, type or layout pass of any kind, which is how it came to sit in the app's pre-repaint palette with every link on it at 4.27:1. `admin.js` draws it now and `consistency.js` holds its `:root` to the app's. See Store work |
| `admin.js` | **the two pages beside the app**, in a real browser. The admin page's wiring, including index.html's anchors broken on purpose - **and its CONTRAST in both themes since 2026-12-12**, which nothing measured before: every colour pass here walks `index.html`'s screens, so 4,753 lines with their own eight-token palette had none. The page is clean (147 marks, nothing below AA either way), so it is a guard rather than a repair. It asserts the gate is SHUT before measuring and fails a walk under a floor - the first run passed on 24 marks while sitting on "Not an admin". **And `privacy.html` since the same day**, at phone and desktop width: colour, the page's own type scale, sideways scroll, and the one control on it that is not set in a sentence. That page came back with four faults on its first measurement, every link on it at 4.27:1. The walk is defined ONCE above both sections - a third copy of a contrast walk in this project is the fault 30d exists for. The name understates it and the file keeps it: renaming a harness three tables point at is risk for nothing |
| `jspdf.min.js` | **the PDF writer**, jsPDF 4.2.1 (MIT), vendored from cdnjs with its published SHA-512 verified on arrival. Loaded on demand and NOT precached, which is the barcode decoder's reason inverted: scanning happens in a shop with no signal, papers are printed at a table with one. It exists because **an installed iOS app cannot print at all** - `window.print()` is a silent no-op in a standalone web app, no dialog and no `beforeprint`, while the same document prints perfectly from Safari - so the papers are built as a real PDF and handed to the share sheet, where Print, Files and AirDrop live. The layout is the engine's (`L.PAPER_PT`, `L.pdfCols`, `L.PAPER_PALETTE`); the CONTENT is `L.hostCard` and `L.participantCard`, the same two objects the printed HTML is drawn from, through the one door `papersParts` |
| `sw.js` | service worker, cache name bumps with the version |
| `lookup.gs` `shelf.gs` `label.gs` `recap.gs` | the service |
| `data.json` | the shipped catalog, ~325 products |
| `map.json` | regions and distillery geography |
| `killer-bs-test.js` | the assertions |
| `intake.js` | **the library's queue, worked nightly** (`.github/workflows/intake.yml`) - offers looked up within a budget, complete ones added, ones that add nothing dropped with the reason, and every entry's `ident` written. Dry run by default; `--selftest` holds the twelve cases a quiet queue cannot prove. The decisions are all engine calls, so it and the admin page cannot disagree |
| `libfill.js` | **the gaps in entries the library already holds, filled nightly** (`.github/workflows/libfill.yml`) - the half the intake does not do. `runFill` is the night with the asking handed in, so `--selftest` can hold the seventeen cases a quiet queue cannot prove, above all that a dry run asks nobody anything. Every decision is an engine call and the write is a PATCH of only the absent fields |
| `refdata.js` | **the canon, from the public registries**, monthly (`.github/workflows/refdata.yml`) - Wikidata distilleries and TTB label approvals, shaped by `L.refHouses` / `L.refBrands` / `L.refFill`. `refcache/` is an artifact and is never pushed |
| `livescan.js` | **what the live DATABASE says about itself** — the only thing in the project that reads the account rather than a snapshot. Nightly, `.github/workflows/livescan.yml`; the judging is `L.liveFaults`, so the suite tests it. `--selftest` holds the fifteen cases a clean night cannot prove |
| `agree.js` | **where two identity doors contradict each other**, on the real shelf. The spin said no bottle was shared with two buddies and the Venn drew 33 - at one moment, on one shelf, both right about what they asked, because one keyed with `L.shopNorm` and the other with `L.shelfKeyOf`. Every harness drives ONE door at a time and so cannot see two of them disagreeing. A RATCHET rather than a pass: most disagreements are the library doing its job (`W.L. Weller 12` IS `Weller 12`), and `agree.json` records which. A recorded one that STOPS happening fails too - a door that forgets the library is the original fault, and because `shelfKeyOf` falls through to `shopNorm`, breaking the shared half moves both doors in lockstep and shows only by subtraction |
| `instances.js` | **every row a card can be drawn for**, not the one a fixture picked. One person's card offered Rename and Take off the list and another offered nothing at all, because every harness in the project draws a card ONCE with whichever row came first. It fails on the degenerate end only - an instance with no controls where another has some - and prints the shape of the variation either way |
| `probe.js` | **ask the running app a question**, without writing a harness to do it; several questions from one boot. NOT a check and in no gate - it judges nothing. Sixteen harnesses each carry their own copy of the boot sequence and twelve throwaway files were written in one sitting before this existed. The boot is not the cost: launch is 405ms, the page 4.5s, the shelf 242ms - writing the file was |
| `gift.js` | **the gift page**, which is a second app `boot()` hands over to - not a `.screen`, not in `shots.js`'s `SCREENS`, and rendered by NOTHING here until the first real shopper met it and could not scroll it. It measures with the keyboard up, because typing is the one thing that page exists for and a phone keyboard takes half the screen; a run where the content fits is reported as VACUOUS rather than passing. It also COUNTS the lookups a public link spends: a style costs none, and a real bottling must still buy one, or that proves nothing |
| `consistency.js` | the wiring checks |
| `browser.js` | the walk |
| `answers.js` | what the answers say, graded against the real shelf |
| `engine.js` | loads the `L.` engine out of index.html for every tool — and the one door to BZ's real shelf: `shelf(dir)`, `catalogFor(shelf)` and `loadShelf(page, shelf)`, which refuses a page holding less than the catalogue his app runs |
| `snapshot.js` | **refetches the four sealed shelf files from the live database**, dry-run by default. Nothing had this before 2026-11-02 and the snapshot was 42 days old |
| `thin.py` | **the delivered app** — index.html with its comments removed, 43% smaller, every code token proved identical. Run by `audit.py` and by `gate.yml`; `--selftest` holds the five scanner cases the whole file cannot prove |
| `sameness.js` | **where one screen disagrees with another** — the fault every other check here is blind to, because each of them asks whether a screen is right about ITSELF. Four dimensions: a head sits on its rows' columns and is set the way they are; a list of columns has a head or none does; one label is one control wherever it appears; one act carries one name. Plus `sameness.json`, a RATCHET over what each list's rows let you do, because a buddy's bottle is not yours to pour and "fewer acts" is not wrong on its own — what fails is a CHANGE nobody looked at. **It walks `shots.js`'s own `SCREENS`**, which is why that file now exports its tables and its boot: a list of screens here would drift, and the screen that fell out of it is exactly the one nobody would be comparing (30d). Found three on its first honest run — a head set against its own column twice, a group label wearing `listhead`, and **Pour drawn 12px/400 on 356 shelf rows and 14px/600 on a lineup row**. Each of its five checks is proved by a mutant, and two of them could not fail when first written: one read the engine anchor out of comment-stripped text, the other counted an EMPTY `pourslot` cell as "you can pour here" |
| `shots.js` | **every tab the nav reaches, at phone size AND at 1024** - and since 2026-12-13 it holds a DRAWN mark to the same 20px floor as a one-glyph label, because swapping the new-circle `+` for an SVG took that rule off it silently and nothing else measures a mark's size, into `shots/` — and the things a photograph cannot be asked: a page that scrolls sideways, a card inside a card, a tab off the screen, **a control under 44px**, and **how many ways the screen sets type**. It drove nine screens until 2026-11-02 while the nav holds eight tabs: shop, buddies and guide were measured by nothing, and Buddies is where three faults were found by hand that same day. It reads `TAB_RENDER` out of the running app now and fails on a tab it does not photograph — 35 phone checks became 47, 67 once a panel behind a tab had its own row, and 82 once the pour tab's four states were all driven rather than two. **A panel it does not name is measured by nothing, and anything inside a hidden one measures as a box of zeros** — see what this app has learned the hard way. Three controls are measured against their own rule rather than a flat 44, because their geometry carries the datum: a map pin against `L.tapRadius` (a pin's radius IS its bottle count), a book spine against the book it stands round (its width IS its count, and a slot wider than its book is the gap that broke the shelf), a bar against 24px with its rows touching, and a vertical slider
against its length and its own 20px thumb (the fill rail runs the height of
the page and is dragged up and down; 44px wide would either cover the
scale's numbers or push the rail into the words beside it). **THE DESKTOP PASS joined 2026-12-09** and 146 became 162: nothing in this project had ever measured a wide layout, so a shelf column sized when it held ONE star and left holding five painted 19px under Pour it on 356 rows with every check green. It drives the SAME `SCREENS` through the same `drawScreen`, so a screen is measured at both widths or at neither, and it asks the one thing a wide layout gets wrong - content given a box it does not fit. SVG is excluded out loud, because it lays itself out and answers `scrollWidth` by its own rules; and the shelf is forced into its LIST, because the tiles an untouched shelf shows are not the seven-column table the fault was in. **AND THE NIGHT PASS joined 2026-12-10**, 162 to 178: the dark theme is made entirely of token values, which is the one change every other check here is blind to, so `emulateMedia` re-evaluates the media query on the page already standing and only the COLOUR checks re-run - geometry, type and tap targets do not move with a palette. A night ink the colour of the night paper fails 15 of the 16. It also measures a mark that is not type, declared `data-ink`, against the 3:1 WCAG 1.4.11 asks of a graphical object - the text walk is `SHOW_TEXT` and measures every word and no drawing. **AND IT FINDS A RULE CANCELLED BY A LATER ONE OF THE SAME WEIGHT** (2026-12-10, 224 checks): it gathers every class combination the screens actually build and fails a declaration that a later single-class rule overrules on ALL of them, walking the media blocks `matchMedia` agrees with. Alive means alive SOMEWHERE - a base losing a property to a modifier is the cascade working, and a declaration dead at one width only is a responsive override rather than dead code, so it is asked at BOTH and believed where they agree. It reads class lists out of the SOURCE as well as the DOM, at the three places one is a class list by contract - el()'s second argument, `.className =` and a class attribute - because the screens this file draws are not all the screens, and both `recent gaplist` and `item scanrow` carried a dead rule on screens no row here reaches. **AND THE BOTTLE PAGE JOINED 2026-12-10**, 224 checks to 237: every row before it is reached from the nav and that one is reached by opening a bottle, so no pass in this file had ever drawn it - and it came back with FIVE faults on its first measurement, one of them a whole card of words at 1.02:1 in the dark. A detail page is drawn FOR something, so `drawScreen` passes the setup's choice as an argument; the bottle is picked off the real shelf by a sorted key, and it is the worst row there is - two bottles, one open and one sealed, so three controls stand beside a label. **AND THE LAST FIVE SCREENS JOINED THE SAME DAY**, 237 to 299: the app holds SEVENTEEN screens and this file drove twelve, so a flight being designed, the diagnostics page, a person, a buddy's shelf and Tidy your shelf were measured by nothing at all. Two take a named setup, because `renderPerson` and `renderTheirShelf` return without drawing when `PERSON` or `THEIRS` is unset - the screen IS the fixture. It found the column headers on a buddy's shelf at **17.4px**, which are sort controls: `.listhead.bcols` weighs 0,2,0 and the 560px rule that hides `.listhead` weighs 0,1,0, so the phone never hid them there - the same cascade family as the five dead rules, defeated by SPECIFICITY rather than order, which the dead-rule scan cannot see because it compares equal weights. The shelf tab sorts by its chips when its head is hidden; a buddy's shelf has no other sort control, so the head had to work, and the `bcols` template's 34px Age column became 44 - a header cell must carry the same columns as a row, so a column under the tap floor makes a control under the tap floor. **AND IT FAILS A CONTROL THE BROWSER WOULD PAINT FOR ITSELF** (2026-12-10, 300 checks): a range track, a checkbox tick, a progress bar and a meter are not text and are not declared marks, so a slider shipped in the browser's DEFAULT BLUE across this app's paper with all 299 of these green. `accent-color` is the question, because its initial value is `auto` - "whatever this browser thinks" - which is exactly the state nobody chose, and every one of those controls falls back to it for the parts a stylesheet does not paint. **AND IT READS THE STYLESHEET FOR A GROUND THE THEME CANNOT MOVE** (2026-12-12, 348 checks): a STATE is drawn by no screen here - a field the lookup filled, a field a refusal is waiting on, an error box, a held reel - so eight hard-coded light grounds sat under an ink that FLIPS, unmeasured, and `.field.needed` was **1.01:1 at night**. Measuring a ratio was the first attempt and cried wolf on every mark in the app, because a probe has to put words inside an element to measure ink and a syncdot holds none; a literal ground is wrong even where it is legible, which is the stronger claim and needs no words. Three allowances, each with its reason, and a stale one fails **AND THE SHEETS JOINED 2026-12-12**, 348 checks to 403: every row in `SCREENS` is a SCREEN, and a modal is not inside `.screen` at all - so every question this file asks was asked of the page BEHIND a sheet and of nothing in it. Three faults shipped through that hole in two days: an edit sheet holding 596px of controls in a 366px frame while the page behind it fitted a phone perfectly, a field at the FOOT of a sheet taking focus and scrolling past the question above it, and a row of chips marking the pick with a class no rule paints. `MODALS` is the table and the root MOVED rather than the walk - `measure` takes one, defaulting to `.screen.on`, so a third copy of the contrast walk was not written (30d). A sheet is OPENED rather than rendered, so the fixture is a press, and four guards stand in front of the measurement because a sheet that did not build passes every question asked of it: the overlay must be on, the sheet must hold more than its header, and the walk must judge at least four runs of text. **THE FIRST DRAFT OF THAT LAST GUARD READ `!m.dim`** - an empty array, which is truthy, so it could never fire; a check that cannot fail is not a check, which is the very fault this pass exists to close one floor down. **AND IT ASKS WHAT IS CUT OFF**, which is the same question one axis over: a box capped in HEIGHT with no overflow set clips, and Join me for a pour showed six of thirty-three open bottles with no way to reach the rest - a max-height set on `.recent`, whose own `overflow:hidden` is what rounds its rows. Three times in this app now, every one an INLINE STYLE no other check here can read. **IT REPORTS A CONTROL, NOT A WORD**: the first draft failed any box taller than its frame and found 242 on the shelf alone, every one a deliberate two-line name clamp. A clipped sentence is a design decision and a clipped BUTTON is a destination nobody can reach, which is the line the tap scan already draws. The mutant reports `recent shows 386 of 1948px, putting 26 control(s) out of reach`. |
| `pours.js` | **every pour control in the app, pressed, on every screen** - and since 2026-12-18 the three roads out of the verdict sheet: Log keeps the glass, Cancel takes it back, and the X is the same road as Cancel, because pressing Pour and closing the window used to leave the pour standing. It runs that read BEFORE the walk, since the walk pours from real bottles and leaves the shelf changed - the commonest thing anybody does with this app, and THREE recorders wrote it. A glass poured out named nobody, reached no account and had no way back, while the same bottle off the shelf did all three: `renderAway` built its entry inline rather than calling `pourAway`, so the door built to carry the room, share the evening and give it an Undo was reachable only as a fallback. It walks `shots.js`'s own SCREENS so a screen added there is measured here too (30d), presses each pour-labelled control with two people in the room, ANSWERS the who-was-this-for sheet, and reads what landed in the log - then checks the verdict sheet asks for a rating AND a note. It took four wrong versions to become real: a persistent modal host made all nineteen controls look like they asked, an empty form made them all look like they wrote nothing, the pour tab's hidden panels made ONE Out-tab button appear as six different controls, and a guessed class name for the rung row reported every pour as asking for no rating. Stopping at "it asked" is a check that cannot fail, so it presses through to the write; a control whose sheet it cannot answer is reported NOT GRADED rather than counted as passing, and a run that drives fewer than four controls to a pour says it proved nothing |
| `persists.js` | **did the control write it down** — presses each control that changes state and asks the DISK, not the screen. It must be the CONTROL that saved: the first draft asked only whether the disk moved and passed on the mutant that put the real bug back, because `showBottle` queues a lookup and `spendLookups` flushes the shelf behind it — the very accident that hid `openBottle` never calling `save_` for as long as it existed. Three outcomes, not two: a case that moves NEITHER memory nor disk proved nothing and is reported as vacuous. `--selftest` holds the seven cases a healthy app cannot prove, **and they run on every run** — nothing in `checks.json` or `gate.py` asks for `--selftest`, so the first of them sat RED through every build from the day `savedByControl` was added to the judge: the fixture said only `{memMoved, diskMoved}` and fell into the branch below it. A selftest nobody runs is a check nobody asks, which is the fault the `checks.json` guard exists to catch one floor up. The judge is proved BEFORE the app is driven, because a broken verdict makes every line under it worthless and the proof costs no browser. The two controls on a bottle became one when the state picker replaced Open it and Seal it, and the case drives the REAL chip out of the DOM rather than calling a function — the fault it replaced was a picker that was never drawn at all, and a call cannot tell you whether anybody can reach it. Its `showBottle` goes in `setup`, before the snapshot, because that draw queues a lookup that flushes the shelf behind it |
| `check.js` `checks.json` | **the one way to run the checks** — four at a time, longest first, only the ones a change can break; the table both it and `gate.py` read |
| `cost.js` | **what the engine costs** — a synthetic load and a budget that ratchets down. Every other check proves the code RUNS; this one proves it runs fast enough |
| `ios.js` | **the app in WebKit, the engine iOS ships** — every other browser check drives Chromium, so a WebKit-only fault was invisible until 2026-09-29 |
| `DOORS.md` | **every question the engine answers, and what answers it** — generated by `doors.js`, checked by `consistency.js`. Search it before writing a function |
| `CHANGELOG.md` | what changed and why, every build |
| `..\DEV-RULES.md` | **the working agreement, shared by every app** — loaded automatically; published into the repo by push.py |
| `README.md` | what the app is, and how to run the checks and ship |

Four papers were retired on 2026-09-15 and are in `_superseded/2026-09-15/`:
`HANDOVER.md` (written at v1.26.0, when the app was called Bottle Tracker
and lived in another repo and another Firebase project), `HANDOFF.md`
(v2.0.48, superseded by this file and `README.md`), `REVIEW.md` (a v1.5.0
code review whose own status line says all six recommendations shipped in
v1.5.1) and `RECAP-SETUP.md` (a walkthrough for a one-line Apps Script edit
that is in `Code.gs` and has been deployed since). Everything in them that
was still true is above, in `DEV-RULES.md`, or in `README.md`. They are kept
because they are the record, not because they are current — do not take a
fact from one of them without checking it against the file first.

**A FINISHED LINEUP IS A RECORD, AND THE ROW IS FOR CHOOSING WHAT TO POUR** (2026-12-12, *"Need to mark a lineup complete and move to a history so starting another is not at the bottom of the page"*). Right about the crowding and wrong about the mechanism, which is the better half of the answer: **"finished" is exactly "no slot left untasted"**, which `L.lineupNext` has always answered. A `done` field would be a second answer to a question the app answers, one more key in `SYNC_MERGE`, and a flag that could disagree with the glasses - so `L.lineupGroups` derives it, pouring the last glass finishes a card and taking that pour back opens it again, with nothing to press.

- **THE FINISHED ONES OPEN AS A GROUP**, behind one `Finished (2)` chip, because a group opens its VALUES rather than standing in the row as a list of dead cards. **The OPEN card is always on the row even when it is a finished one**, or reading an old card strands you on a tab nothing draws - the rule `SHELF.tab` already follows.
- **AND STARTING ANOTHER MOVED TO THE ROW.** It was a `btn wide` under the whole slot list: twelve rows to scroll past to begin a thirteenth. **It is a MARK, not a word**, the way History is one tab row above - `+ New card` is 92px of a 358px row and it is the LAST chip, so it is the first thing pushed off a row that slides, which would move the control from the foot of a list to off the side of a strip.
- **AND A TITLE HAD TO BE CUT, which needed a door rather than a second spelling.** Measured at 390px: the row holds 358, Finished is 97, the mark is 44 and the gaps are 12, leaving 205 for a title - and *Saints and Sinners 12 days 2026* is 31 characters. `L.tabLabel` is the cut and `L.guideLabel` now asks it; the conversation tabs had spelled the same slice out inline (30d). Measured after: the row ends at **315 in a 374px frame**, where it ran to 447 before.
- **AND TYPING A LIST HAD BECOME UNREACHABLE.** The empty state draws both ways in and the only control once a lineup existed was *Photograph another card* - so a list read out to you at a bar could be typed on a first run and never again. `lineupNewActs` is the one place those two buttons live, drawn by the empty state and by the sheet the new-card mark opens.

**A TAB PER PERSON IS A STRIP THAT SHRINKS WITH EVERY FRIEND** (2026-12-13,
*"This tab layout won't scale"*, photographed: seven tabs reading **All**,
**Bi…**, **K…**, **Nik**, **S…**, **T…**, **br…**). `.ftab` is `flex:1 1 0`,
so each buddy added narrowed all of them - a strip that gets worse at exactly
the rate the feature succeeds. A tab is a SCOPE, and a person is not one.

- **THE TILE IS THE DOOR TO A PERSON** (*"the existing tiles can link to the
  current tab content"*). `BUD.person` replaced `BUD.panel`, so the thing a
  tile opens and the thing the strip holds became two fields rather than one
  overloaded with both; `buddyBody` draws a quiet **Back** at the panel's
  upper right, which is the only control the move needed. Filled and on
  the left it was the darkest thing on the panel and sat ABOVE the
  person's own heading (*"That back button is horrible. Just a Back in the
  upper right."*) - the way out reading as more important than what you
  came to read. One word also names no scope, which is what the longer
  label was reaching for: the list behind the panel may be a circle or
  everybody.
- **AND THE STRIP HOLDS CIRCLES** - All, each circle, and a `+` that makes
  one. A circle is a saved named selection: `L.circleAdd`, `L.circleRename`,
  `L.circleSet`, `L.circleDrop`, `L.circleList`, `L.circleMembers`.
- **A CIRCLE IS A SCOPE, AND ONE SET IS NARROWED** (*"A circle tab should
  show the venn and provide the same features as the dynamic buddy tab"*,
  which reverses the first answer, *"a circle only filters the list"*). The
  first build filtered the TILES and handed the Venn, the room and
  `vennBuddies` every buddy - a tab whose picture and whose button are about
  different sets, which is **exactly the fault the Join me button cost this
  app a build for**. `buddyBody` narrows `rows` AND `uids` once and every
  part of the tab reads the same people; `vennBuddies` narrows with them, so
  the pour a circle offers is the pour its Venn draws. A buddy switched on
  under All cannot count toward a circle he is not in, with no second rule
  saying so.
- **A CIRCLE IS PUT DOWN WITH A STAMP.** `circles` is in `SYNC_MERGE` and
  `mergeSyncValue` ends in `Object.assign(local, remote)`, so a deleted key
  comes straight back from the other device; `L.circleDrop` writes `off` and
  `L.circleOk` refuses it - the one door `L.circleList` already asks.
- **AND `L.circleMembers` READS THE BUDDIES STILL VISIBLE**, so a circle
  naming somebody whose sharing has gone does not draw a row for a person
  who is not there.
- **NO FIXTURE IN THIS PROJECT HAD EVER BEEN SIGNED IN**, so the folder tabs
  had never been drawn by any pass - and the `circles` row found four faults
  the moment one was: every tab 40px against the 44 floor, `--rust` at night
  at **4.33:1**, a people chip at 42.7px (`.chiprow .chip` is `min-width:0`
  so a TAB row can slide, which a person's chip inherited), and the new `+`
  at 14px against the 20 a one-mark button is held to. **The row passed 460
  checks on its first run while sitting on a Sign-in card** - a screen
  switched on and left empty passes every question asked of it - so the
  setup sets `FB.user` and the render is refused unless four tabs appear.
- **AND THE SETUP HAD TO BE REPEATABLE.** It runs once at phone width and
  again at 1024, so adding two circles to whatever was there left the
  desktop pass with four of them and six tabs.
- **THE STRIP WAS RAISED OVER THE PANEL, which is the wrong way round for a
  folder** (*"Tabs still appear in front of the top sheet"*). `z-index:1` on
  the strip put EVERY tab in front, so the 3px each back tab hangs down by
  painted a row of tab-coloured notches across the panel's top edge. The
  panel takes `z-index:1` and the front tab `2`; the strip takes none, or it
  would make a stacking context the front tab could not rise out of.
- **AND THE LAST TAB OVERHUNG A ROUNDED CORNER.** The panel is
  `border-radius:0 11px 11px 11px`, so at the far right it has curved away
  from under the tab above it. The strip stops 11px short on the right -
  exactly that radius - and stays flush on the left, where the corner is
  square.
- **A BIGGER GLYPH IS A TALLER TAB.** The `+` at 20px with a normal
  line-height drew **53px** beside its neighbours' 44 and sat 8px above
  them; its line box is pinned. And raising every tab's TOP padding to reach
  44 moved the words down and made the whole row sit heavier than the folder
  it has always been - `min-height` alone carries the floor.
- **AND STANDING ON A CIRCLE IS ITS OWN SCREEN.** The All tab measures none
  of what a circle tab draws, so `circleopen` is its own `SCREENS` row with
  shelves that OVERLAP and two people switched on - the circles fixture's
  buddies hold no bottles at all, and a diagram of nothing passes every
  question asked of it. 469 checks became 486, and the guard demands the
  Venn and exactly the circle's two tiles.
- **A RESET THAT NAMES THE WRONG FIELD IS INVISIBLE.** The walk's tile click
  sets `BUD.person` and the step put `BUD.panel` back - the field it used to
  set - so every check below it ran against one person's panel: no tiles, no
  group section, no Dave to open. It read as three faults in the app and was
  one line in the harness.
- **AND A CIRCLE OF ONE IS NOT A DIAGRAM.** `buddyGroup` draws no switches
  for a single person, which is right, so the first version of the walk step
  asserted the empty case. It makes a circle of TWO now. `vennBuddies` also
  answers nobody off the screen by design, so a step that asked it without
  the screen on reported an empty pour door and blamed the circle.
- **AND `L.circleMembers` ANSWERS IN THE ACCOUNT'S ORDER**, not the order
  the chips were ticked - it filters the list rather than filtering the
  circle. The tiles, the Venn and the pour door all read it, so a ticking
  order would put the same people on the screen differently per circle.
- **THE EDIT CONTROL IS QUIET.** Drawn as a filled button it was the darkest
  thing on the panel, sitting above the people it is about: a control for
  changing the scope reading as more important than the scope.
- **A CIRCLE HOLDS GUESTS TOO, IN A FIELD OF THEIR OWN** (*"we need to put
  a guest in a circle"*). The golf league is not all accounts. `uids` and
  `g`, kept apart for the reason every pour and flight in this app keeps
  them apart: a buddy is a uid an evening is published to and a guest is a
  name published to nobody, so one list of both is a list nothing can act
  on. `L.circleGuests` is the mirror of `L.circleMembers` and asks
  `L.guestList`, which is the one place that says which guests exist.
- **AND THE TWO HALVES MEET WHERE THEY ALREADY MET.** `pourPeople` has
  always built its list from `guestRoom()` plus `vennBuddies()`, so a
  circle answers BOTH sides: its buddies through `vennBuddies`, its guests
  through `circleGuestsNow`, which carries the same screen guard - a scope
  belonging to the Buddies tab must not reach a pour poured elsewhere.
  Nothing new had to be threaded through the pour.
- **THE SWITCHES ARE GONE FROM A CIRCLE, BECAUSE BEING IN IT IS THE
  SWITCH** (*"I would not have it so you switch on for a circle. It's
  implied."*). Answered inside `groupOn`, which is already the one place
  that says who is switched on - so the Venn, the room and Join me all
  follow with no second rule, which is the mismatch that cost this app a
  build. The picks made on All are LEFT ALONE rather than cleared, so
  leaving the circle puts you back where you were, and `buddyGroup`'s
  "somebody who stopped sharing cannot stay in a group" sweep is asked on
  the All tab only - on a narrowed list it would throw those picks away.
- **AND `buddyName` COULD NOT NAME SOMEBODY WITHOUT A SHELF** (*"A buddy
  makes no sense here. Buddies are listed."* - of a chip reading **a
  buddy** in a list where everybody is one). It read `SHARED.shelves` and
  nothing else, so a person who sees your shelf and has not shared theirs
  had no name at all - while `SHARED.names`, filled from the directory, sat
  right there. It reads the directory FIRST now, which is the order
  `L.buddyRows` already declared and this door did not, and the directory
  entry is the validated one. The one door for what to call a buddy, so it
  reached every chip, sheet and history row at once.
- **THE FIRST TAB NAMES WHAT IT HOLDS** (*"in place of all we say
  Buddies"*). "All" is a filter's word and says all of WHAT; the tab is
  everybody you share with, and every circle beside it is a subset of
  exactly that.
- **AND THE NEW-CIRCLE TAB IS A CIRCLE WITH A PLUS IN IT.** A bare `+`
  says only "add" and leaves the thing being added unnamed. **FILLED
  SHAPES, NOT STROKES** - the night walk reads a mark's COMPUTED fill, and
  a stroke-only drawing has none - and `currentColor` is set in CSS,
  because a presentation attribute does not resolve a `var()`.
- **A GLYPH SITS ON A TEXT BASELINE AND A DRAWING DOES NOT.** The tab came
  out **47px** beside its neighbours' 44, which is the same 3px
  misalignment the 20px `+` caused: `.ftab` is not a flex box, so the svg
  took a line box with leading. `display:flex` on the add tab alone.
- **AND SWAPPING A GLYPH FOR A DRAWING TOOK THE SIZE FLOOR WITH IT**, which
  is this file's oldest lesson about a check that stops running. The 20px
  one-mark floor read `textContent`, so the moment the `+` became an SVG
  the whole rule stopped applying to it - the contrast walk measures a
  mark's COLOUR and the tap scan measures the BUTTON, and **nothing was
  left asserting the mark's SIZE**. The count fell 486 to 484 and both
  screens still passed. It measures a button whose only content is one
  drawing by that drawing's smaller side now, and **found three more marks
  nobody had ever measured** - the History tab chip at 18px on two screens
  and the find-me pin at 19. 484 checks became 493, **514 once the content
  column had a check of its own** (below), and **513 once a SEALED
  bottle got its own row** - every sealed bottle on the real shelf is a
  second bottle of something already open, so the bottle row had only ever
  drawn the five-button action block.
  - **THE NAV'S 18px MARKS ARE NOT THE SAME CASE, which is the line that
    settles it.** They sit under a WORD, and the word carries the meaning;
    an icon chip has no word, so the mark carries it alone and takes the
    app's floor. `.chip.iconchip .ni` is three classes, to BEAT
    `.chip .ni` rather than tie with it - an equal-weight pair is the
    cancelled-rule fault one floor down.
- **AND A STEP THAT FINDS A CONTROL BY ITS TEXT BREAKS WHEN THE TEXT
  BECOMES A DRAWING.** Two walk steps looked for `'+'` and reported *"no +
  tab"* - the harness's own driving, read as the app's fault, which is
  this file's standing rule. They ask `aria-label` now, which is what the
  control says to anybody who cannot see it and the one thing a mark and a
  glyph both carry.
- **AND THE SAMENESS PASS CANNOT SEE A DIFFERENCE AN ATTRIBUTE DRIVES.**
  Naming the tab Buddies collided with the Settings Back button, which is
  labelled from `SCREEN_NAMES` - same word, and the difference was the
  CORNER, a folder tab's top-only radius, which is the app's own stated
  exception for a roundness that means something. Tabs are partitioned
  into their own bucket rather than dropped, so a tab drawn two ways among
  tabs still fails. **The mutant for that would not fire**, and the reason
  is worth knowing: `ctrls` keeps one record per CLASS STRING, and
  `aria-selected` is an attribute - so the tab you are standing on and the
  one you are not are one record. Keying on the look as well would surface
  it and would then fire on every legitimate on-state in the app. A
  non-tab mutant proves the check still works: *"Pour" at 390px is drawn 2
  ways: 14px/600 on shelflist and 13px/600 on lineup*.
- **AND THE CARD BELOW THE TILES NAMED THE CONTROL, NOT THE ANSWER**
  (*"We can do better than 'a group' below the tiles"*). "A group" was the
  switches' name, and on a circle there are no switches to name - so one
  card doing one job had two headings. **What you have in common**, on
  both tabs; the switches are how you choose on All, not a second idea.
  The hint under it then repeated the heading word for word and says what
  to do instead.
- **AND THE SAMENESS PASS CRIED WOLF ON THE `+`**, reporting it drawn two
  ways against the map's zoom button. A bare `+` or `×` is a MARK, not a
  label: the two are not one control, and holding them to one drawing says
  nothing to a reader. It compares WORDS now, and what governs a mark is the
  20px floor one floor up.

**A LABEL IS DRAWN WHEN SOMETHING CARRIES IT WHOLE, NOT WHEN SOMETHING STARTS
WITH IT** (2026-12-14). The check that fails a documented control the app no
longer draws asked for a quote followed by the words - a PREFIX - so `Look up`
was satisfied by the unrelated sentence `Look up the ones it cannot settle`.
Three ways to carry a label count now: a literal equal to it, a literal that is
it plus a space (a label finished by concatenation, like `'Tastes of ' + what`)
and the text between two tags. One allowance with its reason, the five-rung
score control, which is a row of stars carrying no word at all.

- **AND THE ENTRY IT WAS HIDING NAMED THE WRONG CONTROL.** App use described
  the bottle page's actions as **"Look up, Edit details, Delete"** and that
  page draws **Find** - residue of the rename that took `it` off six labels
  at 24 sites. The prose said it twice.
- **THE HOLE IS NOT CLOSED, and the measurement says why.** A term naming a
  control that exists on ANOTHER screen still passes: `Look up ` is a real
  label on the admin page. Catching that means matching each entry's `src`
  to the screen it names, which is its own job. **And a general "App use
  prose names a control nobody draws" check was measured and not shipped** -
  101 of 199 terms are concepts (`The books`, `Drinking responsibly`), and
  the narrowest honest filter still left 13 candidates of which 12 were
  headings. A check needing twelve allowances is the curated list it was
  meant to replace, wearing a check's clothes.

**AND A DECLARATION BEATEN BY A HIGHER-SPECIFICITY RULE WAS INVISIBLE**
(2026-12-14). The dead-rule scan compared ORDER among equal weights, so the
cascade family that put the shelf's list header at 17.4px - `.listhead.bcols`
(0,2,0) beating the 560px rule hiding `.listhead` (0,1,0) - could only ever be
found by measuring a control. It reads any selector made only of classes now,
judged by specificity and then order, and it reports **272 class rules over 424
element shapes, at both widths**. Four real collisions, every one of them
written by hand and none visible before:

- **`.sticky-act { margin-top: 10px }` HAD NEVER ONCE APPLIED.** Its only
  shape is `btn wide btn-gold sticky-act`, and `.btn.wide{margin-top:8px}`
  (0,2,0) beats it - the same cascade family as the 76 gold buttons drawn as
  ordinary dark ones. The bar has always sat at 8px.
- **AND THREE PROPERTIES WERE DECLARED TWICE, IDENTICALLY** - `.hdr`'s
  `flex-wrap`, `.screen.on`'s `min-height` and `.instbtn`'s `position`, each
  set in two rules of the same weight. `.scrollbox` was two halves of one
  rule and is one.
- **A MODIFIER ON ITS OWN BASE IS SPECIALISATION, NOT A COLLISION.** The
  first widened run reported `.portveto`, `.favstar` and `.awayverdict`
  wholesale, because each is only ever drawn WITH its variant - a tail with
  no end and nothing in it anybody wrote by mistake. Three base rules were
  edited on that reading and the edits were REVERTED: a base holding the
  complete definition is the pattern working. A winner whose classes are a
  superset of the loser's is skipped; an unrelated class is reported.
- **AND A BREAKPOINT COPY IS A VALUE, NOT A DUPLICATE.**
  `.tiles.books { --scale: 1 }` is overridden at 390px and at 1024px and is
  exactly what draws at 600px, so a same-selector winner from inside a media
  block is skipped. Two measured widths cannot see between the breakpoints.
- **THREE MUTANTS, ONE PER BRANCH**: the cross-class defeat reports
  `.sticky-act { margin-top } never applies - .btn.wide overrules it on all 1
  shape(s)`, an equal-weight duplicate still reports, and a base-plus-modifier
  override stays silent.

**AND THE SAMENESS PASS WAS EXCLUDING MOST OF THE APP FROM ITS OWN
COMPARISON** (2026-12-14). `inSheet` read `.closest('.sheet, .modal,
.overlay')` on the stated ground that a sheet's answer is a sentence - but
**`.sheet` is this app's CARD class**, and a modal is not inside `.screen.on`
at all, so the `.modal, .overlay` half could never match and the filter did
one thing only: drop every control sitting in a card. Found by following a
mutant that would not fire.

- **THE STATE IS IN THE KEY, which is what made comparing the drawing safe.**
  `ctrls` kept one record per CLASS STRING, so a difference an ATTRIBUTE
  drives was dropped as a duplicate - the tab you stand on carries the same
  classes as the one you do not. With `aria-selected`, `aria-pressed` and
  `data-on` in the key, an on-state is only ever compared with other
  on-states, and the file's own objection (*"would then fire on every
  legitimate on-state"*) no longer holds. **Measured**: `Your shelf` on at
  14px/600 and off at 14px/400 are two buckets where they were one.
- **AND THE PROOF NEEDED A MUTANT AT THE SOURCE, because `pourIcon` is one
  door.** The shelf row's Pour and the lineup row's Pour are the same
  function (30d), so no selector can make them differ - three CSS mutants
  were aimed at screens and rows that do not exist and reported nothing, each
  read as the check failing rather than as the mutant missing. An inline
  style at one caller keeps the class string identical and is decisive: the
  widened record reports the 390px difference **and** the 1024px one, the old
  class-string dedup reports only 1024 and is blind to the phone.
- **A NAME, NOT A DATUM.** With the card filter corrected the check reported
  19 labels, and most were tiles - `Bourbon134`, its words plus the count it
  carries - drawn large and small on one screen. A label holding a digit is
  content and is left to the type and tap passes; a label of only glyphs is a
  mark, governed by the 20px floor.
- **AND A BUTTON THAT FILLS ITS LINE IS AN ANSWER.** The one finding left was
  `Pour` on a shelf row against `Pour it` on a lineup card - and `wide` is
  precisely the case the rename let keep the word, which is the line the App
  use check already draws with that class. The `.sheet` filter had been
  standing in for it by accident. 218 labels are each drawn one way.

**AND A TIMING CHECK THAT REDS FOR THE DESKTOP TEACHES YOU TO IGNORE RED**
(2026-12-14). `identBackfill` read **9.2x of 9** in one gate and 4.6, 5.8 and
5.1 on three runs straight after, with a browser window open beside the first.
`cost.js` is already `alone` in `checks.json` so no other CHECK shares the
machine - and nothing owns the machine. An operation that goes over is
measured again before it is believed: only the ones that went over, only
once, and **the second reading is the one kept rather than the better of the
two**, or every allowance quietly widens by the size of the noise. A real
regression is over on both readings, which is the mutant.

**THE COPY OF YOUR SHELF YOUR BUDDIES READ WAS BOUNDED BY NOTHING**
(2026-12-14). `view/$uid` carried a read rule and a write rule and **nothing
else** - no `.validate`, no `$other` - so an account could put any field, of
any shape and any size, there and every buddy of theirs fetched it. This paper
has named it as the one in that class worth knowing about since the day the
three unvalidated nodes were counted, and the lineup's published rows were the
same fault one node over.

- **THE SHELF'S OWN SHAPE IS STILL FREE, deliberately.** A `.validate` on a
  node whose shape changes with every feature would break weekly, which is the
  stated reason `bz-apps/whisky/$uid` carries no shape rule either (REVIEW.md
  1.3, 2026-09-03). What is bounded is the SET of top-level fields - which
  changes rarely - and the NAME, which `buddyName` paints onto every chip,
  sheet and history row and which the app caps at `L.NAME_MAX`.
- **THE FIELD LIST IS READ OFF THE BUILDER, not typed into the check.**
  `fbBuildShared` is the one writer and the guard parses its object literal
  and its `out.x =` assignments, so a field added there without a rule fails
  the gate rather than being published unbounded. The lineup check names its
  six by hand; this one cannot go stale.
- **AND IT WAS MEASURED AGAINST THE LIVE NODE BEFORE IT SHIPPED.** Seven
  accounts carry six of the eight keys the code can write - `wish` and
  `proposals` are the two nobody has turned on - so refusing an unnamed field
  refuses nothing that exists. A bound written from the code alone is the
  slug cap that refused 45 writes in a day; reading the accounts first is what
  stops that, and `shallow=true` means counting keys does not pull seven
  shelves into the check.
- **A FIELD IS OPTIONAL BECAUSE FIREBASE DROPS AN EMPTY MAP.** Three of the
  seven accounts carry no `custom`, `deleted` or `bottles` at all, since an
  empty object is not written - so a `hasChildren` requirement on any of them
  would refuse an ordinary first run.
- **AND THE MUTANTS WERE CHECKED LOCALLY BEFORE THE PUSH, because the cloud
  is the only place they run.** v2.10.66's gate failed on
  `no check named "..."` - each mutant rule set names the case that must
  catch it, and a renamed case leaves it naming nothing. 160 cases and 29
  mutants now, and the comparison that failed that build is run here with a
  dozen lines of node rather than discovered 280 seconds into a push.

**AND SIX CASES PROVING `agree.js`'s JUDGE RAN INSTEAD OF THE CHECK, NEVER
BESIDE IT** (2026-12-14). `if (selftest) { ... process.exit() }` - so the
cases and the check were alternatives, and **nothing passes that flag**: not
`checks.json`, not `gate.py`, not a workflow. The door every identity
disagreement is measured through had six cases that had never run in a gate.
This file had already recorded the same fault for `persists.js` and the fix
is the shape persists already has: they run on every run, before the
catalogue is read, because a broken judge makes every line under it
worthless and these cost no shelf load. `--selftest` still runs them alone.
The mutant - a pair written in arrival order rather than smaller-first, so
two doors can never compare - reds a plain run with exit 1, where before it
was invisible.

- **THE OTHER SIX SELFTESTS ARE FINE, which is worth knowing rather than
  assuming.** The four nightly jobs run theirs in their own workflows,
  `thin.py --selftest` runs in `gate.yml`, and `persists.js` runs its cases
  on every run. `cards.js` is a tool rather than a check and is in no gate.
