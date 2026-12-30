// @vitest-environment happy-dom
// The piece artwork must match the illustrations in Hexablorm.html shape for shape.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Kind } from '../src/engine';
import { pieceArt, TEAM_COLOR } from '../src/ui/pieces';

const SPEC = join(process.cwd(), 'Hexablorm.html'); // vitest runs from the project root
const KINDS: Kind[] = ['blorm', 'nubbin', 'zoop', 'sproink', 'oomf'];

/** Element list as [tag, {attr: normalised value}] so formatting differences don't matter. */
function shapes(markup: string): [string, Record<string, string>][] {
  return [...markup.matchAll(/<(path|ellipse|circle|line|polyline|rect)\b([^>]*?)\/?>/g)].map(([, tag, attrs]) => {
    const a: Record<string, string> = {};
    for (const [, k, v] of attrs!.matchAll(/([\w-]+)="([^"]*)"/g)) {
      a[k!] = /^-?[\d.]+$/.test(v!) ? String(Number(v)) : v!.toLowerCase();
    }
    return [tag!, a];
  });
}

const artMarkup = (kind: Kind, team: 'slime' | 'void') => pieceArt(kind, team).outerHTML;

describe.skipIf(!existsSync(SPEC))('piece artwork vs Hexablorm.html', () => {
  const html = existsSync(SPEC) ? readFileSync(SPEC, 'utf8') : '';
  // The five per-piece icons in the rules section, in rule order: Blorm, Nubbin, Zoop, Sproink, Oomf.
  const icons = [...html.matchAll(/<svg viewBox="-13 -13 26 26" aria-hidden="true">(.*?)<\/svg>/gs)].map((m) => m[1]!);

  it('finds the five Slime piece icons in the spec', () => {
    expect(icons).toHaveLength(5);
  });

  it.each(KINDS.map((k, i) => [k, i] as const))('%s matches the spec icon exactly (Slime)', (kind, i) => {
    expect(shapes(artMarkup(kind, 'slime'))).toEqual(shapes(icons[i]!));
  });

  it('Void pieces are the same drawings with the purple body colour used on the spec board', () => {
    expect(html).toContain(`fill="${TEAM_COLOR.void}"`);
    for (const [i, kind] of KINDS.entries()) {
      const expected = icons[i]!.replaceAll(TEAM_COLOR.slime, TEAM_COLOR.void);
      expect(shapes(artMarkup(kind, 'void'))).toEqual(shapes(expected));
    }
  });
});

describe('piece artwork on the board', () => {
  it('every kind renders for both teams, and only the body colour differs', () => {
    for (const kind of KINDS) {
      const s = artMarkup(kind, 'slime');
      const v = artMarkup(kind, 'void');
      expect(s).toContain(TEAM_COLOR.slime);
      expect(v).toContain(TEAM_COLOR.void);
      expect(v).not.toContain(TEAM_COLOR.slime);
      expect(s.replaceAll(TEAM_COLOR.slime, 'X')).toBe(v.replaceAll(TEAM_COLOR.void, 'X'));
    }
  });
});
