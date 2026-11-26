import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep',
    specifier: './a',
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
    let a = makeDep({specifier: './a', priority: 0});
    let b = makeDep({specifier: './b', priority: 2, loc: {line: 1}});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.deepStrictEqual(a.loc, {line: 1});
  });

  it('merges meta, with b values overriding a values', () => {
    let a = makeDep({meta: {x: 1, y: 2}});
    let b = makeDep({meta: {y: 3, z: 4}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(a.meta, {x: 1, y: 3, z: 4});
  });

  it('does not replace a.meta object', () => {
    let meta = {x: 1};
    let a = makeDep({meta});
    let b = makeDep({meta: {y: 2}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, meta);
  });

  it('does not mutate b', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({meta: {y: 2}, symbols: new Map([['k', {local: 'l'}]])});
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.symbols.size, 1);
  });

  describe('symbols', () => {
    it('merges symbols from b into a', () => {
      let a = makeDep({symbols: new Map([['a', {local: 'la'}]])});
      let b = makeDep({symbols: new Map([['b', {local: 'lb'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 2);
      assert.deepStrictEqual(a.symbols.get('a'), {local: 'la'});
      assert.deepStrictEqual(a.symbols.get('b'), {local: 'lb'});
    });

    it('overrides symbols with the same key', () => {
      let a = makeDep({symbols: new Map([['a', {local: 'old'}]])});
      let b = makeDep({symbols: new Map([['a', {local: 'new'}]])});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.symbols.get('a'), {local: 'new'});
    });

    it('does not set symbols on a when a has none', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({symbols: new Map([['b', {local: 'lb'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, undefined);
    });

    it('leaves a.symbols unchanged when b has none', () => {
      let a = makeDep({symbols: new Map([['a', {local: 'la'}]])});
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 1);
      assert.deepStrictEqual(a.symbols.get('a'), {local: 'la'});
    });
  });

  describe('needsStableName', () => {
    it('becomes true if b needs it', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('stays true if a had it and b does not', () => {
      let a = makeDep({needsStableName: true});
      let b = makeDep({needsStableName: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('stays false if neither needs it', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, false);
    });
  });

  describe('isEntry', () => {
    it('becomes true if b is entry', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays true if a was entry and b is not', () => {
      let a = makeDep({isEntry: true});
      let b = makeDep({isEntry: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays false if neither is entry', () => {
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

    it('becomes non-optional if b.isOptional is undefined', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays non-optional if a is not optional but b is', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('does not overwrite a.isOptional with b.isOptional through other props', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: true});
      b.extra = 'x';
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, true);
      assert.strictEqual(a.extra, 'x');
    });
  });
});
