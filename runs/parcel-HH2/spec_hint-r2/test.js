import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('returns the specifier as filePath', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.strictEqual(loc.filePath, 'foo');
  });

  it('uses default offsets and wrapper length', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo');
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      // 5 + 3 - 1 + 2 + 0
      end: {line: 1, column: 9},
    });
  });

  it('applies line offset to both start and end', () => {
    const loc = createDependencyLocation({line: 3, column: 2}, 'abc', 10);
    assert.strictEqual(loc.start.line, 13);
    assert.strictEqual(loc.end.line, 13);
    assert.strictEqual(loc.start.column, 2);
    assert.strictEqual(loc.end.column, 2 + 3 - 1 + 2);
  });

  it('applies column offset to both start and end', () => {
    const loc = createDependencyLocation({line: 1, column: 4}, 'abc', 0, 7);
    assert.strictEqual(loc.start.column, 11);
    assert.strictEqual(loc.end.column, 4 + 3 - 1 + 2 + 7);
    assert.strictEqual(loc.start.line, 1);
    assert.strictEqual(loc.end.line, 1);
  });

  it('uses a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 2, column: 1}, 'abcd', 0, 0, 0);
    assert.strictEqual(loc.end.column, 1 + 4 - 1 + 0);
    const loc2 = createDependencyLocation({line: 2, column: 1}, 'abcd', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 1 + 4 - 1 + 5);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.strictEqual(loc.start.column, 1);
    assert.strictEqual(loc.end.column, 1 + 0 - 1 + 2);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'ab', -2, -3);
    assert.deepStrictEqual(loc, {
      filePath: 'ab',
      start: {line: 3, column: 2},
      end: {line: 3, column: 5 + 2 - 1 + 2 - 3},
    });
  });

  it('does not mutate the start object', () => {
    const start = {line: 1, column: 1};
    createDependencyLocation(start, 'x', 4, 4);
    assert.deepStrictEqual(start, {line: 1, column: 1});
  });

  it('returns new start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'x');
    assert.notStrictEqual(loc.start, loc.end);
  });
});
