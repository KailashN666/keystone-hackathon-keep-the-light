import './style.css';
import { Game } from './game/game.js';

// Working title. Rename the game here and nowhere else in the code.
const TITLE = 'Keep the Light';

document.title = TITLE;

const app = document.querySelector('#app');

try {
  const game = new Game(app, TITLE);
  game.start();
} catch (err) {
  const note = document.createElement('p');
  note.className = 'tagline';
  note.style.padding = '2rem';
  note.textContent = 'Keep the Light needs WebGL. Please try another browser.';
  app.replaceChildren(note);
  throw err;
}
