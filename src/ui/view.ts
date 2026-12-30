// DOM rendering: maps UiState to the page. Holds no game logic; every click goes through controller.ts.
import { allCells, cellKey, RIFT, toPixel, type Coord, type Kind } from '../engine';
import {
  click,
  current,
  describeMove,
  newGame,
  pieceName,
  statusText,
  targets,
  undo,
  type UiState,
} from './controller';
import { pieceArt, pieceIcon } from './pieces';

const SIZE = 30; // hex centre-to-corner, px
const SVG_NS = 'http://www.w3.org/2000/svg';
// The art is drawn on a -13..13 grid. In Hexablorm.html's board the art scale is 1.55 at a hex size
// of 27 (cell spacing 46.8), so we keep the same ratio.
const ART_SCALE = (1.55 / 27) * SIZE;
const KINDS: readonly Kind[] = ['blorm', 'nubbin', 'zoop', 'sproink', 'oomf'];

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function hexPoints(cx: number, cy: number, size: number): string {
  // pointy-top: corners at -90°, -30°, 30°, ...
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return `${(cx + size * Math.cos(a)).toFixed(2)},${(cy + size * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

const LAYOUT = `
  <header>
    <h1>Hexablorm</h1>
    <div id="status" role="status" aria-live="polite"></div>
  </header>
  <main>
    <div class="board-wrap"><svg id="board" aria-label="Hexablorm board"></svg></div>
    <aside>
      <div class="buttons">
        <button id="undo" type="button">Undo</button>
        <button id="new" type="button">New game</button>
      </div>
      <p id="message" class="message"></p>
      <p id="quiet" class="quiet"></p>
      <section class="legend">
        <h2>Pieces</h2>
        <ul>
          <li data-kind="blorm"><b>Blorm Blorm</b>: 1 step any way. Lose it and you lose. Hold the Rift (★) for an enemy turn to win.</li>
          <li data-kind="nubbin"><b>Nubbin</b>: 1 step forward to an empty cell; captures sideways. Becomes a Zoop on the last row.</li>
          <li data-kind="zoop"><b>Zoop</b>: slides any distance in a straight line.</li>
          <li data-kind="sproink"><b>Sproink</b>: jumps to a cell 3 away, not in a straight line.</li>
          <li data-kind="oomf"><b>Oomf</b>: 1 step; pushes the piece there 1 further (off the board removes it).</li>
        </ul>
        <p class="teams"><span class="swatch slime"></span>Slime (moves first, bottom) <span class="swatch void"></span>Void (top)</p>
        <p class="keys"><span class="k move"></span>move <span class="k capture"></span>capture <span class="k push"></span>push <span class="k push-off"></span>push off board</p>
      </section>
      <section class="log">
        <h2>Moves</h2>
        <ol id="log"></ol>
      </section>
    </aside>
  </main>
  <div id="banner" class="banner" hidden></div>
`;

/** Mount the game into `root`. Returns a handle for tests. */
export function mount(root: HTMLElement, initial: UiState = newGame()) {
  root.innerHTML = LAYOUT;
  let ui = initial;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const board = $<SVGSVGElement>('#board');
  for (const kind of KINDS) {
    const li = root.querySelector(`.legend li[data-kind="${kind}"]`)!;
    const icons = document.createElement('span');
    icons.className = 'icons';
    icons.append(pieceIcon(kind, 'slime', 24), pieceIcon(kind, 'void', 24));
    li.prepend(icons);
  }

  // viewBox from the cell extents
  const pts = allCells().map((c) => toPixel(c, SIZE));
  const pad = SIZE * 1.1;
  const minX = Math.min(...pts.map((p) => p.x)) - pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const w = Math.max(...pts.map((p) => p.x)) - minX + pad;
  const h = Math.max(...pts.map((p) => p.y)) - minY + pad;
  board.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);

  const update = (next: UiState) => {
    ui = next;
    draw();
  };

  board.addEventListener('click', (e) => {
    const cell = (e.target as Element).closest('[data-cell]');
    if (!cell) return;
    const [q, r] = cell.getAttribute('data-cell')!.split(',').map(Number) as [number, number];
    update(click(ui, { q, r }));
  });
  $('#undo').addEventListener('click', () => update(undo(ui)));
  $('#new').addEventListener('click', () => update(newGame()));

  function draw() {
    const s = current(ui);
    const tgt = new Map(targets(ui).map((t) => [cellKey(t.to), t.kind]));
    const last = s.history.at(-1);
    const lastCells = new Set(last ? [cellKey(last.move.from), cellKey(last.move.to)] : []);
    const sel = ui.selected ? cellKey(ui.selected) : null;

    board.replaceChildren();
    for (const c of allCells()) {
      const k = cellKey(c);
      const { x, y } = toPixel(c, SIZE);
      const piece = s.pieces[k];
      const isRift = c.q === RIFT.q && c.r === RIFT.r;
      const shade = (((c.q - c.r) % 3) + 3) % 3;
      const classes = ['cell', `shade${shade}`];
      if (isRift) classes.push('rift');
      if (lastCells.has(k)) classes.push('last');
      if (k === sel) classes.push('selected');
      const t = tgt.get(k);
      if (t) classes.push('target', t);

      const g = svg('g', { 'data-cell': k, class: classes.join(' '), role: 'button' });
      g.setAttribute('aria-label', `${k}${piece ? ` ${piece.team} ${pieceName(piece.kind)}` : ''}${t ? ` (${t})` : ''}`);
      g.append(svg('polygon', { points: hexPoints(x, y, SIZE - 1) }));
      if (isRift && !piece) {
        const star = svg('text', { x, y: y + 1, class: 'rift-mark' });
        star.textContent = '★';
        g.append(star);
      }
      if (piece) {
        const pg = svg('g', {
          class: `piece ${piece.team} ${piece.kind}`,
          'data-piece': `${piece.team}-${piece.kind}`,
          transform: `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${ART_SCALE.toFixed(3)})`,
        });
        pg.append(pieceArt(piece.kind, piece.team));
        g.append(pg);
      }
      if (t === 'move') g.append(svg('circle', { cx: x, cy: y, r: SIZE * 0.18, class: 'dot' }));
      board.append(g);
    }

    const status = $('#status');
    status.textContent = statusText(s);
    status.className = s.status.state === 'playing' ? `turn ${s.toMove}` : 'over';

    $('#message').textContent = ui.message ?? '';
    $('#quiet').textContent = `Moves since a piece left the game: ${s.quietMoves} / 60`;
    $<HTMLButtonElement>('#undo').disabled = ui.stack.length <= 1;

    const log = $('#log');
    log.replaceChildren(
      ...s.history.map((rec, i) => {
        const li = document.createElement('li');
        li.className = rec.team;
        li.textContent = describeMove(rec, i + 1);
        return li;
      }),
    );
    log.lastElementChild?.scrollIntoView?.({ block: 'nearest' });

    const banner = $<HTMLDivElement>('#banner');
    if (s.status.state === 'playing') banner.hidden = true;
    else {
      banner.hidden = false;
      banner.className = `banner ${s.status.state === 'won' ? s.status.winner : 'draw'}`;
      banner.textContent = statusText(s);
    }
  }

  draw();
  return {
    get ui() {
      return ui;
    },
    clickCell: (c: Coord) => update(click(ui, c)),
  };
}
