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

function makeT() {
  return {
    VISITOR_KEYS: {
      Program: ['body'],
      Block: ['body'],
      Binary: ['left', 'right'],
      Wrapper: ['child'],
    },
  };
}

function makeMap(returnValue) {
  return {
    findClosestMapping: sinon.stub().callsFake((line, column) => {
      if (returnValue === undefined) {
        return {
          original: {line: 100 + line, column: 0},
          source: 'orig.js',
        };
      }
      return returnValue;
    }),
  };
}

function visitedLines(map) {
  return map.findClosestMapping.getCalls().map(c => c.args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the root program node', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {body: []});
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('does nothing and does not throw when program is null/undefined', () => {
    const t = makeT();
    const map = makeMap();
    remapAstLocations(t, {program: null}, map);
    remapAstLocations(t, {program: undefined}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits array children in order, pre-order (parent before children)', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [makeNode('Block', 2, {body: [makeNode('Wrapper', 3, {child: null})]}), makeNode('Wrapper', 4, {child: null})],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('visits non-array children and follows keys in VISITOR_KEYS order', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [
        makeNode('Binary', 2, {
          left: makeNode('Wrapper', 3, {child: makeNode('Wrapper', 4, {child: null})}),
          right: makeNode('Wrapper', 5, {child: null}),
        }),
      ],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5]);
  });

  it('skips null/undefined children and array entries', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [null, makeNode('Binary', 2, {left: null}), undefined],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('visits a node of unknown type but does not traverse its children', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [
        makeNode('Mystery', 2, {
          body: [makeNode('Wrapper', 3, {child: null})],
          child: makeNode('Wrapper', 4, {child: null}),
        }),
      ],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('only traverses keys listed in VISITOR_KEYS', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [],
      other: [makeNode('Wrapper', 2, {child: null})],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('still traverses children of a node without loc, without querying the map for it', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {
      body: [
        {
          type: 'Block',
          body: [makeNode('Wrapper', 7, {child: null})],
        },
      ],
    });
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visitedLines(map), [1, 7]);
  });

  it('passes start line and column to findClosestMapping', () => {
    const t = makeT();
    const program = makeNode('Program', 3, {body: []});
    program.loc.start.column = 9;
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(map.findClosestMapping.firstCall.args, [3, 9]);
  });

  it('applies the visitor to every node: remaps locations when mapping has original', () => {
    const t = makeT();
    const child = makeNode('Wrapper', 2, {child: null});
    const program = makeNode('Program', 1, {body: [child]});
    const map = makeMap();
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc.start.line, 101);
    assert.strictEqual(program.loc.end.line, 101);
    assert.strictEqual(program.loc.filename, 'orig.js');
    assert.strictEqual(child.loc.start.line, 102);
    assert.strictEqual(child.loc.end.line, 102);
    assert.strictEqual(child.loc.filename, 'orig.js');
  });

  it('sets loc to null on nodes without a mapping, including nested ones', () => {
    const t = makeT();
    const child = makeNode('Wrapper', 2, {child: null});
    const program = makeNode('Program', 1, {body: [child]});
    const map = makeMap(null);
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(child.loc, null);
    assert.strictEqual(map.findClosestMapping.callCount, 2);
  });

  it('handles mapping without original by nulling loc', () => {
    const t = makeT();
    const program = makeNode('Program', 1, {body: []});
    const map = makeMap({source: 'x'});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
  });
});
