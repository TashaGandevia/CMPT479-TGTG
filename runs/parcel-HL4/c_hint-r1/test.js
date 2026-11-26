import assert from 'assert';
import {mergeDependencies} from '../packages/core/core/src/Dependency.js';

function makeDep(overrides = {}) {
  return {
    id: 'id-a',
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
  it('returns undefined and mutates the first dependency', () => {
    let a = makeDep();
    let b = makeDep({specifier: './b'});
    let result = mergeDependencies(a, b);
    assert.strictEqual(result, undefined);
    assert.strictEqual(a.specifier, './b');
  });

  it('copies other properties from b onto a', () => {
    let a = makeDep({id: 'a', priority: 0, specifier: './a'});
    let b = makeDep({id: 'b', priority: 2, specifier: './b', extra: 'x'});
    mergeDependencies(a, b);
    assert.strictEqual(a.id, 'b');
    assert.strictEqual(a.priority, 2);
    assert.strictEqual(a.specifier, './b');
    assert.strictEqual(a.extra, 'x');
  });

  it('does not modify b', () => {
    let a = makeDep({meta: {x: 1}});
    let b = makeDep({meta: {y: 2}, isEntry: true});
    mergeDependencies(a, b);
    assert.deepStrictEqual(b.meta, {y: 2});
    assert.strictEqual(b.isEntry, true);
  });

  it('merges meta objects, preserving a.meta identity', () => {
    let aMeta = {x: 1, shared: 'a'};
    let a = makeDep({meta: aMeta});
    let b = makeDep({meta: {y: 2, shared: 'b'}});
    mergeDependencies(a, b);
    assert.strictEqual(a.meta, aMeta);
    assert.deepStrictEqual(a.meta, {x: 1, y: 2, shared: 'b'});
  });

  it('merges symbols from b into a', () => {
    let a = makeDep({
      symbols: new Map([
        ['foo', {local: 'a1', loc: null}],
        ['keep', {local: 'k', loc: null}],
      ]),
    });
    let b = makeDep({
      symbols: new Map([
        ['foo', {local: 'b1', loc: null}],
        ['bar', {local: 'b2', loc: null}],
      ]),
    });
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols.size, 3);
    assert.strictEqual(a.symbols.get('foo').local, 'b1');
    assert.strictEqual(a.symbols.get('bar').local, 'b2');
    assert.strictEqual(a.symbols.get('keep').local, 'k');
  });

  it('does not set symbols on a when a has no symbols', () => {
    let a = makeDep({symbols: undefined});
    let b = makeDep({symbols: new Map([['foo', {local: 'x', loc: null}]])});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, undefined);
  });

  it('leaves a.symbols unchanged when b has no symbols', () => {
    let syms = new Map([['foo', {local: 'x', loc: null}]]);
    let a = makeDep({symbols: syms});
    let b = makeDep({symbols: undefined});
    mergeDependencies(a, b);
    assert.strictEqual(a.symbols, syms);
    assert.strictEqual(a.symbols.size, 1);
  });

  it('sets needsStableName to true if b has it', () => {
    let a = makeDep({needsStableName: false});
    let b = makeDep({needsStableName: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.needsStableName, true);
  });

  it('keeps needsStableName true on a when b does not have it', () => {
    let a = makeDep({needsStableName: true});
    let b = makeDep({needsStableName: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.needsStableName, true);
  });

  it('keeps needsStableName false when neither has it', () => {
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

  it('keeps isEntry true on a when b is not entry', () => {
    let a = makeDep({isEntry: true});
    let b = makeDep({isEntry: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, true);
  });

  it('keeps isEntry false when neither is entry', () => {
    let a = makeDep({isEntry: false});
    let b = makeDep({isEntry: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isEntry, false);
  });

  it('sets isOptional to false when b is not optional', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep({isOptional: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });

  it('sets isOptional to false when b.isOptional is undefined', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep();
    delete b.isOptional;
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });

  it('keeps isOptional true when both are optional', () => {
    let a = makeDep({isOptional: true});
    let b = makeDep({isOptional: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, true);
  });

  it('does not make a optional when only b is optional', () => {
    let a = makeDep({isOptional: false});
    let b = makeDep({isOptional: true});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });

  it('keeps isOptional false when neither is optional', () => {
    let a = makeDep({isOptional: false});
    let b = makeDep({isOptional: false});
    mergeDependencies(a, b);
    assert.strictEqual(a.isOptional, false);
  });
});
