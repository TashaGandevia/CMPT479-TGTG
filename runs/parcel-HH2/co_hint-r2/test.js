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
      // 5 + 3 - 1 + 2 + 0
      end: {line: 1, column: 9},
    });
  });

  it('applies lineOffset to both start and end lines', () => {
    const loc = createDependencyLocation({line: 3, column: 2}, 'abc', 10);
    assert.strictEqual(loc.start.line, 13);
    assert.strictEqual(loc.end.line, 13);
    assert.strictEqual(loc.start.column, 2);
    assert.strictEqual(loc.end.column, 2 + 3 - 1 + 2);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 4, column: 7}, 'abcd', 0, 5);
    assert.strictEqual(loc.start.line, 4);
    assert.strictEqual(loc.end.line, 4);
    assert.strictEqual(loc.start.column, 12);
    // 7 + 4 - 1 + 2 + 5
    assert.strictEqual(loc.end.column, 17);
  });

  it('uses a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo', 0, 0, 0);
    // 1 + 3 - 1 + 0 + 0
    assert.strictEqual(loc.end.column, 3);

    const loc2 = createDependencyLocation({line: 1, column: 1}, 'foo', 0, 0, 5);
    // 1 + 3 - 1 + 5 + 0
    assert.strictEqual(loc2.end.column, 8);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 2, column: 3}, '');
    assert.strictEqual(loc.filePath, '');
    // 3 + 0 - 1 + 2
    assert.strictEqual(loc.end.column, 4);
  });

  it('combines all offsets together', () => {
    const loc = createDependencyLocation(
      {line: 2, column: 3},
      'hello',
      4,
      6,
      3,
    );
    assert.deepStrictEqual(loc, {
      filePath: 'hello',
      start: {line: 6, column: 9},
      // 3 + 5 - 1 + 3 + 6
      end: {line: 6, column: 16},
    });
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'ab', -2, -3);
    assert.deepStrictEqual(loc.start, {line: 3, column: 2});
    // 5 + 2 - 1 + 2 - 3
    assert.deepStrictEqual(loc.end, {line: 3, column: 5});
  });

  it('does not mutate the start argument', () => {
    const start = {line: 1, column: 1};
    createDependencyLocation(start, 'foo', 3, 3);
    assert.deepStrictEqual(start, {line: 1, column: 1});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.notStrictEqual(loc.start, loc.end);
  });
});
