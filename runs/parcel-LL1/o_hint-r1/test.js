import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig() {
  return {
    result: null,
    invalidateOnOptionChange: new Set(),
  };
}

function makeOptions() {
  return {
    mode: 'production',
    env: {},
    projectRoot: '/project',
    shouldAutoInstall: false,
  };
}

describe('loadPluginConfig', () => {
  it('returns without touching config when plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'initial';
    let res = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the loadConfig result in config.result', async () => {
    let config = makeConfig();
    let result = {foo: 'bar'};
    let loadConfig = sinon.stub().returns(result);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    assert.strictEqual(config.result, result);
  });

  it('awaits async loadConfig results', async () => {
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

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(null);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    let args = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(args).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert(args.config);
    assert(args.options);
    assert.strictEqual(typeof args.logger.info, 'function');
    assert.strictEqual(typeof args.logger.error, 'function');
    assert(args.tracer);
  });

  it('exposes option values through the plugin options', async () => {
    let config = makeConfig();
    let seen;
    let loadConfig = ({options}) => {
      seen = options.mode;
      return null;
    };
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(seen, 'production');
  });

  it('records option accesses in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadConfig = ({options}) => {
      options.mode;
      return null;
    };
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record option accesses when options are not read', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with origin', async () => {
    let config = makeConfig();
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
    assert(error, 'expected an error to be thrown');
    assert(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics.length, 1);
    assert.strictEqual(error.diagnostics[0].origin, 'my-plugin');
    assert(error.diagnostics[0].message.includes('boom'));
    assert.strictEqual(config.result, null);
  });

  it('wraps async rejections in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadConfig = async () => {
      throw new Error('async boom');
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
    assert(error.diagnostics[0].message.includes('async boom'));
  });
});
