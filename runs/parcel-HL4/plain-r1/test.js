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
  it('returns undefined and mutates only the first argument', () => {
    let a = makeDep();
    let b = makeDep({specifier: './b', meta: {x: 1}});
    let result = mergeDependencies(a, b);
    assert.strictEqual(result, undefined);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(b.specifier, './b');
    assert.deepStrictEqual(b.meta, {x: 1});
  });

  it('copies other properties from b onto a', () => {
    let a = makeDep({specifier: './a', priority: 0});
    let b = makeDep({specifier: './b', priority: 2, loc: {line: 1}, extra: 'yes'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.deepStrictEqual(a.loc, {line: 1});
    assert.strictEqual(a.extra, 'yes');
  });

  it('keeps properties of a that are not present in b', () => {
    let a = makeDep({custom: 'keep'});
    let b = makeDep();
    mergeDependencies(a, b);
    assert.strictEqual(a.custom, 'keep');
  });

  it('merges meta, with b values overriding a values', () => {
    let a = makeDep({meta: {foo: 1, shared: 'a'}});
    let b = makeDep({meta: {bar: 2, shared: 'b'}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(a.meta, {foo: 1, shared: 'b', bar: 2});
  });

  it('keeps the same meta object on a (merges in place)', () => {
    let meta = {foo: 1};
    let a = makeDep({meta});
    let b = makeDep({meta: {bar: 2}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, meta);
    assert.strictEqual(meta.bar, 2);
  });

  it('merges symbols from b into a, overriding same keys', () => {
    let a = makeDep({
      symbols: new Map([
        ['x', {local: 'ax', isWeak: false, loc: null}],
        ['y', {local: 'ay', isWeak: false, loc: null}],
      ]),
    });
    let b = makeDep({
      symbols: new Map([
        ['y', {local: 'by', isWeak: true, loc: null}],
        ['z', {local: 'bz', isWeak: false, loc: null}],
      ]),
    });
    let originalSymbols = a.symbols;
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, originalSymbols);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('x').local, 'ax');
    assert.strictEqual(a.symbols.get('y').local, 'by');
    assert.strictEqual(a.symbols.get('y').isWeak, true);
    assert.strictEqual(a.symbols.get('z').local, 'bz');
  });

  it('does not modify a.symbols when b has no symbols', () => {
    let a = makeDep({
      symbols: new Map([['x', {local: 'ax', isWeak: false, loc: null}]]),
    });
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('x').local, 'ax');
  });

  it('does not create symbols on a when a has none', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({
      symbols: new Map([['x', {local: 'bx', isWeak: false, loc: null}]]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('does not overwrite a.symbols with b.symbols', () => {
    let aSymbols = new Map();
    let bSymbols = new Map([['x', {local: 'bx', isWeak: false, loc: null}]]);
    let a = makeDep({symbols: aSymbols});
    let b = makeDep({symbols: bSymbols});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, aSymbols);
    assert.notStrictEqual(a.symbols, bSymbols);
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
    it('stays true only when both are optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, true);
    });

    it('becomes false if a is optional but b is not', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays false if a is not optional but b is', () => {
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
      let b = makeDep({isOptional: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });

  it('does not copy meta/symbols/flags by reference assignment from b', () => {
    let a = makeDep({meta: {a: 1}});
    let b = makeDep({meta: {b: 2}});
    mergeDependencies(a, b);
    assert.notStrictEqual(a.meta, b.meta);
  });
});
