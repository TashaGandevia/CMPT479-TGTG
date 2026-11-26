import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-a',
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
    let b = makeDep({id: 'b', specifier: './b', priority: 2, extra: 'hello'});
    mergeDependencies(a, b);
    assert.strictEqual(a.id, 'b');
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'hello');
  });

  it('keeps properties of a that are not present in b', () => {
    let a = makeDep({onlyInA: 42});
    let b = makeDep();
    mergeDependencies(a, b);
    assert.strictEqual(a.onlyInA, 42);
  });

  it('merges meta objects, with b taking precedence', () => {
    let a = makeDep({meta: {x: 1, y: 2}});
    let b = makeDep({meta: {y: 3, z: 4}});
    let originalMeta = a.meta;
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, originalMeta);
    assert.deepStrictEqual(a.meta, {x: 1, y: 3, z: 4});
  });

  it('does not replace a.symbols with b.symbols but merges entries', () => {
    let aSymbols = new Map([
      ['foo', {local: 'a$foo', loc: undefined, isWeak: false}],
      ['bar', {local: 'a$bar', loc: undefined, isWeak: false}],
    ]);
    let bSymbols = new Map([
      ['bar', {local: 'b$bar', loc: undefined, isWeak: true}],
      ['baz', {local: 'b$baz', loc: undefined, isWeak: false}],
    ]);
    let a = makeDep({symbols: aSymbols});
    let b = makeDep({symbols: bSymbols});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, aSymbols);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('foo').local, 'a$foo');
    assert.strictEqual(a.symbols.get('bar').local, 'b$bar');
    assert.strictEqual(a.symbols.get('bar').isWeak, true);
    assert.strictEqual(a.symbols.get('baz').local, 'b$baz');
  });

  it('leaves a.symbols unchanged if b has no symbols', () => {
    let aSymbols = new Map([['foo', {local: 'foo', isWeak: false}]]);
    let a = makeDep({symbols: aSymbols});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, aSymbols);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('foo').local, 'foo');
  });

  it('does not add symbols to a if a has none', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({
      symbols: new Map([['foo', {local: 'foo', isWeak: false}]]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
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

    it('becomes false if b.isOptional is undefined', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: undefined});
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
  });

  it('does not mutate b', () => {
    let bSymbols = new Map([['foo', {local: 'foo', isWeak: false}]]);
    let b = makeDep({
      id: 'b',
      meta: {m: 1},
      symbols: bSymbols,
      needsStableName: true,
      isEntry: true,
      isOptional: true,
    });
    let a = makeDep({symbols: new Map()});
    mergeDependencies(a, b);
    assert.strictEqual(b.id, 'b');
    assert.deepStrictEqual(b.meta, {m: 1});
    assert.strictEqual(b.symbols, bSymbols);
    assert.strictEqual(b.symbols.size, 1);
    assert.strictEqual(b.needsStableName, true);
    assert.strictEqual(b.isEntry, true);
    assert.strictEqual(b.isOptional, true);
  });
});
