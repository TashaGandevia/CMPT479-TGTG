import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {tracer, PluginTracer} from '@parcel/profiler';
import {PluginLogger, INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';

function makeRunner() {
  let options = {
    shouldPatchConsole: false,
    shouldTrace: false,
    mode: 'development',
    env: {},
    hmrOptions: null,
    shouldDisableCache: false,
    cacheDir: '.parcel-cache',
    projectRoot: process.cwd(),
  };
  let runner = new ReporterRunner({
    config: {getReporters: async () => []},
    options,
    workerFarm: {},
  });
  runner.reporters = [];
  runner.errors = [];
  return runner;
}

function makeReporter(name, impl) {
  return {
    name,
    plugin: {report: sinon.spy(impl || (async () => {}))},
  };
}

describe('ReporterRunner.report', () => {
  let measurement;
  let createMeasurementStub;
  let consoleErrorStub;

  beforeEach(() => {
    measurement = {end: sinon.spy()};
    createMeasurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .returns(measurement);
    consoleErrorStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('calls every reporter with the event, options, logger and tracer', async () => {
    let runner = makeRunner();
    let r1 = makeReporter('r1');
    let r2 = makeReporter('r2');
    runner.reporters = [r1, r2];

    let event = {type: 'buildStart'};
    await runner.report(event);

    assert.strictEqual(r1.plugin.report.callCount, 1);
    assert.strictEqual(r2.plugin.report.callCount, 1);
    let arg = r1.plugin.report.firstCall.args[0];
    assert.strictEqual(arg.event, event);
    assert.strictEqual(arg.options, runner.pluginOptions);
    assert.ok(arg.logger instanceof PluginLogger);
    assert.ok(arg.tracer instanceof PluginTracer);
    assert.deepStrictEqual(runner.errors, []);
  });

  it('calls reporters in order and awaits each one', async () => {
    let runner = makeRunner();
    let order = [];
    runner.reporters = [
      makeReporter('slow', async () => {
        order.push('slow-start');
        await new Promise(res => setTimeout(res, 10));
        order.push('slow-end');
      }),
      makeReporter('fast', async () => {
        order.push('fast');
      }),
    ];
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(order, ['slow-start', 'slow-end', 'fast']);
  });

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner();
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });

  it('passes the same event object through when it has no diagnostics', async () => {
    let runner = makeRunner();
    let r = makeReporter('r');
    runner.reporters = [r];
    let event = {type: 'buildProgress', phase: 'bundling'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics into a new event without mutating the original', async () => {
    let runner = makeRunner();
    let r = makeReporter('r');
    runner.reporters = [r];
    let error = new Error('boom');
    let event = {type: 'buildFailure', diagnostics: error};
    await runner.report(event);

    let received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'buildFailure');
    assert.ok(Array.isArray(received.diagnostics));
    assert.strictEqual(received.diagnostics[0].message, 'boom');
    assert.strictEqual(event.diagnostics, error);
  });

  it('keeps valid diagnostic arrays intact', async () => {
    let runner = makeRunner();
    let r = makeReporter('r');
    runner.reporters = [r];
    await runner.report({
      type: 'buildFailure',
      diagnostics: [{message: 'hello', origin: 'test'}],
    });
    let received = r.plugin.report.firstCall.args[0].event;
    assert.strictEqual(received.diagnostics.length, 1);
    assert.strictEqual(received.diagnostics[0].message, 'hello');
    assert.strictEqual(received.diagnostics[0].origin, 'test');
  });

  it('creates and ends a measurement for non-trace events', async () => {
    let runner = makeRunner();
    runner.reporters = [makeReporter('my-reporter')];
    await runner.report({type: 'buildStart'});
    assert.strictEqual(createMeasurementStub.callCount, 1);
    assert.deepStrictEqual(createMeasurementStub.firstCall.args, [
      'my-reporter',
      'reporter',
    ]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('does not measure trace events', async () => {
    let runner = makeRunner();
    let r = makeReporter('r');
    runner.reporters = [r];
    await runner.report({type: 'trace'});
    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(measurement.end.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('records errors, logs them, and continues with remaining reporters', async () => {
    let runner = makeRunner();
    let err = new Error('reporter failed');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let good = makeReporter('good');
    runner.reporters = [bad, good];

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(good.plugin.report.callCount, 1);
    assert.strictEqual(consoleErrorStub.callCount, 1);
    assert.strictEqual(consoleErrorStub.firstCall.args[0], err);
  });

  it('handles synchronous throws from a reporter', async () => {
    let runner = makeRunner();
    let err = new Error('sync fail');
    runner.reporters = [
      makeReporter('bad', () => {
        throw err;
      }),
    ];
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('does not log reporter errors to the console for buildSuccess events', async () => {
    let runner = makeRunner();
    let err = new Error('fail on success');
    runner.reporters = [
      makeReporter('bad', async () => {
        throw err;
      }),
    ];
    await runner.report({type: 'buildSuccess'});
    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('ends the measurement even when the reporter throws', async () => {
    let runner = makeRunner();
    runner.reporters = [
      makeReporter('bad', async () => {
        throw new Error('x');
      }),
    ];
    await runner.report({type: 'buildStart'});
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('accumulates errors from multiple failing reporters', async () => {
    let runner = makeRunner();
    let e1 = new Error('one');
    let e2 = new Error('two');
    runner.reporters = [
      makeReporter('a', async () => {
        throw e1;
      }),
      makeReporter('b', async () => {
        throw e2;
      }),
    ];
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, [e1, e2]);
  });
});
