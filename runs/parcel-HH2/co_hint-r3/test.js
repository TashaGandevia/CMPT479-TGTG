import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('uses default offsets and wrapper length', () => {
    const result = createDependencyLocation({line: 1, column: 5}, 'foo');
    assert.deepStrictEqual(result, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      end: {line: 1, column: 9},
    });
  });

  it('applies line and column offsets to start and end', () => {
    const result = createDependencyLocation(
      {line: 1, column: 5},
      'foo',
      10,
      3,
    );
    assert.deepStrictEqual(result, {
      filePath: 'foo',
      start: {line: 11, column: 8},
      end: {line: 11, column: 12},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const result = createDependencyLocation(
      {line: 2, column: 4},
      'foo',
      0,
      0,
      0,
    );
    assert.strictEqual(result.start.column, 4);
    assert.strictEqual(result.end.column, 4 + 3 - 1);

    const result2 = createDependencyLocation(
      {line: 2, column: 4},
      'foo',
      0,
      0,
      4,
    );
    assert.strictEqual(result2.end.column, 4 + 3 - 1 + 4);
  });

  it('sets filePath to the specifier', () => {
    const result = createDependencyLocation({line: 3, column: 0}, './a/b.js');
    assert.strictEqual(result.filePath, './a/b.js');
    assert.strictEqual(result.end.column, 0 + 8 - 1 + 2);
  });

  it('keeps start and end on the same line', () => {
    const result = createDependencyLocation({line: 7, column: 2}, 'abc', 3, 1);
    assert.strictEqual(result.start.line, 10);
    assert.strictEqual(result.end.line, 10);
  });

  it('handles an empty specifier', () => {
    const result = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(result.filePath, '');
    assert.deepStrictEqual(result.start, {line: 1, column: 1});
    assert.deepStrictEqual(result.end, {line: 1, column: 1 - 1 + 2});
  });

  it('handles negative offsets', () => {
    const result = createDependencyLocation(
      {line: 5, column: 10},
      'ab',
      -2,
      -4,
    );
    assert.deepStrictEqual(result.start, {line: 3, column: 6});
    assert.deepStrictEqual(result.end, {line: 3, column: 10 + 2 - 1 + 2 - 4});
  });

  it('does not mutate the start argument', () => {
    const start = {line: 1, column: 2};
    createDependencyLocation(start, 'foo', 5, 5);
    assert.deepStrictEqual(start, {line: 1, column: 2});
  });

  it('returns distinct start and end objects', () => {
    const result = createDependencyLocation({line: 1, column: 1}, 'x');
    assert.notStrictEqual(result.start, result.end);
  });
});
