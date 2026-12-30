# Hexablorm: execution plan

Evaluation order: **1. it works, 2. we know it works, 3. how we got there.**
So we write the tests first, as an executable version of the spec, then write the engine until they pass, then build the UI on the engine.

## Stack

- **TypeScript + Vitest.** The engine is plain TS with no DOM. The stage-2 UI is a Vite app in the same repo that imports the engine directly, so there is one language, one test runner and no build step between them.
- `npm test` runs everything. `npm run typecheck` runs strict TS. `npm run demo [seed]` (stage E2) plays a seeded game headless in the terminal.

## Architecture (engine)

```
src/engine/types.ts    public types (Team, Kind, Coord, Move, GameState, MoveRecord, Status)
src/engine/board.ts    geometry + rule data: cellKey, isOnBoard, allCells, hexDistance, toPixel,
                       DIRECTIONS, SPROINK_JUMPS, RIFT, addCoord, PROMOTION_ROW
src/engine/state.ts    initialState, createState, getPiece, renderAscii
src/engine/movegen.ts  pieceTargets(state, from): Move[]  (Rules 3,4,6,7,8: where can this piece go)
src/engine/apply.ts    applyMoveUnchecked(state, move)    (Rules 2,5,8 effects, Rule 12 counter, history)
                       evaluateStatus(state, hasLegalMove) (Rules 9-12, in order)
src/engine/index.ts    public API: composes the modules above (legalMoves, legalMovesFrom, checkMove, applyMove)
scripts/demo.ts        headless CLI: plays a seeded game, prints renderAscii each ply
```

The engine is **pure and immutable**: `applyMove(state, move) -> newState`, and the input state is never changed. Why this matters for the UI:
- Undo / move history come free (keep a stack of states).
- The state is JSON-serialisable (`pieces` is a plain object keyed `"q,r"`), so save/load and React re-renders are simple.
- `MoveRecord` in `state.history` says what happened (capture, push, push-off, promotion), so the UI can animate it and show a move log without diffing boards.

| Function | Used by |
|---|---|
| `allCells()`, `toPixel(c, size)`, `RIFT` | UI: drawing the board |
| `initialState()`, `createState({pieces,toMove,quietMoves})` | new game, tests, puzzles/save-load |
| `legalMovesFrom(state, from)` | UI: highlight targets when a piece is clicked |
| `legalMoves(state)` | Rule 11, random-playout tests |
| `checkMove(state, move) -> {ok} / {ok:false, reason}` | UI: explain why a move is rejected |
| `applyMove(state, move)` | everything; throws `IllegalMoveError` |
| `state.status` | `playing` / `won {winner, rule: 9/10/11}` / `draw {rule: 12}` |
| `renderAscii(state)` | headless demo, debugging, readable test-failure messages |

A move is just `{from, to}`. There are no move options: promotion is forced, and an Oomf moving onto an occupied cell is always a push.

### Internal contracts (these let the work be split across agents)

| Function | Contract |
|---|---|
| `pieceTargets(state, from)` | Every move the piece on `from` can make by its movement rule, **ignoring whose turn it is and game status**. `[]` for an empty cell. Never returns off-board `to`. No duplicates. |
| `applyMoveUnchecked(state, move)` | Assumes the move is legal. Moves the piece and resolves the capture / push / push-off, then promotion (the mover or a pushed Nubbin, by **its own** team's `PROMOTION_ROW`). Updates `quietMoves` (0 if a piece left the game, else +1), appends a `MoveRecord`, flips `toMove`. Returns `status: playing`. Never mutates the input. |
| `evaluateStatus(state, hasLegalMove)` | Given the post-move state (`toMove` = team that moves next), returns the status by checking Rule 9 → 10 → 11 → 12 in that order. Rule 11 uses the injected `hasLegalMove(state)` callback, so `apply.ts` doesn't depend on `movegen.ts`. |
| `index.ts` wiring | `legalMovesFrom` = `[]` if game over or not the mover's piece, else `pieceTargets`. `legalMoves` = all of the mover's pieces. `checkMove` = reasons in order: game over → off board → empty cell → not your piece → same cell → "a ⟨kind⟩ can't move there". `applyMove` = `checkMove` → `applyMoveUnchecked` → `evaluateStatus(next, s => legalMoves(s).length > 0)`. |

## Staged deliverables (engine)

Each stage has a **gate** (tests that must be green) before the next stage starts.

**Status:** E0 ✅ · E1a ✅ · E1b ✅ (+38 unit tests in `tests/apply.test.ts`) · E2 ✅ 131/131 green across 7 files, `tsc` clean, `npm run demo` plays to a result · E3 ✅ no rule bugs found; 3 robustness findings (unvalidated team/kind/toMove in `createState`, mutable rule constants) fixed + two-Blorms-per-team rejected; 35 review tests in `tests/review.test.ts` → **167/167 green across 8 files**

| Stage | Deliverable | Who | Gate |
|---|---|---|---|
| **E0: Foundation** | `board.ts`, `state.ts`, `index.ts` wiring, module stubs with the contracts above | me (everything depends on it, so it isn't parallelisable) | `board`, `setup` (except legal-move counts), `render` tests green; `tsc` clean |
| **E1a: Move generation** ∥ | `movegen.ts`: one generator per kind | **subagent A** (only edits `movegen.ts`) | Every target-only test in `moves.test.ts` and the 24 opening moves in `setup.test.ts`. Tests that call `applyMove` may still fail with `not implemented: applyMoveUnchecked`. |
| **E1b: Apply + end rules** ∥ | `apply.ts` + its own unit tests in `tests/apply.test.ts`, written against `applyMoveUnchecked` / `evaluateStatus` with a fake `hasLegalMove` | **subagent B** (only edits `apply.ts`, `tests/apply.test.ts`) | `tests/apply.test.ts` green: capture, push, push-off, both promotion paths, the counter, history, immutability, and the 9→10→11→12 order |
| **E2: Integration** | Merge, full suite, `scripts/demo.ts`, `npm run demo` | me | **All** test files green (including 450 random playouts); demo plays to a result |
| **E3: Independent review** | Spec-vs-code audit with no context from building it | **subagent C** (read-only + may add tests) | Every discrepancy it finds either gets fixed with a regression test, or is listed as an interpretation to confirm |

E1a and E1b run **in parallel**: they edit separate files and meet only through the contracts above. Both stages are written before integration, so E2 is mostly running the tests.

### Steps for each stage
- **E0:** geometry (|q|,|r|,|q+r| ≤ 5, row-major `allCells`), `initialState` from the spec coordinates, `createState` validation, `renderAscii` early (so we can see the board in later failure messages), wiring.
- **E1a:** Blorm (1 step, capture), Nubbin (forward only onto empty cells; sideways only to capture; team-dependent forward), Zoop (slide, stop before own piece, capture the first enemy), Sproink (12 jumps, ignores blockers), Oomf (step; push any piece one further if the cell behind is empty or off the board; the Oomf itself never leaves the board).
- **E1b:** capture vs push resolution, push-off removal, promotion after the move, `quietMoves`, `MoveRecord`, then the end rules in order.
- **E2:** run everything; fix failures by **re-deriving from the spec first** (see below); write the demo.
- **E3:** the reviewer reads the spec text and the engine fresh, looks for rule misreadings, and adds failing tests for anything real.

**If a test fails, re-derive the answer from the spec before touching anything.** The tests are the spec. If a test expectation is actually wrong, fix it in its own commit with a message saying why, so we never quietly bend tests to fit the code.

## Test strategy (83 tests written before any engine code; 131 after E1b added its unit tests)

| File | What it proves |
|---|---|
| `board.test.ts` | Board matches the spec's **row table copied verbatim** (an independent oracle). It also checks 91 cells, the 6 directions, that the 12 Sproink jumps are exactly the distance-3 cells off the straight lines, the pixel formula, and that rows are horizontal. |
| `setup.test.ts` | Every starting coordinate, 13 per team, Void = Slime rotated 180°, and **24 legal opening moves** per side (14 Nubbin + 2 Oomf pushes + 8 Sproink). |
| `moves.test.ts` | Rules 1–8, grouped by rule number so we can point at them. Exact move counts (e.g. Zoop from (0,2) = 26, 20 if blocked by its own piece, 21 if blocked by an enemy), blocking, captures, edges of the board, every promotion path, Oomf pushes (own piece, enemy, blocked, off the board), immutability, and that rejections carry reasons. |
| `endgame.test.ts` | Rules 9–12 including **every testable rule-priority pair** (9 before 10, 9 before 11, 10 before 11, 10 before 12), the draw at exactly the 60th quiet move, a constructed Rule 11 stalemate, a scripted 7-ply game from the opening, and save/load via `createState`. |
| `render.test.ts` | The text board for the opening and after a move. |
| `random-playouts.test.ts` | **Invariants after every ply** of 300 uniformly random games plus 150 *purposeful* ones (take the Blorm, walk toward the Rift, prefer captures). Uniform random play almost never reaches Rule 10, so the purposeful set asserts that both win conditions really occur. Invariants: pieces stay on the board, at most 1 removal per move, the `quietMoves` bookkeeping, no un-promoted Nubbin on its last row, the status matches the rules, termination within 60×27 plies. **`checkMove` vs `legalMoves`** is checked exhaustively for own pieces, and every move from an empty cell or enemy piece is rejected across the full 91×91 grid. Failures print seed and ply so they can be replayed. |

**Test expectations were independently verified.** Before any engine code exists, I cross-checked every hand-derived number with a quick throwaway Python reference (kept out of the repo): 24/24 opening moves, the Zoop counts 26/20/21, the Sproink and Oomf edge sets, both no-legal-move positions, all 7 plies of the scripted game, and that purposeful play reaches Rule 10 (~30% of games). So a red test means the engine is wrong, not the test.

**Known gaps:** 9 and 10 can't both newly trigger on the same move with different winners, so that pairing is only tested as "same winner, rule 9 reported". Rule 11 for the team that *just* moved is deliberately not checked, per the spec.

## Rule interpretations (confirm with the interviewer; each one is pinned by a test)

1. **Promotion is based on the Nubbin's own team.** A Slime Nubbin pushed to r=-5 promotes, even by the enemy Oomf. A Slime Nubbin pushed onto r=+5 (its own back row) does not.
2. **Pushing the enemy Blorm Blorm onto the Rift makes the enemy win** (literal Rule 10: "team that moves next"). Worth confirming, since it's a fun trap.
3. **Your own Blorm on the Rift is only checked at the start of your next turn**, so stepping onto it doesn't win immediately. A stuck Blorm on the Rift still wins (Rule 10 before Rule 11).
4. **Promotion doesn't reset the Rule 12 counter**, and neither does a push that stays on the board. Only captures and push-offs reset it.
5. **"60 moves" means 60 plies** (30 each). The draw happens immediately after the 60th quiet ply, unless rules 9–11 apply first.
6. **The Oomf itself can never step off the board.** Only the pushed piece can leave. Its push overrides Rule 2 (it may "move onto" its own piece by pushing it).
7. **No chain pushes:** if the cell behind is occupied (by anyone), the Oomf can't go there.
8. `createState` does **not** evaluate end rules. They're checked only after a move, per the spec ("after every move"). It does validate the data (board, duplicates, team/kind/toMove, ≤1 Blorm per team), but it allows positions that real play can't reach, such as an un-promoted Nubbin on its last row, so puzzles stay possible.
9. Piece objects are shared between successive states. That's safe because everything is `readonly`; the UI must treat state as immutable (it will, since it keeps a state stack).

## Stage 2: UI

**Status:** ✅ built as planned: Vite + TS + SVG, `npm run dev`. 16 UI tests: 11 controller unit tests, plus 5 happy-dom DOM tests including the full 7-ply game clicked through to the "Slime wins" banner. Full suite 183/183. Playwright skipped, per the cut list. The browser check was manual (see README).

- **Vite + TypeScript, rendered as SVG** (no framework needed). Each cell is a `<polygon>` placed with `toPixel`. SVG gives free hit-testing, crisp scaling, and DOM nodes that tests can query (`data-q`, `data-r`, `data-piece`).
- **Hot-seat on one screen**, with a fixed orientation: Slime at the bottom, as in the spec.
- **Interaction:** click your piece, `legalMovesFrom` highlights its targets (different styles for move, capture and push, with push-off shown as a red arrow), click a target to `applyMove`. Clicking another of your own pieces re-selects; clicking anything else deselects. If `checkMove` rejects a move, show its reason. Highlight the last move.
- **Pieces:** team colour (green/purple) plus a letter or glyph per kind, with a legend, so it's readable without knowing the art.
- **Chrome:** whose turn it is, the Rift highlighted, the Rule-12 counter (`quietMoves`/60), a move log from `history`, undo (state stack), new game, and a game-over banner naming the winner and rule ("Slime wins: Blorm Blorm reached the Rift (Rule 10)").
- **UI-thin by design:** `controller.ts` (state stack + selected cell, `click(cell)`, `undo()`, `newGame()`) holds all UI logic as pure functions, unit-tested in Vitest with no DOM. `render.ts` only maps controller state to SVG.
- **UI tests, cheapest first:**
  1. Controller unit tests: select → targets, deselect, move, undo, game-over locks input.
  2. DOM tests with **happy-dom in Vitest** (no browser download): render, simulate clicks through the scripted 7-ply Sproink game, and expect the "Slime wins" banner. That proves the UI and engine are wired end-to-end.
  3. *If there's time:* a Playwright smoke test of the same flow in a real browser, plus a manual check in Chrome. Playwright is optional because installing its browsers costs minutes we may not have.

## Time budget (45 min) and cut list
| | |
|---|---|
| 0–10 | Tests + API contract + this plan ✅ |
| 10–25 | Engine: E0 (me) → E1a ∥ E1b (subagents) → E2 integration → E3 review (runs while UI starts) |
| 25–40 | UI: SVG board, click-to-move, status/banner, then controller and DOM tests |
| 40–45 | Play a game by hand, demo (CLI + UI), discuss interpretations |

**If behind, cut in this order:** Playwright → move log → push/capture-specific highlight styles → undo. **Never cut:** engine tests green, a full game playable in the UI, and the game-over banner.
