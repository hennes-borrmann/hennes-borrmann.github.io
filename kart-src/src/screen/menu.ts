// Hauptmenü: Fahrerkarte (Bild mit angelegten Teilen, Stufe, Titel, XP), die Kacheln für Heft und Garage und die Leiste,
// in der beide aufgehen. Die Rechnung steckt in progress/progress.ts, die Teile in progress/cosmetics.ts; hier wird nur
// gezeigt und angelegt.

import { CHARACTERS } from '../game/sim';
import type { PlayerLook } from '../net/protocol';
import { CATALOG, SLOT_NAMES, cosmetic, titleText, type SlotKind } from '../progress/cosmetics';
import { ACHIEVEMENTS, CURRENT_ISSUE, ISSUE_DONE_TITLE, LEVEL_REWARDS, XP_CUP, XP_FINISH, XP_FIRST_TODAY, XP_PER_BEATEN, XP_SPECIAL, XP_WIN, sourceOf, type Progress } from '../progress/progress';
import { flagDataUrl, plateDataUrl } from '../render/cosmetics3d';
import { $, h } from '../util/dom';
import { playerColor } from '../util/players';

/** Platz, in dessen Lackfarbe das Menü den eigenen Fahrer zeigt (in der Lobby gilt dann die Farbe des Platzes). */
const PREVIEW_SLOT = 0;
const KINDS: SlotKind[] = ['hat', 'flag', 'decal', 'title'];

export interface MenuHost {
  /** Bild einer Figur (wie in der Lobby, mit Aussehen; full = ganzes Kart). */
  face(character: number, slot: number, cls: string, render: boolean, px: number, look: PlayerLook | null, full?: boolean): HTMLImageElement;
  /** Gewählte Figur (−1 = noch keine). */
  character(): number;
  /** Ein Teil wurde angelegt (Lobby und Szene nachziehen). */
  lookChanged(): void;
  click(kind: 'click' | 'back'): void;
}

export type MenuPage = 'play' | 'heft' | 'garage';

export class HomeMenu {
  private page: MenuPage = 'play';
  private tab: SlotKind = 'hat';

  constructor(
    private readonly progress: Progress,
    private readonly host: MenuHost,
  ) {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.home-tabs button')) {
      btn.addEventListener('click', () => this.open(btn.dataset.page as MenuPage));
    }
    $('btn-driver-pic').addEventListener('click', () => this.open('garage'));
    $('tile-heft').addEventListener('click', () => this.open('heft'));
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.page !== 'play' && document.getElementById('app')?.dataset.view === 'home') this.close();
    });
  }

  private charNow(): number {
    const c = this.host.character();
    return c >= 0 && c < CHARACTERS.length ? c : 0;
  }

  /** Fahrerkarte und Kacheln neu zeichnen. */
  render(): void {
    const look = this.progress.look();
    const lv = this.progress.level();
    const pg = this.progress.page();
    // Bild des eigenen Fahrers (ganzes Kart, mit Hut usw.)
    const pic = $('btn-driver-pic');
    const old = pic.querySelector('img');
    const key = `${this.charNow()}:${JSON.stringify(look)}`;
    if (!old || old.dataset.key !== key) {
      const img = this.host.face(this.charNow(), PREVIEW_SLOT, 'player-face', true, 640, look, true);
      img.id = 'home-face';
      img.dataset.key = key;
      img.alt = CHARACTERS[this.charNow()]?.name ?? '';
      if (old) old.replaceWith(img);
      else pic.append(img);
    }
    $('home-level').textContent = `Stufe ${lv.level}`;
    $('home-title').textContent = titleText(look) ? `· ${titleText(look)}` : '';
    $('home-xp-fill').style.transform = `scaleX(${(lv.into / lv.need).toFixed(3)})`;
    $('home-xp-text').textContent = `${lv.into} / ${lv.need} XP bis Stufe ${lv.level + 1}`;

    const total = CURRENT_ISSUE.pages.length;
    $('heft-eyebrow').textContent = `Das Heft · ${CURRENT_ISSUE.name}`;
    $('heft-title').textContent = CURRENT_ISSUE.theme;
    $('heft-meta').textContent = pg.done ? `Alle ${total} Seiten geschafft` : `Seite ${pg.page + 1} von ${total}`;
    $('heft-fill').style.transform = `scaleX(${(pg.done ? 1 : (pg.page + pg.into / pg.need) / total).toFixed(3)})`;
    const next = pg.done ? null : CURRENT_ISSUE.pages[pg.page];
    const nc = next ? cosmetic(next[0], next[1]) : null;
    $('heft-next').textContent = nc ? `Als Nächstes: ${nc.name} (${SLOT_NAMES[nc.kind]}) · noch ${pg.need - pg.into} XP` : '';

    let have = 0;
    let all = 0;
    for (const kind of KINDS) for (const c of CATALOG[kind]) {
      all++;
      if (this.progress.has(kind, c.id)) have++;
    }
    $('garage-meta').textContent = `${have} von ${all} Teilen freigefahren`;
    const fresh = this.progress.newCount();
    const badge = $('garage-new');
    badge.hidden = fresh === 0;
    badge.textContent = String(fresh);
    badge.title = fresh === 1 ? '1 neues Teil' : `${fresh} neue Teile`;

    if (this.page === 'garage') this.renderGarage();
    else if (this.page === 'heft') this.renderHeft();
  }

  // --- Seiten --------------------------------------------------------------------------------------------------------

  /** Reiter wechseln: Spielen, Heft oder Garage. */
  open(page: MenuPage): void {
    if (page === this.page) return;
    this.host.click(page === 'play' ? 'back' : 'click');
    if (this.page === 'garage') this.progress.markSeen(this.tab);
    this.page = page;
    const view = document.querySelector<HTMLElement>('.view-home');
    if (view) {
      view.dataset.page = page;
      view.scrollTop = 0;
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.home-tabs button')) btn.setAttribute('aria-selected', String(btn.dataset.page === page));
    if (page === 'garage') this.renderGarage();
    else if (page === 'heft') this.renderHeft();
    else this.render();
  }

  close(): void {
    this.open('play');
  }

  get isOpen(): boolean {
    return this.page !== 'play';
  }

  // --- Garage -------------------------------------------------------------------------------------------------------

  private renderGarage(): void {
    const look = this.progress.look();
    const char = this.charNow();
    // Links der Fahrer auf seinem Podest, rechts die Teile.
    const preview = h(
      'div',
      { class: 'stage garage-stage' },
      h(
        'div',
        { class: 'player player-me' },
        h('div', { class: 'player-head' }, h('span', { class: 'player-id-name' }, h('span', { class: 'player-n', text: CHARACTERS[char]?.name ?? '' })), h('span', { class: 'player-title' }, h('b', { text: `Stufe ${look.level}` }), titleText(look) ? ` · ${titleText(look)}` : '')),
        h('div', { class: 'player-pic' }, this.host.face(char, PREVIEW_SLOT, 'player-face', true, 640, look, true)),
        h('div', { class: 'podium', 'aria-hidden': 'true' }),
        h('div', { class: 'player-foot' }, h('span', { class: 'player-fig', text: 'Nur fürs Auge – am Fahren ändert nichts davon etwas.' })),
      ),
    );
    const tabs = h(
      'div',
      { class: 'seg-tabs', role: 'tablist' },
      ...KINDS.map((kind) => {
        const fresh = CATALOG[kind].some((c) => this.progress.isNew(kind, c.id));
        const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(kind === this.tab) }, SLOT_NAMES[kind], fresh ? h('i', { 'aria-label': 'neu' }) : null);
        b.addEventListener('click', () => {
          if (kind === this.tab) return;
          this.progress.markSeen(this.tab);
          this.tab = kind;
          this.host.click('click');
          this.renderGarage();
        });
        return b;
      }),
    );
    const grid = h('div', { class: 'item-grid' });
    const on = this.progress.equipped(this.tab);
    // „Keins“ zuerst
    grid.append(this.itemCard(this.tab, 0, 'Ohne', on === 0, true, false, 0, 0));
    CATALOG[this.tab].forEach((c, i) => {
      const has = this.progress.has(this.tab, c.id);
      grid.append(this.itemCard(this.tab, c.id, c.name, on === c.id, has, this.progress.isNew(this.tab, c.id), c.tier, i + 1, has ? c.text : sourceOf(this.tab, c.id)));
    });
    const head = h('header', { class: 'sub-head' }, h('p', { class: 'eyebrow', text: 'Garage' }), h('h2', { text: 'Dein Fahrer' }));
    $('page-garage').replaceChildren(h('div', { class: 'garage-layout' }, preview, h('div', { class: 'garage-items' }, head, tabs, grid)));
  }

  private itemCard(kind: SlotKind, id: number, name: string, on: boolean, has: boolean, fresh: boolean, tier: number, i: number, text = ''): HTMLElement {
    const thumb = h('span', { class: `item-thumb item-thumb-${id === 0 ? 'none' : kind === 'hat' ? 'hat' : kind === 'flag' ? 'flag' : kind === 'decal' ? 'plate' : 'title'}` });
    const look = this.progress.look();
    if (id === 0) thumb.append(h('span', { class: 'item-thumb-none', text: 'ohne' }));
    else if (kind === 'hat') thumb.append(this.host.face(this.charNow(), PREVIEW_SLOT, 'item-face', true, 192, { ...look, hat: id }));
    else if (kind === 'flag') thumb.append(h('img', { src: flagDataUrl(id), alt: '' }));
    else if (kind === 'decal') thumb.append(h('img', { src: plateDataUrl(id, id === 2 ? String(look.level) : '1', playerColor(PREVIEW_SLOT)), alt: '' }));
    else thumb.append(h('span', { class: 'item-thumb-title', text: name }));
    const btn = h(
      'button',
      { type: 'button', class: `item${on ? ' is-on' : ''}${has ? '' : ' is-locked'}`, 'data-tier': tier, style: `--i:${i}`, 'aria-pressed': String(on) },
      thumb,
      h('span', { class: 'item-name', text: name }),
      h('span', { class: 'item-state', text: on ? 'angelegt' : has ? (text || 'anlegen') : `🔒 ${text}` }),
      fresh ? h('span', { class: 'item-new', text: 'neu' }) : null,
    );
    btn.disabled = !has;
    btn.title = text;
    btn.addEventListener('click', () => {
      if (!has) return;
      this.host.click('click');
      this.progress.equip(kind, id);
      this.host.lookChanged();
      this.renderGarage();
      this.render();
    });
    return btn;
  }

  // --- Heft ---------------------------------------------------------------------------------------------------------

  private renderHeft(): void {
    const issue = CURRENT_ISSUE;
    const pg = this.progress.page();
    const total = issue.pages.length;
    const head = h(
      'div',
      { class: 'heft-head' },
      h('header', { class: 'sub-head' }, h('p', { class: 'eyebrow', text: `Das Heft · ${issue.name}` }), h('h2', { text: issue.theme })),
      h('p', { class: 'heft-theme', text: `${total} Seiten, jede mit einem Teil für die Garage. Jedes Rennen bringt XP; alle ${issue.perPage} XP ist eine Seite geschafft. Die Ausgabe läuft nicht ab.` }),
      h('div', { class: 'heft-progress' }, h('strong', { text: pg.done ? 'Komplett!' : `Seite ${pg.page + 1} von ${total}` }), h('span', { text: pg.done ? '' : `${pg.into} / ${pg.need} XP` })),
      h('span', { class: 'tile-bar' }, (() => {
        const b = h('b');
        requestAnimationFrame(() => requestAnimationFrame(() => (b.style.transform = `scaleX(${(pg.done ? 1 : (pg.page + pg.into / pg.need) / total).toFixed(3)})`)));
        return b;
      })()),
    );
    const nextReward = pg.done ? null : issue.pages[pg.page];
    const nc = nextReward ? cosmetic(nextReward[0], nextReward[1]) : null;
    const next = nc
      ? h('div', { class: 'heft-next' }, h('span', { class: 'heft-next-num', text: String(pg.page + 1) }), h('div', {}, h('strong', { text: `Als Nächstes: ${nc.name}` }), h('span', { text: `${SLOT_NAMES[nc.kind]} · ${nc.text}` })))
      : null;
    const pages = h(
      'ol',
      { class: 'pages' },
      ...issue.pages.map(([kind, id], i) => {
        const c = cosmetic(kind, id);
        const state = i < pg.page ? 'is-done' : i === pg.page ? 'is-next' : 'is-locked';
        return h('li', { class: `page ${state}`, 'data-tier': c?.tier ?? 0, style: `--i:${i}` }, h('span', { class: 'page-num', text: String(i + 1) }), h('span', { class: 'page-name', text: c?.name ?? '' }), h('span', { class: 'page-kind', text: SLOT_NAMES[kind] }));
      }),
    );
    const lvl = this.progress.level().level;
    const stats = this.progress.stats;
    const rewards = h(
      'div',
      { class: 'heft-extra' },
      h('h3', { text: 'Fahrerstufe und Erfolge' }),
      h(
        'ul',
        { class: 'reward-list' },
        ...LEVEL_REWARDS.filter(([at]) => at > 1).map(([at, kind, id]) => h('li', { class: lvl >= at ? 'is-done' : '' }, `${cosmetic(kind, id)?.name ?? ''} (${SLOT_NAMES[kind]})`, h('span', { text: lvl >= at ? 'freigefahren' : `Stufe ${at}` }))),
        ...ACHIEVEMENTS.map((a) => h('li', { class: a.test(stats) ? 'is-done' : '' }, `${cosmetic('title', a.title)?.name ?? ''} (Titel)`, h('span', { text: a.test(stats) ? 'freigefahren' : a.label }))),
        h('li', { class: pg.done ? 'is-done' : '' }, `${cosmetic(ISSUE_DONE_TITLE[0], ISSUE_DONE_TITLE[1])?.name ?? ''} (Titel)`, h('span', { text: pg.done ? 'freigefahren' : 'Heft komplett' })),
      ),
      h(
        'p',
        { class: 'heft-rules', text: `XP je Rennen: ${XP_FINISH} fürs Ankommen, ${XP_PER_BEATEN} je Kart hinter dir, ${XP_WIN} für den Sieg, ${XP_SPECIAL} in der Spezialrunde, ${XP_FIRST_TODAY} fürs erste Rennen des Tages; Turnierende ${XP_CUP[1]} für den Sieg, ${XP_CUP[2]} für Platz 2, sonst ${XP_CUP[3]}. Der Fortschritt steht nur auf diesem Gerät.` },
      ),
    );
    const body = $('page-heft');
    const wrap = h('div', { class: 'heft-layout' }, head);
    if (next) wrap.append(next);
    wrap.append(pages, rewards);
    body.replaceChildren(wrap);
  }
}
