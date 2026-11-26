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

  it('passes the event and plugin options to each reporter', async () => {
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

  it('calls reporters sequentially in order', async () => {
    let order = [];
    let r1 = makeReporter('r1', async () => {
      order.push('r1-start');
      await new Promise(resolve => setTimeout(resolve, 10));
      order.push('r1-end');
    });
    let r2 = makeReporter('r2', async () => {
      order.push('r2-start');
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(order, ['r1-start', 'r1-end', 'r2-start']);
  });

  it('creates and ends a measurement for non-trace events', async () => {
    let r1 = makeReporter('my-reporter');
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(createMeasurementStub.callCount, 1);
    assert.deepStrictEqual(createMeasurementStub.firstCall.args, [
      'my-reporter',
      'reporter',
    ]);
    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('does not create a measurement for trace events', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let event = {type: 'trace'};

    await runner.report(event);

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(measurement.end.callCount, 0);
    assert.strictEqual(r1.plugin.report.callCount, 1);
    assert.strictEqual(r1.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics before passing the event to reporters', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let original = {
      type: 'log',
      level: 'error',
      diagnostics: new Error('boom'),
    };

    await runner.report(original);

    let passed = r1.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, original);
    assert.strictEqual(passed.type, 'log');
    assert.strictEqual(passed.level, 'error');
    let diags = [].concat(passed.diagnostics);
    assert.strictEqual(diags.length, 1);
    assert.strictEqual(diags[0].message, 'boom');
    // original untouched
    assert.ok(original.diagnostics instanceof Error);
  });

  it('keeps proper diagnostics intact', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let event = {
      type: 'log',
      level: 'info',
      diagnostics: [{message: 'hello'}],
    };

    await runner.report(event);

    let passed = r1.plugin.report.firstCall.args[0].event;
    assert.deepStrictEqual(passed.diagnostics, [{message: 'hello'}]);
  });

  it('passes the same event object when there are no diagnostics', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let event = {type: 'buildProgress', phase: 'resolving'};

    await runner.report(event);

    assert.strictEqual(r1.plugin.report.firstCall.args[0].event, event);
  });

  it('records reporter errors, logs them, and continues with other reporters', async () => {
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

  it('catches synchronous throws from reporters', async () => {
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

  it('does not log reporter errors to the console for buildSuccess events but still records them', async () => {
    let err = new Error('fail on success');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('ends the measurement even when the reporter throws', async () => {
    let r1 = makeReporter('r1', async () => {
      throw new Error('x');
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildStart'});

    assert.strictEqual(measurement.end.callCount, 1);
  });

  it('accumulates errors from multiple failing reporters', async () => {
    let e1 = new Error('e1');
    let e2 = new Error('e2');
    let r1 = makeReporter('r1', async () => {
      throw e1;
    });
    let r2 = makeReporter('r2', async () => {
      throw e2;
    });
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [e1, e2]);
  });
});
