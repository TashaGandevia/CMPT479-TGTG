import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'a',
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
    let a = makeDep({id: 'a', specifier: './a', priority: 0});
    let b = makeDep({id: 'b', specifier: './b', priority: 1, extra: 'x'});
    mergeDependencies(a, b);
    assert.strictEqual(a.id, 'b');
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 1);
    assert.strictEqual(a.extra, 'x');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let bSymbols = new Map([['s', {local: 'l'}]]);
    let b = makeDep({meta: {y: 2}, symbols: bSymbols, isEntry: true});
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.symbols, bSymbols);
    assert.strictEqual(b.symbols.size, 1);
    assert.strictEqual(b.isEntry, true);
  });

  describe('meta', () => {
    it('merges b.meta into a.meta', () => {
      let a = makeDep({meta: {x: 1, y: 1}});
      let b = makeDep({meta: {y: 2, z: 3}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1, y: 2, z: 3});
    });

    it('keeps a.meta object identity', () => {
      let meta = {x: 1};
      let a = makeDep({meta});
      let b = makeDep({meta: {y: 2}});
      mergeDependencies(a, b);
      assert.strictEqual(a.meta, meta);
    });
  });

  describe('symbols', () => {
    it('merges symbols from b into a, overriding same keys', () => {
      let a = makeDep({
        symbols: new Map([
          ['one', {local: 'a1'}],
          ['two', {local: 'a2'}],
        ]),
      });
      let b = makeDep({
        symbols: new Map([
          ['two', {local: 'b2'}],
          ['three', {local: 'b3'}],
        ]),
      });
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 3);
      assert.deepStrictEqual(a.symbols.get('one'), {local: 'a1'});
      assert.deepStrictEqual(a.symbols.get('two'), {local: 'b2'});
      assert.deepStrictEqual(a.symbols.get('three'), {local: 'b3'});
    });

    it('does not create symbols on a when a has none', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({symbols: new Map([['s', {local: 'l'}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, undefined);
    });

    it('leaves a.symbols unchanged when b has none', () => {
      let a = makeDep({symbols: new Map([['s', {local: 'l'}]])});
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 1);
      assert.deepStrictEqual(a.symbols.get('s'), {local: 'l'});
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
    it('becomes false if b is not optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays true if both are optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, true);
    });

    it('stays false if a is not optional and b is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: true});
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
