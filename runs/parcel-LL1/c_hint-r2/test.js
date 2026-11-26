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
    env: {},
    shouldAutoInstall: false,
  };
}

describe('loadPluginConfig', () => {
  it('returns without touching the config when the plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'untouched';
    let res = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'untouched');
  });

  it('stores a synchronous loadConfig result in config.result', async () => {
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

  it('awaits an async loadConfig result', async () => {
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
    let loadConfig = sinon.stub().returns(undefined);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    let args = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(args).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert.ok(args.config);
    assert.ok(args.options);
    assert.strictEqual(typeof args.logger.info, 'function');
    assert.strictEqual(typeof args.logger.error, 'function');
    assert.ok(args.tracer);
  });

  it('exposes the given options through the options argument', async () => {
    let config = makeConfig();
    let seenMode;
    await loadPluginConfig(
      {
        name: 'test-plugin',
        plugin: {
          loadConfig({options}) {
            seenMode = options.mode;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(seenMode, 'development');
  });

  it('records accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'test-plugin',
        plugin: {
          loadConfig({options}) {
            // eslint-disable-next-line no-unused-expressions
            options.mode;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.ok(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that were not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig() {}}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'my-plugin',
      plugin: {
        loadConfig() {
          throw new Error('boom');
        },
      },
    };
    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        assert.strictEqual(err.diagnostics[0].origin, 'my-plugin');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });

  it('wraps an async rejection in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'async-plugin',
      plugin: {
        async loadConfig() {
          throw new Error('async boom');
        },
      },
    };
    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        assert.strictEqual(err.diagnostics[0].origin, 'async-plugin');
        return true;
      },
    );
  });
});
