import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';
import {tracer} from '@parcel/profiler';

function makeRunner(reporters) {
  let runner = new ReporterRunner({
    config: {getReporters: async () => reporters},
    options: {shouldPatchConsole: false},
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

describe('ReporterRunner report', () => {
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
    assert.strictEqual(consoleStub.callCount, 0);
  });

  it('sanitises diagnostics before passing them to reporters', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let err = new Error('boom');
    let event = {type: 'buildFailure', diagnostics: err};

    await runner.report(event);

    let passed = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'buildFailure');
    assert.ok(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics[0].message, 'boom');
    // original event is untouched
    assert.strictEqual(event.diagnostics, err);
  });

  it('passes the same event object through when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildProgress', phase: 'parsing'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('records errors, logs them, and keeps running other reporters', async () => {
    let error = new Error('reporter failed');
    let bad = makeReporter('bad', async () => {
      throw error;
    });
    let good = makeReporter('good');
    let runner = makeRunner([bad, good]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(consoleStub.callCount, 1);
    assert.strictEqual(consoleStub.firstCall.args[0], error);
    assert.strictEqual(good.plugin.report.callCount, 1);
  });

  it('records errors on buildSuccess without logging to console', async () => {
    let error = new Error('nope');
    let bad = makeReporter('bad', async () => {
      throw error;
    });
    let runner = makeRunner([bad]);

    await runner.report({type: 'buildSuccess'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(consoleStub.callCount, 0);
  });

  it('catches synchronous throws from reporters', async () => {
    let error = new Error('sync');
    let bad = {
      name: 'bad',
      plugin: {
        report() {
          throw error;
        },
      },
    };
    let runner = makeRunner([bad]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('measures non-trace events and ends the measurement', async () => {
    let r = makeReporter('myReporter');
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(measurementStub.callCount, 1);
    assert.deepStrictEqual(measurementStub.firstCall.args, [
      'myReporter',
      'reporter',
    ]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('ends the measurement even if the reporter throws', async () => {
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
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('waits for async reporters sequentially', async () => {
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
