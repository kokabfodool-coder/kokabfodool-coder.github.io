// Robo Lab answer feedback. Hint clicks, navigation, and repeated clicks on
// an already-wrong option stay silent; experimental rounds report their result
// through a dedicated event from game-extra.js.
const dataNode = document.getElementById('game-data');
let gameId = '';
try { gameId = JSON.parse(dataNode?.textContent || '{}').id || ''; } catch {}

if (gameId === 'robo-lab') {
  const sounds = {
    correct: new Audio('/assets/sounds/games/robo-lab-correct.mp3'),
    wrong: new Audio('/assets/sounds/games/robo-lab-wrong.mp3'),
  };
  for (const sound of Object.values(sounds)) {
    sound.preload = 'auto';
    sound.volume = 0.85;
  }

  const play = state => {
    const sound = sounds[state];
    if (!sound) return;
    sound.pause();
    sound.currentTime = 0;
    sound.play().catch(() => {});
  };

  document.addEventListener('robo-lab-answer', event => play(event.detail?.state));

  const previousState = new WeakMap();
  const getOption = event => event.target instanceof Element
    ? event.target.closest('button.game-option')
    : null;

  document.addEventListener('click', event => {
    const button = getOption(event);
    if (button) previousState.set(button, button.dataset.state || '');
  }, true);

  document.addEventListener('click', event => {
    const button = getOption(event);
    if (!button) return;
    const options = button.closest('[data-options]');
    if (!options || options.dataset.roundKind !== 'quiz') return;
    const state = button.dataset.state;
    if ((state !== 'correct' && state !== 'wrong') || state === previousState.get(button)) return;
    play(state);
  });
}
