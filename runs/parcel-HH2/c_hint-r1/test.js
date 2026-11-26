import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('sets filePath to the specifier', () => {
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
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 1, column: 4}, 'abc', 0, 7);
    assert.strictEqual(loc.start.column, 11);
    // 4 + 3 - 1 + 2 + 7 = 15
    assert.strictEqual(loc.end.column, 15);
  });

  it('uses a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 0}, 'abcd', 0, 0, 0);
    // 0 + 4 - 1 + 0 + 0 = 3
    assert.strictEqual(loc.end.column, 3);

    const loc2 = createDependencyLocation({line: 1, column: 0}, 'abcd', 0, 0, 5);
    // 0 + 4 - 1 + 5 = 8
    assert.strictEqual(loc2.end.column, 8);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 2, column: 3}, '');
    assert.strictEqual(loc.filePath, '');
    assert.deepStrictEqual(loc.start, {line: 2, column: 3});
    // 3 + 0 - 1 + 2 = 4
    assert.deepStrictEqual(loc.end, {line: 2, column: 4});
  });

  it('combines all offsets and parameters', () => {
    const loc = createDependencyLocation(
      {line: 5, column: 10},
      'module',
      2,
      3,
      1,
    );
    assert.deepStrictEqual(loc, {
      filePath: 'module',
      start: {line: 7, column: 13},
      // 10 + 6 - 1 + 1 + 3 = 19
      end: {line: 7, column: 19},
    });
  });

  it('does not mutate the start object', () => {
    const start = {line: 1, column: 1};
    createDependencyLocation(start, 'foo', 5, 5);
    assert.deepStrictEqual(start, {line: 1, column: 1});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.notStrictEqual(loc.start, loc.end);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'x', -2, -3);
    assert.strictEqual(loc.start.line, 3);
    assert.strictEqual(loc.start.column, 2);
    // 5 + 1 - 1 + 2 - 3 = 4
    assert.strictEqual(loc.end.column, 4);
  });
});
