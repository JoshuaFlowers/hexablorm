// Stage E1b unit tests: applyMoveUnchecked + evaluateStatus in isolation (no move generation).
import { describe, expect, it } from 'vitest';
import { applyMoveUnchecked, evaluateStatus } from '../src/engine/apply';
import { createState, getPiece, type GameState, type Kind, type Team } from '../src/engine';

type P = [Team, Kind, number, number];
const SB: P = ['slime', 'blorm', -5, 5];
const VB: P = ['void', 'blorm', 5, -5];

function pos(
  pieces: P[],
  opts: { toMove?: Team; quietMoves?: number; withBlorms?: boolean } = {},
): GameState {
  const all = opts.withBlorms === false ? pieces : [SB, VB, ...pieces];
  return createState({
    pieces: all.map(([team, kind, q, r]) => ({ team, kind, q, r })),
    toMove: opts.toMove ?? 'slime',
    quietMoves: opts.quietMoves ?? 0,
  });
}

const mv = (fq: number, fr: number, tq: number, tr: number) => ({
  from: { q: fq, r: fr },
  to: { q: tq, r: tr },
});
const go = (s: GameState, fq: number, fr: number, tq: number, tr: number) =>
  applyMoveUnchecked(s, mv(fq, fr, tq, tr));
const at = (s: GameState, q: number, r: number) => getPiece(s, { q, r });
const count = (s: GameState) => Object.keys(s.pieces).length;
const yes = () => true;
const no = () => false;

describe('applyMoveUnchecked: plain moves', () => {
  it('moves the piece, flips toMove, increments the counter, records the move', () => {
    const s0 = pos([['slime', 'nubbin', 0, 2]], { quietMoves: 4 });
    const s1 = go(s0, 0, 2, 0, 1);
    expect(at(s1, 0, 2)).toBeUndefined();
    expect(at(s1, 0, 1)).toEqual({ team: 'slime', kind: 'nubbin' });
    expect(s1.toMove).toBe('void');
    expect(s1.quietMoves).toBe(5);
    expect(s1.status).toEqual({ state: 'playing' });
    expect(count(s1)).toBe(count(s0));
    expect(s1.history).toEqual([
      {
        move: mv(0, 2, 0, 1),
        team: 'slime',
        piece: { team: 'slime', kind: 'nubbin' },
        removed: null,
        push: null,
        promotedAt: null,
      },
    ]);
  });

  it('flips toMove from void back to slime', () => {
    const s1 = go(pos([['void', 'zoop', 0, 0]], { toMove: 'void' }), 0, 0, 0, 3);
    expect(s1.toMove).toBe('slime');
    expect(s1.history[0]!.team).toBe('void');
  });

  it('an Oomf onto an empty cell is a plain move', () => {
    const s1 = go(pos([['slime', 'oomf', 0, 2]]), 0, 2, 1, 2);
    expect(at(s1, 1, 2)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(s1.history[0]!.push).toBeNull();
    expect(s1.quietMoves).toBe(1);
  });

  it('appends to existing history', () => {
    const s0 = pos([['slime', 'zoop', 0, 2], ['void', 'zoop', 0, -2]]);
    const s1 = go(s0, 0, 2, 0, 1);
    const s2 = go(s1, 0, -2, 0, -1);
    expect(s2.history).toHaveLength(2);
    expect(s2.history[0]).toEqual(s1.history[0]);
    expect(s2.history[1]!.team).toBe('void');
    expect(s2.history[1]!.move).toEqual(mv(0, -2, 0, -1));
    expect(s2.quietMoves).toBe(2);
  });
});

describe('applyMoveUnchecked: capture (Rule 2)', () => {
  it('removes the enemy, records it, resets the counter', () => {
    const s0 = pos([['slime', 'zoop', 0, 2], ['void', 'nubbin', 0, 0]], { quietMoves: 7 });
    const s1 = go(s0, 0, 2, 0, 0);
    expect(at(s1, 0, 0)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(at(s1, 0, 2)).toBeUndefined();
    expect(count(s1)).toBe(count(s0) - 1);
    expect(s1.quietMoves).toBe(0);
    expect(s1.history[0]).toEqual({
      move: mv(0, 2, 0, 0),
      team: 'slime',
      piece: { team: 'slime', kind: 'zoop' },
      removed: { piece: { team: 'void', kind: 'nubbin' }, at: { q: 0, r: 0 } },
      push: null,
      promotedAt: null,
    });
  });
});

describe('applyMoveUnchecked: Oomf push (Rule 8)', () => {
  it('pushes an enemy one further; nothing leaves, counter increments', () => {
    const s0 = pos([['slime', 'oomf', 0, 2], ['void', 'nubbin', 1, 2]], { quietMoves: 3 });
    const s1 = go(s0, 0, 2, 1, 2);
    expect(at(s1, 0, 2)).toBeUndefined();
    expect(at(s1, 1, 2)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 2, 2)).toEqual({ team: 'void', kind: 'nubbin' });
    expect(count(s1)).toBe(count(s0));
    expect(s1.quietMoves).toBe(4);
    expect(s1.history[0]).toEqual({
      move: mv(0, 2, 1, 2),
      team: 'slime',
      piece: { team: 'slime', kind: 'oomf' },
      removed: null,
      push: { from: { q: 1, r: 2 }, to: { q: 2, r: 2 } },
      promotedAt: null,
    });
  });

  it('pushes its own piece (an Oomf never captures)', () => {
    const s0 = pos([['slime', 'oomf', 0, 2], ['slime', 'sproink', 0, 1]]);
    const s1 = go(s0, 0, 2, 0, 1);
    expect(at(s1, 0, 1)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 0, 0)).toEqual({ team: 'slime', kind: 'sproink' });
    expect(s1.history[0]!.push).toEqual({ from: { q: 0, r: 1 }, to: { q: 0, r: 0 } });
    expect(s1.history[0]!.removed).toBeNull();
  });

  it('works in a diagonal hex direction', () => {
    const s0 = pos([['void', 'oomf', 0, 0], ['slime', 'zoop', 1, -1]], { toMove: 'void' });
    const s1 = go(s0, 0, 0, 1, -1);
    expect(at(s1, 1, -1)).toEqual({ team: 'void', kind: 'oomf' });
    expect(at(s1, 2, -2)).toEqual({ team: 'slime', kind: 'zoop' });
  });

  it('push-off: the pushed piece leaves the game, push.to is null, counter resets', () => {
    const s0 = pos([['slime', 'oomf', 2, 2], ['void', 'nubbin', 3, 2]], { quietMoves: 10 });
    const s1 = go(s0, 2, 2, 3, 2); // (4,2) is off the board
    expect(at(s1, 3, 2)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 2, 2)).toBeUndefined();
    expect(count(s1)).toBe(count(s0) - 1);
    expect(s1.quietMoves).toBe(0);
    expect(s1.history[0]).toEqual({
      move: mv(2, 2, 3, 2),
      team: 'slime',
      piece: { team: 'slime', kind: 'oomf' },
      removed: { piece: { team: 'void', kind: 'nubbin' }, at: { q: 3, r: 2 } },
      push: { from: { q: 3, r: 2 }, to: null },
      promotedAt: null,
    });
  });
});

describe('applyMoveUnchecked: promotion (Rule 5)', () => {
  it('a Slime Nubbin walking onto r=-5 becomes a Zoop', () => {
    const s1 = go(pos([['slime', 'nubbin', 2, -4]]), 2, -4, 2, -5);
    expect(at(s1, 2, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 2, r: -5 });
    expect(s1.history[0]!.piece).toEqual({ team: 'slime', kind: 'nubbin' });
  });

  it('a Void Nubbin walking onto r=+5 becomes a Zoop', () => {
    const s1 = go(pos([['void', 'nubbin', 0, 4]], { toMove: 'void' }), 0, 4, 0, 5);
    expect(at(s1, 0, 5)).toEqual({ team: 'void', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 0, r: 5 });
  });

  it('promotion by capturing onto the last row', () => {
    const s0 = pos([['slime', 'nubbin', 1, -4], ['void', 'zoop', 2, -5]], { quietMoves: 9 });
    const s1 = go(s0, 1, -4, 2, -5);
    expect(at(s1, 2, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 2, r: -5 });
    expect(s1.quietMoves).toBe(0);
  });

  it('a Slime Nubbin pushed onto r=-5 by its own Oomf promotes', () => {
    const s0 = pos([['slime', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]]);
    const s1 = go(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -4)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 0, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 0, r: -5 });
    expect(s1.history[0]!.push).toEqual({ from: { q: 0, r: -4 }, to: { q: 0, r: -5 } });
  });

  it('a Slime Nubbin pushed onto r=-5 by the ENEMY Oomf still promotes', () => {
    const s0 = pos([['void', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]], { toMove: 'void' });
    const s1 = go(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -4)).toEqual({ team: 'void', kind: 'oomf' });
    expect(at(s1, 0, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 0, r: -5 });
    expect(s1.history[0]!.team).toBe('void');
  });

  it('a Slime Nubbin pushed onto r=+5 (its own back row) does NOT promote', () => {
    const s0 = pos([['void', 'oomf', 0, 3], ['slime', 'nubbin', 0, 4]], { toMove: 'void' });
    const s1 = go(s0, 0, 3, 0, 4);
    expect(at(s1, 0, 5)).toEqual({ team: 'slime', kind: 'nubbin' });
    expect(s1.history[0]!.promotedAt).toBeNull();
  });

  it('a Void Nubbin pushed onto r=-5 (its own back row) does NOT promote', () => {
    const s0 = pos([['slime', 'oomf', 0, -3], ['void', 'nubbin', 0, -4]]);
    const s1 = go(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -5)).toEqual({ team: 'void', kind: 'nubbin' });
    expect(s1.history[0]!.promotedAt).toBeNull();
  });

  it('a Void Nubbin pushed onto r=+5 by the Slime Oomf promotes', () => {
    const t0 = pos([['slime', 'oomf', 0, 3], ['void', 'nubbin', 0, 4]]);
    const t1 = go(t0, 0, 3, 0, 4);
    expect(at(t1, 0, 5)).toEqual({ team: 'void', kind: 'zoop' });
    expect(t1.history[0]!.promotedAt).toEqual({ q: 0, r: 5 });
  });

  it('a non-Nubbin on the last row does not change', () => {
    const s1 = go(pos([['slime', 'sproink', 1, -2]]), 1, -2, 2, -5);
    expect(at(s1, 2, -5)).toEqual({ team: 'slime', kind: 'sproink' });
    expect(s1.history[0]!.promotedAt).toBeNull();
  });

  it('promotion does not reset the Rule 12 counter', () => {
    const s1 = go(pos([['slime', 'nubbin', 2, -4]], { quietMoves: 5 }), 2, -4, 2, -5);
    expect(s1.quietMoves).toBe(6);
    expect(s1.history[0]!.removed).toBeNull();
  });
});

describe('applyMoveUnchecked: immutability', () => {
  it('never mutates the input (move, capture, push, push-off, promotion)', () => {
    const s0 = pos([
      ['slime', 'oomf', 2, 2],
      ['void', 'nubbin', 3, 2],
      ['slime', 'zoop', 0, 2],
      ['void', 'zoop', 0, 0],
      ['slime', 'nubbin', 2, -4],
      ['slime', 'oomf', -2, 2],
      ['void', 'sproink', -2, 1],
    ]);
    const snapshot = JSON.stringify(s0);
    const moves = [mv(2, 2, 3, 2), mv(0, 2, 0, 0), mv(2, -4, 2, -5), mv(-2, 2, -2, 1), mv(0, 2, 0, 1)];
    for (const m of moves) {
      const s1 = applyMoveUnchecked(s0, m);
      expect(s1.pieces).not.toBe(s0.pieces);
      expect(s1.history).not.toBe(s0.history);
    }
    expect(JSON.stringify(s0)).toBe(snapshot);
  });

  it('the record does not alias the caller-supplied move object', () => {
    const m = mv(0, 2, 0, 1);
    const s1 = applyMoveUnchecked(pos([['slime', 'nubbin', 0, 2]]), m);
    (m.from as { q: number }).q = 99;
    expect(s1.history[0]!.move.from).toEqual({ q: 0, r: 2 });
  });
});

describe('evaluateStatus', () => {
  it('playing when nothing applies', () => {
    expect(evaluateStatus(pos([]), yes)).toEqual({ state: 'playing' });
  });

  it('Rule 9: a missing Blorm Blorm loses (either side to move)', () => {
    const noVoid = pos([SB], { withBlorms: false });
    expect(evaluateStatus(noVoid, yes)).toEqual({ state: 'won', winner: 'slime', rule: 9 });
    expect(evaluateStatus({ ...noVoid, toMove: 'void' }, yes)).toEqual({ state: 'won', winner: 'slime', rule: 9 });
    const noSlime = pos([VB], { withBlorms: false });
    expect(evaluateStatus(noSlime, yes)).toEqual({ state: 'won', winner: 'void', rule: 9 });
  });

  it('Rule 9 via applyMoveUnchecked: capturing the enemy Blorm Blorm wins', () => {
    const s0 = pos([['slime', 'zoop', 5, -2]]);
    const s1 = go(s0, 5, -2, 5, -5);
    expect(evaluateStatus(s1, yes)).toEqual({ state: 'won', winner: 'slime', rule: 9 });
  });

  it('Rule 9: pushing your OWN Blorm Blorm off the board loses', () => {
    const s0 = pos(
      [['slime', 'oomf', 3, 1], ['slime', 'blorm', 4, 1], VB],
      { withBlorms: false },
    );
    const s1 = go(s0, 3, 1, 4, 1); // (5,1) is off the board
    expect(s1.history[0]!.removed).toEqual({ piece: { team: 'slime', kind: 'blorm' }, at: { q: 4, r: 1 } });
    expect(evaluateStatus(s1, yes)).toEqual({ state: 'won', winner: 'void', rule: 9 });
  });

  it('9 before 10: next team on the Rift but the other Blorm is gone -> rule 9 reported', () => {
    const s = pos([['void', 'blorm', 0, 0]], { withBlorms: false, toMove: 'void' });
    expect(evaluateStatus(s, yes)).toEqual({ state: 'won', winner: 'void', rule: 9 });
  });

  it('9 before 11: next team has no moves but the OTHER Blorm is gone -> next team wins by 9', () => {
    const s = pos([SB], { withBlorms: false, toMove: 'slime' });
    expect(evaluateStatus(s, no)).toEqual({ state: 'won', winner: 'slime', rule: 9 });
  });

  it('9 before 12', () => {
    const s = pos([SB], { withBlorms: false, quietMoves: 60 });
    expect(evaluateStatus(s, yes)).toEqual({ state: 'won', winner: 'slime', rule: 9 });
  });

  it('Rule 10: the team that moves next wins with its Blorm Blorm on the Rift', () => {
    const s = pos([['slime', 'blorm', 0, 0], VB], { withBlorms: false, toMove: 'slime' });
    expect(evaluateStatus(s, yes)).toEqual({ state: 'won', winner: 'slime', rule: 10 });
  });

  it('Rule 10: the Blorm of the team that JUST moved, on the Rift, does not win (yet)', () => {
    const s0 = pos([['slime', 'blorm', 1, 0], VB], { withBlorms: false });
    const s1 = go(s0, 1, 0, 0, 0);
    expect(s1.toMove).toBe('void');
    expect(evaluateStatus(s1, yes)).toEqual({ state: 'playing' });
  });

  it('Rule 10: pushing the enemy Blorm Blorm onto the Rift makes the enemy win', () => {
    const s0 = pos([['slime', 'oomf', 0, 2], ['void', 'blorm', 0, 1], SB], { withBlorms: false });
    const s1 = go(s0, 0, 2, 0, 1);
    expect(at(s1, 0, 0)).toEqual({ team: 'void', kind: 'blorm' });
    expect(evaluateStatus(s1, yes)).toEqual({ state: 'won', winner: 'void', rule: 10 });
  });

  it('a non-Blorm piece on the Rift does nothing', () => {
    const s = pos([['slime', 'zoop', 0, 0]]);
    expect(evaluateStatus(s, yes)).toEqual({ state: 'playing' });
  });

  it('10 before 11: stuck on the Rift still wins', () => {
    const s = pos([['slime', 'blorm', 0, 0], VB], { withBlorms: false, toMove: 'slime' });
    expect(evaluateStatus(s, no)).toEqual({ state: 'won', winner: 'slime', rule: 10 });
  });

  it('10 before 12', () => {
    const s = pos([['void', 'blorm', 0, 0], SB], { withBlorms: false, toMove: 'void', quietMoves: 60 });
    expect(evaluateStatus(s, yes)).toEqual({ state: 'won', winner: 'void', rule: 10 });
  });

  it('Rule 11: the team that moves next loses with no legal move; callback gets the state', () => {
    const s = pos([], { toMove: 'void' });
    let seen: GameState | undefined;
    expect(evaluateStatus(s, (x) => ((seen = x), false))).toEqual({ state: 'won', winner: 'slime', rule: 11 });
    expect(seen).toBe(s);
    expect(evaluateStatus({ ...s, toMove: 'slime' }, no)).toEqual({ state: 'won', winner: 'void', rule: 11 });
  });

  it('11 before 12', () => {
    const s = pos([], { toMove: 'slime', quietMoves: 60 });
    expect(evaluateStatus(s, no)).toEqual({ state: 'won', winner: 'void', rule: 11 });
  });

  it('Rule 12: 59 quiet moves is still playing, 60 is a draw', () => {
    expect(evaluateStatus(pos([], { quietMoves: 59 }), yes)).toEqual({ state: 'playing' });
    expect(evaluateStatus(pos([], { quietMoves: 60 }), yes)).toEqual({ state: 'draw', rule: 12 });
  });

  it('Rule 12 via applyMoveUnchecked: the 60th quiet ply draws', () => {
    const s0 = pos([['slime', 'zoop', 0, 2]], { quietMoves: 59 });
    const s1 = go(s0, 0, 2, 0, 1);
    expect(s1.quietMoves).toBe(60);
    expect(evaluateStatus(s1, yes)).toEqual({ state: 'draw', rule: 12 });
  });
});
