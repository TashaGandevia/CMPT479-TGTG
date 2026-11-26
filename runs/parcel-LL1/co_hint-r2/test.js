import assert from 'assert';
import sinon from 'sinon';
import ThrowableDiagnostic from '@parcel/diagnostic';
import {loadPluginConfig} from '../packages/core/core/src/requests/ConfigRequest.js';

function makeConfig() {
  return {
    invalidateOnOptionChange: new Set(),
    result: undefined,
  };
}

function makeOptions() {
  return {
    mode: 'production',
    projectRoot: '/project',
    env: {},
  };
}

describe('loadPluginConfig', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('returns without changing the config when the plugin has no loadConfig', async () => {
    let config = makeConfig();
    config.result = 'initial';
    let result = await loadPluginConfig(
      {name: 'test-plugin', plugin: {}},
      config,
      makeOptions(),
    );
    assert.strictEqual(result, undefined);
    assert.strictEqual(config.result, 'initial');
    assert.strictEqual(config.invalidateOnOptionChange.size, 0);
  });

  it('stores the value returned by loadConfig in config.result', async () => {
    let config = makeConfig();
    let value = {foo: 'bar'};
    let loadConfig = sinon.stub().returns(value);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(loadConfig.callCount, 1);
    assert.strictEqual(config.result, value);
  });

  it('awaits an async loadConfig', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().callsFake(
      () => new Promise(resolve => setTimeout(() => resolve('async-value'), 5)),
    );
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'async-value');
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
    assert.ok(args.logger);
    assert.ok(args.tracer);
    assert.strictEqual(typeof args.logger.verbose, 'function');
    assert.strictEqual(typeof args.logger.error, 'function');
    assert.strictEqual(args.options.mode, 'production');
  });

  it('records accessed options in config.invalidateOnOptionChange', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().callsFake(({options}) => {
      return options.mode;
    });
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.strictEqual(config.result, 'production');
    assert.ok(config.invalidateOnOptionChange.has('mode'));
  });

  it('does not record options that were not accessed', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(1);
    await loadPluginConfig(
      {name: 'test-plugin', plugin: {loadConfig}},
      config,
      makeOptions(),
    );
    assert.ok(!config.invalidateOnOptionChange.has('mode'));
  });

  it('wraps a synchronous error in a ThrowableDiagnostic with the plugin origin', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().throws(new Error('boom'));
    await assert.rejects(
      () =>
        loadPluginConfig(
          {name: 'my-plugin', plugin: {loadConfig}},
          config,
          makeOptions(),
        ),
      e => {
        assert.ok(e instanceof ThrowableDiagnostic);
        assert.strictEqual(e.diagnostics.length, 1);
        assert.strictEqual(e.diagnostics[0].message, 'boom');
        assert.strictEqual(e.diagnostics[0].origin, 'my-plugin');
        return true;
      },
    );
    assert.strictEqual(config.result, undefined);
  });

  it('wraps a rejected promise in a ThrowableDiagnostic', async () => {
    let config = makeConfig();
    let loadConfig = sinon.stub().returns(Promise.reject(new Error('async boom')));
    await assert.rejects(
      () =>
        loadPluginConfig(
          {name: 'other-plugin', plugin: {loadConfig}},
          config,
          makeOptions(),
        ),
      e => {
        assert.ok(e instanceof ThrowableDiagnostic);
        assert.strictEqual(e.diagnostics[0].message, 'async boom');
        assert.strictEqual(e.diagnostics[0].origin, 'other-plugin');
        return true;
      },
    );
  });
});
