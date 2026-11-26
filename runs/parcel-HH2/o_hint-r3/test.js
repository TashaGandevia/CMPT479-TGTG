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
      {line: 2, column: 3},
      'abc',
      10,
      4,
      0,
    );
    assert.deepStrictEqual(result, {
      filePath: 'abc',
      start: {line: 12, column: 7},
      end: {line: 12, column: 9},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const result = createDependencyLocation(
      {line: 1, column: 1},
      'react',
      0,
      0,
      0,
    );
    // 1 + 5 - 1 + 0 + 0
    assert.strictEqual(result.end.column, 5);
    const wrapped = createDependencyLocation(
      {line: 1, column: 1},
      'react',
      0,
      0,
      2,
    );
    assert.strictEqual(wrapped.end.column, 7);
  });

  it('handles an empty specifier', () => {
    const result = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(result.filePath, '');
    assert.deepStrictEqual(result.start, {line: 1, column: 1});
    assert.deepStrictEqual(result.end, {line: 1, column: 2});
  });

  it('keeps start and end on the same line', () => {
    const result = createDependencyLocation({line: 7, column: 0}, './a', 3);
    assert.strictEqual(result.start.line, 10);
    assert.strictEqual(result.end.line, 10);
  });

  it('does not mutate the start argument', () => {
    const start = {line: 4, column: 2};
    createDependencyLocation(start, 'x', 5, 5);
    assert.deepStrictEqual(start, {line: 4, column: 2});
  });

  it('returns the specifier as filePath', () => {
    const result = createDependencyLocation({line: 1, column: 0}, '../some/path.js');
    assert.strictEqual(result.filePath, '../some/path.js');
  });
});
