import { describe, expect, it } from 'vitest';
import { createState, initialState, legalMoves, parseKey } from '../src/engine';
import { at, count } from './helpers';

describe('initial position', () => {
  const s = initialState();

  it('Slime moves first, game is on, no history', () => {
    expect(s.toMove).toBe('slime');
    expect(s.status).toEqual({ state: 'playing' });
    expect(s.quietMoves).toBe(0);
    expect(s.history).toEqual([]);
  });

  it('13 aliens per team with the right mix', () => {
    for (const team of ['slime', 'void'] as const) {
      expect(count(s, team)).toBe(13);
      expect(count(s, team, 'blorm')).toBe(1);
      expect(count(s, team, 'nubbin')).toBe(7);
      expect(count(s, team, 'zoop')).toBe(2);
      expect(count(s, team, 'sproink')).toBe(2);
      expect(count(s, team, 'oomf')).toBe(1);
    }
    expect(count(s)).toBe(26);
  });

  it('Slime pieces are on the spec coordinates', () => {
    expect(at(s, -3, 5)).toEqual({ team: 'slime', kind: 'blorm' });
    expect(at(s, -5, 5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(at(s, 0, 5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(at(s, -4, 5)).toEqual({ team: 'slime', kind: 'sproink' });
    expect(at(s, -1, 5)).toEqual({ team: 'slime', kind: 'sproink' });
    expect(at(s, -2, 5)).toEqual({ team: 'slime', kind: 'oomf' });
    for (const q of [-5, -4, -3, -2, -1, 0, 1]) {
      expect(at(s, q, 4)).toEqual({ team: 'slime', kind: 'nubbin' });
    }
  });

  it('Void pieces are on the spec coordinates', () => {
    expect(at(s, 3, -5)).toEqual({ team: 'void', kind: 'blorm' });
    expect(at(s, 0, -5)).toEqual({ team: 'void', kind: 'zoop' });
    expect(at(s, 5, -5)).toEqual({ team: 'void', kind: 'zoop' });
    expect(at(s, 1, -5)).toEqual({ team: 'void', kind: 'sproink' });
    expect(at(s, 4, -5)).toEqual({ team: 'void', kind: 'sproink' });
    expect(at(s, 2, -5)).toEqual({ team: 'void', kind: 'oomf' });
    for (const q of [-1, 0, 1, 2, 3, 4, 5]) {
      expect(at(s, q, -4)).toEqual({ team: 'void', kind: 'nubbin' });
    }
  });

  it('Void is Slime rotated 180 degrees: (q,r) -> (-q,-r)', () => {
    for (const [k, p] of Object.entries(s.pieces)) {
      const { q, r } = parseKey(k);
      const mirror = at(s, -q, -r);
      expect(mirror?.kind).toBe(p.kind);
      expect(mirror?.team).not.toBe(p.team);
    }
  });

  it('Slime has exactly 24 opening moves (14 Nubbin, 2 Oomf pushes, 8 Sproink, 0 others)', () => {
    // Hand-derived: Zoops & Blorm are boxed in; Oomf can push the Nubbins at
    // (-2,4) and (-1,4) forward; each Sproink has 4 on-board empty targets.
    expect(legalMoves(s)).toHaveLength(24);
  });

  it('by symmetry Void would also have 24 opening moves', () => {
    const v = createState({
      pieces: Object.entries(s.pieces).map(([k, p]) => ({ ...parseKey(k), ...p })),
      toMove: 'void',
    });
    expect(legalMoves(v)).toHaveLength(24);
  });
});

describe('createState', () => {
  it('rejects off-board pieces', () => {
    expect(() =>
      createState({ pieces: [{ team: 'slime', kind: 'blorm', q: 6, r: 0 }] }),
    ).toThrow();
  });

  it('rejects two pieces on one cell', () => {
    expect(() =>
      createState({
        pieces: [
          { team: 'slime', kind: 'blorm', q: 0, r: 0 },
          { team: 'void', kind: 'blorm', q: 0, r: 0 },
        ],
      }),
    ).toThrow();
  });

  it('defaults to Slime to move, quietMoves 0, playing', () => {
    const s = createState({ pieces: [{ team: 'slime', kind: 'blorm', q: 0, r: 2 }] });
    expect(s.toMove).toBe('slime');
    expect(s.quietMoves).toBe(0);
    expect(s.status.state).toBe('playing');
  });
});
