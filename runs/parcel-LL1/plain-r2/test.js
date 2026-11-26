import assert from 'assert';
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
    env: {},
  };
}

describe('loadPluginConfig', () => {
  it('returns without changing config when the plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'initial';
    let loadedPlugin = {name: 'test-plugin', plugin: {}};

    let ret = await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(ret, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the synchronous result of loadConfig in config.result', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {loadConfig: () => ({foo: 'bar'})},
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.deepStrictEqual(config.result, {foo: 'bar'});
  });

  it('awaits an async loadConfig result', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig: async () => {
          await new Promise(resolve => setTimeout(resolve, 5));
          return 42;
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, 42);
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let received;
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig(args) {
          received = args;
          return null;
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert(received);
    assert(received.config);
    assert(received.options);
    assert(received.logger);
    assert(received.tracer);
    assert.strictEqual(typeof received.logger.info, 'function');
    assert.strictEqual(typeof received.logger.error, 'function');
    assert.strictEqual(received.options.mode, 'development');
    assert.strictEqual(config.result, null);
  });

  it('records accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig({options}) {
          return options.mode;
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, 'development');
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that are never accessed', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {loadConfig: () => 'x'},
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'parcel-plugin-failing',
      plugin: {
        loadConfig() {
          throw new Error('boom');
        },
      },
    };

    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        assert.strictEqual(err.diagnostics[0].origin, 'parcel-plugin-failing');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });

  it('wraps an async rejection in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'parcel-plugin-async-failing',
      plugin: {
        loadConfig: async () => {
          throw new Error('async boom');
        },
      },
    };

    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        assert.strictEqual(
          err.diagnostics[0].origin,
          'parcel-plugin-async-failing',
        );
        return true;
      },
    );
  });
});
