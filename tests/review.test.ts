// E3 independent review: probes of tricky corners, plus robustness findings.
// Independent review (stage E3). The ROBUSTNESS block started red (findings 1-3) and was
// fixed in state.ts / board.ts; everything here is expected to pass.
import { describe, expect, it } from 'vitest';
import {
  applyMove,
  checkMove,
  createState,
  DIRECTIONS,
  legalMoves,
  legalMovesFrom,
  PROMOTION_ROW,
  RIFT,
  type Kind,
  type Team,
} from '../src/engine';
import { at, count, keys, play, setup, targets, type P } from './helpers';

const won = (winner: Team, rule: 9 | 10 | 11) => ({ state: 'won', winner, rule });

describe('probe: Oomf in all 6 directions at the edge', () => {
  // Slime Oomf at (4,0). Neighbours: (5,0) (3,0) (4,-1) (5,-1) (4,1) (3,1).
  // Cells behind: (6,0) off, (2,0) empty, (4,-2) empty, (6,-2) off, (4,2) off (q+r=6), (2,2) empty.
  const ring: P[] = [
    ['slime', 'oomf', 4, 0],
    ['void', 'nubbin', 5, 0],
    ['slime', 'nubbin', 3, 0],
    ['void', 'zoop', 4, -1],
    ['slime', 'sproink', 5, -1],
    ['void', 'sproink', 4, 1],
    ['slime', 'zoop', 3, 1],
  ];
  const s0 = setup(ring);

  it('all 6 pushes are legal', () => {
    expect(targets(s0, 4, 0)).toEqual(keys([5, 0], [3, 0], [4, -1], [5, -1], [4, 1], [3, 1]));
  });

  it.each([
    [5, 0, null],
    [3, 0, [2, 0]],
    [4, -1, [4, -2]],
    [5, -1, null],
    [4, 1, null],
    [3, 1, [2, 2]],
  ] as const)('push onto (%i,%i) sends the piece to %j', (tq, tr, dest) => {
    const pushed = at(s0, tq, tr)!;
    const s1 = play(s0, 4, 0, tq, tr);
    expect(at(s1, tq, tr)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(at(s1, 4, 0)).toBeUndefined();
    if (dest) {
      expect(at(s1, dest[0], dest[1])).toEqual(pushed);
      expect(s1.quietMoves).toBe(1);
      expect(s1.history[0]!.removed).toBeNull();
    } else {
      expect(s1.history[0]!.removed).toEqual({ piece: pushed, at: { q: tq, r: tr } });
      expect(s1.quietMoves).toBe(0);
    }
  });

  it('a blocker behind removes exactly that push', () => {
    const s = setup([...ring, ['void', 'nubbin', 4, -2]]);
    expect(targets(s, 4, 0)).toEqual(keys([5, 0], [3, 0], [5, -1], [4, 1], [3, 1]));
  });

  it('the Oomf never steps off the board itself (empty edge cells)', () => {
    const s = setup([['slime', 'oomf', 0, -5]]);
    // (0,-5) neighbours on board: (1,-5) (0,-4) (-1,-4); (0,-6), (1,-6) and (-1,-5) (q+r=-6) are off.
    expect(targets(s, 0, -5)).toEqual(keys([1, -5], [0, -4], [-1, -4]));
  });
});

describe('probe: Oomf and the Blorm Blorms', () => {
  it('pushing the enemy Blorm onto the Rift makes the enemy win (interpretation 2)', () => {
    const s0 = setup(
      [['slime', 'blorm', -5, 5], ['void', 'blorm', 1, 0], ['slime', 'oomf', 2, 0]],
      { withBlorms: false },
    );
    const s1 = play(s0, 2, 0, 1, 0);
    expect(at(s1, 0, 0)).toEqual({ team: 'void', kind: 'blorm' });
    expect(s1.status).toEqual(won('void', 10));
  });

  it('pushing the enemy Blorm off the Rift stops its win', () => {
    const s0 = setup(
      [['slime', 'blorm', 0, 0], ['void', 'blorm', 5, -5], ['void', 'oomf', -1, 0]],
      { withBlorms: false, toMove: 'void' },
    );
    const s1 = play(s0, -1, 0, 0, 0);
    expect(at(s1, 1, 0)).toEqual({ team: 'slime', kind: 'blorm' });
    expect(s1.status.state).toBe('playing');
  });

  it('pushing your own Blorm off the board loses (Rule 9)', () => {
    const s0 = setup([['slime', 'oomf', -4, 5]]); // Slime Blorm at (-5,5); behind it (-6,5) is off.
    const s1 = play(s0, -4, 5, -5, 5);
    expect(count(s1, 'slime', 'blorm')).toBe(0);
    expect(s1.status).toEqual(won('void', 9));
  });

  it('pushing the enemy Blorm off the board wins (Rule 9)', () => {
    const s0 = setup([['slime', 'oomf', 5, -4]]); // Void Blorm at (5,-5); behind it (5,-6) is off.
    const s1 = play(s0, 5, -4, 5, -5);
    expect(s1.status).toEqual(won('slime', 9));
  });
});

describe('probe: promotion by push', () => {
  it('an enemy Oomf pushing a Slime Nubbin onto r=-5 promotes it, without resetting the counter', () => {
    const s0 = setup([['void', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]], { toMove: 'void', quietMoves: 10 });
    const s1 = play(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -5)).toEqual({ team: 'slime', kind: 'zoop' });
    expect(s1.history[0]!.promotedAt).toEqual({ q: 0, r: -5 });
    expect(s1.quietMoves).toBe(11);
  });

  it('a promoting push on the 60th quiet ply is still a draw (interpretation 4)', () => {
    const s0 = setup([['void', 'oomf', 0, -3], ['slime', 'nubbin', 0, -4]], { toMove: 'void', quietMoves: 59 });
    expect(play(s0, 0, -3, 0, -4).status).toEqual({ state: 'draw', rule: 12 });
  });

  it('a Void Nubbin pushed onto r=-5 (its own back row) does not promote', () => {
    const s0 = setup([['slime', 'oomf', 0, -3], ['void', 'nubbin', 0, -4]]);
    const s1 = play(s0, 0, -3, 0, -4);
    expect(at(s1, 0, -5)).toEqual({ team: 'void', kind: 'nubbin' });
    expect(s1.history[0]!.promotedAt).toBeNull();
  });

  it('an un-promoted Nubbin on its last row (createState only) promotes after a sideways capture', () => {
    // Only reachable via createState (an un-promoted Nubbin already on its last row).
    const s0 = setup([['slime', 'nubbin', 0, -5], ['void', 'nubbin', 1, -5]]);
    const s1 = play(s0, 0, -5, 1, -5);
    expect(at(s1, 1, -5)).toEqual({ team: 'slime', kind: 'zoop' });
  });

  it('PROMOTION_ROW matches the spec', () => {
    expect(PROMOTION_ROW).toEqual({ slime: -5, void: 5 });
  });
});

describe('probe: Zoop and Sproink at the edges', () => {
  it('a Zoop slides up the right edge and captures the Blorm in the corner', () => {
    const s0 = setup([['slime', 'zoop', 5, 0]]);
    expect(targets(s0, 5, 0)).toContain('5,-5');
    const s1 = play(s0, 5, 0, 5, -5);
    expect(s1.status).toEqual(won('slime', 9));
    expect(legalMoves(s1)).toEqual([]);
    expect(checkMove(s1, { from: { q: -5, r: 5 }, to: { q: -4, r: 5 } })).toEqual({ ok: false, reason: 'the game is over' });
    expect(() => play(s1, -5, 5, -4, 5)).toThrow();
  });

  it('Zoop from (5,0) has exactly the cells in each direction until the edge', () => {
    // (+1,0) off; (-1,0): (4,0)..(-5,0) = 10; (0,-1): (5,-1)..(5,-5 enemy) = 5; (+1,-1) off;
    // (0,+1): (5,1) off (q+r=6); (-1,+1): (4,1)..(0,5) = 5.  Total 20.
    expect(targets(setup([['slime', 'zoop', 5, 0]]), 5, 0)).toHaveLength(20);
  });

  it('Sproink in corner (-5,0) has 4 jumps', () => {
    const s = setup([['slime', 'sproink', -5, 0]]);
    expect(targets(s, -5, 0)).toEqual(keys([-2, -2], [-2, -1], [-3, 1], [-4, 2]));
  });

  it('Sproink in corner (0,5) has 4 jumps and can capture there', () => {
    // offsets that land: (1,-3)->(1,2) (2,-3)->(2,2)? q+r=4 ok; (3,-2)->(3,3) q+r=6 off;
    // (3,-1)->(3,4) off; (-2,-1)->(-2,4) ok; (-1,-2)->(-1,3) ok; others have r>5.
    const s = setup([['slime', 'sproink', 0, 5], ['void', 'nubbin', -2, 4]]);
    expect(targets(s, 0, 5)).toEqual(keys([1, 2], [2, 2], [-2, 4], [-1, 3]));
  });
});

describe('probe: rule ordering', () => {
  const boxed = (quietMoves: number) =>
    setup(
      [
        ['void', 'nubbin', 4, -5],
        ['void', 'nubbin', 5, -4],
        ['void', 'nubbin', 4, -4],
        ['void', 'nubbin', 3, -4],
        ['slime', 'nubbin', 2, -3],
        ['slime', 'nubbin', 3, -3],
        ['slime', 'nubbin', 4, -3],
        ['slime', 'nubbin', 5, -3],
      ],
      { quietMoves },
    );

  it('Rule 11 is checked before Rule 12', () => {
    expect(play(boxed(59), -5, 5, -4, 5).status).toEqual(won('slime', 11));
  });

  it('Rule 10 beats Rule 12 on the 60th quiet ply', () => {
    const s0 = setup(
      [['slime', 'blorm', 0, 0], ['void', 'blorm', 5, -5]],
      { withBlorms: false, toMove: 'void', quietMoves: 59 },
    );
    expect(play(s0, 5, -5, 4, -5).status).toEqual(won('slime', 10));
  });

  it('stepping onto the Rift does not win immediately (interpretation 3)', () => {
    const s0 = setup([['slime', 'blorm', 1, 0], ['void', 'blorm', 5, -5]], { withBlorms: false });
    const s1 = play(s0, 1, 0, 0, 0);
    expect(s1.status.state).toBe('playing');
    expect(play(s1, 5, -5, 4, -5).status).toEqual(won('slime', 10));
  });
});

describe('probe: immutability and aliasing through the public API', () => {
  it('mutating moves returned by legalMovesFrom does not corrupt the state', () => {
    const s0 = setup([['slime', 'nubbin', 0, 2]]);
    const ms = legalMovesFrom(s0, { q: 0, r: 2 });
    (ms[0]!.from as { q: number }).q = 3;
    expect(targets(s0, 0, 2)).toEqual(keys([0, 1], [1, 1]));
  });

  it('mutating the move after applyMove does not change the recorded move', () => {
    const mv = { from: { q: -5, r: 5 }, to: { q: -4, r: 5 } };
    const s1 = applyMove(setup([]), mv);
    (mv.to as { q: number }).q = 0;
    expect(s1.history[0]!.move.to).toEqual({ q: -4, r: 5 });
  });

  it('pushing onto a later history array does not touch an earlier one', () => {
    const s1 = play(setup([]), -5, 5, -4, 5);
    const s2 = play(s1, 5, -5, 4, -5);
    expect(s1.history).toHaveLength(1);
    (s2.history as unknown[]).push('junk');
    expect(s1.history).toHaveLength(1);
  });

  it('documents: Piece objects are shared between states (structural sharing; safe only because types are readonly)', () => {
    const s0 = setup([]);
    const t1 = play(s0, -5, 5, -4, 5);
    expect(t1.pieces['-4,5']).toBe(s0.pieces['-5,5']);
  });

  it('createState copies its input pieces', () => {
    const input = [{ team: 'slime' as Team, kind: 'blorm' as Kind, q: 0, r: 3 }];
    const s = createState({ pieces: input });
    (input[0] as { kind: Kind }).kind = 'zoop';
    expect(at(s, 0, 3)?.kind).toBe('blorm');
  });

  it('createState rejects off-board, duplicate and bad quietMoves', () => {
    expect(() => createState({ pieces: [{ team: 'slime', kind: 'blorm', q: 3, r: 3 }] })).toThrow();
    expect(() =>
      createState({ pieces: [{ team: 'slime', kind: 'blorm', q: 0, r: 0 }, { team: 'void', kind: 'zoop', q: -0, r: 0 }] }),
    ).toThrow();
    expect(() => createState({ pieces: [], quietMoves: -1 })).toThrow();
    expect(() => createState({ pieces: [], quietMoves: 1.5 })).toThrow();
  });

  it('checkMove rejects non-integer and string coordinates', () => {
    const s = setup([]);
    expect(checkMove(s, { from: { q: -5, r: 5 }, to: { q: -4.5, r: 5 } }).ok).toBe(false);
    expect(checkMove(s, { from: { q: '-5' as unknown as number, r: 5 }, to: { q: -4, r: 5 } }).ok).toBe(false);
  });
});

describe('ROBUSTNESS (review findings, fixed)', () => {
  it('createState rejects two Blorm Blorms on one team (would defeat Rule 9)', () => {
    expect(() =>
      createState({
        pieces: [
          { team: 'slime', kind: 'blorm', q: 0, r: 3 },
          { team: 'slime', kind: 'blorm', q: 1, r: 3 },
        ],
      }),
    ).toThrow();
  });

  it('createState rejects an unknown kind', () => {
    expect(() => createState({ pieces: [{ team: 'slime', kind: 'king' as Kind, q: 0, r: 3 }] })).toThrow();
  });

  it('createState rejects an unknown team / toMove', () => {
    expect(() => createState({ pieces: [{ team: 'green' as Team, kind: 'zoop', q: 0, r: 3 }] })).toThrow();
    expect(() => createState({ pieces: [], toMove: 'green' as Team })).toThrow();
  });

  it('exported rule constants are frozen (mutating them would silently change the rules)', () => {
    expect(Object.isFrozen(RIFT)).toBe(true);
    expect(Object.isFrozen(DIRECTIONS)).toBe(true);
    expect(Object.isFrozen(PROMOTION_ROW)).toBe(true);
  });
});
