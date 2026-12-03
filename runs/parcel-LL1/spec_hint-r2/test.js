import assert from 'assert';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';
import ThrowableDiagnostic from '@parcel/diagnostic';

function makeConfig(extra = {}) {
  return {
    result: undefined,
    invalidateOnOptionChange: new Set(),
    ...extra,
  };
}

function makeOptions() {
  return {
    mode: 'development',
    env: {},
    projectRoot: '/project',
  };
}

describe('loadPluginConfig', () => {
  it('returns without changing the config when the plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'untouched'});
    let result = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(result, undefined);
    assert.strictEqual(config.result, 'untouched');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the result of a synchronous loadConfig in config.result', async () => {
    let config = makeConfig();
    let value = {a: 1};
    let returned = await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => value}},
      config,
      makeOptions(),
    );
    assert.strictEqual(returned, undefined);
    assert.strictEqual(config.result, value);
  });

  it('awaits an async loadConfig and stores the resolved value', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {
        name: 'test-plugin',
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

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let received;
    await loadPluginConfig(
      {
        name: 'test-plugin',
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
    assert(received);
    assert.deepStrictEqual(
      Object.keys(received).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert.strictEqual(typeof received.config, 'object');
    assert.notStrictEqual(received.config, null);
    assert.notStrictEqual(received.config, config);
    assert.strictEqual(typeof received.logger.info, 'function');
    assert.strictEqual(typeof received.logger.error, 'function');
    assert.strictEqual(typeof received.tracer, 'object');
    assert.notStrictEqual(received.tracer, null);
    assert.strictEqual(received.options.mode, 'development');
  });

  it('stores a falsy result returned by loadConfig', async () => {
    let config = makeConfig({result: 'old'});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => undefined}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, undefined);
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
    assert.strictEqual(config.result, 'development');
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that were not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    await assert.rejects(
      () =>
        loadPluginConfig(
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
        ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        assert.strictEqual(err.diagnostics[0].origin, 'my-plugin');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });

  it('wraps a rejected promise in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    await assert.rejects(
      () =>
        loadPluginConfig(
          {
            name: 'async-plugin',
            plugin: {
              loadConfig: async () => {
                throw new Error('async boom');
              },
            },
          },
          config,
          makeOptions(),
        ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        assert.strictEqual(err.diagnostics[0].origin, 'async-plugin');
        return true;
      },
    );
  });
});
