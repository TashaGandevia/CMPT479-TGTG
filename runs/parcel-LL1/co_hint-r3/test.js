import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig() {
  return {
    result: undefined,
    invalidateOnOptionChange: new Set(),
  };
}

function makeOptions() {
  return {
    mode: 'development',
    projectRoot: '/project',
  };
}

describe('loadPluginConfig', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('returns without doing anything when plugin has no loadConfig', async () => {
    let config = makeConfig();
    let result = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(result, undefined);
    assert.strictEqual(config.result, undefined);
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the synchronous return value of loadConfig in config.result', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns({foo: 'bar'});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.deepStrictEqual(config.result, {foo: 'bar'});
    assert.strictEqual(loadConfig.callCount, 1);
  });

  it('awaits async loadConfig results', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().resolves({async: true});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.deepStrictEqual(config.result, {async: true});
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(null);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    let arg = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(Object.keys(arg).sort(), [
      'config',
      'logger',
      'options',
      'tracer',
    ]);
    assert.ok(arg.config);
    assert.ok(arg.options);
    assert.strictEqual(typeof arg.logger.info, 'function');
    assert.strictEqual(typeof arg.logger.error, 'function');
    assert.ok(arg.tracer);
    assert.strictEqual(config.result, null);
  });

  it('exposes the given options to the plugin', async () => {
    let config = makeConfig();
    let seen;
    await loadPluginConfig(
      {
        name: 'test-plugin',
        plugin: {
          loadConfig({options}) {
            seen = options.mode;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(seen, 'development');
  });

  it('records accessed options in config.invalidateOnOptionChange', async () => {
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
      makeOptions(),
    );
    assert.ok(config.invalidateOnOptionChange.has('mode'));
    assert.strictEqual(config.result, 'development');
  });

  it('does not record options that were not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
    assert.strictEqual(config.result, 1);
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with plugin origin', async () => {
    let config = makeConfig();
    let plugin = {
      loadConfig() {
        throw new Error('boom');
      },
    };
    await assert.rejects(
      () => loadPluginConfig({name: 'my-plugin', plugin}, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].origin, 'my-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });

  it('wraps rejected promises in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let plugin = {loadConfig: () => Promise.reject(new Error('async boom'))};
    await assert.rejects(
      () =>
        loadPluginConfig({name: 'async-plugin', plugin}, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].origin, 'async-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });
});
