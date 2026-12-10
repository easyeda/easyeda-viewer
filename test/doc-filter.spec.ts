import { describe, expect, it } from 'vitest';
import { filterByDocTypes, normalizeDocTypes } from '../src/core/model';
import type { ProjectModel, TreeNode } from '../src/core/types';

function doc(id: string, title: string, docType: string, kind: TreeNode['kind']): TreeNode {
  return { id, kind, title, docType, fileKey: 'f.epru', uuid: `u-${id}` };
}

function makeModel(): ProjectModel {
  const sheet = doc('sheet1', 'P1', 'SCH_PAGE', 'sheet');
  const sch: TreeNode = { id: 'sch1', kind: 'schematic', title: 'Schematic1', children: [sheet] };
  const pcb = doc('pcb1', 'PCB1', 'PCB', 'pcb');
  const board: TreeNode = { id: 'board1', kind: 'board', title: 'Board1', children: [sch, pcb] };
  const sym = doc('sym1', 'R0402', 'SYMBOL', 'lib');
  const lib: TreeNode = {
    id: 'libg1', kind: 'libGroup', title: 'Library',
    children: [{ id: 'libg2', kind: 'libGroup', title: '符号', children: [sym] }],
  };
  return {
    name: 'p', format: 'epro2', files: new Map(), meta: {},
    tree: [board, lib],
    openables: new Map([[sheet.id, sheet], [pcb.id, pcb], [sym.id, sym]]),
  };
}

describe('document type filter (#doc-type-filter)', () => {
  it('normalizes type lists (trim / upper / dedupe)', () => {
    expect(normalizeDocTypes(undefined)).toBeNull();
    expect(normalizeDocTypes([])).toBeNull();
    expect(normalizeDocTypes([' pcb ', 'PCB', ''])).toEqual(['PCB']);
  });

  it('keeps only matching documents, prunes containers and openables', () => {
    const m = makeModel();
    filterByDocTypes(m, ['PCB']);
    expect([...m.openables.keys()]).toEqual(['pcb1']);
    // board survives through its PCB child; schematic branch and library are gone
    expect(m.tree).toHaveLength(1);
    expect(m.tree[0].id).toBe('board1');
    expect(m.tree[0].children!.map((n) => n.id)).toEqual(['pcb1']);
  });

  it('filters library documents by type across nested groups', () => {
    const m = makeModel();
    filterByDocTypes(m, ['symbol']);
    expect([...m.openables.keys()]).toEqual(['sym1']);
    expect(m.tree).toHaveLength(1);
    expect(m.tree[0].id).toBe('libg1');
    expect(m.tree[0].children![0].children!.map((n) => n.id)).toEqual(['sym1']);
  });

  it('leaves the model untouched without a filter and empties it for unknown types', () => {
    const unfiltered = makeModel();
    filterByDocTypes(unfiltered, null);
    expect(unfiltered.openables.size).toBe(3);
    expect(unfiltered.tree).toHaveLength(2);

    const empty = makeModel();
    filterByDocTypes(empty, ['NOT_A_TYPE']);
    expect(empty.openables.size).toBe(0);
    expect(empty.tree).toEqual([]);
  });
});
