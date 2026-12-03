// Aufruf (im Ordner kart-editor): npx esbuild vorlagen-erzeugen.ts --bundle --platform=node --format=esm --outfile=/tmp/v.mjs && node /tmp/v.mjs > /tmp/v.json
// Danach /tmp/v.json als window.VORLAGEN in vorlagen.js eintragen.
import { TRACK_DEFS, RELEASED_TRACKS } from '../kart-src/src/game/tracks';
const r = (v:number)=>Math.round(v*100)/100;
const out = TRACK_DEFS.slice(0, RELEASED_TRACKS).map((d:any)=>{
  const s = d.scale ?? 1;
  const P = (p:number[]) => [r(p[0]*s), r(p[1]*s), r(p[2]??0)];
  return { id:d.id, name:d.name, theme:d.theme, blurb:d.blurb, twist:d.twist, roadHalf:d.roadHalf, shoulder:d.shoulder, startAt:d.startAt, laps:d.laps, surface:d.surface,
    points:d.points.map(P),
    branches:(d.branches??[]).map((b:any)=>({from:b.from,to:b.to,points:b.points.map(P),shortcut:b.shortcut, roadHalf:b.roadHalf})),
    pads:d.pads, boxRows:d.boxRows, ramps:d.ramps, bumps:d.bumps, tunnels:d.tunnels, decks:d.decks, surfaces:d.surfaces, open:d.open, banks:d.banks, widths:d.widths };
});
console.log(JSON.stringify(out));
