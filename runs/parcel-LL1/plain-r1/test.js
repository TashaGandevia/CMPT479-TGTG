import assert from 'assert';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig(overrides = {}) {
  return {
    id: 'config-id',
    result: undefined,
    invalidateOnOptionChange: new Set(),
    invalidateOnFileChange: new Set(),
    invalidateOnConfigKeyChange: [],
    invalidateOnFileCreate: [],
    invalidateOnEnvChange: new Set(),
    invalidateOnStartup: false,
    invalidateOnBuild: false,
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
  it('returns without changing config when the plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'untouched'});
    let loadedPlugin = {name: 'test-plugin', plugin: {}};

    let ret = await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(ret, undefined);
    assert.strictEqual(config.result, 'untouched');
  });

  it('stores the result of loadConfig on config.result', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig() {
          return {hello: 'world'};
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.deepStrictEqual(config.result, {hello: 'world'});
  });

  it('awaits an async loadConfig', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        async loadConfig() {
          await new Promise(resolve => setTimeout(resolve, 5));
          return 42;
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, 42);
  });

  it('sets config.result to undefined if loadConfig returns nothing', async () => {
    let config = makeConfig({result: 'old'});
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig() {},
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, undefined);
  });

  it('calls loadConfig once with config, options, logger and tracer', async () => {
    let config = makeConfig();
    let calls = [];
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig(args) {
          calls.push(args);
          return null;
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(calls.length, 1);
    let args = calls[0];
    assert.deepStrictEqual(Object.keys(args).sort(), [
      'config',
      'logger',
      'options',
      'tracer',
    ]);
    assert.ok(args.config);
    assert.notStrictEqual(args.config, config);
    assert.strictEqual(typeof args.config.invalidateOnFileChange, 'function');
    assert.ok(args.options);
    assert.ok(args.logger);
    assert.strictEqual(typeof args.logger.info, 'function');
    assert.ok(args.tracer);
  });

  it('calls loadConfig as a method on the plugin', async () => {
    let config = makeConfig();
    let plugin = {
      loadConfig() {
        return this;
      },
    };

    await loadPluginConfig({name: 'test-plugin', plugin}, config, makeOptions());

    assert.strictEqual(config.result, plugin);
  });

  it('exposes option values to the plugin', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig({options}) {
          return options.mode;
        },
      },
    };

    await loadPluginConfig(
      loadedPlugin,
      config,
      makeOptions({mode: 'production'}),
    );

    assert.strictEqual(config.result, 'production');
  });

  it('tracks accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig({options}) {
          // eslint-disable-next-line no-unused-expressions
          options.mode;
          return 'done';
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.ok(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not add options to invalidateOnOptionChange if none are accessed', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig() {
          return 'done';
        },
      },
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronously thrown error in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'my-plugin',
      plugin: {
        loadConfig() {
          throw new Error('sync failure');
        },
      },
    };

    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].message, 'sync failure');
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
          throw new Error('async failure');
        },
      },
    };

    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].message, 'async failure');
        assert.strictEqual(err.diagnostics[0].origin, 'async-plugin');
        return true;
      },
    );
  });

  it('wraps a non-Error thrown value in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'string-plugin',
      plugin: {
        loadConfig() {
          throw 'just a string';
        },
      },
    };

    await assert.rejects(
      () => loadPluginConfig(loadedPlugin, config, makeOptions()),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].origin, 'string-plugin');
        return true;
      },
    );
  });
});
