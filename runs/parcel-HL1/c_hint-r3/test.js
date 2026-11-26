import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function makeNode(type, id, extra = {}) {
  return {
    type,
    id,
    loc: {
      start: {line: id, column: 0},
      end: {line: id, column: 5},
    },
    ...extra,
  };
}

function makeT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

function makeMap(returnValue = null) {
  return {findClosestMapping: sinon.stub().returns(returnValue)};
}

function visitedIds(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    let t = makeT({Program: []});
    let map = makeMap();
    let program = makeNode('Program', 1);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('visits nodes in pre-order following VISITOR_KEYS order', () => {
    let t = makeT({
      Program: ['first', 'second'],
      A: ['child'],
      B: [],
      C: [],
    });
    let c = makeNode('C', 4);
    let a = makeNode('A', 2, {child: c});
    let b = makeNode('B', 3);
    let program = makeNode('Program', 1, {first: a, second: b});
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 4, 3]);
  });

  it('respects key order from VISITOR_KEYS rather than property order', () => {
    let t = makeT({Program: ['second', 'first'], X: []});
    let first = makeNode('X', 2);
    let second = makeNode('X', 3);
    let program = makeNode('Program', 1, {first, second});
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 3, 2]);
  });

  it('traverses array children in order', () => {
    let t = makeT({Program: ['body'], S: []});
    let program = makeNode('Program', 1, {
      body: [makeNode('S', 2), makeNode('S', 3), makeNode('S', 4)],
    });
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4]);
  });

  it('traverses nested nodes inside array children (depth first)', () => {
    let t = makeT({Program: ['body'], Block: ['body'], S: []});
    let program = makeNode('Program', 1, {
      body: [
        makeNode('Block', 2, {body: [makeNode('S', 3), makeNode('S', 4)]}),
        makeNode('S', 5),
      ],
    });
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4, 5]);
  });

  it('skips null and undefined single children without throwing', () => {
    let t = makeT({Program: ['a', 'b', 'c'], S: []});
    let program = makeNode('Program', 1, {
      a: null,
      b: undefined,
      c: makeNode('S', 2),
    });
    let map = makeMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('skips null holes in array children', () => {
    let t = makeT({Program: ['elements'], S: []});
    let program = makeNode('Program', 1, {
      elements: [null, makeNode('S', 2), undefined, makeNode('S', 3)],
    });
    let map = makeMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('does not throw and visits nothing when program is missing', () => {
    let t = makeT({});
    let map = makeMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.doesNotThrow(() => remapAstLocations(t, {program: undefined}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits a node whose type has no VISITOR_KEYS entry but does not descend', () => {
    let t = makeT({Program: ['body']});
    let unknown = makeNode('Unknown', 2, {
      body: [makeNode('Unknown', 3)],
      child: makeNode('Unknown', 4),
    });
    let program = makeNode('Program', 1, {body: [unknown]});
    let map = makeMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('does not traverse properties not listed in VISITOR_KEYS', () => {
    let t = makeT({Program: ['body'], S: []});
    let program = makeNode('Program', 1, {
      body: [makeNode('S', 2)],
      extra: makeNode('S', 3),
      leadingComments: [makeNode('S', 4)],
    });
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('still traverses children of nodes that have no loc', () => {
    let t = makeT({Program: ['body'], Mid: ['child'], Leaf: []});
    let leaf = makeNode('Leaf', 3);
    let mid = {type: 'Mid', child: leaf}; // no loc
    let program = makeNode('Program', 1, {body: [mid]});
    let map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 3]);
  });

  it('applies the visitor to every traversed node (mapping applied)', () => {
    let t = makeT({Program: ['body'], S: ['expr'], E: []});
    let e = makeNode('E', 3);
    let s = makeNode('S', 2, {expr: e});
    let program = makeNode('Program', 1, {body: [s]});
    let map = makeMap({original: {line: 100, column: 10}, source: 'orig.js'});
    remapAstLocations(t, {program}, map);
    for (let node of [program, s, e]) {
      assert.strictEqual(node.loc.start.line, 100);
      assert.strictEqual(node.loc.start.column, 10);
      assert.strictEqual(node.loc.filename, 'orig.js');
    }
  });

  it('sets loc to null on every traversed node when there is no mapping', () => {
    let t = makeT({Program: ['body'], S: []});
    let s1 = makeNode('S', 2);
    let s2 = makeNode('S', 3);
    let program = makeNode('Program', 1, {body: [s1, s2]});
    let map = makeMap(null);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(s1.loc, null);
    assert.strictEqual(s2.loc, null);
  });

  it('does not visit nodes of the ast outside of program', () => {
    let t = makeT({Program: [], S: []});
    let program = makeNode('Program', 1);
    let ast = {program, other: makeNode('S', 2)};
    let map = makeMap();
    remapAstLocations(t, ast, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('handles deeply nested single-child chains', () => {
    let t = makeT({N: ['child']});
    let depth = 50;
    let root = makeNode('N', 1);
    let cur = root;
    for (let i = 2; i <= depth; i++) {
      let next = makeNode('N', i);
      cur.child = next;
      cur = next;
    }
    let map = makeMap();
    remapAstLocations(t, {program: root}, map);
    let expected = [];
    for (let i = 1; i <= depth; i++) expected.push(i);
    assert.deepStrictEqual(visitedIds(map), expected);
  });
});
