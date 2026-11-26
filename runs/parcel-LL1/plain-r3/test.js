import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig(overrides = {}) {
  return {
    isSource: true,
    result: undefined,
    invalidateOnEnvChange: new Set(),
    invalidateOnOptionChange: new Set(),
    invalidateOnFileChange: new Set(),
    invalidateOnFileCreate: [],
    invalidateOnStartup: false,
    invalidateOnBuild: false,
    ...overrides,
  };
}

function makeOptions(overrides = {}) {
  return {
    mode: 'production',
    projectRoot: '/project',
    ...overrides,
  };
}

describe('loadPluginConfig', () => {
  it('returns without doing anything when the plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'initial'});
    let res = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the result of a synchronous loadConfig on config.result', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns({foo: 'bar'});
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.ok(loadConfig.calledOnce);
    assert.deepStrictEqual(config.result, {foo: 'bar'});
  });

  it('awaits an asynchronous loadConfig and stores its result', async () => {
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

  it('calls loadConfig with config, options, logger and tracer', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(null);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.ok(loadConfig.calledOnce);
    let args = loadConfig.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(args).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert.ok(args.config);
    assert.ok(args.options);
    assert.strictEqual(typeof args.logger.info, 'function');
    assert.strictEqual(typeof args.logger.error, 'function');
    assert.strictEqual(typeof args.tracer.createMeasurement, 'function');
  });

  it('exposes the parcel options through the plugin options', async () => {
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
      makeOptions({mode: 'development'}),
    );
    assert.strictEqual(seenMode, 'development');
  });

  it('tracks accessed options in invalidateOnOptionChange', async () => {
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
    assert.ok(config.invalidateOnOptionChange.has('mode'));
    assert.strictEqual(config.result, 'production');
  });

  it('does not track options that were not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('gives the plugin a public config wrapping the internal config', async () => {
    let config = makeConfig({isSource: true});
    let seenIsSource;
    await loadPluginConfig(
      {
        name: 'test-plugin',
        plugin: {
          loadConfig({config: publicConfig}) {
            seenIsSource = publicConfig.isSource;
            publicConfig.invalidateOnEnvChange('MY_ENV');
          },
        },
      },
      config,
      makeOptions(),
    );
    assert.strictEqual(seenIsSource, true);
    assert.ok(config.invalidateOnEnvChange.has('MY_ENV'));
  });

  it('calls loadConfig as a method of the plugin', async () => {
    let config = makeConfig();
    let plugin = {
      value: 7,
      loadConfig() {
        return this.value;
      },
    };
    await loadPluginConfig({name: 'test-plugin', plugin}, config, makeOptions());
    assert.strictEqual(config.result, 7);
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'my-plugin',
      plugin: {
        loadConfig() {
          throw new Error('boom');
        },
      },
    };
    let error;
    try {
      await loadPluginConfig(loadedPlugin, config, makeOptions());
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics.length, 1);
    assert.strictEqual(error.diagnostics[0].message, 'boom');
    assert.strictEqual(error.diagnostics[0].origin, 'my-plugin');
    assert.strictEqual(config.result, undefined);
  });

  it('wraps rejected promises in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'async-plugin',
      plugin: {
        async loadConfig() {
          throw new Error('async failure');
        },
      },
    };
    let error;
    try {
      await loadPluginConfig(loadedPlugin, config, makeOptions());
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics[0].message, 'async failure');
    assert.strictEqual(error.diagnostics[0].origin, 'async-plugin');
  });

  it('does not overwrite config.result when loadConfig throws', async () => {
    let config = makeConfig({result: 'keep'});
    await assert.rejects(
      loadPluginConfig(
        {
          name: 'p',
          plugin: {
            loadConfig() {
              throw new Error('x');
            },
          },
        },
        config,
        makeOptions(),
      ),
    );
    assert.strictEqual(config.result, 'keep');
  });
});
