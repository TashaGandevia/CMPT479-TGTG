import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('returns filePath equal to the specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, './foo');
    assert.strictEqual(loc.filePath, './foo');
  });

  it('uses default offsets and wrapper length', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo');
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      end: {line: 1, column: 5 + 3 - 1 + 2},
    });
  });

  it('applies lineOffset and columnOffset to start and end', () => {
    const loc = createDependencyLocation({line: 2, column: 3}, 'abcd', 10, 4);
    assert.deepStrictEqual(loc, {
      filePath: 'abcd',
      start: {line: 12, column: 7},
      end: {line: 12, column: 3 + 4 - 1 + 2 + 4},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 4, column: 1}, 'abc', 0, 0, 0);
    assert.strictEqual(loc.start.column, 1);
    assert.strictEqual(loc.end.column, 3);

    const loc2 = createDependencyLocation({line: 4, column: 1}, 'abc', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 1 + 3 - 1 + 5);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.strictEqual(loc.start.column, 1);
    assert.strictEqual(loc.end.column, 1 + 0 - 1 + 2);
  });

  it('keeps start and end on the same line', () => {
    const loc = createDependencyLocation({line: 7, column: 2}, 'x', 3, 0);
    assert.strictEqual(loc.start.line, 10);
    assert.strictEqual(loc.end.line, 10);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 10}, 'ab', -2, -3);
    assert.strictEqual(loc.start.line, 3);
    assert.strictEqual(loc.start.column, 7);
    assert.strictEqual(loc.end.line, 3);
    assert.strictEqual(loc.end.column, 10 + 2 - 1 + 2 - 3);
  });

  it('does not mutate the start argument', () => {
    const start = {line: 3, column: 4};
    createDependencyLocation(start, 'foo', 1, 1);
    assert.deepStrictEqual(start, {line: 3, column: 4});
  });

  it('returns new start/end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.notStrictEqual(loc.start, loc.end);
  });
});
