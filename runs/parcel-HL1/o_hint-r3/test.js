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

function makeT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

function makeMap(returnValue = null) {
  return {
    findClosestMapping: sinon.stub().returns(returnValue),
  };
}

function visitedIds(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the root program node', () => {
    const t = makeT({Program: []});
    const map = makeMap();
    const program = makeNode('Program', 1);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('does nothing when the program is missing', () => {
    const t = makeT({});
    const map = makeMap();
    remapAstLocations(t, {program: null}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes depth-first in pre-order', () => {
    const t = makeT({
      Program: ['body'],
      A: ['child'],
      B: ['child'],
      Leaf: [],
    });
    const program = makeNode('Program', 1, {
      body: [
        makeNode('A', 2, {child: makeNode('Leaf', 3)}),
        makeNode('B', 4, {child: makeNode('Leaf', 5)}),
      ],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4, 5]);
  });

  it('traverses all elements of array children in order', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const program = makeNode('Program', 1, {
      body: [makeNode('Leaf', 2), makeNode('Leaf', 3), makeNode('Leaf', 4)],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4]);
  });

  it('follows the order of VISITOR_KEYS rather than property order', () => {
    const t = makeT({Program: ['second', 'first'], Leaf: []});
    const program = makeNode('Program', 1, {
      first: makeNode('Leaf', 2),
      second: makeNode('Leaf', 3),
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 3, 2]);
  });

  it('skips null and undefined single children', () => {
    const t = makeT({Program: ['a', 'b', 'c'], Leaf: []});
    const program = makeNode('Program', 1, {
      a: null,
      b: undefined,
      c: makeNode('Leaf', 2),
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('skips null entries inside arrays', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const program = makeNode('Program', 1, {
      body: [null, makeNode('Leaf', 2), undefined, makeNode('Leaf', 3)],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('visits nodes of unknown type but does not descend into them', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const program = makeNode('Program', 1, {
      body: [
        makeNode('Mystery', 2, {child: makeNode('Leaf', 3)}),
        makeNode('Leaf', 4),
      ],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 4]);
  });

  it('only descends into keys listed in VISITOR_KEYS', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const program = makeNode('Program', 1, {
      body: makeNode('Leaf', 2),
      other: makeNode('Leaf', 3),
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('still traverses children of nodes without a loc', () => {
    const t = makeT({Program: ['body'], NoLoc: ['child'], Leaf: []});
    const noLoc = {
      type: 'NoLoc',
      child: makeNode('Leaf', 3),
    };
    const program = makeNode('Program', 1, {body: [noLoc]});
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 3]);
  });

  it('visits children even when the parent loc is nulled out', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const child = makeNode('Leaf', 2);
    const program = makeNode('Program', 1, {body: [child]});
    const map = makeMap(null);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(child.loc, null);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('passes the start line and column of each node to the map', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const leaf = makeNode('Leaf', 7);
    leaf.loc.start.column = 4;
    const program = makeNode('Program', 1, {body: [leaf]});
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.getCall(0).args, [1, 0]);
    assert.deepStrictEqual(map.findClosestMapping.getCall(1).args, [7, 4]);
  });

  it('applies mappings to every visited node', () => {
    const t = makeT({Program: ['body'], Leaf: []});
    const leaf = makeNode('Leaf', 2);
    const program = makeNode('Program', 1, {body: [leaf]});
    const map = makeMap({original: {line: 10, column: 3}, source: 'a.js'});
    remapAstLocations(t, {program}, map);
    for (const n of [program, leaf]) {
      assert.strictEqual(n.loc.start.line, 10);
      assert.strictEqual(n.loc.start.column, 3);
      assert.strictEqual(n.loc.end.line, 10);
      assert.strictEqual(n.loc.filename, 'a.js');
    }
  });

  it('visits deeply nested structures', () => {
    const t = makeT({Program: ['body'], Wrap: ['child'], Leaf: []});
    let inner = makeNode('Leaf', 50);
    for (let i = 49; i >= 2; i--) {
      inner = makeNode('Wrap', i, {child: inner});
    }
    const program = makeNode('Program', 1, {body: [inner]});
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    const ids = visitedIds(map);
    assert.strictEqual(ids.length, 50);
    assert.deepStrictEqual(
      ids,
      Array.from({length: 50}, (_, i) => i + 1),
    );
  });
});
