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

  describe('delegation to validateSchema.diagnostic', function () {
    beforeEach(function () {
      stub = sinon.stub(validateSchema, 'diagnostic');
    });

    it('calls validateSchema.diagnostic exactly once', function () {
      validateConfig({}, '/path/to/config.json');
      assert.strictEqual(stub.callCount, 1);
    });

    it('passes a schema object as the first argument', function () {
      validateConfig({}, '/path/to/config.json');
      const schema = stub.firstCall.args[0];
      assert.ok(schema !== null && typeof schema === 'object');
      assert.strictEqual(schema.type, 'object');
    });

    it('passes data and filePath in the second argument', function () {
      const data = {webp: {quality: 50}};
      const filePath = '/some/dir/.sharprc';
      validateConfig(data, filePath);
      const arg = stub.firstCall.args[1];
      assert.strictEqual(arg.data, data);
      assert.strictEqual(arg.filePath, filePath);
      assert.deepStrictEqual(Object.keys(arg).sort(), ['data', 'filePath']);
    });

    it('passes the transformer name and error message', function () {
      validateConfig({}, 'x.json');
      assert.strictEqual(stub.firstCall.args[2], '@parcel/transformer-image');
      assert.strictEqual(stub.firstCall.args[3], 'Invalid sharp config');
    });

    it('uses the same schema on every call', function () {
      validateConfig({}, 'a.json');
      validateConfig({}, 'b.json');
      assert.strictEqual(stub.firstCall.args[0], stub.secondCall.args[0]);
    });

    it('returns undefined', function () {
      assert.strictEqual(validateConfig({}, 'a.json'), undefined);
    });

    it('propagates errors thrown by validateSchema.diagnostic', function () {
      const err = new Error('boom');
      stub.throws(err);
      assert.throws(
        () => validateConfig({}, 'a.json'),
        e => e === err,
      );
    });

    it('does not mutate the data passed in', function () {
      const data = {webp: {quality: 50}};
      const copy = JSON.parse(JSON.stringify(data));
      validateConfig(data, 'a.json');
      assert.deepStrictEqual(data, copy);
    });
  });

  describe('with the real validateSchema', function () {
    it('does not throw for an empty config object', function () {
      assert.doesNotThrow(() => validateConfig({}, 'config.json'));
    });

    it('throws for data that is not an object', function () {
      assert.throws(() => validateConfig('not an object', 'config.json'));
    });
  });
});
