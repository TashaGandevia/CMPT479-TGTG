import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', function () {
  let stub;

  afterEach(function () {
    if (stub) {
      stub.restore();
      stub = null;
    }
  });

  it('delegates to validateSchema.diagnostic exactly once', function () {
    stub = sinon.stub(validateSchema, 'diagnostic');
    validateConfig({}, '/path/to/config.json');
    assert.strictEqual(stub.callCount, 1);
  });

  it('passes data and filePath in the second argument', function () {
    stub = sinon.stub(validateSchema, 'diagnostic');
    const data = {quality: 50};
    const filePath = '/some/dir/.sharprc';
    validateConfig(data, filePath);

    const args = stub.firstCall.args;
    assert.strictEqual(args[1].data, data);
    assert.strictEqual(args[1].filePath, filePath);
    assert.deepStrictEqual(Object.keys(args[1]).sort(), ['data', 'filePath']);
  });

  it('passes the schema, origin and message', function () {
    stub = sinon.stub(validateSchema, 'diagnostic');
    validateConfig({}, 'file.json');

    const args = stub.firstCall.args;
    assert.strictEqual(args.length, 4);
    assert.ok(args[0] && typeof args[0] === 'object', 'schema is an object');
    assert.strictEqual(args[2], '@parcel/transformer-image');
    assert.strictEqual(args[3], 'Invalid sharp config');
  });

  it('uses the same schema object on every call', function () {
    stub = sinon.stub(validateSchema, 'diagnostic');
    validateConfig({}, 'a.json');
    validateConfig({}, 'b.json');
    assert.strictEqual(stub.firstCall.args[0], stub.secondCall.args[0]);
  });

  it('returns undefined', function () {
    stub = sinon.stub(validateSchema, 'diagnostic').returns('something');
    const result = validateConfig({}, 'file.json');
    assert.strictEqual(result, undefined);
  });

  it('propagates errors thrown by validateSchema.diagnostic', function () {
    const error = new Error('boom');
    stub = sinon.stub(validateSchema, 'diagnostic').throws(error);
    assert.throws(
      () => validateConfig({}, 'file.json'),
      err => err === error,
    );
  });

  it('throws for data that does not match the schema (real validation)', function () {
    assert.throws(() => validateConfig(42, 'config.json'));
  });
});
