// Rechenzeit des Autopiloten nach der Bildrate (autoBudget.ts): flüssig → langsam mehr, zäh → gleich weniger.

import { describe, expect, it } from 'vitest';
import { AutoBudget } from '../../src/game/autoBudget';

describe('Rechenzeit des Autopiloten', () => {
  it('steigt bei flüssigem Bild langsam bis 8 ms, fällt bei Rucklern rasch (nie unter 3 ms), ändert sich ohne Autopilot nicht', () => {
    const b = new AutoBudget();
    expect(b.ms).toBe(3);
    for (let i = 0; i < 60; i++) b.frame(16.7, false);
    expect(b.ms).toBe(3);
    for (let i = 0; i < 120; i++) b.frame(16.7, true);
    expect(b.ms).toBeGreaterThan(5);
    for (let i = 0; i < 400; i++) b.frame(16.7, true);
    expect(b.ms).toBeCloseTo(8, 5);
    // Ruckler: ein paar zähe Bilder – schnell zurück.
    for (let i = 0; i < 6; i++) b.frame(33, true);
    expect(b.ms).toBeLessThan(4);
    for (let i = 0; i < 100; i++) b.frame(40, true);
    expect(b.ms).toBe(3);
  });

  it('120-Hz-Bildschirm: misst an dessen Bildabstand', () => {
    const b = new AutoBudget();
    for (let i = 0; i < 300; i++) b.frame(8.3, true);
    expect(b.ms).toBeCloseTo(8, 5);
    // Jedes zweite Bild doppelt so lang (der Tick mit der Suche passt nicht mehr hinein): zurücknehmen.
    for (let i = 0; i < 40; i++) b.frame(i % 2 ? 16.6 : 8.3, true);
    expect(b.ms).toBe(3);
  });
});
