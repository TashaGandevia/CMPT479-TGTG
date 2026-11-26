import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig(extra = {}) {
  return {
    result: undefined,
    invalidateOnOptionChange: new Set(),
    invalidateOnFileChange: new Set(),
    invalidateOnEnvChange: new Set(),
    invalidateOnConfigKeyChange: [],
    invalidateOnFileCreate: [],
    ...extra,
  };
}

function makeOptions() {
  return {mode: 'development'};
}

describe('loadPluginConfig', () => {
  it('returns without doing anything when the plugin has no loadConfig', async () => {
    let config = makeConfig({result: 'untouched'});
    let res = await loadPluginConfig(
      {name: 'my-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'untouched');
  });

  it('stores the return value of loadConfig in config.result', async () => {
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

  it('awaits an async loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = async () => {
      await new Promise(resolve => setTimeout(resolve, 5));
      return 42;
    };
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
    assert.ok(arg.config);
    assert.ok(arg.options);
    assert.strictEqual(typeof arg.logger.info, 'function');
    assert.strictEqual(typeof arg.logger.error, 'function');
    assert.strictEqual(typeof arg.tracer.createMeasurement, 'function');
  });

  it('records option accesses in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadConfig = ({options}) => {
      return options.mode;
    };
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'development');
    assert.ok(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record option changes when options are not accessed', async () => {
    let config = makeConfig();
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: () => 1}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with the plugin name as origin', async () => {
    let config = makeConfig({result: 'old'});
    let loadConfig = () => {
      throw new Error('boom');
    };
    await assert.rejects(
      () =>
        loadPluginConfig(
          {name: 'my-plugin', plugin: {loadConfig}},
          config,
          makeOptions(),
        ),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics.length, 1);
        assert.strictEqual(err.diagnostics[0].origin, 'my-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'boom');
        return true;
      },
    );
    assert.strictEqual(config.result, 'old');
  });

  it('wraps rejected promises in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadConfig = async () => {
      throw new Error('async boom');
    };
    await assert.rejects(
      () =>
        loadPluginConfig(
          {name: 'other-plugin', plugin: {loadConfig}},
          config,
          makeOptions(),
        ),
      err => {
        assert.ok(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].origin, 'other-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        return true;
      },
    );
  });
});
