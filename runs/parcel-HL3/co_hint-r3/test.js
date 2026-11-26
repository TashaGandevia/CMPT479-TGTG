import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('image transformer validateConfig', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('delegates to validateSchema.diagnostic with data, filePath, origin and message', () => {
    const stub = sinon.stub(validateSchema, 'diagnostic');
    const data = {webp: {quality: 50}};
    const filePath = '/project/.sharprc';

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

  it('passes the same schema object on every call', () => {
    const stub = sinon.stub(validateSchema, 'diagnostic');

    validateConfig({}, 'a.json');
    validateConfig({}, 'b.json');

    assert.strictEqual(stub.callCount, 2);
    assert.strictEqual(stub.firstCall.args[0], stub.secondCall.args[0]);
    assert.strictEqual(stub.firstCall.args[1].filePath, 'a.json');
    assert.strictEqual(stub.secondCall.args[1].filePath, 'b.json');
  });

  it('returns undefined when validation passes', () => {
    sinon.stub(validateSchema, 'diagnostic').returns(undefined);
    assert.strictEqual(validateConfig({}, 'config.json'), undefined);
  });

  it('propagates errors thrown by validateSchema.diagnostic', () => {
    const error = new Error('boom');
    sinon.stub(validateSchema, 'diagnostic').throws(error);

    assert.throws(
      () => validateConfig({}, 'config.json'),
      err => err === error,
    );
  });

  it('accepts an empty config object with the real schema', () => {
    assert.doesNotThrow(() => validateConfig({}, 'config.json'));
  });

  it('throws for a config that is not an object with the real schema', () => {
    assert.throws(() => validateConfig('not an object', 'config.json'));
  });
});
