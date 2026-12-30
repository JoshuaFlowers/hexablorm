// Public types for the Hexablorm engine. The engine is pure + immutable:
// every function takes a GameState and returns a new one, never mutating.
// This is deliberate so the UI (stage 2) gets undo / history / React-style
// re-rendering for free.

export type Team = 'slime' | 'void';
export type Kind = 'blorm' | 'nubbin' | 'zoop' | 'sproink' | 'oomf';

export interface Coord {
  readonly q: number;
  readonly r: number;
}

/** "q,r" — used as the key of GameState.pieces. */
export type CellKey = string;

export interface Piece {
  readonly team: Team;
  readonly kind: Kind;
}

export interface PlacedPiece extends Piece {
  readonly q: number;
  readonly r: number;
}

/** A move is fully determined by from/to (promotion is forced, pushes are implied). */
export interface Move {
  readonly from: Coord;
  readonly to: Coord;
}

/** What happened on a move — for the UI (animations, move log) and for tests. */
export interface MoveRecord {
  readonly move: Move;
  readonly team: Team;
  /** The piece that moved, as it was before the move. */
  readonly piece: Piece;
  /** A piece that left the game: captured, or pushed off the board. At most one per move. */
  readonly removed: { readonly piece: Piece; readonly at: Coord } | null;
  /** Oomf push: where the pushed piece went (null = off the board). */
  readonly push: { readonly from: Coord; readonly to: Coord | null } | null;
  /** Cell where a Nubbin turned into a Zoop on this move (mover or pushed piece). */
  readonly promotedAt: Coord | null;
}

export type Status =
  | { readonly state: 'playing' }
  | { readonly state: 'won'; readonly winner: Team; readonly rule: 9 | 10 | 11 }
  | { readonly state: 'draw'; readonly rule: 12 };

export interface GameState {
  /** Plain object (not Map) so the state is JSON-serialisable for the UI. */
  readonly pieces: Readonly<Record<CellKey, Piece>>;
  readonly toMove: Team;
  /** Consecutive moves in which no piece left the game (Rule 12). */
  readonly quietMoves: number;
  readonly status: Status;
  readonly history: readonly MoveRecord[];
}

export type MoveCheck = { readonly ok: true } | { readonly ok: false; readonly reason: string };

export interface CreateStateOptions {
  pieces: readonly PlacedPiece[];
  toMove?: Team; // default 'slime'
  quietMoves?: number; // default 0
}
