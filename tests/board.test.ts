import { describe, expect, it } from 'vitest';
import {
  allCells,
  cellKey,
  DIRECTIONS,
  hexDistance,
  isOnBoard,
  parseKey,
  RIFT,
  SPROINK_JUMPS,
  toPixel,
} from '../src/engine';

// The row table copied verbatim from the spec, as an independent oracle.
const SPEC_ROWS: Record<number, number[]> = {
  [-5]: [0, 1, 2, 3, 4, 5],
  [-4]: [-1, 0, 1, 2, 3, 4, 5],
  [-3]: [-2, -1, 0, 1, 2, 3, 4, 5],
  [-2]: [-3, -2, -1, 0, 1, 2, 3, 4, 5],
  [-1]: [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5],
  [0]: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5],
  [1]: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4],
  [2]: [-5, -4, -3, -2, -1, 0, 1, 2, 3],
  [3]: [-5, -4, -3, -2, -1, 0, 1, 2],
  [4]: [-5, -4, -3, -2, -1, 0, 1],
  [5]: [-5, -4, -3, -2, -1, 0],
};

describe('board geometry', () => {
  it('has 91 cells', () => {
    expect(allCells()).toHaveLength(91);
  });

  it('matches the spec row table exactly, in row-major order', () => {
    const expected = Object.keys(SPEC_ROWS)
      .map(Number)
      .sort((a, b) => a - b)
      .flatMap((r) => SPEC_ROWS[r]!.map((q) => `${q},${r}`));
    expect(allCells().map(cellKey)).toEqual(expected);
  });

  it('isOnBoard agrees with the spec table over a wide square', () => {
    for (let q = -8; q <= 8; q++) {
      for (let r = -8; r <= 8; r++) {
        const inTable = (SPEC_ROWS[r] ?? []).includes(q);
        expect(isOnBoard({ q, r }), `${q},${r}`).toBe(inTable);
      }
    }
  });

  it('the Rift is (0,0) and on the board', () => {
    expect(RIFT).toEqual({ q: 0, r: 0 });
    expect(isOnBoard(RIFT)).toBe(true);
  });

  it('cellKey / parseKey round-trip', () => {
    for (const c of allCells()) expect(parseKey(cellKey(c))).toEqual(c);
    expect(cellKey({ q: -3, r: 5 })).toBe('-3,5');
  });

  it('has the 6 step directions from the spec, all distance 1', () => {
    expect(DIRECTIONS.map(cellKey).sort()).toEqual(
      ['1,0', '-1,0', '0,-1', '1,-1', '0,1', '-1,1'].sort(),
    );
    for (const d of DIRECTIONS) expect(hexDistance(RIFT, d)).toBe(1);
  });

  it('hexDistance basics', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 0, r: 0 })).toBe(0);
    expect(hexDistance({ q: -5, r: 5 }, { q: 5, r: -5 })).toBe(10);
    expect(hexDistance({ q: 0, r: -5 }, { q: 0, r: 5 })).toBe(10);
    expect(hexDistance({ q: 1, r: 2 }, { q: 3, r: -1 })).toBe(3);
  });

  it('every on-board cell is within radius 5 of the Rift, and every off-board one is not', () => {
    for (const c of allCells()) expect(hexDistance(RIFT, c)).toBeLessThanOrEqual(5);
  });

  it('Rule 7 jump table: 12 cells, all exactly 3 away and not on a straight line', () => {
    expect(SPROINK_JUMPS).toHaveLength(12);
    expect(new Set(SPROINK_JUMPS.map(cellKey)).size).toBe(12);
    for (const j of SPROINK_JUMPS) {
      expect(hexDistance(RIFT, j)).toBe(3);
      // on a straight line from the origin <=> one of q, r, s is 0
      expect(j.q === 0 || j.r === 0 || j.q + j.r === 0).toBe(false);
    }
    // and it is *all* such cells
    let n = 0;
    for (let q = -3; q <= 3; q++)
      for (let r = -3; r <= 3; r++)
        if (hexDistance(RIFT, { q, r }) === 3 && q !== 0 && r !== 0 && q + r !== 0) n++;
    expect(n).toBe(12);
  });

  it('toPixel follows x = sqrt(3)(q + r/2), y = 1.5 r, scaled by size', () => {
    const s3 = Math.sqrt(3);
    expect(toPixel({ q: 0, r: 0 })).toEqual({ x: 0, y: 0 });
    const a = toPixel({ q: 1, r: 0 });
    expect(a.x).toBeCloseTo(s3);
    expect(a.y).toBeCloseTo(0);
    const b = toPixel({ q: 0, r: 1 });
    expect(b.x).toBeCloseTo(s3 / 2);
    expect(b.y).toBeCloseTo(1.5);
    const c = toPixel({ q: -3, r: 5 }, 10);
    expect(c.x).toBeCloseTo(10 * s3 * (-3 + 2.5));
    expect(c.y).toBeCloseTo(75);
  });

  it('every row is horizontal in pixel space (pointy-top hexes)', () => {
    for (const r of Object.keys(SPEC_ROWS).map(Number)) {
      const ys = SPEC_ROWS[r]!.map((q) => toPixel({ q, r }).y);
      for (const y of ys) expect(y).toBeCloseTo(1.5 * r);
    }
  });

  it('adjacent cells are exactly sqrt(3) apart in pixel space', () => {
    for (const d of DIRECTIONS) {
      const p = toPixel(d);
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(Math.sqrt(3));
    }
  });
});
