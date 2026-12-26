#!/usr/bin/env python3
"""Push a finished build to GitHub, gate it in the cloud, and wait until it is live.

BZ, after about twenty-five builds in a day: honestly we have so many
builds that I hate the process and want automation. Then, on 2026-09-15,
moving from the web container to his own PC: automation from build to
deploy to git, and not local - we need to push this live when we go.

So this is the whole road, in one command:

    python bump.py "what changed"      the version, as always (rule 9)
    python push.py                     everything below

  1. The audit runs here first. It is the check that says the named lock is
     the file that was tested (rule 25), and it takes seconds.
  2. No earlier gate run may still be going. This build is made on main as
     it is NOW, and a run still gating is about to move main - so a build
     pushed under it can never publish, and before gate.yml checked for
     that it could deploy its service and rules first and go half-live.
     Refused, with that run's link.
  3. BZ's shelf files are re-sealed if they changed. The repo is public and
     the suite needs them, so only encrypted copies ever leave this PC.
  4. Every changed file goes to the `build` branch as ONE commit. The old
     version of this script wrote one commit per file, and Pages redeployed
     after each - six half-updated sites in a row on the morning of
     2026-09-15.
  5. GitHub runs the full gate on that commit (.github/workflows/gate.yml).
     Green moves `main`, Pages serves it, and the run waits until the live
     site says the new version. Red stops before `main` moves: the live site
     is untouched.
  6. This script watches that run and prints each step as it finishes, so
     nobody waits in silence - for twenty minutes at most, after which it
     stops watching and says what to check.

Credentials: the `gh` command's own sign-in (`gh auth login`, stored in
Windows Credential Manager). This script never sees a token.

Usage:
    python push.py                 push, then watch the cloud gate to the end
    python push.py --no-wait       push and return without watching
    python push.py --dry-run       say what would be pushed; push nothing and
                                   write nothing here, sealed files included
"""

import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

# THE LOCK NAME SHAPE, from the file that writes them. bump.py prunes the
# superseded locks from this folder on every bump and is import-safe (its
# work is behind a __main__ guard), so the shape is read rather than spelled
# a second time here.
from bump import LOCK_NAME

REPO = 'bzrimsek/Bottlefolio'
LIVE = 'https://bottlefolio.app/'
BRANCH = 'build'
HERE = os.path.dirname(os.path.abspath(__file__))
KEYFILE = os.path.join(os.path.expanduser('~'), '.bottlefolio', 'shelf.key')
SEALSTATE = os.path.join(HERE, '.sealstate.json')

# How long the watch follows a run before it stops and says what to check.
# The job's own limit in gate.yml is thirty minutes; this is shorter so the
# person at the keyboard hears something before GitHub gives up on it.
WATCH_LIMIT = 20 * 60

# What a passing fault looks like from gh: GitHub's own 5xx, or the network
# between here and it. Anything else - a 404, a 403, a malformed request -
# is an answer, and asking again would only get the same one.
TRANSIENT = re.compile(r'HTTP 5\d\d|timed out|timeout|connection (reset|refused)'
                       r'|error connecting|dial tcp|no such host|TLS handshake'
                       r'|unexpected EOF|temporar|forcibly closed', re.I)

# What GitHub answers a run of large uploads with, a minute and a half in:
# "Bad credentials (HTTP 401)" or a connection closed mid-send, on a sign-in
# that every earlier call of the same run used, and that the same file gets
# through on its own. Passing only where the run has already proved its
# sign-in - the uploads - so a real bad sign-in still stops at the first call.
BURST = re.compile(r'HTTP 401|Bad credentials', re.I)

# What a delivery is. The app and its lock files (rule 25), the docs that
# teach the next session (CLAUDE.md is read at the start of every one), the
# gate and everything it needs to run in the cloud, and the service files so
# the repo is the whole project rather than a copy of part of it.
APP = ['index.html', 'sw.js', 'manifest.json', 'data.json', 'map.json',
       'mark.png', 'icon-192.png', 'icon-512.png', 'icon-mask-192.png',
       'icon-mask-512.png', 'zxing.min.js',
       # 2026-12-15: the PDF writer, loaded on demand. An installed iOS
       # app cannot print at all - window.print() is a silent no-op
       # there - so the papers are built as a PDF and handed to the
       # share sheet, where Print and Files live. jsPDF 4.2.1, MIT,
       # from cdnjs with its published SHA-512 verified on arrival.
       'jspdf.min.js',
       # 2026-09-28: Cooper, greeting and offering a glass. 17KB each,
       # downscaled from the 1024px originals - the guide draws him at 110px.
       # No hat: "the hat was good for a wizard, no a man" (BZ).
       'cooper.webp', 'cooper-pour.webp',
       # 2026-10-27: the admin page. Served beside index.html because
       # that is how it reads the engine out of it - same origin, one
       # copy. Deliberately NOT in sw.js: desktop only, so a stranger's
       # browser never caches it.
       'admin.html',
       # 2026-11-02: the privacy policy. A static page with no sign-in,
       # because a store reviewer must be able to open it and the same URL
       # is what the data-safety form gives as the deletion address. Not in
       # sw.js: a policy must never be served from a cache older than the
       # policy.
       'privacy.html']
# README.md added 2026-09-15 with review item 39, when HANDOVER/HANDOFF/
# REVIEW/RECAP-SETUP were retired to _superseded (which NEVER blocks). It is
# the front door of a public repo, so a repo without it is a repo whose only
# description of itself is a 1.9MB file.
# LICENSE added 2026-09-20. The repo is public and carried none, which
# reads as help yourself - and the written content is the part worth
# protecting. A licence that stays on this PC protects nothing.
# DOORS.md added 2026-09-27 with doors.js. consistency.js fails when it and
# the engine disagree, so a gate that cannot see the file fails every build:
# the first push of it stopped the gate at consistency for exactly that
# reason, with the file sitting green on the PC that made it.
DOCS = ['CHANGELOG.md', 'CLAUDE.md', 'DEV-RULES.md', 'BACKLOG.md',
        'README.md', 'LICENSE', 'DOORS.md']
# One rule book for every app (BZ, 2026-10-03). It lives in Apps I've Built\,
# beside this folder, and is published into the repo as DEV-RULES.md so each
# build carries the rules it was made under. There is no copy in this folder.
SOURCE = {'DEV-RULES.md': os.path.join(os.path.dirname(HERE), 'DEV-RULES.md')}
TOOLING = ['killer-bs-test.js', 'consistency.js', 'browser.js', 'screens.js',
           # 2026-10-27: the admin page's own check.
           'admin.js',
           'render.js', 'sync.js', 'twotab.js', 'lint.js', 'gscheck.js',
           # 2026-09-15: the two checks that read what the screen SAYS and
           # how wide it is. Everything else here proves the code runs.
           'answers.js', 'shots.js', 'sameness.js', 'sameness.json',
           'persists.js', 'pours.js',
           # 2026-12-09: two doors contradicting each other on the real shelf,
           # and every row a card can be drawn for. probe.js is NOT here on
           # purpose - it asks the app questions and judges nothing, so it is
           # no part of a build.
           'agree.js', 'agree.json', 'instances.js',
           # 2026-12-25: the gift page, the one screen in the app that
           # nothing here had ever rendered.
           'gift.js',
           # 2026-10-03: what every ordinary screen SAYS, on BZ's real shelf;
           # an old worker meeting a new build; and what is wrong with the
           # shelf itself, which is a report and never a check.
           'says.js', 'update.js', 'mine.js',
           # 2026-09-20: screens in sequence, for what one leaves behind.
           'seq.js',
           'fake-firebase.js',
           # 2026-10-27: the SDK answered locally and signed out, for the
           # eleven harnesses that had no Firebase at all until index.html
           # started warming the auth half at boot. Left off this list it
           # passed every local check and killed the gate on
           # MODULE_NOT_FOUND; consistency.js now reads what each harness
           # requires, so the next one fails here instead.
           'fake-sdk.js',
           'papers.js', 'smoke.js', 'audit.py',
           # 2026-11-02: the stripper. audit.py and gate.yml both run it, and
           # the gate cannot build the file the site serves without it.
           'thin.py',
           'bump.py', 'ship.py', 'gate.py', 'gatetime.py', 'push.py',
           'rules.js',
           # 2026-09-16: one engine loader for every tool.
           # 2026-09-20: BZ's flight-cards document, read back into the
           # app. He hands over the same file again and is told what is new.
           'cards.js',
           # 2026-10-11: the daily log read, as ONE command. His routine
           # used to describe three steps and leave the last one to be
           # written fresh each morning, so every run stopped for an
           # approval no saved rule could match. Local-only until now,
           # which is a tool that exists on one PC and in no record.
           'logcheck.js',
           # 2026-10-12: one slice of waiting with something in it. Rule 25g
           # asks for twenty-second polls carrying real output and says the
           # fix is mechanical rather than a promise; the promise kept
           # failing, so this is the mechanism.
           'poll.js',
           # 2026-11-02: the refresher for the four sealed shelf files.
           # Nothing in this project had one, so the custom catalogue was 42
           # days old and the shared library was not snapshotted at all, and
           # eleven harnesses that claim to grade BZ's real shelf were
           # grading a catalogue of 322 entries where his app runs 769. It
           # cannot run in the gate - it needs the Firebase admin key, which
           # lives outside this folder and is never pushed - but CLAUDE.md
           # and README.md both tell the next reader to run it, and a paper
           # naming a file that is not in the repo is a paper that is wrong.
           'snapshot.js',
           # 2026-09-27: the generator behind DOORS.md. consistency.js runs
           # it with --check, so the gate needs the generator as well as the
           # file it generates.
           'doors.js',
           # 2026-09-27: the record of the merged flavour wheel - which of the
           # two official wheels each group came from, every term that moved
           # and the canon leaf that sent it there, and the five places the
           # wheels disagree. index.html's comments cite it by name, so a
           # public repo without it is a repo whose vocabulary cannot be
           # checked against its source (rule 36). No shelf data, no keys, and
           # none of either publisher's prose - only the vocabulary and the
           # attribution. The rest of _lab/ stays on this PC.
           '_lab/cwm.js',
           'engine.js',
           # 2026-09-16: loads public reference data into shared/ref (run by hand).
           'refdata.js', '.github/workflows/refdata.yml',
           # 2026-12-06: the nightly read of the live DATABASE. Every other
           # check here grades the code against a snapshot on this PC; this
           # one judges the account itself, which is how 45 refused writes
           # sat behind eighteen green checks.
           'livescan.js', '.github/workflows/livescan.yml',
           # The counts and the date of the sealed shelf snapshot, and
           # nothing else: no bottle, no name, no uid. The sealed files never
           # leave this PC, so without this the nightly scan cannot tell
           # whether the snapshot the harnesses grade against is current.
           'shelf-asof.json',
           # 2026-09-17: the nightly read of what the app's log says
           # went wrong, on every account.
           'logwatch.js', '.github/workflows/logwatch.yml',
           # 2026-12-06: the library's offer queue, worked nightly. The
           # automatic intake only ever ran while admin.html was OPEN, so the
           # queue moved when somebody sat at a desktop and not otherwise -
           # one offer had waited sixteen days for a lookup. Every decision in
           # it is an engine call, so it and the page cannot disagree.
           'intake.js', '.github/workflows/intake.yml',
           # 2026-09-28: the library fills its own gaps once a night, instead
           # of waiting for an admin to press the button (BZ: "can the library
           # self heal?"). Same doors as the button, and a ledger that stops
           # it asking an unanswerable question for ever.
           'libfill.js', '.github/workflows/libfill.yml',
           # 2026-09-29: the app in WebKit, the engine iOS ships. Every other
           # browser check here drives Chromium, which is how iOS users came to
           # report two faults against fifteen green checks. gate.py runs it,
           # so a gate that cannot see the file fails every build - the same way
           # DOORS.md did above.
           'ios.js',
           # 2026-10-01: what the engine COSTS, against a budget that ratchets
           # down. gate.py runs it, so a gate that cannot see the file fails
           # every build.
           'cost.js',
           # The rules, run in the emulator (cloud gate only).
           'rulestest.js', 'syncemu.js', 'firebase.json',
           # WHICH CHECKS A BUILD NEEDS. gate.py asks check.js, which reads
           # checks.json, so a gate that cannot see either of them crashes
           # every build - which is exactly what happened on v2.6.88 and
           # v2.6.89 (2026-10-02): consistency.js read checks.json, the file
           # had never been sent, and two builds went red with the live site
           # a version behind. consistency.js now fails if anything this table
           # names is missing from here.
           'check.js', 'checks.json',
           'package.json', 'package-lock.json', '.github/workflows/gate.yml',
           # 2026-10-06: the door for changing the account from off-device
           # (BZ's flights spreadsheet). The tool only - its snapshots hold
           # his shelf and are in NEVER below.
           'remote.js']
# The cloud gate deploys Code.gs, label.gs, recap.gs, shelf.gs and
# apps-script/appsscript.json - the live project's exact file set, checked by
# cloning it on 2026-09-15. lookup.gs and recap-handler.gs ride along for the
# record only; the workflow never sends them to Apps Script.
SERVICE = ['Code.gs', 'lookup.gs', 'shelf.gs', 'label.gs', 'recap.gs',
           'recap-handler.gs', 'apps-script/appsscript.json',
           'firebase-rules.json']
# bz-custom.json joined on 2026-09-20: the products only BZ's account knows,
# which the harnesses need to make sense of his shelf. His data, so sealed.
# bz-library.json joined on 2026-11-02: the shared library, which is most of
# the catalogue his app actually runs. Without it the harnesses graded his
# shelf against data.json alone - 322 entries, with 53 of his 356 owned
# bottlings absent. The CONTENT is shared rather than private, but it travels
# the same road as the other three so there is one road and not two.
SHELF = ['bz-bottles.json', 'bz-flights.json',
         'bz-custom.json', 'bz-library.json']       # sealed, never plain

# FILES THAT MUST NOT BE IN THE REPO, each with the reason it went.
#
# Until 2026-11-02 there was no way to retire a file. A push ADDS and
# UPDATES; `_superseded/` is on the NEVER list above and is not sent; so
# moving a file into it retires the file on this PC and changes nothing in
# the repo. lookup.js was moved on 2026-11-02 and the gate went red twice
# over a file the project no longer had: consistency.js reads every
# authored file for the retired Bottle-Tracker address now, and the gate
# reads the REPO, where the file was still sitting at the root. A project
# and a repo that disagree about which files exist is a gate nobody can
# turn green from here.
#
# An entry stays here for good once the file is gone. It is not a record of
# a deletion - it is a standing claim that this path does not belong in the
# repo, and the push re-asserts it every time.
#
# Two refusals guard it, below in push(): a name that is still in THIS
# folder (retiring a file the project still uses), and a name that is also
# in the push lists (one list asking for it, another refusing it).
# THE NAMED LOCKS ACCUMULATE, AND ONLY THE CURRENT ONE IS EVER READ.
# audit.py proves the delivered file is the tested file by comparing against
# the four locks of the version being built, and bump.py writes them. Nothing
# in this project reads an older one - but a push ADDS and never removes, so
# main held 1,669 of them against the four in this folder (2026-12-26): every
# build's whole source, about 550 builds deep.
#
# A RULE RATHER THAN 1,665 ENTRIES ON RETIRED. That list is a standing claim
# about one path, with the reason it went written beside it; a generated
# artifact with a strict name shape needs a shape, not an inventory, and the
# rule also means the NEXT build takes the previous build's locks with it, so
# the repo cannot fill up again.
#
# AND NOTHING IS DESTROYED. A path dropped from the tree stays in history -
# `git show <sha>:<path>` still returns any lock ever pushed - which is what
# a delivery record needs. This is repo hygiene, not a smaller repository
# history, and it is not what makes the source private.
def superseded_locks(have, version):
    """Every lock on main that is not this version's, newest build wins."""
    keep = {'bottlefolio-v%s.html' % version,
            'bottlefolio-v%s-sw.js' % version,
            'bottlefolio-v%s-admin.html' % version,
            'bottlefolio-v%s-privacy.html' % version}
    out = []
    for name in have:
        if name in keep or not LOCK_NAME.match(name):
            continue
        # A SAFETY NET RATHER THAN A CONDITION. This folder keeps only the
        # version being built, so a superseded lock is never here - and if
        # one ever is, the two halves disagree about which build is current
        # and a push is the wrong place to decide it.
        if os.path.exists(os.path.join(HERE, name)):
            sys.exit('%s is in this folder and is not v%s, so this push '
                     'cannot tell which build is current. Nothing was sent.'
                     % (name, version))
        out.append(name)
    return sorted(out)


RETIRED = [
    # 2026-12-26: 135 rows of PRODUCERS' OWN tasting-note prose, nose, palate
    # and finish, each with the source it was taken from - dated 2026-09-02,
    # read by nothing, named by no push list, no checks.json entry and no
    # require. push.py has refused to send a CSV since long after it landed,
    # so it sat on main by seniority. Two reasons it goes rather than one:
    # the standing rule for any third party is FACTS ONLY - name, age, proof,
    # cask, mash, price, release date - and never their copy; and a public
    # repo whose LICENSE reserves all rights over everything in it should not
    # be reserving rights over somebody else's writing. Kept on BZ's PC in
    # _superseded/2026-12-26/ and in this repo's history; what goes is the
    # copy main serves.
    'killer-bs-notes.csv',
    # 2026-12-26: three papers retired to _superseded/2026-09-15/ on the day
    # this file's own two-move rule was written down, and never added here -
    # so they were gone from the folder and served by the repo for three
    # months. HANDOFF.md baselines at v2.0.48, RECAP-SETUP.md walks through a
    # one-line Apps Script edit that has been deployed since, and DEPLOY.md
    # describes a hand upload the cloud gate replaced. A public repo serving
    # a paper that contradicts the build is worse than one saying nothing.
    'HANDOFF.md',
    'RECAP-SETUP.md',
    'DEPLOY.md',
    # An Apps Script ancestor of Code.gs saved under a .js name, carrying the
    # pre-rename Bottle-Tracker address in a SHELF_URL of its own. Nothing
    # named it but two retired papers: no push list, no gate.yml file list,
    # no checks.json entry, no require and no script tag. 37 of its 38
    # functions are in Code.gs. Kept on BZ's PC in _superseded/2026-11-02/
    # and in this repo's history; what goes is the copy main serves.
    'lookup.js',
    # 2026-12-18: what's popular, removed whole. It cost a nightly job, two
    # database nodes, an opt-in setting and six engine doors, and with three
    # accounts counting and a floor of three it could only ever pay out one
    # sentence: every bottling that cleared the floor was on all three
    # shelves, so nobody was ever shown anything to buy. Measured against
    # the live totals the day it went. The rules branch went with it, so
    # what is stored under bz-apps/whisky/popular is unreachable rather
    # than deleted.
    'popular.js',
    '.github/workflows/popular.yml',
]

# NEVER, whatever the lists above say. The repo is public and main is a
# website: BZ's shelf, his exports and the database dump are his, and the
# key would unlock the sealed copies. A name matching any of these stops
# the push before anything leaves.
NEVER = [r'^bz-(bottles|flights|custom|library)\.json$', r'\.csv$', r'\.xlsx$',
         r'rtdb-export', r'shelf\.key$', r'^_superseded/', r'\.sealstate',
         # A Firebase admin key can rewrite the whole database. One landed in
         # this folder on 2026-09-15 on its way to ~/.bottlefolio.
         r'adminsdk', r'firebase-admin', r'\.clasprc', r'service.?account',
         # 2026-10-01, from the scan: these sit in the folder and were safe
         # only by being absent from the lists above. An allow-list is the
         # real protection and this is the second gate, so the second gate
         # should cover them too. library-backup.json is a dump of the shared
         # library; refcache/ is what refdata.js keeps between runs.
         r'^library-backup\.json$', r'^refcache/', r'-backup\.json$',
         # 2026-10-06: remote.js snapshots the account before it writes. They
         # live in ~/.bottlefolio/remote-snapshots, outside this folder; these
         # catch one copied or written here.
         r'^_?remote-\d{4}-.*\.json$', r'^remote-snapshots/',
         # 2026-12-17: the monetization plan. The allow-list already keeps it
         # out, and this is the second gate for exactly the reason the note
         # above gives - pricing, the free-tier allowances and the competitor
         # read are BZ's and the repo is public.
         r'^MONETIZATION\.md$']


def gh_path():
    found = shutil.which('gh')
    if found:
        return found
    default = r'C:\Program Files\GitHub CLI\gh.exe'
    if os.path.exists(default):
        return default
    sys.exit('The gh command is not installed. See CLAUDE.md, "Building".')


GH = None


def gh(path, method='GET', body=None, quiet404=False, retry=False, burst=False):
    """One GitHub API call through gh's own sign-in. Returns parsed JSON,
    or None for a 404 when asked to treat that as an answer.

    With retry, a passing fault - GitHub's own 5xx, or the network dropping
    for a moment - is asked again, four tries in all over about a minute.
    The watch asks for that: it polls for minutes, and one 502 in the
    middle used to print "GitHub refused" and end this script while the
    gate carried on with nobody watching it."""
    cmd = [GH, 'api', '-X', method, path]
    data = None
    if body is not None:
        cmd += ['--input', '-']
        data = json.dumps(body).encode()
    waits = [5, 15, 40] if retry else []
    tries = 0
    while True:
        tries += 1
        r = subprocess.run(cmd, input=data, capture_output=True)
        if not r.returncode:
            break
        err = (r.stderr or r.stdout).decode(errors='replace').strip()
        if quiet404 and 'HTTP 404' in err:
            return None
        if retry and (TRANSIENT.search(err) or (burst and BURST.search(err))):
            if waits:
                wait = waits.pop(0)
                say('  (GitHub did not answer %s %s: %s - asking again in %ds)'
                    % (method, path.split('?')[0],
                       (err.splitlines() or ['?'])[0][:120], wait))
                time.sleep(wait)
                continue
            sys.exit('GitHub did not answer %s %s after %d tries: %s\n'
                     'This script has stopped; nothing on GitHub has. Follow '
                     'the run at https://github.com/%s/actions'
                     % (method, path, tries, err[:300], REPO))
        sys.exit('GitHub refused %s %s: %s' % (method, path, err[:300]))
    out = r.stdout.decode()
    return json.loads(out) if out.strip() else {}


def say(msg):
    print(msg, flush=True)


def version():
    with open(os.path.join(HERE, 'index.html'), encoding='utf-8') as fh:
        m = re.search(r"const APP_VERSION\s*=\s*'([\d.]+)'", fh.read())
    if not m:
        sys.exit('No APP_VERSION in index.html')
    return m.group(1)


def blob_sha(raw):
    """Git's own hash for a file, computed the same way GitHub computes it,
    so 'already there' is a comparison and not an upload."""
    return hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\x00' + raw).hexdigest()


def audited():
    env = dict(os.environ, PYTHONUTF8='1')
    r = subprocess.run([sys.executable, 'audit.py', 'index.html'], cwd=HERE,
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace', env=env)
    out = r.stdout + r.stderr
    ok = r.returncode == 0 and 'All checks passed' in out
    if not ok:
        say(out[-1500:])
    return ok


def gate_busy():
    """The gate run on `build` that has not finished yet, or None.

    Two pushes close together are how a build could go half-live. This
    script makes each build on main as it is NOW and force-moves `build`
    onto it, so a second push while the first is still gating makes a
    commit on a main that is about to move. The first run publishes; the
    second could deploy its service and rules and then fail to move main.
    gate.yml now refuses that before deploying anything - this stops the
    stale build being made at all. Any status but completed counts:
    queued, waiting and in progress all mean main may yet move."""
    runs = gh('repos/%s/actions/workflows/gate.yml/runs?branch=%s&per_page=20'
              % (REPO, BRANCH))
    for run in runs.get('workflow_runs', []):
        if run.get('status') != 'completed':
            return run
    return None


def msys(p):
    """Git's gpg reads paths the Unix way: C:\\x becomes /c/x."""
    p = os.path.abspath(p).replace('\\', '/')
    return '/' + p[0].lower() + p[2:] if p[1:2] == ':' else p


def gpg_path():
    for p in (shutil.which('gpg'), r'C:\Program Files\Git\usr\bin\gpg.exe'):
        if p and os.path.exists(p):
            return p
    sys.exit('gpg not found - it comes with Git for Windows.')


def seal_shelf(dry=False):
    """Re-encrypt BZ's shelf files if they changed since they were last
    sealed. gpg output differs on every run (a fresh salt), so the decision
    is made on the PLAIN file's hash, recorded here and never pushed.

    A dry run only says what it WOULD seal. It used to seal for real and
    rewrite .sealstate.json on every run, dry or not, so "push nothing"
    still changed files in this folder - and the state file's date moved
    even when nothing had been sealed. Now a dry run writes nothing, and a
    real run writes the state only when it sealed something."""
    try:
        state = json.load(open(SEALSTATE, encoding='utf-8'))
    except Exception:
        state = {}
    due = []
    for name in SHELF:
        plain_path = os.path.join(HERE, name)
        if not os.path.exists(plain_path):
            continue
        with open(plain_path, 'rb') as fh:
            digest = hashlib.sha256(fh.read()).hexdigest()
        if state.get(name) != digest or not os.path.exists(plain_path + '.gpg'):
            due.append(name)
    if not due:
        return
    if dry:
        for name in due:
            say('  would seal %s -> %s.gpg (changed since last push); '
                'dry run, left alone' % (name, name))
        return
    if not os.path.exists(KEYFILE):
        sys.exit('No shelf key at %s - the sealed files cannot be made.' % KEYFILE)
    key = open(KEYFILE, encoding='ascii').read().strip().encode()
    gpg = gpg_path()
    home = tempfile.mkdtemp(prefix='gpghome-')
    base = [gpg, '--homedir', msys(home), '--batch', '--yes', '--quiet',
            '--pinentry-mode', 'loopback', '--passphrase-fd', '0']
    try:
        for name in due:
            plain_path = os.path.join(HERE, name)
            sealed = plain_path + '.gpg'
            plain = open(plain_path, 'rb').read()
            r = subprocess.run(base + ['--symmetric', '--cipher-algo', 'AES256',
                                       '-o', msys(sealed), msys(plain_path)],
                               input=key, capture_output=True)
            if r.returncode:
                sys.exit('Sealing %s failed: %s' % (name, r.stderr.decode(errors='replace')[:300]))
            back = subprocess.run(base + ['--decrypt', msys(sealed)], input=key,
                                  capture_output=True)
            if back.returncode or back.stdout != plain:
                sys.exit('Sealed %s does not open back to the same file. Nothing pushed.' % name)
            state[name] = hashlib.sha256(plain).hexdigest()
            say('  sealed   %s -> %s.gpg (changed since last push)' % (name, name))
    finally:
        shutil.rmtree(home, ignore_errors=True)
    # LF, like every other file here, on Windows too.
    with open(SEALSTATE, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(state, fh, indent=1)


def wanted(v):
    names = APP + ['bottlefolio-v%s.html' % v, 'bottlefolio-v%s-sw.js' % v,
                   # The admin page's lock, from 2026-10-27, and the privacy
                   # policy's from 2026-12-14 - both pages the site serves.
                   'bottlefolio-v%s-admin.html' % v,
                   'bottlefolio-v%s-privacy.html' % v]
    names += DOCS + TOOLING + SERVICE + [n + '.gpg' for n in SHELF]
    for n in names:
        for pat in NEVER:
            if re.search(pat, n):
                sys.exit('REFUSED: %s matches a never-push rule (%s).' % (n, pat))
    return names


def push(v, subject, dry):
    main = gh('repos/%s/git/ref/heads/main' % REPO)
    main_sha = main['object']['sha']
    tree = gh('repos/%s/git/trees/%s?recursive=1' % (REPO, main_sha))
    have = {t['path']: t['sha'] for t in tree['tree'] if t['type'] == 'blob'}

    changed, missing = [], []
    for name in wanted(v):
        path = SOURCE.get(name) or os.path.join(HERE, name.replace('/', os.sep))
        if not os.path.exists(path):
            missing.append(name)
            continue
        raw = open(path, 'rb').read()
        if have.get(name) != blob_sha(raw):
            changed.append((name, raw))

    for name in missing:
        say('  (not in this folder, left as it is on GitHub: %s)' % name)

    # RETIRED, checked before anything is sent. A name here that is still in
    # this folder, or that a push list also asks for, is two parts of the
    # project disagreeing about whether the file exists - and the push is
    # the wrong place to find that out, so it refuses rather than guessing.
    sent = {n for n in wanted(v)}
    for name in RETIRED:
        here = os.path.join(HERE, name.replace('/', os.sep))
        if os.path.exists(here):
            sys.exit('%s is on the RETIRED list and is still in this '
                     'folder. Either it is not retired, or the copy here '
                     'should go to _superseded/ first.' % name)
        if name in sent:
            sys.exit('%s is on the RETIRED list AND in a push list. One '
                     'of the two is wrong; nothing was sent.' % name)
    gone = [n for n in RETIRED if n in have]
    stale = superseded_locks(have, v)

    if not changed and not gone and not stale:
        say('Nothing differs from what main already has. Nothing pushed.')
        return None
    if changed:
        say('%d file(s) differ from the live main:' % len(changed))
        for name, raw in changed:
            say('  %-34s %8d bytes' % (name, len(raw)))
    if gone:
        say('%d file(s) retired - removed from the repo:' % len(gone))
        for name in gone:
            say('  %-34s %8s' % (name, 'removed'))
    if stale:
        say('%d superseded lock file(s) removed from the repo - only v%s '
            'stays. History keeps every one of them.' % (len(stale), v))
    if dry:
        say('Dry run: nothing pushed.')
        return None

    # ONE UPLOAD PER CONTENT: the named lock file is the app byte for byte, so
    # a tree entry can name the sha the first upload already made. That is
    # 2.8MB fewer in the run GitHub cuts off when it runs long.
    entries = []
    sent = {}
    for name, raw in changed:
        sha = blob_sha(raw)
        if sha not in sent:
            sent[sha] = gh('repos/%s/git/blobs' % REPO, 'POST',
                           {'content': base64.b64encode(raw).decode(),
                            'encoding': 'base64'}, retry=True, burst=True)['sha']
        entries.append({'path': name, 'mode': '100644', 'type': 'blob', 'sha': sent[sha]})
    # A null sha in a tree entry REMOVES that path from the base tree. It is
    # the only way the trees API deletes, and it is why this had to be added
    # here rather than anywhere else: a push builds one tree and one commit,
    # so a removal travels in the same commit as the rest of the build and
    # cannot half-land.
    for name in gone + stale:
        entries.append({'path': name, 'mode': '100644', 'type': 'blob',
                        'sha': None})
    new_tree = gh('repos/%s/git/trees' % REPO, 'POST',
                  {'base_tree': tree['sha'], 'tree': entries})
    message = 'Bottlefolio %s: %s' % (v, subject) if subject else 'Bottlefolio %s' % v
    commit = gh('repos/%s/git/commits' % REPO, 'POST',
                {'message': message, 'tree': new_tree['sha'], 'parents': [main_sha]})
    # `build` is always main plus this build, so it is simply moved.
    if gh('repos/%s/git/ref/heads/%s' % (REPO, BRANCH), quiet404=True):
        gh('repos/%s/git/refs/heads/%s' % (REPO, BRANCH), 'PATCH',
           {'sha': commit['sha'], 'force': True})
    else:
        gh('repos/%s/git/refs' % REPO, 'POST',
           {'ref': 'refs/heads/%s' % BRANCH, 'sha': commit['sha']})
    say('Pushed %d file(s) to %s as one commit %s.' % (len(changed), BRANCH, commit['sha'][:7]))
    return commit['sha']


def watch(sha, v):
    """Follow the cloud gate for this commit, a line per finished step.

    For WATCH_LIMIT at most. Past that something is stuck, and a script
    that polls for ever is a wait with no evidence in it (rule 35) - so it
    stops and says what to look at. Stopping here stops nothing on GitHub:
    the run carries on and still decides on its own whether main moves."""
    deadline = time.time() + WATCH_LIMIT
    say('\nWaiting for GitHub to start the gate...')
    run = None
    for _ in range(40):
        runs = gh('repos/%s/actions/runs?head_sha=%s&per_page=5' % (REPO, sha),
                  retry=True)
        if runs.get('workflow_runs'):
            run = runs['workflow_runs'][0]
            break
        time.sleep(3)
    if not run:
        sys.exit('GitHub did not start a gate run for %s within two minutes. '
                 'Check https://github.com/%s/actions' % (sha[:7], REPO))
    say('Gate started: %s' % run['html_url'])
    t0 = time.time()
    shown = set()
    while True:
        if time.time() > deadline:
            say('\nStopped watching after %d minutes, with the gate still %s.'
                % (WATCH_LIMIT // 60, run.get('status', 'running').replace('_', ' ')))
            say('Nothing on GitHub was stopped: the run carries on, and only a '
                'green one moves main.')
            say('Check, in this order:')
            say('  1. The run: %s - which step it is on, or how it ended. '
                'Red means the live site is unchanged.' % run['html_url'])
            say('  2. Whether v%s published: `python push.py --dry-run` says '
                '"Nothing differs from what main already has" once it has.' % v)
            say('  3. The live site: %s' % LIVE)
            return 1
        jobs = gh('repos/%s/actions/runs/%d/jobs' % (REPO, run['id']), retry=True)
        for job in jobs.get('jobs', []):
            for step in job.get('steps', []):
                key = (job['id'], step['number'])
                if step['status'] == 'completed' and key not in shown:
                    shown.add(key)
                    mark = {'success': 'ok  ', 'skipped': 'skip'}.get(step['conclusion'], 'FAIL')
                    say('  %s  %4.0fs  %s' % (mark, time.time() - t0, step['name']))
        run = gh('repos/%s/actions/runs/%d' % (REPO, run['id']), retry=True)
        if run['status'] == 'completed':
            break
        time.sleep(8)
    if run['conclusion'] == 'success':
        say('\nLIVE: v%s at %s  (%.0fs from push to live)' % (v, LIVE, time.time() - t0))
        return 0
    say('\nThe gate did NOT pass (%s). The live site is unchanged.' % run['conclusion'])
    r = subprocess.run([GH, 'run', 'view', str(run['id']), '--repo', REPO, '--log-failed'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    tail = [l for l in r.stdout.splitlines() if l.strip()][-40:]
    say('\n'.join(tail))
    say('\nFull log: %s' % run['html_url'])
    return 1


def main():
    global GH
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    dry = '--dry-run' in sys.argv
    subject = ' '.join(args).strip()
    GH = gh_path()
    v = version()
    say('Bottlefolio v%s\n' % v)

    say('1. audit, here')
    if not audited():
        sys.exit('The audit has not passed. Nothing pushed.')
    say('   passed')

    say('2. nothing else gating')
    busy = gate_busy()
    if busy:
        why = ('A gate run on %s is still %s: %s\n'
               'Wait for it to finish, then push again. A build pushed now '
               'would be made on the main that run is about to move.'
               % (BRANCH, busy['status'].replace('_', ' '), busy['html_url']))
        if not dry:
            sys.exit('REFUSED. ' + why + ' Nothing pushed.')
        say('   a real push would be REFUSED now. ' + why)
    else:
        say('   no gate run on %s is queued or running' % BRANCH)

    say('3. shelf files')
    seal_shelf(dry)
    say('   checked; a dry run writes nothing' if dry else '   sealed copies current')

    say('4. push')
    sha = push(v, subject, dry)
    if not sha:
        return 0
    if '--no-wait' in sys.argv:
        say('Not waiting. Follow it at https://github.com/%s/actions' % REPO)
        return 0

    say('5. the cloud gate, then live')
    return watch(sha, v)


if __name__ == '__main__':
    sys.exit(main())
