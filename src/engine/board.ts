// Board geometry and fixed rule data. No game logic here.
import type { CellKey, Coord, Team } from './types';

// Rule data is frozen so no caller (e.g. the UI) can silently change the rules at runtime.
function deepFreeze(cs: Coord[]): readonly Coord[] {
  return Object.freeze(cs.map((c) => Object.freeze(c)));
}

export const BOARD_RADIUS = 5;
export const RIFT: Coord = Object.freeze({ q: 0, r: 0 });

/** The 6 single steps, in the order given in the spec. */
export const DIRECTIONS: readonly Coord[] = deepFreeze([
  { q: 1, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
]);

/** Rule 7: the 12 Sproink jumps, in the order given in the spec. */
export const SPROINK_JUMPS: readonly Coord[] = deepFreeze([
  { q: 1, r: -3 }, { q: 2, r: -3 }, { q: 3, r: -2 }, { q: 3, r: -1 },
  { q: 2, r: 1 }, { q: 1, r: 2 }, { q: -1, r: 3 }, { q: -2, r: 3 },
  { q: -3, r: 2 }, { q: -3, r: 1 }, { q: -2, r: -1 }, { q: -1, r: -2 },
]);

/** Rule 5: the row on which a team's Nubbin becomes a Zoop. */
export const PROMOTION_ROW: Readonly<Record<Team, number>> = Object.freeze({ slime: -BOARD_RADIUS, void: BOARD_RADIUS });

export function cellKey(c: Coord): CellKey {
  return `${c.q},${c.r}`;
}

export function parseKey(k: CellKey): Coord {
  const [q, r] = k.split(',').map(Number);
  return { q: q!, r: r! };
}

export function addCoord(a: Coord, b: Coord): Coord {
  return { q: a.q + b.q, r: a.r + b.r };
}

export function isOnBoard(c: Coord): boolean {
  return (
    Number.isInteger(c.q) &&
    Number.isInteger(c.r) &&
    Math.abs(c.q) <= BOARD_RADIUS &&
    Math.abs(c.r) <= BOARD_RADIUS &&
    Math.abs(c.q + c.r) <= BOARD_RADIUS
  );
}

const ALL_CELLS: readonly Coord[] = (() => {
  const cells: Coord[] = [];
  for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r++) {
    for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q++) {
      if (isOnBoard({ q, r })) cells.push({ q, r });
    }
  }
  return cells;
})();

/** All 91 cells, row by row top (r=-5) to bottom, left to right. */
export function allCells(): Coord[] {
  return ALL_CELLS.map((c) => ({ ...c }));
}

export function hexDistance(a: Coord, b: Coord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}

/** Pixel centre of a cell for pointy-top hexes; size = centre-to-corner distance. */
export function toPixel(c: Coord, size = 1): { x: number; y: number } {
  return { x: size * Math.sqrt(3) * (c.q + c.r / 2), y: size * 1.5 * c.r };
}
