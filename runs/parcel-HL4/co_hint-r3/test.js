import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
    specifierType: 0,
    priority: 0,
    needsStableName: false,
    isEntry: false,
    isOptional: false,
    meta: {},
    symbols: new Map(),
    ...overrides,
  };
}

describe('mergeDependencies', () => {
  it('returns undefined', () => {
    let a = makeDep();
    let b = makeDep();
    assert.strictEqual(mergeDependencies(a, b), undefined);
  });

  it('copies other properties from b onto a, overriding existing values', () => {
    let a = makeDep({specifier: './a', priority: 0, sourcePath: 'a.js'});
    let b = makeDep({specifier: './b', priority: 2, loc: {line: 1}});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.deepStrictEqual(a.loc, {line: 1});
    // property only on a is retained
    assert.strictEqual(a.sourcePath, 'a.js');
  });

  it('does not mutate b', () => {
    let a = makeDep({meta: {x: 1}, symbols: new Map([['a', {local: 'a'}]])});
    let b = makeDep({
      meta: {y: 2},
      symbols: new Map([['b', {local: 'b'}]]),
      needsStableName: true,
      isEntry: true,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.deepStrictEqual([...b.symbols.keys()], ['b']);
    assert.strictEqual(b.needsStableName, true);
    assert.strictEqual(b.isEntry, true);
  });

  describe('meta', () => {
    it('merges b.meta into a.meta', () => {
      let a = makeDep({meta: {x: 1, shared: 'a'}});
      let b = makeDep({meta: {y: 2, shared: 'b'}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1, y: 2, shared: 'b'});
    });

    it('keeps the same meta object on a', () => {
      let meta = {x: 1};
      let a = makeDep({meta});
      let b = makeDep({meta: {y: 2}});
      mergeDependencies(a, b);
      assert.strictEqual(a.meta, meta);
    });

    it('leaves a.meta unchanged when b.meta is empty', () => {
      let a = makeDep({meta: {x: 1}});
      let b = makeDep({meta: {}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1});
    });
  });

  describe('symbols', () => {
    it('merges symbols from b into a', () => {
      let a = makeDep({
        symbols: new Map([['foo', {local: 'foo', loc: null}]]),
      });
      let b = makeDep({
        symbols: new Map([['bar', {local: 'bar', loc: null}]]),
      });
      mergeDependencies(a, b);
      assert.deepStrictEqual([...a.symbols.keys()].sort(), ['bar', 'foo']);
      assert.deepStrictEqual(a.symbols.get('bar'), {local: 'bar', loc: null});
      assert.deepStrictEqual(a.symbols.get('foo'), {local: 'foo', loc: null});
    });

    it('overrides symbols with the same key', () => {
      let a = makeDep({symbols: new Map([['foo', {local: 'old'}]])});
      let b = makeDep({symbols: new Map([['foo', {local: 'new'}]])});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.symbols.get('foo'), {local: 'new'});
      assert.strictEqual(a.symbols.size, 1);
    });

    it('keeps the same symbols Map instance on a', () => {
      let symbols = new Map();
      let a = makeDep({symbols});
      let b = makeDep({symbols: new Map([['k', {local: 'k'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, symbols);
      assert.ok(symbols.has('k'));
    });

    it('does not set symbols on a if a has none', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({symbols: new Map([['k', {local: 'k'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, undefined);
    });

    it('leaves a.symbols unchanged if b has none', () => {
      let a = makeDep({symbols: new Map([['k', {local: 'k'}]])});
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.ok(a.symbols instanceof Map);
      assert.deepStrictEqual([...a.symbols.keys()], ['k']);
    });
  });

  describe('needsStableName', () => {
    it('becomes true if b.needsStableName is true', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('stays true if a is true and b is false', () => {
      let a = makeDep({needsStableName: true});
      let b = makeDep({needsStableName: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('stays false if both are false', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, false);
    });
  });

  describe('isEntry', () => {
    it('becomes true if b.isEntry is true', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays true if a is true and b is false', () => {
      let a = makeDep({isEntry: true});
      let b = makeDep({isEntry: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays false if both are false', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, false);
    });
  });

  describe('isOptional', () => {
    it('stays true only if both are optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, true);
    });

    it('becomes false if a is optional and b is not', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays false if a is not optional and b is', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays false if neither is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('becomes false if b.isOptional is undefined', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep();
      delete b.isOptional;
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });
});
