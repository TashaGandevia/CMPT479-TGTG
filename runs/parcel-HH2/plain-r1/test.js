import assert from 'assert';
import createDependencyLocation from '../packages/core/utils/src/dependency-location.js';

describe('createDependencyLocation', () => {
  it('returns the specifier as filePath', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'foo');
    assert.strictEqual(loc.filePath, 'foo');
  });

  it('uses default offsets and default wrapper length of 2', () => {
    const loc = createDependencyLocation({line: 3, column: 5}, 'abc');
    assert.deepStrictEqual(loc, {
      filePath: 'abc',
      start: {line: 3, column: 5},
      end: {line: 3, column: 5 + 3 - 1 + 2},
    });
  });

  it('applies line and column offsets to start and end', () => {
    const loc = createDependencyLocation({line: 2, column: 4}, 'hello', 10, 20);
    assert.deepStrictEqual(loc.start, {line: 12, column: 24});
    assert.deepStrictEqual(loc.end, {line: 12, column: 4 + 5 - 1 + 2 + 20});
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'abcd', 0, 0, 0);
    assert.strictEqual(loc.end.column, 1 + 4 - 1 + 0);

    const loc2 = createDependencyLocation({line: 1, column: 1}, 'abcd', 0, 0, 5);
    assert.strictEqual(loc2.end.column, 1 + 4 - 1 + 5);
  });

  it('keeps end on the same line as start', () => {
    const loc = createDependencyLocation({line: 7, column: 2}, 'x', 3);
    assert.strictEqual(loc.start.line, 10);
    assert.strictEqual(loc.end.line, 10);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.deepStrictEqual(loc.start, {line: 1, column: 1});
    assert.deepStrictEqual(loc.end, {line: 1, column: 1 + 0 - 1 + 2});
  });

  it('does not mutate the start argument', () => {
    const start = {line: 4, column: 6};
    createDependencyLocation(start, 'mod', 1, 1);
    assert.deepStrictEqual(start, {line: 4, column: 6});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'mod');
    assert.notStrictEqual(loc.start, loc.end);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'ab', -2, -3);
    assert.deepStrictEqual(loc.start, {line: 3, column: 2});
    assert.deepStrictEqual(loc.end, {line: 3, column: 5 + 2 - 1 + 2 - 3});
  });
});
