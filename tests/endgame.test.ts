// Rules 9-12: how a game ends (checked after every move, in order).
import { describe, expect, it } from 'vitest';
import {
  applyMove,
  checkMove,
  createState,
  initialState,
  legalMoves,
  legalMovesFrom,
  type GameState,
} from '../src/engine';
import { at, play, setup, type P } from './helpers';

const won = (winner: 'slime' | 'void', rule: 9 | 10 | 11) => ({ state: 'won', winner, rule });

function expectOver(s: GameState) {
  expect(legalMoves(s)).toEqual([]);
  expect(legalMovesFrom(s, { q: -5, r: 5 })).toEqual([]);
  const anyMove = { from: { q: 0, r: 0 }, to: { q: 0, r: -1 } };
  expect(checkMove(s, anyMove).ok).toBe(false);
  expect(() => applyMove(s, anyMove)).toThrow();
}

describe('Rule 9: Blorm Blorm out of the game', () => {
  it('capturing the enemy Blorm Blorm wins (and beats Rule 11 — Void has no pieces left)', () => {
    const s = play(setup([['slime', 'zoop', 5, -3]]), 5, -3, 5, -5);
    expect(s.status).toEqual(won('slime', 9));
    expectOver(s);
  });

  it('pushing the enemy Blorm Blorm off the board wins', () => {
    const s = play(setup([['slime', 'oomf', 4, -5]]), 4, -5, 5, -5);
    expect(s.status).toEqual(won('slime', 9));
  });

  it('pushing your OWN Blorm Blorm off the board loses', () => {
    const s = play(setup([['slime', 'oomf', -4, 5]]), -4, 5, -5, 5);
    expect(at(s, -5, 5)).toEqual({ team: 'slime', kind: 'oomf' });
    expect(s.status).toEqual(won('void', 9));
  });

  it('there is no check: you may walk your Blorm Blorm into danger', () => {
    const s0 = setup([['void', 'zoop', -5, 2]]);
    const s1 = play(s0, -5, 5, -5, 4); // now attacked by the Zoop
    expect(s1.status.state).toBe('playing');
    const s2 = play(s1, -5, 2, -5, 4);
    expect(s2.status).toEqual(won('void', 9));
  });

  it('Rule 9 is checked before Rule 10', () => {
    // Void Blorm already on the Rift; Slime pushes its own Blorm off.
    const s0 = setup(
      [['slime', 'blorm', -5, 5], ['slime', 'oomf', -4, 5], ['void', 'blorm', 0, 0]],
      { withBlorms: false },
    );
    expect(play(s0, -4, 5, -5, 5).status).toEqual(won('void', 9));
  });
});

describe('Rule 10: Blorm Blorm on the Rift when your turn starts', () => {
  const base = () =>
    setup([['slime', 'blorm', 0, 1], ['void', 'blorm', 5, -5]], { withBlorms: false });

  it('stepping onto the Rift does not win immediately; surviving one enemy turn does', () => {
    const s1 = play(base(), 0, 1, 0, 0);
    expect(s1.status.state).toBe('playing');
    const s2 = play(s1, 5, -5, 4, -5);
    expect(s2.status).toEqual(won('slime', 10));
    expectOver(s2);
  });

  it('the enemy can stop it by capturing the Blorm Blorm on the Rift', () => {
    const s0 = setup(
      [['slime', 'blorm', 0, 1], ['void', 'blorm', 5, -5], ['void', 'zoop', 0, -3]],
      { withBlorms: false },
    );
    const s1 = play(s0, 0, 1, 0, 0);
    const s2 = play(s1, 0, -3, 0, 0);
    expect(s2.status).toEqual(won('void', 9));
  });

  it('the enemy can stop it by pushing the Blorm Blorm off the Rift', () => {
    const s0 = setup(
      [['slime', 'blorm', 0, 1], ['void', 'blorm', 5, -5], ['void', 'oomf', 0, -1]],
      { withBlorms: false },
    );
    const s1 = play(s0, 0, 1, 0, 0);
    const s2 = play(s1, 0, -1, 0, 0); // pushes Slime Blorm back to (0,1)
    expect(at(s2, 0, 1)).toEqual({ team: 'slime', kind: 'blorm' });
    expect(s2.status.state).toBe('playing');
  });

  it('pushing the ENEMY Blorm Blorm onto the Rift makes the enemy win (literal reading of Rule 10)', () => {
    const s0 = setup(
      [['slime', 'blorm', -5, 5], ['slime', 'oomf', 2, 0], ['void', 'blorm', 1, 0]],
      { withBlorms: false },
    );
    const s1 = play(s0, 2, 0, 1, 0);
    expect(at(s1, 0, 0)).toEqual({ team: 'void', kind: 'blorm' });
    expect(s1.status).toEqual(won('void', 10));
  });

  it('only the Blorm Blorm counts — another piece on the Rift does nothing', () => {
    const s0 = setup([['slime', 'zoop', 0, 2]]);
    const s1 = play(s0, 0, 2, 0, 0);
    const s2 = play(s1, 5, -5, 4, -5);
    expect(s2.status.state).toBe('playing');
  });
});

describe('Rule 11: no legal move loses', () => {
  it('Rule 10 is checked before Rule 11 (Blorm on the Rift but completely stuck still wins)', () => {
    // Void Blorm on the Rift ringed by its own Nubbins, all blocked by Slime Nubbins on row 2.
    const s0 = setup(
      [
        ['slime', 'blorm', -5, 5],
        ['void', 'blorm', 0, 0],
        ...([[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [-1, 1], [1, 1], [-2, 1]] as const).map(
          ([q, r]): P => ['void', 'nubbin', q, r],
        ),
        ...([[0, 2], [-1, 2], [-2, 2], [1, 2], [-3, 2]] as const).map(
          ([q, r]): P => ['slime', 'nubbin', q, r],
        ),
      ],
      { withBlorms: false },
    );
    expect(legalMoves({ ...s0, toMove: 'void' })).toEqual([]);
    expect(play(s0, -5, 5, -4, 5).status).toEqual(won('void', 10));
  });

  // Void Blorm in the corner, boxed in by its own Nubbins, whose forward cells
  // are blocked by Slime Nubbins and whose sideways cells hold no enemies.
  const boxed = (toMove: 'slime' | 'void') =>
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
      { toMove },
    );

  it('sanity: in that position Void has no legal moves', () => {
    expect(legalMoves(boxed('void'))).toEqual([]);
  });

  it('leaving the opponent with no legal move wins', () => {
    const s = play(boxed('slime'), -5, 5, -4, 5);
    expect(s.status).toEqual(won('slime', 11));
    expectOver(s);
  });
});

describe('Rule 12: 60 moves in a row with nothing leaving the game is a draw', () => {
  it('counts quiet moves from the start', () => {
    let s = initialState();
    s = play(s, -2, 4, -2, 3);
    expect(s.quietMoves).toBe(1);
    s = play(s, 2, -4, 2, -3);
    expect(s.quietMoves).toBe(2);
  });

  it('the 60th quiet move is a draw; the 59th is not', () => {
    const s58 = setup([], { quietMoves: 58 });
    const s59 = play(s58, -5, 5, -4, 5);
    expect(s59.quietMoves).toBe(59);
    expect(s59.status.state).toBe('playing');
    const s60 = play(s59, 5, -5, 4, -5);
    expect(s60.status).toEqual({ state: 'draw', rule: 12 });
    expectOver(s60);
  });

  it('a capture on the 60th move resets the counter instead', () => {
    const s0 = setup([['slime', 'zoop', 0, 2], ['void', 'nubbin', 0, 0]], { quietMoves: 59 });
    const s1 = play(s0, 0, 2, 0, 0);
    expect(s1.status.state).toBe('playing');
    expect(s1.quietMoves).toBe(0);
  });

  it('a push that stays on the board does NOT reset the counter', () => {
    const s0 = setup([['slime', 'oomf', 0, 2], ['void', 'nubbin', 1, 2]], { quietMoves: 7 });
    expect(play(s0, 0, 2, 1, 2).quietMoves).toBe(8);
  });

  it('a promotion does NOT reset the counter (no piece left the game)', () => {
    const s0 = setup([['slime', 'nubbin', 2, -4]], { quietMoves: 5 });
    expect(play(s0, 2, -4, 2, -5).quietMoves).toBe(6);
  });

  it('Blorms shuffling back and forth from a fresh count: draw after exactly 60 moves', () => {
    let s = setup([]);
    for (let i = 0; i < 60; i++) {
      expect(s.status.state).toBe('playing');
      const even = Math.floor(i / 2) % 2 === 0;
      s =
        i % 2 === 0
          ? even ? play(s, -5, 5, -4, 5) : play(s, -4, 5, -5, 5)
          : even ? play(s, 5, -5, 4, -5) : play(s, 4, -5, 5, -5);
    }
    expect(s.history).toHaveLength(60);
    expect(s.status).toEqual({ state: 'draw', rule: 12 });
  });

  it('Rule 10 is checked before Rule 12', () => {
    const s0 = setup(
      [['slime', 'blorm', -5, 5], ['void', 'blorm', 0, 0]],
      { withBlorms: false, quietMoves: 59 },
    );
    expect(play(s0, -5, 5, -4, 5).status).toEqual(won('void', 10));
  });
});

describe('scripted full game from the opening', () => {
  it('Slime Sproink hops across and captures the Void Blorm Blorm in 4 moves', () => {
    let s = initialState();
    s = play(s, -1, 5, 0, 2); //   Slime Sproink (+1,-3)
    s = play(s, -1, -4, -1, -3); // Void Nubbin
    s = play(s, 0, 2, 3, 0); //    Slime Sproink (+3,-2)
    s = play(s, -1, -3, -1, -2); // Void Nubbin
    s = play(s, 3, 0, 4, -3); //   Slime Sproink (+1,-3)
    s = play(s, -1, -2, -1, -1); // Void Nubbin
    expect(s.status.state).toBe('playing');
    s = play(s, 4, -3, 3, -5); //  Slime Sproink (-1,-2) takes the Blorm Blorm
    expect(s.status).toEqual(won('slime', 9));
    expect(s.history).toHaveLength(7);
  });

  it('a state rebuilt with createState plays identically (UI save/load)', () => {
    const s = play(initialState(), -2, 4, -2, 3);
    const rebuilt = createState({
      pieces: Object.entries(s.pieces).map(([k, p]) => {
        const [q, r] = k.split(',').map(Number) as [number, number];
        return { q, r, ...p };
      }),
      toMove: s.toMove,
      quietMoves: s.quietMoves,
    });
    const norm = (st: GameState) => legalMoves(st).map((m) => JSON.stringify(m)).sort();
    expect(norm(rebuilt)).toEqual(norm(s));
  });
});
