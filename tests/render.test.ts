import { describe, expect, it } from 'vitest';
import { initialState, renderAscii } from '../src/engine';
import { play } from './helpers';

describe('renderAscii (headless display)', () => {
  it('draws the opening position as 11 indented rows', () => {
    const lines = renderAscii(initialState()).split('\n');
    expect(lines).toHaveLength(11);
    expect(lines[0]).toBe('     z s o b s z');
    expect(lines[1]).toBe('    n n n n n n n');
    expect(lines[5]).toBe('. . . . . * . . . . .');
    expect(lines[9]).toBe('    N N N N N N N');
    expect(lines[10]).toBe('     Z S B O S Z');
  });

  it('reflects moves', () => {
    const lines = renderAscii(play(initialState(), -2, 4, -2, 3)).split('\n');
    expect(lines[8]).toBe('   . . . N . . . .');
    expect(lines[9]).toBe('    N N N . N N N');
  });
});
