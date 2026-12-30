// Stage E1b (subagent B): what a move does, and how the game ends. Rules 2, 5, 8 (effects), 9-12.
import type { GameState, Move, Status } from './types';

/**
 * Assumes `move` is legal. Moves the piece; resolves capture / Oomf push / push-off;
 * then promotion (mover or pushed Nubbin, by ITS OWN team's PROMOTION_ROW).
 * quietMoves = 0 if a piece left the game, else +1. Appends a MoveRecord. Flips toMove.
 * Returns status { state: 'playing' }. Never mutates `state`.
 */
export function applyMoveUnchecked(state: GameState, move: Move): GameState {
  throw new Error('not implemented: applyMoveUnchecked');
}

/**
 * `state` is the position right after a move (state.toMove = team that moves next).
 * Checks Rule 9 -> 10 -> 11 -> 12 in that order. Rule 11 uses the injected
 * `hasLegalMove` so this module doesn't depend on move generation.
 */
export function evaluateStatus(state: GameState, hasLegalMove: (s: GameState) => boolean): Status {
  throw new Error('not implemented: evaluateStatus');
}
