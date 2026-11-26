import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
    specifierType: 1,
    priority: 0,
    bundleBehavior: null,
    needsStableName: false,
    isEntry: false,
    isOptional: false,
    loc: undefined,
    env: {id: 'env1'},
    meta: {},
    symbols: undefined,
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
    let a = makeDep({specifier: './a', priority: 0, sourcePath: 'x'});
    let b = makeDep({specifier: './b', priority: 2, resolveFrom: 'y'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.resolveFrom, 'y');
    assert.strictEqual(a.sourcePath, 'x');
  });

  it('does not mutate b', () => {
    let a = makeDep({meta: {x: 1}, symbols: new Map([['a', {local: 'a'}]])});
    let b = makeDep({
      meta: {y: 2},
      symbols: new Map([['b', {local: 'b'}]]),
      isEntry: true,
      needsStableName: true,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.deepStrictEqual([...b.symbols.keys()], ['b']);
    assert.strictEqual(b.isEntry, true);
    assert.strictEqual(b.needsStableName, true);
  });

  describe('meta', () => {
    it('merges b.meta into a.meta, with b winning conflicts', () => {
      let a = makeDep({meta: {x: 1, shared: 'a'}});
      let b = makeDep({meta: {y: 2, shared: 'b'}});
      let metaRef = a.meta;
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1, y: 2, shared: 'b'});
      assert.strictEqual(a.meta, metaRef);
    });

    it('keeps a.meta when b.meta is empty', () => {
      let a = makeDep({meta: {x: 1}});
      let b = makeDep({meta: {}});
      mergeDependencies(a, b);
      assert.deepStrictEqual(a.meta, {x: 1});
    });
  });

  describe('symbols', () => {
    it('merges symbols from b into a', () => {
      let a = makeDep({
        symbols: new Map([
          ['one', {local: 'a1', isWeak: false, loc: null}],
          ['shared', {local: 'aS', isWeak: false, loc: null}],
        ]),
      });
      let bShared = {local: 'bS', isWeak: true, loc: null};
      let b = makeDep({
        symbols: new Map([
          ['two', {local: 'b2', isWeak: false, loc: null}],
          ['shared', bShared],
        ]),
      });
      mergeDependencies(a, b);
      assert.deepStrictEqual([...a.symbols.keys()].sort(), [
        'one',
        'shared',
        'two',
      ]);
      assert.strictEqual(a.symbols.get('shared'), bShared);
      assert.strictEqual(a.symbols.get('one').local, 'a1');
      assert.strictEqual(a.symbols.get('two').local, 'b2');
    });

    it('does not create symbols on a when a has none', () => {
      let a = makeDep({symbols: undefined});
      let b = makeDep({
        symbols: new Map([['x', {local: 'x', isWeak: false, loc: null}]]),
      });
      mergeDependencies(a, b);
      assert.ok(!a.symbols);
    });

    it('leaves a.symbols unchanged when b has none', () => {
      let a = makeDep({
        symbols: new Map([['x', {local: 'x', isWeak: false, loc: null}]]),
      });
      let b = makeDep({symbols: undefined});
      mergeDependencies(a, b);
      assert.deepStrictEqual([...a.symbols.keys()], ['x']);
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

    it('becomes false if b is not optional', () => {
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

    it('is false if neither is optional', () => {
      let a = makeDep({isOptional: false});
      let b = makeDep({isOptional: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isOptional, false);
    });
  });
});
