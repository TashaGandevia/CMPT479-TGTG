import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function mkNode(type, id, props = {}) {
  return {
    type,
    loc: {
      start: {line: id, column: 0},
      end: {line: id, column: 5},
    },
    ...props,
  };
}

function mkT(extraKeys = {}) {
  return {
    VISITOR_KEYS: {
      Program: ['body'],
      Block: ['left', 'right'],
      List: ['items'],
      Leaf: [],
      ...extraKeys,
    },
  };
}

function mkMap(returnValue = null) {
  return {findClosestMapping: sinon.stub().returns(returnValue)};
}

function visitOrder(map) {
  return map.findClosestMapping.args.map(a => a[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the root node first and then children in pre-order', () => {
    let leaf1 = mkNode('Leaf', 3);
    let leaf2 = mkNode('Leaf', 4);
    let block = mkNode('Block', 2, {left: leaf1, right: leaf2});
    let program = mkNode('Program', 1, {body: block});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 2, 3, 4]);
  });

  it('traverses array children in index order', () => {
    let items = [mkNode('Leaf', 2), mkNode('Leaf', 3), mkNode('Leaf', 4)];
    let program = mkNode('Program', 1, {body: mkNode('List', 5, {items})});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 5, 2, 3, 4]);
  });

  it('traverses a nested subtree fully before moving to the next sibling', () => {
    let inner = mkNode('Block', 3, {
      left: mkNode('Leaf', 4),
      right: mkNode('Leaf', 5),
    });
    let outer = mkNode('Block', 2, {left: inner, right: mkNode('Leaf', 6)});
    let program = mkNode('Program', 1, {body: outer});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 2, 3, 4, 5, 6]);
  });

  it('skips null and undefined children without throwing', () => {
    let block = mkNode('Block', 2, {left: null, right: undefined});
    let program = mkNode('Program', 1, {body: block});
    let map = mkMap();

    assert.doesNotThrow(() => remapAstLocations(mkT(), {program}, map));
    assert.deepStrictEqual(visitOrder(map), [1, 2]);
  });

  it('skips null entries inside arrays (e.g. array holes)', () => {
    let items = [mkNode('Leaf', 3), null, mkNode('Leaf', 4)];
    let program = mkNode('Program', 1, {body: mkNode('List', 2, {items})});
    let map = mkMap();

    assert.doesNotThrow(() => remapAstLocations(mkT(), {program}, map));
    assert.deepStrictEqual(visitOrder(map), [1, 2, 3, 4]);
  });

  it('does nothing when the program is missing', () => {
    let map = mkMap();

    assert.doesNotThrow(() => remapAstLocations(mkT(), {program: null}, map));
    assert.doesNotThrow(() =>
      remapAstLocations(mkT(), {program: undefined}, map),
    );
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes whose type has no VISITOR_KEYS entry but does not descend', () => {
    let hidden = mkNode('Leaf', 3);
    let unknown = mkNode('Mystery', 2, {body: hidden, left: hidden});
    let program = mkNode('Program', 1, {body: unknown});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 2]);
  });

  it('does not descend into properties that are not listed in VISITOR_KEYS', () => {
    let listed = mkNode('Leaf', 2);
    let unlisted = mkNode('Leaf', 3);
    let block = mkNode('Block', 4, {left: listed, other: unlisted});
    let program = mkNode('Program', 1, {body: block});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 4, 2]);
  });

  it('still traverses children of nodes that have no loc', () => {
    let child = mkNode('Leaf', 3);
    let noLoc = {type: 'Block', left: child, right: null};
    let program = mkNode('Program', 1, {body: noLoc});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1, 3]);
  });

  it('does not call the mapping lookup for nodes without loc.start', () => {
    let noStart = {type: 'Leaf', loc: {end: {line: 1, column: 1}}};
    let program = mkNode('Program', 1, {body: noStart});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(visitOrder(map), [1]);
  });

  it('passes the start line and column of each node to findClosestMapping', () => {
    let leaf = mkNode('Leaf', 7);
    leaf.loc.start.column = 3;
    let program = mkNode('Program', 1, {body: leaf});
    let map = mkMap();

    remapAstLocations(mkT(), {program}, map);

    assert.deepStrictEqual(map.findClosestMapping.args, [
      [1, 0],
      [7, 3],
    ]);
  });

  it('sets loc to null on visited nodes with no mapping', () => {
    let leaf = mkNode('Leaf', 2);
    let program = mkNode('Program', 1, {body: leaf});

    remapAstLocations(mkT(), {program}, mkMap(null));

    assert.strictEqual(program.loc, null);
    assert.strictEqual(leaf.loc, null);
  });

  it('applies the remapping to every visited node, including nested array items', () => {
    let items = [mkNode('Leaf', 3), mkNode('Leaf', 4)];
    let list = mkNode('List', 2, {items});
    let program = mkNode('Program', 1, {body: list});
    let map = mkMap({original: {line: 100, column: 10}, source: 'orig.js'});

    remapAstLocations(mkT(), {program}, map);

    for (let n of [program, list, ...items]) {
      assert.strictEqual(n.loc.start.line, 100);
      assert.strictEqual(n.loc.start.column, 10);
      assert.strictEqual(n.loc.end.line, 100);
      assert.strictEqual(n.loc.filename, 'orig.js');
    }
    assert.strictEqual(map.findClosestMapping.callCount, 4);
  });
});
