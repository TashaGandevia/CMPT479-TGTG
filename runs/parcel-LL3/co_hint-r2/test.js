import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {INTERNAL_ORIGINAL_CONSOLE, PluginLogger} from '@parcel/logger';
import {tracer, PluginTracer} from '@parcel/profiler';

function makeRunner(reporters, pluginOptions = {fake: 'options'}) {
  // Bypass the constructor (which registers global listeners on logger/tracer/bus)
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
    let options = {some: 'opts'};
    let runner = makeRunner([r1, r2], options);
    let event = {type: 'buildStart'};

    await runner.report(event);

    for (let [r, name] of [
      [r1, 'r1'],
      [r2, 'r2'],
    ]) {
      assert.strictEqual(r.plugin.report.callCount, 1);
      let arg = r.plugin.report.firstCall.args[0];
      assert.strictEqual(arg.event, event);
      assert.strictEqual(arg.options, options);
      assert(arg.logger instanceof PluginLogger);
      assert(arg.tracer instanceof PluginTracer);
    }
    assert.deepStrictEqual(runner.errors, []);
  });

  it('calls reporters in order and awaits each one', async () => {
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

  it('passes the same event through when it has no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildProgress', phase: 'parsing'};

    await runner.report(event);

    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics given as an Error without mutating the original event', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let err = new Error('boom');
    let event = {type: 'buildFailure', diagnostics: err};

    await runner.report(event);

    let passed = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(passed, event);
    assert.strictEqual(passed.type, 'buildFailure');
    assert(Array.isArray(passed.diagnostics));
    assert.strictEqual(passed.diagnostics.length, 1);
    assert.strictEqual(passed.diagnostics[0].message, 'boom');
    // original untouched
    assert.strictEqual(event.diagnostics, err);
  });

  it('keeps an array of diagnostics as diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let diagnostics = [{message: 'one'}, {message: 'two'}];

    await runner.report({type: 'buildFailure', diagnostics});

    let passed = r.plugin.report.firstCall.args[0].event;
    assert.deepStrictEqual(passed.diagnostics, diagnostics);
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

  it('does not measure trace events', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);

    await runner.report({type: 'trace', name: 'x'});

    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('records errors, logs them, ends the measurement and continues with other reporters', async () => {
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
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('handles synchronous throws from a reporter', async () => {
    let error = new Error('sync fail');
    let r1 = makeReporter('r1', () => {
      throw error;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('does not log reporter errors to the console for buildSuccess events but still records them', async () => {
    let error = new Error('fail on success');
    let r = makeReporter('r', async () => {
      throw error;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('accumulates errors across multiple calls', async () => {
    let e1 = new Error('e1');
    let e2 = new Error('e2');
    let n = 0;
    let r = makeReporter('r', async () => {
      throw n++ === 0 ? e1 : e2;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'buildStart'});
    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [e1, e2]);
  });

  it('does not throw when a trace event reporter fails', async () => {
    let error = new Error('trace fail');
    let r = makeReporter('r', async () => {
      throw error;
    });
    let runner = makeRunner([r]);

    await runner.report({type: 'trace'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(createMeasurementStub.callCount, 0);
  });
});
