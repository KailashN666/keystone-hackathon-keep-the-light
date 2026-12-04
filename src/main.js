import './style.css';

// Working title. Rename the game here and nowhere else in the code.
const TITLE = 'Keep the Light';

document.title = TITLE;

const app = document.querySelector('#app');

const splash = document.createElement('main');
splash.className = 'splash';

const heading = document.createElement('h1');
heading.className = 'title';
heading.textContent = TITLE;

const status = document.createElement('p');
status.className = 'status';
status.textContent = 'loading';

splash.append(heading, status);
app.replaceChildren(splash);
