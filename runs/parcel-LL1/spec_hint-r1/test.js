import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig(overrides = {}) {
  return {
    result: undefined,
    invalidateOnOptionChange: new Set(),
    ...overrides,
  };
}

function makeOptions(overrides = {}) {
  return {
    mode: 'development',
    ...overrides,
  };
}

describe('loadPluginConfig', () => {
  it('returns without touching config when plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'initial'});
    let options = makeOptions();
    let loadedPlugin = {name: 'test-plugin', plugin: {}};

    let ret = await loadPluginConfig(loadedPlugin, config, options);

    assert.strictEqual(ret, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the value returned by loadConfig in config.result', async () => {
    let config = makeConfig();
    let expected = {foo: 'bar'};
    let loadConfig = sinon.stub().returns(expected);
    let loadedPlugin = {name: 'test-plugin', plugin: {loadConfig}};

    let ret = await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(ret, undefined);
    assert(loadConfig.calledOnce);
    assert.strictEqual(config.result, expected);
  });

  it('awaits an async loadConfig before assigning the result', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().resolves(42);
    let loadedPlugin = {name: 'async-plugin', plugin: {loadConfig}};

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, 42);
  });

  it('assigns undefined when loadConfig returns nothing', async () => {
    let config = makeConfig({result: 'old'});
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {loadConfig: () => {}},
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.result, undefined);
  });

  it('passes config, options, logger and tracer to loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(null);
    let loadedPlugin = {name: 'test-plugin', plugin: {loadConfig}};

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert(loadConfig.calledOnce);
    let args = loadConfig.firstCall.args;
    assert.strictEqual(args.length, 1);
    let arg = args[0];
    assert(arg.config != null);
    assert(arg.options != null);
    assert(arg.logger != null);
    assert(arg.tracer != null);
    assert.strictEqual(typeof arg.logger.info, 'function');
    assert.strictEqual(typeof arg.logger.error, 'function');
  });

  it('records option accesses in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let seen;
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {
        loadConfig({options}) {
          seen = options.mode;
          return 'done';
        },
      },
    };

    await loadPluginConfig(
      loadedPlugin,
      config,
      makeOptions({mode: 'production'}),
    );

    assert.strictEqual(seen, 'production');
    assert(config.invalidateOnOptionChange.has('mode'));
    assert.strictEqual(config.result, 'done');
  });

  it('does not add option invalidations when options are not accessed', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'test-plugin',
      plugin: {loadConfig: () => 1},
    };

    await loadPluginConfig(loadedPlugin, config, makeOptions());

    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with plugin origin', async () => {
    let config = makeConfig({result: 'untouched'});
    let loadedPlugin = {
      name: 'failing-plugin',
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

    assert(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics.length, 1);
    assert.strictEqual(error.diagnostics[0].origin, 'failing-plugin');
    assert.strictEqual(error.diagnostics[0].message, 'boom');
    assert.strictEqual(config.result, 'untouched');
  });

  it('wraps a rejected promise in a ThrowableDiagnostic with plugin origin', async () => {
    let config = makeConfig();
    let loadedPlugin = {
      name: 'rejecting-plugin',
      plugin: {
        loadConfig: () => Promise.reject(new Error('async boom')),
      },
    };

    let error;
    try {
      await loadPluginConfig(loadedPlugin, config, makeOptions());
    } catch (e) {
      error = e;
    }

    assert(error instanceof ThrowableDiagnostic);
    assert.strictEqual(error.diagnostics[0].origin, 'rejecting-plugin');
    assert.strictEqual(error.diagnostics[0].message, 'async boom');
    assert.strictEqual(config.result, undefined);
  });
});
