import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function makeNode(type, id, props = {}) {
  return {
    type,
    loc: {
      start: {line: id, column: 0},
      end: {line: id, column: 5},
    },
    ...props,
  };
}

function makeMap(returnValue = null) {
  return {
    findClosestMapping: sinon.stub().returns(returnValue),
  };
}

function visitedIds(map) {
  return map.findClosestMapping.args.map(args => args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  let t;

  beforeEach(() => {
    t = {
      VISITOR_KEYS: {
        Program: ['body', 'directives'],
        Block: ['body'],
        Expr: ['left', 'right'],
        Stmt: ['expression'],
        Leaf: [],
      },
    };
  });

  it('visits the root program node itself', () => {
    let map = makeMap();
    let program = makeNode('Leaf', 1);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('does nothing when program is null or undefined', () => {
    let map = makeMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.doesNotThrow(() => remapAstLocations(t, {program: undefined}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('traverses array children in order, pre-order', () => {
    let map = makeMap();
    let program = makeNode('Program', 1, {
      body: [makeNode('Leaf', 2), makeNode('Leaf', 3), makeNode('Leaf', 4)],
      directives: [],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4]);
  });

  it('traverses single (non-array) children', () => {
    let map = makeMap();
    let program = makeNode('Stmt', 1, {
      expression: makeNode('Leaf', 2),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('visits keys in VISITOR_KEYS order and depth-first', () => {
    let map = makeMap();
    let program = makeNode('Expr', 1, {
      left: makeNode('Expr', 2, {
        left: makeNode('Leaf', 3),
        right: makeNode('Leaf', 4),
      }),
      right: makeNode('Leaf', 5),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4, 5]);
  });

  it('respects key order across different keys (body before directives)', () => {
    let map = makeMap();
    let program = makeNode('Program', 1, {
      directives: [makeNode('Leaf', 3)],
      body: [makeNode('Leaf', 2)],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('skips null/undefined single children without throwing', () => {
    let map = makeMap();
    let program = makeNode('Expr', 1, {
      left: null,
      right: makeNode('Leaf', 2),
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('skips missing child properties', () => {
    let map = makeMap();
    let program = makeNode('Expr', 1);
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('skips null entries inside child arrays', () => {
    let map = makeMap();
    let program = makeNode('Block', 1, {
      body: [null, makeNode('Leaf', 2), undefined, makeNode('Leaf', 3)],
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('does not traverse children of node types missing from VISITOR_KEYS', () => {
    let map = makeMap();
    let program = makeNode('Unknown', 1, {
      body: [makeNode('Leaf', 2)],
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('does not traverse properties that are not listed in VISITOR_KEYS', () => {
    let map = makeMap();
    let program = makeNode('Block', 1, {
      body: [makeNode('Leaf', 2)],
      extra: makeNode('Leaf', 99),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('does not traverse children of nodes whose VISITOR_KEYS is empty', () => {
    let map = makeMap();
    let program = makeNode('Leaf', 1, {body: [makeNode('Leaf', 2)]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('still traverses children of nodes that have no loc', () => {
    let map = makeMap();
    let program = {
      type: 'Block',
      body: [makeNode('Leaf', 2)],
    };
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [2]);
  });

  it('still traverses children after the parent loc is nulled by a missing mapping', () => {
    let map = makeMap(null);
    let child = makeNode('Leaf', 2);
    let program = makeNode('Block', 1, {body: [child]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(child.loc, null);
  });

  it('applies the visitor to deeply nested nodes', () => {
    let map = makeMap({original: {line: 100, column: 7}, source: 'orig.js'});
    let leaf = makeNode('Leaf', 3);
    let program = makeNode('Block', 1, {
      body: [makeNode('Stmt', 2, {expression: leaf})],
    });
    remapAstLocations(t, {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 3);
    assert.strictEqual(leaf.loc.start.line, 100);
    assert.strictEqual(leaf.loc.start.column, 7);
    assert.strictEqual(leaf.loc.end.line, 100);
    assert.strictEqual(leaf.loc.filename, 'orig.js');
  });

  it('passes each node loc start line and column to findClosestMapping', () => {
    let map = makeMap();
    let program = makeNode('Block', 1, {
      body: [
        {
          type: 'Leaf',
          loc: {start: {line: 4, column: 9}, end: {line: 4, column: 12}},
        },
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.args, [
      [1, 0],
      [4, 9],
    ]);
  });
});
