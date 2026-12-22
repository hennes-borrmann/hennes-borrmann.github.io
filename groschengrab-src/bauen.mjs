/* Setzt groschengrab/index.html aus den Modulen in diesem Ordner zusammen.
   Aufruf: node groschengrab-src/bauen.mjs        (--pruefen: nur vergleichen, nichts schreiben) */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const hier = dirname(fileURLToPath(import.meta.url)), lies = f => readFileSync(join(hier, f), 'utf8');
export const MODULE = ['data', 'mold', 'models', 'models2', 'models3', 'people', 'town', 'land', 'sim', 'render', 'audio', 'net', 'rang', 'ui', 'blaetter', 'fenster', 'spiele', 'main'];
const html = lies('kopf.html').replace('/*STIL*/', () => lies('stil.css')) + MODULE.map(m => '<script>\n' + lies(m + '.js') + '</script>\n').join('') + '</body>\n</html>\n';
const ziel = join(hier, '..', 'groschengrab', 'index.html');
if (process.argv.includes('--pruefen')) { const ok = readFileSync(ziel, 'utf8') === html; console.log(ok ? 'index.html ist aktuell' : 'index.html ist veraltet, bitte neu bauen'); process.exit(ok ? 0 : 1); }
writeFileSync(ziel, html); console.log('groschengrab/index.html', (html.length / 1024).toFixed(0) + ' KB');
