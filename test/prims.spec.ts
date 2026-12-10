import { describe, expect, it } from 'vitest';
import { PRIM_KINDS, primKindOfType, primTagsOf, tagPrim } from '../src/core/render/prims';

describe('primitive categories (#prim-visibility)', () => {
  it('maps record types to categories', () => {
    expect(primKindOfType('COMPONENT')).toBe('component');
    expect(primKindOfType('PAD')).toBe('pad');
    expect(primKindOfType('VIA')).toBe('via');
    expect(primKindOfType('LINE')).toBe('track');
    expect(primKindOfType('ARC')).toBe('track');
    expect(primKindOfType('STRING')).toBe('text');
    expect(primKindOfType('ATTR')).toBe('text');
    expect(primKindOfType('POURED')).toBe('pour');
    expect(primKindOfType('FILL')).toBe('pour');
    expect(primKindOfType('POLY')).toBe('graphic');
    expect(primKindOfType('DIMENSION')).toBe('dimension');
    expect(primKindOfType('OBJ')).toBe('image');
    expect(primKindOfType('SOMETHING_NEW')).toBe('other');
  });

  it('lists the common kinds first', () => {
    expect(PRIM_KINDS.slice(0, 6)).toEqual(['component', 'pad', 'track', 'via', 'text', 'pour']);
    expect(new Set(PRIM_KINDS).size).toBe(PRIM_KINDS.length);
  });

  it('accumulates tags on a node and reads them back', () => {
    const node: Record<string, unknown> = {};
    expect(primTagsOf(node)).toEqual([]);
    tagPrim(node, 'pad');
    tagPrim(node, ['component', 'pad']);
    expect(primTagsOf(node).sort()).toEqual(['component', 'pad']);
  });

  it('ignores non-objects', () => {
    expect(() => tagPrim(null, 'pad')).not.toThrow();
    expect(() => tagPrim(undefined, ['pad'])).not.toThrow();
    expect(primTagsOf(null)).toEqual([]);
    expect(primTagsOf('pad')).toEqual([]);
  });
});
