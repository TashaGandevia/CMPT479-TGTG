import assert from 'assert';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';
import ThrowableDiagnostic from '@parcel/diagnostic';

function makeConfig(overrides = {}) {
  return {
    id: 'config-id',
    isSource: true,
    searchPath: 'index.js',
    env: {},
    result: null,
    invalidateOnFileChange: new Set(),
    invalidateOnConfigKeyChange: [],
    invalidateOnFileCreate: [],
    invalidateOnEnvChange: new Set(),
    invalidateOnOptionChange: new Set(),
    devDeps: [],
    invalidateOnStartup: false,
    invalidateOnBuild: false,
    ...overrides,
  };
}

function makeOptions(overrides = {}) {
  return {
    mode: 'production',
    projectRoot: '/project',
    env: {},
    ...overrides,
  };
}

describe('loadPluginConfig', () => {
  it('returns without changing config when plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'initial'});
    let result = await loadPluginConfig(
      {name: 'plugin-a', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(result, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores a synchronous loadConfig return value in config.result', async () => {
    let config = makeConfig();
    let value = {a: 1};
    await loadPluginConfig(
      {name: 'plugin-a', plugin: {loadConfig: () => value}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, value);
  });

  it('awaits an async loadConfig and stores the resolved value', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'plugin-a',
        plugin: {
          loadConfig: async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            return 'async-result';
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'async-result');
  });

  it('stores undefined when loadConfig returns nothing', async () => {
    let config = makeConfig({result: 'old'});
    await loadPluginConfig(
      {name: 'plugin-a', plugin: {loadConfig: () => {}}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, undefined);
  });

  it('calls loadConfig once with config, options, logger and tracer', async () => {
    let config = makeConfig();
    let calls = [];
    await loadPluginConfig(
      {
        name: 'plugin-a',
        plugin: {
          loadConfig(args) {
            calls.push(args);
            return null;
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(calls.length, 1);
    let args = calls[0];
    assert.deepStrictEqual(Object.keys(args).sort(), [
      'config',
      'logger',
      'options',
      'tracer',
    ]);
    assert.ok(args.config);
    assert.ok(args.options);
    assert.strictEqual(typeof args.logger.verbose, 'function');
    assert.ok(args.tracer);
  });

  it('exposes the passed options through the plugin options', async () => {
    let config = makeConfig();
    let seenMode;
    await loadPluginConfig(
      {
        name: 'plugin-a',
        plugin: {
          loadConfig({options}) {
            seenMode = options.mode;
          },
        },
      },
      config,
      makeOptions({mode: 'development'}),
    );
    assert.strictEqual(seenMode, 'development');
  });

  it('tracks accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'plugin-a',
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
    assert.strictEqual(config.result, 'production');
  });

  it('does not track options that were not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'plugin-a', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    let error;
    try {
      await loadPluginConfig(
        {
          name: 'plugin-b',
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
    assert.strictEqual(error.diagnostics[0].origin, 'plugin-b');
    assert.strictEqual(error.diagnostics[0].message, 'boom');
    assert.strictEqual(config.result, null);
  });

  it('wraps a rejected promise in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let error;
    try {
      await loadPluginConfig(
        {
          name: 'plugin-c',
          plugin: {
            loadConfig: async () => {
              throw new Error('async boom');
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
    assert.strictEqual(error.diagnostics[0].origin, 'plugin-c');
    assert.strictEqual(error.diagnostics[0].message, 'async boom');
  });
});
