import assert from 'assert';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import {propagateSymbols} from '../packages/core/core/src/SymbolPropagation.js';

// NOTE: `usedSymbolsUpAmbiguous` is private. It is exercised through
// `propagateSymbols`, by looking at `usedSymbolsUp` on the dependency node that
// points at an asset group. The helper compares the dependency's previous
// `usedSymbolsUp` with the newly resolved value.

const env = {
  context: 'browser',
  isLibrary: false,
  shouldScopeHoist: true,
  shouldOptimize: false,
  sourceType: 'module',
};

const options = {projectRoot: '/', mode: 'development', env: {}};

function makeAsset(id, exportedLocal) {
  return {
    id,
    filePath: id + '.js',
    type: 'js',
    env,
    sideEffects: true,
    isBundleSplittable: true,
    bundleBehavior: null,
    meta: {},
    symbols: new Map([['foo', {local: exportedLocal, loc: null}]]),
  };
}

function assetNode(value) {
  return {
    id: value.id,
    type: 'asset',
    value,
    usedSymbols: new Set(),
    hasDeferred: false,
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
  };
}

function depNode(id, value, extra = {}) {
  return {
    id,
    type: 'dependency',
    value: {
      id,
      specifier: './x',
      specifierType: 'esm',
      priority: 0,
      env,
      sourcePath: 'entry.js',
      meta: {},
      isEntry: false,
      isOptional: false,
      ...value,
    },
    deferred: false,
    excluded: false,
    usedSymbolsDown: new Set(),
    usedSymbolsUp: new Map(),
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
    ...extra,
  };
}

// root -> entryDep -> entryAsset (re-exports foo) -> reexportDep -> group -> targets
function buildGraph(targetAssets) {
  let graph = new AssetGraph();
  let rootId = graph.rootNodeId;

  let entryDep = depNode('entry-dep', {isEntry: true, sourcePath: undefined});
  entryDep.usedSymbolsDown = new Set(['*']);

  let entryAssetValue = {
    id: 'entry-asset',
    filePath: 'entry.js',
    type: 'js',
    env,
    sideEffects: true,
    isBundleSplittable: true,
    bundleBehavior: null,
    meta: {},
    symbols: new Map([['foo', {local: '$entry$foo', loc: null}]]),
  };

  let reexportDep = depNode('reexport-dep', {
    symbols: new Map([
      ['foo', {local: '$entry$foo', loc: null, isWeak: true, meta: null}],
    ]),
  });

  let group = {
    id: 'group',
    type: 'asset_group',
    value: {
      filePath: 'x.js',
      env,
      sideEffects: true,
    },
    deferred: false,
    hasDeferred: false,
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
  };

  let ids = {};
  ids.entryDep = graph.addNodeByContentKey('entry-dep', entryDep);
  ids.entryAsset = graph.addNodeByContentKey(
    'entry-asset',
    assetNode(entryAssetValue),
  );
  ids.reexportDep = graph.addNodeByContentKey('reexport-dep', reexportDep);
  ids.group = graph.addNodeByContentKey('group', group);

  graph.addEdge(rootId, ids.entryDep);
  graph.addEdge(ids.entryDep, ids.entryAsset);
  graph.addEdge(ids.entryAsset, ids.reexportDep);
  graph.addEdge(ids.reexportDep, ids.group);

  ids.targets = {};
  for (let a of targetAssets) {
    let id = graph.addNodeByContentKey(a.id, assetNode(a));
    ids.targets[a.id] = id;
    graph.addEdge(ids.group, id);
  }
  return {graph, ids};
}

function markAllDirty(graph) {
  for (let [, node] of graph.nodes.entries ? graph.nodes.entries() : []) {
    void node;
  }
  graph.traverse(nodeId => {
    let node = graph.getNode(nodeId);
    if (node == null) return;
    if (node.type === 'dependency') {
      node.usedSymbolsUpDirtyDown = true;
      node.usedSymbolsUpDirtyUp = true;
    } else if (node.type === 'asset' || node.type === 'asset_group') {
      node.usedSymbolsDownDirty = true;
      node.usedSymbolsUpDirty = true;
    }
  });
}

function run(graph) {
  markAllDirty(graph);
  let changed = new Set();
  graph.traverse(nodeId => {
    let node = graph.getNode(nodeId);
    if (node && node.type === 'asset') changed.add(node.id);
  });
  return propagateSymbols({
    options,
    assetGraph: graph,
    changedAssetsPropagation: changed,
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: undefined,
  });
}

function reexportDepNode(graph) {
  return graph.getNodeByContentKey('reexport-dep');
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', () => {
  it('sets the resolved value directly when there is no previous value', () => {
    let a = makeAsset('asset-a', '$a$foo');
    let {graph} = buildGraph([a]);

    run(graph);

    let up = reexportDepNode(graph).usedSymbolsUp;
    assert(up.has('foo'));
    let value = up.get('foo');
    assert.notStrictEqual(value, undefined);
    assert.strictEqual(value.asset, 'asset-a');
    assert.strictEqual(value.symbol, '$a$foo');
  });

  it('keeps the resolved value when the previous value points to the same asset and symbol', () => {
    let a = makeAsset('asset-a', '$a$foo');
    let {graph} = buildGraph([a]);

    run(graph);
    let first = reexportDepNode(graph).usedSymbolsUp.get('foo');
    assert.strictEqual(first.asset, 'asset-a');

    // Second run resolves to an equal (but newly created) value.
    run(graph);
    let second = reexportDepNode(graph).usedSymbolsUp.get('foo');

    assert.notStrictEqual(second, undefined);
    assert.strictEqual(second.asset, 'asset-a');
    assert.strictEqual(second.symbol, '$a$foo');
  });

  it('marks the symbol as ambiguous (undefined) when it now resolves to a different asset', () => {
    let a = makeAsset('asset-a', '$a$foo');
    let b = makeAsset('asset-b', '$b$foo');
    let {graph, ids} = buildGraph([a, b]);

    // Initially only asset A is reachable through the group.
    graph.removeEdge(ids.group, ids.targets['asset-b'], 1, false);
    run(graph);
    assert.strictEqual(
      reexportDepNode(graph).usedSymbolsUp.get('foo').asset,
      'asset-a',
    );

    // Now the group points to asset B instead.
    graph.removeEdge(ids.group, ids.targets['asset-a'], 1, false);
    graph.addEdge(ids.group, ids.targets['asset-b']);
    run(graph);

    let up = reexportDepNode(graph).usedSymbolsUp;
    assert(up.has('foo'), 'symbol should still be recorded');
    assert.strictEqual(up.get('foo'), undefined);
  });

  it('marks the symbol as ambiguous when the same asset now exposes a different symbol', () => {
    let a = makeAsset('asset-a', '$a$foo');
    let {graph} = buildGraph([a]);

    run(graph);
    assert.strictEqual(
      reexportDepNode(graph).usedSymbolsUp.get('foo').symbol,
      '$a$foo',
    );

    a.symbols = new Map([['foo', {local: '$a$other', loc: null}]]);
    run(graph);

    let up = reexportDepNode(graph).usedSymbolsUp;
    assert(up.has('foo'));
    assert.strictEqual(up.get('foo'), undefined);
  });
});
