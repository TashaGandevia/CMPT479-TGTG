import assert from 'assert';
import sinon from 'sinon';
import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

function loc(line, column = 0, endColumn = column + 5) {
  return {
    start: {line, column},
    end: {line, column: endColumn},
  };
}

function makeT(extra = {}) {
  return {
    VISITOR_KEYS: {
      Program: ['directives', 'body'],
      ExpressionStatement: ['expression'],
      BinaryExpression: ['left', 'right'],
      Identifier: [],
      ...extra,
    },
  };
}

function makeMap(returnValue = null) {
  return {
    findClosestMapping: sinon.stub().returns(returnValue),
  };
}

function visitedLines(map) {
  return map.findClosestMapping.args.map(args => args[0]);
}

describe('traverseAll (via remapAstLocations)', () => {
  it('visits the program node itself', () => {
    const map = makeMap();
    const ast = {program: {type: 'Program', loc: loc(1), body: []}};
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [1]);
  });

  it('does nothing when program is missing', () => {
    const map = makeMap();
    remapAstLocations(makeT(), {program: null}, map);
    remapAstLocations(makeT(), {program: undefined}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits nodes in pre-order, following VISITOR_KEYS order', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        loc: loc(1),
        directives: [],
        body: [
          {
            type: 'ExpressionStatement',
            loc: loc(2),
            expression: {
              type: 'BinaryExpression',
              loc: loc(3),
              left: {type: 'Identifier', loc: loc(4)},
              right: {type: 'Identifier', loc: loc(5)},
            },
          },
          {
            type: 'ExpressionStatement',
            loc: loc(6),
            expression: {type: 'Identifier', loc: loc(7)},
          },
        ],
      },
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3, 4, 5, 6, 7]);
  });

  it('respects the key order given in VISITOR_KEYS', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        loc: loc(1),
        directives: [{type: 'Identifier', loc: loc(2)}],
        body: [{type: 'Identifier', loc: loc(3)}],
      },
    };
    remapAstLocations(
      makeT({Program: ['body', 'directives']}),
      ast,
      map,
    );
    assert.deepStrictEqual(visitedLines(map), [1, 3, 2]);
  });

  it('skips null and undefined children, in arrays and single properties', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        loc: loc(1),
        directives: undefined,
        body: [
          null,
          {
            type: 'BinaryExpression',
            loc: loc(2),
            left: null,
            right: {type: 'Identifier', loc: loc(3)},
          },
          undefined,
        ],
      },
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2, 3]);
  });

  it('visits but does not descend into nodes with unknown types', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        loc: loc(1),
        directives: [],
        body: [
          {
            type: 'Mystery',
            loc: loc(2),
            expression: {type: 'Identifier', loc: loc(3)},
          },
        ],
      },
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('does not descend into node types with empty visitor keys', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        loc: loc(1),
        directives: [],
        body: [
          {
            type: 'Identifier',
            loc: loc(2),
            left: {type: 'Identifier', loc: loc(3)},
          },
        ],
      },
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [1, 2]);
  });

  it('does not consult the map for nodes without loc but still traverses their children', () => {
    const map = makeMap();
    const ast = {
      program: {
        type: 'Program',
        directives: [],
        body: [
          {
            type: 'ExpressionStatement',
            expression: {type: 'Identifier', loc: loc(9)},
          },
        ],
      },
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(visitedLines(map), [9]);
  });

  it('passes start line and column to findClosestMapping', () => {
    const map = makeMap();
    const ast = {
      program: {type: 'Program', loc: loc(7, 3, 12), body: []},
    };
    remapAstLocations(makeT(), ast, map);
    assert.deepStrictEqual(map.findClosestMapping.args[0], [7, 3]);
  });

  it('sets loc to null when there is no mapping, and still traverses children', () => {
    const map = makeMap(null);
    const child = {type: 'Identifier', loc: loc(2)};
    const program = {
      type: 'Program',
      loc: loc(1),
      directives: [],
      body: [child],
    };
    remapAstLocations(makeT(), {program}, map);
    assert.strictEqual(program.loc, null);
    assert.strictEqual(child.loc, null);
    assert.strictEqual(map.findClosestMapping.callCount, 2);
  });

  it('sets loc to null when mapping has no original', () => {
    const map = makeMap({source: 'a.js'});
    const program = {type: 'Program', loc: loc(1), body: []};
    remapAstLocations(makeT(), {program}, map);
    assert.strictEqual(program.loc, null);
  });

  it('remaps loc of every visited node when a mapping exists', () => {
    const map = makeMap({original: {line: 10, column: 2}, source: 'a.js'});
    const child = {type: 'Identifier', loc: loc(4, 1, 6)};
    const program = {
      type: 'Program',
      loc: loc(3, 4, 10),
      directives: [],
      body: [child],
    };
    remapAstLocations(makeT(), {program}, map);

    assert.strictEqual(program.loc.start.line, 10);
    assert.strictEqual(program.loc.start.column, 2);
    assert.strictEqual(program.loc.end.line, 10);
    assert.strictEqual(program.loc.filename, 'a.js');

    assert.strictEqual(child.loc.start.line, 10);
    assert.strictEqual(child.loc.start.column, 2);
    assert.strictEqual(child.loc.end.line, 10);
    assert.strictEqual(child.loc.filename, 'a.js');
  });

  it('handles nodes with loc but without start by leaving loc untouched', () => {
    const map = makeMap();
    const original = {end: {line: 1, column: 2}};
    const program = {type: 'Program', loc: original, body: []};
    remapAstLocations(makeT(), {program}, map);
    assert.strictEqual(map.findClosestMapping.callCount, 0);
    assert.strictEqual(program.loc, original);
  });

  it('handles deeply nested structures', () => {
    const map = makeMap();
    let node = {type: 'Identifier', loc: loc(100)};
    for (let i = 99; i >= 2; i--) {
      node = {type: 'ExpressionStatement', loc: loc(i), expression: node};
    }
    const program = {type: 'Program', loc: loc(1), directives: [], body: [node]};
    remapAstLocations(makeT(), {program}, map);
    const lines = visitedLines(map);
    assert.strictEqual(lines.length, 100);
    assert.strictEqual(lines[0], 1);
    assert.strictEqual(lines[99], 100);
  });
});
