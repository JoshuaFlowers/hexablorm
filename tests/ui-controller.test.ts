// Stage 2: UI logic (no DOM).
import { describe, expect, it } from 'vitest';
import { cellKey } from '../src/engine';
import { click, current, describeMove, newGame, statusText, targets, undo } from '../src/ui/controller';
import { setup } from './helpers';

const c = (q: number, r: number) => ({ q, r });
const tkeys = (ui: ReturnType<typeof newGame>) => targets(ui).map((t) => `${cellKey(t.to)}:${t.kind}`).sort();

describe('UI controller', () => {
  it('starts on the opening, Slime to move, nothing selected', () => {
    const ui = newGame();
    expect(current(ui).toMove).toBe('slime');
    expect(ui.selected).toBeNull();
    expect(statusText(current(ui))).toBe('Slime to move');
  });

  it('clicking your piece selects it and shows its targets', () => {
    const ui = click(newGame(), c(-2, 4));
    expect(ui.selected).toEqual(c(-2, 4));
    expect(tkeys(ui)).toEqual(['-1,3:move', '-2,3:move']);
  });

  it('classifies Oomf targets as push / push-off and captures as capture', () => {
    const ui0 = newGame(
      setup([
        ['slime', 'oomf', 2, 2],
        ['void', 'nubbin', 3, 2], // behind (4,2) is off board -> push-off
        ['void', 'nubbin', 1, 2], // behind (0,2) empty -> push
        ['slime', 'zoop', 0, 0],
        ['void', 'zoop', 0, -2],
      ]),
    );
    const oomf = click(ui0, c(2, 2));
    expect(tkeys(oomf)).toContain('3,2:push-off');
    expect(tkeys(oomf)).toContain('1,2:push');
    const zoop = click(ui0, c(0, 0));
    expect(tkeys(zoop)).toContain('0,-2:capture');
  });

  it('clicking a target makes the move and clears the selection', () => {
    const ui = click(click(newGame(), c(-2, 4)), c(-2, 3));
    expect(ui.stack).toHaveLength(2);
    expect(ui.selected).toBeNull();
    expect(current(ui).toMove).toBe('void');
  });

  it('clicking the selected piece again deselects; clicking another own piece reselects', () => {
    let ui = click(newGame(), c(-2, 4));
    expect(click(ui, c(-2, 4)).selected).toBeNull();
    ui = click(ui, c(-1, 4));
    expect(ui.selected).toEqual(c(-1, 4));
  });

  it('an illegal target deselects and explains why, without moving', () => {
    const ui = click(click(newGame(), c(-2, 4)), c(0, 0));
    expect(ui.stack).toHaveLength(1);
    expect(ui.selected).toBeNull();
    expect(ui.message).toMatch(/can't move there/i);
  });

  it("clicking the opponent's piece says whose turn it is", () => {
    const ui = click(newGame(), c(2, -4));
    expect(ui.selected).toBeNull();
    expect(ui.message).toBe("It's Slime's turn.");
  });

  it('selecting a boxed-in piece says it has no legal moves', () => {
    expect(click(newGame(), c(-3, 5)).message).toBe('That Blorm Blorm has no legal moves.');
  });

  it('undo pops one position; undo at the start does nothing', () => {
    const ui0 = newGame();
    expect(undo(ui0)).toBe(ui0);
    const ui1 = click(click(ui0, c(-2, 4)), c(-2, 3));
    expect(current(undo(ui1))).toBe(current(ui0));
  });

  it('after the game ends clicks do nothing but undo still works', () => {
    let ui = newGame(setup([['slime', 'zoop', 5, -3]]));
    ui = click(click(ui, c(5, -3)), c(5, -5));
    expect(statusText(current(ui))).toBe('Slime wins: the Void Blorm Blorm is out of the game (Rule 9)');
    const after = click(ui, c(-5, 5));
    expect(after.stack).toHaveLength(ui.stack.length);
    expect(after.message).toMatch(/game is over/i);
    expect(current(undo(ui)).status.state).toBe('playing');
  });

  it('describes moves for the log', () => {
    let ui = newGame(setup([['slime', 'oomf', 2, 2], ['void', 'nubbin', 3, 2]]));
    ui = click(click(ui, c(2, 2)), c(3, 2));
    expect(describeMove(current(ui).history[0]!, 1)).toBe(
      '1. Slime Oomf (2,2) → (3,2), pushes Void Nubbin off the board',
    );
  });
});
