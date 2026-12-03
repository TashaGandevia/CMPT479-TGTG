import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {INTERNAL_ORIGINAL_CONSOLE, PluginLogger} from '@parcel/logger';
import {tracer, PluginTracer} from '@parcel/profiler';

function makeRunner(reporters, pluginOptions = {opt: 1}) {
  // Bypass the constructor (it registers global listeners)
  let runner = Object.create(ReporterRunner.prototype);
  runner.reporters = reporters;
  runner.pluginOptions = pluginOptions;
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
    sinon.restore();
  });

  it('calls every reporter with event, options, logger and tracer', async () => {
    let r1 = makeReporter('r1');
    let r2 = makeReporter('r2');
    let pluginOptions = {foo: 'bar'};
    let runner = makeRunner([r1, r2], pluginOptions);
    let event = {type: 'buildStart'};

    await runner.report(event);

    for (let r of [r1, r2]) {
      assert.strictEqual(r.plugin.report.callCount, 1);
      let arg = r.plugin.report.firstCall.args[0];
      assert.strictEqual(arg.event, event);
      assert.strictEqual(arg.options, pluginOptions);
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

  it('creates and ends a measurement per reporter for non-trace events', async () => {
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

  it('does not measure trace events', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);

    await runner.report({type: 'trace'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(measurementEnd.callCount, 0);
    assert.strictEqual(r1.plugin.report.callCount, 1);
  });

  it('passes a copy of the event with sanitised diagnostics', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let diagnostics = [{message: 'something'}];
    let event = {type: 'buildFailure', diagnostics};

    await runner.report(event);

    let passed = r1.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'buildFailure');
    assert.deepStrictEqual(passed.diagnostics, [{message: 'something'}]);
    // original untouched
    assert.strictEqual(event.diagnostics, diagnostics);
  });

  it('converts Error diagnostics into non-Error diagnostics', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let err = new Error('boom');

    await runner.report({type: 'buildFailure', diagnostics: err});

    let passed = r1.plugin.report.firstCall.args[0].event;
    assert(!(passed.diagnostics instanceof Error));
    assert.strictEqual(passed.type, 'buildFailure');
  });

  it('passes the original event object when there are no diagnostics', async () => {
    let r1 = makeReporter('r1');
    let runner = makeRunner([r1]);
    let event = {type: 'buildProgress', phase: 'parsing'};

    await runner.report(event);

    assert.strictEqual(r1.plugin.report.firstCall.args[0].event, event);
  });

  it('captures reporter errors, logs them, and continues with other reporters', async () => {
    let error = new Error('reporter failed');
    let r1 = makeReporter('r1', async () => {
      throw error;
    });
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(consoleErrorStub.callCount, 1);
    assert.strictEqual(consoleErrorStub.firstCall.args[0], error);
    assert.strictEqual(r2.plugin.report.callCount, 1);
    // measurements ended even for failing reporter
    assert.strictEqual(measurementEnd.callCount, 2);
  });

  it('captures synchronous throws from reporters', async () => {
    let error = new Error('sync fail');
    let r1 = {
      name: 'r1',
      plugin: {
        report() {
          throw error;
        },
      },
    };
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('does not log reporter errors to console for buildSuccess events but still records them', async () => {
    let error = new Error('fail on success');
    let r1 = makeReporter('r1', async () => {
      throw error;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [error]);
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

  it('runs reporters sequentially, awaiting each one', async () => {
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
