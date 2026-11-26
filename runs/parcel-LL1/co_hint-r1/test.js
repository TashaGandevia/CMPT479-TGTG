import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig() {
  return {
    id: 'config-id',
    result: null,
    invalidateOnOptionChange: new Set(),
    invalidateOnFileChange: new Set(),
    invalidateOnConfigKeyChange: [],
    invalidateOnFileCreate: [],
    invalidateOnEnvChange: new Set(),
    invalidateOnStartup: false,
    invalidateOnBuild: false,
    searchPath: 'index.js',
    isSource: true,
  };
}

function makeOptions() {
  return {
    mode: 'development',
    projectRoot: '/project',
    env: {},
  };
}

describe('loadPluginConfig', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('returns without doing anything when the plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'untouched';
    let res = await loadPluginConfig(
      {name: 'my-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'untouched');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('calls loadConfig and stores the result on the config', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns({foo: 'bar'});
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    assert.deepStrictEqual(config.result, {foo: 'bar'});
  });

  it('awaits async loadConfig results', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().resolves(42);
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 42);
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(undefined);
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    let arg = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(arg).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert(arg.config);
    assert(arg.options);
    assert.strictEqual(typeof arg.logger.info, 'function');
    assert(arg.tracer);
  });

  it('exposes the given options through the plugin options', async () => {
    let config = makeConfig();
    let seen;
    let loadConfig = ({options}) => {
      seen = options.mode;
    };
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(seen, 'development');
  });

  it('records accessed options in invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadConfig = ({options}) => {
      options.mode;
    };
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that were not accessed', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(1);
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    let loadConfig = () => {
      throw new Error('boom');
    };
    await assert.rejects(
      loadPluginConfig(
        {name: 'my-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].origin, 'my-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        return true;
      },
    );
    assert.strictEqual(config.result, null);
  });

  it('wraps async rejections in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadConfig = () => Promise.reject(new Error('async boom'));
    await assert.rejects(
      loadPluginConfig(
        {name: 'other-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].origin, 'other-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        return true;
      },
    );
  });
});
