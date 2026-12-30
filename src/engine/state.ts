// Building, reading and displaying positions. No move logic here.
import { BOARD_RADIUS, cellKey, isOnBoard, RIFT } from './board';
import type { Coord, CreateStateOptions, GameState, Kind, Piece, PlacedPiece, Team } from './types';

/** Slime's starting cells, straight from the spec. Void = Slime rotated 180° (q,r) -> (-q,-r). */
const SLIME_START: readonly [Kind, number, number][] = [
  ['blorm', -3, 5],
  ['zoop', -5, 5], ['zoop', 0, 5],
  ['sproink', -4, 5], ['sproink', -1, 5],
  ['oomf', -2, 5],
  ['nubbin', -5, 4], ['nubbin', -4, 4], ['nubbin', -3, 4], ['nubbin', -2, 4],
  ['nubbin', -1, 4], ['nubbin', 0, 4], ['nubbin', 1, 4],
];

export function initialState(): GameState {
  const pieces: PlacedPiece[] = [];
  for (const [kind, q, r] of SLIME_START) {
    pieces.push({ team: 'slime', kind, q, r });
    pieces.push({ team: 'void', kind, q: -q, r: -r });
  }
  return createState({ pieces, toMove: 'slime' });
}

const TEAMS: readonly Team[] = ['slime', 'void'];
const KINDS: readonly Kind[] = ['blorm', 'nubbin', 'zoop', 'sproink', 'oomf'];

/**
 * Build an arbitrary position (tests, puzzles, UI save/load). Throws on anything that could
 * not be a real position's data: off-board or duplicate cells, unknown team/kind/toMove,
 * more than one Blorm Blorm per team, bad quietMoves. Does not evaluate end rules.
 */
export function createState(opts: CreateStateOptions): GameState {
  const pieces: Record<string, Piece> = {};
  const toMove = opts.toMove ?? 'slime';
  if (!TEAMS.includes(toMove)) throw new Error(`createState: unknown toMove ${String(toMove)}`);
  const blorms: Record<Team, number> = { slime: 0, void: 0 };
  for (const p of opts.pieces) {
    if (!TEAMS.includes(p.team)) throw new Error(`createState: unknown team ${String(p.team)}`);
    if (!KINDS.includes(p.kind)) throw new Error(`createState: unknown kind ${String(p.kind)}`);
    if (p.kind === 'blorm' && ++blorms[p.team] > 1) {
      throw new Error(`createState: ${p.team} has more than one Blorm Blorm`);
    }
    const at = { q: p.q, r: p.r };
    if (!isOnBoard(at)) throw new Error(`createState: ${cellKey(at)} is not on the board`);
    const k = cellKey(at);
    if (pieces[k]) throw new Error(`createState: two pieces on ${k}`);
    pieces[k] = { team: p.team, kind: p.kind };
  }
  const quietMoves = opts.quietMoves ?? 0;
  if (!Number.isInteger(quietMoves) || quietMoves < 0) {
    throw new Error(`createState: quietMoves must be a non-negative integer`);
  }
  return {
    pieces,
    toMove,
    quietMoves,
    status: { state: 'playing' },
    history: [],
  };
}

export function getPiece(state: GameState, c: Coord): Piece | undefined {
  return state.pieces[cellKey(c)];
}

const LETTER: Record<Kind, string> = { blorm: 'b', nubbin: 'n', zoop: 'z', sproink: 's', oomf: 'o' };

/** Text board: 11 lines, r=-5 first, each row indented by |r|. UPPERCASE = Slime, lowercase = Void. */
export function renderAscii(state: GameState): string {
  const lines: string[] = [];
  for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r++) {
    const cells: string[] = [];
    for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q++) {
      if (!isOnBoard({ q, r })) continue;
      const p = getPiece(state, { q, r });
      if (p) cells.push(p.team === 'slime' ? LETTER[p.kind].toUpperCase() : LETTER[p.kind]);
      else cells.push(q === RIFT.q && r === RIFT.r ? '*' : '.');
    }
    lines.push(' '.repeat(Math.abs(r)) + cells.join(' '));
  }
  return lines.join('\n');
}
