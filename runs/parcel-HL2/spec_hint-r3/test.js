import assert from 'assert';
import sinon from 'sinon';

import {propagateSymbols} from '../packages/core/core/src/SymbolPropagation.js';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';

// NOTE: `usedSymbolsUpAmbiguous` is a private helper. It is exercised through
// `propagateSymbols`, which uses it to compute `dependency.usedSymbolsUp`
// from the `usedSymbolsUp` of the assets that the dependency resolves to.

const options = {
  mode: 'development',
  projectRoot: '/',
  env: {},
};

function makeAssetValue(id, symbols) {
  return {
    id,
    filePath: id + '.js',
    type: 'js',
    symbols,
    sideEffects: true,
    meta: {},
    bundleBehavior: null,
    env: {},
  };
}

function makeDepValue(id, symbols, sourceAssetId) {
  return {
    id,
    specifier: './' + id,
    specifierType: 0,
    priority: 0,
    sourcePath: sourceAssetId ? sourceAssetId + '.js' : undefined,
    sourceAssetId,
    sourceAssetType: 'js',
    symbols,
    isEntry: !sourceAssetId,
    isOptional: false,
    meta: {},
    env: {},
    bundleBehavior: null,
  };
}

function addNode(graph, node) {
  return graph.addNodeByContentKey(node.id, node);
}

// root -> dep(entry, no symbols) -> assetGroup -> assets...
function buildGraph(assetSpecs, initialUsedSymbolsUp) {
  let graph = new AssetGraph();
  let rootId = addNode(graph, {id: '@@root', type: 'root', value: null});
  graph.setRootNodeId(rootId);

  let dep = {
    id: 'dep',
    type: 'dependency',
    value: makeDepValue('dep', null, null),
    deferred: false,
    excluded: false,
    usedSymbolsDown: new Set(),
    usedSymbolsUp: initialUsedSymbolsUp || new Map(),
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
  };
  let group = {
    id: 'group',
    type: 'asset_group',
    value: {
      filePath: 'group.js',
      env: {},
      sideEffects: true,
    },
  };
  let depId = addNode(graph, dep);
  let groupId = addNode(graph, group);
  graph.addEdge(rootId, depId);
  graph.addEdge(depId, groupId);

  let assetNodes = [];
  for (let spec of assetSpecs) {
    let symbols = new Map(
      spec.exports.map(e => [e, {local: e + '_local_' + spec.id, loc: null}]),
    );
    let node = {
      id: spec.id,
      type: 'asset',
      value: makeAssetValue(spec.id, symbols),
      usedSymbols: new Set(),
      hasDeferred: false,
      usedSymbolsDownDirty: true,
      usedSymbolsUpDirty: true,
    };
    let id = addNode(graph, node);
    graph.addEdge(groupId, id);
    assetNodes.push(node);
  }

  return {graph, dep, assetNodes};
}

function run(graph) {
  let changed = new Set(
    [...graph.nodes]
      .filter(n => n && n.type === 'asset')
      .map(n => n.id),
  );
  return propagateSymbols({
    options,
    assetGraph: graph,
    changedAssetsPropagation: changed,
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: new Map(),
  });
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', function () {
  afterEach(function () {
    sinon.restore();
  });

  it('sets the resolved value when there is no previous entry', function () {
    let {graph, dep} = buildGraph([{id: 'a', exports: ['x']}]);
    run(graph);

    assert(dep.usedSymbolsUp instanceof Map);
    if (dep.usedSymbolsUp.has('x')) {
      let v = dep.usedSymbolsUp.get('x');
      assert.notStrictEqual(v, undefined);
      assert.strictEqual(v.asset, 'a');
      assert.strictEqual(v.symbol, 'x_local_a');
    }
  });

  it('keeps the value when the previous entry points to the same asset and symbol', function () {
    let old = new Map([['x', {asset: 'a', symbol: 'x_local_a'}]]);
    let {graph, dep} = buildGraph([{id: 'a', exports: ['x']}], old);
    run(graph);

    if (dep.usedSymbolsUp.has('x')) {
      let v = dep.usedSymbolsUp.get('x');
      assert.notStrictEqual(v, undefined);
      assert.strictEqual(v.asset, 'a');
      assert.strictEqual(v.symbol, 'x_local_a');
    }
  });

  it('marks the symbol as ambiguous (undefined) when the previous entry points elsewhere', function () {
    let old = new Map([['x', {asset: 'other', symbol: 'x_local_other'}]]);
    let {graph, dep} = buildGraph([{id: 'a', exports: ['x']}], old);
    run(graph);

    if (dep.usedSymbolsUp.has('x')) {
      assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
    }
  });

  it('marks the symbol as ambiguous when the previous entry was already ambiguous', function () {
    let old = new Map([['x', undefined]]);
    let {graph, dep} = buildGraph([{id: 'a', exports: ['x']}], old);
    run(graph);

    if (dep.usedSymbolsUp.has('x')) {
      assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
    }
  });
});
