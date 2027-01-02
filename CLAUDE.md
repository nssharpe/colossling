# Colossling

An original single-player god game for the browser: you are a giant hand over a chain of seven
islands (and one you make yourself), raising a creature that learns from praise, scolding and watching you. Its own deeds make it
good or wicked, and its body, coat and posture change to match. In the spirit of old god games, but
everything here is original. Keep it that way: no names, characters, look, music, quests or spells
from existing games.

## Running
- `npm run serve` (needs only Node), then http://localhost:8784. ES modules don't load from a double-clicked index.html.
- `npm run build` makes `dist/Colossling.html`, one file that does open with a double-click, and the same file as
  `docs/index.html`, which GitHub Pages serves at https://nssharpe.github.io/colossling/ (from `main`, `/docs`).
  To publish: test, build, commit, push.
- `npm run test:quick` is most of the rules. `npm test` is everything, with long simulated games, and takes several minutes. Don't run
  either while the game is open in a browser; it takes far longer.

## Layout
- `js/sim/` is the rules: no DOM, no three.js, state is plain JSON in `World.s`. Tests cover this.
  `brain.js` how it learns and chooses, `creature.js` what it does, `village.js`, `wishes.js` lessons and
  stories, `changes.js` announces changes in its looks, `world.js` everything else (reach, `deed()`, saving).
  `isles.js` is every island's data, `voyage.js` travel and the folded-up islands in `s.atlas`, `miracles.js`,
  `titans.js` giants, `perils.js` weather, `tales.js` stories, `trials.js` challenges, `growth.js` knacks, things
  to wear and shells, `town.js` village buildings, `rivals.js` the three other hands, `tussle.js` creature fights, `whelks.js` one-use miracles corked in
  shells and the shelf they're kept on, `play.js` the ball, skipping stones, old doors, village statues, paint and the scrapbook,
  `knots.js` the seven kinds of puzzle behind the old doors (`knotdata.js` holds the 21 chosen by `tools/knots.mjs`), `ravel.js` the Long Ravel below them: floors, prizes, hints and gold thread (`raveldata.js` holds the hard ones, made by `tools/ravel.mjs` with `tools/knotgen.mjs` and measured by `tools/knotplayers.mjs`), `unmade.js` the island you shape
  yourself and the 24 wild things that move in, `tally.js` how much of the game is done. `small.js` is being two fingers high (walking, riding,
  beads, hide and seek, humming), `handwear.js` what the small hand can wear, `snaps.js` the pictures it's asked for, `dream.js` the courses
  inside your creature's dreams and `winks.js` what's collected there.
  `when.js` lessons that only count some of the time, `letters.js` letters from islands you've finished (`s.post`), `little.js` the little
  one your creature raises, from sticks in its coat to leaving home (`s.little`), `kin.js` what the grown ones do on their own islands: work, home,
  games, visits (`s.little.kin`), `wants.js` what each of them wants and the two ways to settle it, `terrain.js` the island's shape. `rings.js` the
  creature's 40 rings (`c.rings`): what earns them (only things that can be done once; a new region is one more line in `SOURCES`), what kind each
  is, and handing them over.
- `js/view/` draws it. `sculpt.js` grows bodies from blobs, `creatureView.js` holds looks and poses,
  `portrait.js` takes its picture for the save slots and the ending. `extras.js` draws everything the far islands
  added, `scenery.js` their plants, houses and props, `items.js` story items, `titanView.js` giants, `finery.js` clothes,
  `rivalView.js` the other hands, their creatures and whelks, `homeView.js` the room inside the Spire, `toys.js` the ball and old doors, `air.js` noise, painted clouds and ground patches, `helpersView.js` the advisors,
  `knotView.js` the puzzle cellar, `ownView.js` the Unmade Isle's ground and plants, `decos.js` what you can build there, `wildlings.js` who moves in,
  `handwearView.js` the small hand and what it wears, `dreamView.js` the dreams.
  `littleView.js` the little one, its egg and nest, `kinView.js` a grown one's yard and `kinThings.js` what can be in it, `keepsakes.js` what letters leave behind, `faces.js` and `mood.js` villagers' faces,
  `handView.js` the hand, `walkerView.js` the hand gone small, `island.js` the world, `models.js` and `particles.js` small shapes and sparks,
  `quick.js` two things three.js would otherwise work out again in every picture, `ringsView.js` what the rings grow into.
- `controls.js` mouse, touch and keys. `shapes.js` reads drawn miracles. `ui.js`, `panels.js` (sea chart, village, challenge,
  wardrobe, scrapbook), `bouts.js` (the fight bar, the rival's card, the strip of whelks and their news), `home.js` (going inside the Spire),
  `knots.js` (the puzzle screen: a door, the Ravel or the box of tangles), `shaper.js` (the Unmade Isle's tools and field guide), `store.js` (the save slots), `shelf.js` (how they're put away in the browser), `keeping.js` (what the player is told when saving goes wrong). `small.js` (going small), `smalltalk.js` (what giants and rivals say to somebody that size), `dream.js` (inside a dream),
  `thumb.js` (the thumb piano), `album.js` (small copies of pictures, kept in the browser one album per game).
- `little.js`, `kin.js` and `post.js` are the screens for the little one, the grown ones and the letters, `why.js` the two pictures your creature asks with, `ways.js`
  where to go for what's left in the progress list, `rings.js` the picture of its rings in the creature's panel, `news.js` the short lines of news,
  `pace.js` how a new game brings things in one at a time.
  `settings.js` and `prefs.js` are how somebody likes the game, `screen.js` fingers or a mouse, `words.js` turns every key and click into a
  gesture on a touchscreen, `jolt.js` the camera's small knocks, `sharp.js` how sharp the picture is.
- `config.js` says where this copy lives and which save server it uses. `early.js` catches clicks on the painted title, `fresh.js` offers a
  newer version, `sorry.js` is the card for when the drawing can't start or has to stop. `web/` holds the icons, the link preview and what keeps
  the game working offline. `THIRD-PARTY.txt` lists what isn't ours and its licenses.
- `audio.js` plays everything. `js/sound/` is what it plays: `band.js` the instruments, `score.js` the tunes for each island and mood, `effects.js`
  the noises. `node tools/listen.mjs` renders them to files and measures how loud they are. `helpers.js` is when Posset and Urk speak, `talk.js` is every line they say,
  `pictures.js` the small drawings in thought bubbles and on door stones.
- `cloud.js` (signing in, keeping saves the same on every device), `account.js` (its screens). `server/` is the save server: a
  Cloudflare Worker, `colossling-saves`, with its own D1 database, on the free plan. New players need an invitation:
  `node server/invite.mjs "for whom"`, and `--forgot "Player name"` lets somebody choose a new secret word. Links are noted in
  `dist/family-saves/invitations.txt`, which stays out of git along with `server/secret.json`. To deploy: `cd server`, then
  `npx wrangler deploy --secrets-file secret.json`. `server/test.mjs` tries everything against a running server; `tests/cloud.test.js` runs the real server and browser code together in memory (`tests/lib/cloudlab.js`), with no network.

## Rules worth keeping
- Only the creature's own deeds move its alignment. Yours is separate. Deeds it has been taught count about
  double, so left alone it stays fairly neutral and its looks show how it was raised.
- Learning has to be visible: what it's doing and why, which deed you're judging, what changed.
- Winning must be possible kindly, cruelly or mixed. After changing deeds, belief, growth or hunger, run
  `node tools/pace.mjs kind|cruel|mixed <species> [island]`. The bot takes 15 to 33 minutes on the first island and
  12 to 24 on the others.
- Small creature parts must go through `fuse()`. Separate meshes were the main slowdown.
- Budget: about 12 to 14 ms of graphics time a frame on the Iris Xe laptop (1902x984, December 2026; steady 60 fps with nothing else running). Frame rates
  read low whenever another game is open, so compare Windows' per-process 'GPU Engine / Running Time' counter instead.
- If you change when a body part grows in (`creatureView.js`), check that `changes.js` still describes it truthfully.
- Text sits on solid panels, never straight on the world. Contrast numbers are at the top of `css/game.css`.
- `tests/review.test.js` has one test per mistake found in review and playtesting. Add to it when a bug turns up.
- A throw needs a real flick (`controls.js`, `up`). The view sliding under a held item must never count.
- The browser's copy is the one being played. The server never blocks a game, and when two devices have both played on, the player picks.
- Saves live in localStorage under `colossling:2:here` (a signed-in player's under `colossling:2:<id>`): a record for each slot, `:0` to `:2`, and `:all` for the
  rest. Until January 2027 it was one record, `colossling:v1`; `shelf.js` collects what older copies of the game leave there and puts a note in its place. A record that
  can't be read is set aside (`:torn1`), never written over. If the save shape changes, raise `SAVE_VERSION` and convert old saves instead of dropping them.
  `tests/saves/` holds real old saves.
- Save files can come from anyone: `clean()` in `store.js` and the checks in `World.load` guard the page. Escape names in HTML.
- Never call `view.setWorld` twice on one World. Travel makes a new one: `w.sail(id)`.

## Looking at it
- `lab.html?s=owlmoth&a=-1,0,1&anim=dance` shows creatures; `lab.html?hand=1` shows the hand. `&rings=tttthh` gives them rings, a letter
  for each (t w b h s), and `&rings=t30` thirty of a kind.
- In the console, `await import('./js/playtest.js')` gives helpers that play through real mouse events
  (`fresh`, `hatch`, `cast`, `carry`, `campaign`, `skip`). It uses the third save slot unless told otherwise.
- `node tools/watch.mjs owlmoth -1` prints what a creature spends its time on.
- `node tools/egg.mjs` times the egg for somebody who never stops working a long way from the Spire.
