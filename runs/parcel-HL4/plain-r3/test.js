import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'dep-id',
    specifier: './foo',
    specifierType: 0,
    priority: 0,
    needsStableName: false,
    bundleBehavior: null,
    isEntry: false,
    isOptional: false,
    loc: undefined,
    env: {id: 'env'},
    meta: {},
    symbols: undefined,
    ...overrides,
  };
}

describe('mergeDependencies', () => {
  it('returns undefined and mutates only the first dependency', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({meta: {y: 2}, specifier: './bar'});
    let result = mergeDependencies(a, b);
    assert.strictEqual(result, undefined);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.specifier, './bar');
  });

  it('copies other properties from b onto a', () => {
    let a = makeDep({specifier: './a', priority: 0});
    let b = makeDep({specifier: './b', priority: 1, sourcePath: 'src/b.js'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 1);
    assert.strictEqual(a.sourcePath, 'src/b.js');
  });

  it('merges meta objects, with b taking precedence', () => {
    let a = makeDep({meta: {x: 1, shared: 'a'}});
    let b = makeDep({meta: {y: 2, shared: 'b'}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(a.meta, {x: 1, y: 2, shared: 'b'});
  });

  it('keeps a.meta object identity', () => {
    let meta = {x: 1};
    let a = makeDep({meta});
    let b = makeDep({meta: {y: 2}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, meta);
  });

  it('merges symbols when both have symbols', () => {
    let a = makeDep({
      symbols: new Map([
        ['one', {local: 'one', loc: null, isWeak: false}],
        ['shared', {local: 'a', loc: null, isWeak: false}],
      ]),
    });
    let b = makeDep({
      symbols: new Map([
        ['two', {local: 'two', loc: null, isWeak: true}],
        ['shared', {local: 'b', loc: null, isWeak: true}],
      ]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('one').local, 'one');
    assert.strictEqual(a.symbols.get('two').local, 'two');
    assert.strictEqual(a.symbols.get('shared').local, 'b');
    assert.strictEqual(a.symbols.get('shared').isWeak, true);
  });

  it('does not create symbols on a when a has none', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({symbols: new Map([['x', {local: 'x', loc: null}]])});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('leaves a.symbols untouched when b has none', () => {
    let a = makeDep({symbols: new Map([['x', {local: 'x', loc: null}]])});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('x').local, 'x');
  });

  describe('needsStableName', () => {
    it('becomes true if b needs a stable name', () => {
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
    it('becomes true if b is an entry', () => {
      let a = makeDep({isEntry: false});
      let b = makeDep({isEntry: true});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays true if a was an entry and b is not', () => {
      let a = makeDep({isEntry: true});
      let b = makeDep({isEntry: false});
      mergeDependencies(a, b);
      assert.strictEqual(a.isEntry, true);
    });

    it('stays false if neither is an entry', () => {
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

    it('stays true only if both are optional', () => {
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
  });

  it('does not overwrite a flags via Object.assign of special fields', () => {
    let a = makeDep({isEntry: true, needsStableName: true, isOptional: true});
    let b = makeDep({isEntry: false, needsStableName: false, isOptional: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, true);
    assert.strictEqual(a.needsStableName, true);
    assert.strictEqual(a.isOptional, true);
  });
});
