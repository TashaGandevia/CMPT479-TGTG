import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('uses the specifier as filePath', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, './foo');
    assert.strictEqual(loc.filePath, './foo');
  });

  it('applies default offsets (0) and default wrapper length (2)', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo');
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 1, column: 5},
      end: {line: 1, column: 5 + 3 - 1 + 2},
    });
    assert.strictEqual(loc.end.column, 9);
  });

  it('adds lineOffset to both start and end line', () => {
    const loc = createDependencyLocation({line: 2, column: 4}, 'abc', 10);
    assert.strictEqual(loc.start.line, 12);
    assert.strictEqual(loc.end.line, 12);
    assert.strictEqual(loc.start.column, 4);
    assert.strictEqual(loc.end.column, 4 + 3 - 1 + 2);
  });

  it('adds columnOffset to both start and end column', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo', 10, 3);
    assert.deepStrictEqual(loc, {
      filePath: 'foo',
      start: {line: 11, column: 8},
      end: {line: 11, column: 12},
    });
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 5}, 'foo', 0, 0, 0);
    assert.strictEqual(loc.end.column, 7);
    const loc2 = createDependencyLocation({line: 1, column: 5}, 'foo', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 12);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 3, column: 7}, '');
    assert.strictEqual(loc.filePath, '');
    assert.deepStrictEqual(loc.start, {line: 3, column: 7});
    assert.deepStrictEqual(loc.end, {line: 3, column: 7 - 1 + 2});
  });

  it('handles negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 10}, 'ab', -2, -3);
    assert.deepStrictEqual(loc.start, {line: 3, column: 7});
    assert.deepStrictEqual(loc.end, {line: 3, column: 10 + 2 - 1 + 2 - 3});
  });

  it('does not mutate the start argument', () => {
    const start = {line: 1, column: 2};
    createDependencyLocation(start, 'x', 5, 5);
    assert.deepStrictEqual(start, {line: 1, column: 2});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'x');
    assert.notStrictEqual(loc.start, loc.end);
  });
});
