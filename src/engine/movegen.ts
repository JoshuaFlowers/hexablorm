// Stage E1a (subagent A): where can a piece go? Rules 3, 4, 6, 7, 8.
import { addCoord, cellKey, DIRECTIONS, isOnBoard, SPROINK_JUMPS } from './board';
import type { Coord, GameState, Kind, Move, Piece, Team } from './types';

const at = (state: GameState, c: Coord): Piece | undefined => state.pieces[cellKey(c)];

/** Rule 4: Nubbin forward steps per team; sideways captures are the same for both. */
const NUBBIN_FORWARD: Readonly<Record<Team, readonly Coord[]>> = {
  slime: [{ q: 0, r: -1 }, { q: 1, r: -1 }],
  void: [{ q: 0, r: 1 }, { q: -1, r: 1 }],
};
const NUBBIN_SIDEWAYS: readonly Coord[] = [{ q: -1, r: 0 }, { q: 1, r: 0 }];

/** Rule 2: on the board, and empty or an enemy. */
function canLand(state: GameState, to: Coord, team: Team): boolean {
  return isOnBoard(to) && at(state, to)?.team !== team;
}

/** Rules 3 and 7: fixed offsets, landing on empty or enemy. */
function offsetTargets(state: GameState, from: Coord, team: Team, offsets: readonly Coord[]): Coord[] {
  return offsets.map((d) => addCoord(from, d)).filter((to) => canLand(state, to, team));
}

/** Rule 4: forward onto empty cells only; sideways only to capture an enemy. */
function nubbinTargets(state: GameState, from: Coord, team: Team): Coord[] {
  const forward = NUBBIN_FORWARD[team]
    .map((d) => addCoord(from, d))
    .filter((to) => isOnBoard(to) && !at(state, to));
  const captures = NUBBIN_SIDEWAYS.map((d) => addCoord(from, d)).filter((to) => {
    const p = isOnBoard(to) ? at(state, to) : undefined;
    return p !== undefined && p.team !== team;
  });
  return [...forward, ...captures];
}

/** Rule 6: slide over empty cells; stop before an own piece, or on the first enemy. */
function zoopTargets(state: GameState, from: Coord, team: Team): Coord[] {
  const out: Coord[] = [];
  for (const d of DIRECTIONS) {
    for (let to = addCoord(from, d); isOnBoard(to); to = addCoord(to, d)) {
      const p = at(state, to);
      if (p?.team === team) break;
      out.push(to);
      if (p) break;
    }
  }
  return out;
}

/** Rule 8: one step; an occupied cell is allowed only if the cell behind it is empty or off the board. */
function oomfTargets(state: GameState, from: Coord): Coord[] {
  return DIRECTIONS.filter((d) => {
    const to = addCoord(from, d);
    if (!isOnBoard(to)) return false;
    if (!at(state, to)) return true;
    const behind = addCoord(to, d);
    return !isOnBoard(behind) || !at(state, behind);
  }).map((d) => addCoord(from, d));
}

const GENERATORS: Readonly<Record<Kind, (state: GameState, from: Coord, team: Team) => Coord[]>> = {
  blorm: (s, f, t) => offsetTargets(s, f, t, DIRECTIONS),
  nubbin: nubbinTargets,
  zoop: zoopTargets,
  sproink: (s, f, t) => offsetTargets(s, f, t, SPROINK_JUMPS),
  oomf: (s, f) => oomfTargets(s, f),
};

/**
 * Every move the piece on `from` can make by its movement rule, IGNORING whose
 * turn it is and the game status. [] for an empty cell. Never returns an
 * off-board `to`. No duplicates.
 */
export function pieceTargets(state: GameState, from: Coord): Move[] {
  const piece = at(state, from);
  if (!piece) return [];
  return GENERATORS[piece.kind](state, from, piece.team).map((to) => ({
    from: { q: from.q, r: from.r },
    to: { q: to.q, r: to.r },
  }));
}
