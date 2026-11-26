import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('uses default offsets and wrapper length', () => {
    const result = createDependencyLocation({line: 1, column: 5}, 'abc');
    assert.deepStrictEqual(result, {
      filePath: 'abc',
      start: {line: 1, column: 5},
      end: {line: 1, column: 9}, // 5 + 3 - 1 + 2 + 0
    });
  });

  it('applies line and column offsets to start and end', () => {
    const result = createDependencyLocation(
      {line: 2, column: 3},
      'foo',
      10,
      4,
      0,
    );
    assert.deepStrictEqual(result, {
      filePath: 'foo',
      start: {line: 12, column: 7},
      end: {line: 12, column: 9}, // 3 + 3 - 1 + 0 + 4
    });
  });

  it('respects a custom importWrapperLength', () => {
    const result = createDependencyLocation(
      {line: 4, column: 10},
      'abcd',
      0,
      0,
      5,
    );
    assert.strictEqual(result.start.column, 10);
    assert.strictEqual(result.end.column, 18); // 10 + 4 - 1 + 5
  });

  it('keeps start and end on the same line', () => {
    const result = createDependencyLocation({line: 7, column: 0}, 'x', 3, 0);
    assert.strictEqual(result.start.line, 10);
    assert.strictEqual(result.end.line, 10);
  });

  it('handles an empty specifier', () => {
    const result = createDependencyLocation({line: 1, column: 0}, '');
    assert.strictEqual(result.filePath, '');
    assert.deepStrictEqual(result.start, {line: 1, column: 0});
    assert.deepStrictEqual(result.end, {line: 1, column: 1}); // 0 + 0 - 1 + 2
  });

  it('supports negative offsets', () => {
    const result = createDependencyLocation(
      {line: 5, column: 5},
      'ab',
      -2,
      -3,
    );
    assert.deepStrictEqual(result.start, {line: 3, column: 2});
    assert.deepStrictEqual(result.end, {line: 3, column: 5}); // 5 + 2 - 1 + 2 - 3
  });

  it('does not mutate the start argument', () => {
    const start = {line: 3, column: 4};
    createDependencyLocation(start, 'mod', 1, 1);
    assert.deepStrictEqual(start, {line: 3, column: 4});
  });

  it('returns distinct start and end objects', () => {
    const result = createDependencyLocation({line: 1, column: 1}, 'a');
    assert.notStrictEqual(result.start, result.end);
  });

  it('sets filePath to the specifier', () => {
    const result = createDependencyLocation(
      {line: 1, column: 1},
      './some/path.js',
    );
    assert.strictEqual(result.filePath, './some/path.js');
  });
});
