// Die Strecken des Spiels als reine Beschreibungen (siehe TrackDef in track.ts);
// jede steht in ihrer eigenen Datei unter tracks/.
// Alle Angaben "at/von/bis" sind Stützpunkt-Einheiten: 12.5 = halb zwischen
// Stützpunkt 12 und 13.

import type { TrackDef } from './track';
import { EIS } from './tracks/eis';
import { GLUT } from './tracks/glut';
import { HAFEN } from './tracks/hafen';
import { KLIPPE } from './tracks/klippe';
import { MOND } from './tracks/mond';
import { NACHT } from './tracks/nacht';
import { RIFF } from './tracks/riff';
import { FLUSS } from './tracks/fluss';
import { KAMM } from './tracks/kamm';
import { RUINE } from './tracks/ruine';
import { SPIEGEL } from './tracks/spiegel';
import { VULKAN } from './tracks/vulkan';
import { WERKSHOF } from './tracks/werkshof';
import { WUESTE } from './tracks/wueste';
import { MAGNET } from './tracks/magnet';
import { RUMMEL } from './tracks/rummel';
import { ZIMMER } from './tracks/zimmer';
import { WOLKEN } from './tracks/wolken';
import { GIPFEL } from './tracks/gipfel';
import { NEON } from './tracks/neon';
import { TALSPERRE } from './tracks/talsperre';
import { KRISTALL } from './tracks/kristall';
import { BAUM } from './tracks/baum';
import { DAECHER } from './tracks/daecher';
import { RAMPE } from './tracks/rampe';
import { KIPPBRETT } from './tracks/kippbrett';
import { ORGEL } from './tracks/orgel';
import { SEIFE } from './tracks/seife';
import { UHRTURM } from './tracks/uhrturm';
import { FLIPPER } from './tracks/flipper';
import { ZIRKUS } from './tracks/zirkus';
import { KRATER } from './tracks/krater';
import { LINDNER } from './tracks/lindner';
import { AUFAB } from './tracks/aufab';

export const TRACK_DEFS: TrackDef[] = [WERKSHOF, KLIPPE, GLUT, NACHT, WOLKEN, RIFF, EIS, MOND, HAFEN, VULKAN, RUINE, KAMM, FLUSS, SPIEGEL, WUESTE, ZIMMER, RUMMEL, GIPFEL, NEON, TALSPERRE, KRISTALL, BAUM, DAECHER, RAMPE, KIPPBRETT, ZIRKUS, ORGEL, SEIFE, UHRTURM, FLIPPER, KRATER, LINDNER, HOELLE, AUFAB, SCHANZE, MAGNET];
import { HOELLE } from './tracks/hoelle';
import { SCHANZE } from './tracks/schanze';

/**
 * So viele Strecken (von vorn gezählt) stehen in der Lobby zur Wahl. Was dahinter steht, ist nicht im Spiel – zu
 * erreichen nur mit dem Test-Schalter ?alle=1. Zurzeit: das Magnetwerk (aus dem Spiel genommen).
 */
export const RELEASED_TRACKS = 35;
