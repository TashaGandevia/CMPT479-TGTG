import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';
import {tracer} from '@parcel/profiler';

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
  let consoleStub;
  let measurement;
  let measurementStub;

  beforeEach(() => {
    consoleStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
    measurement = {end: sinon.spy()};
    measurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .returns(measurement);
  });

  afterEach(() => {
    sinon.restore();
  });

  it('calls every reporter with the event, options, logger and tracer', async () => {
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

  it('passes the same event object through when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildStart'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics into a new event without mutating the original', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let diagnostics = [{message: 'something happened'}];
    let event = {type: 'buildFailure', diagnostics};

    await runner.report(event);

    let received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'buildFailure');
    assert.ok(received.diagnostics);
    assert.strictEqual(event.diagnostics, diagnostics);
  });

  it('catches reporter errors, records them and continues with the next reporter', async () => {
    let err = new Error('boom');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let good = makeReporter('good');
    let runner = makeRunner([bad, good]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(good.plugin.report.callCount, 1);
    assert.ok(consoleStub.calledOnceWithExactly(err));
  });

  it('records synchronous throws from reporters too', async () => {
    let err = new Error('sync boom');
    let bad = makeReporter('bad', () => {
      throw err;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('does not log reporter errors to the console for buildSuccess events', async () => {
    let err = new Error('boom');
    let bad = makeReporter('bad', async () => {
      throw err;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('creates and ends a measurement for non-trace events', async () => {
    let r = makeReporter('my-reporter');
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.ok(measurementStub.calledOnceWithExactly('my-reporter', 'reporter'));
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('ends the measurement even when the reporter throws', async () => {
    let r = makeReporter('bad', async () => {
      throw new Error('x');
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('does not measure trace events', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.strictEqual(measurementStub.callCount, 0);
    assert.strictEqual(measurement.end.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(measurementStub.callCount, 0);
  });

  it('runs reporters sequentially in order', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      order.push('r1 start');
      await new Promise(resolve => setTimeout(resolve, 10));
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
