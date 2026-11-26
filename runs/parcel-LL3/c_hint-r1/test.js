import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {
  PluginLogger,
  INTERNAL_ORIGINAL_CONSOLE,
} from '@parcel/logger';
import {tracer, PluginTracer} from '@parcel/profiler';

function makeRunner(reporters) {
  let runner = new ReporterRunner({
    config: {getReporters: async () => reporters},
    options: {},
    workerFarm: {},
  });
  runner.reporters = reporters;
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
  let consoleErrorStub;
  let measurement;
  let createMeasurementStub;

  beforeEach(() => {
    consoleErrorStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
    measurement = {end: sinon.spy()};
    createMeasurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .returns(measurement);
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

  it('passes the same event object when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildStart'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics into a new event without mutating the original', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let err = new Error('boom');
    let event = {type: 'buildFailure', diagnostics: err};

    await runner.report(event);

    let passed = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'buildFailure');
    assert(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics[0].message, 'boom');
    assert.strictEqual(event.diagnostics, err);
  });

  it('records reporter errors, logs them and continues with other reporters', async () => {
    let error = new Error('reporter failed');
    let bad = makeReporter('bad', async () => {
      throw error;
    });
    let good = makeReporter('good');
    let runner = makeRunner([bad, good]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert(consoleErrorStub.calledOnceWithExactly(error));
    assert.strictEqual(good.plugin.report.callCount, 1);
  });

  it('records but does not log errors for buildSuccess events', async () => {
    let error = new Error('fail on success');
    let bad = makeReporter('bad', async () => {
      throw error;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildSuccess'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(consoleErrorStub.callCount, 0);
  });

  it('records errors thrown synchronously by a reporter', async () => {
    let error = new Error('sync');
    let bad = makeReporter('bad', () => {
      throw error;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('measures non-trace events and ends the measurement', async () => {
    let r = makeReporter('measured');
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert(createMeasurementStub.calledOnceWithExactly('measured', 'reporter'));
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('ends the measurement even when the reporter throws', async () => {
    let r = makeReporter('measured', async () => {
      throw new Error('x');
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('does not measure trace events', async () => {
    let r = makeReporter('tracer');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(measurement.end.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });

  it('awaits reporters sequentially in order', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      order.push('r1 start');
      await new Promise(resolve => setTimeout(resolve, 5));
      order.push('r1 end');
    });
    let r2 = makeReporter('r2', async () => {
      order.push('r2 start');
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(order, ['r1 start', 'r1 end', 'r2 start']);
  });
});
