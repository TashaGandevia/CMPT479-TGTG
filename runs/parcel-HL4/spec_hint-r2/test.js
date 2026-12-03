import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'a-id',
    specifier: './a',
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
    let b = makeDep({specifier: './b', priority: 2, extra: 'value'});
    mergeDependencies(a, b);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.extra, 'value');
    assert.strictEqual(a.id, 'a-id');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({
      meta: {y: 2},
      symbols: new Map([['s', {local: 'l', loc: null}]]),
      isEntry: true,
    });
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.symbols.size, 1);
    assert.strictEqual(b.isEntry, true);
  });

  it('merges meta, with b overriding a on conflicts', () => {
    let a = makeDep({meta: {x: 1, shared: 'a'}});
    let b = makeDep({meta: {y: 2, shared: 'b'}});
    mergeDependencies(a, b);
    assert.deepStrictEqual(a.meta, {x: 1, shared: 'b', y: 2});
  });

  it('keeps a.meta object identity', () => {
    let meta = {x: 1};
    let a = makeDep({meta});
    let b = makeDep({meta: {y: 2}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, meta);
  });

  it('merges symbols from b into a.symbols', () => {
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
    let originalMap = a.symbols;
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, originalMap);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('one').local, 'one');
    assert.strictEqual(a.symbols.get('two').local, 'two');
    assert.strictEqual(a.symbols.get('shared').local, 'bShared');
  });

  it('leaves a.symbols unchanged when b has no symbols', () => {
    let a = makeDep({symbols: new Map([['one', {local: 'one', loc: null}]])});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 1);
    assert.strictEqual(a.symbols.get('one').local, 'one');
  });

  it('does not create symbols on a when a has none', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({symbols: new Map([['two', {local: 'two', loc: null}]])});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('sets needsStableName to true if b needs it', () => {
    let a = makeDep({needsStableName: false});
    let b = makeDep({needsStableName: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.needsStableName, true);
  });

  it('keeps needsStableName true on a if b does not need it', () => {
    let a = makeDep({needsStableName: true});
    let b = makeDep({needsStableName: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.needsStableName, true);
  });

  it('leaves needsStableName false if neither needs it', () => {
    let a = makeDep({needsStableName: false});
    let b = makeDep({needsStableName: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.needsStableName, false);
  });

  it('sets isEntry to true if b is entry', () => {
    let a = makeDep({isEntry: false});
    let b = makeDep({isEntry: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, true);
  });

  it('keeps isEntry true on a if b is not entry', () => {
    let a = makeDep({isEntry: true});
    let b = makeDep({isEntry: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, true);
  });

  it('leaves isEntry false if neither is entry', () => {
    let a = makeDep({isEntry: false});
    let b = makeDep({isEntry: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, false);
  });

  it('sets isOptional to false if b is not optional', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep({isOptional: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });

  it('treats undefined isOptional on b as not optional', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep();
    delete b.isOptional;
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });

  it('keeps isOptional true only if both are optional', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep({isOptional: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, true);
  });

  it('keeps isOptional false on a if b is optional', () => {
    let a = makeDep({isOptional: false});
    let b = makeDep({isOptional: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });
});
