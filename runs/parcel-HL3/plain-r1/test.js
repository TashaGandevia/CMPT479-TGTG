import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('delegates to validateSchema.diagnostic with the expected arguments', () => {
    const stub = sinon.stub(validateSchema, 'diagnostic');
    const data = {};
    const filePath = '/some/path/.sharprc';

    validateConfig(data, filePath);

    assert.strictEqual(stub.callCount, 1);
    const args = stub.firstCall.args;
    assert.strictEqual(typeof args[0], 'object');
    assert.notStrictEqual(args[0], null);
    assert.deepStrictEqual(args[1], {data, filePath});
    assert.strictEqual(args[1].data, data);
    assert.strictEqual(args[2], '@parcel/transformer-image');
    assert.strictEqual(args[3], 'Invalid sharp config');
  });

  it('passes through the data and filePath unchanged', () => {
    const stub = sinon.stub(validateSchema, 'diagnostic');
    const data = {foo: 'bar'};

    validateConfig(data, 'config.json');

    assert.strictEqual(stub.firstCall.args[1].data, data);
    assert.strictEqual(stub.firstCall.args[1].filePath, 'config.json');
  });

  it('propagates errors thrown by validateSchema.diagnostic', () => {
    const error = new Error('boom');
    sinon.stub(validateSchema, 'diagnostic').throws(error);

    assert.throws(
      () => validateConfig({}, 'config.json'),
      err => err === error,
    );
  });

  it('does not throw for an empty config object', () => {
    assert.doesNotThrow(() => validateConfig({}, 'config.json'));
  });

  it('throws for a config that is not an object', () => {
    assert.throws(() => validateConfig('not an object', 'config.json'));
    assert.throws(() => validateConfig(42, 'config.json'));
  });

  it('reports the diagnostic with the expected origin and message', () => {
    let caught;
    try {
      validateConfig('not an object', 'config.json');
    } catch (e) {
      caught = e;
    }
    assert.ok(caught, 'expected an error to be thrown');
    assert.ok(Array.isArray(caught.diagnostics));
    assert.strictEqual(caught.diagnostics[0].origin, '@parcel/transformer-image');
    assert.strictEqual(caught.diagnostics[0].message, 'Invalid sharp config');
  });
});
