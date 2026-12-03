import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {tracer} from '@parcel/profiler';
import {INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';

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

  it('sanitises diagnostics into an array without mutating the original event', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let diag = {message: 'hello'};
    let event = {type: 'log', level: 'error', diagnostics: diag};

    await runner.report(event);

    let received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'log');
    assert.strictEqual(received.level, 'error');
    assert.ok(Array.isArray(received.diagnostics));
    assert.strictEqual(received.diagnostics.length, 1);
    assert.strictEqual(received.diagnostics[0].message, 'hello');
    assert.strictEqual(event.diagnostics, diag);
  });

  it('keeps array diagnostics as an array', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    await runner.report({
      type: 'log',
      level: 'info',
      diagnostics: [{message: 'a'}, {message: 'b'}],
    });
    let received = r.plugin.report.firstCall.args[0].event;
    assert.deepStrictEqual(
      received.diagnostics.map(d => d.message),
      ['a', 'b'],
    );
  });

  it('passes the same event object when there are no diagnostics', async () => {
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    let event = {type: 'buildProgress', phase: 'parsing'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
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
    await runner.report({type: 'trace'});
    assert.strictEqual(createMeasurementStub.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('records reporter errors, logs them, and continues with other reporters', async () => {
    let err = new Error('boom');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let r2 = makeReporter('r2');
    let runner = makeRunner([r1, r2]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [err]);
    assert.strictEqual(r2.plugin.report.callCount, 1);
    assert.strictEqual(consoleErrorStub.callCount, 1);
    assert.strictEqual(consoleErrorStub.firstCall.args[0], err);
    // measurement still ended
    assert.strictEqual(measurement.end.callCount, 2);
  });

  it('records synchronous throws from reporters', async () => {
    let err = new Error('sync');
    let r1 = makeReporter('r1', () => {
      throw err;
    });
    let runner = makeRunner([r1]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('does not log errors to the console for buildSuccess events but still records them', async () => {
    let err = new Error('fail on success');
    let r1 = makeReporter('r1', async () => {
      throw err;
    });
    let runner = makeRunner([r1]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [err]);
  });

  it('still ends measurement when createMeasurement returns undefined', async () => {
    createMeasurementStub.returns(undefined);
    let r = makeReporter('r');
    let runner = makeRunner([r]);
    await runner.report({type: 'buildStart'});
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('awaits each reporter before calling the next', async () => {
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
