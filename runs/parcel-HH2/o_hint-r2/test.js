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
      end: {line: 1, column: 5 + 3 - 1 + 2},
    });
  });

  it('applies lineOffset to both start and end lines', () => {
    const loc = createDependencyLocation({line: 2, column: 1}, 'abc', 3);
    assert.strictEqual(loc.start.line, 5);
    assert.strictEqual(loc.end.line, 5);
    assert.strictEqual(loc.start.column, 1);
    assert.strictEqual(loc.end.column, 1 + 3 - 1 + 2);
  });

  it('applies columnOffset to both start and end columns', () => {
    const loc = createDependencyLocation({line: 1, column: 10}, 'abc', 0, 4);
    assert.strictEqual(loc.start.column, 14);
    assert.strictEqual(loc.end.column, 10 + 3 - 1 + 2 + 4);
    assert.strictEqual(loc.start.line, 1);
    assert.strictEqual(loc.end.line, 1);
  });

  it('respects a custom importWrapperLength', () => {
    const loc = createDependencyLocation({line: 2, column: 10}, 'abc', 3, 4, 0);
    assert.deepStrictEqual(loc, {
      filePath: 'abc',
      start: {line: 5, column: 14},
      end: {line: 5, column: 16},
    });
  });

  it('handles an importWrapperLength of 0 versus default', () => {
    const a = createDependencyLocation({line: 1, column: 1}, 'x', 0, 0, 0);
    const b = createDependencyLocation({line: 1, column: 1}, 'x');
    assert.strictEqual(b.end.column - a.end.column, 2);
  });

  it('handles an empty specifier', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, '');
    assert.strictEqual(loc.filePath, '');
    assert.strictEqual(loc.end.column, 1 + 0 - 1 + 2);
  });

  it('does not mutate the start object', () => {
    const start = {line: 3, column: 7};
    createDependencyLocation(start, 'mod', 1, 1);
    assert.deepStrictEqual(start, {line: 3, column: 7});
  });

  it('returns distinct start and end objects', () => {
    const loc = createDependencyLocation({line: 1, column: 1}, 'mod');
    assert.notStrictEqual(loc.start, loc.end);
  });

  it('supports negative offsets', () => {
    const loc = createDependencyLocation({line: 5, column: 5}, 'ab', -2, -3);
    assert.strictEqual(loc.start.line, 3);
    assert.strictEqual(loc.start.column, 2);
    assert.strictEqual(loc.end.line, 3);
    assert.strictEqual(loc.end.column, 5 + 2 - 1 + 2 - 3);
  });
});
