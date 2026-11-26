import assert from 'assert';
import sinon from 'sinon';
import ReporterRunner from '../packages/core/core/src/ReporterRunner.js';
import {INTERNAL_ORIGINAL_CONSOLE} from '@parcel/logger';
import {tracer} from '@parcel/profiler';

function makeRunner(reporters) {
  const runner = new ReporterRunner({
    config: {getReporters: async () => reporters},
    options: {shouldPatchConsole: false, mode: 'development'},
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
  let endSpy;
  let measurementStub;

  beforeEach(() => {
    consoleErrorStub = sinon.stub(INTERNAL_ORIGINAL_CONSOLE, 'error');
    endSpy = sinon.spy();
    measurementStub = sinon
      .stub(tracer, 'createMeasurement')
      .callsFake(() => ({end: endSpy}));
  });

  afterEach(() => {
    sinon.restore();
  });

  it('calls each reporter with event, options, logger and tracer', async () => {
    const r1 = makeReporter('r1');
    const r2 = makeReporter('r2');
    const runner = makeRunner([r1, r2]);
    const event = {type: 'buildStart'};

    await runner.report(event);

    for (const r of [r1, r2]) {
      assert.strictEqual(r.plugin.report.callCount, 1);
      const arg = r.plugin.report.firstCall.args[0];
      assert.strictEqual(arg.event, event);
      assert.strictEqual(arg.options, runner.pluginOptions);
      assert.ok(arg.logger);
      assert.ok(arg.tracer);
    }
    assert.strictEqual(runner.errors.length, 0);
  });

  it('does nothing when there are no reporters', async () => {
    const runner = makeRunner([]);
    await runner.report({type: 'buildStart'});
    assert.strictEqual(runner.errors.length, 0);
    assert.strictEqual(measurementStub.callCount, 0);
  });

  it('passes the same event object when there are no diagnostics', async () => {
    const r = makeReporter('r');
    const runner = makeRunner([r]);
    const event = {type: 'buildProgress', phase: 'parsing'};
    await runner.report(event);
    assert.strictEqual(r.plugin.report.firstCall.args[0].event, event);
  });

  it('sanitises diagnostics into a new event without mutating the original', async () => {
    const r = makeReporter('r');
    const runner = makeRunner([r]);
    const err = new Error('boom');
    const event = {type: 'log', level: 'error', diagnostics: err};

    await runner.report(event);

    const received = r.plugin.report.firstCall.args[0].event;
    assert.notStrictEqual(received, event);
    assert.strictEqual(received.type, 'log');
    assert.strictEqual(received.level, 'error');
    assert.strictEqual(event.diagnostics, err);
    const diags = [].concat(received.diagnostics);
    assert.strictEqual(diags[0].message, 'boom');
  });

  it('keeps already valid diagnostic arrays intact', async () => {
    const r = makeReporter('r');
    const runner = makeRunner([r]);
    const diagnostics = [{message: 'hello', origin: 'test'}];
    await runner.report({type: 'log', level: 'info', diagnostics});
    const received = r.plugin.report.firstCall.args[0].event;
    assert.deepStrictEqual(received.diagnostics, diagnostics);
  });

  it('creates and ends a measurement for non-trace events', async () => {
    const r = makeReporter('my-reporter');
    const runner = makeRunner([r]);
    await runner.report({type: 'buildStart'});
    assert.strictEqual(measurementStub.callCount, 1);
    assert.deepStrictEqual(measurementStub.firstCall.args, [
      'my-reporter',
      'reporter',
    ]);
    assert.strictEqual(endSpy.callCount, 1);
  });

  it('does not measure trace events but still calls reporters', async () => {
    const r = makeReporter('r');
    const runner = makeRunner([r]);
    await runner.report({type: 'trace'});
    assert.strictEqual(measurementStub.callCount, 0);
    assert.strictEqual(endSpy.callCount, 0);
    assert.strictEqual(r.plugin.report.callCount, 1);
  });

  it('records reporter errors, logs them, and continues with other reporters', async () => {
    const error = new Error('reporter failed');
    const bad = makeReporter('bad', async () => {
      throw error;
    });
    const good = makeReporter('good');
    const runner = makeRunner([bad, good]);

    await runner.report({type: 'buildStart'});

    assert.deepStrictEqual(runner.errors, [error]);
    assert.ok(consoleErrorStub.calledOnceWithExactly(error));
    assert.strictEqual(good.plugin.report.callCount, 1);
    assert.strictEqual(endSpy.callCount, 2);
  });

  it('handles synchronous throws from reporters', async () => {
    const error = new Error('sync fail');
    const bad = makeReporter('bad', () => {
      throw error;
    });
    const runner = makeRunner([bad]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(endSpy.callCount, 1);
  });

  it('does not log errors to the console for buildSuccess events but still records them', async () => {
    const error = new Error('fail on success');
    const bad = makeReporter('bad', async () => {
      throw error;
    });
    const runner = makeRunner([bad]);

    await runner.report({type: 'buildSuccess'});

    assert.strictEqual(consoleErrorStub.callCount, 0);
    assert.deepStrictEqual(runner.errors, [error]);
  });

  it('records errors for trace events without creating a measurement', async () => {
    const error = new Error('trace fail');
    const bad = makeReporter('bad', async () => {
      throw error;
    });
    const runner = makeRunner([bad]);
    await runner.report({type: 'trace'});
    assert.deepStrictEqual(runner.errors, [error]);
    assert.strictEqual(measurementStub.callCount, 0);
    assert.ok(consoleErrorStub.calledOnce);
  });

  it('awaits each reporter sequentially', async () => {
    const order = [];
    const slow = makeReporter('slow', async () => {
      order.push('slow-start');
      await new Promise(resolve => setTimeout(resolve, 10));
      order.push('slow-end');
    });
    const fast = makeReporter('fast', async () => {
      order.push('fast');
    });
    const runner = makeRunner([slow, fast]);
    await runner.report({type: 'buildStart'});
    assert.deepStrictEqual(order, ['slow-start', 'slow-end', 'fast']);
  });
});
