# Colossling

**You are a giant hand over a scatter of small islands. Raise something enormous.**

![A smiling, mossy creature beside a village, with the player's giant hand above it](web/card.jpg)

Colossling is a free god game that runs in a web browser. You raise one creature. It learns from what you praise, what you scold
and what it sees you do, and its own deeds make it kind or wicked. Its coat, face and posture change to match. Along the way there are
seven islands to win over, giants to calm or wrestle, puzzles under old doors, and a small empty island to shape yourself.
Islands you've finished write you letters about what you did there. And one day there's an egg.

It's made in the spirit of old god games, and everything in it is original.

## Play

**[Play it in your browser](https://nssharpe.github.io/colossling/).** There's nothing to install and no account to make. Your game saves by
itself in that browser, and "Save to a file" on the title screen makes a copy you can keep or move to another computer.
A laptop or a tablet works best.

There are no ads, no payments and no tracking. Nothing you type is shown to other players.

## Run your own copy

You need [Node](https://nodejs.org) 22.13 or newer.

```
npm install
npm run serve
```

Then open http://localhost:8784.

- `npm run test:quick` checks most of the rules. `npm test` checks everything, and takes much longer.
- `npm run build` makes `dist/Colossling.html`, one file that opens with a double-click.

To put your own copy online, change `js/config.js` first. It says where your copy lives and which save server it uses. Leave the save server
empty and the game keeps its saves in the browser.

## Help make it

New village stories, things to wear, fixes and drawings are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), which has a recipe for each.

It began as a game for two children, and children play it. Please keep that in mind in everything you add and everything you write here.

## Credits

The game uses [three.js](https://threejs.org) and two fonts, each under its own license: see [THIRD-PARTY.txt](THIRD-PARTY.txt).
Much of the code was written with Claude, an AI model made by Anthropic.

## License

Colossling is under the [MIT License](LICENSE): use it, change it and share it, as long as the license and the copyright line stay with it.
three.js and the fonts keep their own licenses.
