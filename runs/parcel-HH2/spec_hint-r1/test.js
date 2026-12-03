import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('returns filePath equal to the specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, './foo');
    assert.strictEqual(loc.filePath, './foo');
  });

  it('uses default offsets (0) and default wrapper length (2)', () => {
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
    assert.strictEqual(loc.end.column, 2 + 3 - 1 + 2);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 1, column: 4}, 'abcd', 0, 7);
    assert.strictEqual(loc.start.column, 11);
    assert.strictEqual(loc.end.column, 4 + 4 - 1 + 2 + 7);
    assert.strictEqual(loc.start.line, 1);
    assert.strictEqual(loc.end.line, 1);
  });

  it('uses a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 2, column: 1}, 'ab', 0, 0, 0);
    assert.strictEqual(loc.end.column, 1 + 2 - 1 + 0);

    const loc2 = createDependencyLocation({line: 2, column: 1}, 'ab', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 1 + 2 - 1 + 5);
  });

  it('combines all offsets and wrapper length', () => {
    const loc = createDependencyLocation(
      {line: 5, column: 10},
      'module',
      2,
      3,
      4,
    );
    assert.deepStrictEqual(loc, {
      filePath: 'module',
      start: {line: 7, column: 13},
      end: {line: 7, column: 10 + 6 - 1 + 4 + 3},
    });
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.strictEqual(loc.start.column, 1);
    // 1 + 0 - 1 + 2 = 2
    assert.strictEqual(loc.end.column, 2);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'x', -2, -3);
    assert.strictEqual(loc.start.line, 3);
    assert.strictEqual(loc.start.column, 2);
    assert.strictEqual(loc.end.line, 3);
    assert.strictEqual(loc.end.column, 5 + 1 - 1 + 2 - 3);
  });

  it('does not mutate the start argument', () => {
    const start = {line: 4, column: 6};
    createDependencyLocation(start, 'abc', 1, 1);
    assert.deepStrictEqual(start, {line: 4, column: 6});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'a');
    assert.notStrictEqual(loc.start, loc.end);
  });
});
