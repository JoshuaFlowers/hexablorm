// Stage E1b (subagent B): what a move does, and how the game ends. Rules 2, 5, 8 (effects), 9-12.
import { addCoord, cellKey, isOnBoard, PROMOTION_ROW, RIFT } from './board';
import type { Coord, GameState, Move, MoveRecord, Piece, Status, Team } from './types';

const other = (t: Team): Team => (t === 'slime' ? 'void' : 'slime');
const copy = (c: Coord): Coord => ({ q: c.q, r: c.r });

/** Rule 5: a Nubbin on its own team's last row becomes a Zoop. Returns true if it promoted. */
function promoteIfNeeded(pieces: Record<string, Piece>, at: Coord): boolean {
  const k = cellKey(at);
  const p = pieces[k];
  if (p && p.kind === 'nubbin' && at.r === PROMOTION_ROW[p.team]) {
    pieces[k] = { team: p.team, kind: 'zoop' };
    return true;
  }
  return false;
}

/**
 * Assumes `move` is legal. Moves the piece; resolves capture / Oomf push / push-off;
 * then promotion (mover or pushed Nubbin, by ITS OWN team's PROMOTION_ROW).
 * quietMoves = 0 if a piece left the game, else +1. Appends a MoveRecord. Flips toMove.
 * Returns status { state: 'playing' }. Never mutates `state`.
 */
export function applyMoveUnchecked(state: GameState, move: Move): GameState {
  const from = copy(move.from);
  const to = copy(move.to);
  const fromKey = cellKey(from);
  const toKey = cellKey(to);
  const mover = state.pieces[fromKey];
  if (!mover) throw new Error(`applyMoveUnchecked: no piece on ${fromKey}`);

  const pieces: Record<string, Piece> = { ...state.pieces };
  const target = pieces[toKey];
  let removed: MoveRecord['removed'] = null;
  let push: MoveRecord['push'] = null;
  let pushedTo: Coord | null = null;

  if (target && mover.kind === 'oomf') {
    // Rule 8: push one step further in the same direction; off the board = out of the game.
    const dest = addCoord(to, { q: to.q - from.q, r: to.r - from.r });
    if (isOnBoard(dest)) {
      pieces[cellKey(dest)] = target;
      pushedTo = copy(dest);
    } else {
      removed = { piece: target, at: copy(to) };
    }
    push = { from: copy(to), to: pushedTo };
  } else if (target) {
    // Rule 2: capture.
    removed = { piece: target, at: copy(to) };
  }

  delete pieces[fromKey];
  pieces[toKey] = mover;

  let promotedAt: Coord | null = null;
  if (promoteIfNeeded(pieces, to)) promotedAt = copy(to);
  if (pushedTo && promoteIfNeeded(pieces, pushedTo)) promotedAt = copy(pushedTo);

  const record: MoveRecord = {
    move: { from, to },
    team: mover.team,
    piece: { team: mover.team, kind: mover.kind },
    removed,
    push,
    promotedAt,
  };

  return {
    pieces,
    toMove: other(state.toMove),
    quietMoves: removed ? 0 : state.quietMoves + 1,
    status: { state: 'playing' },
    history: [...state.history, record],
  };
}

/**
 * `state` is the position right after a move (state.toMove = team that moves next).
 * Checks Rule 9 -> 10 -> 11 -> 12 in that order. Rule 11 uses the injected
 * `hasLegalMove` so this module doesn't depend on move generation.
 */
export function evaluateStatus(state: GameState, hasLegalMove: (s: GameState) => boolean): Status {
  const next = state.toMove;

  // Rule 9: a team whose Blorm Blorm is out of the game loses.
  const blormTeams = new Set<Team>();
  for (const p of Object.values(state.pieces)) if (p.kind === 'blorm') blormTeams.add(p.team);
  for (const t of [next, other(next)] as const) {
    if (!blormTeams.has(t)) return { state: 'won', winner: other(t), rule: 9 };
  }

  // Rule 10: the team that moves next wins if its Blorm Blorm is on the Rift.
  const onRift = state.pieces[cellKey(RIFT)];
  if (onRift && onRift.kind === 'blorm' && onRift.team === next) {
    return { state: 'won', winner: next, rule: 10 };
  }

  // Rule 11: the team that moves next loses if it has no legal move.
  if (!hasLegalMove(state)) return { state: 'won', winner: other(next), rule: 11 };

  // Rule 12: 60 plies in a row with nothing leaving the game is a draw.
  if (state.quietMoves >= 60) return { state: 'draw', rule: 12 };

  return { state: 'playing' };
}
