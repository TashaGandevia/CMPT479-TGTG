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
    env: {},
  };
}

describe('loadPluginConfig', () => {
  it('returns without touching config when plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'untouched';
    let res = await loadPluginConfig(
      {name: 'my-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.strictEqual(config.result, 'untouched');
  });

  it('stores the loadConfig return value in config.result', async () => {
    let config = makeConfig();
    let stub = sinon.stub().returns({foo: 'bar'});
    let res = await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: stub}},
      config,
      makeOptions(),
    );
    assert.strictEqual(res, undefined);
    assert.deepStrictEqual(config.result, {foo: 'bar'});
    assert.strictEqual(stub.callCount, 1);
  });

  it('awaits async loadConfig results', async () => {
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
    let stub = sinon.stub().returns(undefined);
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig: stub}},
      config,
      makeOptions(),
    );
    let arg = stub.firstCall.args[0];
    assert.deepStrictEqual(
      Object.keys(arg).sort(),
      ['config', 'logger', 'options', 'tracer'],
    );
    assert(arg.config);
    assert(arg.options);
    assert(arg.logger);
    assert(arg.tracer);
    assert.strictEqual(typeof arg.logger.verbose, 'function');
  });

  it('tracks option accesses in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadConfig = ({options}) => options.mode;
    await loadPluginConfig(
      {name: 'my-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'development');
    assert(config.invalidateOnOptionChange.has('mode'));
  });

  it('wraps synchronous errors in a ThrowableDiagnostic with plugin origin', async () => {
    let config = makeConfig();
    let loadConfig = () => {
      throw new Error('boom');
    };
    await assert.rejects(
      loadPluginConfig(
        {name: 'my-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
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
    let loadConfig = async () => {
      throw new Error('async boom');
    };
    await assert.rejects(
      loadPluginConfig(
        {name: 'other-plugin', plugin: {loadConfig}},
        config,
        makeOptions(),
      ),
      err => {
        assert(err instanceof ThrowableDiagnostic);
        assert.strictEqual(err.diagnostics[0].origin, 'other-plugin');
        assert.strictEqual(err.diagnostics[0].message, 'async boom');
        return true;
      },
    );
  });
});
