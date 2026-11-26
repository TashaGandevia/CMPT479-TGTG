import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {tracer} from '@parcel/profiler';
import {INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';

function makeRunner(reporters) {
  // Bypass the constructor to avoid global side effects (logger/tracer/bus hooks, console patching)
  let runner = Object.create(ReporterRunner.prototype);
  runner.reporters = reporters;
  runner.errors = [];
  runner.pluginOptions = {fake: 'options'};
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
    consoleErrorStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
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
      assert.ok(arg.logger);
      assert.ok(arg.tracer);
    }
    assert.deepStrictEqual(runner.errors, []);
  });

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });

  it('sanitises diagnostics before passing to reporters', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'log', level: 'error', diagnostics: {message: 'boom'}};

    await runner.report(event);

    let passed = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'log');
    assert.strictEqual(passed.level, 'error');
    assert.ok(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics[0].message, 'boom');
    // original untouched
    assert.deepStrictEqual(event.diagnostics, {message: 'boom'});
  });

  it('passes the same event object when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildProgress', phase: 'x'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('measures non-trace events and ends the measurement', async () => {
    let r = makeReporter('my-reporter');
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(createMeasurementStub.callCount, 1);
    assert.deepStrictEqual(createMeasurementStub.firstCall.args, [
      'my-reporter',
      'reporter',
    ]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('does not measure trace events', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('records errors, logs them, and continues with other reporters', async () => {
    let err = new Error('reporter failed');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let good = makeReporter('good');
    let runner = makeRunner([bad, good]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.ok(consoleErrorStub.calledOnceWithExactly(err));
    assert.strictEqual(good.plugin.report.callCount, 1);
    // measurement ended for both reporters
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('handles synchronous throws from reporters', async () => {
    let err = new Error('sync fail');
    let bad = makeReporter('bad', () => {
      throw err;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('does not log errors to the console for buildSuccess events but still records them', async () => {
    let err = new Error('fail on success');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('records errors for trace events without a measurement', async () => {
    let err = new Error('trace fail');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'trace'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.ok(consoleErrorStub.calledOnceWithExactly(err));
    assert.strictEqual(measurement.end.callCount, 0);
  });

  it('awaits async reporters sequentially in order', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      order.push('r1 start');
      await new Promise(res => setTimeout(res, 10));
      order.push('r1 end');
    });
    let r2 = makeReporter('r2', async () => {
      order.push('r2');
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(order, ['r1 start', 'r1 end', 'r2']);
  });
});
