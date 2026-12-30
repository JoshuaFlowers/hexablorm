# Hexablorm

Hexagonal chess with aliens, for two players on one screen. A headless TypeScript engine, plus a browser UI built on it.

## Requirements

Node.js 18 or newer (developed on Node 26).

## Run the game (UI)

```bash
cd hexablorm
npm install        # first time only
npm run dev
```

Open the URL Vite prints (usually **http://localhost:5173**). The page only loads while `npm run dev` is running, so keep that terminal open. If port 5173 is taken, Vite uses the next free port and prints it.

**How to play:** Slime (green, bottom) moves first. Click one of your pieces to see where it can go, then click a highlighted cell.

| Highlight | Meaning |
|---|---|
| gold dot | move |
| red outline | capture |
| orange outline | Oomf push |
| red dashed outline | Oomf pushes the piece off the board |

- The ★ in the middle is the Rift.
- **Undo** steps back one move. **New game** restarts.
- The panel shows whose turn it is, the 60-move draw counter, a legend and the move log.
- A banner names the winner and the rule that ended the game.

**Production build:** `npm run build && npm run preview`. The output goes to `dist/`, a static site that works on any file host.

## Run the engine headless

```bash
npm run demo           # plays a random game (seed 1), printing the board after every move
npm run demo -- 42     # a different seed
npm run demo -- 7 --quiet   # only the final position and the result
```

UPPERCASE letters are Slime, lowercase are Void, and `*` is the Rift. B = Blorm Blorm, N = Nubbin, Z = Zoop, S = Sproink, O = Oomf.

## Tests

```bash
npm test            # all 191 tests (about 15 s, mostly the 450 random playouts)
npm run typecheck   # strict TypeScript
```

| File | Covers |
|---|---|
| `tests/board.test.ts`, `setup.test.ts`, `render.test.ts` | geometry vs the spec's row table, starting position, text board |
| `tests/moves.test.ts` | Rules 1–8, grouped by rule number |
| `tests/endgame.test.ts` | Rules 9–12 and the order they are checked in |
| `tests/apply.test.ts` | unit tests of move effects and end rules |
| `tests/random-playouts.test.ts` | invariants after every move of 450 seeded random games |
| `tests/review.test.ts` | independent review: edge cases and API robustness |
| `tests/ui-controller.test.ts`, `ui-dom.test.ts` | UI logic, and a full game clicked through in a simulated DOM |
| `tests/ui-pieces.test.ts` | piece artwork matches the illustrations in `Hexablorm.html` shape for shape (needs a local copy of the instructions, which are not in this repo; skipped otherwise) |

## Layout

```
src/engine/   pure, immutable engine (no DOM): board, state, movegen, apply, index (public API)
src/ui/       controller.ts (all UI logic, pure), view.ts (SVG rendering), pieces.ts (alien artwork), style.css, main.ts
scripts/      demo.ts (headless CLI)
PLAN.md       plan, staged deliverables, rule interpretations
```
