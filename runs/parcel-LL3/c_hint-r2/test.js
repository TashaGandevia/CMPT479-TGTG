import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {tracer, PluginTracer} from '@parcel/profiler';
import {PluginLogger, INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';

function makeRunner(reporters) {
  // Bypass the constructor to avoid registering global listeners
  let runner = Object.create(ReporterRunner.prototype);
  runner.reporters = reporters;
  runner.errors = [];
  runner.pluginOptions = {marker: 'pluginOptions'};
  return runner;
}

function makeReporter(name, impl) {
  return {
    name,
    plugin: {report: sinon.spy(impl || (async () => {}))},
  };
}

describe('ReporterRunner report', () => {
  let measurement;
  let createMeasurementStub;
  let consoleErrorStub;

  beforeEach(() => {
    measurement = {end: sinon.spy()};
    createMeasurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .returns(measurement);
    consoleErrorStub = sinon
      .stub(INTERNAL_ORIGINAL_CONSOLE, 'error')
      .callsFake(() => {});
  });

  afterEach(() => {
    sinon.restore();
  });

  it('calls every reporter with event, options, logger and tracer', async () => {
    let r1 = makeReporter('r1');
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);
    let event = {type: 'buildStart'};

    await runner.report(event);

    for (let r of [r1, r2]) {
      assert.strictEqual(r.plugin.report.callCount, 1);
      let arg = r.plugin.report.firstCall.args[0];
      assert.strictEqual(arg.event, event);
      assert.strictEqual(arg.options, runner.pluginOptions);
      assert(arg.logger instanceof PluginLogger);
      assert(arg.tracer instanceof PluginTracer);
    }
    assert.deepStrictEqual(runner.errors, []);
  });

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });

  it('sanitises diagnostics into an array without mutating the original event', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let diag = {message: 'something broke'};
    let event = {type: 'buildFailure', diagnostics: diag};

    await runner.report(event);

    let passed = r1.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'buildFailure');
    assert(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics.length, 1);
    assert.strictEqual(passed.diagnostics[0].message, 'something broke');
    // original untouched
    assert.strictEqual(event.diagnostics, diag);
  });

  it('converts Error diagnostics to diagnostic arrays', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    await runner.report({
      type: 'buildFailure',
      diagnostics: new Error('boom'),
    });
    let passed = r1.plugin.report.firstCall.args[0].event;
    assert(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics[0].message, 'boom');
  });

  it('passes the same event object when there are no diagnostics', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let event = {type: 'buildStart'};
    await runner.report(event);
    assert.strictEqual(r1.plugin.report.firstCall.args[0].event, event);
  });

  it('measures non-trace events and ends the measurement', async () => {
    let r1 = makeReporter('r1');
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(createMeasurementStub.callCount, 2);
    assert.deepStrictEqual(createMeasurementStub.firstCall.args, [
      'r1',
      'reporter',
    ]);
    assert.deepStrictEqual(createMeasurementStub.secondCall.args, [
      'r2',
      'reporter',
    ]);
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('does not measure trace events', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(r1.plugin.report.callCount, 1);
  });

  it('records reporter errors, logs them and continues with later reporters', async () => {
    let err = new Error('reporter failed');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(consoleErrorStub.callCount, 1);
    assert.strictEqual(consoleErrorStub.firstCall.args[0], err);
    assert.strictEqual(r2.plugin.report.callCount, 1);
    // measurement ended for both reporters
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('handles synchronous throws from reporters', async () => {
    let err = new Error('sync failure');
    let r1 = makeReporter('r1', () => {
      throw err;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildProgress'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('records but does not log reporter errors for buildSuccess events', async () => {
    let err = new Error('fail on success');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildSuccess'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(consoleErrorStub.callCount, 0);
  });

  it('does not fail on trace events when measurement is absent and reporter throws', async () => {
    let err = new Error('trace fail');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'trace'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(measurement.end.callCount, 0);
  });

  it('awaits each reporter before running the next one', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      await new Promise(res => setTimeout(res, 10));
      order.push('r1');
    });
    let r2 = makeReporter('r2', async () => {
      order.push('r2');
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(order, ['r1', 'r2']);
  });
});
