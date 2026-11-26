import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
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
    let b = makeDep({specifier: './b', priority: 2, extra: 'value'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'value');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let bSymbols = new Map([['foo', {local: 'foo', loc: null}]]);
    let b = makeDep({
      meta: {y: 2},
      symbols: bSymbols,
      isEntry: true,
      needsStableName: true,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.symbols, bSymbols);
    assert.strictEqual(b.symbols.size, 1);
    assert.strictEqual(b.isEntry, true);
    assert.strictEqual(b.needsStableName, true);
  });

  describe('meta', () => {
    it('merges b.meta into a.meta, preserving a keys not in b', () => {
      let a = makeDep({meta: {x: 1, shared: 'a'}});
      let b = makeDep({meta: {y: 2, shared: 'b'}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1, shared: 'b', y: 2});
    });

    it('keeps the same a.meta object (mutates in place)', () => {
      let meta = {x: 1};
      let a = makeDep({meta});
      let b = makeDep({meta: {y: 2}});
      mergeDependencies(a, b);
      assert.strictEqual(a.meta, meta);
      assert.strictEqual(meta.y, 2);
    });

    it('does not replace a.meta with b.meta', () => {
      let a = makeDep({meta: {x: 1}});
      let bMeta = {y: 2};
      let b = makeDep({meta: bMeta});
      mergeDependencies(a, b);
      assert.notStrictEqual(a.meta, bMeta);
    });
  });

  describe('symbols', () => {
    it('merges symbols from b into a', () => {
      let a = makeDep({
        symbols: new Map([
          ['one', {local: 'one', loc: null}],
          ['shared', {local: 'aShared', loc: null}],
        ]),
      });
      let b = makeDep({
        symbols: new Map([
          ['two', {local: 'two', loc: null}],
          ['shared', {local: 'bShared', loc: null}],
        ]),
      });
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols.size, 3);
      assert.strictEqual(a.symbols.get('one').local, 'one');
      assert.strictEqual(a.symbols.get('two').local, 'two');
      assert.strictEqual(a.symbols.get('shared').local, 'bShared');
    });

    it('does nothing for symbols if a.symbols is missing', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({symbols: new Map([['two', {local: 'two', loc: null}]])});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, undefined);
    });

    it('leaves a.symbols unchanged if b.symbols is missing', () => {
      let aSymbols = new Map([['one', {local: 'one', loc: null}]]);
      let a = makeDep({symbols: aSymbols});
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.symbols, aSymbols);
      assert.strictEqual(a.symbols.size, 1);
      assert.strictEqual(a.symbols.get('one').local, 'one');
    });
  });

  describe('needsStableName', () => {
    it('sets to true if b.needsStableName is true', () => {
      let a = makeDep({needsStableName: false});
      let b = makeDep({needsStableName: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.needsStableName, true);
    });

    it('keeps true on a if b.needsStableName is false', () => {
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
    it('sets to true if b.isEntry is true', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('keeps true on a if b.isEntry is false', () => {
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
    it('becomes false if b is not optional and a is optional', () => {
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

    it('stays false if neither is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });

    it('treats undefined b.isOptional as not optional', () => {
      let a = makeDep({isOptional: true});
      let b = makeDep({isOptional: undefined});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });
});
