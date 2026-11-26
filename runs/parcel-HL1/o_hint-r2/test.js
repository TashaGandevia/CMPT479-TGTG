import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function makeNode(type, id, extra = {}) {
  // `id` is encoded in loc.start.line so visits can be identified
  return {
    type,
    loc: {
      start: {line: id, column: 0},
      end: {line: id, column: 5},
    },
    ...extra,
  };
}

const t = {
  VISITOR_KEYS: {
    Program: ['body'],
    Block: ['left', 'right'],
    Parent: ['children'],
    Single: ['child'],
    Leaf: [],
  },
};

function makeMap() {
  return {
    findClosestMapping: sinon.stub().callsFake((line, column) => ({
      original: {line: 100 + line, column: 50},
      source: 'orig.js',
    })),
  };
}

function visitedIds(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('does nothing when program is null/undefined', () => {
    let map = makeMap();
    remapAstLocations(t, {program: null}, map);
    remapAstLocations(t, {program: undefined}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits the root node itself', () => {
    let map = makeMap();
    let program = makeNode('Leaf', 1);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('visits nodes in pre-order following VISITOR_KEYS order', () => {
    let map = makeMap();
    let program = makeNode('Block', 1, {
      left: makeNode('Block', 2, {
        left: makeNode('Leaf', 3),
        right: makeNode('Leaf', 4),
      }),
      right: makeNode('Leaf', 5),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4, 5]);
  });

  it('traverses array children in order', () => {
    let map = makeMap();
    let program = makeNode('Program', 1, {
      body: [
        makeNode('Leaf', 2),
        makeNode('Single', 3, {child: makeNode('Leaf', 4)}),
        makeNode('Leaf', 5),
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4, 5]);
  });

  it('skips null/undefined entries in arrays and null single children', () => {
    let map = makeMap();
    let program = makeNode('Program', 1, {
      body: [
        null,
        makeNode('Leaf', 2),
        undefined,
        makeNode('Block', 3, {left: null, right: undefined}),
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('does not traverse children of node types without VISITOR_KEYS', () => {
    let map = makeMap();
    let program = makeNode('Unknown', 1, {
      body: [makeNode('Leaf', 2)],
      child: makeNode('Leaf', 3),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('only traverses keys listed in VISITOR_KEYS', () => {
    let map = makeMap();
    let program = makeNode('Single', 1, {
      child: makeNode('Leaf', 2),
      other: makeNode('Leaf', 3),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('handles empty arrays', () => {
    let map = makeMap();
    let program = makeNode('Program', 1, {body: []});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('still traverses children of nodes that have no loc', () => {
    let map = makeMap();
    let program = {
      type: 'Single',
      child: makeNode('Leaf', 2),
    };
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [2]);
  });

  it('applies the visitor to every node so locations are remapped', () => {
    let map = makeMap();
    let child = makeNode('Leaf', 2);
    let program = makeNode('Single', 1, {child});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc.start.line, 101);
    assert.strictEqual(program.loc.start.column, 50);
    assert.strictEqual(program.loc.filename, 'orig.js');
    assert.strictEqual(child.loc.start.line, 102);
    assert.strictEqual(child.loc.filename, 'orig.js');
  });

  it('nulls loc of nested nodes with no mapping and continues traversal', () => {
    let map = {
      findClosestMapping: sinon.stub().returns(null),
    };
    let leaf = makeNode('Leaf', 3);
    let mid = makeNode('Single', 2, {child: leaf});
    let program = makeNode('Single', 1, {child: mid});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 3);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(mid.loc, null);
    assert.strictEqual(leaf.loc, null);
  });

  it('passes loc start line and column to findClosestMapping', () => {
    let map = makeMap();
    let program = {
      type: 'Leaf',
      loc: {start: {line: 7, column: 9}, end: {line: 7, column: 12}},
    };
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.firstCall.args, [7, 9]);
  });

  it('traverses deeply nested structures', () => {
    let map = makeMap();
    let node = makeNode('Leaf', 50);
    for (let i = 49; i >= 1; i--) {
      node = makeNode('Single', i, {child: node});
    }
    remapAstLocations(t, {program: node}, map);
    let expected = [];
    for (let i = 1; i <= 50; i++) expected.push(i);
    assert.deepStrictEqual(visitedIds(map), expected);
  });
});
