import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', function () {
  let sandbox;

  beforeEach(function () {
    sandbox = sinon.createSandbox();
  });

  afterEach(function () {
    sandbox.restore();
  });

  describe('delegation to validateSchema.diagnostic', function () {
    it('calls validateSchema.diagnostic exactly once', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, '/path/to/config.json');
      assert.strictEqual(stub.callCount, 1);
    });

    it('passes the data and filePath wrapped in an object', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      const data = {webp: {quality: 80}};
      const filePath = '/path/to/config.json';
      validateConfig(data, filePath);

      const args = stub.firstCall.args;
      assert.deepStrictEqual(args[1], {data, filePath});
      assert.strictEqual(args[1].data, data);
    });

    it('passes a schema object as the first argument', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, '/some/file.json');

      const schema = stub.firstCall.args[0];
      assert.strictEqual(typeof schema, 'object');
      assert.notStrictEqual(schema, null);
    });

    it('passes the origin and message arguments', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, '/some/file.json');

      const args = stub.firstCall.args;
      assert.strictEqual(args[2], '@parcel/transformer-image');
      assert.strictEqual(args[3], 'Invalid sharp config');
    });

    it('uses the same schema on every call', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, 'a.json');
      validateConfig({}, 'b.json');

      assert.strictEqual(stub.callCount, 2);
      assert.strictEqual(stub.firstCall.args[0], stub.secondCall.args[0]);
      assert.strictEqual(stub.secondCall.args[1].filePath, 'b.json');
    });

    it('returns undefined', function () {
      sandbox.stub(validateSchema, 'diagnostic').returns('something');
      const result = validateConfig({}, 'a.json');
      assert.strictEqual(result, undefined);
    });

    it('propagates errors thrown by validateSchema.diagnostic', function () {
      const error = new Error('boom');
      sandbox.stub(validateSchema, 'diagnostic').throws(error);
      assert.throws(
        () => validateConfig({}, 'a.json'),
        err => err === error,
      );
    });
  });

  describe('with the real schema validation', function () {
    it('does not throw for an empty config object', function () {
      assert.doesNotThrow(() => validateConfig({}, '/path/to/config.json'));
    });

    it('throws for a config that is not an object', function () {
      assert.throws(() => validateConfig('not an object', '/path/to/config.json'));
      assert.throws(() => validateConfig(42, '/path/to/config.json'));
    });
  });
});
