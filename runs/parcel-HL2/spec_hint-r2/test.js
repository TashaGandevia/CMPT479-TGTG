import assert from 'assert';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import {propagateSymbols} from '../packages/core/core/src/SymbolPropagation.js';

// Builds: root -> dependency -> asset_group -> asset
// The asset exports symbol "x", and the dependency uses "x".
function buildGraph(oldUsedSymbolsUp) {
  let graph = new AssetGraph();
  let env = {id: 'env', context: 'browser', outputFormat: 'esmodule'};

  let depValue = {
    id: 'dep1',
    specifier: './a',
    specifierType: 'esm',
    priority: 'sync',
    sourcePath: '/index.js',
    sourceAssetId: undefined,
    env,
    symbols: new Map([['x', {local: 'x', loc: null, isWeak: false}]]),
    loc: null,
    meta: {},
  };
  let depNode = {
    id: 'dep1',
    type: 'dependency',
    value: depValue,
    deferred: false,
    excluded: false,
    hasDeferred: false,
    usedSymbolsDown: new Set(['x']),
    usedSymbolsUp: oldUsedSymbolsUp,
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
  };

  let groupNode = {
    id: 'group1',
    type: 'asset_group',
    value: {filePath: '/a.js', env, isSource: true, sideEffects: true},
    usedSymbolsDownDirty: true,
  };

  let assetValue = {
    id: 'asset1',
    filePath: '/a.js',
    type: 'js',
    env,
    isSource: true,
    sideEffects: true,
    symbols: new Map([['x', {local: 'x_local', loc: null}]]),
    meta: {},
  };
  let assetNode = {
    id: 'asset1',
    type: 'asset',
    value: assetValue,
    usedSymbols: new Set(),
    hasDeferred: false,
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
  };

  let depId = graph.addNodeByContentKey('dep1', depNode);
  let groupId = graph.addNodeByContentKey('group1', groupNode);
  let assetId = graph.addNodeByContentKey('asset1', assetNode);
  graph.addEdge(nullRoot(graph), depId);
  graph.addEdge(depId, groupId);
  graph.addEdge(groupId, assetId);

  return {graph, depNode};
}

function nullRoot(graph) {
  return graph.rootNodeId;
}

function run(oldUsedSymbolsUp) {
  let {graph, depNode} = buildGraph(oldUsedSymbolsUp);
  propagateSymbols({
    options: {mode: 'development', projectRoot: '/'},
    assetGraph: graph,
    changedAssetsPropagation: new Set(['asset1']),
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: new Map(),
  });
  return depNode;
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', () => {
  it('sets the resolved symbol when there is no previous value', () => {
    let dep = run(new Map());
    assert.ok(dep.usedSymbolsUp.has('x'));
    let v = dep.usedSymbolsUp.get('x');
    assert.ok(v);
    assert.strictEqual(v.asset, 'asset1');
    assert.strictEqual(v.symbol, 'x');
  });

  it('keeps the value when the previous value points to the same asset and symbol', () => {
    let dep = run(new Map([['x', {asset: 'asset1', symbol: 'x'}]]));
    let v = dep.usedSymbolsUp.get('x');
    assert.ok(v);
    assert.strictEqual(v.asset, 'asset1');
    assert.strictEqual(v.symbol, 'x');
  });

  it('marks the symbol as ambiguous (undefined) when the previous value points to a different asset', () => {
    let dep = run(new Map([['x', {asset: 'other-asset', symbol: 'x'}]]));
    assert.ok(dep.usedSymbolsUp.has('x'));
    assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
  });

  it('marks the symbol as ambiguous when the previous value points to a different symbol of the same asset', () => {
    let dep = run(new Map([['x', {asset: 'asset1', symbol: 'other'}]]));
    assert.ok(dep.usedSymbolsUp.has('x'));
    assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
  });

  it('keeps the symbol ambiguous when it was previously ambiguous', () => {
    let dep = run(new Map([['x', undefined]]));
    assert.ok(dep.usedSymbolsUp.has('x'));
    assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
  });
});
