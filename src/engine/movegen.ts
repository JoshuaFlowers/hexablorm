// Stage E1a (subagent A): where can a piece go? Rules 3, 4, 6, 7, 8.
import type { Coord, GameState, Move } from './types';

/**
 * Every move the piece on `from` can make by its movement rule, IGNORING whose
 * turn it is and the game status. [] for an empty cell. Never returns an
 * off-board `to`. No duplicates.
 */
export function pieceTargets(state: GameState, from: Coord): Move[] {
  throw new Error('not implemented: pieceTargets');
}
