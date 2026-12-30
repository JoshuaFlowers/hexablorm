// All UI logic, as pure functions over an immutable UiState. No DOM here, so it is unit-tested directly.
import {
  applyMove,
  checkMove,
  getPiece,
  initialState,
  isOnBoard,
  legalMovesFrom,
  type Coord,
  type GameState,
  type MoveRecord,
  type Status,
} from '../engine';

export interface UiState {
  /** Every position so far; the last one is current. Undo = pop. */
  readonly stack: readonly GameState[];
  readonly selected: Coord | null;
  /** Feedback for the player, e.g. why a move was rejected. */
  readonly message: string | null;
}

export type TargetKind = 'move' | 'capture' | 'push' | 'push-off';
export interface Target {
  readonly to: Coord;
  readonly kind: TargetKind;
}

export function newGame(start: GameState = initialState()): UiState {
  return { stack: [start], selected: null, message: null };
}

export function current(ui: UiState): GameState {
  return ui.stack[ui.stack.length - 1]!;
}

const same = (a: Coord | null, b: Coord) => a !== null && a.q === b.q && a.r === b.r;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Handle a click on a board cell. */
export function click(ui: UiState, cell: Coord): UiState {
  const s = current(ui);
  if (s.status.state !== 'playing') return { ...ui, selected: null, message: 'The game is over. Start a new game or undo.' };
  const piece = getPiece(s, cell);

  if (ui.selected) {
    if (same(ui.selected, cell)) return { ...ui, selected: null, message: null };
    if (piece && piece.team === s.toMove) return select(ui, s, cell);
    const move = { from: ui.selected, to: cell };
    const check = checkMove(s, move);
    if (!check.ok) return { ...ui, selected: null, message: `Can't move there: ${check.reason}.` };
    return { stack: [...ui.stack, applyMove(s, move)], selected: null, message: null };
  }

  if (!piece) return { ...ui, message: null };
  if (piece.team !== s.toMove) return { ...ui, message: `It's ${cap(s.toMove)}'s turn.` };
  return select(ui, s, cell);
}

function select(ui: UiState, s: GameState, cell: Coord): UiState {
  const p = getPiece(s, cell)!;
  const none = legalMovesFrom(s, cell).length === 0;
  return { ...ui, selected: cell, message: none ? `That ${pieceName(p.kind)} has no legal moves.` : null };
}

export function undo(ui: UiState): UiState {
  if (ui.stack.length <= 1) return ui;
  return { stack: ui.stack.slice(0, -1), selected: null, message: null };
}

/** Where the selected piece can go, classified so the board can style each target. */
export function targets(ui: UiState): Target[] {
  if (!ui.selected) return [];
  const s = current(ui);
  const from = ui.selected;
  const mover = getPiece(s, from);
  return legalMovesFrom(s, from).map(({ to }) => {
    const there = getPiece(s, to);
    if (!there) return { to, kind: 'move' as const };
    if (mover?.kind !== 'oomf') return { to, kind: 'capture' as const };
    const behind = { q: 2 * to.q - from.q, r: 2 * to.r - from.r };
    return { to, kind: isOnBoard(behind) ? ('push' as const) : ('push-off' as const) };
  });
}

// ---------- Text for the UI ----------

const NAMES = { blorm: 'Blorm Blorm', nubbin: 'Nubbin', zoop: 'Zoop', sproink: 'Sproink', oomf: 'Oomf' } as const;
export const pieceName = (k: keyof typeof NAMES) => NAMES[k];
export const teamName = (t: 'slime' | 'void') => cap(t);

export function statusText(s: GameState): string {
  const st: Status = s.status;
  if (st.state === 'playing') return `${teamName(s.toMove)} to move`;
  if (st.state === 'draw') return 'Draw: 60 moves in a row without a piece leaving the game (Rule 12)';
  const why = {
    9: `the ${st.winner === 'slime' ? 'Void' : 'Slime'} Blorm Blorm is out of the game (Rule 9)`,
    10: `the ${teamName(st.winner)} Blorm Blorm held the Rift (Rule 10)`,
    11: `${st.winner === 'slime' ? 'Void' : 'Slime'} has no legal move (Rule 11)`,
  }[st.rule];
  return `${teamName(st.winner)} wins: ${why}`;
}

const fmt = (c: Coord) => `(${c.q},${c.r})`;

export function describeMove(rec: MoveRecord, index: number): string {
  let t = `${index}. ${teamName(rec.team)} ${pieceName(rec.piece.kind)} ${fmt(rec.move.from)} → ${fmt(rec.move.to)}`;
  if (rec.push) {
    const who = rec.removed ? rec.removed.piece : null;
    t += rec.push.to ? `, pushes ${fmt(rec.push.from)} → ${fmt(rec.push.to)}` : `, pushes ${teamName(who!.team)} ${pieceName(who!.kind)} off the board`;
  } else if (rec.removed) {
    t += `, takes ${teamName(rec.removed.piece.team)} ${pieceName(rec.removed.piece.kind)}`;
  }
  if (rec.promotedAt) t += `, Nubbin becomes a Zoop at ${fmt(rec.promotedAt)}`;
  return t;
}
