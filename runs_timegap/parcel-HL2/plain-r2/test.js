import assert from 'assert';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import {propagateSymbols} from '../packages/core/core/src/SymbolPropagation.js';

const env = {
  context: 'browser',
  engines: {},
  includeNodeModules: true,
  outputFormat: 'esmodule',
  isLibrary: false,
  shouldOptimize: false,
  shouldScopeHoist: true,
  sourceMap: null,
  loc: null,
};

function makeAssetNode(id, symbols) {
  return {
    id,
    type: 'asset',
    value: {
      id,
      filePath: id + '.js',
      type: 'js',
      env,
      symbols,
      sideEffects: true,
      bundleBehavior: null,
      isBundleSplittable: true,
      meta: {},
    },
    usedSymbols: new Set(),
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
  };
}

function makeDepNode(id, symbols, extra = {}) {
  return {
    id,
    type: 'dependency',
    value: {
      id,
      specifier: './' + id,
      specifierType: 'esm',
      priority: 0,
      env,
      symbols,
      isOptional: false,
      loc: undefined,
      sourcePath: 'p.js',
      ...extra,
    },
    deferred: false,
    excluded: false,
    hasDeferred: false,
    usedSymbolsDown: new Set(),
    usedSymbolsUp: new Map(),
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
    usedSymbolsDownDirty: true,
  };
}

function makeGroupNode(id) {
  return {
    id,
    type: 'asset_group',
    value: {filePath: id + '.js', env, pipeline: null},
    usedSymbolsDownDirty: true,
  };
}

function markAllDirty(graph, ids) {
  for (let id of ids) {
    let node = graph.getNode(graph.getNodeIdByContentKey(id));
    if (node.type === 'asset') {
      node.usedSymbolsDownDirty = true;
      node.usedSymbolsUpDirty = true;
    } else if (node.type === 'dependency') {
      node.usedSymbolsDownDirty = true;
      node.usedSymbolsUpDirtyDown = true;
      node.usedSymbolsUpDirtyUp = true;
    } else if (node.type === 'asset_group') {
      node.usedSymbolsDownDirty = true;
    }
  }
}

/*
 * root -> E (entry dep) -> G0 -> P (asset, no symbol info) -> D (imports `x`)
 *   -> G1 -> [assets...]
 */
function buildGraph(childAssets) {
  let graph = new AssetGraph();
  if (graph.rootNodeId == null) {
    let rootId = graph.addNode({id: '@@root', type: 'root', value: null});
    if (typeof graph.setRootNodeId === 'function') {
      graph.setRootNodeId(rootId);
    } else {
      graph.rootNodeId = rootId;
    }
  }

  let add = node => graph.addNodeByContentKey(node.id, node);

  let E = makeDepNode('E', null, {isEntry: true});
  let G0 = makeGroupNode('G0');
  let P = makeAssetNode('P', null);
  let D = makeDepNode(
    'D',
    new Map([['x', {local: 'x', loc: null, isWeak: false}]]),
    {sourceAssetId: 'P'},
  );
  let G1 = makeGroupNode('G1');

  let eId = add(E);
  let g0Id = add(G0);
  let pId = add(P);
  let dId = add(D);
  let g1Id = add(G1);

  graph.addEdge(graph.rootNodeId, eId);
  graph.addEdge(eId, g0Id);
  graph.addEdge(g0Id, pId);
  graph.addEdge(pId, dId);
  graph.addEdge(dId, g1Id);

  let ids = ['E', 'G0', 'P', 'D', 'G1'];
  for (let name of childAssets) {
    let node = makeAssetNode(
      name,
      new Map([['x', {local: 'x', loc: null, isWeak: false}]]),
    );
    let id = add(node);
    graph.addEdge(g1Id, id);
    ids.push(name);
  }

  return {graph, D, ids, assetIds: ['P', ...childAssets]};
}

function run(graph, assetIds) {
  return propagateSymbols({
    options: {mode: 'development', projectRoot: '/'},
    assetGraph: graph,
    changedAssetsPropagation: new Set(assetIds),
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: undefined,
  });
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', function () {
  it('records the resolved asset and symbol when a dependency resolves to a single asset', function () {
    let {graph, D, assetIds} = buildGraph(['A1']);
    run(graph, assetIds);

    assert(D.usedSymbolsUp.has('x'), 'symbol x should be tracked');
    let value = D.usedSymbolsUp.get('x');
    assert.notStrictEqual(value, undefined);
    assert.strictEqual(value.asset, 'A1');
    assert.strictEqual(value.symbol, 'x');
  });

  it('marks the symbol as ambiguous (undefined) when the dependency resolves to multiple assets exporting the same symbol', function () {
    let {graph, D, assetIds} = buildGraph(['A1', 'A2']);
    run(graph, assetIds);

    assert(D.usedSymbolsUp.has('x'), 'symbol x should be tracked');
    assert.strictEqual(D.usedSymbolsUp.get('x'), undefined);
  });

  it('keeps the same resolved value when propagation is re-run and the value is unchanged', function () {
    let {graph, D, ids, assetIds} = buildGraph(['A1']);
    run(graph, assetIds);
    markAllDirty(graph, ids);
    run(graph, assetIds);

    assert(D.usedSymbolsUp.has('x'));
    let value = D.usedSymbolsUp.get('x');
    assert.notStrictEqual(value, undefined);
    assert.strictEqual(value.asset, 'A1');
    assert.strictEqual(value.symbol, 'x');
  });

  it('keeps the symbol ambiguous when propagation is re-run', function () {
    let {graph, D, ids, assetIds} = buildGraph(['A1', 'A2']);
    run(graph, assetIds);
    markAllDirty(graph, ids);
    run(graph, assetIds);

    assert(D.usedSymbolsUp.has('x'));
    assert.strictEqual(D.usedSymbolsUp.get('x'), undefined);
  });
});
