import assert from 'assert';
import sinon from 'sinon';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';
import PublicConfig from '../packages/core/core/src/public/Config.js';
import ThrowableDiagnostic from '@parcel/diagnostic';

function makeConfig(overrides = {}) {
  return {
    result: undefined,
    invalidateOnOptionChange: new Set(),
    ...overrides,
  };
}

function makeOptions(overrides = {}) {
  return {
    mode: 'development',
    env: {},
    ...overrides,
  };
}

describe('loadPluginConfig', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('returns without touching the config when the plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'initial'});
    let result = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(result, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores a synchronous return value in config.result', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns({foo: 'bar'});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    assert.deepStrictEqual(config.result, {foo: 'bar'});
  });

  it('awaits an async loadConfig and stores the resolved value', async () => {
    let config = makeConfig();
    let loadConfig = async () => {
      await new Promise(resolve => setTimeout(resolve, 5));
      return 42;
    };
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 42);
  });

  it('stores undefined when loadConfig returns nothing', async () => {
    let config = makeConfig({result: 'old'});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => {}}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, undefined);
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(null);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions({mode: 'production'}),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    let args = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(args).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert(args.config instanceof PublicConfig);
    assert.strictEqual(args.options.mode, 'production');
    assert.strictEqual(typeof args.logger.verbose, 'function');
    assert.strictEqual(typeof args.logger.error, 'function');
    assert(args.tracer != null);
  });

  it('records options read by the plugin in invalidateOnOptionChange', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'test-plugin',
        plugin: {
          loadConfig({options}) {
            return options.mode;
          },
        },
      },
      config,
      makeOptions({mode: 'production'}),
    );
    assert.strictEqual(config.result, 'production');
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that the plugin does not read', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig({result: 'untouched'});
    let loadConfig = () => {
      throw new Error('boom');
    };
    let error;
    try {
      await loadPluginConfig(
        {name: 'my-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      );
    } catch (e) {
      error = e;
    }
    assert(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics.length, 1);
    assert.strictEqual(error.diagnostics[0].origin, 'my-plugin');
    assert(error.diagnostics[0].message.includes('boom'));
    assert.strictEqual(config.result, 'untouched');
  });

  it('wraps a rejected promise in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadConfig = async () => {
      throw new Error('async failure');
    };
    let error;
    try {
      await loadPluginConfig(
        {name: 'async-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      );
    } catch (e) {
      error = e;
    }
    assert(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics[0].origin, 'async-plugin');
    assert(error.diagnostics[0].message.includes('async failure'));
  });
});
