import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function mkNode(type, line, props = {}) {
  return {
    type,
    loc: {
      start: {line, column: 0},
      end: {line, column: 5},
    },
    ...props,
  };
}

function mkT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

// Returns a map stub that records the start lines it was queried with and
// returns an identity-ish mapping.
function mkMap() {
  return {
    findClosestMapping: sinon.stub().callsFake((line, column) => ({
      original: {line: line + 1000, column},
      source: 'orig.js',
    })),
  };
}

function visitedLines(map) {
  return map.findClosestMapping.args.map(a => a[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('does nothing when the program is null/undefined', () => {
    const map = mkMap();
    const t = mkT({});
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.doesNotThrow(() => remapAstLocations(t, {program: undefined}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits the root node when it has no children', () => {
    const map = mkMap();
    const t = mkT({Program: []});
    const program = mkNode('Program', 1);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('visits nodes in pre-order following VISITOR_KEYS order', () => {
    const map = mkMap();
    const t = mkT({
      Program: ['body'],
      Binary: ['left', 'right'],
      Leaf: [],
    });
    const left = mkNode('Leaf', 3);
    const right = mkNode('Leaf', 4);
    const binary = mkNode('Binary', 2, {left, right});
    const program = mkNode('Program', 1, {body: [binary]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('respects the key order from VISITOR_KEYS, not property order', () => {
    const map = mkMap();
    const t = mkT({
      Program: ['body'],
      Binary: ['right', 'left'],
      Leaf: [],
    });
    const left = mkNode('Leaf', 3);
    const right = mkNode('Leaf', 4);
    const binary = mkNode('Binary', 2, {left, right});
    const program = mkNode('Program', 1, {body: [binary]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 4, 3]);
  });

  it('traverses every element of array children in order', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Stmt: []});
    const program = mkNode('Program', 1, {
      body: [mkNode('Stmt', 2), mkNode('Stmt', 3), mkNode('Stmt', 4)],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('traverses deeply nested nodes', () => {
    const map = mkMap();
    const t = mkT({A: ['child'], B: ['child'], C: ['items'], D: []});
    const d1 = mkNode('D', 5);
    const d2 = mkNode('D', 6);
    const c = mkNode('C', 4, {items: [d1, d2]});
    const b = mkNode('B', 3, {child: c});
    const a = mkNode('A', 2, {child: b});
    const program = mkNode('A', 1, {child: a});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5, 6]);
  });

  it('skips null/undefined single children', () => {
    const map = mkMap();
    const t = mkT({Program: ['a', 'b', 'c'], Leaf: []});
    const program = mkNode('Program', 1, {
      a: null,
      b: mkNode('Leaf', 2),
      // c is undefined
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('skips null/undefined entries inside array children', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Leaf: []});
    const program = mkNode('Program', 1, {
      body: [null, mkNode('Leaf', 2), undefined, mkNode('Leaf', 3)],
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('handles empty array children', () => {
    const map = mkMap();
    const t = mkT({Program: ['body']});
    const program = mkNode('Program', 1, {body: []});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('visits but does not descend into nodes with unknown types', () => {
    const map = mkMap();
    const t = mkT({Program: ['body']});
    const unknown = mkNode('Mystery', 2, {child: mkNode('Leaf', 3)});
    const program = mkNode('Program', 1, {body: [unknown]});
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('ignores properties that are not listed in VISITOR_KEYS', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Leaf: []});
    const program = mkNode('Program', 1, {
      body: [mkNode('Leaf', 2)],
      other: mkNode('Leaf', 99),
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('still traverses children of nodes that have no loc', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Wrapper: ['child'], Leaf: []});
    const wrapper = {type: 'Wrapper', child: mkNode('Leaf', 3)};
    const program = mkNode('Program', 1, {body: [wrapper]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 3]);
    assert.strictEqual(wrapper.loc, undefined);
  });

  it('does not query the map for nodes whose loc has no start', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Leaf: []});
    const noStart = {type: 'Leaf', loc: {end: {line: 2, column: 1}}};
    const program = mkNode('Program', 1, {body: [noStart]});
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('applies the visitor so that node locations get remapped', () => {
    const map = {
      findClosestMapping: sinon.stub().returns({
        original: {line: 10, column: 1},
        source: 'orig.js',
      }),
    };
    const t = mkT({Program: ['body'], Leaf: []});
    const leaf = mkNode('Leaf', 2);
    const program = mkNode('Program', 1, {body: [leaf]});
    remapAstLocations(t, {program}, map);

    for (const node of [program, leaf]) {
      assert.strictEqual(node.loc.start.line, 10);
      assert.strictEqual(node.loc.start.column, 1);
      assert.strictEqual(node.loc.end.line, 10);
      assert.strictEqual(node.loc.filename, 'orig.js');
    }
  });

  it('passes start line and column of each node to findClosestMapping', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Leaf: []});
    const leaf = mkNode('Leaf', 7);
    leaf.loc.start.column = 3;
    const program = mkNode('Program', 1, {body: [leaf]});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.args, [
      [1, 0],
      [7, 3],
    ]);
  });

  it('sets loc to null for visited nodes lacking a mapping, and continues traversal', () => {
    const map = {
      findClosestMapping: sinon.stub().returns(undefined),
    };
    const t = mkT({Program: ['body'], Leaf: []});
    const leaf = mkNode('Leaf', 2);
    const program = mkNode('Program', 1, {body: [leaf]});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 2);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(leaf.loc, null);
  });

  it('visits each node exactly once', () => {
    const map = mkMap();
    const t = mkT({Program: ['body'], Stmt: ['expr'], Leaf: []});
    const program = mkNode('Program', 1, {
      body: [
        mkNode('Stmt', 2, {expr: mkNode('Leaf', 3)}),
        mkNode('Stmt', 4, {expr: mkNode('Leaf', 5)}),
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 5);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5]);
  });
});
