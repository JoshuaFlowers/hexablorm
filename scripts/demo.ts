// Headless demo: plays a seeded game of Hexablorm and prints the board after every move.
// Usage: npm run demo [seed] [--quiet]   (--quiet prints only the final position)
import { applyMove, initialState, legalMoves, renderAscii, type GameState } from '../src/engine';

const args = process.argv.slice(2);
const seed = Number(args.find((a) => /^\d+$/.test(a)) ?? 1);
const quiet = args.includes('--quiet');

function mulberry32(s: number): () => number {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RULE_TEXT: Record<number, string> = {
  9: 'the other Blorm Blorm left the game',
  10: 'Blorm Blorm on the Rift at the start of its turn',
  11: 'the other team had no legal move',
};

const rand = mulberry32(seed);
let s: GameState = initialState();
console.log(`Hexablorm headless demo, seed ${seed}. UPPERCASE = Slime, lowercase = Void, * = Rift\n`);
if (!quiet) console.log(renderAscii(s) + '\n');

while (s.status.state === 'playing') {
  const ms = legalMoves(s);
  const m = ms[Math.floor(rand() * ms.length)]!;
  s = applyMove(s, m);
  const rec = s.history.at(-1)!;
  const extra = [
    rec.removed && `removes ${rec.removed.piece.team} ${rec.removed.piece.kind}`,
    rec.push && (rec.push.to ? 'push' : 'push OFF the board'),
    rec.promotedAt && 'promotion to Zoop',
  ].filter(Boolean).join(', ');
  if (!quiet) {
    console.log(`${s.history.length}. ${rec.team} ${rec.piece.kind} (${m.from.q},${m.from.r}) -> (${m.to.q},${m.to.r})${extra ? '  [' + extra + ']' : ''}`);
    console.log(renderAscii(s) + '\n');
  }
}

if (quiet) console.log(renderAscii(s) + '\n');
const st = s.status;
console.log(
  st.state === 'draw'
    ? `Draw after ${s.history.length} moves (Rule 12: 60 moves without a piece leaving).`
    : `${st.winner} wins after ${s.history.length} moves (Rule ${st.rule}: ${RULE_TEXT[st.rule]}).`,
);
