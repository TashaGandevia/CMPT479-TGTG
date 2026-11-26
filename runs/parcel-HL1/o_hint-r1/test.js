import assert from 'assert';
import sinon from 'sinon';

import {remapAstLocations} from '../packages/transformers/babel/src/remapAstLocations.js';

// Minimal fake of the `@babel/types` namespace: only VISITOR_KEYS is used.
const t = {
  VISITOR_KEYS: {
    Program: ['directives', 'body'],
    ExpressionStatement: ['expression'],
    BinaryExpression: ['left', 'right'],
    Identifier: [],
  },
};

function loc(line, column = 0, endColumn = 5) {
  return {
    start: {line, column},
    end: {line, column: endColumn},
  };
}

function node(type, line, props = {}) {
  return {type, loc: loc(line), ...props};
}

// Creates a fake source map that records the order in which start lines are
// looked up, and returns a mapping that keeps things mapped.
function makeRecordingMap() {
  const visited = [];
  const map = {
    findClosestMapping: sinon.spy((line, column) => {
      visited.push(line);
      return {
        original: {line, column},
        source: 'orig.js',
      };
    }),
  };
  return {map, visited};
}

describe('traverseAll (via remapAstLocations)', () => {
  it('does nothing when the program is null/undefined', () => {
    const {map} = makeRecordingMap();
    assert.doesNotThrow(() => remapAstLocations(t, {program: null}, map));
    assert.doesNotThrow(() => remapAstLocations(t, {program: undefined}, map));
    assert.strictEqual(map.findClosestMapping.callCount, 0);
  });

  it('visits the root node itself', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {body: [], directives: []});
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1]);
  });

  it('visits nodes in pre-order (parent before children)', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [],
      body: [
        node('ExpressionStatement', 2, {
          expression: node('BinaryExpression', 3, {
            left: node('Identifier', 4),
            right: node('Identifier', 5),
          }),
        }),
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1, 2, 3, 4, 5]);
  });

  it('traverses array children in order and keys in VISITOR_KEYS order', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      // body is declared after directives in VISITOR_KEYS
      body: [
        node('ExpressionStatement', 4, {expression: node('Identifier', 5)}),
        node('ExpressionStatement', 6, {expression: node('Identifier', 7)}),
      ],
      directives: [node('Identifier', 2), node('Identifier', 3)],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1, 2, 3, 4, 5, 6, 7]);
  });

  it('skips null/undefined children and array holes without throwing', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [null, node('Identifier', 2), undefined],
      body: [
        node('ExpressionStatement', 3, {expression: null}),
        node('ExpressionStatement', 4), // expression key missing entirely
      ],
    });
    assert.doesNotThrow(() => remapAstLocations(t, {program}, map));
    assert.deepStrictEqual(visited, [1, 2, 3, 4]);
  });

  it('visits nodes of unknown types but does not descend into them', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [],
      body: [
        node('MysteryNode', 2, {
          body: [node('Identifier', 3)],
          expression: node('Identifier', 4),
        }),
        node('Identifier', 5),
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1, 2, 5]);
  });

  it('only follows keys listed in VISITOR_KEYS', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [],
      body: [],
      extra: node('Identifier', 2),
      leadingComments: [node('Identifier', 3)],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1]);
  });

  it('still traverses children of nodes that have no loc', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [],
      body: [
        {
          type: 'ExpressionStatement',
          // no loc
          expression: node('Identifier', 2),
        },
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1, 2]);
  });

  it('does not look up nodes whose loc has no start', () => {
    const {map, visited} = makeRecordingMap();
    const program = node('Program', 1, {
      directives: [],
      body: [
        {
          type: 'ExpressionStatement',
          loc: {end: {line: 9, column: 1}},
          expression: node('Identifier', 2),
        },
      ],
    });
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(visited, [1, 2]);
  });

  it('passes start line and column of each node to findClosestMapping', () => {
    const map = {findClosestMapping: sinon.stub().returns(null)};
    const program = {
      type: 'Program',
      loc: loc(1, 3),
      directives: [],
      body: [
        {
          type: 'ExpressionStatement',
          loc: loc(2, 7),
          expression: {type: 'Identifier', loc: loc(3, 11)},
        },
      ],
    };
    remapAstLocations(t, {program}, map);
    assert.deepStrictEqual(
      map.findClosestMapping.args,
      [
        [1, 3],
        [2, 7],
        [3, 11],
      ],
    );
  });

  it('applies the visitor to every node, remapping locations', () => {
    const map = {
      findClosestMapping: sinon.stub().callsFake((line, column) => ({
        original: {line: line + 100, column: column + 1},
        source: 'src.js',
      })),
    };
    const id = node('Identifier', 2);
    const stmt = node('ExpressionStatement', 1, {expression: id});
    const program = node('Program', 1, {directives: [], body: [stmt]});
    remapAstLocations(t, {program}, map);

    assert.strictEqual(program.loc.start.line, 101);
    assert.strictEqual(program.loc.filename, 'src.js');
    assert.strictEqual(stmt.loc.start.line, 101);
    assert.strictEqual(stmt.loc.filename, 'src.js');
    assert.strictEqual(id.loc.start.line, 102);
    assert.strictEqual(id.loc.start.column, 1);
    assert.strictEqual(id.loc.end.line, 102);
    assert.strictEqual(id.loc.filename, 'src.js');
  });

  it('sets loc to null for nodes without a mapping and keeps traversing', () => {
    const map = {
      findClosestMapping: sinon.stub().returns(undefined),
    };
    const id = node('Identifier', 3);
    const stmt = node('ExpressionStatement', 2, {expression: id});
    const program = node('Program', 1, {directives: [], body: [stmt]});
    remapAstLocations(t, {program}, map);

    assert.strictEqual(program.loc, null);
    assert.strictEqual(stmt.loc, null);
    assert.strictEqual(id.loc, null);
    assert.strictEqual(map.findClosestMapping.callCount, 3);
  });

  it('sets loc to null when the mapping has no original position', () => {
    const map = {
      findClosestMapping: sinon.stub().returns({original: null}),
    };
    const program = node('Program', 1, {directives: [], body: []});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(program.loc, null);
  });

  it('handles a large, deeply nested tree', () => {
    const {map, visited} = makeRecordingMap();
    let inner = node('Identifier', 1000);
    for (let i = 999; i >= 2; i--) {
      inner = node('ExpressionStatement', i, {expression: inner});
    }
    const program = node('Program', 1, {directives: [], body: [inner]});
    remapAstLocations(t, {program}, map);
    assert.strictEqual(visited.length, 1000);
    assert.strictEqual(visited[0], 1);
    assert.strictEqual(visited[999], 1000);
  });
});
