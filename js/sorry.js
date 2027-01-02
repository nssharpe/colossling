// What to say when there's no picture: this computer can't draw the game, or the drawing stopped part way through.
// It can't count on anything else having started, so it makes its own card.
let card = null;
export function sorry(title, text, again) {
  if (!card) {
    card = document.createElement('div');
    card.id = 'sorry';
    card.setAttribute('role', 'alert');
    document.body.append(card);
  }
  card.innerHTML = `<div class="card"><h1></h1><p class="lead"></p><button class="big go">Reload the page</button></div>`;
  card.querySelector('h1').textContent = title;
  card.querySelector('p').textContent = text;
  const b = card.querySelector('button');
  b.hidden = !again;
  b.onclick = () => location.reload();
  if (again) b.focus();
}
export function allGood() {
  card?.remove();
  card = null;
}
export const noPicture = () =>
  sorry(
    'Colossling can’t draw on this computer',
    'It needs something called WebGL 2, and this browser doesn’t have it, or has it turned off. Try Chrome, Edge or Firefox, or a different computer. Your saved games are safe.',
  );
export const wentWrong = () =>
  sorry(
    'Something has gone wrong',
    'That’s our mistake, not yours. Your last save is safe. Reload the page to carry on from there.',
    true,
  );
// The graphics can stop if the computer runs short of memory or its drivers restart. Often they come back by themselves in a moment.
export function watchPicture(canvas, game) {
  let wait;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    game.still = true;
    if (game.playing) game.save(true);
    wait = setTimeout(
      () =>
        sorry(
          'The picture has stopped',
          game.playing && !game.warned
            ? 'This computer’s graphics gave up for a moment. Your game is saved. Reload the page to carry on.'
            : 'This computer’s graphics gave up for a moment. Reload the page to carry on.',
          true,
        ),
      1500,
    );
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(wait);
    allGood();
    game.still = false;
  });
}
