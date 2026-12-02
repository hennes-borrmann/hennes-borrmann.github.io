// Einstieg für den Bildschirm (iPad/Desktop).

import '../styles/screen.css';
import '../styles/game.css';
import '../styles/lobby.css';
import '../styles/special.css';
import '../styles/home.css';
import { App } from './app';

const app = new App();
void app.boot();
