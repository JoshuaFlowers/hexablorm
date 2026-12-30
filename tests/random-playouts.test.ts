// Property tests: play many seeded random games and check invariants after
// every move. These catch interactions that hand-written cases miss.
// A failure prints the seed + ply so it can be replayed deterministically.
import { describe, expect, it } from 'vitest';
import {
  allCells,
  applyMove,
  checkMove,
  initialState,
  isOnBoard,
  legalMoves,
  parseKey,
  type GameState,
  type Move,
} from '../src/engine';
import { count, mulberry32 } from './helpers';

const GAMES = 300;
// Each removal resets the 60-move counter and there are at most 26 pieces,
// so no game can last longer than this.
const MAX_PLIES = 60 * 27;

function checkInvariants(prev: GameState, next: GameState, move: Move, ctx: string) {
  // pieces only on the board, at most 13 per team
  for (const k of Object.keys(next.pieces)) expect(isOnBoard(parseKey(k)), ctx).toBe(true);
  expect(count(next, 'slime'), ctx).toBeLessThanOrEqual(13);
  expect(count(next, 'void'), ctx).toBeLessThanOrEqual(13);

  // at most one piece leaves per move; Rule 12 counter is consistent with that
  const lost = count(prev) - count(next);
  expect(lost === 0 || lost === 1, ctx).toBe(true);
  expect(next.quietMoves, ctx).toBe(lost === 1 ? 0 : prev.quietMoves + 1);
  expect(next.history.at(-1)!.removed !== null, ctx).toBe(lost === 1);
  expect(next.history).toHaveLength(prev.history.length + 1);

  // the mover's piece ends up on `to` (Oomf takes the pushed piece's place too)
  const mover = prev.pieces[`${move.from.q},${move.from.r}`]!;
  const landed = next.pieces[`${move.to.q},${move.to.r}`];
  expect(landed?.team, ctx).toBe(mover.team);
  expect(next.pieces[`${move.from.q},${move.from.r}`], ctx).toBeUndefined();

  // no Nubbin is ever left on its last row (Rule 5)
  for (const [k, p] of Object.entries(next.pieces)) {
    if (p.kind !== 'nubbin') continue;
    const { r } = parseKey(k);
    expect(r, ctx).not.toBe(p.team === 'slime' ? -5 : 5);
  }

  // turn alternates
  expect(next.toMove, ctx).not.toBe(prev.toMove);

  // status is consistent with the rules
  const blorms = (t: 'slime' | 'void') => count(next, t, 'blorm');
  if (next.status.state === 'playing') {
    expect(blorms('slime'), ctx).toBe(1);
    expect(blorms('void'), ctx).toBe(1);
    expect(legalMoves(next).length, ctx).toBeGreaterThan(0); // else Rule 11
    expect(next.quietMoves, ctx).toBeLessThan(60); // else Rule 12
    expect(next.pieces['0,0']?.kind === 'blorm' && next.pieces['0,0']?.team === next.toMove, ctx)
      .toBe(false); // else Rule 10
  } else if (next.status.state === 'won' && next.status.rule === 9) {
    const loser = next.status.winner === 'slime' ? 'void' : 'slime';
    expect(blorms(loser), ctx).toBe(0);
  } else if (next.status.state === 'won' && next.status.rule === 10) {
    expect(next.status.winner, ctx).toBe(next.toMove);
    expect(next.pieces['0,0'], ctx).toEqual({ team: next.toMove, kind: 'blorm' });
  } else if (next.status.state === 'won' && next.status.rule === 11) {
    expect(next.status.winner, ctx).toBe(prev.toMove);
  } else if (next.status.state === 'draw') {
    expect(next.quietMoves, ctx).toBe(60);
  }
}

type Policy = (s: GameState, ms: Move[], rand: () => number) => Move;

const uniform: Policy = (_s, ms, rand) => ms[Math.floor(rand() * ms.length)]!;

/** Plays like someone who wants to win: take a Blorm Blorm if possible, else usually
 *  walk the own Blorm Blorm toward the Rift, else capture, else random. Exercises Rule 10. */
const purposeful: Policy = (s, ms, rand) => {
  const target = (m: Move) => s.pieces[`${m.to.q},${m.to.r}`];
  const kill = ms.find((m) => target(m)?.kind === 'blorm' && target(m)?.team !== s.toMove);
  if (kill) return kill;
  const dist = (q: number, r: number) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  const toRift = ms.filter(
    (m) =>
      s.pieces[`${m.from.q},${m.from.r}`]?.kind === 'blorm' &&
      dist(m.to.q, m.to.r) < dist(m.from.q, m.from.r),
  );
  if (toRift.length && rand() < 0.7) return uniform(s, toRift, rand);
  const caps = ms.filter((m) => target(m) && target(m)!.team !== s.toMove);
  if (caps.length && rand() < 0.5) return uniform(s, caps, rand);
  return uniform(s, ms, rand);
};

function runGames(policy: Policy, games: number, seedBase: number): Record<string, number> {
  const endings: Record<string, number> = {};
  for (let seed = seedBase; seed < seedBase + games; seed++) {
    const rand = mulberry32(seed);
    let s = initialState();
    let ply = 0;
    while (s.status.state === 'playing') {
      const m = policy(s, legalMoves(s), rand);
      const ctx = `seed=${seed} ply=${ply} move=${JSON.stringify(m)}`;
      expect(checkMove(s, m), ctx).toEqual({ ok: true });
      const next = applyMove(s, m);
      checkInvariants(s, next, m, ctx);
      s = next;
      ply++;
      expect(ply, `seed=${seed} did not terminate`).toBeLessThanOrEqual(MAX_PLIES);
    }
    const key = s.status.state === 'draw' ? 'draw' : `rule${s.status.rule}`;
    endings[key] = (endings[key] ?? 0) + 1;
  }
  return endings;
}

describe('random playouts', () => {
  it('purposeful games: invariants hold and both win conditions (Rule 9 and Rule 10) actually occur', () => {
    const endings = runGames(purposeful, 150, 10_000);
    expect(endings.rule9 ?? 0).toBeGreaterThan(0);
    expect(endings.rule10 ?? 0).toBeGreaterThan(0);
  });


  it(`${GAMES} uniformly random games: every invariant holds and every game terminates`, () => {
    const endings = runGames(uniform, GAMES, 1);
    expect(Object.keys(endings).length).toBeGreaterThan(1);
  });

  it('checkMove agrees exactly with legalMoves for every (own piece, any cell) pair', () => {
    const cells = allCells();
    for (let seed = 1; seed <= 20; seed++) {
      const rand = mulberry32(seed * 7919);
      let s = initialState();
      for (let ply = 0; ply < 40 && s.status.state === 'playing'; ply++) {
        const mk = (m: Move) => `${m.from.q},${m.from.r}>${m.to.q},${m.to.r}`;
        const legal = new Set(legalMoves(s).map(mk));
        for (const [k, p] of Object.entries(s.pieces)) {
          if (p.team !== s.toMove) continue;
          const from = parseKey(k);
          for (const to of cells) {
            const m: Move = { from, to };
            expect(checkMove(s, m).ok, `seed=${seed} ply=${ply} ${JSON.stringify(m)}`).toBe(
              legal.has(mk(m)),
            );
          }
        }
        const ms = legalMoves(s);
        s = applyMove(s, ms[Math.floor(rand() * ms.length)]!);
      }
    }
  });

  it('checkMove rejects every move from an empty cell or an enemy piece (full 91x91 grid, a few positions)', () => {
    const cells = allCells();
    for (let seed = 1; seed <= 3; seed++) {
      const rand = mulberry32(seed);
      let s = initialState();
      for (let ply = 0; ply < 10 && s.status.state === 'playing'; ply++) s = applyMove(s, uniform(s, legalMoves(s), rand));
      for (const from of cells) {
        const p = s.pieces[`${from.q},${from.r}`];
        if (p?.team === s.toMove) continue;
        for (const to of cells) expect(checkMove(s, { from, to }).ok).toBe(false);
      }
    }
  });
});
