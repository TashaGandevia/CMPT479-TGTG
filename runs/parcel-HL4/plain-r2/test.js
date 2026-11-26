import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
    specifierType: 0,
    priority: 0,
    meta: {},
    symbols: new Map(),
    needsStableName: false,
    isEntry: false,
    isOptional: false,
    ...overrides,
  };
}

describe('mergeDependencies', () => {
  it('returns undefined', () => {
    let a = makeDep();
    let b = makeDep();
    assert.strictEqual(mergeDependencies(a, b), undefined);
  });

  it('copies other properties from b onto a', () => {
    let a = makeDep({specifier: './a', priority: 0, sourcePath: 'a.js'});
    let b = makeDep({specifier: './b', priority: 2, extra: 'value'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'value');
    // property not present on b is preserved
    assert.strictEqual(a.sourcePath, 'a.js');
  });

  it('does not mutate b', () => {
    let a = makeDep({meta: {x: 1}, symbols: new Map([['a', {local: 'a'}]])});
    let b = makeDep({
      meta: {y: 2},
      symbols: new Map([['b', {local: 'b'}]]),
      needsStableName: true,
      isEntry: true,
      isOptional: false,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.deepStrictEqual([...b.symbols.keys()], ['b']);
    assert.strictEqual(b.needsStableName, true);
    assert.strictEqual(b.isEntry, true);
    assert.strictEqual(b.isOptional, false);
  });

  describe('meta', () => {
    it('merges b.meta into a.meta, with b winning on conflicts', () => {
      let a = makeDep({meta: {keep: 1, shared: 'a'}});
      let b = makeDep({meta: {shared: 'b', added: true}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {keep: 1, shared: 'b', added: true});
    });

    it('mutates the existing a.meta object rather than replacing it', () => {
      let meta = {x: 1};
      let a = makeDep({meta});
      let b = makeDep({meta: {y: 2}});
      mergeDependencies(a, b);
      assert.strictEqual(a.meta, meta);
      assert.strictEqual(meta.y, 2);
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
      let a = makeDep({symbols: new Map([['one', {local: 'one'}]])});
      let b = makeDep({symbols: new Map([['two', {local: 'two'}]])});
      mergeDependencies(a, b);
      assert.deepStrictEqual([...a.symbols.keys()].sort(), ['one', 'two']);
      assert.deepStrictEqual(a.symbols.get('one'), {local: 'one'});
      assert.deepStrictEqual(a.symbols.get('two'), {local: 'two'});
    });

    it('overrides a symbol with the same key using the value from b', () => {
      let a = makeDep({symbols: new Map([['s', {local: 'old'}]])});
      let b = makeDep({symbols: new Map([['s', {local: 'new'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 1);
      assert.deepStrictEqual(a.symbols.get('s'), {local: 'new'});
    });

    it('keeps a.symbols when b has no symbols', () => {
      let a = makeDep({symbols: new Map([['s', {local: 's'}]])});
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.deepStrictEqual([...a.symbols.keys()], ['s']);
    });

    it('does not create symbols on a when a has none', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({symbols: new Map([['s', {local: 's'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, undefined);
    });

    it('mutates the existing a.symbols map', () => {
      let symbols = new Map();
      let a = makeDep({symbols});
      let b = makeDep({symbols: new Map([['s', {local: 's'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, symbols);
      assert.ok(symbols.has('s'));
    });
  });

  describe('needsStableName', () => {
    it('sets a.needsStableName to true if b.needsStableName is true', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('keeps a.needsStableName true if b.needsStableName is false', () => {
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
    it('sets a.isEntry to true if b.isEntry is true', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('keeps a.isEntry true if b.isEntry is false', () => {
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
    it('stays optional only if both are optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, true);
    });

    it('becomes non-optional if b is not optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays non-optional if a is not optional and b is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays non-optional if neither is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('treats undefined isOptional on b as not optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });
});
