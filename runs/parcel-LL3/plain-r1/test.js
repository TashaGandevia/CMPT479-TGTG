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
    plugin: {
      report: sinon.spy(impl || (async () => {})),
    },
  };
}

describe('ReporterRunner.report', () => {
  let consoleErrorStub;
  let measurementEnd;
  let createMeasurementStub;

  beforeEach(() => {
    consoleErrorStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
    measurementEnd = sinon.spy();
    createMeasurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .returns({end: measurementEnd});
  });

  afterEach(() => {
    consoleErrorStub.restore();
    createMeasurementStub.restore();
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

  it('calls reporters in order and awaits each one', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      order.push('r1-start');
      await new Promise(resolve => setTimeout(resolve, 10));
      order.push('r1-end');
    });
    let r2 = makeReporter('r2', async () => {
      order.push('r2');
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(order, ['r1-start', 'r1-end', 'r2']);
  });

  it('sanitises diagnostics before passing them to reporters', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildFailure', diagnostics: new Error('boom')};

    await runner.report(event);

    let received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'buildFailure');
    assert.ok(Array.isArray(received.diagnostics));
    assert.strictEqual(received.diagnostics.length, 1);
    assert.strictEqual(received.diagnostics[0].message, 'boom');
    // original is not mutated
    assert.ok(event.diagnostics instanceof Error);
  });

  it('passes the same event object when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildProgress', phase: 'parsing'};

    await runner.report(event);

    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('collects reporter errors, logs them, and continues with other reporters', async () => {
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
  });

  it('collects synchronous throws from reporters too', async () => {
    let err = new Error('sync failure');
    let r1 = {
      name: 'r1',
      plugin: {
        report() {
          throw err;
        },
      },
    };
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('does not log reporter errors to the console for buildSuccess but still collects them', async () => {
    let err = new Error('fail on success');
    let r = makeReporter('r', async () => {
      throw err;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('measures each reporter for non-trace events and ends the measurement', async () => {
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
    assert.strictEqual(measurementEnd.callCount, 2);
  });

  it('ends the measurement even when the reporter throws', async () => {
    let r = makeReporter('r', async () => {
      throw new Error('x');
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(measurementEnd.callCount, 1);
  });

  it('does not measure trace events', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(measurementEnd.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });
});
