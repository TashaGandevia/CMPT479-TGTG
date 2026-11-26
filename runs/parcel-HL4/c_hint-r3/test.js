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
    let result = mergeDependencies(makeDep(), makeDep());
    assert.strictEqual(result, undefined);
  });

  it('copies other properties from b onto a', () => {
    let a = makeDep({id: 'a', specifier: './a', priority: 0});
    let b = makeDep({id: 'b', specifier: './b', priority: 2, extra: 'x'});
    mergeDependencies(a, b);
    assert.strictEqual(a.id, 'b');
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'x');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({
      meta: {y: 2},
      symbols: new Map([['s', {local: 'l', isWeak: false, loc: null}]]),
      isEntry: true,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.symbols.size, 1);
    assert.strictEqual(b.isEntry, true);
  });

  it('merges meta, with b values overriding a on conflicts', () => {
    let a = makeDep({meta: {x: 1, shared: 'a'}});
    let b = makeDep({meta: {y: 2, shared: 'b'}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(a.meta, {x: 1, shared: 'b', y: 2});
  });

  it('mutates the existing a.meta object', () => {
    let meta = {x: 1};
    let a = makeDep({meta});
    mergeDependencies(a, makeDep({meta: {y: 2}}));
    assert.strictEqual(a.meta, meta);
    assert.strictEqual(meta.y, 2);
  });

  it('merges symbols from b into a, with b overriding on conflicts', () => {
    let symA = {local: 'la', isWeak: false, loc: null};
    let symB = {local: 'lb', isWeak: true, loc: null};
    let symC = {local: 'lc', isWeak: false, loc: null};
    let a = makeDep({
      symbols: new Map([
        ['x', symA],
        ['shared', symA],
      ]),
    });
    let b = makeDep({
      symbols: new Map([
        ['shared', symB],
        ['y', symC],
      ]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('x'), symA);
    assert.strictEqual(a.symbols.get('shared'), symB);
    assert.strictEqual(a.symbols.get('y'), symC);
  });

  it('does not set symbols on a if a has no symbols', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({
      symbols: new Map([['y', {local: 'l', isWeak: false, loc: null}]]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('keeps a.symbols unchanged if b has no symbols', () => {
    let sym = {local: 'l', isWeak: false, loc: null};
    let a = makeDep({symbols: new Map([['x', sym]])});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('x'), sym);
  });

  it('sets needsStableName to true if b needs it', () => {
    let a = makeDep({needsStableName: false});
    mergeDependencies(a, makeDep({needsStableName: true}));
    assert.strictEqual(a.needsStableName, true);
  });

  it('keeps needsStableName true on a when b does not need it', () => {
    let a = makeDep({needsStableName: true});
    mergeDependencies(a, makeDep({needsStableName: false}));
    assert.strictEqual(a.needsStableName, true);
  });

  it('keeps needsStableName false when neither needs it', () => {
    let a = makeDep({needsStableName: false});
    mergeDependencies(a, makeDep({needsStableName: false}));
    assert.strictEqual(a.needsStableName, false);
  });

  it('sets isEntry to true if b is an entry', () => {
    let a = makeDep({isEntry: false});
    mergeDependencies(a, makeDep({isEntry: true}));
    assert.strictEqual(a.isEntry, true);
  });

  it('keeps isEntry true on a when b is not an entry', () => {
    let a = makeDep({isEntry: true});
    mergeDependencies(a, makeDep({isEntry: false}));
    assert.strictEqual(a.isEntry, true);
  });

  it('keeps isEntry false when neither is an entry', () => {
    let a = makeDep({isEntry: false});
    mergeDependencies(a, makeDep({isEntry: false}));
    assert.strictEqual(a.isEntry, false);
  });

  it('keeps isOptional true only when both are optional', () => {
    let a = makeDep({isOptional: true});
    mergeDependencies(a, makeDep({isOptional: true}));
    assert.strictEqual(a.isOptional, true);
  });

  it('sets isOptional to false if b is not optional', () => {
    let a = makeDep({isOptional: true});
    mergeDependencies(a, makeDep({isOptional: false}));
    assert.strictEqual(a.isOptional, false);
  });

  it('sets isOptional to false if b.isOptional is undefined', () => {
    let a = makeDep({isOptional: true});
    mergeDependencies(a, makeDep({isOptional: undefined}));
    assert.strictEqual(a.isOptional, false);
  });

  it('keeps isOptional false on a when b is optional', () => {
    let a = makeDep({isOptional: false});
    mergeDependencies(a, makeDep({isOptional: true}));
    assert.strictEqual(a.isOptional, false);
  });

  it('keeps isOptional unset-ish (falsy) on a when a had it undefined and b is optional', () => {
    let a = makeDep({isOptional: undefined});
    mergeDependencies(a, makeDep({isOptional: true}));
    assert.ok(!a.isOptional);
  });
});
