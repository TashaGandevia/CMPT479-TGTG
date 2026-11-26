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
  sourceType: 'module',
  loc: null,
};

function makeAsset(id, symbols) {
  let value = {
    id,
    committed: true,
    filePath: '/' + id + '.js',
    query: undefined,
    type: 'js',
    dependencies: new Map(),
    bundleBehavior: null,
    isBundleSplittable: true,
    isSource: true,
    env,
    meta: {},
    stats: {size: 0, time: 0},
    symbols,
    sideEffects: true,
    uniqueKey: null,
    astGenerator: null,
    astKey: null,
    mapKey: null,
    outputHash: null,
    pipeline: null,
    plugin: null,
    configPath: null,
    configKeyPath: null,
  };
  return {
    id,
    type: 'asset',
    value,
    usedSymbols: new Set(),
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
    requested: true,
  };
}

function makeDep(id, sourceAssetId, symbols) {
  let value = {
    id,
    specifier: './' + id,
    specifierType: 'esm',
    priority: 0,
    needsStableName: false,
    bundleBehavior: null,
    isEntry: sourceAssetId == null,
    isOptional: false,
    loc: undefined,
    env,
    meta: {},
    sourceAssetId,
    sourcePath: sourceAssetId != null ? '/' + sourceAssetId + '.js' : undefined,
    symbols,
    pipeline: undefined,
    resolveFrom: undefined,
    range: undefined,
    target: undefined,
    shouldWrap: false,
  };
  return {
    id,
    type: 'dependency',
    value,
    complete: true,
    hasDeferred: false,
    deferred: false,
    excluded: false,
    usedSymbolsDown: new Map(),
    usedSymbolsUp: new Map(),
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
  };
}

function addNode(graph, node) {
  return graph.addNodeByContentKey(node.id, node);
}

// root -> entryDep -> groupP -> P -> D -> groupG -> [assets...]
function buildGraph(childAssetSymbols) {
  let graph = new AssetGraph();
  let rootId;
  if (graph.hasContentKey && graph.hasContentKey('@@root')) {
    rootId = graph.getNodeIdByContentKey('@@root');
  } else {
    rootId = addNode(graph, {id: '@@root', type: 'root', value: null});
  }
  graph.setRootNodeId(rootId);

  let P = makeAsset('assetP', new Map());
  let entryDep = makeDep('entryDep', null, undefined);
  let D = makeDep(
    'depD',
    'assetP',
    new Map([['a', {local: 'a$local', isWeak: false, loc: null}]]),
  );

  let groupP = {
    id: 'groupP',
    type: 'asset_group',
    value: {
      filePath: '/assetP.js',
      env,
      isSource: true,
      canDefer: false,
      sideEffects: true,
    },
    correspondingRequest: 'groupP',
    deferred: false,
    hasDeferred: false,
    usedSymbolsDownDirty: true,
  };
  let groupG = {
    id: 'groupG',
    type: 'asset_group',
    value: {
      filePath: '/child.js',
      env,
      isSource: true,
      canDefer: false,
      sideEffects: true,
    },
    correspondingRequest: 'groupG',
    deferred: false,
    hasDeferred: false,
    usedSymbolsDownDirty: true,
  };

  let children = childAssetSymbols.map((symbols, i) =>
    makeAsset('child' + i, symbols),
  );

  let entryDepId = addNode(graph, entryDep);
  let groupPId = addNode(graph, groupP);
  let pId = addNode(graph, P);
  let dId = addNode(graph, D);
  let groupGId = addNode(graph, groupG);
  let childIds = children.map(c => addNode(graph, c));

  graph.addEdge(rootId, entryDepId);
  graph.addEdge(entryDepId, groupPId);
  graph.addEdge(groupPId, pId);
  graph.addEdge(pId, dId);
  graph.addEdge(dId, groupGId);
  for (let cid of childIds) {
    graph.addEdge(groupGId, cid);
  }

  return {graph, D, P, children};
}

function run(graph, ids) {
  return propagateSymbols({
    options: {projectRoot: '/', mode: 'production', logLevel: 'error'},
    assetGraph: graph,
    changedAssetsPropagation: new Set(ids),
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: undefined,
  });
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', function () {
  it('records the resolved asset and symbol when the dependency resolves to a single asset', function () {
    let {graph, D, P, children} = buildGraph([
      new Map([['a', {local: 'a$local', loc: null}]]),
    ]);

    run(graph, [P.id, children[0].id]);

    assert(D.usedSymbolsUp.has('a'));
    assert.deepStrictEqual(D.usedSymbolsUp.get('a'), {
      asset: children[0].id,
      symbol: 'a$local',
    });
  });

  it('sets the symbol to undefined when the dependency points to multiple different assets', function () {
    let {graph, D, P, children} = buildGraph([
      new Map([['a', {local: 'a$local', loc: null}]]),
      new Map([['a', {local: 'a$local', loc: null}]]),
    ]);

    run(graph, [P.id, children[0].id, children[1].id]);

    assert(D.usedSymbolsUp.has('a'));
    assert.strictEqual(D.usedSymbolsUp.get('a'), undefined);
  });

  it('keeps the same value when propagated again with an identical resolution', function () {
    let {graph, D, P, children} = buildGraph([
      new Map([['a', {local: 'a$local', loc: null}]]),
    ]);

    run(graph, [P.id, children[0].id]);
    let first = D.usedSymbolsUp.get('a');
    assert.deepStrictEqual(first, {
      asset: children[0].id,
      symbol: 'a$local',
    });

    run(graph, [P.id, children[0].id]);
    assert(D.usedSymbolsUp.has('a'));
    assert.deepStrictEqual(D.usedSymbolsUp.get('a'), {
      asset: children[0].id,
      symbol: 'a$local',
    });
  });
});
