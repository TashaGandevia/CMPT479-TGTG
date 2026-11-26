import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'id',
    specifier: './foo',
    meta: {},
    symbols: new Map(),
    needsStableName: false,
    isEntry: false,
    isOptional: false,
    priority: 0,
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
    let b = makeDep({specifier: './b', priority: 2, extra: 'hello'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'hello');
  });

  it('keeps properties of a that b does not have', () => {
    let a = makeDep({onlyA: 42});
    let b = makeDep();
    mergeDependencies(a, b);
    assert.strictEqual(a.onlyA, 42);
  });

  it('does not replace a.meta object, but merges into it', () => {
    let a = makeDep({meta: {x: 1, y: 2}});
    let metaRef = a.meta;
    let b = makeDep({meta: {y: 3, z: 4}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, metaRef);
    assert.deepStrictEqual(a.meta, {x: 1, y: 3, z: 4});
  });

  it('does not replace a.symbols map, but merges entries', () => {
    let aSymbols = new Map([
      ['a', {local: 'la', loc: null}],
      ['shared', {local: 'old', loc: null}],
    ]);
    let a = makeDep({symbols: aSymbols});
    let bSymbols = new Map([
      ['b', {local: 'lb', loc: null}],
      ['shared', {local: 'new', loc: null}],
    ]);
    let b = makeDep({symbols: bSymbols});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, aSymbols);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('a').local, 'la');
    assert.strictEqual(a.symbols.get('b').local, 'lb');
    assert.strictEqual(a.symbols.get('shared').local, 'new');
  });

  it('does not set symbols on a when a has no symbols', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({symbols: new Map([['b', {local: 'lb', loc: null}]])});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('leaves a.symbols unchanged when b has no symbols', () => {
    let a = makeDep({symbols: new Map([['a', {local: 'la', loc: null}]])});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('a').local, 'la');
  });

  it('does not modify b', () => {
    let bSymbols = new Map([['b', {local: 'lb', loc: null}]]);
    let b = makeDep({meta: {m: 1}, symbols: bSymbols, isEntry: true});
    let a = makeDep({meta: {n: 2}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {m: 1});
    assert.strictEqual(b.symbols, bSymbols);
    assert.strictEqual(bSymbols.size, 1);
    assert.strictEqual(b.isEntry, true);
  });

  describe('needsStableName', () => {
    it('becomes true if b needs it', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('stays true if a needs it and b does not', () => {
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

    it('stays true if a is entry and b is not', () => {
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
  });
});
