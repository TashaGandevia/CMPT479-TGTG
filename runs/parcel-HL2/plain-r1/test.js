import assert from 'assert';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import {propagateSymbols} from '../packages/core/core/src/SymbolPropagation.js';

function depNode(id, value) {
  return {
    id,
    type: 'dependency',
    value,
    deferred: false,
    excluded: false,
    hasDeferred: false,
    usedSymbolsDown: new Set(),
    usedSymbolsUp: new Map(),
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirtyDown: true,
    usedSymbolsUpDirtyUp: true,
  };
}

function assetNode(id, symbols) {
  return {
    id,
    type: 'asset',
    value: {
      id,
      filePath: id,
      symbols,
      sideEffects: true,
      bundleBehavior: null,
    },
    usedSymbols: new Set(),
    hasDeferred: false,
    usedSymbolsDownDirty: true,
    usedSymbolsUpDirty: true,
  };
}

function groupNode(id) {
  return {
    id,
    type: 'asset_group',
    value: {filePath: id},
    deferred: false,
    hasDeferred: false,
  };
}

// root -> entryDep -> g0 -> main -> dep -> g1 -> targets
function build(targetIds, preset) {
  let graph = new AssetGraph();
  let add = node => graph.addNodeByContentKey(node.id, node);
  let root = graph.rootNodeId;

  let entryDep = depNode('entry', {
    id: 'entry',
    specifier: 'entry',
    sourceAssetId: null,
    sourcePath: null,
    symbols: null,
    isEntry: true,
  });
  let g0 = groupNode('g0');
  let main = assetNode('main', new Map());
  let dep = depNode('dep', {
    id: 'dep',
    specifier: './lib',
    sourceAssetId: 'main',
    sourcePath: 'main',
    symbols: new Map([['x', {local: 'local_x', loc: null, isWeak: false}]]),
    isEntry: false,
  });
  if (preset) dep.usedSymbolsUp = preset;
  let g1 = groupNode('g1');

  let ids = [entryDep, g0, main, dep, g1].map(add);
  graph.addEdge(root, ids[0]);
  graph.addEdge(ids[0], ids[1]);
  graph.addEdge(ids[1], ids[2]);
  graph.addEdge(ids[2], ids[3]);
  graph.addEdge(ids[3], ids[4]);

  for (let t of targetIds) {
    let n = assetNode(
      t,
      new Map([['x', {local: 'x', loc: null, isWeak: false}]]),
    );
    let nid = add(n);
    graph.addEdge(ids[4], nid);
  }
  return {graph, dep};
}

function run(graph, keys) {
  propagateSymbols({
    options: {mode: 'development', projectRoot: '/'},
    assetGraph: graph,
    changedAssetsPropagation: new Set(keys),
    assetGroupsWithRemovedParents: new Set(),
    previousErrors: new Map(),
  });
}

describe('usedSymbolsUpAmbiguous (via propagateSymbols)', () => {
  it('sets the resolved asset and symbol when there is no previous value', () => {
    let {graph, dep} = build(['b1']);
    run(graph, ['main', 'b1']);
    assert(dep.usedSymbolsUp.has('x'));
    assert.deepStrictEqual(dep.usedSymbolsUp.get('x'), {
      asset: 'b1',
      symbol: 'x',
    });
  });

  it('marks the symbol as ambiguous (undefined) when the dependency resolves to multiple assets with the symbol', () => {
    let {graph, dep} = build(['b1', 'b2']);
    run(graph, ['main', 'b1', 'b2']);
    assert(dep.usedSymbolsUp.has('x'));
    assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
  });

  it('keeps the value when the previous value has the same asset and symbol', () => {
    let {graph, dep} = build(
      ['b1'],
      new Map([['x', {asset: 'b1', symbol: 'x'}]]),
    );
    run(graph, ['main', 'b1']);
    assert.deepStrictEqual(dep.usedSymbolsUp.get('x'), {
      asset: 'b1',
      symbol: 'x',
    });
  });

  it('marks the symbol as ambiguous when the previous value differs', () => {
    let {graph, dep} = build(
      ['b1'],
      new Map([['x', {asset: 'other', symbol: 'x'}]]),
    );
    run(graph, ['main', 'b1']);
    assert(dep.usedSymbolsUp.has('x'));
    assert.strictEqual(dep.usedSymbolsUp.get('x'), undefined);
  });
});
