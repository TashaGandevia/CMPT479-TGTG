import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function mk(type, line, props = {}) {
  return {
    type,
    loc: {
      start: {line, column: 0},
      end: {line, column: 5},
    },
    ...props,
  };
}

function makeMap(impl) {
  return {findClosestMapping: sinon.stub().callsFake(impl)};
}

const VISITOR_KEYS = {
  Program: ['directives', 'body'],
  Binary: ['left', 'right'],
  Wrapper: ['child'],
  Leaf: [],
};

const t = {VISITOR_KEYS};

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    let program = mk('Program', 1, {directives: [], body: []});
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 1);
    assert.deepStrictEqual(map.findClosestMapping.firstCall.args, [1, 0]);
  });

  it('visits nodes in pre-order following VISITOR_KEYS order, including arrays', () => {
    let program = mk('Program', 1, {
      directives: [mk('Leaf', 2)],
      body: [
        mk('Binary', 3, {left: mk('Leaf', 4), right: mk('Leaf', 5)}),
        mk('Leaf', 6),
      ],
    });
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 2, 3, 4, 5, 6]);
  });

  it('skips null and undefined children', () => {
    let program = mk('Program', 1, {
      directives: [],
      body: [
        null,
        mk('Binary', 2, {left: null, right: mk('Leaf', 3)}),
        undefined,
      ],
    });
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 2, 3]);
  });

  it('handles missing child properties (undefined key values)', () => {
    let program = mk('Program', 1, {body: [mk('Wrapper', 2)]});
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 2]);
  });

  it('visits nodes of unknown type but does not descend into them', () => {
    let program = mk('Program', 1, {
      directives: [],
      body: [mk('Mystery', 2, {child: mk('Leaf', 3)})],
    });
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 2]);
  });

  it('traverses deeply nested single-node children', () => {
    let program = mk('Program', 1, {
      directives: [],
      body: [
        mk('Wrapper', 2, {
          child: mk('Wrapper', 3, {child: mk('Wrapper', 4, {child: mk('Leaf', 5)})}),
        }),
      ],
    });
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 2, 3, 4, 5]);
  });

  it('does not query the map for nodes without loc but still traverses their children', () => {
    let noLoc = {type: 'Wrapper', child: mk('Leaf', 3)};
    let program = mk('Program', 1, {directives: [], body: [noLoc]});
    let map = makeMap(() => null);
    remapAstLocations(t, {program}, map);
    let lines = map.findClosestMapping.getCalls().map(c => c.args[0]);
    assert.deepStrictEqual(lines, [1, 3]);
  });

  it('applies the visitor to every node: remaps locations when a mapping exists', () => {
    let leaf = mk('Leaf', 4);
    let program = mk('Program', 1, {directives: [], body: [leaf]});
    let map = makeMap(() => ({
      original: {line: 10, column: 2},
      source: 'orig.js',
    }));
    remapAstLocations(t, {program}, map);
    for (let node of [program, leaf]) {
      assert.strictEqual(node.loc.start.line, 10);
      assert.strictEqual(node.loc.start.column, 2);
      assert.strictEqual(node.loc.end.line, 10);
      assert.strictEqual(node.loc.filename, 'orig.js');
    }
  });

  it('sets loc to null on nodes with no mapping', () => {
    let leaf = mk('Leaf', 4);
    let program = mk('Program', 1, {directives: [], body: [leaf]});
    let map = makeMap(() => undefined);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(leaf.loc, null);
  });

  it('remaps only nodes with mappings when results differ per node', () => {
    let a = mk('Leaf', 2);
    let b = mk('Leaf', 3);
    let program = mk('Program', 1, {directives: [], body: [a, b]});
    let map = makeMap(line =>
      line === 2 ? {original: {line: 20, column: 0}, source: 's.js'} : null,
    );
    remapAstLocations(t, {program}, map);
    assert.strictEqual(a.loc.start.line, 20);
    assert.strictEqual(a.loc.filename, 's.js');
    assert.strictEqual(b.loc, null);
    assert.strictEqual(program.loc, null);
  });

  it('does not throw on an empty program', () => {
    let program = mk('Program', 1, {directives: [], body: []});
    let map = makeMap(() => null);
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
  });

  it('does nothing when program is null/undefined', () => {
    let map = makeMap(() => null);
    remapAstLocations(t, {program: null}, map);
    remapAstLocations(t, {program: undefined}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });
});
