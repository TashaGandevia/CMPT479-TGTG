import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

// Fake `t` with custom visitor keys so traversal behaviour is fully controlled.
const t = {
  VISITOR_KEYS: {
    Program: ['body'],
    Pair: ['left', 'right'],
    Wrapper: ['child'],
    Leaf: [],
  },
};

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

function makeMap(returnValue) {
  return {
    findClosestMapping: sinon.stub().returns(returnValue),
  };
}

function visitedLines(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the root program node first', () => {
    const program = mk('Program', 1, {body: []});
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('visits array children in order after the parent', () => {
    const program = mk('Program', 1, {
      body: [mk('Leaf', 2), mk('Leaf', 3), mk('Leaf', 4)],
    });
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('visits single (non-array) children in key order', () => {
    const program = mk('Program', 1, {
      body: [
        mk('Pair', 2, {
          left: mk('Leaf', 3),
          right: mk('Leaf', 4),
        }),
      ],
    });
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('traverses depth-first (pre-order)', () => {
    const program = mk('Program', 1, {
      body: [
        mk('Pair', 2, {
          left: mk('Wrapper', 3, {child: mk('Leaf', 4)}),
          right: mk('Leaf', 5),
        }),
        mk('Leaf', 6),
      ],
    });
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5, 6]);
  });

  it('skips null/undefined single children without throwing', () => {
    const program = mk('Program', 1, {
      body: [mk('Pair', 2, {left: null, right: mk('Leaf', 3)})],
    });
    const map = makeMap(undefined);
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('skips null/undefined entries inside arrays', () => {
    const program = mk('Program', 1, {
      body: [null, mk('Leaf', 2), undefined, mk('Leaf', 3)],
    });
    const map = makeMap(undefined);
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('does nothing when the program is missing', () => {
    const map = makeMap(undefined);
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes whose type has no VISITOR_KEYS entry but does not descend', () => {
    const program = mk('Program', 1, {
      body: [mk('Unknown', 2, {child: mk('Leaf', 3), body: [mk('Leaf', 4)]})],
    });
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('does not traverse properties that are not listed in VISITOR_KEYS', () => {
    const program = mk('Program', 1, {
      body: [],
      extra: mk('Leaf', 2),
    });
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('still traverses children of nodes without a loc, without querying the map for them', () => {
    const noLoc = {type: 'Wrapper', child: mk('Leaf', 7)};
    const program = mk('Program', 1, {body: [noLoc]});
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 7]);
  });

  it('passes start line and column of each node to findClosestMapping', () => {
    const leaf = mk('Leaf', 3);
    leaf.loc.start.column = 9;
    const program = mk('Program', 1, {body: [leaf]});
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.getCall(1).args, [3, 9]);
  });

  it('applies the visitor to every node: remaps locations when a mapping exists', () => {
    const leaf = mk('Leaf', 3);
    const program = mk('Program', 1, {body: [leaf]});
    const map = makeMap({original: {line: 10, column: 2}, source: 'a.js'});
    remapAstLocations(t, {program}, map);

    for (const node of [program, leaf]) {
      assert.strictEqual(node.loc.start.line, 10);
      assert.strictEqual(node.loc.start.column, 2);
      assert.strictEqual(node.loc.end.line, 10);
      assert.strictEqual(node.loc.filename, 'a.js');
    }
  });

  it('sets loc to null for every node when there is no mapping', () => {
    const leaf = mk('Leaf', 3);
    const pair = mk('Pair', 2, {left: leaf, right: mk('Leaf', 4)});
    const program = mk('Program', 1, {body: [pair]});
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(pair.loc, null);
    assert.strictEqual(leaf.loc, null);
    assert.strictEqual(pair.right.loc, null);
  });

  it('sets loc to null when the mapping has no original position', () => {
    const program = mk('Program', 1, {body: []});
    const map = makeMap({source: 'a.js'});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
  });

  it('handles nodes with a loc lacking start without querying the map', () => {
    const odd = {type: 'Leaf', loc: {end: {line: 2, column: 1}}};
    const program = mk('Program', 1, {body: [odd]});
    const map = makeMap(undefined);
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('handles an empty body array', () => {
    const program = mk('Program', 1, {body: []});
    const map = makeMap(undefined);
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 1);
  });
});
