import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
    meta: {},
    symbols: undefined,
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
    let b = makeDep({specifier: './b', priority: 2, extra: 'x'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'x');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({meta: {y: 2}, isEntry: true});
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.isEntry, true);
  });

  it('merges meta, with b overriding a on conflicts', () => {
    let a = makeDep({meta: {x: 1, shared: 'a'}});
    let b = makeDep({meta: {y: 2, shared: 'b'}});
    let metaRef = a.meta;
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, metaRef);
    assert.deepStrictEqual(a.meta, {x: 1, y: 2, shared: 'b'});
  });

  it('merges symbols when both have them, b overriding a', () => {
    let a = makeDep({
      symbols: new Map([
        ['one', {local: 'a1', loc: null}],
        ['shared', {local: 'aShared', loc: null}],
      ]),
    });
    let b = makeDep({
      symbols: new Map([
        ['two', {local: 'b2', loc: null}],
        ['shared', {local: 'bShared', loc: null}],
      ]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('one').local, 'a1');
    assert.strictEqual(a.symbols.get('two').local, 'b2');
    assert.strictEqual(a.symbols.get('shared').local, 'bShared');
  });

  it('does not set symbols on a if a has none', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({symbols: new Map([['x', {local: 'x', loc: null}]])});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('keeps a.symbols unchanged if b has none', () => {
    let a = makeDep({symbols: new Map([['x', {local: 'x', loc: null}]])});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('x').local, 'x');
  });

  it('does not overwrite a.symbols with b.symbols reference', () => {
    let aSymbols = new Map();
    let bSymbols = new Map([['x', {local: 'x', loc: null}]]);
    let a = makeDep({symbols: aSymbols});
    let b = makeDep({symbols: bSymbols});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, aSymbols);
    assert.notStrictEqual(a.symbols, bSymbols);
  });

  describe('needsStableName', () => {
    it('becomes true if b is true', () => {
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
    it('becomes true if b is true', () => {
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

    it('becomes false if b is not optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('stays false if a is not optional and b is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('is false when b.isOptional is undefined', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });

  it('throws if a.meta is missing', () => {
    let a = makeDep();
    delete a.meta;
    let b = makeDep({meta: {x: 1}});
    assert.throws(() => mergeDependencies(a, b), TypeError);
  });
});
