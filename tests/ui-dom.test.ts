// @vitest-environment happy-dom
// Stage 2: the real DOM — render, click through a full game, see the result.
import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '../src/ui/view';

let root: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById('app')!;
});

const cell = (q: number, r: number) => root.querySelector(`[data-cell="${q},${r}"]`)!;
const clickCell = (q: number, r: number) => cell(q, r).dispatchEvent(new Event('click', { bubbles: true }));
const play = (fq: number, fr: number, tq: number, tr: number) => {
  clickCell(fq, fr);
  clickCell(tq, tr);
};
const text = (sel: string) => root.querySelector(sel)!.textContent;

describe('UI in the DOM', () => {
  it('renders 91 cells and 26 pieces, Slime to move, no banner', () => {
    mount(root);
    expect(root.querySelectorAll('[data-cell]')).toHaveLength(91);
    expect(root.querySelectorAll('[data-piece]')).toHaveLength(26);
    expect(root.querySelectorAll('[data-piece="slime-blorm"]')).toHaveLength(1);
    expect(cell(-3, 5).querySelector('[data-piece="slime-blorm"]')).not.toBeNull();
    expect(text('#status')).toBe('Slime to move');
    expect((root.querySelector('#banner') as HTMLElement).hidden).toBe(true);
    expect((root.querySelector('#undo') as HTMLButtonElement).disabled).toBe(true);
  });

  it('clicking a piece highlights its targets', () => {
    mount(root);
    clickCell(-1, 5); // Sproink
    expect(cell(-1, 5).classList.contains('selected')).toBe(true);
    const t = [...root.querySelectorAll('.cell.target')].map((e) => e.getAttribute('data-cell')).sort();
    expect(t).toEqual(['-2,3', '0,2', '1,2', '2,3']);
  });

  it('plays a full game by clicking: the Sproink raid ends with a Slime win banner', () => {
    mount(root);
    play(-1, 5, 0, 2);
    play(-1, -4, -1, -3);
    play(0, 2, 3, 0);
    play(-1, -3, -1, -2);
    play(3, 0, 4, -3);
    play(-1, -2, -1, -1);
    expect(text('#status')).toBe('Slime to move');
    play(4, -3, 3, -5);
    const banner = root.querySelector('#banner') as HTMLElement;
    expect(banner.hidden).toBe(false);
    expect(banner.textContent).toBe('Slime wins: the Void Blorm Blorm is out of the game (Rule 9)');
    expect(root.querySelectorAll('#log li')).toHaveLength(7);
    expect(root.querySelectorAll('[data-piece="void-blorm"]')).toHaveLength(0);
  });

  it('undo and new game buttons work', () => {
    mount(root);
    play(-2, 4, -2, 3);
    expect(text('#status')).toBe('Void to move');
    (root.querySelector('#undo') as HTMLButtonElement).click();
    expect(text('#status')).toBe('Slime to move');
    expect(cell(-2, 4).querySelector('[data-piece]')).not.toBeNull();
    play(-2, 4, -2, 3);
    (root.querySelector('#new') as HTMLButtonElement).click();
    expect(root.querySelectorAll('#log li')).toHaveLength(0);
  });

  it('shows a reason when a move is rejected', () => {
    mount(root);
    play(-2, 4, 0, 0);
    expect(text('#message')).toMatch(/can't move there/i);
  });
});
