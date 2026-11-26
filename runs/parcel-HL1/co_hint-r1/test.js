import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function mkNode(type, line, props = {}) {
  return {
    type,
    loc: {
      start: {line, column: 0},
      end: {line, column: 10},
    },
    ...props,
  };
}

function mkT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

function mkMap(impl) {
  return {
    findClosestMapping: sinon.stub().callsFake(impl || (() => null)),
  };
}

function visitedLines(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    let t = mkT({Program: []});
    let program = mkNode('Program', 1);
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('does not throw when program is missing', () => {
    let t = mkT({});
    let map = mkMap();
    remapAstLocations(t, {program: null}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes in pre-order following VISITOR_KEYS', () => {
    let t = mkT({
      Program: ['body'],
      Block: ['body'],
      Expr: [],
    });
    let program = mkNode('Program', 1, {
      body: [
        mkNode('Block', 2, {body: [mkNode('Expr', 3), mkNode('Expr', 4)]}),
        mkNode('Expr', 5),
      ],
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5]);
  });

  it('visits single (non-array) child nodes', () => {
    let t = mkT({
      Program: ['left', 'right'],
      Leaf: [],
    });
    let program = mkNode('Program', 1, {
      left: mkNode('Leaf', 2),
      right: mkNode('Leaf', 3),
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('follows keys in the order they are listed', () => {
    let t = mkT({
      Program: ['b', 'a'],
      Leaf: [],
    });
    let program = mkNode('Program', 1, {
      a: mkNode('Leaf', 2),
      b: mkNode('Leaf', 3),
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 3, 2]);
  });

  it('skips null/undefined children and null array elements', () => {
    let t = mkT({
      Program: ['a', 'b', 'list', 'missing'],
      Leaf: [],
    });
    let program = mkNode('Program', 1, {
      a: null,
      b: undefined,
      list: [null, mkNode('Leaf', 2), undefined, mkNode('Leaf', 3)],
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('does not descend into children for node types without VISITOR_KEYS', () => {
    let t = mkT({Program: ['body']});
    let program = mkNode('Program', 1, {
      body: [mkNode('Unknown', 2, {body: [mkNode('Leaf', 3)]})],
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('only descends through keys listed in VISITOR_KEYS', () => {
    let t = mkT({Program: ['body'], Leaf: []});
    let program = mkNode('Program', 1, {
      body: [mkNode('Leaf', 2)],
      extra: [mkNode('Leaf', 3)],
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('handles deeply nested nodes', () => {
    let t = mkT({N: ['child']});
    let depth = 50;
    let root = null;
    for (let i = depth; i >= 1; i--) {
      root = mkNode('N', i, {child: root});
    }
    let map = mkMap();
    remapAstLocations(t, {program: root}, map);
    let expected = [];
    for (let i = 1; i <= depth; i++) expected.push(i);
    assert.deepStrictEqual(visitedLines(map), expected);
  });

  it('passes the start line and column of each node to the map', () => {
    let t = mkT({Program: ['body'], Leaf: []});
    let leaf = mkNode('Leaf', 7);
    leaf.loc.start.column = 4;
    let program = mkNode('Program', 1, {body: [leaf]});
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.getCall(1).args, [7, 4]);
  });

  it('applies the visitor to nested nodes, remapping their locations', () => {
    let t = mkT({Program: ['body'], Leaf: []});
    let leaf = mkNode('Leaf', 7);
    leaf.loc.start.column = 2;
    leaf.loc.end.column = 6;
    let program = mkNode('Program', 1, {body: [leaf]});
    let map = mkMap(() => ({
      original: {line: 100, column: 3},
      source: 'orig.js',
    }));
    remapAstLocations(t, {program}, map);
    assert.strictEqual(leaf.loc.start.line, 100);
    assert.strictEqual(leaf.loc.start.column, 3);
    assert.strictEqual(leaf.loc.end.line, 100);
    assert.strictEqual(leaf.loc.filename, 'orig.js');
    assert.strictEqual(program.loc.start.line, 100);
    assert.strictEqual(program.loc.filename, 'orig.js');
  });

  it('sets loc to null for nodes without mapping but still visits their children', () => {
    let t = mkT({Program: ['body'], Leaf: []});
    let leaf = mkNode('Leaf', 7);
    let program = mkNode('Program', 1, {body: [leaf]});
    let map = mkMap(() => null);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(leaf.loc, null);
    assert.deepStrictEqual(visitedLines(map), [1, 7]);
  });

  it('visits children of nodes that have no loc, without calling the map for them', () => {
    let t = mkT({Program: ['body'], Wrapper: ['body'], Leaf: []});
    let program = mkNode('Program', 1, {
      body: [
        {type: 'Wrapper', body: [mkNode('Leaf', 5)]},
        {type: 'Wrapper', loc: {end: {line: 9, column: 1}}, body: [mkNode('Leaf', 6)]},
      ],
    });
    let map = mkMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 5, 6]);
  });
});
