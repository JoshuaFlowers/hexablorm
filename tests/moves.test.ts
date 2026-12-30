// Rules 1-8: turns and how each alien moves.
// Default Blorm Blorms sit at (-5,5) [Slime] and (5,-5) [Void] unless noted.
import { describe, expect, it } from 'vitest';
import {
  applyMove,
  checkMove,
  cellKey,
  IllegalMoveError,
  initialState,
  legalMoves,
  SPROINK_JUMPS,
} from '../src/engine';
import { at, count, keys, play, setup, targets, type P } from './helpers';

const mv = (fq: number, fr: number, tq: number, tr: number) => ({
  from: { q: fq, r: fr },
  to: { q: tq, r: tr },
});

describe('Rule 1: turns', () => {
  it('Slime moves first and then the teams alternate', () => {
    let s = initialState();
    expect(s.toMove).toBe('slime');
    s = play(s, -2, 4, -2, 3);
    expect(s.toMove).toBe('void');
    s = play(s, 2, -4, 2, -3);
    expect(s.toMove).toBe('slime');
    expect(s.history).toHaveLength(2);
  });

  it("cannot move the other team's piece", () => {
    const s = initialState();
    expect(checkMove(s, mv(2, -4, 2, -3)).ok).toBe(false);
    expect(() => applyMove(s, mv(2, -4, 2, -3))).toThrow(IllegalMoveError);
  });

  it('cannot move from an empty cell, to the same cell, or off the board', () => {
    const s = initialState();
    expect(checkMove(s, mv(0, 0, 0, -1)).ok).toBe(false);
    expect(checkMove(s, mv(-2, 4, -2, 4)).ok).toBe(false); // no passing
    expect(checkMove(s, mv(-5, 4, -6, 4)).ok).toBe(false);
    expect(checkMove(s, mv(9, 9, 0, 0)).ok).toBe(false);
  });

  it("legalMovesFrom is empty for an empty cell or the other team's piece", () => {
    const s = initialState();
    expect(targets(s, 0, 0)).toEqual([]);
    expect(targets(s, 2, -4)).toEqual([]);
  });

  it('rejections come with a human-readable reason (shown by the UI)', () => {
    const r = checkMove(initialState(), mv(2, -4, 2, -3));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
  });

  it('every move in legalMoves passes checkMove, and a legal move returns ok', () => {
    const s = initialState();
    for (const m of legalMoves(s)) expect(checkMove(s, m)).toEqual({ ok: true });
  });

  it('applyMove never mutates the input state (UI relies on this for undo)', () => {
    const s = initialState();
    const snapshot = JSON.stringify(s);
    play(s, -2, 4, -2, 3);
    play(s, -2, 5, -2, 4); // Oomf push
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('records what happened in history', () => {
    const s = play(initialState(), -2, 4, -2, 3);
    expect(s.history[0]).toEqual({
      move: mv(-2, 4, -2, 3),
      team: 'slime',
      piece: { team: 'slime', kind: 'nubbin' },
      removed: null,
      push: null,
      promotedAt: null,
    });
  });
});

describe('Rule 2: own pieces block, enemy pieces are captured', () => {
  it('a Zoop cannot land on its own piece', () => {
    const s = setup([['slime', 'zoop', 0, 2], ['slime', 'nubbin', 1, 2]]);
    expect(checkMove(s, mv(0, 2, 1, 2)).ok).toBe(false);
  });

  it('a capture removes the enemy piece from the game', () => {
    const s0 = setup([['slime', 'zoop', 0, 2], ['void', 'nubbin', 0, 0]]);
    const s1 = play(s0, 0, 2, 0, 0);
    expect(at(s1, 0, 0)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(at(s1, 0, 2)).toBeUndefined();
    expect(count(s1, 'void', 'nubbin')).toBe(0);
    expect(s1.history[0]!.removed).toEqual({
      piece: { team: 'void', kind: 'nubbin' },
      at: { q: 0, r: 0 },
    });
  });
});

describe('Rule 3: Blorm Blorm', () => {
  it('moves 1 step in any of 6 directions', () => {
    const s = setup(
      [['slime', 'blorm', 2, 0], ['void', 'blorm', -5, 0]],
      { withBlorms: false },
    );
    expect(targets(s, 2, 0)).toEqual(keys([3, 0], [1, 0], [2, -1], [3, -1], [2, 1], [1, 1]));
  });

  it('only has 3 moves in a corner', () => {
    const s = setup([]);
    expect(targets(s, -5, 5)).toEqual(keys([-4, 5], [-5, 4], [-4, 4]));
  });

  it('captures enemies 1 step away, not own pieces', () => {
    const s = setup(
      [
        ['slime', 'blorm', 2, 0],
        ['void', 'blorm', -5, 0],
        ['void', 'nubbin', 3, 0],
        ['slime', 'nubbin', 1, 0],
      ],
      { withBlorms: false },
    );
    const t = targets(s, 2, 0);
    expect(t).toContain('3,0');
    expect(t).not.toContain('1,0');
  });
});

describe('Rule 4: Nubbin', () => {
  it('Slime Nubbin moves forward (0,-1) or (+1,-1) onto empty cells', () => {
    const s = setup([['slime', 'nubbin', 0, 2]]);
    expect(targets(s, 0, 2)).toEqual(keys([0, 1], [1, 1]));
  });

  it('Void Nubbin moves forward (0,+1) or (-1,+1)', () => {
    const s = setup([['void', 'nubbin', 0, -2]], { toMove: 'void' });
    expect(targets(s, 0, -2)).toEqual(keys([0, -1], [-1, -1]));
  });

  it('cannot move forward onto any occupied cell (no forward capture)', () => {
    const s = setup([
      ['slime', 'nubbin', 0, 2],
      ['void', 'nubbin', 0, 1],
      ['slime', 'zoop', 1, 1],
    ]);
    expect(targets(s, 0, 2)).toEqual([]);
  });

  it('captures sideways (-1,0)/(+1,0), only if an enemy is there', () => {
    const s = setup([
      ['slime', 'nubbin', 0, 2],
      ['void', 'nubbin', 1, 2],
      ['void', 'zoop', -1, 2],
    ]);
    expect(targets(s, 0, 2)).toEqual(keys([0, 1], [1, 1], [1, 2], [-1, 2]));
    const s1 = play(s, 0, 2, 1, 2);
    expect(at(s1, 1, 2)).toEqual({ team: 'slime', kind: 'nubbin' });
    expect(count(s1, 'void', 'nubbin')).toBe(0);
  });

  it('cannot move sideways onto an empty cell or an own piece', () => {
    const s = setup([['slime', 'nubbin', 0, 2], ['slime', 'nubbin', 1, 2]]);
    const t = targets(s, 0, 2);
    expect(t).not.toContain('1,2');
    expect(t).not.toContain('-1,2');
  });

  it('never moves backward', () => {
    const s = setup([['slime', 'nubbin', 0, 2]]);
    expect(checkMove(s, mv(0, 2, 0, 3)).ok).toBe(false);
    expect(checkMove(s, mv(0, 2, -1, 3)).ok).toBe(false);
  });

  it('cannot move forward off the board', () => {
    const s = setup([['slime', 'nubbin', 5, -1]]);
    expect(targets(s, 5, -1)).toEqual(keys([5, -2]));
  });
});

describe('Rule 5: Nubbin promotion', () => {
  it('Slime Nubbin walking onto r=-5 becomes a Zoop right away', () => {
    const s = play(setup([['slime', 'nubbin', 2, -4]]), 2, -4, 2, -5);
    expect(at(s, 2, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s.history[0]!.promotedAt).toEqual({ q: 2, r: -5 });
  });

  it('Void Nubbin walking onto r=+5 becomes a Zoop', () => {
    const s = play(setup([['void', 'nubbin', -2, 4]], { toMove: 'void' }), -2, 4, -2, 5);
    expect(at(s, -2, 5)).toEqual({ team: 'void', kind: 'zoop' });
  });

  it('a Nubbin pushed onto its last row by its own Oomf is promoted', () => {
    const s0 = setup([['slime', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]]);
    const s1 = play(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(at(s1, 0, -4)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 0, r: -5 });
  });

  it("a Nubbin pushed onto its last row by the ENEMY Oomf is still promoted", () => {
    const s0 = setup([['void', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]], { toMove: 'void' });
    const s1 = play(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -5)).toEqual({ team: 'slime', kind: 'zoop' });
  });

  it("a Nubbin pushed onto its OWN back row (the other team's last row) is not promoted", () => {
    const s0 = setup([['slime', 'oomf', 0, 3], ['slime', 'nubbin', 0, 4]]);
    const s1 = play(s0, 0, 3, 0, 4);
    expect(at(s1, 0, 5)).toEqual({ team: 'slime', kind: 'nubbin' });
    expect(s1.history[0]!.promotedAt).toBeNull();
  });

  it('the new Zoop moves like a Zoop on its next turn', () => {
    let s = play(setup([['slime', 'nubbin', 2, -4]]), 2, -4, 2, -5);
    s = play(s, 5, -5, 5, -4); // Void Blorm steps aside
    expect(targets(s, 2, -5)).toContain('0,-5'); // slide left 2 — impossible for a Nubbin
  });
});

describe('Rule 6: Zoop', () => {
  it('slides any distance in the 6 directions on an empty board (26 cells from (0,2))', () => {
    const s = setup([['slime', 'zoop', 0, 2]]);
    const t = targets(s, 0, 2);
    expect(t).toHaveLength(26);
    expect(t).toContain('0,-5'); // full length up
    expect(t).toContain('5,-3'); // full length up-right
    expect(t).toContain('-5,2'); // full length left
  });

  it('stops before its own piece', () => {
    const s = setup([['slime', 'zoop', 0, 2], ['slime', 'nubbin', 0, 0]]);
    const t = targets(s, 0, 2);
    expect(t).toContain('0,1');
    expect(t).not.toContain('0,0');
    expect(t).not.toContain('0,-1');
    expect(t).toHaveLength(20);
  });

  it('may capture the first enemy in the way and stops there', () => {
    const s = setup([['slime', 'zoop', 0, 2], ['void', 'nubbin', 0, 0]]);
    const t = targets(s, 0, 2);
    expect(t).toContain('0,0');
    expect(t).not.toContain('0,-1');
    expect(t).toHaveLength(21);
  });

  it('cannot jump over pieces', () => {
    const s = setup([
      ['slime', 'zoop', 0, 2],
      ['void', 'nubbin', 0, 0],
      ['void', 'nubbin', 0, -2],
    ]);
    expect(checkMove(s, mv(0, 2, 0, -2)).ok).toBe(false);
  });

  it('cannot move off-line (e.g. a Sproink-style jump)', () => {
    const s = setup([['slime', 'zoop', 0, 2]]);
    expect(checkMove(s, mv(0, 2, 1, -1)).ok).toBe(false);
  });
});

describe('Rule 7: Sproink', () => {
  const jumpKeys = () => SPROINK_JUMPS.map(cellKey).sort();

  it('has the 12 spec jumps from the middle of the board', () => {
    const s = setup([['slime', 'sproink', 0, 0]]);
    expect(targets(s, 0, 0)).toEqual(jumpKeys());
  });

  it('jumps over whatever is in between', () => {
    const ring: [number, number][] = [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [-1, 1]];
    const s = setup([
      ['slime', 'sproink', 0, 0],
      ...ring.map(([q, r]): P => ['slime', 'nubbin', q, r]),
    ]);
    expect(targets(s, 0, 0)).toEqual(jumpKeys());
  });

  it('cannot land on its own piece; captures an enemy', () => {
    const s = setup([
      ['slime', 'sproink', 0, 0],
      ['slime', 'nubbin', 1, -3],
      ['void', 'nubbin', 2, -3],
    ]);
    const t = targets(s, 0, 0);
    expect(t).toHaveLength(11);
    expect(t).not.toContain('1,-3');
    const s1 = play(s, 0, 0, 2, -3);
    expect(at(s1, 2, -3)).toEqual({ team: 'slime', kind: 'sproink' });
    expect(count(s1, 'void', 'nubbin')).toBe(0);
  });

  it('does not reach straight-line cells 3 away, or adjacent cells', () => {
    const s = setup([['slime', 'sproink', 0, 0]]);
    expect(checkMove(s, mv(0, 0, 3, 0)).ok).toBe(false);
    expect(checkMove(s, mv(0, 0, 0, -3)).ok).toBe(false);
    expect(checkMove(s, mv(0, 0, 1, 0)).ok).toBe(false);
  });

  it('only on-board targets count (4 from the left corner (-5,0))', () => {
    const s = setup([['slime', 'sproink', -5, 0]]);
    expect(targets(s, -5, 0)).toEqual(keys([-2, -2], [-2, -1], [-3, 1], [-4, 2]));
  });
});

describe('Rule 8: Oomf', () => {
  it('moves 1 step to an empty cell', () => {
    const s = setup([['slime', 'oomf', 0, 2]]);
    expect(targets(s, 0, 2)).toEqual(keys([1, 2], [-1, 2], [0, 1], [1, 1], [0, 3], [-1, 3]));
  });

  it('never steps off the board itself', () => {
    const s = setup([['slime', 'oomf', 3, 2]]);
    expect(targets(s, 3, 2)).toEqual(keys([2, 2], [3, 1], [4, 1], [2, 3]));
  });

  it('pushes an enemy piece 1 cell further and takes its place (no capture)', () => {
    const s0 = setup([['slime', 'oomf', 0, 2], ['void', 'nubbin', 1, 2]]);
    const s1 = play(s0, 0, 2, 1, 2);
    expect(at(s1, 1, 2)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 2, 2)).toEqual({ team: 'void', kind: 'nubbin' });
    expect(at(s1, 0, 2)).toBeUndefined();
    expect(count(s1)).toBe(count(s0));
    expect(s1.history[0]!.push).toEqual({ from: { q: 1, r: 2 }, to: { q: 2, r: 2 } });
    expect(s1.history[0]!.removed).toBeNull();
  });

  it('pushes its own pieces too (overrides Rule 2)', () => {
    const s0 = setup([['slime', 'oomf', 0, 2], ['slime', 'zoop', 1, 2]]);
    const s1 = play(s0, 0, 2, 1, 2);
    expect(at(s1, 2, 2)).toEqual({ team: 'slime', kind: 'zoop' });
  });

  it('cannot push into an occupied cell (no chain pushes)', () => {
    const s = setup([
      ['slime', 'oomf', 0, 2],
      ['void', 'nubbin', 1, 2],
      ['void', 'nubbin', 2, 2],
    ]);
    expect(targets(s, 0, 2)).not.toContain('1,2');
    expect(checkMove(s, mv(0, 2, 1, 2)).ok).toBe(false);
  });

  it('pushing a piece off the board removes it from the game and resets the Rule 12 counter', () => {
    const s0 = setup([['slime', 'oomf', 2, 2], ['void', 'nubbin', 3, 2]], { quietMoves: 10 });
    const s1 = play(s0, 2, 2, 3, 2); // (4,2) is off the board
    expect(at(s1, 3, 2)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(count(s1, 'void', 'nubbin')).toBe(0);
    expect(s1.quietMoves).toBe(0);
    expect(s1.history[0]!.push).toEqual({ from: { q: 3, r: 2 }, to: null });
    expect(s1.history[0]!.removed).toEqual({
      piece: { team: 'void', kind: 'nubbin' },
      at: { q: 3, r: 2 },
    });
  });

  it('opening: the Slime Oomf can push its own Nubbins at (-2,4) and (-1,4) forward', () => {
    const s = initialState();
    expect(targets(s, -2, 5)).toEqual(keys([-2, 4], [-1, 4]));
    const s1 = play(s, -2, 5, -2, 4);
    expect(at(s1, -2, 3)).toEqual({ team: 'slime', kind: 'nubbin' });
    expect(at(s1, -2, 4)).toEqual({ team: 'slime', kind: 'oomf' });
  });
});
