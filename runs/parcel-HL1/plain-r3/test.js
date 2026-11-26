import assert from 'assert';
import sinon from 'sinon';

import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function node(type, line, extra = {}) {
  return {
    type,
    loc: {
      start: {line, column: 0},
      end: {line, column: 1},
    },
    ...extra,
  };
}

function makeT(visitorKeys) {
  return {VISITOR_KEYS: visitorKeys};
}

function makeMap(impl) {
  return {findClosestMapping: sinon.stub().callsFake(impl || (() => null))};
}

function visitedLines(map) {
  return map.findClosestMapping.args.map(a => a[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    let t = makeT({Program: []});
    let map = makeMap();
    let ast = {program: node('Program', 1)};

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('does not throw when the program is null or undefined', () => {
    let t = makeT({});
    let map = makeMap();

    remapAstLocations(t, {program: null}, map);
    remapAstLocations(t, {program: undefined}, map);

    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits parents before children, in depth-first order following VISITOR_KEYS order', () => {
    let t = makeT({
      Program: ['body'],
      Block: ['left', 'right'],
      Leaf: [],
    });
    let ast = {
      program: node('Program', 1, {
        body: [
          node('Block', 2, {
            left: node('Leaf', 3),
            right: node('Block', 4, {
              left: node('Leaf', 5),
              right: node('Leaf', 6),
            }),
          }),
          node('Leaf', 7),
        ],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5, 6, 7]);
  });

  it('respects the key order declared in VISITOR_KEYS rather than property order', () => {
    let t = makeT({
      Program: ['body'],
      Pair: ['second', 'first'],
      Leaf: [],
    });
    let ast = {
      program: node('Program', 1, {
        body: [
          node('Pair', 2, {
            first: node('Leaf', 3),
            second: node('Leaf', 4),
          }),
        ],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2, 4, 3]);
  });

  it('visits every element of array children in order', () => {
    let t = makeT({Program: ['body'], Leaf: []});
    let ast = {
      program: node('Program', 1, {
        body: [node('Leaf', 2), node('Leaf', 3), node('Leaf', 4)],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4]);
  });

  it('skips null/undefined single children and null array elements', () => {
    let t = makeT({
      Program: ['body', 'missing', 'nothing'],
      Wrapper: ['child'],
      Leaf: [],
    });
    let ast = {
      program: node('Program', 1, {
        body: [null, node('Wrapper', 2, {child: null}), undefined, node('Leaf', 3)],
        missing: undefined,
        nothing: null,
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('handles an empty array child', () => {
    let t = makeT({Program: ['body']});
    let ast = {program: node('Program', 1, {body: []})};
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('visits nodes of unknown type but does not descend into them', () => {
    let t = makeT({Program: ['body']});
    let ast = {
      program: node('Program', 1, {
        body: [node('Unknown', 2, {child: node('Unknown', 3)})],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('still traverses children of nodes that have no loc', () => {
    let t = makeT({Program: ['body'], NoLoc: ['child'], Leaf: []});
    let ast = {
      program: node('Program', 1, {
        body: [{type: 'NoLoc', child: node('Leaf', 2)}],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('still traverses children of nodes whose loc was nulled by the visitor', () => {
    let t = makeT({Program: ['body'], Leaf: []});
    let child = node('Leaf', 2);
    let ast = {program: node('Program', 1, {body: [child]})};
    let map = makeMap(); // returns null mapping -> loc set to null

    remapAstLocations(t, ast, map);

    assert.strictEqual(ast.program.loc, null);
    assert.strictEqual(child.loc, null);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('applies the visitor remapping to nested nodes', () => {
    let t = makeT({Program: ['body'], Leaf: []});
    let child = {
      type: 'Leaf',
      loc: {
        start: {line: 5, column: 3},
        end: {line: 5, column: 8},
      },
    };
    let ast = {program: node('Program', 1, {body: [child]})};
    let map = makeMap((line, column) => {
      if (line === 5 && column === 3) {
        return {original: {line: 10, column: 2}, source: 'a.js'};
      }
      return null;
    });

    remapAstLocations(t, ast, map);

    assert.strictEqual(ast.program.loc, null);
    assert.strictEqual(child.loc.start.line, 10);
    assert.strictEqual(child.loc.start.column, 2);
    assert.strictEqual(child.loc.end.line, 10);
    assert.strictEqual(child.loc.filename, 'a.js');
  });

  it('visits each node exactly once', () => {
    let t = makeT({Program: ['body'], Block: ['body'], Leaf: []});
    let ast = {
      program: node('Program', 1, {
        body: [
          node('Block', 2, {body: [node('Leaf', 3), node('Leaf', 4)]}),
          node('Block', 5, {body: [node('Leaf', 6)]}),
        ],
      }),
    };
    let map = makeMap();

    remapAstLocations(t, ast, map);

    let lines = visitedLines(map);
    assert.strictEqual(lines.length, 6);
    assert.strictEqual(new Set(lines).size, 6);
  });
});
