import {
  applyMove,
  createState,
  getPiece,
  legalMovesFrom,
  type GameState,
  type Kind,
  type PlacedPiece,
  type Team,
} from '../src/engine';

export type P = [Team, Kind, number, number];

/** Default kings, parked in far corners so they don't interfere with most tests. */
export const SLIME_BLORM: P = ['slime', 'blorm', -5, 5];
export const VOID_BLORM: P = ['void', 'blorm', 5, -5];

const toPlaced = ([team, kind, q, r]: P): PlacedPiece => ({ team, kind, q, r });

/** Position with the given pieces. Adds the default Blorm Blorms unless `withBlorms: false`. */
export function setup(
  pieces: P[],
  opts: { toMove?: Team; quietMoves?: number; withBlorms?: boolean } = {},
): GameState {
  const all = opts.withBlorms === false ? pieces : [SLIME_BLORM, VOID_BLORM, ...pieces];
  return createState({
    pieces: all.map(toPlaced),
    toMove: opts.toMove ?? 'slime',
    quietMoves: opts.quietMoves ?? 0,
  });
}

/** Sorted "q,r" target cells of the piece at (q,r). */
export function targets(state: GameState, q: number, r: number): string[] {
  return legalMovesFrom(state, { q, r })
    .map((m) => `${m.to.q},${m.to.r}`)
    .sort();
}

export const keys = (...cells: [number, number][]): string[] =>
  cells.map(([q, r]) => `${q},${r}`).sort();

export function play(state: GameState, fq: number, fr: number, tq: number, tr: number): GameState {
  return applyMove(state, { from: { q: fq, r: fr }, to: { q: tq, r: tr } });
}

export const at = (state: GameState, q: number, r: number) => getPiece(state, { q, r });

export function count(state: GameState, team?: Team, kind?: Kind): number {
  return Object.values(state.pieces).filter(
    (p) => (team === undefined || p.team === team) && (kind === undefined || p.kind === kind),
  ).length;
}

/** Deterministic PRNG so random-playout failures are reproducible by seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
