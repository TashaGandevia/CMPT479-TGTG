import assert from 'assert';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig(overrides = {}) {
  return {
    plugin: 'test-plugin',
    isSource: true,
    searchPath: 'index.js',
    env: {},
    result: null,
    invalidateOnFileChange: new Set(),
    invalidateOnConfigKeyChange: [],
    invalidateOnFileCreate: [],
    invalidateOnEnvChange: new Set(),
    invalidateOnOptionChange: new Set(),
    invalidateOnStartup: false,
    invalidateOnBuild: false,
    ...overrides,
  };
}

function makeOptions() {
  return {
    mode: 'development',
    projectRoot: '/project',
  };
}

describe('loadPluginConfig', () => {
  it('returns without changing config when plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'initial'});
    let res = await loadPluginConfig(
      {name: 'my-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores a synchronous loadConfig return value in config.result', async () => {
    let config = makeConfig();
    let value = {foo: 'bar'};
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: () => value}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, value);
  });

  it('awaits an async loadConfig and stores its resolved value', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'my-plugin',
        plugin: {
          loadConfig: async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            return 42;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 42);
  });

  it('stores undefined when loadConfig returns nothing', async () => {
    let config = makeConfig({result: 'old'});
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: () => {}}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, undefined);
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let received;
    await loadPluginConfig(
      {
        name: 'my-plugin',
        plugin: {
          loadConfig(args) {
            received = args;
            return null;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.deepStrictEqual(Object.keys(received).sort(), [
      'config',
      'logger',
      'options',
      'tracer',
    ]);
    assert.ok(received.config);
    assert.ok(received.options);
    assert.strictEqual(typeof received.logger.info, 'function');
    assert.strictEqual(typeof received.logger.error, 'function');
    assert.ok(received.tracer);
  });

  it('exposes the given option values through the plugin options', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'my-plugin',
        plugin: {loadConfig: ({options}) => options.mode},
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'development');
  });

  it('records accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'my-plugin',
        plugin: {
          loadConfig: ({options}) => {
            // eslint-disable-next-line no-unused-expressions
            options.mode;
            return 'x';
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.ok(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record option invalidations when no options are accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: () => 'x'}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig({result: 'old'});
    let error;
    try {
      await loadPluginConfig(
        {
          name: 'my-plugin',
          plugin: {
            loadConfig() {
              throw new Error('boom');
            },
          },
        },
        config,
        makeOptions(),
      );
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics.length, 1);
    assert.strictEqual(error.diagnostics[0].message, 'boom');
    assert.strictEqual(error.diagnostics[0].origin, 'my-plugin');
    assert.strictEqual(config.result, 'old');
  });

  it('wraps a rejected promise in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let error;
    try {
      await loadPluginConfig(
        {
          name: 'async-plugin',
          plugin: {
            loadConfig: async () => {
              throw new Error('async failure');
            },
          },
        },
        config,
        makeOptions(),
      );
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics[0].message, 'async failure');
    assert.strictEqual(error.diagnostics[0].origin, 'async-plugin');
  });
});
