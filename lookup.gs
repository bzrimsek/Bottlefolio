/**
 * lookup.gs — Killer B's Bottle Tracker lookup backend.
 *
 * Two jobs, one deployment:
 *   1. doGet(?name=…)        one bottle, for the Shop and Add a bottle forms.
 *   2. doPost({mode:'flight'}) designs a flight against the shelf you send.
 *   3. fillMissingNotes()    a batch run that sources tasting notes for the
 *                            bottles that have none, and writes a CSV to
 *                            your Drive for review.
 *
 * WHY IT IS A SCRIPT AND NOT IN THE APP
 * An API key in a page served from GitHub Pages is a public API key. This
 * runs on Google's side, holds the key in Script Properties, and the app
 * only ever sees the JSON that comes back.
 *
 * SETUP
 *   1. script.google.com → New project → paste this in.
 *   2. Project Settings → Script Properties → add
 *        ANTHROPIC_KEY = sk-ant-…
 *   3. Deploy → New deployment → Web app
 *        Execute as: Me.   Who has access: Anyone with the link.
 *   4. Copy the /exec URL into the app: Info → Our data → Bottle lookup.
 *
 * COST
 * A lookup is roughly 500 input and 250 output tokens. On Haiku that is a
 * fraction of a cent; the 138 missing notes cost well under a dollar in
 * total, and every answer is cached in your catalog so no bottle is ever
 * paid for twice.
 *
 * WHAT IT WILL NOT DO
 * The prompt tells the model to return null rather than guess, and every
 * field is range-checked again in the app before it is shown. A blank field
 * is the correct answer when the truth is not known — an invented proof or a
 * plausible-sounding tasting note is worse than nothing, because you cannot
 * tell it from a real one afterwards.
 */

/* The build this file is. Compared against L.GS_BUILD in index.html by
   the app, so a stale deployment is reported rather than guessed. */
var GS_BUILD = '2.6.24';

/* ONE SPELLING CONVENTION, FOR EVERY PROMPT THIS PROJECT SENDS. The reader is
   American and the app is going to a US store, so a British spelling on a
   screen reads as somebody else's app - and nothing here had ever told a model
   which to write, so it came back whichever way the model leaned. Cooper's
   rule 4 already draws the line this rests on: the accent is vocabulary and
   cadence, never spelling, which is why a Scot writing "nae" still writes
   color. Named once because four prompts want it and four copies is how they
   come to disagree. The key caveat is load-bearing - this service answers in
   JSON whose field is literally "colour", matching L.TN_ORDER in the app, so a
   model that helpfully Americanised it would break the read. */
var US_SPELLING_ = 'SPELLING: write American English - color, flavor, '
  + 'favorite, gray, aging, liter, recognize, analyze, labeled, center. '
  + 'Never the British spelling. Two things keep theirs: a brand or place '
  + 'name exactly as it is printed (Laphroaig Cask Favourites, Grey Goose), '
  + 'and the JSON keys you are asked for, which are fixed and are not words '
  + '- return them exactly as given, "colour" included.';

/* EVERY MODEL THIS SERVICE USES, IN ONE PLACE, NAMED BY THE JOB (BZ,
   2026-09-29: "how do we keep up with changing models over time?"). Three
   names sat in two files, and a retired one would have shown up as Cooper
   quietly reading the glossary rather than as a build going red.

   modelsAlive_ asks Anthropic whether each still exists - free, no tokens -
   and the gate asks for that with the build after every deploy, so the day one
   is retired the build fails with the job and the name in it. Changing a model
   is one line here, and what it was FOR survives the change. */
var MODELS_ = {
  quick: 'claude-haiku-5-5',            // both bottle lookups
  flight: 'claude-sonnet-4-6',          // designing a flight
  guide: 'claude-sonnet-5'              // Cooper, who has a character to hold
};

/* GONE IS 404, AND ONLY 404. The first run of this check went red on HTTP 503
   against all three - Anthropic busy, not Anthropic retiring everything at
   once - and a build stopped by a passing blip is a check somebody switches
   off within a fortnight. Busy, rate-limited, a network sulk: all of them are
   "could not tell", said out loud and let through. A model that is really
   retired answers 404 every time, so a real one still fails tomorrow. */
function modelsAlive_() {
  var out = {};
  Object.keys(MODELS_).forEach(function (job) {
    var id = MODELS_[job], code = 0, why = '';
    try {
      var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/models/' + id,
        { method: 'get', headers: apiHeaders_(), muteHttpExceptions: true });
      code = res.getResponseCode();
      if (code !== 200) why = 'HTTP ' + code;
    } catch (e) {
      why = String(e).slice(0, 80);
    }
    out[job] = { id: id, ok: code === 200, gone: code === 404, why: why };
  });
  return out;
}

var MODEL = MODELS_.quick;
// Designing a flight is judgement across 300 bottles, not a fact lookup, so
// it gets the larger model. It runs once per flight, not once per bottle.
var FLIGHT_MODEL = MODELS_.flight;
var API = 'https://api.anthropic.com/v1/messages';

/* WHO IS ASKING. This web app is deployed to anyone with the link - it
   has to be, because the app is a page with no server of its own - so
   anybody who read the address out of index.html could spend the key
   (review, 2026-09-15; BZ: require sign-in for lookups). Every paid mode
   carries a Firebase ID token from the app, checked with Firebase before
   a single call is made. `version` stays open: it costs nothing and it
   is how the app checks which build is deployed.
   The key below is the app's own public web key, the same one in
   index.html. It names the project; it grants nothing. */
var FIREBASE_API_KEY = 'AIzaSyBdXTXIav4NZg_VjaOBdh_-tuBzBgVLVko';

function signedIn_(token) {
  var t = String(token || '');
  if (t.length < 20) return false;
  /* A token is good for an hour and this answer is kept for five
     minutes, so a run of lookups costs one verification rather than one
     each. Keyed by a digest of the token, never by the token. */
  /* Answers WHO: the account id, which is truthy, so every caller that only
     asks "signed in?" is unchanged. A new key prefix, so no cached 'ok' from
     before can pass for an id. */
  var key = 'uid' + Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  var cache = CacheService.getScriptCache();
  var hit = cache.get(key);
  if (hit) return hit;
  var res = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='
      + FIREBASE_API_KEY,
    { method: 'post', contentType: 'application/json',
      payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return false;
  var body = {};
  try { body = JSON.parse(res.getContentText()); }
  catch (err) { return false; }
  if (!body.users || !body.users[0] || !body.users[0].localId) return false;
  cache.put(key, body.users[0].localId, 300);
  return body.users[0].localId;
}

/* THE SHELF AS A GOOGLE SHEET (BZ, 2026-09-17), in the Drive of the account
   this service runs as, so another chat can read it with the Google Drive
   connector. One account writes it: the first signed-in account to write it
   owns it, and it is rewritten whole each time. A cell that starts like a
   formula is written as text. */
function writeShelfSheet_(body, uid) {
  var props = PropertiesService.getScriptProperties();
  var owner = props.getProperty('SHEET_OWNER');
  if (owner && owner !== uid) {
    return { error: 'not yours', why: 'The shelf sheet belongs to another account.' };
  }
  var header = body.header || [];
  var rows = body.rows || [];
  if (!header.length) return { error: 'nothing to write' };
  var ss = null;
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('Bottlefolio Shelf');
    props.setProperty('SHEET_ID', ss.getId());
  }
  if (!owner) props.setProperty('SHEET_OWNER', uid);
  var width = header.length;
  var cell = function (v) {
    if (v === null || v === undefined) return '';
    return (typeof v === 'string' && /^[=+\-@]/.test(v)) ? "'" + v : v;
  };
  var data = [header].concat(rows.map(function (r) {
    var out = (r || []).slice(0, width);
    while (out.length < width) out.push('');
    return out.map(cell);
  }));
  var sh = ss.getSheets()[0];
  sh.setName('Shelf');
  sh.clearContents();
  sh.getRange(1, 1, data.length, width).setValues(data);
  sh.setFrozenRows(1);
  var about = ss.getSheetByName('About') || ss.insertSheet('About');
  about.clearContents();
  about.getRange(1, 1, 3, 2).setValues([
    ['Updated', String(body.at || new Date().toISOString())],
    ['Bottles', rows.length],
    ['What this is', 'Bottlefolio, rewritten whenever the shelf changes. One row '
      + 'per bottle, gone bottles included with how they left. Only what the app '
      + 'stores; a blank cell is not known.']]);
  return { ok: true, rows: rows.length, url: ss.getUrl() };
}

/* One refusal, so both doors say it the same way. */
function needSignIn_() {
  return json({ error: 'signin',
    why: 'Sign in to the app to look things up.' });
}


/**
 * Design a flight. POSTed because the shelf goes with the request.
 *
 * The model is given ONLY what is open, plus the house rules, and is told to
 * pick from that list and nothing else. Everything it returns is checked
 * against the real shelf in the app before a drop of it is shown: a bottle
 * that is not there is dropped and reported, not poured. So the worst a bad
 * answer can do is produce a short flight and a list of rejects.
 */
/**
 * IS EVERYTHING HERE? Run this from the editor after any paste.
 *
 * Four files have to be in this project and doPost has to reach all of
 * them. Pasting one file over another has, more than once, quietly dropped
 * a line from doPost — and a dropped line does not break anything visibly:
 * the app asks for a mode, gets "unknown mode" back, and reports the
 * feature as broken rather than as absent.
 *
 * This checks the wiring only. It calls nothing and costs nothing.
 */
/* EVERY MODE THIS PROJECT ANSWERS, in one place. probeWiring carried its
   own list of six and reported ALL SIX MODES WIRED while the project had
   eight (BZ, 2026-09-19): a probe that cannot see a mode cannot find it
   missing, which is the same fault as a check that cannot fail.
   gscheck.js compares this list with the app's own. */
var MODES_ = [
  ['flight', 'designFlight', 'Code.gs (this file)'],
  ['candidates', 'suggestBottles', 'Code.gs (this file)'],
  ['recap', 'writeRecap_', 'recap.gs'],
  ['guide', 'answerGuide_', 'recap.gs'],
  ['bottle', 'writeBottle_', 'recap.gs'],
  ['label', 'readLabel_', 'label.gs'],
  ['shelf', 'readShelf_', 'shelf.gs'],
  ['sheet', 'writeShelfSheet_', 'Code.gs (this file)']
];


function probeWiring() {
  var missing = [];
  MODES_.forEach(function (row) {
    var there = false;
    try { there = (eval('typeof ' + row[1]) === 'function'); } catch (e) {}
    Logger.log((there ? 'OK   ' : 'GONE ') + row[0] + '  \u2192  ' + row[1]
      + '   (' + row[2] + ')');
    if (!there) missing.push(row[2]);
  });
  try {
    if (typeof labelShrink_ !== 'function') missing.push('label.gs');
  } catch (e) { missing.push('label.gs'); }

  if (!missing.length) {
    Logger.log('');
    Logger.log('ALL ' + MODES_.length + ' MODES WIRED, on build ' + GS_BUILD
      + '. The cloud gate deploys this project when one of its files '
      + 'changes; a hand deploy is the fallback (pencil on the existing '
      + 'deployment, Version = New version, Deploy).');
    return;
  }
  Logger.log('');
  Logger.log('MISSING: ' + missing.join(', ') + ' \u2014 that file is not in '
    + 'the project, or the paste dropped part of it. Do not deploy yet.');
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ error: 'bad request body' });
  }
  /* EVERY MODE THE APP CALLS, listed here so this file can be pasted whole
     without anybody having to remember what was added to it since.

     Each of these lives in its own file in the same project — writeRecap_
     and writeBottle_ in recap.gs, readLabel_ in label.gs, readShelf_ in
     shelf.gs — and each was added to this block by hand at the time. That
     is four chances to lose one on the next paste, and losing one is
     silent: the app gets "unknown mode" and reports the feature as broken
     rather than as missing.

     A mode whose file is not in the project throws a ReferenceError, which
     the catch below turns into a readable error rather than a 500. */
  try {
    /* WHICH VERSION IS ACTUALLY SERVING.
       Apps Script serves the DEPLOYED script, not the saved one, and
       nothing on either side could tell the difference: probeWiring runs
       in the editor against saved code and reports every mode present
       while the live web app runs months-old code. So the deployment
       states its own build, the app carries the build it expects, and the
       two are compared instead of assumed.
       Bump GS_BUILD in BOTH this file and L.GS_BUILD in index.html
       whenever this file changes; consistency.js fails the build if they
       disagree. */
    /* Everything but `version` spends the key, so everything but
       `version` has to say who is asking. */
    /* A GIFT LINK MAY PHOTOGRAPH TOO (BZ, 2026-10-17, choosing photos with
       a cap). The same check and the same counter as the GET door, so a
       shopper cannot get a free read by posting instead of asking. The
       shelf context is NOT sent on this path and must not be: the whole
       point is that they cannot see what he owns. */
    if (body.gift) {
      /* AND ONLY THE ONE MODE IT WAS WRITTEN FOR (2026-11-02). A gift token
         is published where anybody can read it, by design - it is the whole
         point that a friend with no account can use the link. So it buys
         exactly what the gift page asks for and nothing else.

         Unscoped, it bought all nine modes, and two of them mattered: every
         paid mode spent the key the sign-in requirement exists to protect
         (review, 2026-09-15), and `sheet` reached writeShelfSheet_ with
         signedIn_ of an absent token - the string "false" - which claimed
         SHEET_OWNER and would have told every real account the shelf sheet
         belonged to somebody else, for good. The GET door needs no list: it
         has one purpose. */
      if (body.mode !== 'shelf' || !giftOk_(body.gift)) {
        return json({ error: 'that link is spent or closed' });
      }
    } else if (body.mode !== 'version' && !signedIn_(body.idToken)) {
      return needSignIn_();
    }
    /* THE BUILD, AND ON REQUEST WHETHER THE MODELS ARE STILL REAL. Asked for
       by the gate after a deploy; a plain version call stays instant, because
       it is also what the Check the service button presses. */
    if (body.mode === 'version') {
      return json(body.models
        ? { build: GS_BUILD, models: modelsAlive_() }
        : { build: GS_BUILD });
    }
    if (body.mode === 'flight') return json(designFlight(body));
    if (body.mode === 'candidates') return json(suggestBottles(body));
    if (body.mode === 'recap') return json({ recap: writeRecap_(body) });
    /* Cooper. `said` and not `recap`, because it is a line of talk. */
    /* STRAIGHT THROUGH, not wrapped. answerGuide_ answers the whole reply -
       { said } or { tool, blocks } - and wrapping it in another `said` gave
       the app an object where it reads a string, so every question fell back
       to the glossary with nothing to say it had (BZ, 2026-09-28). */
    if (body.mode === 'guide') return json(answerGuide_(body));
    if (body.mode === 'bottle') return json({ recap: writeBottle_(body) });
    if (body.mode === 'label') return json(readLabel_(body));
    if (body.mode === 'shelf') return json(readShelf_(body));
    if (body.mode === 'sheet') {
      return json(writeShelfSheet_(body, signedIn_(body.idToken)));
    }
  } catch (err) {
    return json({ error: String(err) });
  }
  return json({ error: 'unknown mode' });
}


/**
 * Name actual bottles that would fill a described gap.
 *
 * "A finished Buffalo Trace" and "A Campbeltown Scotch" are descriptions,
 * not things you can search a shop for. This turns one into a handful of
 * real bottles with prices.
 *
 * It is told what BZ already owns in that corner, so it does not suggest
 * something already on the shelf, and it is told to stay near a budget
 * because the useless answer to every gap is an expensive famous bottle.
 */
function suggestBottles(req) {
  var shape = '{"bottles":[{"name":string,"distillery":string,"proof":number,'
    + '"price_usd":number,"why":string,"source":string,"confident":boolean,'
    + '"listings":[{"title":string,"price":number,"shop":string}]}],'
    + '"note":string}';

  var system = [
    'You name real, currently purchasable whisky bottles that satisfy a',
    'described gap in somebody\'s collection.',
    US_SPELLING_,
    'Return ONLY a JSON object matching: ' + shape,
    'No prose, no markdown fences.',
    '',
    'RULES:',
    '0. SEARCH THE WEB FIRST, every time, before you answer. You have the',
    '   web_search tool and the whole point of this call is that you use',
    '   it. Answering from memory alone is how a real category comes back',
    '   empty. Search the gap in the plainest words a shopper would use,',
    '   and search again in other words if the first search is thin.',
    '1. Three to five bottles, real ones that a US retailer stocks.',
    '2. NEVER suggest anything in the ALREADY OWNED list.',
    '2b. An empty bottles array is almost always WRONG. Return one ONLY',
    '    when a HARD CONSTRAINT below cannot be met \u2014 that named house',
    '    makes no such thing at all. With no hard constraint there is no',
    '    such case: whisky is a world-wide category and every cask, wood,',
    '    strength and age band below has real bottles in it somewhere. If',
    '    you',
    '    are merely unsure, name the real bottles you do know of and set',
    '    confident false. The person reads an empty answer as "this does',
    '    not exist", so returning one when it does is the worst answer',
    '    available. A substitute from another distillery is also wrong:',
    '    it is rejected before it is shown.',
    '2c. For EVERY suggestion give a "find" value, which is how hard it is',
    '   to actually buy in the United States right now:',
    '     shelf     — a liquor store of any size has it most weeks',
    '     hunt      — real but you would ring round or wait for a drop',
    '     allocated — a lottery, a list, or secondary at a multiple',
    '   Judge the BOTTLING, not the brand: Weller Special Reserve is',
    '   allocated while Weller 12 is a different answer again. A bottle',
    '   somebody cannot buy is not a recommendation, it is a taunt, so say',
    '   which it is and let them decide.',
    '2d. For EVERY suggestion also return "listings": what your web search',
    '   ACTUALLY SAW offering that bottle for sale in the United States.',
    '   Each one is the listing title exactly as the shop wrote it, the',
    '   price as a number of dollars, and the shop name. FACTS ONLY - no',
    '   descriptions, no review text, no images, no marketing copy.',
    '   Never invent a listing and never include one you did not see: the',
    '   app shows the person a price range built out of these, so a made-up',
    '   row is a made-up price.',
    '   Do NOT filter them for me. Include every size and variant you saw',
    '   under that name, miniatures and gift sets included - the app has its',
    '   own rule for which listings are the same bottling and applies it',
    '   itself. Guessing on your side would be a second such rule nobody',
    '   can test.',
    '   An empty list is a fine and useful answer where the search found',
    '   nothing for sale. It is read as "not found in stock", which is',
    '   honest. The "find" word above is only a fallback now, for when you',
    '   have no listings to report.',
    '3. Prefer bottles under the stated budget, but NEVER return an empty',
    '   list because of price. If nothing fits the budget, return the',
    '   cheapest bottles that fit the GAP and let the app say they are over.',
    '   An empty answer tells somebody the thing does not exist; a dear one',
    '   tells them what it would cost, which is the question they asked.',
    '3b. An expensive famous bottle',
    '   is the useless answer to every question; a good cheap one that',
    '   actually fills the gap is the useful one.',
    '4. why is one line saying what THIS bottle brings to that gap,',
    '   specifically, not a general description of the whisky.',
    '5. price_usd is typical US retail. Use null if you do not know it',
    '   rather than guessing.',
    '5b. Give a source where you have one: the retailer, review or',
    '   distillery page you found it on, as a domain. A bottle with no',
    '   source is NOT dropped \u2014 the app shows it and marks it',
    '   unconfirmed, and the person decides. So never withhold a real',
    '   bottle because you could not source it. Withholding it is the one',
    '   answer that helps nobody.',
    '5c. Do not assemble a name from real parts. Old Forester 1920 is real;',
    '   Old Forester 1920 Smoked Cinnamon Malt is not, and returning it is',
    '   worse than returning nothing, because somebody will go looking.',
    '6. note is one line if there is something worth saying about the gap',
    '   itself, otherwise an empty string.',
    '7. confident is true ONLY if you saw this exact bottle named on a page',
    '   you retrieved. If you are reasoning that it probably exists, it is',
    '   false. Half the value here is knowing which is which.'
  ].join('\n');

  var owned = (req.owned || []).slice(0, 60).join('; ');
  // The hard constraint, stated separately from the prose. A distillery and
  // its flagship bottle share a name, and asked in prose for "a finished
  // Buffalo Trace" the answer came back as an Old Forester, a 1792 and a
  // Russell's — three substitutes from three other houses.
  var must = [];
  if (req.dist) {
    must.push('The bottle MUST be made by ' + req.dist + '. Not a similar '
      + 'house, not a sister distillery, not something with a comparable '
      + 'profile. If ' + req.dist + ' does not make one, say so in note and '
      + 'return an empty bottles array rather than substituting.');
  }
  /* A PLACE BINDS THE PLACE AND NOTHING ELSE. Said separately from the
     distillery rule, which tells the model to return nothing rather than
     substitute: a country is a wide constraint and an empty answer for one
     that has distilleries in it is the wrong answer. */
  if (req.region) {
    must.push('It MUST be from ' + req.region + '. Any distillery there '
      + 'counts, and a country with working distilleries in it has an '
      + 'answer - an empty list here means you did not look.');
  }
  /* A CATEGORY BINDS THE CATEGORY AND LICENSES NOTHING. This was a bare
     MUST beside the distillery rule, which tells the model to return
     nothing rather than substitute - so a category gap inherited that
     permission and "single grain whiskey", a category with Haig Club,
     Teeling, Nikka Coffey Grain and Loch Lomond in it, came back empty
     under a chart reading BUY THIS. Worded like the region rule, which
     had the same fault and was fixed first. */
  if (req.sub) {
    must.push('It MUST be ' + req.sub + '. Any producer anywhere counts, '
      + 'and a category that exists at all has bottles in it - an empty '
      + 'list here means you did not look.');
  }

  /* AND A GAP WITH NO HARD CONSTRAINT SAYS SO, in the same words the region
     and the category rules were each fixed with. Those two came back empty
     under a chart reading BUY THIS and each was repaired by telling the
     model outright that an empty list meant it had not looked - and the
     other five spokes got no such line, so a cask, an oak species, a
     flavour family, an age tier and a proof band could all still come back
     empty. European oak returned nothing while a plain web search returns
     plenty, which is the third time this shape has been reported. */
  if (!must.length) {
    must.push('There is NO hard constraint on this ask. The gap names a '
      + 'wood, a cask, an oak species, a flavor, an age or a strength, and '
      + 'every one of those exists somewhere in the whisky world across many '
      + 'producers and countries - so an empty list here means you did not '
      + 'look. Search it in the plainest shopper\'s words, then search it '
      + 'again differently, and name the bottles you find.');
  }

  var user = [
    'THE GAP: ' + (req.gap || ''),
    req.why ? 'WHY IT MATTERS: ' + req.why : '',
    must.length ? '\nHARD CONSTRAINTS:\n' + must.join('\n') : '',
    req.axis ? '\nDIMENSION: the person is exploring ' + req.axis
             + '. Every suggestion must move them along THAT axis.' : '',
    req.axisOf ? '\nTHE GAP IS ONE OF: ' + req.axisOf
             + '. That is what the person is short of, and it is the only '
             + 'thing the gap is about.' : '',
    '\nPRICE: no budget. Return a spread from cheap to dear and give a '
    + 'price for every one, because the app sorts them cheapest first and '
    + 'a bottle with no price sinks to the bottom.',
    '',
    'ALREADY OWNED in this corner of the shelf, do not suggest these:',
    owned || '(nothing)',
    '\n(That list is here so you do not suggest one of them back. It is NOT '
    + 'a description of what to look for. Unless a HARD CONSTRAINT above '
    + 'names a country or a distillery, the country and the producer are '
    + 'free, and where the gap is a cask or a wood you should deliberately '
    + 'spread across producers and countries - a wood is not the property '
    + 'of the place the owned bottles happen to come from.)'
  ].filter(String).join('\n');

  var res = UrlFetchApp.fetch(API, {
    method: 'post', contentType: 'application/json',
    headers: apiHeaders_(), muteHttpExceptions: true,
    payload: JSON.stringify({
      /* THE BUDGET COVERS THE SEARCHES AND THE ANSWER. Output accumulates
         across every turn of one request, so five searches plus five
         bottles with a reason apiece did not fit 2000. */
      model: MODEL, max_tokens: 4000, system: system,
      messages: [{ role: 'user', content: user }],
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }]
    })
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('API ' + res.getResponseCode() + ': '
      + res.getContentText().slice(0, 200));
  }
  var data = JSON.parse(res.getContentText());
  var text = (data.content || [])
    .filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; })
    .join('\n').replace(/```json|```/g, '')
    // Citation markup leaked into 28 of 128 notes: the model annotates its
    // sources inside the values, and they render as literal angle brackets
    // on a tasting card. The source already has its own field.
    .replace(/<\/?cite[^>]*>/g, '')
    .trim();
  var a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0) throw new Error('no JSON in the reply: ' + text.slice(0, 160));
  return JSON.parse(text.slice(a, b + 1));
}

function designFlight(req) {

  var shelf = (req.shelf || []).map(function (b) {
    return [b.n, b.pf + 'pf', b.t, b.f || '', b.r || '',
            b.a ? b.a + 'yr' : '', b.o, b.pr ? '$' + b.pr : ''].join(' | ');
  }).join('\n');

  var shape = '{"title":string,"variable":string,"premise":string,'
    + '"pours":[{"name":string,"note":string}],"why":[string],'
    + '"buy":{"name":string,"why":string}}';

  var system = [
    'You design blind whisky tasting flights for one specific shelf.',
    US_SPELLING_,
    'Return ONLY a JSON object matching: ' + shape,
    'No prose, no markdown fences.',
    '',
    'HOUSE RULES:',
    (req.rules || []).map(function (r, i) { return (i + 1) + '. ' + r; }).join('\n'),
    '',
    'pours[].name MUST be copied EXACTLY from the shelf list, character for',
    'character. A name not on that list will be rejected and the flight will',
    'come up short. Order the pours as they should be served.',
    'pours[].note says what that pour is doing in the flight, in one line.',
    'why gives three or four short paragraphs on why it is built this way,',
    'in the voice of someone hosting the night.',
    'buy names ONE bottle NOT on the shelf that would improve the flight, and',
    'says what it would add. Omit buy entirely if nothing would.'
  ].join('\n');

  var user = [
    'THE VARIABLE: ' + (req.variable || '(choose one that this shelf supports)'),
    req.premise ? 'THE PREMISE: ' + req.premise : '',
    '',
    'THE SHELF (name | proof | type | finish | region | age | recognition | price).',
    'These are the ONLY bottles you may use:',
    shelf
  ].filter(String).join('\n');

  var res = UrlFetchApp.fetch(API, {
    method: 'post',
    contentType: 'application/json',
    headers: apiHeaders_(),
    payload: JSON.stringify({
      model: FLIGHT_MODEL,
      max_tokens: 2000,
      system: system,
      messages: [{ role: 'user', content: user }]
    }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('API ' + res.getResponseCode() + ': '
      + res.getContentText().slice(0, 200));
  }
  var data = JSON.parse(res.getContentText());
  var text = (data.content || [])
    .filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; })
    .join('\n').replace(/```json|```/g, '')
    // Citation markup leaked into 28 of 128 notes: the model annotates its
    // sources inside the values, and they render as literal angle brackets
    // on a tasting card. The source already has its own field.
    .replace(/<\/?cite[^>]*>/g, '')
    .trim();
  var a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < 0) throw new Error('no JSON in the reply');
  return JSON.parse(text.slice(a, b + 1));
}

/** One bottle, for the Add a bottle form. */
/* THE DATABASE THIS SERVICE READS A GIFT LINK FROM.
 *
 * ITS OWN CONSTANT, NEVER A URL FROM THE CALLER: taking an address from a
 * request is how a service is talked into fetching something it should not.
 * The address is public anyway - it is in the app's own Firebase config - and
 * gift/$token is readable without auth by design.
 */
var GIFT_DB_ = 'https://bottlefolio-default-rtdb.firebaseio.com';

/* HOW MUCH ONE ACCOUNT MAY SPEND THROUGH GIFT LINKS IN A DAY (BZ,
   2026-11-02). Written here and nowhere else: the app never reads it,
   because a cap the page could read is a cap whoever opened the link could
   edit, and the per-link `cap` on the gift node is the only number the page
   has any business setting. Five full links' worth at the per-link cap of
   twenty. */
var GIFT_OWNER_CAP_ = 100;

/**
 * Is this gift link real, live, and still inside its allowance for today?
 *
 * WHY THE SERVICE COUNTS AND NOT THE PAGE. The page belongs to whoever opened
 * the link; a cap it enforces is a cap they can edit. This is the thing that
 * spends the money, so it is the thing that says no (BZ, 2026-10-17, choosing
 * photographs WITH a cap: a public link that could drain the day's lookups
 * would leave his own library with nothing).
 */
function giftOk_(token) {
  var t = String(token || '');
  if (!/^[0-9a-f]{32}$/.test(t)) return false;
  var node;
  try {
    var r = UrlFetchApp.fetch(
      GIFT_DB_ + '/bz-apps/whisky/gift/' + t + '.json',
      { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return false;
    node = JSON.parse(r.getContentText() || 'null');
  } catch (err) {
    return false;
  }
  /* A SWITCHED-OFF LINK READS AS NOTHING, because the rule refuses it. */
  if (!node || node.off) return false;
  var cap = Number(node.cap);
  if (!(cap > 0)) cap = 20;
  var day = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  var key = 'gift:' + t + ':' + day;
  var used = Number(props.getProperty(key) || 0);
  if (used >= cap) return false;
  /* AND A CEILING ON THE PERSON, NOT ONLY THE LINK (BZ, 2026-11-02: a
     hundred a day). The cap above is per TOKEN, and nothing stops one
     account minting a thousand tokens, each with a counter of its own: a
     thousand links is twenty thousand lookups a day on the key the
     sign-in requirement exists to protect. One link in a family is the
     shape this was written for; a store release is strangers.

     WHY THE OWNER AND NOT THE CALLER. Whoever opened the link has no
     account to count against - that is the point of a gift link - so the
     only person the spending can be charged to is the one who published
     it. `owner` is on the node because the rules will not accept a gift
     node without it, so it can be read rather than inferred.

     BOTH READ BEFORE EITHER IS SPENT. Counting the token first and then
     refusing on the owner would charge a link for a call it never got to
     make, and twenty of those would close a link that had served nobody. */
  var who = String(node.owner || '');
  if (!who) return false;
  var mine = 'giftowner:' + who + ':' + day;
  var spent = Number(props.getProperty(mine) || 0);
  if (spent >= GIFT_OWNER_CAP_) return false;
  props.setProperty(key, String(used + 1));
  props.setProperty(mine, String(spent + 1));
  return true;
}


function doGet(e) {
  var name = (e && e.parameter && e.parameter.name) || '';
  if (!name || name.length < 3) return json({ error: 'name required' });
  /* A GIFT LINK INSTEAD OF A SIGN-IN (BZ, 2026-10-17). Somebody shopping
     for a present has no account, so the link's token is what they have.
     It is checked against the published node and counted before anything
     is spent - see giftOk_. */
  var gift = (e && e.parameter && e.parameter.gift) || '';
  if (gift) {
    if (!giftOk_(gift)) return json({ error: 'that link is spent or closed' });
  } else if (!signedIn_((e && e.parameter && e.parameter.idToken) || '')) {
    return needSignIn_();
  }
  try {
    return json(askAbout(name, false));
  } catch (err) {
    return json({ error: String(err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Ask for one bottle. notesOnly narrows the answer to the four sensory
 * columns, which is what the batch run needs.
 */
/**
 * Headers for the Anthropic API.
 *
 * An identity-linked key — the "Workspace (legacy)" type — will not
 * authenticate without also naming the workspace it acts in, and fails with
 * a 400 saying anthropic-workspace-id is required. Set
 * ANTHROPIC_WORKSPACE_ID in Script Properties alongside the key; it is
 * ignored when absent, so a plain key still works untouched.
 */
function apiHeaders_() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('ANTHROPIC_KEY');
  if (!key) throw new Error('ANTHROPIC_KEY is not set in Script Properties');
  var h = { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  var ws = props.getProperty('ANTHROPIC_WORKSPACE_ID');
  if (ws) h['anthropic-workspace-id'] = ws.trim();
  return h;
}

/* AN UNREADABLE ANSWER IS WORTH ASKING ONCE MORE.
   BZ ran the same word, stagg, on two screens: one came back with a bottle
   and one came back with five characters and stopped. Identical query,
   identical service, two answers — so it is not a property of the name,
   it is a glitch, and a glitch is exactly what a second ask fixes.
   The app already retries TRANSPORT failures through postWithRetry. This
   is the same idea one layer up: the call succeeded and the ANSWER was
   unusable, which no retry anywhere was covering.
   Once only. A model that cannot produce JSON twice running is not having
   a bad moment, and a third ask spends BZ's money to learn nothing. */
/* AN UNREADABLE ANSWER, SAID ONCE so the retry above and the two throw
   sites below cannot drift apart. It read /no JSON in the reply/ until
   2026-10-27, which is ONE of the two ways an answer comes back unusable:
   an answer with no object in it at all. The other - an object that will
   not parse - threw a different sentence, so the retry written for exactly
   this case never fired for it. BZ's log, 10/27 18:46:57: a Tottori asked
   for by its short name came back unparseable and he got "Could not look
   it up", while the SAME bottle answered completely twice within two
   minutes either side of it. One retry would have cost nothing and he
   would never have seen it.
   A flag rather than a regular expression, because matching prose means
   rewording a message silently disarms the retry. */
function unreadable_(msg) {
  var e = new Error(msg);
  e.unreadable = true;
  return e;
}

function askAbout(name, notesOnly) {
  try {
    return askAboutOnce_(name, notesOnly);
  } catch (err) {
    if (!(err && err.unreadable)) throw err;
    Logger.log('unreadable answer for ' + name + ', asking once more: ' + err);
    return askAboutOnce_(name, notesOnly);
  }
}

/* THE FLAVOUR WORDS THE APP KNOWS, generated from L.PALATE in
 * index.html and checked against it by consistency.js. The service
 * names which of these a note contains so the app does not have to
 * read the prose back and guess (BZ, 2026-09-27). */
var WHEEL_TERMS_ = [
  'peat', 'smoke', 'medicinal', 'corn', 'rye', 'wheat', 'malt', 'grain',
  'bread', 'honey', 'floral', 'fruit', 'apple', 'pear', 'orange',
  'lemon', 'grapefruit', 'citrus', 'cherry', 'apricot', 'plum', 'raisin',
  'fig', 'dried fruit', 'berry', 'red berry', 'dark berry', 'banana', 'coconut',
  'melon', 'grass', 'fresh', 'mint', 'herbal', 'tea', 'dill', 'earthy',
  'vegetable', 'oak', 'toasted oak', 'cedar', 'pine', 'tobacco',
  'leather', 'vanilla', 'spice', 'cinnamon', 'clove', 'nutmeg', 'pepper',
  'ginger', 'baking spice', 'licorice', 'caramel', 'toffee', 'sugar',
  'maple', 'cola', 'chocolate', 'coffee', 'nutty', 'almond', 'cream',
  'cake', 'meaty', 'sherry', 'wine', 'grape'
];

function askAboutOnce_(name, notesOnly) {

  var shape = notesOnly
    ? '{"name":string,"colour":string|null,"nose":string|null,' +
      '"palate":string|null,"finish":string|null,"source":string|null,' +
      '"wheel":string[]|null}'
    : '{"name":string,"dist":string|null,"proof":number|null,' +
      '"sub":string|null,"age":number|null,"fin":string|null,' +
      '"msrp":number|null,"scar":string|null,"region":string|null,' +
      '"mash":string|null,' +
      '"listings":[{"title":string,"price":number,"shop":string}]|null,' +
      '"colour":string|null,"nose":string|null,"palate":string|null,' +
      '"finish":string|null,"source":string|null,"wheel":string[]|null}';

  var rules = [
    US_SPELLING_,
    'Return ONLY the JSON object. No prose, no markdown fences.',
    'Use null for anything you do not actually know. Never estimate, never',
    'infer from a similar bottling, never write a plausible-sounding tasting',
    'note. A null is the correct answer when the fact is not established.',
    'proof is US proof (twice ABV), not ABV.',
    /* PREFER THE LIST, BUT DO NOT BE TRAPPED BY IT.
       BZ: wanting to ensure new data adapts without a build. The app
       already does — an unrecognised category renders, counts and lands
       in the portrait, verified by pushing one through every place a
       category is used. The SERVICE was the closed door: "one of" meant a
       single grain Scotch, a rice whisky or a genever could not come back
       at all, whatever the bottle actually was.
       The list still leads, because the reason it exists is that a model
       left to its own words produces bourbon whiskey and Kentucky bourbon
       and splits one category into three. A term outside it is a last
       resort, and the app logs every one so the taxonomy grows on purpose
       rather than by accident. */
    'sub is one of: bourbon, tennessee, rye, wheat, american single malt,',
    'scotch, irish, canadian, japanese, world, flavored, tequila, rum,',
    'vodka, gin, mezcal, liqueur, brandy. Use one of these whenever one',
    'genuinely fits. A bottle that is not whisky still gets its real',
    'category.',
    'If NONE of them fits, give the standard name for what it actually',
    'is, lower case and as short as it can be: single grain, rice whisky,',
    'genever. Never a longer version of a category already on the list:',
    'a Kentucky bourbon is bourbon.',
    'Never answer "other". It is a category somebody chooses by hand,',
    'and a bottle you cannot place at all must stay null so it can be',
    'filled in later.',
    'dist is whoever MAKES it, and it is wanted for every category, not',
    'only whisky. For a blend or a sourced bottling that is the bottler',
    'or the brand owner. Returning null here because a spirit has no',
    'single distillery leaves the entry unable to group with its own',
    'house anywhere in the app.',
    /* THE TWO PRICES ARE TWO FIELDS, AND NOTHING USED TO SAY SO. The shape
       asked for msrp and said nothing about what it means, so a model that
       could only see shop prices answered one anyway - and the app read
       `raw.msrp || raw.price`, which threw away any chance of telling them
       apart. A shop's 79.99 ended up written over a maker's 40 in the shared
       library. Asking for them separately is the fix; the app refuses an
       msrp that equals one of the listings as the belt behind it. */
    'msrp is the price the PRODUCER publishes as suggested retail, and',
    'nothing else. It is NOT what a shop charges and NOT what a bottle',
    'trades for between collectors. If you can only find shop prices,',
    'msrp is null and those prices go in listings instead. A suggested',
    'retail price you cannot find published is null.',
    'listings is what your web search actually SAW for sale: the listing',
    'title as written, the price as a number of dollars, and the shop',
    'name. FACTS ONLY - no descriptions, no review text, no images. Return',
    'every listing you saw and do NOT filter them for me: the app has its',
    'own rule for which listings are the same bottling, and its own rule',
    'for bottle size. Never invent a row. null, or an empty list, where',
    'your search found nothing for sale.',
    'scar is one of: standard, batched, limited, exclusive.',
    'region applies to Scotch only: Islay, Speyside, Highland, Islands,',
    'Lowland, Campbeltown.',
    'colour, nose, palate and finish must come from the producer or a named',
    'published review, not from your impression of what it probably tastes',
    'like. Keep each under 90 characters.',
    'source names where the tasting notes came from, or null.',
    'wheel lists which of these flavor words the notes you returned',
    'actually contain: ' + WHEEL_TERMS_.join(', ') + '.',
    'Use the exact spellings in that list, lower case. Include a word',
    'only where the colour, nose, palate or finish you returned supports',
    'it - a synonym counts, an impression does not. Never a word the',
    'notes do not carry, and null rather than a guess. This is not a',
    'second tasting note: it is the same note, said in the words the app',
    'already uses.',
    'mash is the grain bill EXACTLY as the producer publishes it, e.g.',
    '"75% corn, 21% rye, 4% malted barley". Most bottlings do not publish',
    'one and null is then the correct and common answer. Do NOT derive it',
    'from the category: a single malt does not publish "100% malted barley"',
    'and you must not write it, and a bourbon is not "51% corn" because the',
    'law requires at least that much. A partial bill is worth having as',
    'printed - "51% corn, rest undisclosed" is a real thing producers say.',
    'This field is written to a shared library as fact, so an invented',
    'grain bill is worse than a missing one.'
  ].join(' ');

  var body = {
    model: MODEL,
    // With server-side web search the reply carries the model's own
    // reasoning as well as the answer, and 1000 tokens can run out before
    // the closing brace of the JSON.
    max_tokens: 4000,
    system: 'You answer with a single JSON object matching: ' + shape + ' ' + rules,
    messages: [{ role: 'user', content: 'Whisky bottling: ' + name }],
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }]
  };

  var res = UrlFetchApp.fetch(API, {
    method: 'post',
    contentType: 'application/json',
    headers: apiHeaders_(),
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('API ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  }

  // Find the text blocks by type rather than by position: with web search on,
  // the response interleaves tool use and results around the answer.
  var data = JSON.parse(res.getContentText());
  var text = (data.content || [])
    .filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; })
    .join('\n')
    .replace(/```json|```/g, '')
    .trim();
  var start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < 0) {
    // Say what actually came back. "no JSON in the reply" on its own cost a
    // round trip every time it happened during the enrichment work.
    /* WHICH BLOCKS CAME BACK, not just the text of them. BZ typed Stag and
       got text=The s — five characters and then nothing. Text alone cannot
       say whether the model wrote prose instead of JSON, or whether it
       reached for a tool and the answer never came; those are different
       faults and only the block types tell them apart. */
    var kinds = (data.content || []).map(function (b) { return b.type; });
    throw unreadable_('no JSON in the reply. stop_reason='
      + (data.stop_reason || '?')
      + ' blocks=' + (kinds.join('+') || 'none')
      + ' text=' + JSON.stringify(text.slice(0, 200)));
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (e) {
    /* WHERE IT BROKE, NOT WHERE IT STARTED. This printed the first 200
       characters of the object, which are a valid-looking opening every
       time - so the one occurrence in the field (BZ's log, 2026-10-27)
       reported a parse failure above a perfectly good first eleven fields
       and said nothing whatever about the cause. Worse, the 200-character
       slice looks exactly like a truncated answer, so the message invites
       the wrong diagnosis: the cut you are reading is the message's own.
       The branch above already prints stop_reason and the block types,
       which is how "text=The s" was understood; this branch never got the
       same treatment. So: why the model stopped, how much it wrote, and
       the TAIL - the end is where a parse failure lives. */
    throw unreadable_('JSON did not parse. stop_reason='
      + (data.stop_reason || '?')
      + ' chars=' + text.length
      + ' ends=' + JSON.stringify(text.slice(-200))
      + ' starts=' + JSON.stringify(text.slice(start, start + 120)));
  }
}

/**
 * Call the single-bottle lookup once and print everything it returns.
 *
 * doGet has never actually run — every hour of enrichment went through
 * doPost, which is different code. Run this before assuming the endpoint is
 * broken; first contact has found a bug every time so far.
 */
function probeLookup() {
  var name = 'Springbank 15';
  var props = PropertiesService.getScriptProperties();
  Logger.log('key present: %s', !!props.getProperty('ANTHROPIC_KEY'));
  Logger.log('workspace id set: %s  (needed for an identity-linked key)',
    !!props.getProperty('ANTHROPIC_WORKSPACE_ID'));
  try {
    var out = askAbout(name, false);
    Logger.log('PARSED OK: %s', JSON.stringify(out));
  } catch (e) {
    Logger.log('THREW: %s', e);
  }
}

/**
 * Batch: source tasting notes for the bottles that have none.
 *
 * Paste the missing names into MISSING below (the app can hand you the list:
 * Info → Our data → Bottle lookup shows the count, and the browser console
 * command is printed there). Run this from the editor. It writes
 * killer-bs-notes.csv to your Drive root for review before anything is
 * merged, because nothing should reach the shelf unread.
 *
 * Apps Script caps a run at six minutes. LIMIT keeps each run inside that;
 * run it again and it picks up where it stopped, since already-done names
 * are skipped by re-reading the CSV.
 */
// Not a count. A bottle takes five or six seconds because the model
// searches the web for each one, so any fixed number is a guess that
// eventually exceeds the six-minute execution limit — and when it does,
// the whole batch is lost, because the file is only written at the end.
// Watch the clock instead and stop while there is still time to save.
var LIMIT = 200;              // an upper bound, not the real control
var BUDGET_MS = 4 * 60 * 1000;   // stop after four minutes
var SAVE_EVERY = 10;             // and write the file as we go
var OUT = 'killer-bs-notes.csv';

/**
 * Write tasting notes for every bottle that has none.
 *
 * Reads the shelf from the deployed data.json rather than a list pasted in
 * here — the list went stale the moment a bottle was added, and keeping it
 * in sync was a copy button in Settings that nobody should have to press.
 *
 * Notes come back with a source named. They are the model's reading of what
 * is published rather than somebody's own tasting, so they are written to a
 * review file first and marked as model-sourced when applied.
 */
// Write the file. Called as the run goes rather than only at the end, so
// an execution that is killed still leaves everything it managed.
function saveNotes_(rows) {
  var csv = rows.map(function (r) {
    return r.map(function (c) {
      return '"' + String(c).replace(/"/g, '""') + '"';
    }).join(',');
  }).join('\n');
  var old = DriveApp.getFilesByName(OUT);
  while (old.hasNext()) old.next().setTrashed(true);
  DriveApp.createFile(OUT, csv, MimeType.CSV);
}

function fillMissingNotes() {
  var shelf = fetchJson_(SHELF_URL);
  var MISSING = Object.keys(shelf.catalog)
    .filter(function (k) { return !shelf.catalog[k].tn; })
    .map(function (k) { return shelf.catalog[k].name; });
  Logger.log(MISSING.length + ' bottles have no notes');

  var done = {};
  var files = DriveApp.getFilesByName(OUT);
  var rows = [];
  if (files.hasNext()) {
    var existing = Utilities.parseCsv(files.next().getBlob().getDataAsString());
    existing.forEach(function (r, i) {
      if (i === 0) return;
      done[r[0]] = true;
      rows.push(r);
    });
  }
  // The header was being written only when the file was new, and then read
  // back as data on the next run — so the finished CSV had no header at all.
  if (!rows.length || rows[0][0] !== 'name') {
    rows.unshift(['name', 'colour', 'nose', 'palate', 'finish', 'source']);
  }

  var started = Date.now();
  var count = 0;
  for (var i = 0; i < MISSING.length && count < LIMIT; i++) {
    // Leave time to write what has been done. Running out mid-batch used to
    // throw away every bottle in it.
    if (Date.now() - started > BUDGET_MS) {
      Logger.log('time budget reached, saving what is done');
      break;
    }
    var name = MISSING[i];
    if (done[name]) continue;
    try {
      var r = askAbout(name, true);
      rows.push([name, r.colour || '', r.nose || '', r.palate || '',
                 r.finish || '', r.source || '']);
      Logger.log('ok   ' + name);
    } catch (err) {
      // Record the failure rather than dropping it, so a rerun can see it.
      rows.push([name, '', '', '', '', 'ERROR: ' + err]);
      Logger.log('fail ' + name + ' — ' + err);
    }
    count++;
    // Save periodically as well, so an unexpected kill costs ten bottles
    // rather than everything since the run began.
    if (count % SAVE_EVERY === 0) saveNotes_(rows);
    Utilities.sleep(600);
  }

  saveNotes_(rows);

  // How many are still untouched, so a scheduled run knows when to stop.
  var left = 0;
  for (var k = 0; k < MISSING.length; k++) {
    if (!done[MISSING[k]]) left++;
  }
  left -= count;
  if (left < 0) left = 0;
  Logger.log('wrote ' + (rows.length - 1) + ' rows to ' + OUT
             + ' (' + count + ' this run, ' + left + ' still to do)');
  return left;
}


/* ═══════════════════════════════════════════════════════════════════
   ENRICHMENT — check the shelf against outside sources
   ═══════════════════════════════════════════════════════════════════

   Same source chain and the same trust rules the single-bottle lookup
   uses, run over the whole shelf. This is the "one resolver" rule: the
   batch run and the Shop lookup are the same code, not a copy that drifts.

   HOW TO RUN
     1. Paste this whole file into script.google.com (new project).
     2. Run  enrichProbe   from the dropdown at the top, click Run.
        Authorise when asked — it needs Drive (to write the sheet) and
        external requests (to reach the two sources).
     3. It opens a Google Sheet with the results. Read it.
     4. If it looks good, run  enrichFull. It works in batches to stay
        inside Apps Script's six-minute limit; just run it again until it
        says DONE. Progress is saved, so nothing is repeated.

   It never changes your shelf. It writes a sheet. When you have reviewed
   it, download as CSV and send it to me, and I apply it and ship.

   NO API KEY NEEDED for either source. ANTHROPIC_KEY is only used by the
   lookup and flight features above.
*/

var SHELF_URL = 'https://bottlefolio.app/data.json';
/* WHISKY:EDITION IS GONE (BZ, 2026-09-26). Its endpoint answers 404 and the
   site says it is closing. It never published terms or a licence - the note
   above these lines used to call it CC-BY, and no such statement exists on
   the site, which is the better reason to have stopped. The 37 fields in
   data.json that came from it are marked rather than deleted: claimed,
   url:null, defunct. */
var PP_MCP = 'https://nqnigdqkcvrziwcbgily.supabase.co/functions/v1/mcp';
var SHEET_NAME = "Killer B's — enrichment review";

// Two thresholds, not one. No single cutoff separates "Green Spot
// Montelena" from "Green Spot Leoville Barton" — same two-word brand,
// nothing else, identical score. Anything in between is reported as WEAK
// with the matched name beside it, and is never treated as a fact.
var MATCH_FLOOR = 0.6;
var MATCH_SURE = 0.85;
var MIN_SHARED = 2;      // one word in common is a brand, not a match
var BATCH = 70;          // bottles per run, to stay under six minutes
// 700ms between every call was over-cautious: Pour Picks allows 60 a minute
// and we alternate two independent services, so each was seeing well under
// half its allowance. 350ms is still under one call per second per source.
var DELAY = 350;
// A second query only helps when the first found little. Asking again after
// 20 good results was pure cost.
var ENOUGH = 8;

var STOP = {the:1, a:1, whisky:1, whiskey:1, scotch:1, bourbon:1, single:1,
            malt:1, straight:1, kentucky:1, year:1, old:1, yr:1, aged:1,
            cask:1, edition:1, release:1, ml:1};

function normName_(s) {
  var w = String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/);
  var out = [];
  for (var i = 0; i < w.length; i++) if (w[i] && !STOP[w[i]]) out.push(w[i]);
  return out;
}

/**
 * Agreement between two names, measured against the SHORTER one.
 * Our names carry everything off the label while a source may hold three
 * words; dividing by the longer scored Booker's Beam House at 0.25 against
 * its own short form and would have thrown a correct match away.
 */
// Words that name a DIFFERENT bottling of the same whisky. If one name has
// one of these and the other does not, they are not the same liquid however
// well the rest of the words agree.
// Words that genuinely name a DIFFERENT bottling. Kept deliberately tight.
//
// The first version also held barrel, reserve, small, batch, finish and
// finished — words that appear inconsistently in almost every name, so one
// side having "Barrel Finish" and the other "Cask Finish" zeroed the pair.
// That took 147 of 148 near-misses to exactly 0.00, including
// "Angel's Envy Port Wine Barrel Finish" against "Angel's Envy Bourbon Port
// Cask Finish", which is very likely the same whiskey. A gate that rejects
// everything is not a gate.
//
// What stays: strength claims, and the wood or wine that IS the expression.
// Port against Madeira is a different bottle; Barrel against Cask is the
// same bottle described twice.
var STRENGTH_MARKERS = ['strength', 'proof', 'bonded', 'bond', 'overproof',
                        'navy', 'cask strength', 'barrelproof',
                        'sherry', 'oloroso', 'px', 'pedro', 'ximenez',
                        'port', 'madeira', 'sauternes', 'rum', 'cognac',
                        'armagnac', 'zinfandel', 'bordeaux', 'burgundy',
                        'peated', 'smoky', 'toasted', 'virgin', 'mizunara'];

function markersIn_(tokens) {
  var out = {};
  for (var i = 0; i < tokens.length; i++) {
    if (STRENGTH_MARKERS.indexOf(tokens[i]) >= 0) out[tokens[i]] = 1;
    // ANY token carrying a digit, not just a bare number: 100th, ab16 and
    // 2024 all name a specific bottling. Requiring a pure number let
    // "Green Spot Mitchel & Sons 100th Anniversary" match plain "Green Spot".
    if (/\d/.test(tokens[i])) out['#' + tokens[i]] = 1;
  }
  return out;
}

/**
 * Agreement between two names.
 *
 * Scored against the shorter name for recall, but with a hard gate first:
 * a number or an expression word present in one name and absent from the
 * other means a different bottling, whatever the rest of the words say.
 *
 * Without that gate, dividing by the shorter name made every SOURCE name
 * that is a PREFIX of ours a perfect match — "Maker's Mark" scored 1.00
 * against "Maker's Mark 101" and returned 90 proof for a 101-proof bottle.
 * The full-shelf run produced 69 proof conflicts that way, every one of them
 * at a 1.00 match, and every one of them wrong.
 */
function nameScore_(a, b) {
  var x = normName_(a), y = normName_(b);
  if (!x.length || !y.length) return 0;

  // The gate: distinguishing tokens must agree on both sides.
  var mx = markersIn_(x), my = markersIn_(y), k;
  for (k in mx) if (!my[k]) return 0;
  for (k in my) if (!mx[k]) return 0;

  var set = {}, shared = 0, i;
  for (i = 0; i < x.length; i++) set[x[i]] = 1;
  var seen = {};
  for (i = 0; i < y.length; i++) {
    if (set[y[i]] && !seen[y[i]]) { shared++; seen[y[i]] = 1; }
  }
  if (shared < MIN_SHARED) return 0;

  var lo = Math.min(x.length, y.length), hi = Math.max(x.length, y.length);
  var score = shared / lo;

  // A PREFIX match: every word of the shorter name appears in the longer,
  // and the longer has more to say. That is the same brand, a different
  // expression — "High West" against "High West Double Rye", or "Green Spot"
  // against "Green Spot Montelena". The marker gate above misses these
  // because the distinguishing word is a NAME rather than a number, and one
  // source record was matching four different High West bottles that way.
  // Never a certainty; capped into the band that gets reviewed by hand.
  if (score === 1 && hi > lo) return Math.min(0.75, MATCH_SURE - 0.05);
  return score;
}

/**
 * What to actually type into a search box.
 *
 * Our names carry the whole label — "Aberlour Double Cask Matured Batch
 * AB16 3-21 16 Year Old Single Malt Scotch Whisky", fourteen words. No
 * full-text search matches that, which is why the first probe returned one
 * hit in twenty and the one that hit, Ardbeg An Oa, was three words long.
 *
 * So search the way a person would: the distillery, which every bottle on
 * the shelf has and which is one to three words, then score everything that
 * comes back against the FULL name. High recall, and the scoring does the
 * precision.
 */
function queriesFor_(name, dist) {
  var out = [];
  if (dist) out.push(String(dist).replace(/\s+(Distillery|Distillers|Distilling|Company|Co\.?|Spirits|Whiskey|Whisky)$/i, ''));
  // Then the first couple of distinctive words of the name itself, which
  // catches a bottling filed under a brand rather than its distillery.
  var toks = normName_(name).slice(0, 2);
  if (toks.length) {
    var short = toks.join(' ');
    if (out.indexOf(short) < 0) out.push(short);
  }
  return out;
}

function fetchJson_(url, payload, extraHeaders) {
  var opt = {muteHttpExceptions: true, headers: {'Accept': 'application/json'}};
  if (extraHeaders) for (var k in extraHeaders) opt.headers[k] = extraHeaders[k];
  if (payload) {
    opt.method = 'post';
    opt.contentType = 'application/json';
    opt.payload = JSON.stringify(payload);
  }
  var r = UrlFetchApp.fetch(url, opt);
  if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
  return parseBody_(r.getContentText());
}

/**
 * Parse a response that may be plain JSON or Server-Sent Events.
 *
 * The Pour Picks endpoint is a STREAMABLE HTTP MCP server, so it answers in
 * SSE frames:
 *     event: message
 *     data: {"result":{...}}
 * Calling JSON.parse on that whole body throws, which is why every Pour
 * Picks lookup came back a miss — the endpoint was working perfectly and
 * the reply was being thrown away unread.
 */
function parseBody_(text) {
  var t = String(text || '').trim();
  if (!t) return {};
  if (t.charAt(0) === '{' || t.charAt(0) === '[') return JSON.parse(t);

  // SSE: take the LAST data: frame that parses. A stream may carry several,
  // and the final one holds the result.
  var lines = t.split(/\r?\n/), out = null;
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (line.indexOf('data:') !== 0) continue;
    var chunk = line.slice(5).trim();
    if (!chunk || chunk === '[DONE]') continue;
    try { out = JSON.parse(chunk); } catch (e) { /* keep the last good one */ }
  }
  if (out === null) throw new Error('no JSON in response: ' + t.slice(0, 120));
  return out;
}

/** Source 2: Pour Picks, over its streamable HTTP endpoint. Bourbon-heavy. */
var _ppId = 0;
function ppCall_(tool, args) {
  _ppId++;
  var res = fetchJson_(PP_MCP,
    {jsonrpc: '2.0', id: _ppId, method: 'tools/call',
     params: {name: tool, arguments: args}},
    {'Accept': 'application/json, text/event-stream'});
  // Find the payload by BLOCK TYPE, never by position: the envelope order
  // is not guaranteed.
  var content = (res.result && res.result.content) || [];
  for (var i = 0; i < content.length; i++) {
    if (content[i].type === 'text') {
      try { return JSON.parse(content[i].text); } catch (e) { return {}; }
    }
  }
  return {};
}

var PP_CATEGORY = {
  bourbon: 'bourbon', rye: 'rye', tennessee: 'tennessee', wheat: 'wheat',
  'american single malt': 'american_single_malt', scotch: 'scotch_single_malt',
  irish: 'irish', japanese: 'japanese', canadian: 'canadian',
  world: 'world_whisky', tequila: 'tequila'
};

function ppItems_(res) {
  return res.bottles || res.results || res.items || res.data
    || (res.data && res.data.bottles) || [];
}

function ppLookup_(name, sub, dist) {
  var queries = queriesFor_(name, dist);
  var cat = (sub && PP_CATEGORY[sub]) || null;
  var best = null, bestScore = -1, seen = 0, tried = [];

  for (var q = 0; q < queries.length; q++) {
    var args = {query: queries[q], limit: 25};
    if (cat) args.category = cat;
    tried.push(queries[q] + (cat ? '/' + cat : ''));
    var res;
    try { res = ppCall_('search_bottles', args); }
    catch (e) { return {miss: 'error: ' + e}; }
    var items = ppItems_(res);
    // A blended scotch is filed under scotch_blend, not single malt.
    if (!items.length && cat === 'scotch_single_malt') {
      try {
        args.category = 'scotch_blend';
        items = ppItems_(ppCall_('search_bottles', args));
      } catch (e) {}
    }
    // Still nothing? The category may be wrong for this bottle; ask without
    // it rather than concluding the database has never heard of it.
    if (!items.length && cat) {
      try {
        delete args.category;
        items = ppItems_(ppCall_('search_bottles', args));
      } catch (e) {}
    }
    seen += items.length;
    for (var i = 0; i < items.length; i++) {
      var s = nameScore_(name, items[i].name || '');
      if (s > bestScore) { bestScore = s; best = items[i]; }
    }
    if (bestScore >= MATCH_SURE || seen >= ENOUGH) break;
    Utilities.sleep(DELAY);
  }

  if (!seen) return {miss: 'no hit for [' + tried.join('] [') + ']'};
  if (bestScore < MATCH_FLOOR) {
    return {miss: 'searched [' + tried.join('] [') + '], ' + seen
      + ' seen, best ' + bestScore.toFixed(2) + ': ' + (best.name || '')};
  }
  // No detail call: the search record already carries everything, and
  // get_bottle came back empty. Fields taken from the real response rather
  // than guessed at:
  //   id, name, distillery, category, region, proof, age_years, price_usd,
  //   flavors, pairings, profile{body,sweetness,char_level}, description,
  //   popularity_tier, data_last_updated
  var full = best;
  var out = {_source: 'pourpicks', _match: bestScore, _name: full.name};
  if (full.proof) out.proof = full.proof;
  if (full.age_years) out.age = full.age_years;
  if (full.price_usd) out.msrp = full.price_usd;

  // Pour Picks has NO nose/palate/finish. What it has is flavour tags, a
  // body/sweetness/char profile and a one-line description — useful, but a
  // different kind of thing, so it is never written into a notes column.
  if (full.flavors && full.flavors.length) out.flavors = full.flavors.join(', ');
  if (full.description) out.pp_description = full.description;
  var pr = full.profile || {};
  if (pr.body || pr.sweetness || pr.char_level) {
    out.pp_profile = 'body ' + (pr.body || '?') + ', sweetness '
      + (pr.sweetness || '?') + ', char ' + (pr.char_level || '?')
      + ' (' + (pr.scale || '1-5') + ')';
  }
  // popularity_tier is a real measure of how widely known a bottle is —
  // far better than the obscurity I seeded from distillery footprint and
  // never corrected on any of the 325.
  if (full.popularity_tier) out.popularity_tier = full.popularity_tier;
  if (full.data_last_updated) out._fresh = full.data_last_updated;
  return out;
}

/**
 * Sort each finding into a bucket. CONFLICT is the one that justifies the
 * whole exercise: a stored value a source disagrees with — internally
 * consistent and wrong, the class no self-check can see. Ardbeg Wee Beastie
 * was exactly this.
 */
/**
 * Sort each finding into a bucket.
 *
 * PROOF IS NEVER A CONFLICT. The full-shelf run produced 69 proof conflicts
 * and every single one was the source being wrong: Maker's Mark 101 came
 * back as 90, Sazerac 100 Proof as 90, Kilchoman 100% Islay as 116. The
 * name gate above catches most of those now, but Blue Spot matched the
 * right record and still returned 92 for a 117-proof whiskey — so even a
 * correct match is not evidence about strength.
 *
 * Our proofs came off labels and off OHLQ, and four bottles that state
 * their proof in their own name confirmed ours against the source's every
 * time. So a disagreement about proof is reported as INFO, to be glanced
 * at, and can never be applied.
 */
function reconcile_(prod, found) {
  var rows = [], tol = {proof: 0.2, age: 0, msrp: 5};
  ['proof', 'age', 'msrp'].forEach(function (f) {
    var got = found[f];
    if (got === undefined || got === null || got === '') return;
    got = Number(got);
    if (!isFinite(got)) return;
    var have = prod[f];
    if (have === undefined || have === null || have === '') {
      rows.push(['FILL', f, '', got]);
    } else if (Math.abs(Number(have) - got) > tol[f]) {
      // Proof disagreements are the source's error, not ours. Reported,
      // never actionable.
      rows.push([f === 'proof' ? 'INFO' : 'CONFLICT', f, have, got]);
    } else {
      rows.push(['CONFIRM', f, have, got]);
    }
  });
  // Things only Pour Picks has. They are reported for review, never
  // silently merged, and none of them is a tasting note.
  if (found.flavors) rows.push(['INFO', 'flavors', '', found.flavors]);
  if (found.pp_profile) rows.push(['INFO', 'profile', '', found.pp_profile]);
  if (found.pp_description) {
    rows.push(['INFO', 'description', prod.notes || '', found.pp_description]);
  }
  if (found.popularity_tier) {
    // 5 is a household name, 1 is barely distributed. Our scale is the
    // other way round, so it is offered as a suggestion to check.
    var tier = found.popularity_tier;
    var suggest = tier >= 4 ? 'known' : (tier >= 2 ? 'niche' : 'obscure');
    if (suggest !== prod.obsc) {
      rows.push(['CONFLICT', 'obscurity', prod.obsc + ' (seeded)',
                 suggest + ' (tier ' + tier + ')']);
    } else {
      rows.push(['CONFIRM', 'obscurity', prod.obsc, suggest]);
    }
  }

  var hasNotes = !!prod.tn;
  ['colour', 'nose', 'palate', 'finish'].forEach(function (k) {
    var v = found['tn_' + k];
    if (!v) return;
    // A sourced note beats a prompt written for a flight card, but that is
    // BZ's call — offered, not taken.
    rows.push([hasNotes ? 'SUPERSEDE' : 'FILL', 'tn.' + k,
               (prod.tn && prod.tn[k]) || '', v]);
  });
  return rows;
}

function getSheet_() {
  var files = DriveApp.getFilesByName(SHEET_NAME);
  var ss = files.hasNext() ? SpreadsheetApp.open(files.next())
                           : SpreadsheetApp.create(SHEET_NAME);
  var sh = ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(['bucket', 'bottle', 'field', 'stored', 'found', 'source',
                  'match', 'source_name', 'would_be']);
    sh.setFrozenRows(1);
  }
  return {ss: ss, sh: sh};
}

function runEnrich_(limit, label) {
  var shelf = fetchJson_(SHELF_URL);
  var keys = Object.keys(shelf.catalog).sort();

  var props = PropertiesService.getScriptProperties();
  var doneList = JSON.parse(props.getProperty('ENRICH_DONE') || '[]');
  var done = {};
  doneList.forEach(function (k) { done[k] = 1; });

  if (label === 'probe') {
    // Weighted the way the shelf is, so the hit rate means something:
    // ten American, five Scotch, five Irish, all from the ones with no
    // notes today.
    var pick = function (subs, n) {
      var out = [];
      for (var i = 0; i < keys.length && out.length < n; i++) {
        var p = shelf.catalog[keys[i]];
        if (!p.tn && subs.indexOf(p.sub) >= 0) out.push(keys[i]);
      }
      return out;
    };
    keys = pick(['bourbon', 'rye', 'tennessee'], 10)
      .concat(pick(['scotch'], 5), pick(['irish'], 5));
    done = {};
  }

  var s = getSheet_(), rows = [], processed = 0;
  for (var i = 0; i < keys.length && processed < limit; i++) {
    var key = keys[i];
    if (done[key]) continue;
    var prod = shelf.catalog[key];
    var any = false;
    var why = [];

    /* ONE SOURCE. It was two until 2026-09-26; the other one died. */
    [['pourpicks', ppLookup_]].forEach(function (pair) {
      Utilities.sleep(DELAY);
      var found = pair[1](prod.name, prod.sub, prod.dist);
      if (found.miss) { why.push(pair[0] + ': ' + found.miss); return; }
      any = true;
      var weak = found._match < MATCH_SURE;
      reconcile_(prod, found).forEach(function (r) {
        // A confident bucket on an unconfident match is a lie.
        rows.push([weak ? 'WEAK' : r[0], prod.name, r[1], r[2], r[3],
                   found._source, Math.round(found._match * 100) / 100,
                   found._name, weak ? r[0] : '']);
      });
    });
    // The reason goes in the sheet. A MISS that says "no hit" is coverage;
    // one that says "HTTP 400" is my bug, and they need opposite responses.
    if (!any) {
      rows.push(['MISS', prod.name, '', '', '', why.join(' | '), '', '', '']);
    }

    done[key] = 1;
    processed++;
  }

  // Sort so the rows needing a decision come first. Written in bottle order,
  // a CONFLICT would sit somewhere among 325 bottles and never be found.
  var ORDER = ['CONFLICT', 'WEAK', 'FILL', 'SUPERSEDE', 'INFO', 'CONFIRM', 'MISS'];
  rows.sort(function (a, b) {
    var d = ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]);
    return d !== 0 ? d : String(a[1]).localeCompare(String(b[1]));
  });
  if (rows.length) {
    s.sh.getRange(s.sh.getLastRow() + 1, 1, rows.length, 9).setValues(rows);
    // A count per bucket in the log, so the shape of the run is visible
    // without opening the sheet.
    var tally = {};
    rows.forEach(function (r) { tally[r[0]] = (tally[r[0]] || 0) + 1; });
    var parts = [];
    ORDER.forEach(function (b) { if (tally[b]) parts.push(b + ' ' + tally[b]); });
    Logger.log('this batch: ' + parts.join(', '));
  }
  if (label !== 'probe') {
    props.setProperty('ENRICH_DONE', JSON.stringify(Object.keys(done)));
  }

  var remaining = 0;
  for (var j = 0; j < keys.length; j++) if (!done[keys[j]]) remaining++;
  Logger.log('processed ' + processed + ' bottles, ' + rows.length
             + ' rows written, ' + remaining + ' remaining');
  Logger.log(remaining ? 'RUN enrichFull AGAIN to continue, or enrichOvernight'
                         + ' to let it finish by itself'
                       : 'DONE — open the sheet: ' + s.ss.getUrl());
  // The count of what is left, so a scheduled run knows when to stop.
  return remaining;
}

/** Twenty bottles. Decides whether the full run is worth doing. */
function enrichProbe() {
  runEnrich_(20, 'probe');
}

/**
 * Show what each source ACTUALLY returns for one bottle, raw.
 *
 * Run this when a probe comes back mostly MISS. Guessing at a response
 * shape from a README is how the Pour Picks handler was written, and this
 * is the cheapest way to find out whether the guess was right.
 */
function probeRaw() {
  // Buffalo Trace: confirmed to hit BOTH sources at 1.00 in the ceiling
  // test, so anything missing from these records is a field-name problem,
  // not a coverage one.
  var name = 'Buffalo Trace';

  Logger.log('════ POUR PICKS — search ════');
  var id = null;
  try {
    var s = ppCall_('search_bottles', {query: name, limit: 3});
    Logger.log('top-level keys: %s', Object.keys(s).join(', '));
    var items = ppItems_(s);
    Logger.log('items found: %s', items.length);
    if (items.length) {
      Logger.log('first item keys: %s', Object.keys(items[0]).join(', '));
      Logger.log(JSON.stringify(items[0]).slice(0, 700));
      id = items[0].id;
    }
  } catch (e) { Logger.log('threw: %s', e); }

  Logger.log('');
  Logger.log('════ POUR PICKS — get_bottle (the full record) ════');
  if (!id) {
    Logger.log('no id from the search, so no detail call');
  } else {
    try {
      var b = ppCall_('get_bottle', {id: id});
      Logger.log('top-level keys: %s', Object.keys(b).join(', '));
      var rec = b.bottle || b;
      Logger.log('record keys: %s', Object.keys(rec).join(', '));
      // Print the whole thing. The field carrying the notes is in here
      // under a name I have been guessing at.
      Logger.log(JSON.stringify(rec).slice(0, 2500));
    } catch (e) { Logger.log('threw: %s', e); }
  }
}

/**
 * The ceiling test: how do these sources do on bottles they REALLY should
 * have?
 *
 * The first probe sampled bottles with no notes, alphabetically, and handed
 * itself three Barrell Craft Spirits and three Angel's Envy single barrels.
 * That measures the hardest corner of the shelf and says nothing about
 * whether the sources work at all.
 *
 * This picks the most widely distributed bottles instead: known, standard
 * release, no single barrels, ONE PER DISTILLERY so it cannot cluster, and
 * cheapest first, because cheap and standard is the best available proxy
 * for widely stocked.
 *
 * If these hit, the sources are fine and simply do not reach the bottles we
 * need. If these miss too, the sources are thin and we stop.
 */
function enrichCeiling() {
  var shelf = fetchJson_(SHELF_URL);
  var cat = shelf.catalog;

  var pool = [];
  Object.keys(cat).forEach(function (k) {
    var p = cat[k];
    if (p.obsc !== 'known' || p.scar !== 'standard') return;
    if (/single barrel|store pick|private select|barrel select/i.test(p.name)) return;
    if (p.name.split(/\s+/).length > 6) return;
    if (!p.msrp) return;
    pool.push(p);
  });
  pool.sort(function (a, b) { return a.msrp - b.msrp; });

  var wantPer = {bourbon: 4, scotch: 4, irish: 3, rye: 2, tennessee: 1};
  var got = {}, seenDist = {}, picked = [];
  for (var i = 0; i < pool.length; i++) {
    var p = pool[i];
    if (!wantPer[p.sub] || (got[p.sub] || 0) >= wantPer[p.sub]) continue;
    if (seenDist[p.dist]) continue;      // never two from one distillery
    seenDist[p.dist] = 1;
    got[p.sub] = (got[p.sub] || 0) + 1;
    picked.push(p);
  }

  Logger.log('Ceiling test — ' + picked.length
    + ' of the most widely stocked bottles:');
  Logger.log('');
  var hits = 0, withNotes = 0;
  for (var j = 0; j < picked.length; j++) {
    var prod = picked[j];
    Utilities.sleep(DELAY);
    var pp = ppLookup_(prod.name, prod.sub, prod.dist);
    if (!pp.miss) hits++;
    /* Pour Picks has no nose or palate and never did - it carries flavour
       tags and a profile instead - so this count is now always zero and is
       kept only so the line it prints does not change shape. */
    var notes = !pp.miss && (pp.tn_nose || pp.tn_palate);
    if (notes) withNotes++;
    Logger.log('  PP %s   %s%s',
      pp.miss ? 'miss' : 'HIT ' + pp._match.toFixed(2),
      prod.name.slice(0, 40), notes ? '   [notes]' : '');
  }
  Logger.log('');
  Logger.log(hits + ' of ' + picked.length + ' found; ' + withNotes
    + ' came with tasting notes');
  Logger.log(hits >= picked.length * 0.6
    ? 'The sources work. The question is only whether they reach the 138.'
    : 'Thin even on the easy bottles. Stop here — this is not the answer.');
}


/** The whole shelf, in batches. Run repeatedly until it says DONE. */
function enrichFull() {
  runEnrich_(BATCH, 'full');
}

/**
 * Run the rest of the shelf unattended.
 *
 * Apps Script kills a single execution at six minutes, which is why the
 * full run works in batches. But it can also schedule itself: this installs
 * a trigger that fires every five minutes, does a batch, and removes the
 * trigger once the shelf is finished. Start it and walk away.
 *
 * Progress is the same saved list enrichFull uses, so this picks up wherever
 * the manual runs stopped, and running enrichFull by hand afterwards is
 * harmless.
 */
function enrichOvernight() {
  // Never stack triggers — a second one would double every lookup.
  stopOvernight_();
  ScriptApp.newTrigger('enrichTick_')
    .timeBased()
    .everyMinutes(1)
    .create();
  Logger.log('Scheduled. A batch runs every minute until the shelf is done,');
  Logger.log('then it stops itself. Close this tab; it runs on Google.');
  Logger.log('To stop early, run stopOvernight.');
  enrichTick_();            // do the first batch now rather than in 5 minutes
}

/**
 * One scheduled batch. Removes the schedule when there is nothing left.
 *
 * A minute-by-minute trigger will fire again while the previous batch is
 * still running, and two runs at once would double every lookup and race on
 * the saved progress. The lock makes the extra ticks no-ops.
 */
function enrichTick_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;          // already running; do nothing
  try {
    var left = runEnrich_(BATCH, 'full');
    if (left === 0) {
      stopOvernight_();
      Logger.log('Shelf finished — schedule removed.');
    }
  } finally {
    lock.releaseLock();
  }
}

function stopOvernight_() {
  var all = ScriptApp.getProjectTriggers();
  for (var i = 0; i < all.length; i++) {
    if (all[i].getHandlerFunction() === 'enrichTick_') {
      ScriptApp.deleteTrigger(all[i]);
    }
  }
}

/** Stop an overnight run early. Safe to call at any time. */
function stopOvernight() {
  stopOvernight_();
  Logger.log('Overnight schedule removed. Progress is kept.');
}

/**
 * Collapse the WEAK rows into one decision per bottle.
 *
 * A weak match produces a row per field — proof, flavors, profile,
 * description, age — but they are all consequences of ONE judgement: is
 * their record the same whisky as ours? 169 rows turned out to be 39
 * decisions, so the sheet was asking the same question 4.3 times.
 *
 * Writes a "Decisions" tab: our name, their name, the source, and what it
 * would affect. Put Y or N in the verdict column. Nothing is applied here —
 * this is the reading you do before anything is written.
 */
function buildDecisions() {
  var s = getSheet_();
  var last = s.sh.getLastRow();
  if (last < 2) { Logger.log('Nothing to review yet.'); return; }
  var vals = s.sh.getRange(2, 1, last - 1, 9).getValues();

  var by = {}, order = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (r[0] !== 'WEAK' || !r[1]) continue;
    var key = r[1] + ' \u2192 ' + r[7];
    if (!by[key]) {
      by[key] = { ours: r[1], theirs: r[7], source: r[5], match: r[6],
                  fields: [], notes: false };
      order.push(key);
    }
    if (by[key].fields.indexOf(r[2]) < 0) by[key].fields.push(r[2]);
    if (String(r[2]).indexOf('tn.') === 0) by[key].notes = true;
  }
  if (!order.length) { Logger.log('No weak matches to decide.'); return; }

  var ss = s.ss;
  var tab = ss.getSheetByName('Decisions');
  if (tab) ss.deleteSheet(tab);
  tab = ss.insertSheet('Decisions', 0);
  tab.appendRow(['verdict (Y/N)', 'your bottle', 'their record', 'source',
                 'match', 'carries notes', 'would affect']);
  tab.setFrozenRows(1);

  // Rows carrying tasting notes first: those are the ones worth the most,
  // and a run of easy rejections at the top wastes the attention.
  order.sort(function (a, b) {
    if (by[a].notes !== by[b].notes) return by[a].notes ? -1 : 1;
    return (by[b].match || 0) - (by[a].match || 0);
  });

  var out = order.map(function (k) {
    var d = by[k];
    return ['', d.ours, d.theirs, d.source, d.match,
            d.notes ? 'YES' : '', d.fields.join(', ')];
  });
  tab.getRange(2, 1, out.length, 7).setValues(out);
  tab.setColumnWidth(2, 300);
  tab.setColumnWidth(3, 300);
  tab.setColumnWidth(7, 260);

  var withNotes = order.filter(function (k) { return by[k].notes; }).length;
  Logger.log(out.length + ' decisions, down from ' + vals.filter(function (r) {
    return r[0] === 'WEAK'; }).length + ' weak rows.');
  Logger.log(withNotes + ' of them would bring tasting notes — read those first.');
  Logger.log('Mark Y or N in column A, then send the sheet.');
}

/**
 * Retry only the bottles that came back MISS, and keep everything already
 * found.
 *
 * Worth running after a matching change: the marker list was too broad and
 * took 147 of 148 near-misses to exactly 0.00, so bottles that had a real
 * candidate were discarded without ever being shown. Re-running the whole
 * shelf to improve a third of it is waste; this does only the third.
 *
 * Reads the MISS names out of the existing sheet, clears them from the done
 * list, and hands back to the normal batching. Run enrichFull or
 * enrichOvernight afterwards, or just run this and then enrichOvernight.
 */
function enrichRetryMisses() {
  var s = getSheet_();
  var last = s.sh.getLastRow();
  if (last < 2) { Logger.log('No sheet yet — run enrichProbe or enrichFull first.'); return; }

  var vals = s.sh.getRange(2, 1, last - 1, 2).getValues();
  var missNames = {}, keepRows = [];
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0] === 'MISS') missNames[vals[i][1]] = 1;
  }
  var n = Object.keys(missNames).length;
  if (!n) { Logger.log('No misses to retry.'); return; }

  // Drop the MISS rows so the retry does not sit beside its own failure.
  var all = s.sh.getRange(2, 1, last - 1, 9).getValues();
  for (var j = 0; j < all.length; j++) {
    if (all[j][0] !== 'MISS') keepRows.push(all[j]);
  }
  // Delete the rows rather than blanking them. clearContent leaves the
  // sheet's dimension where it was, so max_row keeps reporting the old size
  // and anything counting rows reads it wrong — which is exactly what
  // happened when 819 was quoted as a row count and 761 was the truth.
  s.sh.deleteRows(2, last - 1);
  if (keepRows.length) {
    s.sh.getRange(2, 1, keepRows.length, 9).setValues(keepRows);
  }

  // Take those bottles off the done list so the batching picks them up.
  var shelf = fetchJson_(SHELF_URL);
  var props = PropertiesService.getScriptProperties();
  var done = JSON.parse(props.getProperty('ENRICH_DONE') || '[]');
  var kept = [];
  for (var k = 0; k < done.length; k++) {
    var prod = shelf.catalog[done[k]];
    if (!prod || !missNames[prod.name]) kept.push(done[k]);
  }
  props.setProperty('ENRICH_DONE', JSON.stringify(kept));

  Logger.log(n + ' missed bottles queued for another try.');
  Logger.log((done.length - kept.length) + ' removed from the done list; '
    + kept.length + ' findings kept.');
  Logger.log('Now run enrichOvernight, or enrichFull a few times.');
}

/**
 * Fill every missing note unattended, the same way the enrichment does.
 * Runs a batch a minute, and removes its own trigger when nothing is left.
 */
function notesOvernight() {
  stopNotes_();
  ScriptApp.newTrigger('notesTick_').timeBased().everyMinutes(1).create();
  Logger.log('Scheduled. Close the tab; it runs on Google.');
  notesTick_();
}

function notesTick_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;      // a tick arriving mid-batch is a no-op
  try {
    var left = fillMissingNotes();
    if (left === 0) {
      stopNotes_();
      Logger.log('All notes written — schedule removed.');
    }
  } finally {
    lock.releaseLock();
  }
}

function stopNotes_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'notesTick_') ScriptApp.deleteTrigger(t);
  });
}

/** Stop a notes run early. Safe at any time. */
function stopNotes() { stopNotes_(); Logger.log('Stopped. Progress is kept.'); }

/** Start the full run over from the beginning. */
function enrichReset() {
  PropertiesService.getScriptProperties().deleteProperty('ENRICH_DONE');
  var files = DriveApp.getFilesByName(SHEET_NAME);
  while (files.hasNext()) files.next().setTrashed(true);
  Logger.log('reset — sheet trashed, progress cleared');
}
