// Alien artwork, copied shape-for-shape from the illustrations in Hexablorm.html.
// Each drawing sits on a -13..13 grid. The two teams differ only in body colour ('BODY').
import type { Kind, Team } from '../engine';

export const TEAM_COLOR: Readonly<Record<Team, string>> = Object.freeze({ slime: '#a6e22e', void: '#b57bff' });
export const ACCENT = '#ffd84a';
export const INK = '#0b0f24';

type Shape = readonly [tag: 'path' | 'ellipse' | 'circle' | 'line' | 'polyline' | 'rect', attrs: Record<string, string | number>];

const line = { stroke: INK, 'stroke-width': 1 };
const eye = (cx: number, cy: number, r: number, pr: number, dx: number, dy: number): Shape[] => [
  ['circle', { cx, cy, r, fill: '#fff', ...line }],
  ['circle', { cx: cx + dx, cy: cy + dy, r: pr, fill: INK }],
];

const ART: Readonly<Record<Kind, readonly Shape[]>> = {
  blorm: [
    ['path', { d: 'M-7,-3 L-7,-10.5 L-3.5,-6.5 L0,-11.5 L3.5,-6.5 L7,-10.5 L7,-3 Z', fill: ACCENT, ...line }],
    ['ellipse', { cx: 0, cy: 3, rx: 10.5, ry: 7.8, fill: 'BODY', ...line }],
    ...eye(-3.7, 2, 2.7, 1.22, 0.54, 0.41),
    ...eye(3.7, 2, 2.7, 1.22, 0.54, 0.41),
    ['path', { d: 'M-2.5,7.2 Q0,9 2.5,7.2', fill: 'none', stroke: INK, 'stroke-width': 1.1, 'stroke-linecap': 'round' }],
  ],
  nubbin: [
    ['line', { x1: 0, y1: -5, x2: 0, y2: -9, stroke: 'BODY', 'stroke-width': 1.6 }],
    ['circle', { cx: 0, cy: -9.6, r: 1.9, fill: ACCENT, ...line }],
    ['circle', { cx: 0, cy: 2, r: 7.2, fill: 'BODY', ...line }],
    ...eye(0, 1.2, 3.4, 1.53, 0.68, 0.51),
  ],
  zoop: [
    ['path', { d: 'M-3.4,8 L0,12 L3.4,8 Z', fill: ACCENT, ...line }],
    ['path', { d: 'M0,-11.5 L8.8,6 Q0,10.5 -8.8,6 Z', fill: 'BODY', ...line, 'stroke-linejoin': 'round' }],
    ['ellipse', { cx: 0, cy: 1.5, rx: 4.4, ry: 2.4, fill: '#fff', ...line }],
    ['circle', { cx: 0.6, cy: 1.7, r: 1.3, fill: INK }],
  ],
  sproink: [
    ['polyline', {
      points: '-4,3.6 4,5.3 -4,7 4,8.7 -4,10.4', fill: 'none', stroke: ACCENT,
      'stroke-width': 1.7, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    }],
    ['circle', { cx: 0, cy: -3.2, r: 7, fill: 'BODY', ...line }],
    ...eye(-2.6, -3.8, 2.1, 0.95, 0.42, 0.32),
    ...eye(2.6, -3.8, 2.1, 0.95, 0.42, 0.32),
  ],
  oomf: [
    ['path', { d: 'M-9.5,-5 L-7.2,-11.5 L-4,-6 Z', fill: ACCENT, ...line }],
    ['path', { d: 'M9.5,-5 L7.2,-11.5 L4,-6 Z', fill: ACCENT, ...line }],
    ['rect', { x: -9.8, y: -6.8, width: 19.6, height: 16.6, rx: 3.6, fill: 'BODY', ...line }],
    ['line', { x1: -6.2, y1: -2.6, x2: 6.2, y2: -2.6, stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' }],
    ...eye(-3.6, 1, 1.8, 0.81, 0.36, 0.27),
    ...eye(3.6, 1, 1.8, 0.81, 0.36, 0.27),
    ['line', { x1: -3, y1: 6, x2: 3, y2: 6, stroke: INK, 'stroke-width': 1.2, 'stroke-linecap': 'round' }],
  ],
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The alien as an SVG <g>, centred on the origin of the -13..13 art grid. */
export function pieceArt(kind: Kind, team: Team): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g');
  for (const [tag, attrs] of ART[kind]) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v === 'BODY' ? TEAM_COLOR[team] : String(v));
    g.append(el);
  }
  return g;
}

/** A standalone icon (legend, docs): 26x26 art box. */
export function pieceIcon(kind: Kind, team: Team, px = 26): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '-13 -13 26 26');
  svg.setAttribute('width', String(px));
  svg.setAttribute('height', String(px));
  svg.setAttribute('aria-hidden', 'true');
  svg.append(pieceArt(kind, team));
  return svg;
}
