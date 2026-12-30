// Hexablorm engine: public API. Composes board / state / movegen / apply.
import { applyMoveUnchecked, evaluateStatus } from './apply';
import { cellKey, isOnBoard, parseKey } from './board';
import { pieceTargets } from './movegen';
import { getPiece } from './state';
import type { Coord, GameState, Move, MoveCheck } from './types';

export * from './types';
export {
  BOARD_RADIUS,
  RIFT,
  DIRECTIONS,
  SPROINK_JUMPS,
  PROMOTION_ROW,
  cellKey,
  parseKey,
  addCoord,
  isOnBoard,
  allCells,
  hexDistance,
  toPixel,
} from './board';
export { initialState, createState, getPiece, renderAscii } from './state';

export class IllegalMoveError extends Error {
  constructor(public readonly reason: string) {
    super(`Illegal move: ${reason}`);
    this.name = 'IllegalMoveError';
  }
}

/** Legal moves for the piece on `from` ([] if game over or not the mover's piece). UI highlighting. */
export function legalMovesFrom(state: GameState, from: Coord): Move[] {
  if (state.status.state !== 'playing' || !isOnBoard(from)) return [];
  const p = getPiece(state, from);
  if (!p || p.team !== state.toMove) return [];
  return pieceTargets(state, from);
}

/** All legal moves for the team to move. [] if the game is over. */
export function legalMoves(state: GameState): Move[] {
  if (state.status.state !== 'playing') return [];
  const out: Move[] = [];
  for (const [k, p] of Object.entries(state.pieces)) {
    if (p.team === state.toMove) out.push(...pieceTargets(state, parseKey(k)));
  }
  return out;
}

/** Is this move legal? If not, a human-readable reason (shown by the UI). */
export function checkMove(state: GameState, move: Move): MoveCheck {
  const no = (reason: string): MoveCheck => ({ ok: false, reason });
  if (state.status.state !== 'playing') return no('the game is over');
  if (!isOnBoard(move.from) || !isOnBoard(move.to)) return no('that cell is not on the board');
  const p = getPiece(state, move.from);
  if (!p) return no('there is no piece there');
  if (p.team !== state.toMove) return no(`it is ${state.toMove}'s turn`);
  if (move.from.q === move.to.q && move.from.r === move.to.r) return no('you must move (no passing)');
  const toKey = cellKey(move.to);
  if (!pieceTargets(state, move.from).some((m) => cellKey(m.to) === toKey)) {
    return no(`a ${p.kind} can't move there`);
  }
  return { ok: true };
}

/** Apply a legal move and evaluate Rules 9-12. Throws IllegalMoveError if illegal. Never mutates `state`. */
export function applyMove(state: GameState, move: Move): GameState {
  const check = checkMove(state, move);
  if (!check.ok) throw new IllegalMoveError(check.reason);
  const next = applyMoveUnchecked(state, move);
  return { ...next, status: evaluateStatus(next, (s) => legalMoves(s).length > 0) };
}
