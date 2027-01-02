# Helping with Colossling

Thank you for looking. Small things are as welcome as big ones, and a good bug report is a real contribution.

## Three rules that don't bend

1. **Everything is original.** Names, characters, creatures, stories, lines, jokes, music, shapes and pictures must be your own. Nothing from
   another game, film, book, show or toy, even with small changes, and no real religion's symbols or people.
2. **Children play this.** No chat or text shared between players, no ads, no payments, no tracking, no outside links or scripts, and no new
   personal details kept about anybody.
3. **Old games must keep loading.** Somebody has been raising that creature for months.

## Setting up

You need Node 22.13 or newer.

```
npm install
npm run serve        # then open http://localhost:8784
npm run test:quick   # most of the rules
npm test             # everything, including long simulated games
npm run format       # lays the code out the same way for everybody
```

## Where things are

| You want to change | Look in |
|---|---|
| Village stories | `js/sim/tales.js` |
| What the two advisors say | `js/talk.js` |
| An island, its villages and its weather | `js/sim/isles.js`, `js/sim/perils.js` |
| How the creature learns and chooses | `js/sim/brain.js`, `js/sim/when.js`, `js/sim/creature.js` |
| How anything looks | `js/view/` |
| Screens and buttons | `js/ui.js`, `js/panels.js`, `css/game.css` |
| Music and sounds | `js/sound/` |
| Accounts and saving online (ask first) | `server/`, `js/cloud.js`, `js/store.js` |

Everything in `js/sim/` is rules only: no drawing and no page. Its state is plain data, so it can be tested without a browser.

`http://localhost:8784/lab.html?s=owlmoth&a=-1,0,1&anim=dance` shows a creature wicked, undecided and kind, side by side.

## A new village story

1. Pick a village in `js/sim/isles.js` and add your story's id to that island's `tales`.
2. Write it in `js/sim/tales.js`. Copy a short one and change everything. Each `way` is one way to settle it: `good: 1` is kind, `0` is
   in between, and `-1` is wicked. Both a kind and a wicked way must work, and the wicked ending should be funny rather than cruel.
3. If it uses a new object, draw it in `js/view/items.js` and give it a name in `js/ui.js`, or it will look like a treasure chest.
4. Run `npm run test:quick`, then play it both ways.

The writing is short, dry and warm. Somebody has a small, specific problem and is slightly unreasonable about it.

## Something to wear

1. Add it to `FINERY` in `js/sim/growth.js`: its slot, its name and how it's won.
2. Draw it in `js/view/finery.js`. Look at it on all six creatures in the lab, kind and wicked.
3. Make sure something in the game really gives it.

## A new miracle

Please open an issue first. A miracle touches about eleven files, and its shape has to be easy to draw in one line without going back over
itself, and hard to mistake for the others.

## Before you send it

- Explain what a player will notice, and include a picture if anything looks different.
- Text always sits on a solid panel, with a contrast of at least 4.5 to 1.
- Add a test when you fix a mistake, so it stays fixed.
- **Don't include anything in `docs/`.** It's the built game, and it's remade from the source when a new version goes out.
- Say so if an AI helped. That's fine, as long as you've checked the result and it's original.
- What you send goes out under the same [MIT License](LICENSE) as the rest of the game.
- One family looks after this in its spare time, so a reply may take a while.

GitHub accounts are for people aged 13 and over. If you're younger, ask a grown-up to send your idea, and leave out your name and age.
