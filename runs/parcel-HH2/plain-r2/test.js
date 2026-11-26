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
      // 5 + 3 - 1 + 2 + 0
      end: {line: 1, column: 9},
    });
  });

  it('applies lineOffset to both start and end lines', () => {
    const loc = createDependencyLocation({line: 3, column: 4}, 'abc', 10);
    assert.strictEqual(loc.start.line, 13);
    assert.strictEqual(loc.end.line, 13);
    assert.strictEqual(loc.start.column, 4);
    assert.strictEqual(loc.end.column, 4 + 3 - 1 + 2);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 2, column: 4}, 'abc', 0, 7);
    assert.strictEqual(loc.start.column, 11);
    assert.strictEqual(loc.end.column, 4 + 3 - 1 + 2 + 7);
    assert.strictEqual(loc.start.line, 2);
    assert.strictEqual(loc.end.line, 2);
  });

  it('applies both offsets together', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo', 10, 2);
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 11, column: 7},
      end: {line: 11, column: 11},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo', 0, 0, 0);
    assert.strictEqual(loc.end.column, 5 + 3 - 1 + 0);
    const loc2 = createDependencyLocation({line: 1, column: 5}, 'foo', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 5 + 3 - 1 + 5);
  });

  it('handles longer specifiers', () => {
    const spec = './some/long/path.js';
    const loc = createDependencyLocation({line: 4, column: 10}, spec);
    assert.strictEqual(loc.end.column, 10 + spec.length - 1 + 2);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.strictEqual(loc.start.column, 1);
    assert.strictEqual(loc.end.column, 1 - 1 + 2);
  });

  it('does not mutate the start argument', () => {
    const start = {line: 2, column: 3};
    createDependencyLocation(start, 'x', 5, 5);
    assert.deepStrictEqual(start, {line: 2, column: 3});
  });

  it('returns a new object each call', () => {
    const start = {line: 1, column: 1};
    const a = createDependencyLocation(start, 'x');
    const b = createDependencyLocation(start, 'x');
    assert.notStrictEqual(a, b);
    assert.notStrictEqual(a.start, b.start);
    assert.deepStrictEqual(a, b);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'ab', -2, -3);
    assert.strictEqual(loc.start.line, 3);
    assert.strictEqual(loc.start.column, 2);
    assert.strictEqual(loc.end.line, 3);
    assert.strictEqual(loc.end.column, 5 + 2 - 1 + 2 - 3);
  });
});
