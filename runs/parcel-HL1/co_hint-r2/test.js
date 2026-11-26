import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function makeNode(type, line, extra = {}) {
  return {
    type,
    loc: {
      start: {line, column: 0},
      end: {line, column: 5},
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

function visitedLines(map) {
  return map.findClosestMapping.args.map(args => args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    let t = makeT({Program: []});
    let map = makeMap();
    let ast = {program: makeNode('Program', 1)};

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('does nothing and does not throw when program is missing', () => {
    let t = makeT({Program: ['body']});
    let map = makeMap();

    remapAstLocations(t, {program: undefined}, map);
    remapAstLocations(t, {program: null}, map);

    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes in pre-order, traversing array children in order', () => {
    let t = makeT({
      Program: ['body'],
      Stmt: ['expression'],
      Expr: [],
    });
    let map = makeMap();
    let program = makeNode('Program', 1, {
      body: [
        makeNode('Stmt', 2, {expression: makeNode('Expr', 3)}),
        makeNode('Stmt', 4, {expression: makeNode('Expr', 5)}),
      ],
    });

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5]);
  });

  it('visits keys in the order given by VISITOR_KEYS', () => {
    let t = makeT({
      Binary: ['right', 'left'],
      Leaf: [],
    });
    let map = makeMap();
    let program = makeNode('Binary', 1, {
      left: makeNode('Leaf', 2),
      right: makeNode('Leaf', 3),
    });

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [1, 3, 2]);
  });

  it('handles single (non-array) child keys', () => {
    let t = makeT({Parent: ['child'], Child: []});
    let map = makeMap();
    let program = makeNode('Parent', 1, {child: makeNode('Child', 2)});

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('skips null/undefined children and null array entries', () => {
    let t = makeT({
      Parent: ['a', 'b', 'list'],
      Child: [],
    });
    let map = makeMap();
    let program = makeNode('Parent', 1, {
      a: null,
      b: undefined,
      list: [null, makeNode('Child', 2), undefined, makeNode('Child', 3)],
    });

    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('does not traverse children of node types missing from VISITOR_KEYS', () => {
    let t = makeT({Known: ['child']});
    let map = makeMap();
    let program = makeNode('Known', 1, {
      child: makeNode('Unknown', 2, {child: makeNode('Known', 3)}),
    });

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('does not traverse properties that are not listed in VISITOR_KEYS', () => {
    let t = makeT({Parent: ['listed'], Child: []});
    let map = makeMap();
    let program = makeNode('Parent', 1, {
      listed: makeNode('Child', 2),
      unlisted: makeNode('Child', 3),
    });

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('does not call the map for nodes without a loc but still traverses their children', () => {
    let t = makeT({Parent: ['child'], Child: []});
    let map = makeMap();
    let program = {
      type: 'Parent',
      child: makeNode('Child', 7),
    };

    remapAstLocations(t, {program}, map);

    assert.deepStrictEqual(visitedLines(map), [7]);
  });

  it('traverses children even when a parent mapping is null and its loc is cleared', () => {
    let t = makeT({Parent: ['child'], Child: []});
    let map = makeMap(null);
    let child = makeNode('Child', 2);
    let program = makeNode('Parent', 1, {child});

    remapAstLocations(t, {program}, map);

    assert.strictEqual(program.loc, null);
    assert.strictEqual(child.loc, null);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('applies the visitor to every node, remapping locations', () => {
    let t = makeT({Parent: ['body'], Child: []});
    let map = makeMap({
      source: 'orig.js',
      original: {line: 10, column: 3},
    });
    let child = makeNode('Child', 2);
    let program = makeNode('Parent', 1, {body: [child]});

    remapAstLocations(t, {program}, map);

    for (let n of [program, child]) {
      assert.strictEqual(n.loc.start.line, 10);
      assert.strictEqual(n.loc.start.column, 3);
      assert.strictEqual(n.loc.end.line, 10);
      assert.strictEqual(n.loc.filename, 'orig.js');
    }
  });

  it('traverses deeply nested structures', () => {
    let t = makeT({N: ['child']});
    let map = makeMap();
    let root = makeNode('N', 1);
    let cur = root;
    for (let i = 2; i <= 50; i++) {
      cur.child = makeNode('N', i);
      cur = cur.child;
    }

    remapAstLocations(t, {program: root}, map);

    assert.strictEqual(map.findClosestMapping.callCount, 50);
    assert.deepStrictEqual(visitedLines(map), Array.from({length: 50}, (_, i) => i + 1));
  });
});
