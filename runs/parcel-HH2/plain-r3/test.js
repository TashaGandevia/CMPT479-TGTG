import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('uses the specifier as filePath', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.strictEqual(loc.filePath, 'foo');
  });

  it('computes start and end with default offsets and wrapper length', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo');
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      // 5 + 3 - 1 + 2 + 0 = 9
      end: {line: 1, column: 9},
    });
  });

  it('applies lineOffset to both start and end lines', () => {
    const loc = createDependencyLocation({line: 3, column: 2}, 'abc', 10);
    assert.strictEqual(loc.start.line, 13);
    assert.strictEqual(loc.end.line, 13);
    assert.strictEqual(loc.start.column, 2);
    // 2 + 3 - 1 + 2 = 6
    assert.strictEqual(loc.end.column, 6);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 1, column: 4}, 'abc', 0, 7);
    assert.strictEqual(loc.start.column, 11);
    // 4 + 3 - 1 + 2 + 7 = 15
    assert.strictEqual(loc.end.column, 15);
    assert.strictEqual(loc.start.line, 1);
    assert.strictEqual(loc.end.line, 1);
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 2, column: 1}, 'abcd', 0, 0, 0);
    // 1 + 4 - 1 + 0 + 0 = 4
    assert.strictEqual(loc.end.column, 4);

    const loc2 = createDependencyLocation({line: 2, column: 1}, 'abcd', 0, 0, 5);
    // 1 + 4 - 1 + 5 = 9
    assert.strictEqual(loc2.end.column, 9);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    // 1 + 0 - 1 + 2 = 2
    assert.strictEqual(loc.end.column, 2);
  });

  it('combines all offsets', () => {
    const loc = createDependencyLocation(
      {line: 5, column: 10},
      'lodash',
      2,
      3,
      2,
    );
    assert.deepStrictEqual(loc, {
      filePath: 'lodash',
      start: {line: 7, column: 13},
      // 10 + 6 - 1 + 2 + 3 = 20
      end: {line: 7, column: 20},
    });
  });

  it('does not mutate the start argument', () => {
    const start = {line: 1, column: 1};
    createDependencyLocation(start, 'x', 5, 5);
    assert.deepStrictEqual(start, {line: 1, column: 1});
  });
});
