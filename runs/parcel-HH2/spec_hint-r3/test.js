import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('uses the specifier as filePath', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, './foo');
    assert.strictEqual(loc.filePath, './foo');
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
    const loc = createDependencyLocation({line: 2, column: 3}, 'abc', 10);
    assert.strictEqual(loc.start.line, 12);
    assert.strictEqual(loc.end.line, 12);
    assert.strictEqual(loc.start.column, 3);
    assert.strictEqual(loc.end.column, 3 + 3 - 1 + 2);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 2, column: 3}, 'abc', 0, 4);
    assert.strictEqual(loc.start.line, 2);
    assert.strictEqual(loc.start.column, 7);
    assert.strictEqual(loc.end.line, 2);
    assert.strictEqual(loc.end.column, 3 + 3 - 1 + 2 + 4);
  });

  it('applies both line and column offsets together', () => {
    const loc = createDependencyLocation({line: 2, column: 3}, 'abc', 10, 4);
    assert.deepStrictEqual(loc, {
      filePath: 'abc',
      start: {line: 12, column: 7},
      end: {line: 12, column: 11},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'x', 0, 0, 0);
    assert.strictEqual(loc.end.column, 1 + 1 - 1 + 0);

    const loc2 = createDependencyLocation({line: 1, column: 1}, 'x', 0, 0, 6);
    assert.strictEqual(loc2.end.column, 1 + 1 - 1 + 6);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 3, column: 4}, '');
    assert.strictEqual(loc.filePath, '');
    assert.deepStrictEqual(loc.start, {line: 3, column: 4});
    // 4 + 0 - 1 + 2 + 0
    assert.deepStrictEqual(loc.end, {line: 3, column: 5});
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 10, column: 10}, 'ab', -3, -4);
    assert.deepStrictEqual(loc.start, {line: 7, column: 6});
    assert.deepStrictEqual(loc.end, {line: 7, column: 10 + 2 - 1 + 2 - 4});
  });

  it('does not mutate the start argument', () => {
    const start = {line: 1, column: 2};
    createDependencyLocation(start, 'foo', 5, 5);
    assert.deepStrictEqual(start, {line: 1, column: 2});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.notStrictEqual(loc.start, loc.end);
  });

  it('treats explicit undefined offsets as defaults', () => {
    const loc = createDependencyLocation(
      {line: 1, column: 5},
      'foo',
      undefined,
      undefined,
      undefined,
    );
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      end: {line: 1, column: 9},
    });
  });
});
