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

  it('calls each reporter with event, options, logger and tracer', async () => {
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
      assert.strictEqual(typeof arg.logger.info, 'function');
      assert.strictEqual(typeof arg.tracer.createMeasurement, 'function');
    }
    assert.deepStrictEqual(runner.errors, []);
  });

  it('calls reporters sequentially in order', async () => {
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

  it('does nothing when there are no reporters', async () => {
    let runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, []);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });

  it('passes the event through untouched when it has no diagnostics', async () => {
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

    let received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'buildFailure');
    assert.ok(Array.isArray(received.diagnostics));
    assert.strictEqual(received.diagnostics[0].message, 'boom');
    // original unchanged
    assert.strictEqual(event.diagnostics, err);
  });

  it('creates and ends a measurement for non-trace events', async () => {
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

  it('does not create a measurement for trace events', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
    assert.strictEqual(measurement.end.callCount, 0);
  });

  it('tolerates a falsy measurement', async () => {
    createMeasurementStub.returns(null);
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(r.plugin.report.callCount, 1);
    assert.deepStrictEqual(runner.errors, []);
  });

  it('collects reporter errors, logs them, and continues with other reporters', async () => {
    let error = new Error('reporter failed');
    let r1 = makeReporter('r1', async () => {
      throw error;
    });
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(r2.plugin.report.callCount, 1);
    assert.strictEqual(consoleErrorStub.callCount, 1);
    assert.strictEqual(consoleErrorStub.firstCall.args[0], error);
    // measurement ended for both reporters even though one threw
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('records synchronous throws from reporters too', async () => {
    let error = new Error('sync fail');
    let r = {
      name: 'sync',
      plugin: {
        report() {
          throw error;
        },
      },
    };
    let runner = makeRunner([r]);

    await runner.report({type: 'buildProgress'});

    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('does not log errors to the console for buildSuccess events but still records them', async () => {
    let error = new Error('fail on success');
    let r = makeReporter('r', async () => {
      throw error;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('accumulates errors across multiple calls', async () => {
    let e1 = new Error('one');
    let e2 = new Error('two');
    let n = 0;
    let r = makeReporter('r', async () => {
      throw n++ === 0 ? e1 : e2;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});
    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [e1, e2]);
  });
});
