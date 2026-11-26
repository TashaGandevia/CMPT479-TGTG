import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function makeNode(id, type, extra = {}) {
  return {
    type,
    loc: {
      start: {line: id, column: 0},
      end: {line: id, column: 10},
    },
    ...extra,
  };
}

function makeNodeNoLoc(type, extra = {}) {
  return {type, ...extra};
}

function makeT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

function makeMap() {
  return {
    findClosestMapping: sinon.stub().returns(null),
  };
}

function visitedIds(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('does nothing when program is null/undefined', () => {
    let map = makeMap();
    let t = makeT({});
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.doesNotThrow(() => remapAstLocations(t, {program: undefined}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits the root node', () => {
    let map = makeMap();
    let t = makeT({Program: []});
    remapAstLocations(t, {program: makeNode(1, 'Program')}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('visits nodes of unknown type without traversing children', () => {
    let map = makeMap();
    let t = makeT({});
    let child = makeNode(2, 'Child');
    let root = makeNode(1, 'Unknown', {body: child});
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('visits children in VISITOR_KEYS order, depth-first pre-order', () => {
    let map = makeMap();
    let t = makeT({
      Program: ['first', 'second'],
      A: ['inner'],
      B: [],
      C: [],
    });
    let root = makeNode(1, 'Program', {
      second: makeNode(4, 'C'),
      first: makeNode(2, 'A', {inner: makeNode(3, 'B')}),
    });
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4]);
  });

  it('visits array children in order', () => {
    let map = makeMap();
    let t = makeT({Program: ['body'], Stmt: []});
    let root = makeNode(1, 'Program', {
      body: [makeNode(2, 'Stmt'), makeNode(3, 'Stmt'), makeNode(4, 'Stmt')],
    });
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3, 4]);
  });

  it('skips null/undefined children and null entries in arrays', () => {
    let map = makeMap();
    let t = makeT({Program: ['a', 'body', 'b'], Stmt: []});
    let root = makeNode(1, 'Program', {
      a: null,
      body: [null, makeNode(2, 'Stmt'), undefined, makeNode(3, 'Stmt')],
      // b is missing entirely
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program: root}, map));
    assert.deepStrictEqual(visitedIds(map), [1, 2, 3]);
  });

  it('ignores properties that are not listed in VISITOR_KEYS', () => {
    let map = makeMap();
    let t = makeT({Program: ['body'], Stmt: []});
    let root = makeNode(1, 'Program', {
      body: makeNode(2, 'Stmt'),
      other: makeNode(99, 'Stmt'),
    });
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('still traverses children of nodes without loc', () => {
    let map = makeMap();
    let t = makeT({Program: ['body'], Wrapper: ['child'], Leaf: []});
    let root = makeNode(1, 'Program', {
      body: makeNodeNoLoc('Wrapper', {child: makeNode(2, 'Leaf')}),
    });
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1, 2]);
  });

  it('does not look up mappings for nodes whose loc has no start', () => {
    let map = makeMap();
    let t = makeT({Program: ['body'], Leaf: []});
    let noStart = {type: 'Leaf', loc: {end: {line: 1, column: 1}}};
    let root = makeNode(1, 'Program', {body: noStart});
    remapAstLocations(t, {program: root}, map);
    assert.deepStrictEqual(visitedIds(map), [1]);
  });

  it('passes start line and column to findClosestMapping', () => {
    let map = makeMap();
    let t = makeT({Program: []});
    let root = {
      type: 'Program',
      loc: {start: {line: 7, column: 3}, end: {line: 7, column: 9}},
    };
    remapAstLocations(t, {program: root}, map);
    assert.ok(map.findClosestMapping.calledOnceWithExactly(7, 3));
  });

  it('nulls loc of visited nodes without mappings, including nested ones', () => {
    let map = makeMap();
    let t = makeT({Program: ['body'], Stmt: []});
    let child = makeNode(2, 'Stmt');
    let root = makeNode(1, 'Program', {body: [child]});
    remapAstLocations(t, {program: root}, map);
    assert.strictEqual(root.loc, null);
    assert.strictEqual(child.loc, null);
  });

  it('applies the visitor to every node when mappings exist', () => {
    let map = {
      findClosestMapping: sinon
        .stub()
        .returns({original: {line: 50, column: 2}, source: 'orig.js'}),
    };
    let t = makeT({Program: ['body'], Stmt: []});
    let child = makeNode(2, 'Stmt');
    let root = makeNode(1, 'Program', {body: [child]});
    remapAstLocations(t, {program: root}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 2);
    for (let n of [root, child]) {
      assert.strictEqual(n.loc.start.line, 50);
      assert.strictEqual(n.loc.start.column, 2);
      assert.strictEqual(n.loc.end.line, 50);
      assert.strictEqual(n.loc.filename, 'orig.js');
    }
  });

  it('handles deeply nested trees', () => {
    let map = makeMap();
    let t = makeT({N: ['next']});
    let depth = 200;
    let root = makeNode(1, 'N');
    let cur = root;
    for (let i = 2; i <= depth; i++) {
      let n = makeNode(i, 'N');
      cur.next = n;
      cur = n;
    }
    remapAstLocations(t, {program: root}, map);
    let ids = visitedIds(map);
    assert.strictEqual(ids.length, depth);
    assert.strictEqual(ids[0], 1);
    assert.strictEqual(ids[depth - 1], depth);
  });
});
